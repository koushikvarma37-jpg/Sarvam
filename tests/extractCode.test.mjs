import { test } from "node:test";
import assert from "node:assert/strict";
import { blocksToText, cleanCode, guessLanguage, resultsToCode } from "../lib/extractCode.js";

const sample = {
  documents: [
    {
      pages: [
        { page_num: 2, blocks: [{ text: "print(total)", reading_order: 1 }] },
        {
          page_num: 1,
          blocks: [
            { text: "total = 0", reading_order: 2 },
            { text: "```python", reading_order: 1 },
            { text: "for i in range(3):\n\ttotal += i", reading_order: 3 },
            { text: "```", reading_order: 4 },
          ],
        },
      ],
    },
  ],
};

test("blocks are joined in page and reading order", () => {
  assert.equal(blocksToText(sample), "```python\ntotal = 0\nfor i in range(3):\n\ttotal += i\n```\nprint(total)");
});

test("fences, tabs and curly quotes are cleaned", () => {
  assert.equal(cleanCode("```c\nprintf(\u201Chi\u201D);\n```"), 'printf("hi");');
  assert.equal(cleanCode("if x:\n\ty = 1"), "if x:\n    y = 1");
});

test("full pipeline gives runnable Python", () => {
  const { code, language } = resultsToCode(sample);
  assert.equal(code, "total = 0\nfor i in range(3):\n    total += i\nprint(total)");
  assert.equal(language, "python");
});

test("language guess", () => {
  assert.equal(guessLanguage('#include <stdio.h>\nint main() { printf("x"); }'), "c");
  assert.equal(guessLanguage("n = int(input())\nprint(n)"), "python");
  assert.equal(guessLanguage("hello"), "unknown");
});

test("empty results give empty code", () => {
  assert.deepEqual(resultsToCode({}), { code: "", written: "", language: "unknown" });
});
