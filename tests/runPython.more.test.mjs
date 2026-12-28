// More lab-style programs through the same run-core.js the browser uses, with real Pyodide.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { loadPyodide } from "pyodide";

const src = readFileSync(new URL("../public/run-core.js", import.meta.url), "utf8");
const mod = { exports: {} };
vm.runInNewContext(src, { module: mod, Date, String });
const { runPython } = mod.exports;

let py;
before(async () => {
  py = await loadPyodide();
});

test("several input lines are read in order", async () => {
  const r = await runPython(py, "a = int(input())\nb = int(input())\nprint(a + b)", "3\n4");
  assert.equal(r.error, null);
  assert.equal(r.stdout, "3\n4\n7");
  assert.equal(r.inputUsed, 2);
});

test("print with sep and end works", async () => {
  const r = await runPython(py, 'print(1, 2, 3, sep="-")\nprint("x", end="")\nprint("y")', "");
  assert.equal(r.stdout, "1-2-3\nxy");
});

test("text written to stderr is captured separately", async () => {
  const r = await runPython(py, 'import sys\nprint("warn", file=sys.stderr)\nprint("ok")', "");
  assert.equal(r.stdout, "ok");
  assert.equal(r.stderr, "warn");
});

test("a syntax error from a misread line is reported", async () => {
  const r = await runPython(py, "for i in range(3)\n    print(i)", "");
  assert.match(r.error, /SyntaxError/);
});

test("an indentation slip is reported", async () => {
  const r = await runPython(py, "def f():\nreturn 1", "");
  assert.match(r.error, /IndentationError/);
});

test("the standard library is available", async () => {
  const r = await runPython(py, "import math\nprint(math.factorial(5), math.sqrt(16))", "");
  assert.equal(r.stdout, "120 4.0");
});

test("recursion works, as in a factorial lab", async () => {
  const r = await runPython(py, "def fact(n):\n    return 1 if n <= 1 else n * fact(n - 1)\nprint(fact(6))", "");
  assert.equal(r.stdout, "720");
});

test("Telugu text prints correctly", async () => {
  const r = await runPython(py, 'print("మొత్తం:", 10)', "");
  assert.equal(r.stdout, "మొత్తం: 10");
});

test("a list and loop lab gives the expected table", async () => {
  const code = "n = int(input())\nfor i in range(1, 4):\n    print(n, 'x', i, '=', n * i)";
  const r = await runPython(py, code, "5");
  assert.equal(r.stdout, "5\n5 x 1 = 5\n5 x 2 = 10\n5 x 3 = 15");
});

test("a program that prints nothing gives empty output, not an error", async () => {
  const r = await runPython(py, "x = 1 + 1", "");
  assert.equal(r.stdout, "");
  assert.equal(r.error, null);
});

test("a bad int() conversion gives a ValueError", async () => {
  const r = await runPython(py, "n = int(input())", "abc");
  assert.match(r.error, /ValueError/);
});

test("the typed value is echoed after its prompt, like a terminal", async () => {
  const r = await runPython(py, 'n = int(input("Enter a number: "))\nprint("Square:", n * n)', "12");
  assert.equal(r.stdout, "Enter a number: 12\nSquare: 144");
});
