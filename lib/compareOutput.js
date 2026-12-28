// Record checker core: compare the output a student wrote in their record
// with the output the code really prints. Plain JS so tests run in Node.

/** Normalise a line so spacing and trailing blanks don't count as mistakes. */
function norm(line) {
  return line.replace(/\s+/g, " ").trim();
}

/**
 * @param {string} written  output copied by hand into the record
 * @param {string} actual   output from really running the code
 * @returns {{ match: boolean, rows: { line: number, written: string, actual: string, ok: boolean }[] }}
 */
export function compareOutput(written, actual) {
  const w = written.split(/\r?\n/).map(norm).filter((l) => l !== "");
  const a = actual.split(/\r?\n/).map(norm).filter((l) => l !== "");
  const n = Math.max(w.length, a.length);
  const rows = [];
  for (let i = 0; i < n; i++) {
    const wl = w[i] ?? "";
    const al = a[i] ?? "";
    rows.push({ line: i + 1, written: wl, actual: al, ok: wl === al });
  }
  return { match: rows.every((r) => r.ok), rows };
}
