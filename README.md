# Flappy Bird

A modern, iPhone-optimized recreation of Flappy Bird built with HTML5 Canvas, Web Audio API, and a zero-dependency Node.js server.

## Features

- **iPhone-Optimized**: Full-bleed portrait layout (`viewport-fit=cover`), Dynamic Island / notch safe-area glass HUD, zero-latency `touchstart` controls, auto-pause on app switch, and iOS Home Screen Web App support (`manifest.json` + vector app icon).
- **Coin System**: Collect spinning gold coins (`+1`) and bonus star coins (`+3` every 5 pipes) mid-flight with magnetic close-range pickup, sparkle bursts, and persistent local balance.
- **10 Cosmetic Skins & Shop**: Browse, unlock, and equip 10 unique bird skins in a frosted-glass iOS Shop sheet—each with custom accessories and flight trails:
  1. **Solar Classic** (Free Starter)
  2. **Glacier Frost** (10 coins — ice crest)
  3. **Coral Sunset** (15 coins)
  4. **Emerald Sprout** (20 coins — leaf crest)
  5. **Neon Pulse** (30 coins — electric neon outline & synth trail)
  6. **Cotton Cloud** (40 coins — pastel bow)
  7. **Royal Majesty** (55 coins — golden crown)
  8. **Cyber Mecha** (75 coins — glowing cyan visor)
  9. **Inferno Phoenix** (100 coins — animated flames)
  10. **Cosmic Astral** (150 coins — starlight body, floating halo & rainbow trail)
- **Modern Graphics**: Three atmospheric parallax themes (**Day**, **Sunset**, and **Aurora Night**), volumetric clouds, layered misty mountains, modern skyline, 3D-shaded pipes, and Bronze / Silver / Gold / Platinum medals.

## Quick Start

### Option 1: Run Locally with Node.js

```bash
npm start
```

Then open `http://localhost:8080` in your browser (or your computer's local network IP from your iPhone Safari, then tap **Share → Add to Home Screen**).

### Option 2: Open Directly

You can also open `index.html` directly in any modern browser—no build step or external dependencies required.

## Controls

- **Flap**: Tap screen / Click / `Space` / `↑` / `W`
- **Skin Shop**: Bag icon / Coin pill / `S`
- **Pause**: Pause button / `P` / `Esc`
- **Mute SFX**: Sound button / `M`
