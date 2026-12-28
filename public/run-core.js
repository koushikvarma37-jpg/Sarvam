// Runs Python code inside a Pyodide instance and captures what it prints.
// Shared by the browser worker (via importScripts) and the Node tests (via require).

async function runPython(pyodide, code, stdinText) {
  const out = [];
  const err = [];
  const inputLines = (stdinText || "").split(/\r?\n/);
  let inputUsed = 0;

  pyodide.setStdout({ batched: (s) => out.push(s) });
  pyodide.setStderr({ batched: (s) => err.push(s) });
  pyodide.setStdin({
    stdin: () => {
      if (inputUsed < inputLines.length && !(inputUsed === inputLines.length - 1 && inputLines[inputUsed] === "")) {
        // An empty string would mean end of input, so a blank line is sent as "\n".
        const line = inputLines[inputUsed++];
        return line === "" ? "\n" : line;
      }
      return undefined; // end of input -> EOFError in Python, like a real terminal
    },
  });

  // Fresh globals each run so one student's variables never leak into the next run.
  // Echo each typed value after its prompt, like a real terminal, so the output
  // matches what students copy into their lab records ("Enter a number: 1234").
  if (!pyodide.__labEcho) {
    pyodide.runPython(
      [
        "import builtins as _b, sys as _s",
        "def _lab_input(prompt=''):",
        "    line = _s.stdin.readline()",
        "    if not line:",
        "        raise EOFError('EOF when reading a line')",
        "    line = line.rstrip('\\n')",
        "    print(f'{prompt}{line}')",
        "    return line",
        "_b.input = _lab_input",
        // Python's own exit() closes stdin first, which would break input() on
        // every later run, so exit() and quit() just end the program instead.
        "def _lab_exit(code=None):",
        "    raise SystemExit(code)",
        "_b.exit = _lab_exit",
        "_b.quit = _lab_exit",
        "def _lab_run(src, g):",
        "    try:",
        "        exec(compile(src, '<lab>', 'exec'), g)",
        "    except SystemExit as e:",
        "        if e.code not in (None, 0):",
        "            print(e.code, file=_s.stderr)",
      ].join("\n"),
    );
    pyodide.__labEcho = true;
  }

  const globals = pyodide.globals.get("dict")();
  let error = null;
  const started = Date.now();
  try {
    // Run through _lab_run so sys.exit() and exit() end the program the way
    // a terminal does, instead of breaking Python for the next run.
    const labRun = pyodide.globals.get("_lab_run");
    try {
      labRun(code, globals);
    } finally {
      labRun.destroy();
    }
  } catch (e) {
    // Keep only the useful last lines of the Python traceback.
    const msg = String(e && e.message ? e.message : e);
    const lines = msg.trim().split("\n");
    error = lines.slice(-3).join("\n");
  } finally {
    globals.destroy();
  }
  return {
    stdout: out.join("\n"),
    stderr: err.join("\n"),
    error,
    inputUsed,
    ms: Date.now() - started,
  };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { runPython };
} else if (typeof self !== "undefined") {
  self.runPython = runPython;
}
