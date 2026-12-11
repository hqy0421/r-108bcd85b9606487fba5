import { copyFile, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { extname, join } from "node:path";
import { sourceRoot } from "./serve.mjs";

async function discover(relative) {
  const entries = await readdir(join(sourceRoot, relative), { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = `${relative}/${entry.name}`;
    if (entry.isDirectory()) files.push(...await discover(path));
    else if ([".js", ".css"].includes(extname(entry.name))) files.push(path);
  }
  return files;
}

const destination = join(sourceRoot, "dist", "site");
const files = ["index.html", ...await discover("app")].sort();
const manifest = [];
for (const file of files) {
  const from = join(sourceRoot, file);
  const parent = file.split("/").slice(0, -1);
  await mkdir(join(destination, ...parent), { recursive: true });
  await copyFile(from, join(destination, file));
  const content = await readFile(from);
  manifest.push({
    file,
    bytes: content.length,
    sha256: createHash("sha256").update(content).digest("hex")
  });
}
await writeFile(join(destination, "asset-manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
console.log(`Built ${files.length} assets, ${manifest.reduce((total, file) => total + file.bytes, 0)} bytes.`);
