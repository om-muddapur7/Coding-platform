import { rm } from "node:fs/promises";
import { resolve } from "node:path";

const outputDirectory = resolve(import.meta.dir, "../dist/client");
await rm(outputDirectory, { recursive: true, force: true });
const client = await Bun.build({
  entrypoints: [resolve(import.meta.dir, "src/index.html")],
  target: "browser",
  minify: true,
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  outdir: outputDirectory,
});
if (!client.success) throw new AggregateError(client.logs, "Could not build the frontend");
console.log("Built dist/client");
