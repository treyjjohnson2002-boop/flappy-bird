# Endgame Content Expansion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Double+ the Flappy Bird game's endgame content with 40 Birds, 16 Worlds & Pipes, 12 mix-and-match Flight Trails, 10 cosmetic Wing Companions, 5 Flight Modes (Classic + 4 Challenge Modes), 64 Achievements (35 Sanctuary + 20 Skin Feats + 9 Mastery & Challenges), 12 Medals, and 67,950 coins of high-tier shop sinks.

**Architecture:** Extract declarative catalogs into a zero-build static `catalog.js` exposing `window.FLAPPY_CATALOG` (and CommonJS `module.exports` for `node --test`), consumed by `game.js` for rendering, physics, persistence, and UI. Preserve 100% static serving on both Cloud Run (`server.js`) and GitHub Pages (`index.html`), keeping all existing `flappy_modern_*` `localStorage` keys backward-compatible.

**Tech Stack:** Vanilla HTML5 Canvas 2D, ES2022 JS (no build step), CSS3 frosted glass + container queries, Node.js 22 (`server.js` + built-in `node:test`).

**Spec:** `docs/superpowers/specs/2027-01-02-endgame-content-expansion-design.md`

## Global Constraints

- Zero build step; 100% playable both through `server.js` (Cloud Run) and as pure static files from repo root (GitHub Pages).
- Preserve `Cache-Control: no-store, no-cache, must-revalidate` in `server.js` and flight-safe auto-refresh in `game.js` (never reload mid-flight; include `./catalog.js` in `PUBLIC_FILES` and `fetchBuildFingerprint()`).
- Preserve all existing `flappy_modern_*` `localStorage` keys and IDs verbatim; backfill new stats (`modeBest`, `totalCoinsSpent`, `bestModeRunCoins`) without wiping any player progress.
- All cosmetics (Birds, Worlds, Trails, Companions, Grand Collector badge) are strictly visual with zero hitbox/gameplay impact.
- Classic Mode (`classic`) physics (`PIPE_SPEED=158`, `PIPE_GAP=162`, `PIPE_SPAWN_INTERVAL=1.46`, `GRAVITY=1620`, `FLAP_VELOCITY=-492`) and Classic PB (`flappy_modern_best_v2`) remain strictly isolated from Challenge Modes.
- Preserve the 7-item top HUD budget so `345px–393px` iPhone viewports never wrap or clip; Mode switching is only reachable on `ready` and `gameover` (never mid-flight).
- Total new shop coin sinks equal `67,950` coins (`24,050` Birds + `8,950` Worlds + `15,050` Trails + `19,900` Companions).
- After committing and pushing to `main`, redeploy Cloud Run service `flappy-bird` in `ninth-quanta-g4flp` (`us-east1`) and verify `Ready: True` (per `AGENTS.md`).

## Review Focus

- **Veteran save migration:** Pre-existing `localStorage` with `bestScore=650`, all 20 original skins, all 8 original worlds, and no `modeBest`/`totalCoinsSpent`/trail/companion keys must load cleanly, backfill `modeBest.classic=650` and `totalCoinsSpent>=1005`, default trail=`skin_default`, companion=`none`, mode=`classic`, and keep `flappy_modern_best_v2` untouched (pinned in Task 2).
- **Challenge Mode PB & Classic-feat isolation:** Scoring `800` in `turbo` or `coin_rush` updates `stats.modeBest[mode]` and `stats.totalPipes`, must NOT update `bestScore` (`flappy_modern_best_v2`) and must NOT unlock `score_750`/`score_1000`/`skin_ach_score_400`/`skin_ach_score_600` (pinned in Task 2).
- **Achievement-locked `price: 0` guard & sync:** Achievement-only Birds, Worlds, Trails, and Companions have `price: 0` and `unlockType: 'achievement'` — affordability checks must ignore them, purchasing must reject them, and unlocking their linked achievement must grant and persist the item (pinned in Tasks 1 & 2).
- **Canvas renderer safety across all 78 cosmetics + 35 Sanctuary layers:** Every new bird accessory (20), world pipe/skyline/mote/preview style (8), trail (12), companion (10), and Sanctuary upgrade (15) renders without throwing or passing NaN/invalid canvas coordinates (pinned in Tasks 3 & 4).
- **No mid-flight mode switching & `345px` mobile ergonomics:** Opening Mode Picker while `playing`/`paused`/`dying` is blocked; 7-item HUD, 4 Shop tabs, and 3 Achievement tabs render cleanly without horizontal overflow at `345px` width; `catalog.js` is served with `no-store` (pinned in Tasks 1, 5 & 6).

---

### Task 1: Declarative Content Catalog (`catalog.js`) & Static Asset Wiring

**Files:**
- Create: `catalog.js`
- Modify: `server.js:18`
- Modify: `index.html:184`
- Modify: `.gcloudignore:1-13`
- Test: `tests/catalog.test.js`

**Interfaces:**
- Produces: `window.FLAPPY_CATALOG` (and `module.exports` in Node) exporting:
  - `BIRD_SKINS` (40 entries: 20 original + 10 shop + 10 achievement)
  - `THEMES`, `THEME_ORDER` (16 entries), `CLASSIC_THEMES` (3), `DARK_THEMES` (8: existing 5 + `crystal_cavern`, `storm_citadel`, `void_singularity`)
  - `TRAILS` (12 entries: `skin_default` + 8 shop + 3 achievement)
  - `COMPANIONS` (10 entries: `none` + 7 shop + 2 achievement)
  - `GAME_MODES` (5 entries: `classic`, `turbo`, `narrow`, `moving`, `coin_rush`)
  - `ACHIEVEMENTS` (64 entries: 35 Sanctuary + 20 Skin Feats + 9 Mastery & Challenges), `SANCTUARY_ACHIEVEMENTS`, `SKIN_ACHIEVEMENTS`, `MASTERY_ACHIEVEMENTS`
  - Lookup maps: `SKIN_BY_ID`, `TRAIL_BY_ID`, `COMPANION_BY_ID`, `MODE_BY_ID`, `ACH_BY_ID`

- [ ] **Step 1: Write the failing test `tests/catalog.test.js`**

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { spawn } = require('node:child_process');
const path = require('node:path');

const catalog = require('../catalog.js');

test('catalog counts match spec', () => {
  assert.equal(catalog.BIRD_SKINS.length, 40);
  assert.equal(catalog.THEME_ORDER.length, 16);
  assert.equal(catalog.TRAILS.length, 12);
  assert.equal(catalog.COMPANIONS.length, 10);
  assert.equal(catalog.GAME_MODES.length, 5);
  assert.equal(catalog.ACHIEVEMENTS.length, 64);
  assert.equal(catalog.SANCTUARY_ACHIEVEMENTS.length, 35);
  assert.equal(catalog.SKIN_ACHIEVEMENTS.length, 20);
  assert.equal(catalog.MASTERY_ACHIEVEMENTS.length, 9);
});

test('all original IDs and prices remain intact', () => {
  const origShopSkins = { solar: 0, glacier: 10, coral: 15, jade: 20, neon: 30, bubblegum: 40, royal: 55, mecha: 75, phoenix: 100, cosmic: 150 };
  for (const [id, price] of Object.entries(origShopSkins)) {
    assert.equal(catalog.SKIN_BY_ID[id]?.price, price);
  }
  const origWorlds = { day: 0, sunset: 0, night: 0, sakura: 35, arctic: 55, volcano: 85, cyberpunk: 120, nebula: 175 };
  for (const [id, price] of Object.entries(origWorlds)) {
    assert.equal(catalog.THEMES[id]?.price, price);
  }
});

test('new shop coin sinks sum to 67,950', () => {
  const origSkinIds = new Set(['solar','glacier','coral','jade','neon','bubblegum','royal','mecha','phoenix','cosmic']);
  const origWorldIds = new Set(['day','sunset','night','sakura','arctic','volcano','cyberpunk','nebula']);
  const newBirds = catalog.BIRD_SKINS.filter((s) => !s.achievementId && !origSkinIds.has(s.id)).reduce((a, b) => a + b.price, 0);
  const newWorlds = catalog.THEME_ORDER.filter((id) => !catalog.THEMES[id].achievementId && !origWorldIds.has(id)).reduce((a, id) => a + catalog.THEMES[id].price, 0);
  const newTrails = catalog.TRAILS.filter((t) => !t.achievementId && t.price > 0).reduce((a, b) => a + b.price, 0);
  const newComps = catalog.COMPANIONS.filter((c) => !c.achievementId && c.price > 0).reduce((a, b) => a + b.price, 0);
  assert.equal(newBirds, 24050);
  assert.equal(newWorlds, 8950);
  assert.equal(newTrails, 15050);
  assert.equal(newComps, 19900);
  assert.equal(newBirds + newWorlds + newTrails + newComps, 67950);
});

test('achievement unlock links are unique and bidirectional', () => {
  const ids = catalog.ACHIEVEMENTS.map((a) => a.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const s of catalog.BIRD_SKINS.filter((x) => x.achievementId)) {
    assert.equal(s.price, 0);
    assert.equal(s.unlockType, 'achievement');
    assert.equal(catalog.ACH_BY_ID[s.achievementId]?.unlocksSkin, s.id);
  }
  for (const id of catalog.THEME_ORDER.filter((k) => catalog.THEMES[k].achievementId)) {
    const t = catalog.THEMES[id];
    assert.equal(t.price, 0);
    assert.equal(t.unlockType, 'achievement');
    assert.equal(catalog.ACH_BY_ID[t.achievementId]?.unlocksTheme, id);
  }
  for (const tr of catalog.TRAILS.filter((x) => x.achievementId)) {
    assert.equal(tr.price, 0);
    assert.equal(catalog.ACH_BY_ID[tr.achievementId]?.unlocksTrail, tr.id);
  }
  for (const cp of catalog.COMPANIONS.filter((x) => x.achievementId)) {
    assert.equal(cp.price, 0);
    assert.equal(catalog.ACH_BY_ID[cp.achievementId]?.unlocksCompanion, cp.id);
  }
});

test('server.js serves catalog.js with no-store headers', async () => {
  const port = 18089;
  const proc = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(port) },
    stdio: 'ignore'
  });
  try {
    await new Promise((r) => setTimeout(r, 350));
    const res = await new Promise((resolve, reject) => {
      http.get(`http://127.0.0.1:${port}/catalog.js`, resolve).on('error', reject);
    });
    assert.equal(res.statusCode, 200);
    assert.match(res.headers['content-type'], /javascript/);
    assert.equal(res.headers['cache-control'], 'no-store, no-cache, must-revalidate');
    res.resume();
  } finally {
    proc.kill();
  }
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/catalog.test.js`
Expected: FAIL (`Cannot find module '../catalog.js'`)

- [ ] **Step 3: Implement `catalog.js` and wire `server.js`, `index.html`, and `.gcloudignore`**

- Create `catalog.js` inside an IIFE that builds all declarative arrays & objects copied verbatim from `game.js` (preserving all 20 original skins, 8 original themes, and 30 original achievements) plus all new spec items:
  - 10 new Shop Birds (`obsidian_crow` 300 .. `solar_deity` 7500) + 10 new Achievement Birds (`storm_hawk` .. `infinity_phoenix`) with unique palettes, trails, glows, and accessory names.
  - 5 new Shop Worlds (`emerald_jungle` 400 .. `golden_olympus` 4000) + 3 new Achievement Worlds (`candy_kingdom`, `storm_citadel`, `void_singularity`) with full sky/celestial/cloud/mountain/city/hill/pipe/grass/soil/mote/hudIcon definitions.
  - 12 `TRAILS` (`skin_default`, 8 shop 250–5000, 3 achievement).
  - 10 `COMPANIONS` (`none`, 7 shop 400–7500, 2 achievement).
  - 5 `GAME_MODES` with exact spec parameters (`pipeSpeed`, `pipeGap`, `spawnInterval`, `gravity`, `flapVelocity`, `maxFallSpeed`, `oscillateAmp`, `oscillateSpeed`, `goldValue`, `starValue`, `starEvery`, `doubleCoins`, `badge`, `desc`, `icon`, `accent`).
  - 64 `ACHIEVEMENTS`: 35 Sanctuary (existing 20 + 15 new up to `shop_patron_5000`, `challenge_conqueror`), 20 Skin Feats (existing 10 + 10 new), 9 Mastery & Challenges (`category: 'mastery'`, with `unlocksTheme`, `unlocksTrail`, `unlocksCompanion`, or `prestigeBadge: 'grand_collector'`).
  - Export via `if (typeof window !== 'undefined') window.FLAPPY_CATALOG = CATALOG; if (typeof module !== 'undefined' && module.exports) module.exports = CATALOG;`.
- Update `server.js`: add `'catalog.js'` to `PUBLIC_FILES`.
- Update `index.html`: add `<script src="catalog.js"></script>` immediately before `<script src="game.js"></script>`.
- Update `.gcloudignore`: add `docs/` and `tests/`.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/catalog.test.js`
Expected: PASS (all 5 tests green)

- [ ] **Step 5: Commit**

```bash
git add catalog.js server.js index.html .gcloudignore tests/catalog.test.js docs/superpowers/specs/2027-01-02-endgame-content-expansion-design.md docs/superpowers/plans/2027-01-02-endgame-content-expansion.md
git commit -m "feat: add expanded endgame catalog and register catalog.js static serving"
```

---

### Task 2: Persistence Migration, Achievement Engine & Challenge Mode Physics in `game.js`

**Files:**
- Modify: `game.js:46-1790` (replace inline catalogs with `window.FLAPPY_CATALOG`, add storage keys, migration, backfill, unlock sync, achievement context & multi-pass evaluator)
- Modify: `game.js:3540-3955` (apply active `GAME_MODES` physics, moving pipe oscillation, Coin Rush dual-coin spawning, integer per-pickup coin payouts, Classic PB isolation)
- Modify: `game.js:5980-5995` (`getMedal` adding 1,250 Eternal & 1,500 Transcendent)
- Modify: `game.js:6413-6424` (`fetchBuildFingerprint` adding `./catalog.js`)
- Test: `tests/progression.test.js`

**Interfaces:**
- Consumes: `window.FLAPPY_CATALOG` (`BIRD_SKINS`, `THEMES`, `THEME_ORDER`, `CLASSIC_THEMES`, `DARK_THEMES`, `TRAILS`, `COMPANIONS`, `GAME_MODES`, `ACHIEVEMENTS`, `SANCTUARY_ACHIEVEMENTS`, `SKIN_ACHIEVEMENTS`, `MASTERY_ACHIEVEMENTS`, `SKIN_BY_ID`, `TRAIL_BY_ID`, `COMPANION_BY_ID`, `MODE_BY_ID`, `ACH_BY_ID`)
- Produces (internal `game.js` state & functions consumed by Tasks 3–5):
  - State: `unlockedTrails` (Set), `equippedTrailId`, `unlockedCompanions` (Set), `equippedCompanionId`, `activeModeId`, `unseenMasteryAch`
  - Functions: `getMode()`, `getTrail()`, `getCompanion()`, `hasAffordableTrail()`, `hasAffordableCompanion()`, `hasAffordableShopItem()`, `syncAchievementUnlocks()`, `recordShopSpend(amount)`, `setActiveMode(modeId)` (guarded: only works when `state === 'ready' || state === 'gameover'`)
  - Context fields in `getAchievementContext()`: `peakScore` (Classic-only!), `modeBest`, `bestModeRunCoins`, `totalCoinsSpent`, `worlds150Cleared`, `worlds100Cleared`, `worlds200Cleared`, `challengeModes100`, `challengeModes200`, `unlockedAchievementCount`, `hasGrandCollector`

- [ ] **Step 1: Write the failing test `tests/progression.test.js`**

Write a Node test that evaluates the achievement `check`/`progress` predicates from `catalog.js` and inspects the persistence/mode-isolation helpers (also running `game.js` inside a minimal mocked `window`/`document`/`localStorage` VM sandbox to test real migration, Classic PB isolation, affordability checks, and `getMedal`!):
- Test 1 (`veteran save migration`): seed mock `localStorage` with `flappy_modern_best_v2='650'`, all 10 shop skins + 10 ach skins, all 5 shop themes, `flappy_modern_stats_v1` with NO `modeBest`/`totalCoinsSpent`/`bestModeRunCoins`; boot `game.js`; assert `flappy_modern_best_v2` stays `'650'`, `stats.modeBest.classic >= 650`, `stats.totalCoinsSpent >= 1005`, `flappy_modern_trail_id_v1` defaults to `'skin_default'`, `flappy_modern_companion_id_v1` defaults to `'none'`, `flappy_modern_mode_v1` defaults to `'classic'`.
- Test 2 (`Classic PB and Classic score achievement isolation`): verify `ACH_BY_ID.score_750.check(ctx)` and `ACH_BY_ID.score_1000.check(ctx)` return `false` when `peakScore=650` even if `modeBest.turbo=900` and `modeBest.coin_rush=1100`, while `skin_ach_turbo_75` and `mastery_world_storm` return `true`.
- Test 3 (`Challenge mode coin payout & mode parameters`): assert exact `goldValue`, `starValue`, `starEvery`, `doubleCoins`, `pipeSpeed`, `pipeGap` for all 5 modes (`coin_rush` yields `5.0` coins/pipe at `1.30s` = `3.85 coins/s`, clearly highest).
- Test 4 (`Achievement-only price:0 items cannot be treated as affordable`): verify no achievement-locked Bird, World, Trail, or Companion counts as affordable even at `totalCoins = 0` or `999999`.
- Test 5 (`getMedal thresholds`): verify `1250 -> Eternal`, `1500 -> Transcendent`, `1000 -> Immortal`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/progression.test.js`
Expected: FAIL (`game.js` still uses inline catalogs and lacks new keys/modes/medals)

- [ ] **Step 3: Refactor `game.js` catalog consumption, persistence, achievement engine, mode physics & medals**

- Replace lines 57–1193 of `game.js` with destructuring from `window.FLAPPY_CATALOG`.
- Add new `STORAGE_KEY_UNLOCKED_TRAILS`, `STORAGE_KEY_TRAIL_ID`, `STORAGE_KEY_UNLOCKED_COMPANIONS`, `STORAGE_KEY_COMPANION_ID`, `STORAGE_KEY_MODE` constants and corresponding load/save helpers.
- Update `loadStats()` and startup backfill block to populate `modeBest`, `bestModeRunCoins`, and `totalCoinsSpent` safely from pre-existing saves without mutating `bestScore`.
- Implement `syncAchievementUnlocks()` handling `unlocksSkin`, `unlocksTheme`, `unlocksTrail`, and `unlocksCompanion`.
- Update `getAchievementContext()` so `peakScore` uses `Math.max(bestScore, activeModeId === 'classic' ? score : 0)`, and add `modeBest`, `bestModeRunCoins`, `totalCoinsSpent`, `worlds150Cleared`, `challengeModes100`, `challengeModes200`, `unlockedAchievementCount`.
- Update `evaluateAchievements()` to run up to 3 passes (so unlocking achievements triggers `mastery_trail_prism` / `skins_15` / `skins_30` immediately) and grant `unlocksTheme`, `unlocksTrail`, `unlocksCompanion` alongside `unlocksSkin`.
- Update `hasAffordableTheme()` to filter `!THEMES[id].achievementId`, and add `hasAffordableTrail()` / `hasAffordableCompanion()`.
- Wire `getMode()` into `flap()`, `spawnPipe()`, and `update(dt)`:
  - Use `mode.pipeSpeed`, `mode.pipeGap`, `mode.spawnInterval`, `mode.gravity`, `mode.flapVelocity`, `mode.maxFallSpeed`.
  - For `moving` mode: store `baseTopH`, `oscPhase`, `oscAmp` on each pipe and oscillate `pipe.topH` smoothly in `update(dt)` clamped to `[88, PLAY_H - gap - 88]`, keeping in-gap coins aligned with `pipe.topH`.
  - For `coin_rush`: spawn both an in-gap coin AND a mid-air arc coin per pipe, with `isStar = pipeCount % mode.starEvery === 0`, using `mode.starValue` and `mode.goldValue`.
  - On pipe score: update `stats.modeBest[activeModeId]` always; update `bestScore` & `STORAGE_KEY_BEST` ONLY when `activeModeId === 'classic'`; set `isNewBest` against active mode's previous best.
  - On coin pickup: update `stats.bestModeRunCoins[activeModeId]` when `runCoins` beats it.
- Update `getMedal(pts)` with `1500 -> Transcendent` and `1250 -> Eternal`.
- Update `fetchBuildFingerprint()` `assets` array to `['./index.html', './style.css', './catalog.js', './game.js']`.
- Expose a tiny read-only test hook `window.__FLAPPY_TEST__` (no-op for players) only if `window.__FLAPPY_ENABLE_TEST_HOOK__` is truthy so Node VM tests can assert internal state cleanly without touching game behavior.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/progression.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add game.js tests/progression.test.js
git commit -m "feat: wire expanded catalog, save migration, and 5 flight modes into game engine"
```

---

### Task 3: Canvas Renderers for 20 New Bird Accessories, 8 New Worlds/Pipes, 12 Flight Trails & 10 Wing Companions

**Files:**
- Modify: `game.js` (`drawBirdSprite`, `drawSky`, `drawModernSkyline`, `drawMotes`, `drawModernPipeRect`, `drawThemePreview`, `drawTrail`, plus new `drawTrailPreview`, `updateCompanion`, `drawCompanionSprite`, and `render` call order)
- Test: `tests/render-smoke.test.js`

**Interfaces:**
- Consumes: `BIRD_SKINS`, `THEMES`, `TRAILS`, `COMPANIONS`, `getSkin()`, `getTheme()`, `getTrail()`, `getCompanion()`, `bird`, `trail`, `elapsed`, `state`
- Produces:
  - `drawBirdSprite(targetCtx, skin, opts)` supporting all 40 skins (20 original + 20 new accessories)
  - `drawThemePreview(targetCtx, theme, w, h)` & world renderers supporting all 16 themes (8 new pipe styles: `bamboo`, `coral_marble`, `crystal`, `brass`, `olympus`, `candy`, `stormsteel`, `singularity`; 8 new skyline & mote styles; new celestial effects like black hole accretion ring for `void_singularity`)
  - `drawTrail()` supporting `skin_default` + all 11 standalone trail styles, plus `drawTrailPreview(targetCtx, trailDef, w, h)` for Shop cards
  - `updateCompanion(dt)` & `drawCompanionSprite(targetCtx, comp, opts)` rendering all 9 Wing Companions on Ready nest perch, spring-damped in-flight follow (zero hitbox), and Shop/Achievement preview cards

- [ ] **Step 1: Write the failing test `tests/render-smoke.test.js`**

Write a Node test using a strict mock `CanvasRenderingContext2D` proxy (that records calls and throws on `NaN` / `Infinity` arguments) to exercise:
- `drawBirdSprite` for all 40 `BIRD_SKINS`
- `drawThemePreview`, `drawSky`, `drawModernSkyline`, `drawMotes`, `drawModernPipeRect` for all 16 `THEMES`
- `drawTrailPreview` for all 12 `TRAILS`
- `drawCompanionSprite` for all 10 `COMPANIONS`
Asserting every renderer executes cleanly with zero thrown errors and actually issues drawing operations (`fill`/`stroke`/`arc`/`lineTo`) for each new item.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/render-smoke.test.js`
Expected: FAIL (`drawTrailPreview` / `drawCompanionSprite` not defined yet)

- [ ] **Step 3: Implement all new canvas artwork & companion follow motion in `game.js`**

- **20 New Bird Accessories in `drawBirdSprite()`:** Add distinct back-layer, body-detail, eye/visor, and crown/headgear canvas paths for: `raven_plume`, `paper_fan`, `pharaoh`, `owl_tufts`, `cyber_crest`, `koi_fins`, `void_horns`, `dragon_horns`, `diamond_tiara`, `sun_crown`, `gale_crest`, `razor_visor`, `top_hat`, `clock_halo`, `lotus_crown`, `wraith_hood`, `gem_crown`, `nova_ring`, `orb_crown`, `eternal_plume`.
- **8 New World Styles:**
  - `drawSky`: add black-hole accretion disk (`celestial.blackHole`) and storm lightning flash subtle pulse (`theme.stormFlash`).
  - `drawModernSkyline`: add `temple`, `atlantis`, `cavern`, `clockwork`, `acropolis`, `candy`, `storm`, `void` skyline silhouettes.
  - `drawMotes`: add `fireflies`, `bubbles`, `prism`, `steam`, `feathers`, `sugar`, `rain`, `void_dust` ambient particles.
  - `drawModernPipeRect` & `drawThemePreview`: add `bamboo`, `coral_marble`, `crystal`, `brass`, `olympus`, `candy`, `stormsteel`, `singularity` pipe cap & body details.
- **12 Flight Trails:**
  - Refactor `drawTrail()` to resolve `activeTrailStyle = equippedTrailId === 'skin_default' ? skin.trail : equippedTrailId`, adding dedicated rendering branches for `starlight_ribbon`, `sakura_drift`, `frost_shards`, `comet_blaze`, `neon_glitch`, `liquid_gold`, `aurora_silk`, `void_rift`, `thunder_arc`, `bubble_stream`, `celestial_prism`.
  - Implement `drawTrailPreview(targetCtx, trailDef, w, h)` rendering a curved sample flight ribbon across a mini dark-sky card.
- **10 Wing Companions:**
  - Add `companionPos = { x: W * 0.28 + 26, y: NEST_PERCH_Y + 4, vy: 0, rot: 0 }` updated in `resetToReady()` and `update(dt)` (perched next to bird in `ready`, spring-damped behind bird at `bird.x - 36` in `playing`, gently lifting clear in `dying`). Never used in any collision check!
  - Implement `drawCompanionSprite(targetCtx, comp, opts)` for `baby_chick`, `origami_crane`, `star_wisp`, `cloud_puff`, `moon_moth`, `golden_koi`, `mini_dragon`, `chrono_orb`, `crown_seraph` (and subtle solo-wings icon for `none` in shop preview).
  - Call `drawCompanion()` in `render()` right behind/beside `drawBirdSprite`.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/render-smoke.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add game.js tests/render-smoke.test.js
git commit -m "feat: add canvas renderers for 20 new birds, 8 worlds, 12 trails, and 10 companions"
```

---

### Task 4: 15 New Permanent Sanctuary Visual Layers

**Files:**
- Modify: `game.js` (`drawStartSanctuaryBack` and `drawStartSanctuaryFront`)
- Modify: `tests/render-smoke.test.js` (add Sanctuary 0 / 20 / 35 layer smoke assertions)

**Interfaces:**
- Consumes: `hasAchievement(id)`, `startPillar`, `PILLAR_TOP_Y`, `PLAY_H`, `elapsed`, `theme`
- Produces: Permanent visual rendering on the starting pillar & nest for all 15 new Sanctuary achievement IDs (`pipes_10000`, `pipes_25000`, `close_calls_75`, `close_calls_200`, `center_streak_15`, `coin_streak_25`, `star_coins_250`, `star_coins_500`, `run_coins_500`, `flights_100`, `skins_15`, `skins_30`, `worlds_10`, `shop_patron_5000`, `challenge_conqueror`).

- [ ] **Step 1: Add Sanctuary 0 / 20 / 35 layer smoke tests to `tests/render-smoke.test.js`**

Assert `drawStartSanctuaryBack` and `drawStartSanctuaryFront` execute cleanly with 0 achievements, original 20 Sanctuary achievements, and all 35 Sanctuary achievements unlocked (and draw significantly more operations at 35 than at 20).

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/render-smoke.test.js`
Expected: FAIL (35 unlocked draws identical op count to 20 unlocked)

- [ ] **Step 3: Implement all 15 new Sanctuary visual layers in `game.js`**

Carefully layer behind/around/in front of the pillar & nest so even with all 35 unlocked it looks regal and uncluttered:
- Back layers (`drawStartSanctuaryBack`): `star_coins_500` Milky Way veil, `pipes_25000` floating sky-islands, `skins_30` iridescent phoenix plumes behind nest, `worlds_10` golden astrolabe ring encircling pillar, `star_coins_250` orbiting miniature crescent moon above arch, `flights_100` twin blossom bonsai trees flanking plinth, `pipes_10000` carved luminous column runes, `center_streak_15` inlaid diamond plinth prism, `coin_streak_25` draped gold chain garland, `close_calls_75` swaying wind-chimes under capital.
- Front layers (`drawStartSanctuaryFront`): `shop_patron_5000` twin lit golden braziers with animated sacred flame, `run_coins_500` ruby & sapphire chalices beside treasure chest, `challenge_conqueror` four compact elemental trial banners flanking the base, `close_calls_200` luminous swirling wind-ribbons around column, `skins_15` tiny glowing spirit-birds circling the arch.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/render-smoke.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add game.js tests/render-smoke.test.js
git commit -m "feat: add 15 new permanent Sanctuary pillar and nest visual upgrades"
```

---

### Task 5: 4-Tab Shop UI, 3-Tab Achievements UI, Flight Modes Modal & HUD/Overlays

**Files:**
- Modify: `index.html` (4 Shop tabs, 3 Achievement tabs, `#mode-overlay` modal sheet, Ready `#btn-mode-pill`)
- Modify: `style.css` (responsive 4-tab shop bar, 3-tab ach bar, trail/companion preview cards, mode modal cards, Ready mode pill, Grand Collector gold badge, `<= 345px` container rules)
- Modify: `game.js` (`renderShopGrid`, `renderAchievementsList`, `renderModesList`, `openModeModal`, `closeModeModal`, `openShop`, `openAchievements`, `updateHudIcons`, `showNextToast`, `drawReadyOverlay`, `drawLiveScore`, `drawGameOverOverlay`, `handleCanvasTap`, keyboard/button bindings)
- Test: `tests/ui-flow.test.js`

**Interfaces:**
- Consumes: `setActiveMode`, `recordShopSpend`, `hasAffordableSkin/Theme/Trail/Companion`, `drawBirdSprite`, `drawThemePreview`, `drawTrailPreview`, `drawCompanionSprite`, `ACHIEVEMENTS`, `GAME_MODES`
- Produces: Complete interactive DOM + Canvas UI for Shop (4 tabs), Achievements (3 tabs), Flight Modes modal (Ready & Game Over only), and HUD/Toasts.

- [ ] **Step 1: Write the failing test `tests/ui-flow.test.js`**

Test in Node (parsing `index.html` + running `game.js` in mocked DOM) that:
- `index.html` contains all 4 Shop tabs (`tab-shop-skins`, `tab-shop-themes`, `tab-shop-trails`, `tab-shop-companions`), all 3 Achievement tabs (`tab-ach-sanctuary`, `tab-ach-skins`, `tab-ach-mastery`), `#mode-overlay`, and `#btn-mode-pill`, while keeping exactly 7 controls in `.floating-hud`.
- Switching `activeMode` is allowed in `ready` and `gameover` (resetting to `ready`), and strictly rejected while `state === 'playing'`, `'paused'`, or `'dying'`.
- Buying a Shop Bird/World/Trail/Companion deducts coins, increments `stats.totalCoinsSpent`, unlocks & equips the item, and triggers `evaluateAchievements()`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/ui-flow.test.js`
Expected: FAIL (missing tabs, `#mode-overlay`, and UI handlers)

- [ ] **Step 3: Implement HTML, CSS, and JS UI wiring**

- **`index.html`:**
  - Keep `.floating-hud` at exact 7 controls (add `<span id="hud-best-mode-icon" hidden></span>` inside `#hud-best-pill` alongside the trophy SVG so Challenge Mode icon swaps cleanly without adding a new pill).
  - Add `<button id="btn-mode-pill" class="ready-mode-pill" type="button">` inside `#device-stage` (shown only in `ready` when no modal is open).
  - Update `#shop-overlay` tabs to 4 tabs: `Birds`, `Worlds`, `Trails`, `Companions` with individual `.tab-dot` indicators.
  - Update `#ach-overlay` tabs to 3 tabs: `Sanctuary (35)`, `Skins (20)`, `Mastery (9)` with individual `.tab-dot` indicators.
  - Add `#mode-overlay` bottom sheet (`role="dialog" aria-modal="true"`) with header, close button, and `#mode-list`.
- **`style.css`:**
  - Style `.shop-tabs` for 4 compact tabs (cleanly wrapping font/padding at `<= 388px` and `<= 345px` with zero overflow), `.trail-preview` and `.companion-preview` canvases, `.ready-mode-pill`, `#mode-overlay` mode cards (`.mode-card`, `.mode-card.is-active`, `.mode-payout-pill`), and `.ach-prestige-pill` gold Grand Collector styling.
- **`game.js`:**
  - Update `renderShopGrid()` to handle `'skins'`, `'themes'`, `'trails'`, `'companions'` tabs — each split cleanly into `Shop ...` and `Achievement ...` sections, formatting prices with `.toLocaleString()`, calling `recordShopSpend(item.price)` on purchase, and wiring locked achievement items' `🏆 <progress>` button to jump straight to & highlight the linked achievement in the right tab (`skins` or `mastery`).
  - Update `renderAchievementsList()` for 3 tabs (`sanctuary`, `skins`, `mastery`), rendering previews for Bird/World/Trail/Companion rewards and inline `Equip` / `✓ Equipped` buttons for all unlocked rewards (and `★ Grand Collector` gold pill when `mastery_shop_tycoon` is unlocked).
  - Implement `renderModesList()`, `openModeModal()`, `closeModeModal()` (strictly blocked unless `state === 'ready' || state === 'gameover'`).
  - Update `showNextToast()` kickers for Birds, Worlds, Trails, Companions, Mastery, and Sanctuary.
  - Update `drawReadyOverlay()`, `drawLiveScore()` (subtle active Challenge Mode badge under live score), `drawGameOverOverlay()` (tappable mode badge at card top, active mode `BEST`, updated unlock summary), `handleCanvasTap()` (tapping Game Over mode badge opens `#mode-overlay`), and `updateHudIcons()`.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/ui-flow.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add index.html style.css game.js tests/ui-flow.test.js
git commit -m "feat: add 4-tab shop, 3-tab achievements, and flight modes modal UI"
```

---

### Task 6: Full Verification, Live Browser Visual Check, Push & Cloud Run Redeploy

**Files:**
- Verify: `tests/catalog.test.js`, `tests/progression.test.js`, `tests/render-smoke.test.js`, `tests/ui-flow.test.js`
- Deploy: `git push origin main` + Cloud Run `flappy-bird` (`ninth-quanta-g4flp`, `us-east1`)

- [ ] **Step 1: Run complete automated test suite**

Run: `node --test tests/*.test.js`
Expected: All tests PASS with 0 failures.

- [ ] **Step 2: Start local server and visually inspect in built-in browser**

- Start `node server.js` as daemon on port `8080`.
- Delegate visual & interactive verification to the `browser` subagent at mobile viewports (`393×852` and `345×760`):
  - Verify zero console/page errors.
  - Verify Ready screen, HUD fit at `345px`, and Mode Picker modal switching between Classic and Challenge Modes.
  - Verify Shop opens and all 4 tabs (`Birds`, `Worlds`, `Trails`, `Companions`) render crisp previews and steeper prices (`300`–`7,500`) with zero horizontal overflow.
  - Verify Achievements opens and all 3 tabs (`Sanctuary (35)`, `Skins (20)`, `Mastery (9)`) render cleanly.
  - Seed a mock veteran save via DevTools/evaluate, reload, confirm backfill works, equip a new Trail + Companion, play a brief flight in Coin Rush / Moving Gates, and verify Game Over card + Classic PB isolation.
- Stop local daemon server after verification.

- [ ] **Step 3: Push to GitHub `main` and redeploy Cloud Run `flappy-bird`**

- Follow `push-and-redeploy-cloud-run` and `cloud-run-deploy` skills (per `AGENTS.md`):
  - `git push origin main`
  - Redeploy `flappy-bird` in `ninth-quanta-g4flp` (`us-east1`, Starter Tier) without renaming the service.
  - Verify `Ready: True` and check live URL (`https://flappy-bird-2wq7jtagsq-ue.a.run.app`) serves `catalog.js` with `Cache-Control: no-store`.
