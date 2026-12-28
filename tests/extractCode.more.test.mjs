import { test } from "node:test";
import assert from "node:assert/strict";
import { blocksToText, cleanCode, guessLanguage } from "../lib/extractCode.js";

test("HTML line breaks become new lines", () => {
  assert.equal(cleanCode("a = 1<br>b = 2<br/>c = 3"), "a = 1\nb = 2\nc = 3");
});

test("en and em dashes become minus signs", () => {
  assert.equal(cleanCode("x = 5 \u2013 3\ny = 2 \u2014 1"), "x = 5 - 3\ny = 2 - 1");
});

test("single curly quotes become straight quotes", () => {
  assert.equal(cleanCode("print(\u2018hi\u2019)"), "print('hi')");
});

test("non-breaking spaces become normal spaces", () => {
  assert.equal(cleanCode("x\u00A0=\u00A01"), "x = 1");
});

test("trailing spaces are removed from every line", () => {
  assert.equal(cleanCode("a = 1   \nb = 2 "), "a = 1\nb = 2");
});

test("three or more blank lines collapse to one", () => {
  assert.equal(cleanCode("a = 1\n\n\n\nb = 2"), "a = 1\n\nb = 2");
});

test("indentation inside a block is kept", () => {
  assert.equal(cleanCode("def f():\n    if x:\n        return 1"), "def f():\n    if x:\n        return 1");
});

test("a fence with a language name like c++ is removed", () => {
  assert.equal(cleanCode("```c++\nint x;\n```"), "int x;");
});

test("blank and missing text blocks are skipped", () => {
  const r = { documents: [{ pages: [{ blocks: [{ text: "  ", reading_order: 1 }, { reading_order: 2 }, { text: "x = 1", reading_order: 3 }] }] }] };
  assert.equal(blocksToText(r), "x = 1");
});

test("several documents are joined in order", () => {
  const r = { documents: [{ pages: [{ blocks: [{ text: "a = 1" }] }] }, { pages: [{ blocks: [{ text: "print(a)" }] }] }] };
  assert.equal(blocksToText(r), "a = 1\nprint(a)");
});

test("C with scanf is detected as C", () => {
  assert.equal(guessLanguage('int n;\nscanf("%d", &n);'), "c");
});

test("Python with a def is detected as Python even if it says printf in a string", () => {
  assert.equal(guessLanguage('def show():\n    print("printf(")'), "python");
});
