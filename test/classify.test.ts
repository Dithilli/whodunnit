import { beforeEach, describe, expect, it, vi } from "vitest";
import { classifyImage, MODEL, parseVerdict } from "@/lib/classify";
import { allow, _reset, LIMITS } from "@/lib/rateLimit";

const GOOD = {
  verdict: "human",
  confidence: "medium",
  cues: ["toilet paper nearby", "tucked in a doorway"],
  summary: "The napkins are doing a lot of talking here.",
};

function fakeClient(response: Record<string, unknown>) {
  const create = vi.fn().mockResolvedValue(response);
  return { client: { beta: { messages: { create } } } as never, create };
}

describe("parseVerdict", () => {
  it("accepts a valid answer", () => {
    expect(parseVerdict(JSON.stringify(GOOD))).toEqual({ ok: true, result: GOOD });
  });
  it("rejects non-JSON", () => {
    expect(parseVerdict("probably a dog").ok).toBe(false);
  });
  it("rejects an unknown verdict", () => {
    expect(parseVerdict(JSON.stringify({ ...GOOD, verdict: "cat" })).ok).toBe(false);
  });
});

describe("classifyImage", () => {
  it("sends the image with structured output, fallbacks and low effort", async () => {
    const { client, create } = fakeClient({
      stop_reason: "end_turn",
      content: [{ type: "text", text: JSON.stringify(GOOD) }],
    });
    const out = await classifyImage("/9j/abc", client);
    expect(out).toEqual({ ok: true, result: GOOD });

    const req = create.mock.calls[0][0];
    expect(req.model).toBe(MODEL);
    expect(req.fallbacks).toBe("default");
    expect(req.betas).toContain("server-side-fallback-2026-07-01");
    expect(req.output_config.effort).toBe("low");
    expect(req.output_config.format.type).toBe("json_schema");
    expect(req.messages[0].content[0].source).toEqual({
      type: "base64",
      media_type: "image/jpeg",
      data: "/9j/abc",
    });
  });

  it("skips thinking blocks and reads only the text", async () => {
    const { client } = fakeClient({
      stop_reason: "end_turn",
      content: [
        { type: "thinking", thinking: "" },
        { type: "text", text: JSON.stringify(GOOD) },
      ],
    });
    expect((await classifyImage("/9j/x", client)).ok).toBe(true);
  });

  it("reports a refusal instead of parsing", async () => {
    const { client } = fakeClient({ stop_reason: "refusal", content: [] });
    const out = await classifyImage("/9j/x", client);
    expect(out.ok).toBe(false);
  });

  it("reports truncation", async () => {
    const { client } = fakeClient({
      stop_reason: "max_tokens",
      content: [{ type: "text", text: '{"verdict":' }],
    });
    expect((await classifyImage("/9j/x", client)).ok).toBe(false);
  });
});

describe("rate limit", () => {
  beforeEach(() => _reset());

  it("blocks after the limit and recovers after the window", () => {
    const t0 = 1_000_000;
    for (let i = 0; i < LIMITS.MAX_PER_WINDOW; i++) expect(allow("ip", t0)).toBe(true);
    expect(allow("ip", t0)).toBe(false);
    expect(allow("other-ip", t0)).toBe(true);
    expect(allow("ip", t0 + LIMITS.WINDOW_MS + 1)).toBe(true);
  });
});
