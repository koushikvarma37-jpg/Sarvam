"use client";
// React hook around the Pyodide worker, with a time limit so an endless loop
// in a student's program can't freeze the page.
import { useCallback, useEffect, useRef, useState } from "react";
import { runWithTimeout } from "@/lib/timeout.js";

export type RunResult = { stdout: string; stderr: string; error: string | null; inputUsed: number; ms: number; timedOut?: boolean };

export const TIME_LIMIT_MS = 5000;

export function usePythonRunner() {
  const workerRef = useRef<Worker | null>(null);
  const [ready, setReady] = useState(false);
  const nextId = useRef(0);

  const startWorker = useCallback(() => {
    workerRef.current?.terminate();
    setReady(false);
    const w = new Worker("/py-worker.js");
    w.addEventListener("message", (e) => {
      if (e.data?.type === "ready") setReady(true);
    });
    workerRef.current = w;
  }, []);

  useEffect(() => {
    startWorker();
    return () => workerRef.current?.terminate();
  }, [startWorker]);

  const run = useCallback(
    async (code: string, stdin: string): Promise<RunResult> => {
      const w = workerRef.current;
      if (!w) return { stdout: "", stderr: "", error: "Python is not loaded yet.", inputUsed: 0, ms: 0 };
      const id = ++nextId.current;
      let onMsg: ((e: MessageEvent) => void) | null = null;
      const task = () =>
        new Promise<RunResult>((resolve) => {
          onMsg = (e: MessageEvent) => {
            if (e.data?.type === "result" && e.data.id === id) resolve(e.data.result);
          };
          w.addEventListener("message", onMsg);
          w.postMessage({ id, code, stdin });
        });
      const outcome = await runWithTimeout(task, TIME_LIMIT_MS, () => startWorker());
      if (onMsg) w.removeEventListener("message", onMsg);
      if (outcome.timedOut) {
        return {
          stdout: "",
          stderr: "",
          error: `Stopped after ${TIME_LIMIT_MS / 1000} s. Is there a loop that never ends, or does it wait for more input?`,
          inputUsed: 0,
          ms: TIME_LIMIT_MS,
          timedOut: true,
        };
      }
      return outcome.value;
    },
    [startWorker],
  );

  return { ready, run };
}
