import type { Language } from "./languages";

export type RunResult = { status: string; success: boolean; stdout: string; stderr: string; time: string | null };

const compilers: Record<Language, string> = {
  js: "nodejs-20.17.0",
  py: "cpython-3.14.10",
  "c++": "gcc-13.2.0",
  c: "gcc-13.2.0-c",
  java: "openjdk-jdk-21+35",
  ts: "typescript-5.6.2",
  bash: "bash",
  lua: "lua-5.4.7",
  ruby: "ruby-3.4.9",
  php: "php-8.3.12",
};

function previewOutput(value: unknown) {
  if (typeof value !== "string") return "";
  return value.length > 33000 ? value.slice(0, 33000) + "\n[Output truncated]" : value;
}

export async function runWandbox(language: Language, code: string, stdin: string): Promise<RunResult> {
  const response = await fetch("https://wandbox.org/api/compile.json", {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    signal: AbortSignal.timeout(35000),
    credentials: "omit",
    redirect: "error",
    body: JSON.stringify({ compiler: compilers[language], code, stdin, save: false }),
  });
  if (response.status === 429) throw new Error("Wandbox is busy. Wait a moment and try again.");
  if (!response.ok) throw new Error("Wandbox could not finish this run. Try again.");
  const result = await response.json();
  if (!result || (typeof result.status !== "string" && !result.signal)) {
    throw new Error("Wandbox returned an incomplete result. Try again.");
  }
  const success = result.status === "0" && !result.signal;
  return {
    status: success ? "Completed" : result.signal ? "Stopped" : "Failed",
    success,
    stdout: previewOutput(result.program_output),
    stderr: [success ? null : result.compiler_output, result.compiler_error, result.program_error, result.signal]
      .map(previewOutput).filter(Boolean).join("\n"),
    time: null,
  };
}
