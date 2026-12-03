import { readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { clerkFrontendOrigin } from "../server/clerk-origin.js";
import { publicSupabaseConfig } from "../server/supabase-config.js";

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

const clerk = clerkFrontendOrigin(process.env.CLERK_PUBLISHABLE_KEY?.trim());
const supabase = publicSupabaseConfig(process.env);
const connections = ["'self'", "https://wandbox.org"];
if (clerk) connections.push(clerk, "https://img.clerk.com", "https://*.protect.clerk.com:*");
if (supabase) connections.push(supabase.url);
const policy = [
  "default-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  `connect-src ${connections.join(" ")}`,
  ...(clerk ? [
    `script-src 'self' ${clerk} https://challenges.cloudflare.com https://*.protect.clerk.com`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' https://img.clerk.com data:",
    "worker-src 'self' blob:",
    "frame-src 'self' https://challenges.cloudflare.com https://*.protect.clerk.com",
  ] : []),
].join("; ");
const entry = resolve(outputDirectory, "index.html");
const html = await readFile(entry, "utf8");
await writeFile(entry, html.replace("<head>", `<head>\n  <meta http-equiv="Content-Security-Policy" content="${policy}">`));
console.log("Built dist/client");
