(() => {
  'use strict';

  const canvas = document.getElementById('game-canvas');
  const stageEl = document.getElementById('device-stage');
  const ctx = canvas.getContext('2d');

  // Dynamic viewport dimensions so the game fills any iPhone screen edge-to-edge
  // while keeping physics normalized to a consistent vertical coordinate space (H = 780 logical units).
  const LOGICAL_H = 780;
  let W = 393; // Dynamically adjusted to match exact device aspect ratio
  const H = LOGICAL_H;
  const GROUND_H = 126;
  const PLAY_H = H - GROUND_H;

  function resizeCanvas() {
    const rect = stageEl.getBoundingClientRect();
    const cssW = Math.max(1, rect.width);
    const cssH = Math.max(1, rect.height);
    const aspect = cssW / cssH;

    // Adapt logical width cleanly to iPhone 16 / Pro / SE or desktop ratio
    W = Math.max(330, Math.min(540, Math.round(LOGICAL_H * aspect)));

    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  window.addEventListener('orientationchange', () => setTimeout(resizeCanvas, 120));

  // Tuned modern arcade physics (normalized per second for 60Hz/120Hz ProMotion displays)
  const GRAVITY = 1620;
  const FLAP_VELOCITY = -492;
  const MAX_FALL_SPEED = 660;
  const PIPE_SPEED = 158;
  const PIPE_WIDTH = 68;
  const PIPE_CAP_HEIGHT = 30;
  const PIPE_CAP_OVERHANG = 6;
  const PIPE_GAP = 162;
  const PIPE_SPAWN_INTERVAL = 1.46;
  const BIRD_RADIUS = 15.5;

  const STORAGE_KEY_BEST = 'flappy_modern_best_v2';
  const STORAGE_KEY_THEME = 'flappy_modern_theme_v2';
  const STORAGE_KEY_BIRD = 'flappy_modern_skin_v2';

  const BIRD_SKINS = [
    {
      name: 'Solar',
      top: '#FEF08A',
      mid: '#FACC15',
      deep: '#EA580C',
      wing: '#FFFBEB',
      wingEdge: '#FDE68A',
      trail: 'rgba(254, 240, 138, 0.52)',
      glow: 'rgba(250, 204, 21, 0.45)',
      swatch: '#FACC15'
    },
    {
      name: 'Glacier',
      top: '#E0F2FE',
      mid: '#38BDF8',
      deep: '#0369A1',
      wing: '#F0F9FF',
      wingEdge: '#BAE6FD',
      trail: 'rgba(186, 230, 253, 0.52)',
      glow: 'rgba(56, 189, 248, 0.45)',
      swatch: '#38BDF8'
    },
    {
      name: 'Coral',
      top: '#FFE4E6',
      mid: '#FB7185',
      deep: '#BE123C',
      wing: '#FFF1F2',
      wingEdge: '#FECDD3',
      trail: 'rgba(254, 205, 211, 0.52)',
      glow: 'rgba(251, 113, 133, 0.45)',
      swatch: '#FB7185'
    },
    {
      name: 'Jade',
      top: '#D1FAE5',
      mid: '#34D399',
      deep: '#047857',
      wing: '#ECFDF5',
      wingEdge: '#A7F3D0',
      trail: 'rgba(167, 243, 208, 0.52)',
      glow: 'rgba(52, 211, 153, 0.45)',
      swatch: '#34D399'
    }
  ];

  const THEME_ORDER = ['day', 'sunset', 'night'];
  const THEMES = {
    day: {
      metaColor: '#0EA5E9',
      sky: ['#0284C7', '#38BDF8', '#93E5F8', '#FEF3C7'],
      celestial: { x: 0.78, y: 0.17, r: 34, core: '#FFFBEB', halo: 'rgba(254, 249, 195, 0.42)' },
      cloudTop: 'rgba(255, 255, 255, 0.92)',
      cloudBottom: 'rgba(224, 242, 254, 0.6)',
      mountainFar: '#7DD3FC',
      mountainNear: '#38BDF8',
      cityFar: '#67C6E3',
      cityNear: '#47B2D1',
      cityWindow: 'rgba(255, 255, 255, 0.42)',
      hillBack: '#34D399',
      hillFront: '#10B981',
      pipeStops: ['#065F46', '#10B981', '#6EE7B7', '#10B981', '#047857', '#064E3B'],
      pipeRim: 'rgba(209, 250, 229, 0.55)',
      pipeGlow: null,
      grassTop: '#34D399',
      grassMid: '#10B981',
      grassDeep: '#059669',
      soilTop: '#E7D7B1',
      soilBottom: '#C8B282',
      soilAccent: 'rgba(146, 118, 72, 0.22)',
      moteColor: 'rgba(255, 253, 231, 0.65)',
      stars: false,
      aurora: false
    },
    sunset: {
      metaColor: '#312E81',
      sky: ['#1E1B4B', '#7E22CE', '#F43F5E', '#FDBA74'],
      celestial: { x: 0.74, y: 0.29, r: 42, core: '#FEF3C7', halo: 'rgba(251, 146, 60, 0.42)' },
      cloudTop: 'rgba(254, 215, 170, 0.85)',
      cloudBottom: 'rgba(244, 114, 182, 0.45)',
      mountainFar: '#6B21A8',
      mountainNear: '#4C1D95',
      cityFar: '#3B0764',
      cityNear: '#2E1065',
      cityWindow: 'rgba(253, 224, 71, 0.62)',
      hillBack: '#431407',
      hillFront: '#290D07',
      pipeStops: ['#064E3B', '#059669', '#6EE7B7', '#10B981', '#047857', '#022C22'],
      pipeRim: 'rgba(253, 186, 116, 0.45)',
      pipeGlow: 'rgba(52, 211, 153, 0.18)',
      grassTop: '#10B981',
      grassMid: '#059669',
      grassDeep: '#064E3B',
      soilTop: '#451A2B',
      soilBottom: '#260E1B',
      soilAccent: 'rgba(253, 186, 116, 0.12)',
      moteColor: 'rgba(254, 215, 170, 0.72)',
      stars: true,
      aurora: false
    },
    night: {
      metaColor: '#090D1F',
      sky: ['#050816', '#0F172A', '#1E293B', '#134E4A'],
      celestial: { x: 0.77, y: 0.16, r: 28, core: '#F8FAFC', halo: 'rgba(186, 230, 253, 0.34)', crescent: true },
      cloudTop: 'rgba(51, 65, 85, 0.72)',
      cloudBottom: 'rgba(15, 23, 42, 0.5)',
      mountainFar: '#1E293B',
      mountainNear: '#0F172A',
      cityFar: '#0F1D33',
      cityNear: '#091224',
      cityWindow: 'rgba(56, 189, 248, 0.55)',
      hillBack: '#0D3B38',
      hillFront: '#082728',
      pipeStops: ['#042F2E', '#0D9488', '#5EEAD4', '#14B8A6', '#0F766E', '#042F2E'],
      pipeRim: 'rgba(94, 234, 212, 0.62)',
      pipeGlow: 'rgba(45, 212, 191, 0.25)',
      grassTop: '#2DD4BF',
      grassMid: '#0D9488',
      grassDeep: '#115E59',
      soilTop: '#1E293B',
      soilBottom: '#0F172A',
      soilAccent: 'rgba(94, 234, 212, 0.12)',
      moteColor: 'rgba(153, 246, 228, 0.78)',
      stars: true,
      aurora: true
    }
  };

  // Ambient sky stars & floating fireflies/sun-motes
  const STARS = Array.from({ length: 48 }, (_, i) => ({
    rx: ((i * 73 + 17) % 1000) / 1000,
    ry: ((i * 41 + 11) % 440) / 1000,
    r: i % 4 === 0 ? 1.8 : 1.1,
    phase: i * 1.15
  }));

  const MOTES = Array.from({ length: 18 }, (_, i) => ({
    x: (i * 47) % 520,
    y: 90 + ((i * 61) % (PLAY_H - 160)),
    r: 1.5 + (i % 3) * 0.85,
    speed: 14 + (i % 5) * 6,
    phase: i * 0.8
  }));

  const SKYLINE = [
    { x: 0, w: 38, h: 112 },
    { x: 42, w: 28, h: 78 },
    { x: 74, w: 48, h: 144 },
    { x: 126, w: 32, h: 96 },
    { x: 162, w: 54, h: 124 },
    { x: 220, w: 30, h: 82 },
    { x: 254, w: 44, h: 138 },
    { x: 302, w: 36, h: 98 },
    { x: 342, w: 50, h: 152 },
    { x: 396, w: 34, h: 92 },
    { x: 434, w: 46, h: 118 }
  ];
  const SKYLINE_SPAN = 486;

  // Modern warm Web Audio synthesizer (iOS Safari touch-unlocked)
  const audio = {
    ctx: null,
    enabled: true,
    ensure() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    },
    flap() {
      const ac = this.ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(290, now);
      osc.frequency.exponentialRampToValueAtTime(590, now + 0.08);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    },
    score() {
      const ac = this.ensure();
      if (!ac) return;
      const now = ac.currentTime;
      // Warm glassy major-fifth marimba chime
      [783.99, 1174.66].forEach((freq, idx) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        const t = now + idx * 0.068;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.15, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(t);
        osc.stop(t + 0.25);
      });
    },
    hit() {
      const ac = this.ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(155, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.16);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.19);
    },
    swoosh() {
      const ac = this.ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.09);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.11);
    }
  };

  function safeGet(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v !== null ? v : fallback;
    } catch {
      return fallback;
    }
  }
  function safeSet(key, val) {
    try {
      localStorage.setItem(key, String(val));
    } catch {}
  }

  // State
  let state = 'ready'; // 'ready' | 'playing' | 'paused' | 'dying' | 'gameover'
  let score = 0;
  let displayScore = 0;
  let bestScore = Number(safeGet(STORAGE_KEY_BEST, 0)) || 0;
  let isNewBest = false;

  const savedTheme = safeGet(STORAGE_KEY_THEME, 'day');
  let themeIndex = Math.max(0, THEME_ORDER.indexOf(savedTheme));
  let skinIndex = Number(safeGet(STORAGE_KEY_BIRD, 0)) % BIRD_SKINS.length;
  if (Number.isNaN(skinIndex) || skinIndex < 0) skinIndex = 0;

  let bird = {
    x: W * 0.28,
    y: PLAY_H * 0.44,
    vy: 0,
    rotation: 0,
    wingPhase: 0,
    flapBoost: 0
  };

  let trail = [];
  let pipes = [];
  let particles = [];
  let rings = [];
  let floatTexts = [];
  let spawnTimer = 0.6;
  let groundScroll = 0;
  let cloudScroll = 0;
  let mountainScroll = 0;
  let cityScroll = 0;
  let hillScroll = 0;
  let elapsed = 0;
  let flashAlpha = 0;
  let shakeTime = 0;
  let gameOverTime = 0;
  let cardProgress = 0;
  let scorePop = 0;

  // DOM HUD elements
  const hudBestVal = document.getElementById('hud-best-val');
  const btnBird = document.getElementById('btn-bird');
  const birdSwatch = document.getElementById('bird-swatch');
  const btnTheme = document.getElementById('btn-theme');
  const themeSvg = document.getElementById('theme-svg');
  const btnSound = document.getElementById('btn-sound');
  const soundSvg = document.getElementById('sound-svg');
  const btnPause = document.getElementById('btn-pause');
  const pauseSvg = document.getElementById('pause-svg');
  const metaThemeColor = document.getElementById('meta-theme-color');

  function getTheme() {
    return THEMES[THEME_ORDER[themeIndex]];
  }

  function updateHudIcons() {
    const themeKey = THEME_ORDER[themeIndex];
    const theme = getTheme();
    hudBestVal.textContent = String(bestScore);
    birdSwatch.style.background = BIRD_SKINS[skinIndex].swatch;
    if (metaThemeColor) metaThemeColor.setAttribute('content', theme.metaColor);

    if (themeKey === 'day') {
      themeSvg.innerHTML =
        '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>';
    } else if (themeKey === 'sunset') {
      themeSvg.innerHTML =
        '<path d="M12 10V2M4.93 10.93l1.41 1.41M2 18h2M20 18h2M19.07 10.93l-1.41 1.41M22 22H2M16 18a4 4 0 0 0-8 0"/>';
    } else {
      themeSvg.innerHTML = '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>';
    }

    if (audio.enabled) {
      soundSvg.innerHTML =
        '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>';
    } else {
      soundSvg.innerHTML =
        '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>';
    }
    btnSound.setAttribute('aria-pressed', String(audio.enabled));

    const canPause = state === 'playing' || state === 'paused';
    btnPause.disabled = !canPause;
    if (state === 'paused') {
      pauseSvg.innerHTML = '<polygon points="7 4 20 12 7 20 7 4"/>';
    } else {
      pauseSvg.innerHTML = '<rect x="6" y="4" width="4.5" height="16" rx="1.5"/><rect x="13.5" y="4" width="4.5" height="16" rx="1.5"/>';
    }
  }

  function resetToReady(playSwoosh = true) {
    state = 'ready';
    score = 0;
    displayScore = 0;
    isNewBest = false;
    pipes = [];
    particles = [];
    rings = [];
    floatTexts = [];
    trail = [];
    spawnTimer = 0.55;
    flashAlpha = 0;
    shakeTime = 0;
    cardProgress = 0;
    scorePop = 0;
    bird = {
      x: W * 0.28,
      y: PLAY_H * 0.44,
      vy: 0,
      rotation: 0,
      wingPhase: 0,
      flapBoost: 0
    };
    if (playSwoosh) audio.swoosh();
    updateHudIcons();
  }

  function spawnFlapParticles(x, y) {
    const skin = BIRD_SKINS[skinIndex];
    for (let i = 0; i < 6; i++) {
      particles.push({
        x: x - 12 + (Math.random() - 0.5) * 8,
        y: y + 4 + (Math.random() - 0.5) * 8,
        vx: -55 - Math.random() * 75,
        vy: 30 + (Math.random() - 0.5) * 65,
        size: 2.5 + Math.random() * 3.2,
        color: i % 2 === 0 ? skin.wing : '#FFFFFF',
        life: 0.34 + Math.random() * 0.18,
        maxLife: 0.52
      });
    }
    rings.push({ x: x - 6, y: y + 6, r: 6, maxR: 28, life: 0.28, maxLife: 0.28, color: 'rgba(255,255,255,0.45)' });
  }

  function spawnScoreBurst(x, y) {
    for (let i = 0; i < 14; i++) {
      const a = (Math.PI * 2 * i) / 14 + Math.random() * 0.25;
      const spd = 65 + Math.random() * 75;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 20,
        size: 2.8 + Math.random() * 2.5,
        color: i % 2 === 0 ? '#FEF08A' : '#FFFFFF',
        life: 0.45 + Math.random() * 0.2,
        maxLife: 0.65
      });
    }
    rings.push({ x, y, r: 8, maxR: 48, life: 0.38, maxLife: 0.38, color: 'rgba(254, 240, 138, 0.7)' });
  }

  function flap() {
    if (state === 'paused') {
      togglePause();
      return;
    }

    if (state === 'ready') {
      state = 'playing';
      updateHudIcons();
    }

    if (state === 'playing') {
      bird.vy = FLAP_VELOCITY;
      bird.rotation = -0.42;
      bird.flapBoost = 1;
      audio.flap();
      spawnFlapParticles(bird.x, bird.y);
    } else if (state === 'gameover') {
      if (elapsed - gameOverTime > 0.38) {
        resetToReady(true);
      }
    }
  }

  function togglePause() {
    if (state === 'playing') {
      state = 'paused';
      updateHudIcons();
    } else if (state === 'paused') {
      state = 'playing';
      lastFrame = performance.now();
      updateHudIcons();
    }
  }

  function toggleSound() {
    audio.enabled = !audio.enabled;
    updateHudIcons();
    if (audio.enabled) audio.swoosh();
  }

  function cycleTheme() {
    themeIndex = (themeIndex + 1) % THEME_ORDER.length;
    safeSet(STORAGE_KEY_THEME, THEME_ORDER[themeIndex]);
    updateHudIcons();
  }

  function cycleBirdSkin() {
    skinIndex = (skinIndex + 1) % BIRD_SKINS.length;
    safeSet(STORAGE_KEY_BIRD, skinIndex);
    updateHudIcons();
  }

  function triggerHit(hitGroundDirectly) {
    if (state !== 'playing') return;
    audio.hit();
    flashAlpha = 0.75;
    shakeTime = 0.24;

    const skin = BIRD_SKINS[skinIndex];
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 140;
      particles.push({
        x: bird.x,
        y: bird.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 40,
        size: 3 + Math.random() * 3.5,
        color: i % 2 === 0 ? skin.mid : skin.wing,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7
      });
    }

    if (score > bestScore) {
      bestScore = score;
      isNewBest = true;
      safeSet(STORAGE_KEY_BEST, bestScore);
    }

    if (hitGroundDirectly) {
      enterGameOver();
    } else {
      state = 'dying';
      bird.vy = -160;
      updateHudIcons();
    }
  }

  function enterGameOver() {
    state = 'gameover';
    gameOverTime = elapsed;
    displayScore = 0;
    cardProgress = 0;
    updateHudIcons();
  }

  function spawnPipe() {
    const minTop = 98;
    const maxTop = PLAY_H - PIPE_GAP - 98;
    const topH = Math.round(minTop + Math.random() * (maxTop - minTop));
    pipes.push({ x: W + 36, topH, scored: false });
  }

  function circleIntersectsRect(cx, cy, r, rx, ry, rw, rh) {
    const closestX = Math.max(rx, Math.min(cx, rx + rw));
    const closestY = Math.max(ry, Math.min(cy, ry + rh));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy < r * r;
  }

  function update(dt) {
    elapsed += dt;
    bird.x = W * 0.28;

    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dt * 3.0);
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
    if (scorePop > 0) scorePop = Math.max(0, scorePop - dt * 4.5);

    // Ambient floating motes
    MOTES.forEach((m) => {
      m.x -= m.speed * dt;
      if (m.x < -12) {
        m.x = W + 16;
        m.y = 80 + Math.random() * (PLAY_H - 140);
      }
    });

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 200 * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = rings.length - 1; i >= 0; i--) {
      const rg = rings[i];
      rg.life -= dt;
      rg.r = rg.maxR * (1 - rg.life / rg.maxLife);
      if (rg.life <= 0) rings.splice(i, 1);
    }

    for (let i = floatTexts.length - 1; i >= 0; i--) {
      const ft = floatTexts[i];
      ft.y -= 52 * dt;
      ft.life -= dt;
      if (ft.life <= 0) floatTexts.splice(i, 1);
    }

    if (state === 'paused') return;

    if (state === 'ready' || state === 'playing') {
      groundScroll = (groundScroll + PIPE_SPEED * dt) % 48;
      cloudScroll = (cloudScroll + PIPE_SPEED * 0.1 * dt) % 540;
      mountainScroll = (mountainScroll + PIPE_SPEED * 0.16 * dt) % 540;
      cityScroll = (cityScroll + PIPE_SPEED * 0.24 * dt) % SKYLINE_SPAN;
      hillScroll = (hillScroll + PIPE_SPEED * 0.42 * dt) % 540;
    }

    if (state === 'ready') {
      bird.y = PLAY_H * 0.44 + Math.sin(elapsed * 4.6) * 10;
      bird.rotation = Math.sin(elapsed * 4.6 - 0.5) * 0.08;
      bird.wingPhase += dt * 13;
      return;
    }

    if (state === 'playing') {
      bird.vy = Math.min(bird.vy + GRAVITY * dt, MAX_FALL_SPEED);
      bird.y += bird.vy * dt;

      if (bird.y < BIRD_RADIUS + 4) {
        bird.y = BIRD_RADIUS + 4;
        if (bird.vy < 0) bird.vy = 0;
      }

      if (bird.vy < 160) {
        bird.rotation = Math.max(-0.42, bird.rotation - 4.8 * dt);
      } else {
        const fallRatio = Math.min(1, (bird.vy - 160) / (MAX_FALL_SPEED - 160));
        const targetRot = -0.42 + fallRatio * (Math.PI / 2 + 0.42);
        bird.rotation += (targetRot - bird.rotation) * Math.min(1, dt * 11);
      }

      bird.flapBoost = Math.max(0, bird.flapBoost - dt * 3.5);
      bird.wingPhase += dt * (11 + bird.flapBoost * 18);

      // Update slipstream ribbon trail
      trail.push({ x: bird.x - 10, y: bird.y + 2 });
      for (let i = 0; i < trail.length; i++) {
        trail[i].x -= PIPE_SPEED * dt;
      }
      if (trail.length > 18) trail.shift();

      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnPipe();
        spawnTimer = PIPE_SPAWN_INTERVAL;
      }

      for (let i = pipes.length - 1; i >= 0; i--) {
        const pipe = pipes[i];
        pipe.x -= PIPE_SPEED * dt;

        if (!pipe.scored && pipe.x + PIPE_WIDTH / 2 < bird.x) {
          pipe.scored = true;
          score += 1;
          scorePop = 1;
          audio.score();
          spawnScoreBurst(bird.x + 10, bird.y - 12);
          floatTexts.push({ x: bird.x + 8, y: bird.y - 30, text: '+1', life: 0.72, maxLife: 0.72 });
        }

        const bottomY = pipe.topH + PIPE_GAP;
        const hitTop =
          circleIntersectsRect(bird.x, bird.y, BIRD_RADIUS, pipe.x, -400, PIPE_WIDTH, pipe.topH + 400) ||
          circleIntersectsRect(
            bird.x,
            bird.y,
            BIRD_RADIUS,
            pipe.x - PIPE_CAP_OVERHANG,
            pipe.topH - PIPE_CAP_HEIGHT,
            PIPE_WIDTH + PIPE_CAP_OVERHANG * 2,
            PIPE_CAP_HEIGHT
          );
        const hitBottom =
          circleIntersectsRect(bird.x, bird.y, BIRD_RADIUS, pipe.x, bottomY, PIPE_WIDTH, PLAY_H - bottomY) ||
          circleIntersectsRect(
            bird.x,
            bird.y,
            BIRD_RADIUS,
            pipe.x - PIPE_CAP_OVERHANG,
            bottomY,
            PIPE_WIDTH + PIPE_CAP_OVERHANG * 2,
            PIPE_CAP_HEIGHT
          );

        if (hitTop || hitBottom) {
          triggerHit(false);
          return;
        }

        if (pipe.x + PIPE_WIDTH + PIPE_CAP_OVERHANG < -20) {
          pipes.splice(i, 1);
        }
      }

      if (bird.y + BIRD_RADIUS >= PLAY_H) {
        bird.y = PLAY_H - BIRD_RADIUS;
        triggerHit(true);
      }
      return;
    }

    if (state === 'dying') {
      bird.vy = Math.min(bird.vy + GRAVITY * 1.15 * dt, MAX_FALL_SPEED * 1.15);
      bird.y += bird.vy * dt;
      bird.rotation = Math.min(Math.PI / 2, bird.rotation + 8 * dt);
      if (bird.y + BIRD_RADIUS >= PLAY_H) {
        bird.y = PLAY_H - BIRD_RADIUS;
        bird.rotation = Math.PI / 2;
        enterGameOver();
      }
      return;
    }

    if (state === 'gameover') {
      cardProgress = Math.min(1, cardProgress + dt * 3.2);
      if (displayScore < score) {
        const step = Math.max(1, Math.ceil((score * dt) / 0.42));
        displayScore = Math.min(score, displayScore + step);
      }
    }
  }

  // --- MODERN RENDERING ---

  function drawSky(theme) {
    const grad = ctx.createLinearGradient(0, 0, 0, PLAY_H);
    grad.addColorStop(0, theme.sky[0]);
    grad.addColorStop(0.42, theme.sky[1]);
    grad.addColorStop(0.78, theme.sky[2]);
    grad.addColorStop(1, theme.sky[3]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, PLAY_H);

    // Subtle night aurora wave
    if (theme.aurora) {
      ctx.save();
      const aGrad = ctx.createLinearGradient(0, 40, W, 240);
      aGrad.addColorStop(0, 'rgba(45, 212, 191, 0)');
      aGrad.addColorStop(0.5, 'rgba(45, 212, 191, 0.16)');
      aGrad.addColorStop(1, 'rgba(139, 92, 246, 0.14)');
      ctx.fillStyle = aGrad;
      ctx.beginPath();
      ctx.moveTo(0, 150);
      for (let x = 0; x <= W; x += 24) {
        const y = 135 + Math.sin(x * 0.014 + elapsed * 0.8) * 28 + Math.cos(x * 0.008 - elapsed * 0.4) * 16;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, 250);
      ctx.lineTo(0, 250);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    if (theme.stars) {
      STARS.forEach((s) => {
        const twinkle = 0.35 + 0.65 * Math.sin(elapsed * 2.2 + s.phase);
        ctx.fillStyle = `rgba(248, 250, 252, ${twinkle.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.rx * W, s.ry * PLAY_H, s.r, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Sun or Moon with atmospheric bloom halo
    const cx = W * theme.celestial.x;
    const cy = PLAY_H * theme.celestial.y;
    const r = theme.celestial.r;

    const halo = ctx.createRadialGradient(cx, cy, r * 0.3, cx, cy, r * 3.4);
    halo.addColorStop(0, theme.celestial.halo);
    halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 3.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = theme.celestial.core;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    if (theme.celestial.crescent) {
      ctx.fillStyle = theme.sky[0];
      ctx.beginPath();
      ctx.arc(cx + r * 0.36, cy - r * 0.2, r * 0.82, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawVolumetricClouds(theme) {
    const span = 540;
    const puffs = [
      { x: 40, y: 150, rx: 64, ry: 22 },
      { x: 185, y: 112, rx: 78, ry: 25 },
      { x: 350, y: 170, rx: 58, ry: 20 },
      { x: 470, y: 126, rx: 72, ry: 24 }
    ];

    for (let rep = -1; rep <= 1; rep++) {
      const ox = rep * span - cloudScroll;
      puffs.forEach((c) => {
        const x = ox + c.x;
        const grad = ctx.createLinearGradient(x, c.y - c.ry, x, c.y + c.ry);
        grad.addColorStop(0, theme.cloudTop);
        grad.addColorStop(1, theme.cloudBottom);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(x, c.y, c.rx, c.ry, 0, 0, Math.PI * 2);
        ctx.ellipse(x - c.rx * 0.42, c.y + 4, c.rx * 0.55, c.ry * 0.78, 0, 0, Math.PI * 2);
        ctx.ellipse(x + c.rx * 0.45, c.y + 5, c.rx * 0.5, c.ry * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }

  function drawMountains(theme) {
    const span = 540;
    const drawRidge = (color, baseOffset, peaks, scrollMult) => {
      const scroll = (mountainScroll * scrollMult) % span;
      ctx.fillStyle = color;
      for (let rep = -1; rep <= 1; rep++) {
        const ox = rep * span - scroll;
        ctx.beginPath();
        ctx.moveTo(ox, PLAY_H);
        peaks.forEach((p, i) => {
          const px = ox + p[0];
          const py = PLAY_H - baseOffset - p[1];
          if (i === 0) ctx.lineTo(px, py);
          else {
            const prev = peaks[i - 1];
            const mx = (ox + prev[0] + px) * 0.5;
            const my = (PLAY_H - baseOffset - prev[1] + py) * 0.5;
            ctx.quadraticCurveTo(ox + prev[0], PLAY_H - baseOffset - prev[1], mx, my);
          }
        });
        ctx.lineTo(ox + span, PLAY_H - baseOffset - peaks[0][1]);
        ctx.lineTo(ox + span, PLAY_H);
        ctx.closePath();
        ctx.fill();
      }
    };

    ctx.globalAlpha = 0.55;
    drawRidge(
      theme.mountainFar,
      78,
      [
        [0, 72],
        [90, 148],
        [195, 86],
        [305, 168],
        [420, 102],
        [540, 72]
      ],
      0.85
    );
    ctx.globalAlpha = 0.75;
    drawRidge(
      theme.mountainNear,
      54,
      [
        [0, 58],
        [115, 118],
        [235, 62],
        [365, 128],
        [465, 76],
        [540, 58]
      ],
      1.15
    );
    ctx.globalAlpha = 1;
  }

  function drawModernSkyline(theme) {
    for (let rep = 0; rep <= 1; rep++) {
      const ox = rep * SKYLINE_SPAN - cityScroll;
      SKYLINE.forEach((b, idx) => {
        const bx = ox + b.x;
        const by = PLAY_H - b.h;
        ctx.fillStyle = idx % 2 === 0 ? theme.cityFar : theme.cityNear;
        ctx.beginPath();
        ctx.roundRect(bx, by, b.w, b.h + 10, [6, 6, 0, 0]);
        ctx.fill();

        // Modern glass light strip along left edge
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.fillRect(bx + 2, by + 4, 4, b.h - 20);

        // Sleek horizontal window bands
        ctx.fillStyle = theme.cityWindow;
        for (let wy = by + 12; wy < PLAY_H - 42; wy += 13) {
          for (let wx = bx + 7; wx < bx + b.w - 9; wx += 9) {
            if ((wx + wy + idx * 3) % 4 !== 0) {
              ctx.fillRect(wx, wy, 5, 5);
            }
          }
        }
      });
    }

    // Soft misty horizon blend over city base
    const mist = ctx.createLinearGradient(0, PLAY_H - 72, 0, PLAY_H);
    mist.addColorStop(0, 'rgba(255,255,255,0)');
    mist.addColorStop(1, theme.stars ? 'rgba(15, 23, 42, 0.35)' : 'rgba(254, 243, 199, 0.25)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, PLAY_H - 72, W, 72);
  }

  function drawRollingHills(theme) {
    const span = 540;
    const drawWave = (color, amp, baseH, shift) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, PLAY_H);
      for (let x = 0; x <= W + 16; x += 16) {
        const t = ((x + hillScroll + shift) / span) * Math.PI * 2;
        const y = PLAY_H - baseH - Math.sin(t) * amp - Math.sin(t * 2.2) * (amp * 0.35);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, PLAY_H);
      ctx.closePath();
      ctx.fill();
    };
    drawWave(theme.hillBack, 14, 34, 0);
    drawWave(theme.hillFront, 10, 17, 160);
  }

  function drawMotes(theme) {
    MOTES.forEach((m) => {
      const y = m.y + Math.sin(elapsed * 2 + m.phase) * 10;
      const alpha = 0.35 + 0.5 * Math.sin(elapsed * 2.6 + m.phase);
      ctx.save();
      ctx.globalAlpha = Math.max(0.1, alpha);
      ctx.fillStyle = theme.moteColor;
      ctx.beginPath();
      ctx.arc(m.x, y, m.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawModernPipeRect(x, y, w, h, radius, theme, isCap) {
    if (h <= 0) return;

    ctx.save();
    if (theme.pipeGlow && isCap) {
      ctx.shadowColor = theme.pipeGlow;
      ctx.shadowBlur = 18;
    }

    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, theme.pipeStops[0]);
    grad.addColorStop(0.16, theme.pipeStops[1]);
    grad.addColorStop(0.32, theme.pipeStops[2]);
    grad.addColorStop(0.54, theme.pipeStops[3]);
    grad.addColorStop(0.84, theme.pipeStops[4]);
    grad.addColorStop(1, theme.pipeStops[5]);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
    ctx.restore();

    // Vertical glossy specular highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.roundRect(x + w * 0.2, y + 2, w * 0.1, Math.max(0, h - 4), 4);
    ctx.fill();

    // Subtle crisp edge rim
    ctx.strokeStyle = theme.pipeRim;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, radius);
    ctx.stroke();
  }

  function drawPipes(theme) {
    pipes.forEach((pipe) => {
      const capW = PIPE_WIDTH + PIPE_CAP_OVERHANG * 2;
      const capX = pipe.x - PIPE_CAP_OVERHANG;
      const bottomY = pipe.topH + PIPE_GAP;

      // Top shaft
      drawModernPipeRect(pipe.x, -12, PIPE_WIDTH, pipe.topH - PIPE_CAP_HEIGHT + 16, 0, theme, false);
      // Ambient shadow directly above top cap
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.fillRect(pipe.x, pipe.topH - PIPE_CAP_HEIGHT - 6, PIPE_WIDTH, 7);
      // Top cap
      drawModernPipeRect(capX, pipe.topH - PIPE_CAP_HEIGHT, capW, PIPE_CAP_HEIGHT, 9, theme, true);

      // Bottom shaft
      drawModernPipeRect(pipe.x, bottomY + PIPE_CAP_HEIGHT - 4, PIPE_WIDTH, PLAY_H - (bottomY + PIPE_CAP_HEIGHT) + 8, 0, theme, false);
      // Ambient shadow under bottom cap
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.fillRect(pipe.x, bottomY + PIPE_CAP_HEIGHT, PIPE_WIDTH, 9);
      // Bottom cap
      drawModernPipeRect(capX, bottomY, capW, PIPE_CAP_HEIGHT, 9, theme, true);
    });
  }

  function drawGround(theme) {
    // Rich manicured turf top
    const turfGrad = ctx.createLinearGradient(0, PLAY_H, 0, PLAY_H + 26);
    turfGrad.addColorStop(0, theme.grassTop);
    turfGrad.addColorStop(0.55, theme.grassMid);
    turfGrad.addColorStop(1, theme.grassDeep);
    ctx.fillStyle = turfGrad;
    ctx.fillRect(0, PLAY_H, W, 24);

    // Subtle specular top lip
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.fillRect(0, PLAY_H, W, 2.5);

    // Sleek angled parallax chevrons inside turf
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, PLAY_H + 2.5, W, 18);
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    for (let x = -48; x < W + 64; x += 24) {
      const sx = x - (groundScroll % 24);
      ctx.beginPath();
      ctx.moveTo(sx, PLAY_H + 2);
      ctx.lineTo(sx + 10, PLAY_H + 2);
      ctx.lineTo(sx, PLAY_H + 21);
      ctx.lineTo(sx - 10, PLAY_H + 21);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Smooth shaded plinth beneath turf
    const soilGrad = ctx.createLinearGradient(0, PLAY_H + 24, 0, H);
    soilGrad.addColorStop(0, theme.soilTop);
    soilGrad.addColorStop(1, theme.soilBottom);
    ctx.fillStyle = soilGrad;
    ctx.fillRect(0, PLAY_H + 24, W, GROUND_H - 24);

    // Soft cast shadow beneath grass overhang
    const lipShadow = ctx.createLinearGradient(0, PLAY_H + 24, 0, PLAY_H + 38);
    lipShadow.addColorStop(0, 'rgba(0, 0, 0, 0.22)');
    lipShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = lipShadow;
    ctx.fillRect(0, PLAY_H + 24, W, 14);

    // Subtle geometric ground texture pills
    ctx.fillStyle = theme.soilAccent;
    for (let x = -48; x < W + 64; x += 48) {
      const gx = x - groundScroll;
      ctx.beginPath();
      ctx.roundRect(gx + 8, PLAY_H + 44, 22, 6, 3);
      ctx.roundRect(gx + 26, PLAY_H + 68, 16, 5, 2.5);
      ctx.roundRect(gx + 12, PLAY_H + 92, 26, 6, 3);
      ctx.fill();
    }
  }

  function drawTrail() {
    if (trail.length < 2 || state !== 'playing') return;
    const skin = BIRD_SKINS[skinIndex];
    ctx.save();
    for (let i = 1; i < trail.length; i++) {
      const t = i / trail.length;
      ctx.strokeStyle = skin.trail;
      ctx.globalAlpha = t * 0.6;
      ctx.lineWidth = t * 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
      ctx.lineTo(trail[i].x, trail[i].y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBird() {
    const skin = BIRD_SKINS[skinIndex];
    ctx.save();
    ctx.translate(bird.x, bird.y);
    ctx.rotate(bird.rotation);

    // Soft ambient aura glow behind bird
    const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 32);
    aura.addColorStop(0, skin.glow);
    aura.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.fill();

    // Articulated tail feathers
    const tailWag = Math.sin(bird.wingPhase) * 0.14;
    ctx.save();
    ctx.translate(-16, 1);
    ctx.rotate(tailWag);
    ctx.fillStyle = skin.deep;
    ctx.beginPath();
    ctx.moveTo(2, -4);
    ctx.lineTo(-10, -8);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-11, 7);
    ctx.lineTo(2, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Cute modern head crest
    ctx.fillStyle = skin.mid;
    ctx.beginPath();
    ctx.moveTo(-4, -14);
    ctx.quadraticCurveTo(1, -22, 6, -15);
    ctx.quadraticCurveTo(10, -20, 12, -13);
    ctx.closePath();
    ctx.fill();

    // Main 3D radial-shaded body
    const bodyGrad = ctx.createRadialGradient(-5, -6, 3, 0, 2, 22);
    bodyGrad.addColorStop(0, skin.top);
    bodyGrad.addColorStop(0.55, skin.mid);
    bodyGrad.addColorStop(1, skin.deep);
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 19.5, 15.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft glossy top rim highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.beginPath();
    ctx.ellipse(-3, -7.5, 10.5, 4.2, -0.14, 0, Math.PI * 2);
    ctx.fill();

    // Warm rosy cheek blush
    ctx.fillStyle = 'rgba(244, 63, 94, 0.25)';
    ctx.beginPath();
    ctx.ellipse(7, 4.5, 4.5, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Expressive glossy eye
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(8.5, -4.5, 6.8, 7.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.18)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Pupil + dual catchlights
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(10.6, -4.5, 3.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(9.4, -6.1, 1.35, 0, Math.PI * 2);
    ctx.arc(12.0, -3.2, 0.65, 0, Math.PI * 2);
    ctx.fill();

    // Sleek sculpted two-tone beak
    const beakGrad = ctx.createLinearGradient(13, -3, 27, 6);
    beakGrad.addColorStop(0, '#FDBA74');
    beakGrad.addColorStop(0.5, '#F97316');
    beakGrad.addColorStop(1, '#EA580C');
    ctx.fillStyle = beakGrad;
    ctx.beginPath();
    ctx.moveTo(14, -2.5);
    ctx.quadraticCurveTo(25, -2.5, 27, 2);
    ctx.quadraticCurveTo(23, 5.2, 14, 4.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#C2410C';
    ctx.beginPath();
    ctx.moveTo(14, 3.8);
    ctx.quadraticCurveTo(22.5, 4.2, 23.5, 7);
    ctx.quadraticCurveTo(19, 9.2, 13.5, 7.6);
    ctx.closePath();
    ctx.fill();

    // Fluidly animated feathered wing
    const wingY = Math.sin(bird.wingPhase) * 5.2;
    const wingAngle = Math.sin(bird.wingPhase) * 0.42;
    ctx.save();
    ctx.translate(-5.5, 2 + wingY * 0.45);
    ctx.rotate(wingAngle);
    const wingGrad = ctx.createLinearGradient(0, -6, 0, 7);
    wingGrad.addColorStop(0, skin.wing);
    wingGrad.addColorStop(1, skin.wingEdge);
    ctx.fillStyle = wingGrad;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.16)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 6.2, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  function drawEffects() {
    rings.forEach((rg) => {
      const alpha = Math.max(0, rg.life / rg.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = 2.5 * alpha;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });

    particles.forEach((p) => {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + 0.5 * alpha), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    floatTexts.forEach((ft) => {
      const alpha = Math.max(0, ft.life / ft.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '800 20px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = '#FEF08A';
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    });
  }

  function drawLiveScore() {
    if (state !== 'playing' && state !== 'paused' && state !== 'dying') return;
    const scale = 1 + scorePop * 0.22;
    ctx.save();
    ctx.translate(W / 2, 128);
    ctx.scale(scale, scale);
    ctx.font = '800 62px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(15, 23, 42, 0.38)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(String(score), 0, 0);
    ctx.restore();
  }

  function drawReadyOverlay() {
    if (state !== 'ready') return;

    const bob = Math.sin(elapsed * 3.4) * 5;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Modern crisp title with soft drop glow
    ctx.shadowColor = 'rgba(15, 23, 42, 0.35)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 6;
    ctx.font = '900 44px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
    const titleGrad = ctx.createLinearGradient(0, 148 + bob, 0, 200 + bob);
    titleGrad.addColorStop(0, '#FFFFFF');
    titleGrad.addColorStop(1, '#FEF08A');
    ctx.fillStyle = titleGrad;
    ctx.fillText('FLAPPY BIRD', W / 2, 174 + bob);

    ctx.shadowBlur = 10;
    ctx.font = '600 15px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.fillText('Tap anywhere to take flight', W / 2, 214 + bob);
    ctx.restore();

    // Animated modern tap ripple indicator
    const cy = PLAY_H * 0.72;
    const pulse = (elapsed * 1.15) % 1;
    ctx.save();
    ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - pulse) * 0.65})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(W / 2, cy, 18 + pulse * 26, 0, Math.PI * 2);
    ctx.stroke();

    // Frosted glass CTA pill
    ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(W / 2 - 86, cy - 22, 172, 44, 22);
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 15px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('TAP TO FLY', W / 2, cy + 1);
    ctx.restore();
  }

  function drawPausedOverlay() {
    if (state !== 'paused') return;
    ctx.save();
    ctx.fillStyle = 'rgba(9, 13, 31, 0.5)';
    ctx.fillRect(0, 0, W, H);

    const cardW = Math.min(260, W - 48);
    const cardH = 128;
    const cx = (W - cardW) / 2;
    const cy = H * 0.42 - cardH / 2;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(cx, cy, cardW, cardH, 26);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 28px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('Paused', W / 2, cy + 48);

    ctx.font = '500 14px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.8)';
    ctx.fillText('Tap anywhere to resume', W / 2, cy + 84);
    ctx.restore();
  }

  function getMedal(pts) {
    if (pts >= 40) return { label: 'Platinum', stops: ['#F8FAFC', '#CBD5E1', '#64748B'], glow: 'rgba(226,232,240,0.55)' };
    if (pts >= 30) return { label: 'Gold', stops: ['#FEF9C3', '#FACC15', '#B45309'], glow: 'rgba(250,204,21,0.55)' };
    if (pts >= 20) return { label: 'Silver', stops: ['#F1F5F9', '#94A3B8', '#475569'], glow: 'rgba(148,163,184,0.45)' };
    if (pts >= 10) return { label: 'Bronze', stops: ['#FDE68A', '#D97706', '#78350F'], glow: 'rgba(217,119,6,0.45)' };
    return null;
  }

  function drawGameOverOverlay() {
    if (state !== 'gameover') return;
    const ease = 1 - Math.pow(1 - cardProgress, 3);
    const slideY = (1 - ease) * 54;

    ctx.save();
    ctx.fillStyle = `rgba(6, 9, 19, ${(0.48 * ease).toFixed(2)})`;
    ctx.fillRect(0, 0, W, H);
    ctx.translate(0, slideY);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = 16;
    ctx.font = '900 38px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('Game Over', W / 2, 196);
    ctx.shadowBlur = 0;

    // Modern iOS Frosted Glass Scoreboard Card
    const cardW = Math.min(324, W - 40);
    const cardH = 220;
    const cardX = (W - cardW) / 2;
    const cardY = 236;

    const cardGrad = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
    cardGrad.addColorStop(0, 'rgba(30, 41, 59, 0.86)');
    cardGrad.addColorStop(1, 'rgba(15, 23, 42, 0.92)');
    ctx.fillStyle = cardGrad;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 28);
    ctx.fill();
    ctx.stroke();

    // Subtle top glass sheen
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.beginPath();
    ctx.roundRect(cardX + 2, cardY + 2, cardW - 4, 72, [26, 26, 12, 12]);
    ctx.fill();

    // Medal Column (Left)
    const medalX = cardX + cardW * 0.28;
    const medalY = cardY + 106;
    ctx.font = '700 12px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.95)';
    ctx.fillText('MEDAL', medalX, cardY + 40);

    const medal = getMedal(score);
    if (medal) {
      ctx.save();
      ctx.shadowColor = medal.glow;
      ctx.shadowBlur = 22;
      const mGrad = ctx.createLinearGradient(medalX - 30, medalY - 30, medalX + 30, medalY + 30);
      mGrad.addColorStop(0, medal.stops[0]);
      mGrad.addColorStop(0.5, medal.stops[1]);
      mGrad.addColorStop(1, medal.stops[2]);
      ctx.fillStyle = mGrad;
      ctx.beginPath();
      ctx.arc(medalX, medalY, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(medalX, medalY, 27, 0, Math.PI * 2);
      ctx.stroke();

      ctx.font = '800 26px -apple-system, sans-serif';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('★', medalX, medalY + 1);

      ctx.font = '700 13px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
      ctx.fillStyle = '#E2E8F0';
      ctx.fillText(medal.label, medalX, cardY + 168);
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(medalX, medalY, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = '600 12px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
      ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
      ctx.fillText('Score 10+', medalX, medalY);
    }

    // Subtle vertical divider
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cardX + cardW * 0.54, cardY + 34);
    ctx.lineTo(cardX + cardW * 0.54, cardY + cardH - 34);
    ctx.stroke();

    // Score & Best Column (Right)
    const statX = cardX + cardW * 0.77;
    ctx.font = '700 12px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.95)';
    ctx.fillText('SCORE', statX, cardY + 40);

    ctx.font = '800 40px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(String(displayScore), statX, cardY + 80);

    ctx.font = '700 12px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.95)';
    ctx.fillText('BEST', statX, cardY + 130);

    ctx.font = '800 32px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
    ctx.fillStyle = '#FEF08A';
    ctx.fillText(String(bestScore), statX, cardY + 166);

    if (isNewBest) {
      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      ctx.roundRect(statX - 36, cardY + 186, 72, 20, 10);
      ctx.fill();
      ctx.font = '800 10px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('NEW BEST', statX, cardY + 196);
    }

    // Tactile iOS Pill Button ("Play Again")
    const btnW = Math.min(220, cardW);
    const btnH = 54;
    const btnX = (W - btnW) / 2;
    const btnY = cardY + cardH + 26;

    const btnGrad = ctx.createLinearGradient(btnX, btnY, btnX, btnY + btnH);
    btnGrad.addColorStop(0, '#34D399');
    btnGrad.addColorStop(1, '#059669');
    ctx.save();
    ctx.shadowColor = 'rgba(16, 185, 129, 0.45)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = btnGrad;
    ctx.beginPath();
    ctx.roundRect(btnX, btnY, btnW, btnH, 27);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(btnX + 0.75, btnY + 0.75, btnW - 1.5, btnH - 1.5, 26.25);
    ctx.stroke();

    ctx.font = '800 17px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('Play Again', W / 2, btnY + btnH / 2 + 1);

    ctx.restore();
  }

  function render() {
    const theme = getTheme();
    ctx.save();

    if (shakeTime > 0) {
      const mag = (shakeTime / 0.24) * 7;
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    drawSky(theme);
    drawVolumetricClouds(theme);
    drawMountains(theme);
    drawModernSkyline(theme);
    drawRollingHills(theme);
    drawMotes(theme);
    drawPipes(theme);
    drawGround(theme);
    drawTrail();
    drawEffects();
    drawBird();
    drawLiveScore();
    drawReadyOverlay();
    drawPausedOverlay();
    drawGameOverOverlay();

    if (flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha.toFixed(2)})`;
      ctx.fillRect(0, 0, W, H);
    }

    ctx.restore();
  }

  // Zero-latency iPhone touch & pointer input
  let lastTouchTs = 0;
  canvas.addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault();
      lastTouchTs = performance.now();
      flap();
    },
    { passive: false }
  );

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' || performance.now() - lastTouchTs < 350) return;
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    flap();
  });

  // Prevent iOS Safari pinch/double-tap zoom anywhere on stage
  document.addEventListener('gesturestart', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      flap();
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      if (state === 'playing' || state === 'paused') {
        e.preventDefault();
        togglePause();
      }
    } else if (e.code === 'KeyM') {
      e.preventDefault();
      toggleSound();
    } else if (e.code === 'Enter' && state === 'gameover') {
      e.preventDefault();
      flap();
    }
  });

  btnBird.addEventListener('click', (e) => {
    e.stopPropagation();
    cycleBirdSkin();
  });
  btnTheme.addEventListener('click', (e) => {
    e.stopPropagation();
    cycleTheme();
  });
  btnSound.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleSound();
  });
  btnPause.addEventListener('click', (e) => {
    e.stopPropagation();
    togglePause();
  });

  // Automatically pause when user switches iOS apps or locks phone
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state === 'playing') {
      togglePause();
    }
  });

  let lastFrame = performance.now();
  function loop(now) {
    const dt = Math.min((now - lastFrame) / 1000, 0.05);
    lastFrame = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  resetToReady(false);
  requestAnimationFrame(loop);
})();
