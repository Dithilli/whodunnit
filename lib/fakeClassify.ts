// Demo mode: a fake detective that runs entirely in the browser, no API key.
// Same photo -> same answer (seeded from the pixels). Photos with almost no
// brown in them come back "not poop", which is right more often than you'd think.

export type Verdict = {
  verdict: "dog" | "human" | "unsure" | "not_poop";
  confidence: "low" | "medium" | "high";
  cues: string[];
  summary: string;
};

const CUES = {
  dog: [
    "mid-sidewalk placement",
    "tree well adjacency",
    "compact, tidy portioning",
    "a poop bag lying nearby, tragically unused",
    "several small, scattered pieces",
    "paw-adjacent scuff marks",
    "kibble-forward texture",
    "located at prime leash length from a hydrant",
  ],
  human: [
    "toilet paper nearby",
    "tucked into a doorway",
    "one large, decisive deposit",
    "positioned between two parked cars",
    "an alcove with a certain privacy",
    "napkins from a nearby taqueria",
    "suspiciously good aim",
  ],
  unsure: [
    "lighting best described as noir",
    "advanced state of decomposition",
    "stepped in at least once",
    "angle suggests the photographer was also unsure",
    "evidence partially washed away by fog",
  ],
};

const SUMMARIES = {
  dog: [
    "A good boy did a bad thing.",
    "Somewhere nearby, an owner is pretending they didn't see.",
    "Classic canine work. The tree well never stood a chance.",
    "Bark-side up. Case closed.",
  ],
  human: [
    "The toilet paper is doing a lot of talking here.",
    "Dogs don't usually look for privacy.",
    "This one shows a level of planning no dog could manage.",
    "The evidence points to someone with opposable thumbs.",
  ],
  unsure: [
    "Even a bloodhound would ask for a second opinion.",
    "Inconclusive. The streets keep their secrets.",
    "Too far gone to say. Pour one out.",
  ],
};

const NOT_POOP = [
  "a dropped burrito",
  "a very committed pile of mud",
  "some leaves having a moment",
  "a shadow with ambitions",
  "a perfectly ordinary photo of nothing in particular",
  "a chocolate croissant that deserved better",
  "a pinecone",
];

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isBrownish(r: number, g: number, b: number): boolean {
  // Warm, darkish, low-saturation-blue pixels.
  return r > g && g > b && r - b > 25 && r < 200 && r > 40;
}

/** Pure core, exported for tests: RGBA pixels in, verdict out. */
export function fakeVerdictFromPixels(rgba: Uint8ClampedArray): Verdict {
  let hash = 2166136261;
  let brown = 0;
  const pixels = rgba.length / 4;
  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
    hash = Math.imul(hash ^ (r + (g << 8) + (b << 16)), 16777619);
    if (isBrownish(r, g, b)) brown++;
  }
  const rand = mulberry32(hash);
  const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)];
  const brownShare = pixels ? brown / pixels : 0;

  if (brownShare < 0.04) {
    return {
      verdict: "not_poop",
      confidence: "high",
      cues: ["a worrying lack of brown"],
      summary: `That looks like ${pick(NOT_POOP)}.`,
    };
  }

  const roll = rand();
  const verdict: Verdict["verdict"] = roll < 0.45 ? "dog" : roll < 0.85 ? "human" : "unsure";
  const confidence: Verdict["confidence"] =
    verdict === "unsure" ? "low" : pick(["low", "medium", "medium", "high"] as const);

  const pool = [...CUES[verdict]];
  const cues: string[] = [];
  const n = 2 + Math.floor(rand() * 2);
  while (cues.length < n && pool.length) {
    cues.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  }

  return { verdict, confidence, cues, summary: pick(SUMMARIES[verdict]) };
}

/** Browser entry point: sample the image small and judge it. */
export async function fakeClassify(dataUrl: string): Promise<Verdict> {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 48;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0, 48, 48);
  const { data } = ctx.getImageData(0, 0, 48, 48);
  // Dramatic pause: the detective is thinking.
  await new Promise((r) => setTimeout(r, 1200 + Math.random() * 1200));
  return fakeVerdictFromPixels(data);
}
