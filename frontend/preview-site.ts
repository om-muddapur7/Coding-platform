import worker from "../dist/server/index.js";

// The preview never trusts identity headers from incoming requests.
Bun.serve({
  hostname: "127.0.0.1",
  port: 3000,
  async fetch(request) {
    const headers = new Headers(request.headers);
    headers.delete("oai-authenticated-user-id");
    headers.delete("oai-authenticated-user-email");
    if (process.env.LOCAL_RUNNER === "1") headers.set("oai-authenticated-user-id", "local-preview");
    return worker.fetch(new Request(request, { headers }), process.env);
  },
});

console.log("Preview at http://127.0.0.1:3000");
