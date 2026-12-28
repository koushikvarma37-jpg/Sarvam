"use client";
// Day 1 flow: photo -> Sarvam reads the code -> student fixes misread lines -> run it -> real output.
// Also a first version of the record checker: paste the output written in the record and compare.
import { useMemo, useState } from "react";
import { usePythonRunner, type RunResult } from "@/components/usePythonRunner";
import { compareOutput } from "@/lib/compareOutput.js";

type ReadState = { phase: "idle" } | { phase: "reading"; status: string } | { phase: "done"; partial?: boolean } | { phase: "error"; message: string };

const SAMPLE = `# Sample lab program: sum of digits
n = int(input("Enter a number: "))
total = 0
while n > 0:
    total += n % 10
    n //= 10
print("Sum of digits:", total)`;

export default function Home() {
  const { ready, run } = usePythonRunner();
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [contentType, setContentType] = useState("handwritten");
  const [read, setRead] = useState<ReadState>({ phase: "idle" });
  const [code, setCode] = useState(SAMPLE);
  const [language, setLanguage] = useState("python");
  const [stdin, setStdin] = useState("1234");
  const [result, setResult] = useState<RunResult | null>(null);
  const [running, setRunning] = useState(false);
  const [written, setWritten] = useState("");

  const lineCount = useMemo(() => code.split("\n").length, [code]);
  const check = useMemo(() => (result && written.trim() ? compareOutput(written, result.stdout) : null), [result, written]);

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    setPhotoUrl(URL.createObjectURL(file));
    setRead({ phase: "reading", status: "uploading" });
    const form = new FormData();
    form.append("photo", file);
    form.append("contentType", contentType);
    const start = await fetch("/api/read", { method: "POST", body: form }).then((r) => r.json());
    if (start.error) return setRead({ phase: "error", message: start.error });

    for (let i = 0; i < 80; i++) {
      await new Promise((r) => setTimeout(r, 1500));
      const s = await fetch(`/api/read/${start.jobId}`).then((r) => r.json());
      if (s.error) return setRead({ phase: "error", message: s.error });
      if (!s.done) { setRead({ phase: "reading", status: s.status }); continue; }
      setCode(s.code || "");
      if (s.written) setWritten(s.written);
      setLanguage(s.language || "unknown");
      setResult(null);
      return setRead({ phase: "done", partial: s.partial });
    }
    setRead({ phase: "error", message: "Sarvam took too long. Try again." });
  }

  async function onRun() {
    setRunning(true);
    setResult(await run(code, stdin));
    setRunning(false);
  }

  return (
    <main>
      <h1>Lab Viva Coach</h1>
      <p className="sub">Photograph your lab record, check the code really runs, and check the output you wrote.</p>

      <section>
        <h2>1. Photo of your lab record page</h2>
        <div className="row">
          <input type="file" accept="image/jpeg,image/png,image/tiff,application/pdf" capture="environment" onChange={(e) => onPhoto(e.target.files?.[0])} />
          <select value={contentType} onChange={(e) => setContentType(e.target.value)}>
            <option value="handwritten">Handwritten</option>
            <option value="printed">Printed</option>
            <option value="mixed">Mixed</option>
          </select>
        </div>
        {photoUrl && <p><img className="preview" src={photoUrl} alt="Your lab record page" /></p>}
        {read.phase === "reading" && <p className="muted">Sarvam is reading your page ({read.status})…</p>}
        {read.phase === "error" && <p className="err">{read.message}</p>}
        {read.phase === "done" && <p className="ok">Read. Check each line below against your page and fix anything misread. The output you wrote is in the record checker.{read.partial ? " Some of the page could not be read." : ""}</p>}
      </section>

      <section>
        <h2>2. Fix misread lines</h2>
        <p className="muted">Language guess: {language}. {language === "c" ? "C support comes next; Python runs today." : ""}</p>
        <div className="editor">
          <div className="gutter">{Array.from({ length: lineCount }, (_, i) => i + 1).join("\n")}</div>
          <textarea spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)} aria-label="Code" />
        </div>
      </section>

      <section>
        <h2>3. Run it</h2>
        <p className="muted">Input, one value per line (what you would type when the program asks):</p>
        <textarea className="plain" value={stdin} onChange={(e) => setStdin(e.target.value)} aria-label="Program input" />
        <div className="row" style={{ marginTop: 8 }}>
          <button onClick={onRun} disabled={!ready || running}>{!ready ? "Loading Python…" : running ? "Running…" : "Run"}</button>
        </div>
        {result && (
          <>
            <pre className="out">{result.stdout || "(nothing printed)"}</pre>
            {result.error && <pre className="out err">{result.error}</pre>}
            <p className="muted">Ran in {result.ms} ms, used {result.inputUsed} input line(s).</p>
          </>
        )}
      </section>

      <section>
        <h2>4. Record checker</h2>
        <p className="muted">Paste the output you wrote in your record. Lines that don&apos;t match the real run are marked.</p>
        <textarea className="plain" value={written} onChange={(e) => setWritten(e.target.value)} aria-label="Output written in the record" />
        {!result && written && <p className="muted">Run the code first.</p>}
        {check && (
          <>
            <p className={check.match ? "ok" : "err"}>{check.match ? "Your written output matches the real run." : "Some lines don't match the real run."}</p>
            <table className="diff">
              <thead><tr><th>#</th><th>In your record</th><th>Real output</th></tr></thead>
              <tbody>
                {check.rows.map((r) => (
                  <tr key={r.line} className={r.ok ? "" : "bad"}><td>{r.line}</td><td>{r.written}</td><td>{r.actual}</td></tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </section>
    </main>
  );
}
