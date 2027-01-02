# Endgame Content Expansion Design (Shop, Cosmetics, Challenge Modes & Achievements)

**Date:** 2027-01-02  
**Project:** `treyjjohnson2002-boop/flappy-bird`  
**Status:** Approved (Updated with steeper endgame shop pricing: 67,950 total new coin sinks)

---

## 1. Intent & Why

The primary player has already mastered nearly the entire existing progression tree—clearing score 600+, 5,000+ lifetime pipes, all 10 Shop Birds, all 10 Achievement Birds, all 5 Shop Worlds, and 18 of 20 Sanctuary upgrades—with only the 750 and 1,000 single-run milestones remaining. As a result, coins accumulate with nothing left to spend them on, and runs under 750 offer no new progression hooks.

This expansion more than doubles the game's content with a focus on **endgame longevity, mix-and-match customization, high-skill coin sinks, and new Challenge Modes** that stay fun and achievable right now (across 50–700 skill runs, streaks, precision, multi-world mastery, and lifetime grinds) without diluting Classic Personal Bests.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **2×+ Content Across Shop & Achievements:**
  - Birds: `20 → 40` (20 Shop Birds + 20 Achievement Birds)
  - Worlds & Pipes: `8 → 16` (3 Classic + 10 Shop + 3 Achievement-Unlocked Worlds)
  - New Shop Category — **Flight Trails**: `12` mix-and-match trails (1 Bird Default + 8 Shop + 3 Achievement-Unlocked)
  - New Shop Category — **Wing Companions**: `10` purely cosmetic companions (1 Solo/None + 7 Shop + 2 Achievement-Unlocked)
  - Achievements: `30 → 64` (35 Sanctuary upgrades + 20 Skin Feats + 9 Mastery & Challenge Feats)
  - Flight Modes: `1 → 5` (Classic + 4 Challenge Modes with separate mode PBs and coin multipliers)
  - Medals: `10 → 12` (adding 1,250 Eternal and 1,500 Transcendent tiers)
- **Meaningful Endgame Coin Sinks:** `67,950` coins of new high-tier cosmetics scaling from `250` up to `7,500` coins for Mythic/Apex crown-jewel unlocks, plus shop-spending achievements (`5,000` and `25,000` coins spent).
- **Pure Classic Integrity:** Classic Mode physics and Classic PB (`flappy_modern_best_v2`) remain 100% untouched.
- **Dual-Host & Zero-Build Compatibility:** Continues running identically on Cloud Run (`server.js`) and GitHub Pages (static files), preserving `Cache-Control: no-store` and flight-safe auto-refresh.
- **Zero Progress Loss:** Full backward compatibility and graceful backfill for all existing `flappy_modern_*` `localStorage` keys.

### Non-Goals
- No backend database, user accounts, or online leaderboards.
- No pay-to-win powerups or gameplay-altering stats on skins, trails, or companions (all cosmetics are strictly visual with zero hitbox impact).
- No bundler/build toolchain (vanilla HTML/CSS/JS only).

### Anti-Goals (Failure Conditions)
- Overwriting or resetting existing `localStorage` progress (best score, coins, skins, themes, achievements, stats).
- Letting Challenge Mode scores overwrite the Classic PB or satisfy Classic-only single-run score thresholds (`score_750`, `score_1000`).
- Cluttering the mobile viewport (`345px–393px` iPhone width) so HUD pills, tabs, or overlays overflow or clip.
- Adding new static files without registering them in `server.js` (`PUBLIC_FILES`) and `fetchBuildFingerprint()` in `game.js`.

---

## 3. Approaches Considered

1. **Approach 1 — Full Cosmetic Doubling + Mix-and-Match Trails & Companions:** Double Birds, Worlds, and Achievements, add mix-and-match Flight Trails and Wing Companions, keep gameplay strictly Classic. Maximizes customization and coin sinks while keeping physics untouched, but adds no mechanical variety.
2. **Approach 2 — Expanded Cosmetics + Endgame Challenge Modes:** Expand cosmetics and add selectable Challenge Modes (Turbo, Narrow, Moving Gates, Coin Rush) with separate PBs and coin multipliers. Adds fresh mechanical challenges and coin-farming loops, but fewer cosmetic categories on its own.
3. **Approach 3 — Strict 2× Existing Tabs + Direct Sanctuary Coin-Sink Monuments:** Keep only 2 Shop tabs and 2 Achievement tabs while doubling counts and adding coin-bought Sanctuary monuments. Minimal UI change, but misses mix-and-match flight visuals and mode variety.

**Selected Approach (User Choice):** **Mix of Approach 1 and Approach 2** — full cosmetic doubling with mix-and-match Flight Trails and Wing Companions, **plus** 4 selectable Challenge Modes with dedicated mode PBs, coin multipliers, and Challenge/Mastery achievements.

---

## 4. Detailed Design

### 4.1 Architecture & File Organization (Builder's Call)
`game.js` is currently ~6,488 lines. To keep the expansion readable and maintainable without adding a build step:
- Create **`catalog.js`** loaded immediately before `game.js` in `index.html`, exposing `window.FLAPPY_CATALOG` containing declarative definitions for `BIRD_SKINS`, `THEMES`, `THEME_ORDER`, `CLASSIC_THEMES`, `DARK_THEMES`, `TRAILS`, `COMPANIONS`, `GAME_MODES`, and `ACHIEVEMENTS` (plus helper lookup maps).
- Register `'catalog.js'` in `PUBLIC_FILES` inside `server.js` and add `'./catalog.js'` to `assets` in `fetchBuildFingerprint()` inside `game.js` so iPhone flight-safe auto-refresh detects catalog updates too.
- Keep all canvas rendering, physics, audio, persistence, and UI logic in `game.js`, and responsive frosted-glass styles in `style.css`.

---

### 4.2 Persistence & Migration Rules
All existing keys stay unchanged:
- `flappy_modern_best_v2` (Classic PB only)
- `flappy_modern_theme_v2`
- `flappy_modern_coins_v1`
- `flappy_modern_unlocked_v1`
- `flappy_modern_skin_id_v1`
- `flappy_modern_achievements_v1`
- `flappy_modern_stats_v1`
- `flappy_modern_ach_unseen_v1`
- `flappy_modern_unlocked_themes_v1`

New `localStorage` keys (all safely initialized on first load):
- `flappy_modern_unlocked_trails_v1`: JSON array, default `['skin_default']`
- `flappy_modern_trail_id_v1`: string, default `'skin_default'`
- `flappy_modern_unlocked_companions_v1`: JSON array, default `['none']`
- `flappy_modern_companion_id_v1`: string, default `'none'`
- `flappy_modern_mode_v1`: string, default `'classic'`

Extensions to `flappy_modern_stats_v1` (merged gracefully in `loadStats()`):
- `modeBest`: `{ classic: 0, turbo: 0, narrow: 0, moving: 0, coin_rush: 0 }` (backfilled with `modeBest.classic = Math.max(modeBest.classic, bestScore)`)
- `totalCoinsSpent`: number (backfilled to at least the sum of prices of already-owned shop skins, themes, trails, and companions)
- `bestModeRunCoins`: `{ classic: 0, turbo: 0, narrow: 0, moving: 0, coin_rush: 0 }` (tracks best single-run coins per mode, e.g., for Coin Rush feats)

On startup:
- `syncAchievementUnlocks()` guarantees any already-unlocked achievement automatically grants its linked bird skin, world theme, trail, or companion.
- `evaluateAchievements({ silent: true })` retroactively unlocks any newly added achievements already satisfied by existing saved stats, granting their rewards/items silently.

---

### 4.3 Challenge Modes (`GAME_MODES`)

| ID | Name | Icon | Mechanics / Physics Override | Integer Per-Pickup Coin Payout & Badge | Classic PB Impact |
|---|---|---|---|---|---|
| `classic` | **Classic** | `🪽` | Baseline (`PIPE_SPEED=158`, `PIPE_GAP=162`, `PIPE_SPAWN_INTERVAL=1.46`, `GRAVITY=1620`, `FLAP=-492`) | `+1` gold / `+3` star every 5th pipe (`Classic 1×`) | Updates `bestScore` & Classic score feats |
| `turbo` | **Turbo Jetstream** | `⚡` | `PIPE_SPEED=208` (`1.32×`), `PIPE_SPAWN_INTERVAL=1.16`, `GRAVITY=1750`, `FLAP=-512`, `MAX_FALL=710` | `+1` gold / `+4` star every 4th pipe (`Fast ★+4`) | Updates `modeBest.turbo` only |
| `narrow` | **Needle Threader** | `🎯` | `PIPE_GAP=136` (`-26px`), baseline speed & gravity | `+2` gold / `+5` star every 5th pipe (`2× Coins`) | Updates `modeBest.narrow` only |
| `moving` | **Moving Gates** | `🌊` | Pipes oscillate vertically (`±34px` sine wave, `1.55 rad/s`, clamped safely within `[88, PLAY_H - gap - 88]`) | `+2` gold / `+5` star every 5th pipe (`2× Coins`) | Updates `modeBest.moving` only |
| `coin_rush` | **Coin Rush** | `🪙` | `PIPE_SPEED=186` (`1.18×`), `PIPE_GAP=150`, `PIPE_SPAWN_INTERVAL=1.30`; spawns **2 coins per pipe** (1 in gap + 1 mid-air arc) | `+2` gold / `+5` star every 3rd pipe (`4× Coin Farm`) | Updates `modeBest.coin_rush` only |

*All payouts use exact integer per-pickup values in `addCoins()` so floating `+N` popups, coin streaks, and `run_coins_500` evaluate immediately mid-flight with no end-of-run multiplier math. Coin Rush (~4× Classic coins/min) is clearly the top coin-farming mode.*

**Shared Progression Rules Across Modes (Builder's Call):**
- **Updates in ALL modes:** `totalPipes`, `totalCoinsEarned`, `totalStarCoins`, `bestRunCoins`, `bestRunStarCoins`, `bestCoinStreak`, `bestCenterStreak`, `totalCloseCalls`, `flightsOver10`, `stats.themeBest[activeThemeKey]`, `stats.modeBest[activeModeId]`, and `stats.bestModeRunCoins[activeModeId]`.
- **Classic-only:** `bestScore` (`flappy_modern_best_v2`) and Classic single-run score achievements (`score_15` through `score_1000`, `skin_ach_score_400`, `skin_ach_score_600`) only check `classicPeakScore = Math.max(bestScore, activeMode === 'classic' ? score : 0)`.
- **Mode UI & Switching Policy (Preserves 7-item HUD on `345px` viewports):**
  - No 8th HUD button is added. `hud-best-pill` keeps its existing tap-to-open-Achievements behavior; its displayed value shows `🏆 <bestScore>` in Classic and `<Mode Icon> <modeBest>` when a Challenge Mode is active.
  - On the `ready` screen, a compact tappable **Mode Pill** sits directly beneath the sanctuary subtitle pill (e.g., `🪽 Classic ▾` or `⚡ Turbo • Best 42 ▾`). Tapping opens the frosted-glass **Flight Modes** modal sheet (`#mode-overlay`).
  - On the `gameover` screen, a compact tappable mode badge at the top of the Game Over card also opens the **Flight Modes** sheet; selecting a new mode resets cleanly to `ready` in that mode.
  - **No mid-flight mode switching:** The Mode Picker is only accessible on `ready` and `gameover` (never while `playing`, `paused`, or `dying`), preventing physics mixing or PB corruption.
  - During `playing`, if a Challenge Mode is active, a subtle translucent pill beneath the live score shows the active mode icon & name (e.g., `⚡ TURBO`).
  - On the `gameover` screen, when a Challenge Mode is active, `BEST` displays `modeBest[activeMode]` (with `NEW BEST` for that mode's PB), leaving Classic `bestScore` untouched.

---

### 4.4 Birds Catalog (`20 → 40`)

All 20 existing birds keep identical IDs, prices, colors, trails, and accessories.

#### 10 New Coin-Purchasable Endgame Shop Birds (Total Shop Sink: `24,050` coins)
| ID | Name | Tier | Price | Accessory | Visual Identity |
|---|---|---|---|---|---|
| `obsidian_crow` | Obsidian Raven | `epic` | 300 | `raven_plume` | Glossy obsidian body, violet iridescence, swept shadow feathers |
| `sakura_finch` | Sakura Crane | `epic` | 450 | `paper_fan` | Pearl white & crimson plumage, folding red-gold crest fan |
| `golden_scarab` | Pharaoh Scarab | `epic` | 650 | `pharaoh` | Lapis blue & hammered gold body, nemes striped crown + jewel |
| `frost_owl` | Boreal Owl | `legendary` | 950 | `owl_tufts` | Snowy silver-blue feathers, glowing ice ear tufts & frosted brow |
| `cyber_falcon` | Volt Falcon | `legendary` | 1,350 | `cyber_crest` | Gunmetal & electric lime/cyan cyber-fin + neon optical scanner |
| `coral_koi` | Celestial Koi | `legendary` | 1,850 | `koi_fins` | Calico vermilion-pearl body, flowing ribbon whisker & dorsal fin |
| `void_harbinger` | Void Sovereign | `mythic` | 2,500 | `void_horns` | Midnight void core with violet event-horizon rim & twin curved horns |
| `starlight_dragon` | Astral Dragon | `mythic` | 3,500 | `dragon_horns` | Deep teal-gold scales, twin crystalline horns & star-studded wing |
| `crystal_empress` | Diamond Empress | `apex` | 5,000 | `diamond_tiara` | Faceted icy diamond body with prismatic glint & floating jewel tiara |
| `solar_deity` | Aurelia Prime | `apex` | 7,500 | `sun_crown` | Radiant white-gold celestial body with rotating golden sun-ray crown |

#### 10 New Exclusive Achievement Birds (Unlocked via 10 New Skin Feats)
| ID | Name | Tier | Linked Achievement ID | Accessory |
|---|---|---|---|---|
| `storm_hawk` | Gale Hawk | `epic` | `skin_ach_turbo_75` | `gale_crest` |
| `needle_swift` | Razor Swift | `epic` | `skin_ach_narrow_50` | `razor_visor` |
| `treasure_baron` | Gilded Baron | `epic` | `skin_ach_coinrush_100` | `top_hat` |
| `chrono_owl` | Chrono Weaver | `legendary` | `skin_ach_moving_60` | `clock_halo` |
| `zen_crane` | Zen Master | `legendary` | `skin_ach_precision_20` | `lotus_crown` |
| `shadow_reaper` | Phantom Ace | `legendary` | `skin_ach_close_calls_100` | `wraith_hood` |
| `coin_emperor` | Vault Monarch | `legendary` | `skin_ach_coin_streak_30` | `gem_crown` |
| `star_monarch` | Nova Warden | `mythic` | `skin_ach_lifetime_coins_2500` | `nova_ring` |
| `realm_walker` | World Sovereign | `mythic` | `skin_ach_worlds_8_150` | `orb_crown` |
| `infinity_phoenix` | Eternal Phoenix | `apex` | `skin_ach_pipes_10000` | `eternal_plume` |

---

### 4.5 Worlds & Pipes Catalog (`8 → 16`)

All 8 existing themes remain unchanged. Each of the 8 new themes has its own sky gradient, celestial body, custom pipe material style, skyline silhouette style, ambient motes, HUD icon SVG, and theme preview card.

#### 5 New Coin-Purchasable Worlds (Total Shop Sink: `8,950` coins)
| ID | Name | Subtitle | Tier | Price | Pipe Style | Skyline / Motes |
|---|---|---|---|---|---|---|
| `emerald_jungle` | Emerald Canopy | Jade Bamboo Pillars | `epic` | 400 | `bamboo` | Temple ruins / fireflies |
| `atlantis` | Sunken Atlantis | Coral Marble Columns | `epic` | 750 | `coral_marble` | Sea domes / rising bubbles |
| `crystal_cavern` | Amethyst Cavern | Faceted Quartz Spires | `legendary` | 1,400 | `crystal` | Cavern stalactites / prism motes |
| `steampunk` | Clockwork Brass | Riveted Brass Boilers | `legendary` | 2,400 | `brass` | Clocktowers / steam & sparks |
| `golden_olympus` | Golden Olympus | Gilded Ivory Columns | `mythic` | 4,000 | `olympus` | Acropolis / gold feathers |

#### 3 New Achievement-Unlocked Worlds
| ID | Name | Subtitle | Tier | Linked Achievement ID | Pipe Style | Skyline / Motes |
|---|---|---|---|---|---|---|
| `candy_kingdom` | Starlight Candy | Frosted Peppermint Pipes | `epic` | `mastery_world_candy` | `candy` | Frosted spires / sugar stars |
| `storm_citadel` | Tempest Spire | Stormsteel Conductors | `legendary` | `mastery_world_storm` | `stormsteel` | Lightning spires / rain sparks |
| `void_singularity` | Event Horizon | Singularity Monoliths | `apex` | `mastery_world_void` | `singularity` | Void obelisks / orbiting dust |

Note: `DARK_THEMES` adds `crystal_cavern`, `storm_citadel`, and `void_singularity` so they also count toward dark-world feats.

---

### 4.6 NEW Shop Tab: Flight Trails (`12` Total)

Equippable independently of bird skin. In `drawTrail()`, if `equippedTrailId === 'skin_default'`, render the equipped bird's built-in trail; otherwise render the equipped standalone trail style. Each shop card renders an animated/styled canvas preview of the trail ribbon.

| ID | Name | Tier | Unlock | Visual Style |
|---|---|---|---|---|
| `skin_default` | Bird's Signature | `starter` | Free (default) | Uses equipped bird's built-in trail |
| `starlight_ribbon` | Starlight Ribbon | `rare` | 250 coins | Silver-blue ribbon with twinkling 4-point stars |
| `sakura_drift` | Blossom Drift | `rare` | 450 coins | Soft pink ribbon with tumbling petal silhouettes |
| `frost_shards` | Glacier Shards | `epic` | 750 coins | Icy cyan crystal beam with diamond glints |
| `comet_blaze` | Comet Blaze | `epic` | 1,150 coins | White-hot core fading to crimson/amber sparks |
| `neon_glitch` | Neon Overdrive | `epic` | 1,650 coins | Dual cyan/magenta cyber rails with glitch ticks |
| `liquid_gold` | Liquid Midas | `legendary` | 2,400 coins | Shimmering molten gold band with bright glints |
| `aurora_silk` | Aurora Silk | `legendary` | 3,400 coins | Waving dual emerald/violet northern lights veil |
| `void_rift` | Singularity Rift | `mythic` | 5,000 coins | Obsidian inner core edged in glowing violet-cyan |
| `thunder_arc` | Storm Conduit | `legendary` | Ach: `mastery_trail_thunder` | Crackling jagged electric-blue/gold arcs |
| `bubble_stream` | Pearl Bubbles | `epic` | Ach: `mastery_trail_bubbles` | Iridescent floating bubbles trailing behind |
| `celestial_prism` | Infinity Prism | `apex` | Ach: `mastery_trail_prism` | Prismatic rainbow beam + white core + star sparks |

*(Trail shop coin sink total: `15,050` coins)*

---

### 4.7 NEW Shop Tab: Wing Companions (`10` Total)

Purely cosmetic animated buddies with **zero collision/hitbox effect**.
- **On Ready screen:** Perched comfortably next to the bird on the right edge of the nest (`startPillar.x + 26, NEST_PERCH_Y + 4`), bobbing gently.
- **During Playing:** Follows smoothly behind the bird using spring-damped interpolation (`targetX = bird.x - 36`, `targetY = bird.y - 10 + Math.sin(elapsed * 5.2) * 5`, smoothed vertically with `companion.y += (targetY - companion.y) * Math.min(1, dt * 7.5)`), tilting slightly with vertical motion. During `dying`, flutters up safely out of the way.

| ID | Name | Tier | Unlock | Visual Style |
|---|---|---|---|---|
| `none` | Solo Flight | `starter` | Free (default) | No companion |
| `baby_chick` | Sunny Chick | `rare` | 400 coins | Round golden chick with tiny flapping wings |
| `origami_crane` | Paper Crane | `rare` | 750 coins | Crisp angular ivory-crimson folded crane |
| `star_wisp` | Luma Wisp | `epic` | 1,250 coins | Glowing teal-gold star sprite with tail sparkles |
| `cloud_puff` | Nimbus Puff | `epic` | 2,000 coins | Cute miniature fluffy cloud with golden halo |
| `moon_moth` | Lunar Moth | `legendary` | 3,200 coins | Bioluminescent cyan-violet wings with soft glow |
| `golden_koi` | Sky Koi | `legendary` | 4,800 coins | Miniature swimming vermilion-gold koi fish |
| `mini_dragon` | Ember Wyrmling | `mythic` | 7,500 coins | Tiny horned crimson-gold dragon with glowing flame tail |
| `chrono_orb` | Astral Familiar | `mythic` | Ach: `mastery_comp_chrono` | Rotating golden astrolabe rings around cyan gem |
| `crown_seraph` | Prism Cherub | `apex` | Ach: `mastery_comp_seraph` | Miniature iridescent six-winged crystal bird |

*(Companion shop coin sink total: `19,900` coins. Combined new shop coin sinks = `24,050 + 8,950 + 15,050 + 19,900 = 67,950` coins.)*

---

### 4.8 Achievements (`30 → 64` Total Across 3 Tabs)

#### Tab 1: Sanctuary (`20 → 35` — +15 New Pillar & Nest Visual Upgrades)
All 20 existing Sanctuary achievements stay intact. The 15 new Sanctuary achievements each add a distinct permanent visual element rendered in `drawStartSanctuaryBack()` / `drawStartSanctuaryFront()`:

| ID | Name | Tier | Requirement | Reward | Permanent Sanctuary Visual Layer |
|---|---|---|---|---|---|
| `pipes_10000` | Sky Titan | `mythic` | 10,000 total pipes | +150 | Glowing carved celestial runes down the column |
| `pipes_25000` | Legend of the Wind | `apex` | 25,000 total pipes | +250 | Floating miniature sky-islands behind sanctuary |
| `close_calls_75` | Razor Dancer | `epic` | 75 lifetime close calls | +75 | Swaying golden wind-chimes under the capital |
| `close_calls_200` | Untouchable | `legendary` | 200 lifetime close calls | +140 | Swirling luminous wind-ribbon currents around pillar |
| `center_streak_15` | Laser Focus | `epic` | 15 dead-center pipes in a row | +90 | Radiant diamond prism inlaid in plinth center |
| `coin_streak_25` | Golden Trajectory | `epic` | 25 coins in a row | +85 | Draped golden chain garland across column face |
| `star_coins_250` | Nebula Shepherd | `legendary` | 250 total Star Coins | +130 | Orbiting miniature crescent moon above the arch |
| `star_coins_500` | Galaxy Keeper | `mythic` | 500 total Star Coins | +200 | Shimmering Milky Way veil behind sanctuary |
| `run_coins_500` | Sovereign Treasury | `legendary` | 500 coins in one run | +160 | Jeweled ruby/sapphire chalices beside treasure chest |
| `flights_100` | Century Flier | `epic` | 100 flights with score 10+ | +100 | Twin miniature blossom bonsai trees flanking plinth |
| `skins_15` | Avian Curator | `epic` | Unlock 15 bird skins | +100 | Tiny luminous spirit-birds circling the arch |
| `skins_30` | Grand Aviary | `mythic` | Unlock 30 bird skins | +200 | Iridescent phoenix tail plumes fanning behind nest |
| `worlds_10` | Atlas Master | `mythic` | Score 100+ in 10 World Themes | +200 | Golden celestial astrolabe ring encircling pillar |
| `shop_patron_5000` | Sanctuary Patron | `legendary` | Spend 5,000 coins in the Shop | +250 | Twin lit golden braziers with flickering sacred flame |
| `challenge_conqueror` | Master of Trials | `apex` | Score 100+ in all 4 Challenge Modes | +250 | Four elemental trial banners flanking the base |

#### Tab 2: Skin Feats (`10 → 20` — +10 New Bird Unlocks)
| ID | Name | Tier | Requirement | Reward | Unlocks Bird |
|---|---|---|---|---|---|
| `skin_ach_turbo_75` | Mach Flyer | `epic` | Score 75+ in Turbo Jetstream | +40 | Gale Hawk |
| `skin_ach_narrow_50` | Eye of the Needle | `epic` | Score 50+ in Needle Threader | +45 | Razor Swift |
| `skin_ach_coinrush_100` | Gold Rush Ace | `epic` | Score 100+ in Coin Rush | +50 | Gilded Baron |
| `skin_ach_moving_60` | Wave Rider | `legendary` | Score 60+ in Moving Gates | +55 | Chrono Weaver |
| `skin_ach_precision_20` | Dead-Center Sage | `legendary` | 20 dead-center pipes in a row | +65 | Zen Master |
| `skin_ach_close_calls_100` | Edge Whisperer | `legendary` | 100 lifetime close calls | +70 | Phantom Ace |
| `skin_ach_coin_streak_30` | Midas Magnet | `legendary` | 30 coins in a row | +75 | Vault Monarch |
| `skin_ach_lifetime_coins_2500` | Grand Treasurer | `mythic` | 2,500 lifetime coins earned | +100 | Nova Warden |
| `skin_ach_worlds_8_150` | Dimensional Ace | `mythic` | Score 150+ in 8 World Themes | +120 | World Sovereign |
| `skin_ach_pipes_10000` | Endless Horizon | `apex` | 10,000 total pipes cleared | +175 | Eternal Phoenix |

#### Tab 3: Mastery & Challenges (`9` New Feats — Worlds, Trails, Companions & Tycoon)
| ID | Name | Tier | Requirement | Reward | Unlocks |
|---|---|---|---|---|---|
| `mastery_world_candy` | Sugar Rush | `epic` | Collect 200 coins in one Coin Rush run | +60 | World: Starlight Candy |
| `mastery_world_storm` | Lightning Pilot | `legendary` | Score 150+ in Turbo Jetstream | +100 | World: Tempest Spire |
| `mastery_world_void` | Reality Walker | `apex` | Score 200+ in 6 World Themes | +175 | World: Event Horizon |
| `mastery_trail_thunder` | Storm Chaser | `legendary` | Score 100+ in Moving Gates | +85 | Trail: Storm Conduit |
| `mastery_trail_bubbles` | Star Harvest | `epic` | Collect 40 Star Coins in a single run | +75 | Trail: Pearl Bubbles |
| `mastery_trail_prism` | Living Legend | `apex` | Unlock 45 total achievements | +200 | Trail: Infinity Prism |
| `mastery_comp_chrono` | Pinpoint Virtuoso | `mythic` | Score 100+ in Needle Threader | +120 | Companion: Astral Familiar |
| `mastery_comp_seraph` | Dual Champion | `apex` | Score 200+ in any 2 Challenge Modes | +200 | Companion: Prism Cherub |
| `mastery_shop_tycoon` | Grand Collector | `mythic` | Spend 25,000 coins in the Shop | +500 | Automatic `★ Grand Collector` gold prestige badge (displayed in Ready subtitle & Achievements header; purely cosmetic, no passive coin multiplier) |

---

### 4.9 UI / UX Layout & Mobile Ergonomics
- **Shop Sheet (`#shop-overlay`):**
  - 4 horizontally fitted compact tabs (`Birds`, `Worlds`, `Trails`, `Companions`), styled cleanly on `345px–393px` screens with individual affordability dots.
  - Worlds, Trails, and Companions tabs follow the exact same clear two-section pattern as Birds (`Shop ...` + `Achievement ...`), where locked achievement items show a tappable `🏆 <progress>` button that jumps directly to and highlights the corresponding achievement card.
  - Achievement cards that unlock a World, Trail, or Companion also include an inline `Equip` / `✓ Equipped` button once unlocked, matching existing Skin Feats.
- **Achievements Sheet (`#ach-overlay`):**
  - 3 tabs: `Sanctuary (35)`, `Skins (20)`, `Mastery (9)`, with per-tab unseen notification dots.
  - Achievement toast banner updates kicker text dynamically (`SANCTUARY UPGRADE UNLOCKED`, `NEW BIRD SKIN UNLOCKED`, `NEW WORLD UNLOCKED`, `NEW TRAIL UNLOCKED`, `NEW COMPANION UNLOCKED`, `MASTERY FEAT UNLOCKED`).
- **Flight Modes Sheet (`#mode-overlay`):**
  - Opened from the sleek glass Mode Pill on the `ready` screen (`🪽 Classic ▾` or active mode) and the mode badge on the `gameover` card (never mid-flight, preserving the 7-item HUD on `345px` screens).
  - Displays all 5 modes as rich cards with icon, description, exact coin payout tag (`Classic 1×`, `Fast ★+4`, `2× Coins`, `4× Coin Farm`), personal best score for that mode, and active state.
- **Medals (`getMedal`):**
  - Add `1,250 → Eternal` (crimson-gold-white prismatic) and `1,500 → Transcendent` (pure aurora diamond) above `1,000 → Immortal`.

---

## 5. Calls Made & Open Items for Builder

**Calls made by design (confirmable by user):**
1. Classic PB (`flappy_modern_best_v2`) and Classic score milestones (`score_750`, `score_1000`, etc.) only update in Classic Mode; lifetime stats (`totalPipes`, `totalCoinsEarned`, `themeBest`, streaks, close calls) accumulate across all 5 modes.
2. Challenge Modes are unlocked immediately (no grind wall to try them) and grant `1.5×–2×` coin earnings so they serve as both a skill test and a rewarding coin-farming engine.
3. Splitting declarative content definitions into `catalog.js` (loaded via `<script src="catalog.js"></script>` before `game.js`, registered in `server.js` and `fetchBuildFingerprint`) keeps zero build step while avoiding a 10,000-line monolith.

**Left to the builder:**
- Exact canvas draw paths/coordinates for the 20 new bird accessories, 8 new world pipe/skyline styles, 11 new trails, 9 new companions, and 15 new Sanctuary visual layers (ensuring crisp readability at DPR 1–2 and zero overlap clutter on the Sanctuary).
- Exact CSS sizing/wrapping tweaks for the 4 shop tabs, 3 achievement tabs, and mode modal on narrow viewports (`<= 345px`).
- Verification testing (local server + browser/headless verification + git push + Cloud Run redeploy per `AGENTS.md`).
