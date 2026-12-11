import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const sourceRoot = fileURLToPath(new URL("../", import.meta.url));
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8"
};

function isPublic(pathname) {
  return pathname === "/index.html" || /^\/app\/[a-z/.-]+\.(js|css)$/.test(pathname);
}

async function answer(root, request, response) {
  if (!["GET", "HEAD"].includes(request.method)) {
    response.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }

  let pathname;
  try {
    pathname = new URL(request.url, "http://127.0.0.1").pathname;
  } catch {
    response.writeHead(400).end();
    return;
  }

  if (pathname === "/") pathname = "/index.html";
  const path = resolve(root, pathname.slice(1));
  const prefix = resolve(root) + sep;
  if (!isPublic(pathname) || !path.startsWith(prefix)) {
    response.writeHead(404).end();
    return;
  }

  const info = await stat(path).catch(() => null);
  if (!info?.isFile()) {
    response.writeHead(404).end();
    return;
  }

  response.writeHead(200, {
    "content-type": types[extname(path)],
    "content-length": info.size,
    "cache-control": "no-cache"
  });

  if (request.method === "HEAD") {
    response.end();
    return;
  }

  const read = createReadStream(path);
  read.on("error", error => response.destroy(error));
  read.pipe(response);
}

export async function startServer({ root = sourceRoot, port = 0 } = {}) {
  const server = createServer((request, response) => {
    answer(root, request, response).catch(error => response.destroy(error));
  });
  await new Promise((listen, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", listen);
  });
  return {
    url: `http://127.0.0.1:${server.address().port}/`,
    close: () => new Promise((done, fail) => {
      server.close(error => error ? fail(error) : done());
      server.closeAllConnections();
    })
  };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = process.argv.includes("--dist") ? resolve(sourceRoot, "dist/site") : sourceRoot;
  const port = Number(process.env.PORT || 4173);
  const entry = await startServer({ root, port });
  console.log(`LayoutContainmentLab · ${entry.url}`);
}
