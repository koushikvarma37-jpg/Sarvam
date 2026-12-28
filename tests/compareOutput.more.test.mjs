import { test } from "node:test";
import assert from "node:assert/strict";
import { compareOutput } from "../lib/compareOutput.js";

test("an extra line written in the record is flagged", () => {
  const r = compareOutput("a\nb\nc", "a\nb");
  assert.equal(r.match, false);
  assert.equal(r.rows[2].written, "c");
  assert.equal(r.rows[2].actual, "");
});

test("Windows line endings don't count as a mistake", () => {
  assert.equal(compareOutput("1\r\n2\r\n", "1\n2").match, true);
});

test("both empty counts as a match", () => {
  assert.equal(compareOutput("", "").match, true);
});

test("capital letters matter, like a real examiner", () => {
  assert.equal(compareOutput("sum = 10", "Sum = 10").match, false);
});

test("every row reports its line number from 1", () => {
  const r = compareOutput("x\ny\nz", "x\ny\nz");
  assert.deepEqual(r.rows.map((x) => x.line), [1, 2, 3]);
});
