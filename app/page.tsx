"use client";

import { useEffect, useRef, useState } from "react";
import { fakeClassify, type Verdict } from "@/lib/fakeClassify";

// Demo builds (GitHub Pages) have no server, so verdicts are made up in the browser.
const DEMO = process.env.NEXT_PUBLIC_DEMO === "1";

const MAX_SIDE = 1568;

const HEADLINES: Record<Verdict["verdict"], { kicker: string; lines: string[] }> = {
  dog: {
    kicker: "CANINE CAPER",
    lines: ["IT WAS THE DOG!", "GOOD BOY GONE BAD", "FOUR LEGS, ONE CULPRIT", "WHO LET THE DOG OUT?"],
  },
  human: {
    kicker: "SHOCK FINDING",
    lines: ["NO DOG DID THIS", "MAN, NOT BEAST", "THUMBS WERE INVOLVED", "THE CALL IS COMING FROM INSIDE THE SPECIES"],
  },
  unsure: {
    kicker: "STILL AT LARGE",
    lines: ["MYSTERY DEEPENS", "COPS BAFFLED", "CASE GOES COLD", "NOBODY KNOWS ANYTHING"],
  },
  not_poop: {
    kicker: "FALSE ALARM",
    lines: ["NOT POOP!", "CITY RELIEVED", "PANIC OVER (FOR NOW)"],
  },
};

const SOURCES: Record<Verdict["confidence"], string> = {
  low: "Sources are skeptical",
  medium: "Sources are fairly sure",
  high: "Sources are adamant",
};

const PRESS_LINES = [
  "Reporters rushing to the scene…",
  "Interviewing the nearest pigeon…",
  "Checking for toilet paper…",
  "Consulting a bloodhound…",
  "Holding the front page…",
];

const TEASERS = [
  ["Dog owners deny everything", "4"],
  ["Pinecone mistaken for evidence, again", "7"],
  ["Local man steps in it, has thoughts", "9"],
  ["Pigeons: “we saw nothing”", "12"],
];

function pickLine(v: Verdict): string {
  const lines = HEADLINES[v.verdict].lines;
  let h = 0;
  for (const ch of v.summary) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return lines[Math.abs(h) % lines.length];
}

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

function today() {
  return new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export default function Home() {
  const cameraRef = useRef<HTMLInputElement>(null);
  const libraryRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [pressLine, setPressLine] = useState(0);
  const [result, setResult] = useState<Verdict | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adReplied, setAdReplied] = useState(false);
  const [shared, setShared] = useState(false);
  const [dateline, setDateline] = useState("");

  useEffect(() => setDateline(today()), []);

  useEffect(() => {
    if (!loading) return;
    const id = setInterval(() => setPressLine((i) => (i + 1) % PRESS_LINES.length), 900);
    return () => clearInterval(id);
  }, [loading]);

  // Dev-only: ?sample=dog|human|unsure|not_poop renders a result without a photo.
  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    const params = new URLSearchParams(location.search);
    const s = params.get("sample") as Verdict["verdict"] | null;
    if (!s || !(s in HEADLINES)) return;
    if (params.get("img")) setPreview(params.get("img"));
    setResult({
      verdict: s,
      confidence: "medium",
      cues: ["toilet paper nearby", "tucked into a doorway", "suspiciously good aim"],
      summary: s === "not_poop" ? "That looks like a dropped burrito." : "The toilet paper is doing a lot of talking here.",
    });
  }, []);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setResult(null);
    setError(null);
    setAdReplied(false);
    setShared(false);
    setPressLine(0);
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
      if (cameraRef.current) cameraRef.current.value = "";
      if (libraryRef.current) libraryRef.current.value = "";
    }
  }

  async function share(v: Verdict) {
    const text = `THE DAILY DROPPING: “${pickLine(v)}” ${v.summary}`;
    const url = location.href.split("?")[0];
    try {
      if (navigator.share) {
        await navigator.share({ title: "The Daily Dropping", text, url });
      } else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        setShared(true);
      }
    } catch {
      /* user cancelled */
    }
  }

  const reset = () => {
    setResult(null);
    setPreview(null);
    setError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="desk">
      <div className="paper">
        <header className="masthead">
          <div className="ears">
            <span>Late City Final</span>
            <span>25¢</span>
          </div>
          <h1 className="nameplate">The Daily Dropping</h1>
          <div className="folio">
            <span>San Francisco</span>
            <span>{dateline || " "}</span>
            <span>“All the news that hits the street”</span>
          </div>
        </header>

        {!result && !loading && (
          <section className="front">
            <p className="kicker">Citywide Crisis</p>
            <h2 className="scream">WHODUNNIT?</h2>
            <p className="deck">
              Mystery piles plague city sidewalks. Dog or human? Readers urged to submit evidence
              to our crack forensics desk.
            </p>

            <div className="submit">
              <button className="press-btn" onClick={() => cameraRef.current?.click()}>
                Submit evidence
                <small>opens your camera</small>
              </button>
              <button className="text-btn" onClick={() => libraryRef.current?.click()}>
                or pick a photo you already took
              </button>
            </div>

            {error && <p className="error">CORRECTION: {error}</p>}

            <aside className="inside">
              <h3>Inside today</h3>
              <ul>
                {TEASERS.map(([t, p]) => (
                  <li key={t}>
                    <span>{t}</span>
                    <span className="pg">p.{p}</span>
                  </li>
                ))}
              </ul>
            </aside>
          </section>
        )}

        {loading && (
          <section className="presses" aria-live="polite">
            <p className="stop">STOP THE PRESSES!</p>
            {preview && (
              <div className="halftone small">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={preview} alt="Your evidence" />
              </div>
            )}
            <p className="press-line">{PRESS_LINES[pressLine]}</p>
          </section>
        )}

        {result && (
          <article className={`story spin-in v-${result.verdict}`}>
            <p className="kicker">{HEADLINES[result.verdict].kicker}</p>
            <h2 className="scream">{pickLine(result)}</h2>
            {result.verdict !== "not_poop" && (
              <p className="sources">{SOURCES[result.confidence]}</p>
            )}

            {preview && (
              <figure>
                <div className="halftone">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={preview} alt="The evidence" />
                  <span className="stamp">
                    {result.verdict === "not_poop" ? "NOT POOP" : result.verdict === "unsure" ? "UNSOLVED" : result.verdict.toUpperCase()}
                  </span>
                </div>
                <figcaption>THE SCENE: Photographed by a concerned citizen. Do not step.</figcaption>
              </figure>
            )}

            <div className="body">
              <p className="lede">
                <span className="dateline">SAN FRANCISCO —</span> {result.summary}
              </p>
              {result.cues.length > 0 && (
                <>
                  <p>Investigators cited the following:</p>
                  <ul className="cues">
                    {result.cues.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </>
              )}
              <p className="byline">— Our Sidewalk Correspondent</p>
            </div>

            <div className="actions">
              <button className="press-btn" onClick={() => share(result)}>
                {shared ? "Copied!" : "Share this story"}
              </button>
              <div className="row">
                <button className="text-btn" onClick={reset}>Next edition →</button>
                <a
                  className="text-btn"
                  href="https://www.sf.gov/request-street-or-sidewalk-cleaning"
                  target="_blank"
                  rel="noreferrer"
                >
                  Tip off SF 311 ↗
                </a>
              </div>
            </div>

            {result.verdict !== "not_poop" && (
              <aside className="classified">
                <h3>Classifieds</h3>
                <p>
                  <strong>INVESTORS WANTED.</strong> Revolutionary device runs a full lab panel
                  from a single drop. Visionary founder. Black turtleneck provided. Please do not
                  ask to see the device.
                </p>
                {adReplied ? (
                  <p className="pulled">This ad has been withdrawn pending a federal inquiry.</p>
                ) : (
                  <button className="text-btn" onClick={() => setAdReplied(true)}>
                    Reply to ad
                  </button>
                )}
              </aside>
            )}
          </article>
        )}

        <footer className="fineprint">
          {DEMO && (
            <p>
              <strong>DEMO EDITION:</strong> our reporters made this up. Verdicts are invented on
              your phone and your photo never leaves it.
            </p>
          )}
          <p>
            The Daily Dropping prints guesses, not forensics. Only a lab test can say for sure.
            {!DEMO && " Photos are shrunk and stripped of location data before upload, and nothing is saved."}
          </p>
        </footer>
      </div>

      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => onFile(e.target.files?.[0])}
      />
      <input
        ref={libraryRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => onFile(e.target.files?.[0])}
      />
    </div>
  );
}
