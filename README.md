# Whodunnit?

Snap a photo of street poop, get a best guess: dog, human, can't tell, or "that's not poop."
Built for San Francisco sidewalks. It's a guess, not forensics.

Claude (`claude-opus-5-5`) looks at the photo and judges mostly from context (toilet paper,
placement, poop bags), because appearance alone overlaps too much. Photos are resized and
re-encoded in the browser (which strips EXIF/GPS) and nothing is stored.

See [PLAN.md](PLAN.md) for where this could go.

## Run locally

```bash
npm install
cp .env.example .env.local   # add your ANTHROPIC_API_KEY
npm run dev
```

`npm test` runs the unit tests; `npm run build` type-checks and builds.

## Demo mode (GitHub Pages)

`npm run build:demo` builds a static site with no server and no API key: verdicts are
made up in the browser (seeded from the photo, so the same photo gets the same answer).
`.github/workflows/pages.yml` publishes it to GitHub Pages on every push to `main`.

## Deploy the real thing (Vercel)

1. Import the repo in Vercel (or `npx vercel`).
2. Set `ANTHROPIC_API_KEY` in the project's environment variables.
3. Put a monthly spend limit on that key in the Anthropic Console. The in-app rate limit
   (15 photos per IP per hour) is per server instance and only slows down casual abuse.
