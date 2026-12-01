import { languages, type Language } from "../frontend/src/languages";
import { assets } from "./assets.generated";

type Environment = {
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
const wandboxCompilers: Record<Language, string> = {
  js: "nodejs-20.17.0",
  py: "cpython-3.14.10",
  "c++": "gcc-13.2.0",
  c: "gcc-13.2.0-c",
  java: "openjdk-jdk-21+35",
  ts: "typescript-5.6.2",
  go: "go-1.24.13",
  rust: "rust-1.85.1",
  ruby: "ruby-3.4.9",
  php: "php-8.3.12",
};
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const securityHeaders = {
  "Content-Security-Policy": "default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'",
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

async function run(request: Request, base: URL | null, env: Environment) {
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
  return base ? runJudge0(input, base, env) : runWandbox(input);
}

function previewOutput(value: unknown) {
  if (typeof value !== "string") return "";
  return value.length > 33000 ? value.slice(0, 33000) + "\n[Output truncated]" : value;
}

async function runWandbox(program: Program) {
  const signal = AbortSignal.timeout(35000);
  try {
    const response = await fetch("https://wandbox.org/api/compile.json", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      signal,
      redirect: "error",
      body: JSON.stringify({
        compiler: wandboxCompilers[program.language],
        code: program.code,
        stdin: program.stdin,
        save: false,
      }),
    });
    if (response.status === 429) return json({ error: "Wandbox is busy. Wait a moment and retry." }, 429);
    if (!response.ok) throw new Error("Submission failed");
    const result = await readJson(response, 1200000);
    if (!result || (typeof result.status !== "string" && !result.signal)) throw new Error("Missing status");
    const success = result.status === "0" && !result.signal;
    return json({
      status: success ? "Completed" : result.signal ? "Stopped" : "Failed",
      success,
      stdout: previewOutput(result.program_output),
      stderr: [success ? null : result.compiler_output, result.compiler_error, result.program_error, result.signal]
        .map(previewOutput).filter(Boolean).join("\n"),
      time: null,
    });
  } catch {
    return runnerFailure(signal);
  }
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

export default {
  async fetch(request: Request, env: Environment) {
    const { pathname } = new URL(request.url);
    const identity = request.headers.get("oai-authenticated-user-id");
    const base = providerUrl(env);
    const ready = !env.JUDGE0_URL || Boolean(base);

    if (pathname === "/api/session" && request.method === "GET") {
      return json({
        user: identity ? { email: request.headers.get("oai-authenticated-user-email") } : null,
        ready,
        provider: ready ? (base ? "Judge0" : "Wandbox") : null,
      });
    }
    if (pathname === "/api/run" && request.method === "POST") {
      if (!identity) return json({ error: "Sign in to run code." }, 401);
      if (!ready) return json({ error: "The execution service is awaiting setup." }, 503);
      return run(request, base, env);
    }

    const asset = Object.hasOwn(assets, pathname) ? assets[pathname] : undefined;
    if (asset && (request.method === "GET" || request.method === "HEAD")) {
      return new Response(request.method === "HEAD" ? null : asset.body, {
        headers: {
          ...securityHeaders,
          "Content-Type": asset.type,
          "Cache-Control": pathname === "/" ? "no-cache" : "public, max-age=86400",
        },
      });
    }
    return json({ error: "Page not found." }, 404);
  },
};
