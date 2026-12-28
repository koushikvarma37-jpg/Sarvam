import { test } from "node:test";
import assert from "node:assert/strict";
import { compareOutput } from "../lib/compareOutput.js";

test("same output with different spacing matches", () => {
  const r = compareOutput("Sum of digits:  10\n\n", "Sum of digits: 10");
  assert.equal(r.match, true);
});

test("a wrong line is flagged with its line number", () => {
  const r = compareOutput("1\n4\n9\n15", "1\n4\n9\n16");
  assert.equal(r.match, false);
  assert.deepEqual(r.rows.filter((x) => !x.ok).map((x) => x.line), [4]);
});

test("a missing line is flagged", () => {
  const r = compareOutput("a\nb", "a\nb\nc");
  assert.equal(r.match, false);
  assert.equal(r.rows[2].written, "");
  assert.equal(r.rows[2].actual, "c");
});
