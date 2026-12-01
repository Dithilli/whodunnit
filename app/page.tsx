"use client";

import { useRef, useState } from "react";
import { fakeClassify, type Verdict } from "@/lib/fakeClassify";

// Demo builds (GitHub Pages) have no server, so verdicts are made up in the browser.
const DEMO = process.env.NEXT_PUBLIC_DEMO === "1";

const MAX_SIDE = 1568;

const HEADLINES: Record<Verdict["verdict"], { emoji: string; text: string }> = {
  dog: { emoji: "🐕", text: "Probably a dog" },
  human: { emoji: "🧍", text: "Probably a human" },
  unsure: { emoji: "🤷", text: "Can't tell" },
  not_poop: { emoji: "🔍", text: "That's not poop" },
};

/** Downscale to MAX_SIDE and re-encode as JPEG. Re-encoding also drops EXIF (incl. GPS). */
async function toJpegBase64(file: File): Promise<{ base64: string; preview: string }> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
  return { base64: dataUrl.slice(dataUrl.indexOf(",") + 1), preview: dataUrl };
}

export default function Home() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Verdict | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [labClicked, setLabClicked] = useState(false);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setResult(null);
    setError(null);
    setLabClicked(false);
    setLoading(true);
    try {
      const { base64, preview } = await toJpegBase64(file);
      setPreview(preview);
      if (DEMO) {
        setResult(await fakeClassify(preview));
        return;
      }
      const res = await fetch("/api/classify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ image: base64 }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? "Something went wrong.");
      setResult(body as Verdict);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setLoading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const headline = result ? HEADLINES[result.verdict] : null;

  return (
    <main>
      <header>
        <h1>Whodunnit?</h1>
        <p className="tagline">Dog or human. A best guess for the streets of San Francisco.</p>
      </header>

      <button
        className="primary"
        onClick={() => inputRef.current?.click()}
        disabled={loading}
      >
        {loading ? "Investigating…" : preview ? "📷 Try another" : "📷 Take a photo"}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => onFile(e.target.files?.[0])}
      />

      {preview && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="preview" src={preview} alt="Your photo" />
      )}

      {error && <p className="error">{error}</p>}

      {result && headline && (
        <section className="card" data-verdict={result.verdict}>
          <div className="verdict">
            <span className="emoji" aria-hidden>{headline.emoji}</span>
            <div>
              <h2>{headline.text}</h2>
              {result.verdict !== "not_poop" && (
                <p className="confidence">Confidence: {result.confidence}</p>
              )}
            </div>
          </div>
          <p className="summary">{result.summary}</p>
          {result.cues.length > 0 && (
            <>
              <h3>What gave it away</h3>
              <ul>
                {result.cues.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </>
          )}

          {result.verdict !== "not_poop" && (
            <div className="lab">
              <button className="secondary" onClick={() => setLabClicked(true)}>
                🧪 Run a full lab panel from a single drop
              </button>
              {labClicked && (
                <p className="lab-note">
                  Our revolutionary single-drop analyzer is in final validation. It has been in
                  final validation for some time. Investors are thrilled.
                </p>
              )}
            </div>
          )}

          <a
            className="report"
            href="https://www.sf.gov/request-street-or-sidewalk-cleaning"
            target="_blank"
            rel="noreferrer"
          >
            Report it to SF 311 →
          </a>
        </section>
      )}

      <footer>
        {DEMO && (
          <p>
            <strong>Demo mode:</strong> the detective is guessing even harder than usual.
            Verdicts are made up on your phone, and your photo never leaves it.
          </p>
        )}
        <p>
          It&rsquo;s a guess, not forensics: only a lab test can say for sure.
          {!DEMO && " Photos are shrunk and stripped of location data before upload, and nothing is saved."}
        </p>
      </footer>
    </main>
  );
}
