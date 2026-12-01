# Whodunnit — dog or human? (SF sidewalk edition)

A phone-first web app: snap a photo of street poop, get a best guess
("probably dog / probably human / can't tell") with the reasons, drop a map pin,
and optionally hand off to SF 311.

The real long-term value is the side effect: the world's only dataset of
sidewalk poop photos with species labels.

## Ground rules

- **It's a guess, and it says so.** A photo can't settle it: the only
  definitive test is a lab one (DNA, or human-specific fecal bacteria markers).
  Every result shows a confidence level and the cues it used, and "can't tell"
  is a first-class answer, not a failure.
- **Don't punch down.** Most human waste on SF streets comes from people with
  nowhere else to go. The tone is "help get it cleaned up," never "catch the
  culprit." No shaming copy, no photos of people.
- **Privacy by default.** Strip EXIF, blur faces and plates, round public
  locations to ~50 m.

## v0: the weekend prototype

**Flow**
1. Open the site on a phone, tap "Take photo" (camera capture input).
2. Upload → server calls a vision model → structured result back in a few seconds.
3. Result card: verdict, confidence, the cues it saw, plus "Was this right?"
   (dog / human / not poop / no idea).
4. Optional: save the pin to the map and open SF 311 to report it.

**Step 1: is it poop at all?** People will upload mud, leaves and dropped
burritos. The model answers `is_poop` first and only classifies when it's yes.

**Model call:** Claude vision with a structured (JSON) output:

```json
{
  "is_poop": true,
  "verdict": "dog" | "human" | "unsure",
  "confidence": 0.0-1.0,
  "cues": ["toilet paper nearby", "tucked in a doorway", "..."],
  "image_quality": "good" | "poor"
}
```

v0 uses Opus 5.5 (`claude-opus-5-5`) at low effort. Once there's an
evaluation set, compare Sonnet 5.5 and Haiku 5.5 on it before switching for cost.

**Prompt leans on context, not just appearance**, because that's where the
signal is:
- Toilet paper, napkins or wipes nearby → strong human cue
- Placement: doorway, against a wall, between cars, behind a bush → human-leaning;
  mid-sidewalk, tree well, grass strip → dog-leaning
- Quantity and number of pieces; a poop bag nearby → dog
- Image too dark, blurry or degraded → say "unsure" rather than guess

## Stack (boring on purpose)

| Piece | Choice |
|---|---|
| Frontend + API | Next.js on Vercel (one repo, mobile-first) |
| Vision model | Claude API, server-side only (key never ships to the browser) |
| Database | Postgres with PostGIS (Supabase): reports, votes, locations |
| Photo storage | Supabase Storage (or S3), originals private |
| Map | MapLibre + OpenStreetMap tiles |
| Image prep | Resize to ~1568 px, strip EXIF, blur faces/plates before storing |

## Data model

- `reports`: id, created_at, photo_key, lat/lng (exact, private),
  lat/lng_public (rounded), model_verdict, model_confidence, model_cues, model_version
- `votes`: report_id, voter (anonymous device id), label (dog/human/not_poop/unsure)
- `ground_truth`: report_id, label, source (e.g. "owner photographed own dog")

Keep `model_version` on every row so later prompt and model changes can be compared
against the same photos.

## Measuring whether it's any good

There's no ground truth to start, so build a small one:
1. **Dog, verified:** dog owners photographing their own dog's output on the
   street (easy to recruit, any dog park).
2. **Human, verified:** much harder. Options: city cleanup crews who see the
   context, or partnering with a researcher doing fecal-marker sampling.
   Even 50–100 is enough to report honest accuracy.
3. Track model vs. crowd vs. verified label. Publish the numbers on an
   "accuracy" page, including when they're bad.

## Milestones

| | Scope | Effort |
|---|---|---|
| M0 | Photo → model → result card, nothing saved | a weekend |
| M1 | Save reports + votes, privacy pass on images | +2–3 days |
| M2 | Public map (rounded pins, heatmap by block), 311 hand-off | +2–3 days |
| M3 | Verified-label collection + accuracy page | ongoing |
| M4 | Once there are a few thousand labeled photos: fine-tune a small classifier, compare against Claude | someday |

## 311 hand-off

v0 just deep-links to SF311 (app or sf311.org) with the address prefilled where
possible. Later: check whether SF still accepts submissions through its Open311
API and file directly, with the user's consent.

## Risks and open questions

- **Abuse uploads.** Anonymous image upload attracts bad content. Run a
  moderation check before anything is stored or shown; nothing is public until
  it passes.
- **Cost.** One vision call per photo is cheap at hobby scale; add per-device
  rate limits before sharing the link anywhere public.
- **Legal/ethics.** Photos taken in public of a sidewalk are fine, but don't
  store or show anything that identifies a person or tent.
- **Name.** "Whodunnit" is the working title. Alternatives: Scoop Snoop,
  Number Two Truth, Sidewalk Forensics.

## Not doing (yet)

- Native apps. The phone browser's camera input is enough.
- Training a custom model. Not until there's labeled data to train on.
- Any lab testing. That's a different, much smellier company.
