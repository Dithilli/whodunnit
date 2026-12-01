import Anthropic from "@anthropic-ai/sdk";
import { classifyImage } from "@/lib/classify";
import { allow } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const maxDuration = 60;

// ~4 MB of base64 is far more than a 1568px JPEG needs.
const MAX_BASE64_CHARS = 4 * 1024 * 1024;

function json(body: unknown, status = 200) {
  return Response.json(body, { status });
}

export async function POST(req: Request) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!allow(ip)) {
    return json({ error: "Easy there, detective. Try again in an hour." }, 429);
  }

  let image: unknown;
  try {
    ({ image } = await req.json());
  } catch {
    return json({ error: "Expected JSON with an image." }, 400);
  }
  if (typeof image !== "string" || image.length === 0) {
    return json({ error: "No image sent." }, 400);
  }
  if (image.length > MAX_BASE64_CHARS) {
    return json({ error: "That image is too big." }, 413);
  }
  // Base64 JPEGs start with the encoded SOI marker.
  if (!image.startsWith("/9j/")) {
    return json({ error: "Please send a JPEG." }, 400);
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    console.error("ANTHROPIC_API_KEY is not set");
    return json({ error: "The lab is closed (server misconfigured)." }, 500);
  }

  try {
    const outcome = await classifyImage(image);
    if (!outcome.ok) return json({ error: outcome.error }, 502);
    return json(outcome.result);
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) {
      return json({ error: "Too many detectives right now. Try again soon." }, 503);
    }
    if (err instanceof Anthropic.AuthenticationError) {
      console.error("Anthropic auth failed: check ANTHROPIC_API_KEY");
      return json({ error: "The lab is closed (server misconfigured)." }, 500);
    }
    if (err instanceof Anthropic.APIError) {
      console.error(`Anthropic API error ${err.status}: ${err.message}`);
      return json({ error: "The lab had a problem. Try again." }, 502);
    }
    console.error(err);
    return json({ error: "Something went wrong." }, 500);
  }
}
