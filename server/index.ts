import { languages, type Language } from "../frontend/src/languages.js";
import { authHandler, authReady, readUser, type AuthEnvironment, type User } from "./auth.js";

type Environment = AuthEnvironment & {
  JUDGE0_URL?: string;
  JUDGE0_TOKEN?: string;
  JUDGE0_RAPIDAPI_KEY?: string;
};
type JudgeResult = {
  status?: { id: number; description: string };
  stdout?: string | null;
  stderr?: string | null;
  compile_output?: string | null;
  message?: string | null;
  time?: string | null;
};

const sourceLimit = 24000;
const stdinLimit = 8000;
const encoder = new TextEncoder();
const decoder = new TextDecoder();
export const securityHeaders = {
  "Content-Security-Policy": "default-src 'self'; connect-src 'self' https://wandbox.org; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
};

function json(value: unknown, status = 200) {
  return Response.json(value, { status, headers: { ...securityHeaders, "Cache-Control": "no-store" } });
}

function providerUrl(env: Environment) {
  try {
    const url = new URL(env.JUDGE0_URL ?? "");
    if (url.protocol === "https:" && !url.username && !url.password && !url.search && !url.hash) {
      return url;
    }
  } catch {
    return null;
  }
  return null;
}

function toBase64(value: string) {
  return btoa(Array.from(encoder.encode(value), (byte) => String.fromCharCode(byte)).join(""));
}

function fromBase64(value?: string | null) {
  if (!value) return "";
  const preview = value.slice(0, 44000);
  const output = decoder.decode(Uint8Array.from(atob(preview), (char) => char.charCodeAt(0)));
  return preview.length < value.length ? output + "\n[Output truncated]" : output;
}

async function readJson(message: Request | Response, maxBytes: number) {
  const reader = message.body?.getReader();
  if (!reader) throw new Error("Missing body");
  const parts: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new Error("Body too large");
      }
      parts.push(chunk.value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) {
    bytes.set(part, offset);
    offset += part.byteLength;
  }
  return JSON.parse(decoder.decode(bytes));
}

type Program = { language: Language; code: string; stdin: string };

async function run(request: Request, base: URL, env: Environment) {
  if (request.headers.get("Origin") !== new URL(request.url).origin) {
    return json({ error: "This request must come from the coding workspace." }, 403);
  }
  if (request.headers.get("Content-Type")?.split(";")[0]?.trim() !== "application/json") {
    return json({ error: "Send the program as JSON." }, 415);
  }

  let input;
  try {
    input = await readJson(request, 200000);
  } catch {
    return json({ error: "The request is invalid or too large." }, 400);
  }
  if (!input || typeof input.language !== "string" || !Object.hasOwn(languages, input.language)
    || typeof input.code !== "string" || !input.code.trim() || input.code.length > sourceLimit
    || typeof input.stdin !== "string" || input.stdin.length > stdinLimit) {
    return json({ error: "Choose a supported language and enter code within the editor limits." }, 400);
  }
  return runJudge0(input, base, env);
}

function runnerFailure(signal: AbortSignal) {
  return signal.aborted
    ? json({ error: "The execution service took too long. Try again." }, 504)
    : json({ error: "The execution service could not finish this run. Try again." }, 502);
}

async function runJudge0(program: Program, base: URL, env: Environment) {

  const headers = new Headers({ Accept: "application/json", "Content-Type": "application/json" });
  if (env.JUDGE0_TOKEN) headers.set("X-Auth-Token", env.JUDGE0_TOKEN);
  if (env.JUDGE0_RAPIDAPI_KEY) {
    headers.set("X-RapidAPI-Key", env.JUDGE0_RAPIDAPI_KEY);
    headers.set("X-RapidAPI-Host", base.hostname);
  }

  const signal = AbortSignal.timeout(17000);
  const endpoint = base.href.replace(/\/$/, "") + "/submissions";
  try {
    const submission = await fetch(endpoint + "?base64_encoded=true&wait=false", {
      method: "POST",
      headers,
      signal,
      redirect: "error",
      body: JSON.stringify({
        language_id: languages[program.language].id,
        source_code: toBase64(program.code),
        stdin: toBase64(program.stdin),
        cpu_time_limit: 2,
        wall_time_limit: 6,
        max_file_size: 256,
        enable_network: false,
      }),
    });
    if (!submission.ok) throw new Error("Submission failed");
    const { token } = await readJson(submission, 4096);
    if (typeof token !== "string" || !/^[a-z0-9-]{1,100}$/i.test(token)) throw new Error("Invalid token");

    while (!signal.aborted) {
      await new Promise((resolve) => setTimeout(resolve, 1100));
      const response = await fetch(
        `${endpoint}/${encodeURIComponent(token)}?base64_encoded=true&fields=status,stdout,stderr,compile_output,message,time`,
        { headers, signal, redirect: "error" },
      );
      if (!response.ok) throw new Error("Result unavailable");
      const result: JudgeResult = await readJson(response, 1200000);
      if (!result.status || typeof result.status.id !== "number") throw new Error("Missing status");
      if (result.status.id < 3) continue;
      return json({
        status: result.status.description,
        success: result.status.id === 3,
        stdout: fromBase64(result.stdout),
        stderr: [result.compile_output, result.stderr, result.message].filter(Boolean).map(fromBase64).join("\n"),
        time: result.time ?? null,
      });
    }
    return json({ error: "The execution service took too long. Try again." }, 504);
  } catch {
    return runnerFailure(signal);
  }
}

export async function apiHandler(request: Request, env: Environment, localUser?: User) {
  const url = new URL(request.url);
  if (url.pathname === "/api/index" || url.pathname === "/api" || url.pathname === "/api/") {
    const route = url.searchParams.get("__route");
    if (!route || !/^[a-z]+(?:\/[a-z]+)*$/.test(route)) return json({ error: "Page not found." }, 404);
    url.pathname = "/api/" + route;
    url.searchParams.delete("__route");
    request = new Request(url, request);
  }

  const { pathname } = url;
  if (pathname.startsWith("/api/auth/")) return authHandler(request, env);

  const base = providerUrl(env);
  if (pathname === "/api/session" && request.method === "GET") {
    const ready = !env.JUDGE0_URL || Boolean(base);
    return json({
      user: localUser ?? await readUser(request, env),
      signInAvailable: authReady(request, env),
      ready,
      provider: ready ? (base ? "Judge0" : "Wandbox") : null,
    });
  }
  if (pathname === "/api/run" && request.method === "POST") {
    if (!(localUser ?? await readUser(request, env))) return json({ error: "Sign in to run code." }, 401);
    if (!base) return json({ error: "This server requires a Judge0 endpoint for API execution." }, 503);
    return run(request, base, env);
  }
  return json({ error: "Page not found." }, 404);
}
