// Edge cases from real lab records and real phone uploads.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { loadPyodide } from "pyodide";
import { cleanCode, guessLanguage, resultsToCode, splitRecord } from "../lib/extractCode.js";
import { compareOutput } from "../lib/compareOutput.js";
import { validatePhoto, MAX_BYTES } from "../lib/validatePhoto.js";

const src = readFileSync(new URL("../public/run-core.js", import.meta.url), "utf8");
const mod = { exports: {} };
vm.runInNewContext(src, { module: mod, Date, String });
const { runPython } = mod.exports;

let py;
before(async () => {
  py = await loadPyodide();
});

// --- Reading the photo text ---

test("zero-width characters from OCR are removed", () => {
  assert.equal(cleanCode("pri\u200Bnt(1)\uFEFF"), "print(1)");
});

test("a multiplication sign becomes *", () => {
  assert.equal(cleanCode("area = l × b"), "area = l * b");
});

test("a division sign becomes /", () => {
  assert.equal(cleanCode("avg = s ÷ n"), "avg = s / n");
});

test("prime marks used as quotes become straight quotes", () => {
  assert.equal(cleanCode("print(\u2032hi\u2032, \u2033x\u2033)"), "print('hi', \"x\")");
});

test("a minus sign from OCR becomes a hyphen", () => {
  assert.equal(cleanCode("x = 5 \u2212 3"), "x = 5 - 3");
});

test("a closing fence at the very end leaves no stray backticks", () => {
  assert.equal(cleanCode("```python\nprint(1)\n```"), "print(1)");
});

test("empty code is guessed as unknown", () => {
  assert.equal(guessLanguage(""), "unknown");
});

test("results with no documents give empty code, not a crash", () => {
  assert.deepEqual(resultsToCode({}), { code: "", written: "", language: "unknown" });
});

// --- Record checker ---

test("tabs in the written output count as spaces", () => {
  assert.equal(compareOutput("a\tb", "a b").match, true);
});

test("an extra line in the real run is flagged", () => {
  const r = compareOutput("1\n2", "1\n2\n3");
  assert.equal(r.match, false);
  assert.deepEqual(r.rows[2], { line: 3, written: "", actual: "3", ok: false });
});

test("the sum-of-digits record with a wrong answer flags only line 2", () => {
  const r = compareOutput("Enter a number: 1234\nSum of digits: 9", "Enter a number: 1234\nSum of digits: 10");
  assert.deepEqual(r.rows.map((x) => x.ok), [true, false]);
});

// --- Photo checks ---

test("a photo exactly 10 MB is accepted", () => {
  assert.equal(validatePhoto({ type: "image/jpeg", size: MAX_BYTES }), null);
});

test("an iPhone HEIC photo gets a clear message", () => {
  const r = validatePhoto({ type: "image/heic", size: 1000 });
  assert.equal(r.status, 400);
  assert.match(r.error, /JPEG/);
});

test("a photo with no file type is refused, not sent", () => {
  assert.equal(validatePhoto({ type: "", size: 1000 }).status, 400);
});

// --- Running the code ---

test("sys.exit() ends the program without an error, like a terminal", async () => {
  const r = await runPython(py, "import sys\nprint('bye')\nsys.exit(0)\nprint('never')", "");
  assert.equal(r.error, null);
  assert.equal(r.stdout, "bye");
});

test("exit() with a message is not treated as a crash", async () => {
  const r = await runPython(py, "print('a')\nexit()", "");
  assert.equal(r.error, null);
});

test("a blank line in the middle of the input is read as empty, not end of input", async () => {
  const r = await runPython(py, "a = input()\nb = input()\nc = input()\nprint([a, b, c])", "5\n\n3");
  assert.equal(r.error, null);
  assert.match(r.stdout, /\['5', '', '3'\]/);
});

test("input() with no prompt echoes just the typed value", async () => {
  const r = await runPython(py, "x = input()\nprint('got', x)", "7");
  assert.equal(r.stdout, "7\ngot 7");
});

test("division by zero comes back as a short ZeroDivisionError", async () => {
  const r = await runPython(py, "print(1/0)", "");
  assert.match(r.error, /ZeroDivisionError/);
  assert.ok(r.error.split("\n").length <= 3);
});

test("a long output of 2000 lines is kept whole", async () => {
  const r = await runPython(py, "for i in range(2000):\n    print(i)", "");
  const lines = r.stdout.split("\n");
  assert.equal(lines.length, 2000);
  assert.equal(lines[1999], "1999");
});

test("after a program calls exit(), the next run can still read input", async () => {
  await runPython(py, "exit()", "");
  const r = await runPython(py, "n = int(input('n: '))\nprint(n * 2)", "21");
  assert.equal(r.error, null);
  assert.equal(r.stdout, "n: 21\n42");
});

test("sys.exit with an error code reports the code on stderr", async () => {
  const r = await runPython(py, "import sys\nsys.exit(3)", "");
  assert.equal(r.error, null);
  assert.match(r.stderr, /3/);
});

// --- Splitting a record page into code and written output ---

test("the lines under Output: go to the record checker, not the code", () => {
  const r = splitRecord('n = 5\nprint(n)\n\nOutput:\n5');
  assert.equal(r.code, "n = 5\nprint(n)");
  assert.equal(r.written, "5");
});

test("an experiment title line becomes a comment so the code runs", () => {
  const r = splitRecord("Exp 4: Sum of digits of a number\n\nn = 1\nprint(n)");
  assert.equal(r.code, "# Exp 4: Sum of digits of a number\n\nn = 1\nprint(n)");
});

test("a page with no Output heading keeps all lines as code", () => {
  const r = splitRecord("x = 2\nprint(x)");
  assert.deepEqual(r, { code: "x = 2\nprint(x)", written: "" });
});

test("O/P and Sample Output headings are found too", () => {
  assert.equal(splitRecord("print(1)\nO/P:\n1").written, "1");
  assert.equal(splitRecord("print(1)\nSample output\n1").written, "1");
});

test("a variable named output is not mistaken for the heading", () => {
  const r = splitRecord("output = 3\nprint(output)");
  assert.equal(r.written, "");
  assert.equal(r.code, "output = 3\nprint(output)");
});

test("the full read of the sample record page runs and matches its written output", async () => {
  const results = { type: "digitise", documents: [{ pages: [{ blocks: [
    { reading_order: 1, text: "Exp 4: Sum of digits of a number" },
    { reading_order: 2, text: '```python\nn = int(input("Enter a number: "))\ntotal = 0\nwhile n > 0:\n    total += n % 10\n    n //= 10\nprint("Sum of digits:", total)\n```' },
    { reading_order: 3, text: "Output:\nEnter a number: 1234\nSum of digits: 10" },
  ] }] }] };
  const { code, written } = resultsToCode(results);
  const run = await runPython(py, code, "1234");
  assert.equal(run.error, null);
  assert.equal(compareOutput(written, run.stdout).match, true);
});
