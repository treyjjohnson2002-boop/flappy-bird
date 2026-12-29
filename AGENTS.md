---
description: Release, deployment, and progression guardrails for the Flappy Bird web app.
---

# Flappy Bird Workspace Rules

## 1. Always Redeploy Cloud Run When Pushing

- Whenever committing and pushing changes to `main` on `treyjjohnson2002-boop/flappy-bird`, also redeploy the existing Cloud Run service `flappy-bird` in project `ninth-quanta-g4flp` (`us-east1`, Starter Tier) using the `cloud-run-deploy` skill and verify `Ready: True`.
- GitHub Pages (`https://treyjjohnson2002-boop.github.io/flappy-bird/`) auto-deploys from `main`; keep both the Cloud Run URL (`https://flappy-bird-2wq7jtagsq-ue.a.run.app`) and GitHub Pages working cleanly.
- Never rename or replace the `flappy-bird` Cloud Run service without explicit confirmation—the primary player's saved progress lives in browser `localStorage` on that origin.

## 2. Preserve Player Progress & High-Skill Tuning

- Keep all `flappy_modern_*` `localStorage` keys backward-compatible and migrate/backfill gracefully if adding new progression fields; never wipe or reset existing best scores, coins, unlocked skins, or achievements.
- Tune new achievements, medals, and difficulty/progression milestones for high-skill players (scores well past `200+` up to `500+`), rather than capping at classic low thresholds.

## 3. Dual-Host & iPhone Auto-Refresh Compatibility

- Keep the game 100% playable both through `server.js` (Cloud Run) and as pure static files from the repo root (GitHub Pages)—no build step or required backend APIs unless explicitly requested.
- Preserve the `Cache-Control: no-store, no-cache, must-revalidate` header in `server.js` and the flight-safe auto-refresh check in `game.js` (never reload mid-flight; only reload on the `ready` screen when a new version is detected).
