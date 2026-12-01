import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";

export const MODEL = "claude-opus-5-5";

export const VerdictSchema = z.object({
  verdict: z.enum(["dog", "human", "unsure", "not_poop"]),
  confidence: z.enum(["low", "medium", "high"]),
  cues: z.array(z.string()),
  summary: z.string(),
});

export type Verdict = z.infer<typeof VerdictSchema>;

// Hand-written JSON schema for structured outputs (mirrors VerdictSchema).
const OUTPUT_SCHEMA = {
  type: "object",
  properties: {
    verdict: { type: "string", enum: ["dog", "human", "unsure", "not_poop"] },
    confidence: { type: "string", enum: ["low", "medium", "high"] },
    cues: { type: "array", items: { type: "string" } },
    summary: { type: "string" },
  },
  required: ["verdict", "confidence", "cues", "summary"],
  additionalProperties: false,
} as const;

export const SYSTEM_PROMPT = `You look at a photo taken on a city street (usually San Francisco) and give a best guess about whether a pile of feces came from a dog or a human.

First decide whether the photo shows feces at all. Mud, leaves, food, shadows and trash are common. If it isn't feces, answer verdict "not_poop" and say in the summary what you think it is.

If it is feces, judge mostly from context, because appearance alone overlaps heavily between species:
- Toilet paper, napkins or wipes nearby: strong human cue.
- Placement in a doorway, against a wall, between parked cars, behind a bush or in an alcove: leans human.
- Mid-sidewalk, in a tree well or grass strip: leans dog. A dropped poop bag nearby: dog.
- Quantity and number of pieces: one large deposit leans human; small, scattered or several separate pieces lean dog.
- If the image is dark, blurry, far away or the material is degraded, answer "unsure" rather than guess.

A photo can never prove this; only a lab test can. Use "high" confidence only when a strong contextual cue is clearly visible. "unsure" is a good answer when the evidence is thin.

cues: 1 to 4 short phrases naming what you actually saw that drove the guess.
summary: one short, dry, good-humoured sentence. Never mock or speculate about who did it, and never mention homelessness or any person.`;

export type ClassifyResult =
  | { ok: true; result: Verdict }
  | { ok: false; error: string };

type MessagesClient = Pick<Anthropic, "beta">;

let defaultClient: Anthropic | undefined;
function getClient(): Anthropic {
  defaultClient ??= new Anthropic();
  return defaultClient;
}

/** Classify a JPEG (base64, no data: prefix). */
export async function classifyImage(
  jpegBase64: string,
  client: MessagesClient = getClient(),
): Promise<ClassifyResult> {
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 4000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: {
      effort: "low",
      format: { type: "json_schema", schema: OUTPUT_SCHEMA },
    },
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image",
            source: { type: "base64", media_type: "image/jpeg", data: jpegBase64 },
          },
          { type: "text", text: "Dog or human?" },
        ],
      },
    ],
  });

  if (response.stop_reason === "refusal") {
    return { ok: false, error: "The model declined to look at this one." };
  }
  if (response.stop_reason === "max_tokens") {
    return { ok: false, error: "The model ran out of room. Try again." };
  }

  const text = response.content
    .filter((b) => b.type === "text")
    .map((b) => (b as { text: string }).text)
    .join("");

  return parseVerdict(text);
}

export function parseVerdict(text: string): ClassifyResult {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: "Couldn't read the model's answer." };
  }
  const parsed = VerdictSchema.safeParse(json);
  if (!parsed.success) {
    return { ok: false, error: "The model's answer was malformed." };
  }
  return { ok: true, result: parsed.data };
}
