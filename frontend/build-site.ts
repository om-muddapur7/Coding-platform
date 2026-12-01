import { mkdir, copyFile, writeFile } from "node:fs/promises";
import { basename, resolve } from "node:path";

const root = resolve(import.meta.dir, "..");
const dist = resolve(root, "dist");
const server = resolve(root, "server");
const client = await Bun.build({
  entrypoints: [resolve(import.meta.dir, "src/index.html")],
  target: "browser",
  minify: true,
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  outdir: resolve(dist, "client"),
});
if (!client.success) throw new AggregateError(client.logs, "Could not build the frontend");

const types: Record<string, string> = {
  html: "text/html; charset=utf-8",
  js: "application/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
};
const assets: Record<string, { body: string; type: string }> = {};
for (const output of client.outputs) {
  const file = basename(output.path);
  const type = types[file.split(".").at(-1) ?? ""];
  if (!type) throw new Error(`Unexpected frontend asset ${file}`);
  assets[file === "index.html" ? "/" : "/" + file] = { body: await output.text(), type };
}
if (!assets["/"]) throw new Error("Missing the frontend entry point");

await writeFile(resolve(server, "assets.generated.ts"),
  `export const assets: Record<string, { body: string; type: string }> = ${JSON.stringify(assets)};\n`);
const worker = await Bun.build({
  entrypoints: [resolve(server, "index.ts")],
  target: "browser",
  format: "esm",
  outdir: resolve(dist, "server"),
});
if (!worker.success) throw new AggregateError(worker.logs, "Could not build the hosting Worker");

await mkdir(resolve(dist, ".openai"), { recursive: true });
await copyFile(resolve(root, ".openai", "hosting.json"), resolve(dist, ".openai", "hosting.json"));
console.log("Built dist/server/index.js");
