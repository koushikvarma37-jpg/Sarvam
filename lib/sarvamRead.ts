// Server-only: talks to Sarvam Document AI (Sarvam Vision) to read a lab record photo.
// The API key stays on the server; the browser never sees it.
import { SarvamAIClient } from "sarvamai";
import { resultsToCode } from "./extractCode.js";

export type ContentType = "handwritten" | "printed" | "mixed";

// Only the parts of the SDK client this file uses, so tests can pass a fake one.
export type DocAiLike = {
  docAi: {
    parse: (req: any) => Promise<{ job_id: string; status: string }>;
    getStatus: (jobId: string) => Promise<{ status: string; error?: unknown }>;
    getResults: (jobId: string) => Promise<any>;
  };
};

export function makeClient(): DocAiLike {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new Error("SARVAM_API_KEY is not set. Copy .env.example to .env.local and add your key.");
  return new SarvamAIClient({ apiSubscriptionKey: key }) as unknown as DocAiLike;
}

/** Step 1: upload the photo and start a Parse job. Returns the job id straight away. */
export async function startRead(file: File, contentType: ContentType = "handwritten", c: DocAiLike = makeClient()) {
  const job = await c.docAi.parse({
    file: [file],
    language: "en-IN", // code is written in English letters
    output_format: "md",
    content_type: contentType,
    auto_orient: true, // phone photos are often sideways
  });
  return { jobId: job.job_id, status: job.status };
}

const TERMINAL = new Set(["completed", "partially_completed", "failed", "rejected"]);

/** Step 2: check the job. When it's done, return the code text. */
export async function checkRead(jobId: string, c: DocAiLike = makeClient()) {
  const status = await c.docAi.getStatus(jobId);
  if (!TERMINAL.has(status.status)) {
    return { done: false as const, status: status.status };
  }
  if (status.status === "failed" || status.status === "rejected") {
    return { done: true as const, status: status.status, error: JSON.stringify(status.error ?? "Sarvam could not read this photo.") };
  }
  const results = await c.docAi.getResults(jobId);
  if (results?.type !== "digitise") {
    return { done: true as const, status: status.status, error: `Unexpected result type: ${results?.type}` };
  }
  const { code, written, language } = resultsToCode(results);
  return { done: true as const, status: status.status, code, written, language, partial: status.status === "partially_completed" };
}
