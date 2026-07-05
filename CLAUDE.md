# Samjha Do — Mesh API Hackathon (Jul 5–12, 2026)

- Every AI call routes through Mesh (`https://api.meshapi.ai/v1`) — submission requirement. Never call a provider directly, including TTS.
- TTS = Mesh `POST /v1/audio/speech`, model `sarvam/bulbul:v3`, `target_language_code` `hi-IN` / `mr-IN` (resolved Day 1). Web Speech API is emergency fallback only.
- Key: `.dev.vars` locally, `wrangler secret put MESH_API_KEY` deployed. Never in wrangler.toml or code.
- Commit at end of each build day (honest-commit-history requirement). No commits timestamped before kickoff (Jul 5, 12:00 AM).
- Stack: single CF Worker + static assets (`public/`), no framework, no build step. Deploys to samjha-do.kazani.workers.dev.
- Scope is locked (personas, text-only input, Hindi+Marathi, text+audio output). Don't relitigate mid-build.
