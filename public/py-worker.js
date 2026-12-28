// Web Worker: loads Pyodide once, then runs code on request.
// Running in a worker keeps the page responsive, and lets the page kill a
// runaway loop (while True:) by terminating the worker.

const PYODIDE_VERSION = "0.27.8";
importScripts(`https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/pyodide.js`);
importScripts("/run-core.js");

let pyodideReady = loadPyodide({
  indexURL: `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`,
}).then((py) => {
  self.postMessage({ type: "ready" });
  return py;
});

self.onmessage = async (event) => {
  const { id, code, stdin } = event.data;
  try {
    const pyodide = await pyodideReady;
    const result = await self.runPython(pyodide, code, stdin);
    self.postMessage({ type: "result", id, result });
  } catch (e) {
    self.postMessage({ type: "result", id, result: { stdout: "", stderr: "", error: String(e), inputUsed: 0, ms: 0 } });
  }
};
