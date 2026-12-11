import { spawn } from "node:child_process";
import { once } from "node:events";
import { access, mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { sourceRoot, startServer } from "../scripts/serve.mjs";

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function chromeBinary() {
  const values = [
    process.env.CHROME_BIN,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, "Google", "Chrome", "Application", "chrome.exe"),
    "/usr/bin/chromium",
    "/usr/bin/google-chrome"
  ].filter(Boolean);
  for (const value of values) {
    if (await exists(value)) return value;
  }
  throw new Error("Set CHROME_BIN to a local Chromium executable.");
}

class Client {
  constructor(socket) {
    this.socket = socket;
    this.pending = new Map();
    this.listeners = new Map();
    this.serial = 0;
    socket.addEventListener("message", event => {
      const { id, result, error, method, params } = JSON.parse(event.data);
      if (!id) {
        for (const listener of this.listeners.get(method) ?? []) listener(params);
        return;
      }
      const callback = this.pending.get(id);
      if (!callback) return;
      this.pending.delete(id);
      if (error) callback.reject(new Error(error.message));
      else callback.resolve(result);
    });
    socket.addEventListener("close", () => {
      for (const item of this.pending.values()) item.reject(new Error("Chromium connection closed"));
      this.pending.clear();
    });
  }

  static async open(url) {
    const socket = new WebSocket(url);
    await new Promise((resolve, reject) => {
      socket.addEventListener("open", resolve, { once: true });
      socket.addEventListener("error", reject, { once: true });
    });
    return new Client(socket);
  }

  send(method, params = {}) {
    if (this.socket.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error("Chromium connection is unavailable"));
    }
    const id = ++this.serial;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  subscribe(method, callback) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(callback);
  }

  close() {
    this.socket.close();
  }
}

export async function waitFor(check, message = "browser state", timeout = 7500) {
  const started = performance.now();
  while (performance.now() - started < timeout) {
    const value = await check();
    if (value) return value;
    await delay(30);
  }
  throw new Error(`Timed out waiting for ${message}`);
}

export async function openLab({ built = false } = {}) {
  const chrome = await chromeBinary();
  const nested = join(sourceRoot, "dist", "profiles");
  await mkdir(nested, { recursive: true });
  const profile = await mkdtemp(join(nested, "lab-"));
  const local = await startServer(built ? { root: join(sourceRoot, "dist", "site") } : {});
  const processHandle = spawn(chrome, [
    "--headless=new", "--remote-debugging-port=0", "--no-first-run",
    "--disable-background-networking", "--disable-component-update", "--disable-sync",
    "--disable-default-apps", "--no-default-browser-check", "--noerrdialogs",
    "--window-size=1520,1100", `--user-data-dir=${profile}`, "about:blank"
  ], { windowsHide: true, stdio: "ignore" });
  const exited = once(processHandle, "exit").catch(() => {});
  let browser;

  async function close() {
    if (browser) await Promise.race([browser.send("Browser.close").catch(() => {}), delay(800)]);
    await Promise.race([exited, delay(1300)]);
    if (processHandle.exitCode === null) {
      processHandle.kill();
      await Promise.race([exited, delay(700)]);
    }
    browser?.close();
    await local.close();
    await rm(profile, { recursive: true, force: true, maxRetries: 4, retryDelay: 200 });
  }

  try {
    const infoFile = join(profile, "DevToolsActivePort");
    const info = await waitFor(
      () => readFile(infoFile, "utf8").catch(() => null),
      "local Chromium to start",
      15000
    );
    const [port, browserPath] = info.trim().split(/\r?\n/);
    const debugging = `http://127.0.0.1:${port}`;
    browser = await Client.open(`ws://127.0.0.1:${port}${browserPath}`);
    const version = await browser.send("Browser.getVersion");

    async function page() {
      const target = await fetch(`${debugging}/json/new?about:blank`, { method: "PUT" }).then(result => result.json());
      const cdp = await Client.open(target.webSocketDebuggerUrl);
      const errors = [];
      await cdp.send("Page.enable");
      await cdp.send("Runtime.enable");
      cdp.subscribe("Runtime.exceptionThrown", ({ exceptionDetails }) =>
        errors.push(exceptionDetails.exception?.description ?? exceptionDetails.text));

      async function evaluate(source, ...args) {
        const expression = typeof source === "function"
          ? `(${source.toString()})(...${JSON.stringify(args)})`
          : source;
        const { result, exceptionDetails } = await cdp.send("Runtime.evaluate", {
          expression,
          awaitPromise: true,
          returnByValue: true
        });
        if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
        return result.value;
      }

      await cdp.send("Page.navigate", { url: local.url });
      await waitFor(() => evaluate('Boolean(document.querySelector(".survey-frame"))').catch(() => false), "the workbench");
      return {
        cdp,
        evaluate,
        errors,
        close: async () => {
          cdp.close();
          await browser.send("Target.closeTarget", { targetId: target.id }).catch(() => {});
        }
      };
    }
    return { page, browser, version, close };
  } catch (error) {
    await close();
    throw error;
  }
}
