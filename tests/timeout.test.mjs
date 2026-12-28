// The time limit that stops endless loops. The real kill (terminating the browser worker)
// can only happen in a browser, so here the "loop" is a task that never finishes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { runWithTimeout } from "../lib/timeout.js";

test("a task that never finishes is stopped and onTimeout runs", async () => {
  let killed = 0;
  const r = await runWithTimeout(() => new Promise(() => {}), 50, () => killed++);
  assert.deepEqual(r, { timedOut: true });
  assert.equal(killed, 1);
});

test("a fast task returns its value and onTimeout never runs", async () => {
  let killed = 0;
  const r = await runWithTimeout(async () => "done", 200, () => killed++);
  assert.deepEqual(r, { timedOut: false, value: "done" });
  await new Promise((res) => setTimeout(res, 250));
  assert.equal(killed, 0);
});

test("a task that fails passes its error through", async () => {
  await assert.rejects(runWithTimeout(async () => { throw new Error("boom"); }, 200, () => {}), /boom/);
});

test("a result that arrives after the limit is ignored", async () => {
  let killed = 0;
  const r = await runWithTimeout(() => new Promise((res) => setTimeout(() => res("late"), 120)), 40, () => killed++);
  assert.deepEqual(r, { timedOut: true });
  assert.equal(killed, 1);
});
