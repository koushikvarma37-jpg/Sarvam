// Read one lab record photo with Sarvam Document AI from the command line.
// Usage (key in .env.local): npm run read-photo -- path/to/photo.jpg [handwritten|printed|mixed]
// Handy for the test-photo accuracy check and as the repo's first Sarvam API call.
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { SarvamAIClient } from "sarvamai";
import { resultsToCode } from "../lib/extractCode.js";

const [path, contentType = "handwritten"] = process.argv.slice(2);
if (!path) {
  console.error("Usage: npm run read-photo -- path/to/photo.jpg [handwritten|printed|mixed]");
  process.exit(1);
}
if (!process.env.SARVAM_API_KEY) {
  console.error("Put SARVAM_API_KEY in .env.local first (copy .env.example to .env.local).");
  process.exit(1);
}

const client = new SarvamAIClient({ apiSubscriptionKey: process.env.SARVAM_API_KEY });
const data = readFileSync(path);
const job = await client.docAi.parse({
  file: [{ data, filename: basename(path) }],
  language: "en-IN",
  output_format: "md",
  content_type: contentType,
  auto_orient: true,
});
console.error(`Job ${job.job_id} started`);

const terminal = new Set(["completed", "partially_completed", "failed", "rejected"]);
let status;
for (let i = 0; i < 80; i++) {
  await new Promise((r) => setTimeout(r, 1500));
  status = await client.docAi.getStatus(job.job_id);
  if (terminal.has(status.status)) break;
}
if (!status || !terminal.has(status.status)) {
  console.error("Timed out waiting for Sarvam.");
  process.exit(1);
}
if (status.status === "failed" || status.status === "rejected") {
  console.error("Sarvam could not read it:", status.error);
  process.exit(1);
}
const results = await client.docAi.getResults(job.job_id);
const { code, language } = resultsToCode(results);
console.error(`Status: ${status.status}, language guess: ${language}\n`);
console.log(code);
