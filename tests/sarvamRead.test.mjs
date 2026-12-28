// The Sarvam calls, with a fake client so no API key or credits are needed.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { startRead, checkRead, makeClient } from "../lib/sarvamRead.ts";

function fakeClient({ statuses = ["completed"], results, error } = {}) {
  const calls = { parse: [], status: 0, results: 0 };
  let i = 0;
  return {
    calls,
    docAi: {
      parse: async (req) => { calls.parse.push(req); return { job_id: "job_123", status: "pending" }; },
      getStatus: async () => { calls.status++; const s = statuses[Math.min(i++, statuses.length - 1)]; return { status: s, error }; },
      getResults: async () => { calls.results++; return results; },
    },
  };
}

const digitise = {
  type: "digitise",
  documents: [{ pages: [{ blocks: [{ text: "```python", reading_order: 1 }, { text: "print(\u201Chi\u201D)", reading_order: 2 }, { text: "```", reading_order: 3 }] }] }],
};

beforeEach(() => { delete process.env.SARVAM_API_KEY; });

test("without SARVAM_API_KEY the error says how to fix it", () => {
  assert.throws(() => makeClient(), /SARVAM_API_KEY is not set/);
});

test("startRead sends the handwritten, English, Markdown, auto-rotate settings", async () => {
  const c = fakeClient();
  const f = new File([new Uint8Array(5)], "page.jpg", { type: "image/jpeg" });
  const r = await startRead(f, "handwritten", c);
  assert.deepEqual(r, { jobId: "job_123", status: "pending" });
  const req = c.calls.parse[0];
  assert.equal(req.language, "en-IN");
  assert.equal(req.output_format, "md");
  assert.equal(req.content_type, "handwritten");
  assert.equal(req.auto_orient, true);
  assert.equal(req.file[0], f);
});

test("startRead passes the printed setting through", async () => {
  const c = fakeClient();
  await startRead(new File(["x"], "p.png", { type: "image/png" }), "printed", c);
  assert.equal(c.calls.parse[0].content_type, "printed");
});

test("a job still running reports done: false and doesn't fetch results", async () => {
  const c = fakeClient({ statuses: ["running"] });
  const r = await checkRead("job_123", c);
  assert.deepEqual(r, { done: false, status: "running" });
  assert.equal(c.calls.results, 0);
});

test("polling: pending, then running, then completed returns clean code", async () => {
  const c = fakeClient({ statuses: ["pending", "running", "completed"], results: digitise });
  assert.equal((await checkRead("job_123", c)).done, false);
  assert.equal((await checkRead("job_123", c)).done, false);
  const r = await checkRead("job_123", c);
  assert.equal(r.done, true);
  assert.equal(r.code, 'print("hi")');
  assert.equal(r.language, "python");
  assert.equal(r.partial, false);
});

test("a partly read page is marked partial", async () => {
  const r = await checkRead("job_123", fakeClient({ statuses: ["partially_completed"], results: digitise }));
  assert.equal(r.partial, true);
});

test("a failed job returns Sarvam's error and no code", async () => {
  const r = await checkRead("job_123", fakeClient({ statuses: ["failed"], error: { message: "blurry" } }));
  assert.equal(r.done, true);
  assert.match(r.error, /blurry/);
  assert.equal(r.code, undefined);
});

test("a rejected job returns a friendly default error", async () => {
  const r = await checkRead("job_123", fakeClient({ statuses: ["rejected"] }));
  assert.match(r.error, /could not read/);
});

test("results of the wrong type are reported, not crashed on", async () => {
  const r = await checkRead("job_123", fakeClient({ statuses: ["completed"], results: { type: "extract" } }));
  assert.match(r.error, /Unexpected result type: extract/);
});
