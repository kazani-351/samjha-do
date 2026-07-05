# समझा दो (Samjha Do)

Describe a confusing phone or app screen in plain words and get a calm, simple
explanation in Hindi or Marathi — as text and as spoken audio. Built for two
people at once: an elderly relative confused by a cluttered screen, and a
family member reading a screen aloud for someone who cannot see it.

Built for the Mesh API Hackathon (Bharat track), July 2026.

## How the AI works

Every AI call routes through [Mesh API](https://developers.meshapi.ai)
(`https://api.meshapi.ai/v1`):

- **Explanation** — `POST /v1/chat/completions`, called from
  [worker.js](worker.js). The Cloudflare Worker holds the Mesh key as a secret
  and proxies the call; the key never reaches the browser.
- **Speech** — `POST /v1/audio/speech` (Sarvam `bulbul:v3`, Hindi/Marathi),
  also proxied by the Worker as `GET /api/speak`. The frontend sets it as the
  audio element's `src` directly so playback starts inside the tap gesture
  (required on iOS Safari).

## Run locally

1. Copy `.dev.vars.example` to `.dev.vars` and add your Mesh API key.
2. `npx wrangler dev`
3. Health check: `curl http://localhost:8787/api/health`
4. Mesh round trip: `curl -X POST http://localhost:8787/api/test`

## Deploy

`npx wrangler deploy` — one Worker serves both the static frontend and the
API at `samjha-do.kazani.workers.dev`. The key is set with
`npx wrangler secret put MESH_API_KEY`, never committed.
