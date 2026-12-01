import { describe, expect, it } from "vitest";
import { fakeVerdictFromPixels } from "@/lib/fakeClassify";

function solid(r: number, g: number, b: number, n = 48 * 48) {
  const px = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < px.length; i += 4) {
    px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255;
  }
  return px;
}

function noisyBrown(seed: number) {
  const px = solid(120, 80, 40);
  for (let i = 0; i < px.length; i += 4) px[i] = 100 + ((i * seed) % 60);
  return px;
}

describe("fakeVerdictFromPixels", () => {
  it("calls a photo with no brown 'not poop'", () => {
    const v = fakeVerdictFromPixels(solid(30, 90, 200));
    expect(v.verdict).toBe("not_poop");
    expect(v.summary).toMatch(/^That looks like /);
  });

  it("gives the same answer for the same photo", () => {
    expect(fakeVerdictFromPixels(noisyBrown(7))).toEqual(fakeVerdictFromPixels(noisyBrown(7)));
  });

  it("returns well-formed verdicts for brown photos, and not always the same one", () => {
    const seen = new Set<string>();
    for (let s = 1; s <= 40; s++) {
      const v = fakeVerdictFromPixels(noisyBrown(s));
      expect(["dog", "human", "unsure"]).toContain(v.verdict);
      expect(v.cues.length).toBeGreaterThanOrEqual(2);
      expect(new Set(v.cues).size).toBe(v.cues.length);
      expect(v.summary.length).toBeGreaterThan(0);
      seen.add(v.verdict);
    }
    expect(seen.size).toBeGreaterThan(1);
  });
});
