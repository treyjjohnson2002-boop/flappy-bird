# Flappy Bird

A modern, iPhone-optimized recreation of Flappy Bird built with HTML5 Canvas, Web Audio API, and a zero-dependency Node.js server.

## Features

- **iPhone-Optimized**: Full-bleed portrait layout (`viewport-fit=cover`), Dynamic Island / notch safe-area glass HUD, zero-latency `touchstart` controls, auto-pause on app switch, and iOS Home Screen Web App support (`manifest.json` + vector app icon).
- **Modern Graphics**: Three atmospheric parallax themes (**Day**, **Sunset**, and **Aurora Night**), volumetric clouds, layered misty mountains, modern skyline, 3D-shaded pipes, and an animated bird with slipstream trail and 4 color skins.
- **Classic Gameplay**: 60Hz/120Hz delta-time normalized physics, synthesized arcade sound effects, persistent local best score, and Bronze / Silver / Gold / Platinum medals.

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
- **Pause**: Pause button / `P` / `Esc`
- **Mute SFX**: Sound button / `M`
