// Runs the same run-core.js the browser worker uses, against real Pyodide in Node.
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

test("prints and reads input like a lab program", async () => {
  const code = 'n = int(input("Enter a number: "))\ntotal = 0\nwhile n > 0:\n    total += n % 10\n    n //= 10\nprint("Sum of digits:", total)';
  const r = await runPython(py, code, "1234");
  assert.equal(r.error, null);
  assert.match(r.stdout, /Sum of digits: 10/);
  assert.equal(r.inputUsed, 1);
});

test("variables don't leak between runs", async () => {
  await runPython(py, "secret = 42", "");
  const r = await runPython(py, "print(secret)", "");
  assert.match(r.error, /NameError/);
});

test("a Python error comes back as a short message", async () => {
  const r = await runPython(py, "print(1/0)", "");
  assert.match(r.error, /ZeroDivisionError/);
});

test("running out of input raises EOFError, like a terminal", async () => {
  const r = await runPython(py, "a = input()\nb = input()", "only-one");
  assert.match(r.error, /EOFError/);
});
