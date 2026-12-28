// Races a task against a time limit. Used to stop a student's endless loop:
// when time runs out, onTimeout kills the Python worker and the caller gets a clear message.

/**
 * @template T
 * @param {() => Promise<T>} task
 * @param {number} ms
 * @param {() => void} onTimeout
 * @returns {Promise<{ timedOut: false, value: T } | { timedOut: true }>}
 */
export function runWithTimeout(task, ms, onTimeout) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      onTimeout();
      resolve({ timedOut: true });
    }, ms);
    task().then(
      (value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({ timedOut: false, value });
      },
      (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}
