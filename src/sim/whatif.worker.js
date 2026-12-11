// Runs what-if comparisons off the main thread so the live twin keeps animating.
import { runWhatIf } from './scenarios.js';

self.onmessage = (e) => {
  const { id, stack, hours, start, seed } = e.data;
  try {
    const result = runWhatIf({ stack, hours, start, seed });
    self.postMessage({ id, result });
  } catch (err) {
    self.postMessage({ id, error: String(err?.message ?? err) });
  }
};
