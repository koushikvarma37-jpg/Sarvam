// Turns Sarvam Document AI parse results into one block of code text.
// Plain JS (with JSDoc types) so the same file runs in Next.js and in `node --test`.

/**
 * @typedef {{ text?: string, layout_tag?: string, reading_order?: number }} Block
 * @typedef {{ page_num?: number, blocks?: Block[] }} Page
 * @typedef {{ pages?: Page[] }} Doc
 */

/**
 * Join every text block in reading order, page by page.
 * @param {{ documents?: Doc[] }} results
 * @returns {string}
 */
export function blocksToText(results) {
  const docs = results?.documents ?? [];
  const parts = [];
  for (const doc of docs) {
    const pages = [...(doc.pages ?? [])].sort((a, b) => (a.page_num ?? 0) - (b.page_num ?? 0));
    for (const page of pages) {
      const blocks = [...(page.blocks ?? [])].sort(
        (a, b) => (a.reading_order ?? 0) - (b.reading_order ?? 0),
      );
      for (const b of blocks) {
        if (b.text && b.text.trim()) parts.push(b.text);
      }
    }
  }
  return parts.join("\n");
}

/**
 * Clean OCR text so it can run: drop Markdown code fences, HTML line breaks,
 * curly quotes and other look-alike characters handwriting OCR tends to produce.
 * @param {string} text
 * @returns {string}
 */
export function cleanCode(text) {
  return text
    .replace(/^```[a-zA-Z0-9+#]*[ \t]*(\r?\n|$)/gm, "") // ```python / ``` fence lines, with their line break
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2032]/g, "'")
    .replace(/[\u2033]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, "-")
    .replace(/\u00D7/g, "*")
    .replace(/\u00F7/g, "/")
    .replace(/[\u200B\u2060\uFEFF]/g, "")
    .replace(/\u00A0/g, " ")
    .replace(/\t/g, "    ")
    .replace(/[ ]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Rough guess of the lab language from the code itself.
 * @param {string} code
 * @returns {"c" | "python" | "unknown"}
 */
export function guessLanguage(code) {
  const c = /#include\s*<|\bint\s+main\s*\(|\bprintf\s*\(|\bscanf\s*\(/.test(code);
  const py = /^\s*def\s+\w+\s*\(|\bprint\s*\(|\binput\s*\(|^\s*import\s+\w+|:\s*$/m.test(code);
  if (c && !/^\s*def\s/m.test(code)) return "c";
  if (py) return "python";
  return "unknown";
}

const OUTPUT_HEADING = /^\s*(sample\s+)?(output|o\/p)\s*:?\s*$/i;
const TITLE_LINE = /^\s*(exp(eriment)?|aim|program|prog|week|title)\b[^=(]*$/i;

/**
 * A lab record page usually holds a title, the program and the output the
 * student wrote. Split them: the title becomes a comment so the code runs,
 * and the lines under "Output:" go to the record checker.
 * @param {string} text
 * @returns {{ code: string, written: string }}
 */
export function splitRecord(text) {
  const lines = text.split("\n");
  const at = lines.findIndex((l) => OUTPUT_HEADING.test(l));
  const codeLines = at === -1 ? lines : lines.slice(0, at);
  const written = at === -1 ? "" : lines.slice(at + 1).join("\n").trim();
  const firstReal = codeLines.findIndex((l) => l.trim() !== "");
  if (firstReal !== -1 && TITLE_LINE.test(codeLines[firstReal])) {
    codeLines[firstReal] = "# " + codeLines[firstReal].trim();
  }
  return { code: codeLines.join("\n").trim(), written };
}

/**
 * Full pipeline: results JSON -> clean code + language guess + written output.
 * @param {{ documents?: Doc[] }} results
 */
export function resultsToCode(results) {
  const { code, written } = splitRecord(cleanCode(blocksToText(results)));
  return { code, written, language: guessLanguage(code) };
}
