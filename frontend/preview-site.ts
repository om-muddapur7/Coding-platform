import { resolve } from "node:path";
import { apiHandler, securityHeaders } from "../server/index.js";

Bun.serve({
  hostname: "127.0.0.1",
  port: 3000,
  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith("/api/")) {
      const localUser = process.env.LOCAL_RUNNER === "1" ? { name: "local-preview" } : undefined;
      return apiHandler(request, process.env, localUser);
    }
    if (!["GET", "HEAD"].includes(request.method)) return new Response(null, { status: 405 });
    if (pathname !== "/" && !/^\/[\w.-]+\.(css|js)$/.test(pathname)) return new Response(null, { status: 404 });
    const file = Bun.file(resolve(import.meta.dir, "../dist/client", pathname === "/" ? "index.html" : pathname.slice(1)));
    if (!(await file.exists())) return new Response(null, { status: 404 });
    return new Response(request.method === "HEAD" ? null : file, {
      headers: { ...securityHeaders, "Content-Type": file.type },
    });
  },
});

console.log("Preview at http://127.0.0.1:3000");
