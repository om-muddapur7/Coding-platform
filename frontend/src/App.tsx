import "./index.css";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ClerkProvider, SignInButton, UserButton, useAuth } from "@clerk/react";
import { Braces, ChevronDown, CircleCheck, Code2, Keyboard, LogIn, Play, RotateCcw, Terminal, TriangleAlert } from "lucide-react";
import { languageKeys, languages, type Language } from "./languages";
import { createCloudDrafts, type CloudDrafts } from "./cloud-drafts";
import { runWandbox, type RunResult } from "./wandbox";

type Session = {
  clerkPublishableKey: string | null;
  supabase: { url: string; publishableKey: string } | null;
  localRunner: boolean;
  ready: boolean;
  provider: string | null;
};

async function runJudge0(language: Language, code: string, stdin: string, getToken?: () => Promise<string | null>): Promise<RunResult> {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (getToken) {
    const token = await getToken();
    if (!token) throw new Error("Sign in again to run code.");
    headers.set("Authorization", `Bearer ${token}`);
  }
  const response = await fetch("/api/run", {
    method: "POST",
    headers,
    body: JSON.stringify({ language, code, stdin }),
    signal: AbortSignal.timeout(24_000),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Execution failed. Try again.");
  return result;
}

function draftKey(language: Language, owner?: string) {
  return owner ? `code-runner:draft:${owner}:${language}` : `code-runner:draft:${language}`;
}

function readDraft(language: Language, owner?: string) {
  try {
    return localStorage.getItem(draftKey(language, owner)) ?? languages[language].sample;
  } catch {
    return languages[language].sample;
  }
}

function saveDraft(language: Language, value: string, owner?: string) {
  try {
    localStorage.setItem(draftKey(language, owner), value);
  } catch {
    // The current editor contents are still kept in memory.
  }
}

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [sessionError, setSessionError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/session", { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Session unavailable");
        return response.json();
      })
      .then(setSession)
      .catch(() => { if (!controller.signal.aborted) setSessionError(true); });
    return () => controller.abort();
  }, []);

  if (session?.clerkPublishableKey && !session.localRunner) {
    return (
      <ClerkProvider publishableKey={session.clerkPublishableKey} telemetry={{ disabled: true }}
        afterSignOutUrl="/" signInFallbackRedirectUrl="/" signUpFallbackRedirectUrl="/">
        <ClerkWorkspace session={session} />
      </ClerkProvider>
    );
  }
  return <Workspace session={session} signedIn={Boolean(session?.localRunner)}
    authMessage={sessionError ? "Couldn’t load sign-in status." : session ? "Clerk sign-in is awaiting setup." : "Checking connection…"} />;
}

function ClerkWorkspace({ session }: { session: Session }) {
  const { isLoaded, isSignedIn, getToken, userId } = useAuth();
  const draftOwner = isSignedIn ? userId ?? undefined : undefined;
  const cloud = draftOwner && session.supabase ? createCloudDrafts(session.supabase, getToken) : undefined;
  const account = isLoaded ? (isSignedIn ? <UserButton /> : (
    <SignInButton mode="modal">
      <button className="button secondary"><LogIn size={16} /> Sign in</button>
    </SignInButton>
  )) : null;
  return <Workspace key={draftOwner ?? "guest"} session={session} signedIn={Boolean(isSignedIn)} getToken={getToken}
    authMessage={isLoaded ? "Sign in to run code." : "Loading sign-in…"} account={account}
    draftOwner={draftOwner} cloud={cloud} />;
}

function Workspace({ session, signedIn, getToken, authMessage, account, draftOwner, cloud }: {
  session: Session | null;
  signedIn: boolean;
  getToken?: () => Promise<string | null>;
  authMessage: string;
  account?: ReactNode;
  draftOwner?: string;
  cloud?: CloudDrafts;
}) {
  const [language, setLanguage] = useState<Language>("js");
  const [drafts, setDrafts] = useState(() => Object.fromEntries(
    languageKeys.map((key) => [key, readDraft(key, draftOwner)]),
  ) as Record<Language, string>);
  const [stdin, setStdin] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);
  const [error, setError] = useState("");
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudMessage, setCloudMessage] = useState("");
  const [tab, setTab] = useState<"output" | "errors">("output");
  const editor = useRef<HTMLTextAreaElement>(null);
  const lineNumbers = useRef<HTMLDivElement>(null);
  const running = useRef(false);
  const cloudRequest = useRef(false);
  const code = drafts[language];
  const lines = code.split("\n").length;

  function updateCode(value: string) {
    setDrafts((previous) => ({ ...previous, [language]: value }));
    saveDraft(language, value, draftOwner);
  }

  async function manageCloudDraft(action: "save" | "load") {
    if (!cloud || cloudRequest.current) return;
    cloudRequest.current = true;
    setCloudBusy(true);
    setCloudMessage("");
    try {
      if (action === "save") {
        await cloud.save(language, code);
        setCloudMessage(`Saved ${languages[language].file} to your account.`);
        return;
      }
      const saved = await cloud.load(language);
      if (saved === null) {
        setCloudMessage("No cloud copy for this language yet.");
        return;
      }
      const current = editor.current?.value;
      if (current === undefined) return;
      if (current === saved) {
        setCloudMessage("Your browser draft matches the cloud copy.");
        return;
      }
      if (current !== languages[language].sample && !window.confirm("Replace this browser draft with your cloud copy?")) {
        setCloudMessage("Kept your browser draft.");
        return;
      }
      updateCode(saved);
      setCloudMessage(`Loaded ${languages[language].file} from your account.`);
    } catch (problem) {
      setCloudMessage(problem instanceof Error && problem.name === "Error"
        ? problem.message : "The cloud draft request didn’t finish. Try again.");
    } finally {
      cloudRequest.current = false;
      setCloudBusy(false);
    }
  }

  async function runCode() {
    if (running.current || !signedIn || !session?.ready || !code.trim()) return;
    running.current = true;
    setBusy(true);
    setError("");
    setResult(null);
    setTab("output");
    try {
      const data = await (session.provider === "Wandbox" ? runWandbox(language, code, stdin) : runJudge0(language, code, stdin, getToken));
      setResult(data);
      if (!data.stdout && data.stderr) setTab("errors");
    } catch (problem) {
      setError(problem instanceof Error && problem.name === "Error"
        ? problem.message : "The runner did not respond. Try again.");
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  const output = result?.[tab === "output" ? "stdout" : "stderr"];
  const canRun = Boolean(signedIn && session?.ready && code.trim() && !busy);

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="/"><span className="brand-icon"><Code2 size={21} /></span>Code Runner</a>
          {account}
        </div>
      </header>

      <main>
        <div className="intro">
          <h1>Coding workspace</h1>
          <p>Write, run, and test code in {languageKeys.length} languages.</p>
        </div>

        <div className="workspace">
          <section className="panel editor-panel" aria-labelledby="editor-heading">
            <div className="panel-header">
              <h2 id="editor-heading"><Braces size={18} /> Editor</h2>
              <div className="select-wrap">
                <select aria-label="Programming language" value={language} disabled={busy || cloudBusy}
                  onChange={(event) => {
                    setLanguage(event.target.value as Language);
                    setResult(null);
                    setError("");
                    setCloudMessage("");
                    setTab("output");
                  }}>
                  {languageKeys.map((key) => <option key={key} value={key}>{languages[key].name}</option>)}
                </select>
                <ChevronDown size={15} aria-hidden="true" />
              </div>
            </div>
            <div className="filebar"><span><span className="file-dot" />{languages[language].file}</span></div>
            <div className="editor-surface">
              <div className="line-numbers" aria-hidden="true" ref={lineNumbers}>
                {Array.from({ length: lines }, (_, index) => <div key={index}>{index + 1}</div>)}
              </div>
              <textarea aria-label="Source code" ref={editor} value={code} maxLength={24000} spellCheck={false}
                autoCorrect="off" autoCapitalize="off" wrap="off" onChange={(event) => updateCode(event.target.value)}
                onScroll={(event) => { if (lineNumbers.current) lineNumbers.current.scrollTop = event.currentTarget.scrollTop; }}
                onKeyDown={(event) => {
                  if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
                    event.preventDefault();
                    void runCode();
                  }
                }} />
            </div>
            <div className="editor-footer">
              <button className="button quiet" disabled={busy || cloudBusy || code === languages[language].sample}
                onClick={() => {
                  if (window.confirm("Replace this draft with the starter code?")) {
                    updateCode(languages[language].sample);
                    editor.current?.focus();
                  }
                }}><RotateCcw size={15} /> Reset code</button>
              {cloud && <div className="run-actions">
                <button className="button quiet" disabled={cloudBusy} onClick={() => void manageCloudDraft("save")}>Save to cloud</button>
                <button className="button quiet" disabled={cloudBusy} onClick={() => void manageCloudDraft("load")}>Load cloud copy</button>
              </div>}
              <div className="run-actions">
                <span className="shortcut"><Keyboard size={16} /> <kbd>Ctrl / ⌘ + Enter</kbd></span>
                <button className="button primary" disabled={!canRun} onClick={() => void runCode()}><Play size={16} fill="currentColor" /> {busy ? "Running…" : "Run code"}</button>
              </div>
            </div>
          </section>

          <div className="side">
            <section className="panel output-panel" aria-labelledby="console-heading">
              <div className="panel-header">
                <h2 id="console-heading"><Terminal size={18} /> Console</h2>
                <span className={`status ${result?.success ? "success" : result || error ? "failure" : ""}`} aria-live="polite">
                  <span />{busy ? "Running" : error ? "Error" : result?.status ?? "Idle"}
                </span>
              </div>
              <div className="console-tabs" aria-label="Console streams">
                <button aria-pressed={tab === "output"} onClick={() => setTab("output")}>Output</button>
                <button aria-pressed={tab === "errors"} onClick={() => setTab("errors")}>Errors{result?.stderr && <span className="error-dot" />}</button>
              </div>
              <div className="console-body" aria-live="polite">
                {output ? <pre>{output}</pre> : <div className="empty">
                  <span className="empty-icon">{error ? <TriangleAlert size={23} /> : result ? <CircleCheck size={23} /> : <Terminal size={23} />}</span>
                  <strong>{error ? "Couldn’t run this program" : busy ? "Waiting for the runner" : result ? (tab === "output" ? "No output" : "No errors") : "No output yet"}</strong>
                  <p>{error || (busy ? "Your program is in the execution queue." : result ? "This stream is empty." : "Run your code to see the result here.")}</p>
                </div>}
              </div>
              <div className="console-footer">{result?.time != null ? `Execution time ${result.time} s` : "Standard output and errors"}</div>
            </section>

            <section className="panel input-panel">
              <div className="panel-header"><h2><label htmlFor="stdin"><Keyboard size={18} /> Standard input</label></h2><span className="muted">Optional</span></div>
              <textarea id="stdin" placeholder="Enter input for your program" value={stdin} maxLength={8000} spellCheck={false} onChange={(event) => setStdin(event.target.value)} />
            </section>
          </div>
        </div>

        <footer className="footer">
          <span aria-live="polite">{cloudMessage || (cloudBusy ? "Working with your cloud draft…" : "Drafts are saved in this browser.")}</span>
          <span role="status">{session && !session.ready ? "Execution service is awaiting setup." : signedIn && session ? `Runs send code and input to ${session.provider}.` : authMessage}</span>
        </footer>
      </main>
    </div>
  );
}

export default App;
