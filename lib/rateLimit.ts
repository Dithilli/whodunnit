// Best-effort, in-memory limiter. On serverless each instance keeps its own
// counts, so this only slows down casual abuse; the real backstop is a spend
// limit on the Anthropic API key.
const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_WINDOW = 15;

const hits = new Map<string, number[]>();

export function allow(key: string, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

export function _reset() {
  hits.clear();
}

export const LIMITS = { WINDOW_MS, MAX_PER_WINDOW };
