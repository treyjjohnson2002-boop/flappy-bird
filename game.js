(() => {
  'use strict';

  const canvas = document.getElementById('game-canvas');
  const stageEl = document.getElementById('device-stage');
  const ctx = canvas.getContext('2d');

  // Dynamic viewport dimensions so the game fills any iPhone screen edge-to-edge
  // while keeping physics normalized to a consistent vertical coordinate space (H = 780 logical units).
  const LOGICAL_H = 780;
  let W = 393;
  const H = LOGICAL_H;
  const GROUND_H = 126;
  const PLAY_H = H - GROUND_H;

  function resizeCanvas() {
    const rect = stageEl.getBoundingClientRect();
    const cssW = Math.max(1, rect.width);
    const cssH = Math.max(1, rect.height);
    const aspect = cssW / cssH;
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
  const PILLAR_TOP_Y = PLAY_H - 252;
  const NEST_PERCH_Y = PILLAR_TOP_Y - 28;

  const STORAGE_KEY_BEST = 'flappy_modern_best_v2';
  const STORAGE_KEY_THEME = 'flappy_modern_theme_v2';
  const STORAGE_KEY_COINS = 'flappy_modern_coins_v1';
  const STORAGE_KEY_UNLOCKED = 'flappy_modern_unlocked_v1';
  const STORAGE_KEY_SKIN_ID = 'flappy_modern_skin_id_v1';
  const STORAGE_KEY_ACHIEVEMENTS = 'flappy_modern_achievements_v1';
  const STORAGE_KEY_STATS = 'flappy_modern_stats_v1';
  const STORAGE_KEY_ACH_UNSEEN = 'flappy_modern_ach_unseen_v1';
  const STORAGE_KEY_UNLOCKED_THEMES = 'flappy_modern_unlocked_themes_v1';
  const STORAGE_KEY_UNLOCKED_TRAILS = 'flappy_modern_unlocked_trails_v1';
  const STORAGE_KEY_TRAIL_ID = 'flappy_modern_trail_id_v1';
  const STORAGE_KEY_UNLOCKED_COMPANIONS = 'flappy_modern_unlocked_companions_v1';
  const STORAGE_KEY_COMPANION_ID = 'flappy_modern_companion_id_v1';
  const STORAGE_KEY_MODE = 'flappy_modern_mode_v1';

  const {
    BIRD_SKINS,
    CLASSIC_THEMES,
    DARK_THEMES,
    THEME_ORDER,
    THEMES,
    TRAILS,
    COMPANIONS,
    GAME_MODES,
    ACHIEVEMENTS,
    SANCTUARY_ACHIEVEMENTS,
    SKIN_ACHIEVEMENTS,
    MASTERY_ACHIEVEMENTS,
    SKIN_BY_ID,
    TRAIL_BY_ID,
    COMPANION_BY_ID,
    MODE_BY_ID,
    ACH_BY_ID
  } = window.FLAPPY_CATALOG;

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

  // Modern warm Web Audio synthesizer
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
      [783.99, 1174.66].forEach((freq, idx) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        const t = now + idx * 0.068;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.14, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(t);
        osc.stop(t + 0.25);
      });
    },
    coin(isStar = false) {
      const ac = this.ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const freqs = isStar ? [1046.5, 1318.5, 1567.98, 2093.0] : [1318.51, 1760.0];
      freqs.forEach((freq, idx) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        const t = now + idx * 0.048;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.15, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(t);
        osc.stop(t + 0.2);
      });
    },
    unlock() {
      const ac = this.ensure();
      if (!ac) return;
      const now = ac.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        const t = now + idx * 0.065;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.16, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(t);
        osc.stop(t + 0.34);
      });
    },
    achievement() {
      const ac = this.ensure();
      if (!ac) return;
      const now = ac.currentTime;
      [587.33, 739.99, 880.0, 1174.66, 1479.98].forEach((freq, idx) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        const t = now + idx * 0.055;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.14, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(t);
        osc.stop(t + 0.38);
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

  function loadUnlockedSkins() {
    try {
      const raw = safeGet(STORAGE_KEY_UNLOCKED, '');
      const parsed = raw ? JSON.parse(raw) : [];
      const set = new Set(Array.isArray(parsed) ? parsed : []);
      set.add('solar');
      return set;
    } catch {
      return new Set(['solar']);
    }
  }

  function saveUnlockedSkins() {
    safeSet(STORAGE_KEY_UNLOCKED, JSON.stringify(Array.from(unlockedSkins)));
  }

  function loadUnlockedThemes() {
    const set = new Set(CLASSIC_THEMES);
    try {
      const raw = safeGet(STORAGE_KEY_UNLOCKED_THEMES, '');
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        parsed.forEach((id) => {
          if (THEMES[id]) set.add(id);
        });
      }
    } catch {}
    return set;
  }

  function saveUnlockedThemes() {
    safeSet(STORAGE_KEY_UNLOCKED_THEMES, JSON.stringify(Array.from(unlockedThemes)));
  }

  function loadUnlockedTrails() {
    const set = new Set(['skin_default']);
    try {
      const raw = safeGet(STORAGE_KEY_UNLOCKED_TRAILS, '');
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        parsed.forEach((id) => {
          if (TRAIL_BY_ID[id]) set.add(id);
        });
      }
    } catch {}
    return set;
  }

  function saveUnlockedTrails() {
    safeSet(STORAGE_KEY_UNLOCKED_TRAILS, JSON.stringify(Array.from(unlockedTrails)));
  }

  function loadUnlockedCompanions() {
    const set = new Set(['none']);
    try {
      const raw = safeGet(STORAGE_KEY_UNLOCKED_COMPANIONS, '');
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        parsed.forEach((id) => {
          if (COMPANION_BY_ID[id]) set.add(id);
        });
      }
    } catch {}
    return set;
  }

  function saveUnlockedCompanions() {
    safeSet(STORAGE_KEY_UNLOCKED_COMPANIONS, JSON.stringify(Array.from(unlockedCompanions)));
  }

  function loadUnlockedAchievements() {
    try {
      const raw = safeGet(STORAGE_KEY_ACHIEVEMENTS, '');
      const parsed = raw ? JSON.parse(raw) : [];
      const validIds = new Set(ACHIEVEMENTS.map((a) => a.id));
      return new Set((Array.isArray(parsed) ? parsed : []).filter((id) => validIds.has(id)));
    } catch {
      return new Set();
    }
  }

  function saveUnlockedAchievements() {
    safeSet(STORAGE_KEY_ACHIEVEMENTS, JSON.stringify(Array.from(unlockedAchievements)));
  }

  function loadStats() {
    const makeEmptyThemeBest = () => {
      const tb = {};
      THEME_ORDER.forEach((k) => {
        tb[k] = 0;
      });
      return tb;
    };
    const makeEmptyModeMap = () => {
      const mb = {};
      GAME_MODES.forEach((m) => {
        mb[m.id] = 0;
      });
      return mb;
    };
    const fallback = {
      totalPipes: 0,
      totalStarCoins: 0,
      bestRunCoins: 0,
      bestRunStarCoins: 0,
      flightsOver10: 0,
      totalCoinsEarned: 0,
      totalCoinsSpent: 0,
      bestCoinStreak: 0,
      bestCenterStreak: 0,
      totalCloseCalls: 0,
      themeBest: makeEmptyThemeBest(),
      modeBest: makeEmptyModeMap(),
      bestModeRunCoins: makeEmptyModeMap()
    };
    try {
      const raw = safeGet(STORAGE_KEY_STATS, '');
      if (!raw) return fallback;
      const p = JSON.parse(raw);
      const themeBest = makeEmptyThemeBest();
      if (p && p.themeBest && typeof p.themeBest === 'object') {
        THEME_ORDER.forEach((k) => {
          themeBest[k] = Math.max(0, Number(p.themeBest[k]) || 0);
        });
      }
      const modeBest = makeEmptyModeMap();
      if (p && p.modeBest && typeof p.modeBest === 'object') {
        GAME_MODES.forEach((m) => {
          modeBest[m.id] = Math.max(0, Number(p.modeBest[m.id]) || 0);
        });
      }
      const bestModeRunCoins = makeEmptyModeMap();
      if (p && p.bestModeRunCoins && typeof p.bestModeRunCoins === 'object') {
        GAME_MODES.forEach((m) => {
          bestModeRunCoins[m.id] = Math.max(0, Number(p.bestModeRunCoins[m.id]) || 0);
        });
      }
      return {
        totalPipes: Math.max(0, Number(p.totalPipes) || 0),
        totalStarCoins: Math.max(0, Number(p.totalStarCoins) || 0),
        bestRunCoins: Math.max(0, Number(p.bestRunCoins) || 0),
        bestRunStarCoins: Math.max(0, Number(p.bestRunStarCoins) || 0),
        flightsOver10: Math.max(0, Number(p.flightsOver10) || 0),
        totalCoinsEarned: Math.max(0, Number(p.totalCoinsEarned) || 0),
        totalCoinsSpent: Math.max(0, Number(p.totalCoinsSpent) || 0),
        bestCoinStreak: Math.max(0, Number(p.bestCoinStreak) || 0),
        bestCenterStreak: Math.max(0, Number(p.bestCenterStreak) || 0),
        totalCloseCalls: Math.max(0, Number(p.totalCloseCalls) || 0),
        themeBest,
        modeBest,
        bestModeRunCoins
      };
    } catch {
      return fallback;
    }
  }

  function saveStats() {
    safeSet(STORAGE_KEY_STATS, JSON.stringify(stats));
  }

  // Persistent progression state
  let bestScore = Number(safeGet(STORAGE_KEY_BEST, 0)) || 0;
  let totalCoins = Math.max(0, Number(safeGet(STORAGE_KEY_COINS, 0)) || 0);
  let unlockedSkins = loadUnlockedSkins();
  let unlockedThemes = loadUnlockedThemes();
  let unlockedTrails = loadUnlockedTrails();
  let unlockedCompanions = loadUnlockedCompanions();
  let unlockedAchievements = loadUnlockedAchievements();
  let stats = loadStats();
  let hasUnseenAchievements = safeGet(STORAGE_KEY_ACH_UNSEEN, '0') === '1';
  let unseenSanctuaryAch = hasUnseenAchievements;
  let unseenSkinAch = false;
  let unseenMasteryAch = false;

  // Ensure any already-earned achievements grant their matching skin, world, trail, or companion
  function syncAchievementUnlocks() {
    let addedSkin = false;
    let addedTheme = false;
    let addedTrail = false;
    let addedComp = false;
    ACHIEVEMENTS.forEach((ach) => {
      if (!unlockedAchievements.has(ach.id)) return;
      if (ach.unlocksSkin && SKIN_BY_ID[ach.unlocksSkin] && !unlockedSkins.has(ach.unlocksSkin)) {
        unlockedSkins.add(ach.unlocksSkin);
        addedSkin = true;
      }
      if (ach.unlocksTheme && THEMES[ach.unlocksTheme] && !unlockedThemes.has(ach.unlocksTheme)) {
        unlockedThemes.add(ach.unlocksTheme);
        addedTheme = true;
      }
      if (ach.unlocksTrail && TRAIL_BY_ID[ach.unlocksTrail] && !unlockedTrails.has(ach.unlocksTrail)) {
        unlockedTrails.add(ach.unlocksTrail);
        addedTrail = true;
      }
      if (ach.unlocksCompanion && COMPANION_BY_ID[ach.unlocksCompanion] && !unlockedCompanions.has(ach.unlocksCompanion)) {
        unlockedCompanions.add(ach.unlocksCompanion);
        addedComp = true;
      }
    });
    if (addedSkin) saveUnlockedSkins();
    if (addedTheme) saveUnlockedThemes();
    if (addedTrail) saveUnlockedTrails();
    if (addedComp) saveUnlockedCompanions();
    return addedSkin || addedTheme || addedTrail || addedComp;
  }
  syncAchievementUnlocks();

  const savedSkinId = safeGet(STORAGE_KEY_SKIN_ID, 'solar');
  let equippedSkinId = unlockedSkins.has(savedSkinId) && SKIN_BY_ID[savedSkinId] ? savedSkinId : 'solar';

  const savedTheme = safeGet(STORAGE_KEY_THEME, 'day');
  const validSavedTheme = unlockedThemes.has(savedTheme) && THEMES[savedTheme] ? savedTheme : 'day';
  let themeIndex = Math.max(0, THEME_ORDER.indexOf(validSavedTheme));

  const savedTrailId = safeGet(STORAGE_KEY_TRAIL_ID, 'skin_default');
  let equippedTrailId = unlockedTrails.has(savedTrailId) && TRAIL_BY_ID[savedTrailId] ? savedTrailId : 'skin_default';

  const savedCompanionId = safeGet(STORAGE_KEY_COMPANION_ID, 'none');
  let equippedCompanionId =
    unlockedCompanions.has(savedCompanionId) && COMPANION_BY_ID[savedCompanionId] ? savedCompanionId : 'none';

  const savedModeId = safeGet(STORAGE_KEY_MODE, 'classic');
  let activeModeId = MODE_BY_ID[savedModeId] ? savedModeId : 'classic';

  // Backfill baseline stats gracefully from any pre-existing saved records & purchases
  {
    let dirty = false;
    if (bestScore > 0) {
      if (stats.totalPipes < bestScore) {
        stats.totalPipes = bestScore;
        dirty = true;
      }
      if ((stats.modeBest.classic || 0) < bestScore) {
        stats.modeBest.classic = bestScore;
        dirty = true;
      }
      const activeThemeKey = THEME_ORDER[themeIndex];
      const hasAnyThemeBest = THEME_ORDER.some((k) => (stats.themeBest[k] || 0) > 0);
      if (!hasAnyThemeBest && (stats.themeBest[activeThemeKey] || 0) < bestScore) {
        stats.themeBest[activeThemeKey] = bestScore;
        dirty = true;
      }
      if (bestScore >= 10 && stats.flightsOver10 < 1) {
        stats.flightsOver10 = 1;
        dirty = true;
      }
    }
    const spentOnSkins = BIRD_SKINS.reduce(
      (sum, s) => sum + (!s.achievementId && unlockedSkins.has(s.id) ? s.price : 0),
      0
    );
    const spentOnThemes = THEME_ORDER.reduce(
      (sum, id) => sum + (!THEMES[id].achievementId && unlockedThemes.has(id) ? THEMES[id].price : 0),
      0
    );
    const spentOnTrails = TRAILS.reduce(
      (sum, t) => sum + (!t.achievementId && unlockedTrails.has(t.id) ? t.price : 0),
      0
    );
    const spentOnCompanions = COMPANIONS.reduce(
      (sum, c) => sum + (!c.achievementId && unlockedCompanions.has(c.id) ? c.price : 0),
      0
    );
    const minSpent = spentOnSkins + spentOnThemes + spentOnTrails + spentOnCompanions;
    if (stats.totalCoinsSpent < minSpent) {
      stats.totalCoinsSpent = minSpent;
      dirty = true;
    }
    const minLifetimeCoins = totalCoins + stats.totalCoinsSpent;
    if (stats.totalCoinsEarned < minLifetimeCoins) {
      stats.totalCoinsEarned = minLifetimeCoins;
      dirty = true;
    }
    if (dirty) saveStats();
  }

  function hasAchievement(id) {
    return unlockedAchievements.has(id);
  }

  function getSkin() {
    return SKIN_BY_ID[equippedSkinId] || BIRD_SKINS[0];
  }

  function getTheme() {
    return THEMES[THEME_ORDER[themeIndex]] || THEMES.day;
  }

  function getTrail() {
    return TRAIL_BY_ID[equippedTrailId] || TRAILS[0];
  }

  function getCompanion() {
    return COMPANION_BY_ID[equippedCompanionId] || COMPANIONS[0];
  }

  function getMode() {
    return MODE_BY_ID[activeModeId] || GAME_MODES[0];
  }

  function recordShopSpend(amount) {
    if (amount > 0) {
      stats.totalCoinsSpent += amount;
      saveStats();
    }
  }

  function setActiveMode(modeId) {
    if (state !== 'ready' && state !== 'gameover') return false;
    if (!MODE_BY_ID[modeId]) return false;
    const changed = activeModeId !== modeId;
    activeModeId = modeId;
    safeSet(STORAGE_KEY_MODE, activeModeId);
    if (state === 'gameover' || changed) {
      resetToReady(false);
    } else {
      updateHudIcons();
    }
    return true;
  }

  // Game runtime state
  let state = 'ready'; // 'ready' | 'playing' | 'paused' | 'dying' | 'gameover'
  let score = 0;
  let displayScore = 0;
  let runCoins = 0;
  let runStarCoins = 0;
  let runCoinStreak = 0;
  let runCenterStreak = 0;
  let runCountedFlight10 = false;
  let pipeCount = 0;
  let isNewBest = false;
  let shopOpen = false;
  let shopTab = 'skins'; // 'skins' | 'themes' | 'trails' | 'companions'
  let achOpen = false;
  let achTab = 'sanctuary'; // 'sanctuary' | 'skins' | 'mastery'
  let modeOpen = false;
  let highlightedAchId = null;
  let pausedByModal = false;
  let runUnlockedAchievements = [];

  let bird = { x: W * 0.28, y: NEST_PERCH_Y, vy: 0, rotation: 0, wingPhase: 0, flapBoost: 0 };
  let companionPos = { x: W * 0.28 + 26, y: NEST_PERCH_Y + 4, vy: 0, rot: 0 };
  let startPillar = { x: W * 0.28, active: true };
  let trail = [];
  let pipes = [];
  let coins = [];
  let particles = [];
  let rings = [];
  let floatTexts = [];
  let spawnTimer = 0.85;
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

  // Dynamic canvas button bounds (computed in logical coordinates)
  let goPlayBtn = { x: 0, y: 0, w: 0, h: 0 };
  let goShopBtn = { x: 0, y: 0, w: 0, h: 0 };
  let goModeBtn = { x: 0, y: 0, w: 0, h: 0 };

  // DOM HUD, Achievements, Modes & Shop references
  const hudBestPill = document.getElementById('hud-best-pill');
  const hudBestVal = document.getElementById('hud-best-val');
  const hudBestTrophy = document.getElementById('hud-best-trophy');
  const hudBestModeIcon = document.getElementById('hud-best-mode-icon');
  const hudCoinVal = document.getElementById('hud-coin-val');
  const hudCoinPill = document.getElementById('hud-coin-pill');
  const btnAchievements = document.getElementById('btn-achievements');
  const achBadge = document.getElementById('ach-badge');
  const btnShop = document.getElementById('btn-shop');
  const shopBadge = document.getElementById('shop-badge');
  const btnTheme = document.getElementById('btn-theme');
  const themeSvg = document.getElementById('theme-svg');
  const btnSound = document.getElementById('btn-sound');
  const soundSvg = document.getElementById('sound-svg');
  const btnPause = document.getElementById('btn-pause');
  const pauseSvg = document.getElementById('pause-svg');
  const metaThemeColor = document.getElementById('meta-theme-color');
  const btnModePill = document.getElementById('btn-mode-pill');

  const achToast = document.getElementById('ach-toast');
  const achToastIcon = document.getElementById('ach-toast-icon');
  const achToastKicker = document.getElementById('ach-toast-kicker');
  const achToastTitle = document.getElementById('ach-toast-title');
  const achToastSub = document.getElementById('ach-toast-sub');
  const achToastCoins = document.getElementById('ach-toast-coins');

  const achOverlay = document.getElementById('ach-overlay');
  const achBackdrop = document.getElementById('ach-backdrop');
  const btnAchClose = document.getElementById('btn-ach-close');
  const achList = document.getElementById('ach-list');
  const achProgress = document.getElementById('ach-progress');
  const achTierPill = document.getElementById('ach-tier-pill');
  const achOverviewFill = document.getElementById('ach-overview-fill');
  const achOverviewMeta = document.getElementById('ach-overview-meta');
  const tabAchSanctuary = document.getElementById('tab-ach-sanctuary');
  const tabAchSkins = document.getElementById('tab-ach-skins');
  const tabAchMastery = document.getElementById('tab-ach-mastery');
  const tabAchSanctuaryDot = document.getElementById('tab-ach-sanctuary-dot');
  const tabAchSkinsDot = document.getElementById('tab-ach-skins-dot');
  const tabAchMasteryDot = document.getElementById('tab-ach-mastery-dot');

  const shopOverlay = document.getElementById('shop-overlay');
  const shopBackdrop = document.getElementById('shop-backdrop');
  const btnShopClose = document.getElementById('btn-shop-close');
  const shopGrid = document.getElementById('shop-grid');
  const shopCoinVal = document.getElementById('shop-coin-val');
  const shopProgress = document.getElementById('shop-progress');
  const tabShopSkins = document.getElementById('tab-shop-skins');
  const tabShopThemes = document.getElementById('tab-shop-themes');
  const tabShopTrails = document.getElementById('tab-shop-trails');
  const tabShopCompanions = document.getElementById('tab-shop-companions');
  const tabSkinsDot = document.getElementById('tab-skins-dot');
  const tabThemesDot = document.getElementById('tab-themes-dot');
  const tabTrailsDot = document.getElementById('tab-trails-dot');
  const tabCompanionsDot = document.getElementById('tab-companions-dot');

  const modeOverlay = document.getElementById('mode-overlay');
  const modeBackdrop = document.getElementById('mode-backdrop');
  const btnModeClose = document.getElementById('btn-mode-close');
  const modeList = document.getElementById('mode-list');

  function isModalOpen() {
    return shopOpen || achOpen || modeOpen;
  }

  function hasAffordableSkin() {
    return BIRD_SKINS.some((s) => !s.achievementId && s.price > 0 && !unlockedSkins.has(s.id) && totalCoins >= s.price);
  }

  function hasAffordableTheme() {
    return THEME_ORDER.some(
      (id) => !THEMES[id].achievementId && THEMES[id].price > 0 && !unlockedThemes.has(id) && totalCoins >= THEMES[id].price
    );
  }

  function hasAffordableTrail() {
    return TRAILS.some((t) => !t.achievementId && t.price > 0 && !unlockedTrails.has(t.id) && totalCoins >= t.price);
  }

  function hasAffordableCompanion() {
    return COMPANIONS.some(
      (c) => !c.achievementId && c.price > 0 && !unlockedCompanions.has(c.id) && totalCoins >= c.price
    );
  }

  function hasAffordableShopItem() {
    return hasAffordableSkin() || hasAffordableTheme() || hasAffordableTrail() || hasAffordableCompanion();
  }

  let coinPopTimer = null;
  function pulseCoinHud() {
    hudCoinPill.classList.add('pop');
    if (coinPopTimer) clearTimeout(coinPopTimer);
    coinPopTimer = setTimeout(() => hudCoinPill.classList.remove('pop'), 160);
  }

  // Achievement Toast Queue (non-blocking during flight)
  const toastQueue = [];
  let toastActive = false;
  let toastHideTimer = null;
  let toastCleanupTimer = null;

  function showNextToast() {
    if (toastActive || toastQueue.length === 0) return;
    const ach = toastQueue.shift();
    toastActive = true;

    const isUnlockFeat = Boolean(
      ach.unlocksSkin || ach.unlocksTheme || ach.unlocksTrail || ach.unlocksCompanion || ach.prestigeBadge
    );
    achToastIcon.textContent = ach.icon;
    if (achToastKicker) {
      if (ach.unlocksSkin) achToastKicker.textContent = 'NEW BIRD SKIN UNLOCKED';
      else if (ach.unlocksTheme) achToastKicker.textContent = 'NEW WORLD UNLOCKED';
      else if (ach.unlocksTrail) achToastKicker.textContent = 'NEW FLIGHT TRAIL UNLOCKED';
      else if (ach.unlocksCompanion) achToastKicker.textContent = 'NEW COMPANION UNLOCKED';
      else if (ach.prestigeBadge) achToastKicker.textContent = 'MASTERY FEAT UNLOCKED';
      else achToastKicker.textContent = 'SANCTUARY UPGRADE UNLOCKED';
    }
    achToastTitle.textContent = ach.name;
    achToastSub.textContent = ach.toastVisual;
    achToastCoins.textContent = `+${ach.reward}`;
    achToast.classList.toggle('is-skin-toast', isUnlockFeat);
    achToast.classList.remove('is-leaving');
    achToast.hidden = false;

    if (toastHideTimer) clearTimeout(toastHideTimer);
    if (toastCleanupTimer) clearTimeout(toastCleanupTimer);

    toastHideTimer = setTimeout(() => {
      achToast.classList.add('is-leaving');
      toastCleanupTimer = setTimeout(() => {
        achToast.hidden = true;
        achToast.classList.remove('is-leaving');
        toastActive = false;
        showNextToast();
      }, 250);
    }, 3400);
  }

  function getAchievementContext() {
    // Classic single-run score feats strictly evaluate Classic Mode runs + Classic PB only
    const peakScore = Math.max(bestScore, activeModeId === 'classic' ? score : 0);
    const peakRunCoins = Math.max(stats.bestRunCoins, runCoins);
    const peakRunStarCoins = Math.max(stats.bestRunStarCoins, runStarCoins);
    const peakCoinStreak = Math.max(stats.bestCoinStreak, runCoinStreak);
    const peakCenterStreak = Math.max(stats.bestCenterStreak, runCenterStreak);
    const themesCleared = CLASSIC_THEMES.filter((k) => (stats.themeBest[k] || 0) >= 25).length;
    const worldsMastered = THEME_ORDER.filter((k) => (stats.themeBest[k] || 0) >= 100).length;
    const worlds150Cleared = THEME_ORDER.filter((k) => (stats.themeBest[k] || 0) >= 150).length;
    const worlds200Cleared = THEME_ORDER.filter((k) => (stats.themeBest[k] || 0) >= 200).length;
    const bestDarkScore = DARK_THEMES.reduce((best, k) => Math.max(best, stats.themeBest[k] || 0), 0);
    const modeBest = { ...stats.modeBest };
    modeBest.classic = Math.max(modeBest.classic || 0, bestScore);
    if (score > (modeBest[activeModeId] || 0)) {
      modeBest[activeModeId] = score;
    }
    const bestModeRunCoins = { ...stats.bestModeRunCoins };
    if (runCoins > (bestModeRunCoins[activeModeId] || 0)) {
      bestModeRunCoins[activeModeId] = runCoins;
    }
    const challengeIds = ['turbo', 'narrow', 'moving', 'coin_rush'];
    const challengeModes100 = challengeIds.filter((id) => (modeBest[id] || 0) >= 100).length;
    const challengeModes200 = challengeIds.filter((id) => (modeBest[id] || 0) >= 200).length;
    return {
      peakScore,
      peakRunCoins,
      peakRunStarCoins,
      peakCoinStreak,
      peakCenterStreak,
      themesCleared,
      worldsMastered,
      worlds150Cleared,
      worlds200Cleared,
      bestDarkScore,
      modeBest,
      bestModeRunCoins,
      challengeModes100,
      challengeModes200,
      totalCoinsSpent: stats.totalCoinsSpent,
      unlockedAchievementCount: unlockedAchievements.size,
      hasGrandCollector: unlockedAchievements.has('mastery_shop_tycoon'),
      skinsOwned: unlockedSkins.size,
      stats
    };
  }

  function evaluateAchievements(opts = {}) {
    const { silent = false } = opts;
    let unlockedAny = false;
    let unlockedSkinAny = false;
    let unlockedThemeAny = false;
    let unlockedTrailAny = false;
    let unlockedCompAny = false;

    // Run up to 3 passes so cascading feats (skin feats -> skins_15/30 -> mastery_trail_prism) resolve cleanly
    for (let pass = 0; pass < 3; pass++) {
      const ctxData = getAchievementContext();
      let unlockedThisPass = false;

      ACHIEVEMENTS.forEach((ach) => {
        if (unlockedAchievements.has(ach.id)) return;
        if (!ach.check(ctxData)) return;

        unlockedAchievements.add(ach.id);
        unlockedAny = true;
        unlockedThisPass = true;

        if (ach.unlocksSkin && !unlockedSkins.has(ach.unlocksSkin)) {
          unlockedSkins.add(ach.unlocksSkin);
          unlockedSkinAny = true;
        }
        if (ach.unlocksTheme && !unlockedThemes.has(ach.unlocksTheme)) {
          unlockedThemes.add(ach.unlocksTheme);
          unlockedThemeAny = true;
        }
        if (ach.unlocksTrail && !unlockedTrails.has(ach.unlocksTrail)) {
          unlockedTrails.add(ach.unlocksTrail);
          unlockedTrailAny = true;
        }
        if (ach.unlocksCompanion && !unlockedCompanions.has(ach.unlocksCompanion)) {
          unlockedCompanions.add(ach.unlocksCompanion);
          unlockedCompAny = true;
        }

        if (ach.reward > 0) {
          totalCoins += ach.reward;
          safeSet(STORAGE_KEY_COINS, totalCoins);
        }

        if (!silent) {
          hasUnseenAchievements = true;
          if (ach.category === 'skin') unseenSkinAch = true;
          else if (ach.category === 'mastery') unseenMasteryAch = true;
          else unseenSanctuaryAch = true;
          safeSet(STORAGE_KEY_ACH_UNSEEN, '1');
          runUnlockedAchievements.push(ach);
          toastQueue.push(ach);
          audio.achievement();
          pulseCoinHud();
        }
      });

      if (!unlockedThisPass) break;
    }

    if (unlockedSkinAny) saveUnlockedSkins();
    if (unlockedThemeAny) saveUnlockedThemes();
    if (unlockedTrailAny) saveUnlockedTrails();
    if (unlockedCompAny) saveUnlockedCompanions();
    if (unlockedAny) {
      saveUnlockedAchievements();
      updateHudIcons();
      if (achOpen) renderAchievementsList();
      if (shopOpen) renderShopGrid();
      if (!silent) showNextToast();
    }
  }

  function updateHudIcons() {
    const theme = getTheme();
    const mode = getMode();
    const canBuySkin = hasAffordableSkin();
    const canBuyTheme = hasAffordableTheme();
    const canBuyTrail = hasAffordableTrail();
    const canBuyComp = hasAffordableCompanion();

    const activeBest =
      activeModeId === 'classic' ? Math.max(bestScore, score) : Math.max(stats.modeBest[activeModeId] || 0, score);
    hudBestVal.textContent = String(activeBest);
    if (hudBestTrophy && hudBestModeIcon) {
      const isChallenge = activeModeId !== 'classic';
      hudBestTrophy.style.display = isChallenge ? 'none' : '';
      hudBestModeIcon.hidden = !isChallenge;
      if (isChallenge) hudBestModeIcon.textContent = mode.icon;
    }
    hudCoinVal.textContent = totalCoins.toLocaleString();
    shopCoinVal.textContent = totalCoins.toLocaleString();

    if (shopTab === 'themes') {
      shopProgress.textContent = `${unlockedThemes.size} / ${THEME_ORDER.length} Worlds Unlocked`;
    } else if (shopTab === 'trails') {
      shopProgress.textContent = `${unlockedTrails.size} / ${TRAILS.length} Trails Unlocked`;
    } else if (shopTab === 'companions') {
      shopProgress.textContent = `${unlockedCompanions.size} / ${COMPANIONS.length} Companions Unlocked`;
    } else {
      shopProgress.textContent = `${unlockedSkins.size} / ${BIRD_SKINS.length} Birds Unlocked`;
    }

    shopBadge.hidden = !(canBuySkin || canBuyTheme || canBuyTrail || canBuyComp);
    if (tabSkinsDot) tabSkinsDot.hidden = !canBuySkin;
    if (tabThemesDot) tabThemesDot.hidden = !canBuyTheme;
    if (tabTrailsDot) tabTrailsDot.hidden = !canBuyTrail;
    if (tabCompanionsDot) tabCompanionsDot.hidden = !canBuyComp;
    achBadge.hidden = !hasUnseenAchievements;
    if (tabAchSanctuaryDot) tabAchSanctuaryDot.hidden = !unseenSanctuaryAch;
    if (tabAchSkinsDot) tabAchSkinsDot.hidden = !unseenSkinAch;
    if (tabAchMasteryDot) tabAchMasteryDot.hidden = !unseenMasteryAch;

    if (btnModePill) {
      const showModePill = state === 'ready' && !isModalOpen();
      btnModePill.hidden = !showModePill;
      if (showModePill) {
        const mb = activeModeId === 'classic' ? bestScore : stats.modeBest[activeModeId] || 0;
        const bestChunk = activeModeId === 'classic' ? '' : ` • Best ${mb}`;
        btnModePill.textContent = `${mode.icon} ${mode.name}${bestChunk} ▾`;
        btnModePill.classList.toggle('is-challenge', activeModeId !== 'classic');
      }
    }

    if (metaThemeColor) metaThemeColor.setAttribute('content', theme.metaColor);

    themeSvg.innerHTML = theme.hudIcon;
    btnTheme.title = `World: ${theme.name} (tap to cycle unlocked worlds)`;

    soundSvg.innerHTML = audio.enabled
      ? '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>'
      : '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>';
    btnSound.setAttribute('aria-pressed', String(audio.enabled));

    const canPause = state === 'playing' || state === 'paused';
    btnPause.disabled = !canPause;
    pauseSvg.innerHTML =
      state === 'paused'
        ? '<polygon points="7 4 20 12 7 20 7 4"/>'
        : '<rect x="6" y="4" width="4.5" height="16" rx="1.5"/><rect x="13.5" y="4" width="4.5" height="16" rx="1.5"/>';
  }

  // Reusable bird sprite renderer (used both in-game AND inside Shop preview cards)
  function drawBirdSprite(targetCtx, skin, opts) {
    const { x, y, rotation = 0, wingPhase = 0.4, scale = 1, time = 0 } = opts;

    targetCtx.save();
    targetCtx.translate(x, y);
    targetCtx.rotate(rotation);
    targetCtx.scale(scale, scale);

    // Ambient aura glow
    const aura = targetCtx.createRadialGradient(0, 0, 4, 0, 0, 32);
    aura.addColorStop(0, skin.glow);
    aura.addColorStop(1, 'rgba(255, 255, 255, 0)');
    targetCtx.fillStyle = aura;
    targetCtx.beginPath();
    targetCtx.arc(0, 0, 32, 0, Math.PI * 2);
    targetCtx.fill();

    // Behind-body signature auras (Solar Eclipse corona & Prism Seraph energy wings)
    if (skin.accessory === 'eclipse') {
      targetCtx.save();
      const coronaR = 21.5 + Math.sin(time * 5) * 1.1;
      const corona = targetCtx.createRadialGradient(0, 0, 14, 0, 0, coronaR + 7);
      corona.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
      corona.addColorStop(0.42, 'rgba(249, 115, 22, 0.8)');
      corona.addColorStop(0.76, 'rgba(194, 65, 12, 0.32)');
      corona.addColorStop(1, 'rgba(249, 115, 22, 0)');
      targetCtx.fillStyle = corona;
      targetCtx.beginPath();
      targetCtx.arc(0, 0, coronaR + 7, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.restore();
    } else if (skin.accessory === 'seraph') {
      const fan = Math.sin(wingPhase) * 0.22;
      targetCtx.save();
      targetCtx.globalAlpha = 0.72;
      const sWingGrad = targetCtx.createLinearGradient(-28, -20, 4, 14);
      sWingGrad.addColorStop(0, '#67E8F9');
      sWingGrad.addColorStop(0.5, '#F5D0FE');
      sWingGrad.addColorStop(1, '#FEF08A');
      targetCtx.fillStyle = sWingGrad;
      // Upper luminous seraph plume
      targetCtx.save();
      targetCtx.translate(-6, -8);
      targetCtx.rotate(-0.55 + fan);
      targetCtx.beginPath();
      targetCtx.moveTo(0, 0);
      targetCtx.quadraticCurveTo(-15, -14, -24, -4);
      targetCtx.quadraticCurveTo(-12, 2, 0, 4);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.restore();
      // Lower luminous seraph plume
      targetCtx.save();
      targetCtx.translate(-8, 6);
      targetCtx.rotate(0.45 - fan);
      targetCtx.beginPath();
      targetCtx.moveTo(0, 0);
      targetCtx.quadraticCurveTo(-13, 12, -21, 5);
      targetCtx.quadraticCurveTo(-11, -1, 0, -3);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.restore();
      targetCtx.restore();
    }

    // Tail feathers (custom silhouettes per legendary/achievement bird)
    const tailWag = Math.sin(wingPhase) * 0.14;
    targetCtx.save();
    targetCtx.translate(-16, 1);
    targetCtx.rotate(tailWag);
    if (skin.accessory === 'flame') {
      const fGrad = targetCtx.createLinearGradient(-18, 0, 2, 0);
      fGrad.addColorStop(0, '#FEF08A');
      fGrad.addColorStop(0.5, '#F97316');
      fGrad.addColorStop(1, '#DC2626');
      targetCtx.fillStyle = fGrad;
      targetCtx.beginPath();
      targetCtx.moveTo(2, -5);
      targetCtx.quadraticCurveTo(-10, -11, -16 - Math.sin(time * 14) * 3, -4);
      targetCtx.lineTo(-10, 1);
      targetCtx.quadraticCurveTo(-15 - Math.cos(time * 12) * 3, 7, -12, 9);
      targetCtx.lineTo(2, 6);
      targetCtx.closePath();
      targetCtx.fill();
    } else if (skin.accessory === 'phantom') {
      const pGrad = targetCtx.createLinearGradient(-18, 0, 2, 0);
      pGrad.addColorStop(0, 'rgba(103, 232, 249, 0.15)');
      pGrad.addColorStop(0.55, 'rgba(56, 189, 248, 0.65)');
      pGrad.addColorStop(1, 'rgba(124, 58, 237, 0.85)');
      targetCtx.fillStyle = pGrad;
      const w1 = Math.sin(time * 9) * 2.5;
      const w2 = Math.cos(time * 8) * 2.5;
      targetCtx.beginPath();
      targetCtx.moveTo(2, -6);
      targetCtx.quadraticCurveTo(-9, -9 + w1, -17, -4 - w1);
      targetCtx.quadraticCurveTo(-11, 0, -15, 3 + w2);
      targetCtx.quadraticCurveTo(-10, 8 - w2, -13, 9);
      targetCtx.lineTo(2, 6);
      targetCtx.closePath();
      targetCtx.fill();
    } else if (skin.accessory === 'wyrm') {
      targetCtx.fillStyle = '#047857';
      targetCtx.beginPath();
      targetCtx.moveTo(2, -4);
      targetCtx.quadraticCurveTo(-7, -7, -15, -2);
      targetCtx.lineTo(-12, 1);
      targetCtx.lineTo(-17, 5);
      targetCtx.quadraticCurveTo(-8, 7, 2, 5);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.fillStyle = '#FACC15';
      targetCtx.beginPath();
      targetCtx.moveTo(-12, -2);
      targetCtx.lineTo(-17, -4);
      targetCtx.lineTo(-14, 1);
      targetCtx.closePath();
      targetCtx.fill();
    } else if (skin.accessory === 'valkyrie') {
      const boltGrad = targetCtx.createLinearGradient(-18, -6, 2, 6);
      boltGrad.addColorStop(0, '#FEF08A');
      boltGrad.addColorStop(0.55, '#38BDF8');
      boltGrad.addColorStop(1, '#1D4ED8');
      targetCtx.fillStyle = boltGrad;
      const flicker = Math.sin(time * 16) * 1.6;
      targetCtx.beginPath();
      targetCtx.moveTo(2, -5);
      targetCtx.lineTo(-9, -8);
      targetCtx.lineTo(-6, -2);
      targetCtx.lineTo(-16, -2 + flicker);
      targetCtx.lineTo(-8, 3);
      targetCtx.lineTo(-13, 8 - flicker);
      targetCtx.lineTo(2, 5);
      targetCtx.closePath();
      targetCtx.fill();
    } else if (skin.accessory === 'kitsune') {
      // Plush multi-tuft kitsune brush tail with crimson-pink tips
      [
        { ang: -0.35, len: 15, tip: '#F43F5E' },
        { ang: 0.05, len: 17, tip: '#FB7185' },
        { ang: 0.42, len: 14, tip: '#F43F5E' }
      ].forEach((tInfo) => {
        targetCtx.save();
        targetCtx.rotate(tInfo.ang);
        const kGrad = targetCtx.createLinearGradient(-tInfo.len, 0, 2, 0);
        kGrad.addColorStop(0, tInfo.tip);
        kGrad.addColorStop(0.45, '#FBCFE8');
        kGrad.addColorStop(1, '#FFFFFF');
        targetCtx.fillStyle = kGrad;
        targetCtx.beginPath();
        targetCtx.moveTo(2, -3);
        targetCtx.quadraticCurveTo(-tInfo.len * 0.55, -5.5, -tInfo.len, 0);
        targetCtx.quadraticCurveTo(-tInfo.len * 0.55, 5.5, 2, 3);
        targetCtx.closePath();
        targetCtx.fill();
        targetCtx.restore();
      });
    } else if (skin.accessory === 'magma') {
      const mGrad = targetCtx.createLinearGradient(-16, 0, 2, 0);
      mGrad.addColorStop(0, '#FEF08A');
      mGrad.addColorStop(0.45, '#F97316');
      mGrad.addColorStop(1, '#292524');
      targetCtx.fillStyle = mGrad;
      targetCtx.beginPath();
      targetCtx.moveTo(2, -5);
      targetCtx.lineTo(-13, -8 - Math.sin(time * 10) * 1.5);
      targetCtx.lineTo(-8, 0);
      targetCtx.lineTo(-15, 7 + Math.cos(time * 11) * 1.5);
      targetCtx.lineTo(2, 5);
      targetCtx.closePath();
      targetCtx.fill();
    } else if (skin.accessory === 'aviator') {
      // Standard tail plus fluttering crimson aviator scarf trailing behind
      targetCtx.fillStyle = skin.deep;
      targetCtx.beginPath();
      targetCtx.moveTo(2, -4);
      targetCtx.lineTo(-9, -7);
      targetCtx.lineTo(-6, 0);
      targetCtx.lineTo(-10, 6);
      targetCtx.lineTo(2, 4);
      targetCtx.closePath();
      targetCtx.fill();

      const wave = Math.sin(time * 11) * 3;
      targetCtx.fillStyle = '#DC2626';
      targetCtx.beginPath();
      targetCtx.moveTo(4, 4);
      targetCtx.quadraticCurveTo(-6, 7 + wave, -16, 5 - wave * 0.7);
      targetCtx.lineTo(-14, 10 - wave * 0.5);
      targetCtx.quadraticCurveTo(-5, 11 + wave * 0.8, 4, 8);
      targetCtx.closePath();
      targetCtx.fill();
    } else if (skin.accessory === 'samurai') {
      // Standard tail plus whipping crimson hachimaki headband ribbons
      targetCtx.fillStyle = skin.deep;
      targetCtx.beginPath();
      targetCtx.moveTo(2, -4);
      targetCtx.lineTo(-10, -7);
      targetCtx.lineTo(-6, 0);
      targetCtx.lineTo(-10, 7);
      targetCtx.lineTo(2, 5);
      targetCtx.closePath();
      targetCtx.fill();

      const rWave = Math.sin(time * 13) * 2.4;
      targetCtx.strokeStyle = '#EF4444';
      targetCtx.lineWidth = 2.4;
      targetCtx.lineCap = 'round';
      targetCtx.beginPath();
      targetCtx.moveTo(6, -11);
      targetCtx.quadraticCurveTo(-4, -14 + rWave, -15, -10 - rWave);
      targetCtx.moveTo(5, -9);
      targetCtx.quadraticCurveTo(-5, -9 - rWave, -13, -5 + rWave);
      targetCtx.stroke();
    } else {
      targetCtx.fillStyle = skin.deep;
      targetCtx.beginPath();
      targetCtx.moveTo(2, -4);
      targetCtx.lineTo(-10, -8);
      targetCtx.lineTo(-6, 0);
      targetCtx.lineTo(-11, 7);
      targetCtx.lineTo(2, 5);
      targetCtx.closePath();
      targetCtx.fill();
    }
    targetCtx.restore();

    // Head accessory / crest / horns / ears behind body
    if (skin.accessory === 'crest') {
      targetCtx.fillStyle = skin.mid;
      targetCtx.beginPath();
      targetCtx.moveTo(-4, -14);
      targetCtx.quadraticCurveTo(1, -22, 6, -15);
      targetCtx.quadraticCurveTo(10, -20, 12, -13);
      targetCtx.closePath();
      targetCtx.fill();
    } else if (skin.accessory === 'ice') {
      targetCtx.fillStyle = '#BAE6FD';
      targetCtx.beginPath();
      targetCtx.moveTo(-5, -13);
      targetCtx.lineTo(-1, -24);
      targetCtx.lineTo(4, -15);
      targetCtx.lineTo(9, -22);
      targetCtx.lineTo(11, -13);
      targetCtx.closePath();
      targetCtx.fill();
    } else if (skin.accessory === 'leaf') {
      targetCtx.fillStyle = '#22C55E';
      targetCtx.beginPath();
      targetCtx.ellipse(2, -18, 7.5, 3.8, -0.45, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.fillStyle = '#86EFAC';
      targetCtx.beginPath();
      targetCtx.ellipse(7, -17, 5.5, 2.8, 0.35, 0, Math.PI * 2);
      targetCtx.fill();
    } else if (skin.accessory === 'flame') {
      targetCtx.fillStyle = '#FACC15';
      targetCtx.beginPath();
      targetCtx.moveTo(-6, -13);
      targetCtx.quadraticCurveTo(-2, -26 - Math.sin(time * 15) * 2, 4, -15);
      targetCtx.quadraticCurveTo(9, -24 - Math.cos(time * 13) * 2, 13, -12);
      targetCtx.closePath();
      targetCtx.fill();
    } else if (skin.accessory === 'midas') {
      // Royal gold triple-feather plume crest
      targetCtx.fillStyle = '#FEF08A';
      targetCtx.strokeStyle = '#B45309';
      targetCtx.lineWidth = 1;
      targetCtx.beginPath();
      targetCtx.moveTo(-5, -13);
      targetCtx.quadraticCurveTo(-4, -23, 1, -16);
      targetCtx.quadraticCurveTo(4, -25, 8, -16);
      targetCtx.quadraticCurveTo(12, -21, 12, -13);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.stroke();
    } else if (skin.accessory === 'wyrm') {
      // Swept-back golden dragon horns
      targetCtx.strokeStyle = '#FACC15';
      targetCtx.lineWidth = 3;
      targetCtx.lineCap = 'round';
      targetCtx.beginPath();
      targetCtx.moveTo(-2, -13);
      targetCtx.quadraticCurveTo(-9, -22, -15, -20);
      targetCtx.moveTo(4, -13);
      targetCtx.quadraticCurveTo(-2, -23, -8, -22);
      targetCtx.stroke();
    } else if (skin.accessory === 'kitsune') {
      // Pointed mystic kitsune fox ears
      [
        { bx: -7, tx: -11, ty: -25, ex: 1 },
        { bx: 2, tx: 6, ty: -24, ex: 11 }
      ].forEach((ear) => {
        targetCtx.fillStyle = '#FFFFFF';
        targetCtx.strokeStyle = '#F472B6';
        targetCtx.lineWidth = 1.1;
        targetCtx.beginPath();
        targetCtx.moveTo(ear.bx, -12);
        targetCtx.lineTo(ear.tx, ear.ty);
        targetCtx.lineTo(ear.ex, -13);
        targetCtx.closePath();
        targetCtx.fill();
        targetCtx.stroke();
        targetCtx.fillStyle = '#FB7185';
        targetCtx.beginPath();
        targetCtx.moveTo(ear.bx + 2, -13);
        targetCtx.lineTo(ear.tx + (ear.tx < 0 ? 1.5 : -1), ear.ty + 4.5);
        targetCtx.lineTo(ear.ex - 2, -13.5);
        targetCtx.closePath();
        targetCtx.fill();
      });
    } else if (skin.accessory === 'magma') {
      // Curved volcanic obsidian horns with glowing ember bases
      targetCtx.fillStyle = '#1C1917';
      targetCtx.strokeStyle = '#FB923C';
      targetCtx.lineWidth = 1.1;
      targetCtx.beginPath();
      targetCtx.moveTo(-6, -12);
      targetCtx.quadraticCurveTo(-12, -22, -5, -24);
      targetCtx.quadraticCurveTo(-5, -18, 0, -14);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.stroke();
      targetCtx.beginPath();
      targetCtx.moveTo(3, -13);
      targetCtx.quadraticCurveTo(0, -23, 8, -23);
      targetCtx.quadraticCurveTo(6, -17, 10, -13);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.stroke();
    }

    // Main 3D radial-shaded body
    targetCtx.save();
    if (skin.accessory === 'phantom') {
      targetCtx.globalAlpha = 0.88;
    }
    const bodyGrad = targetCtx.createRadialGradient(-5, -6, 3, 0, 2, 22);
    bodyGrad.addColorStop(0, skin.top);
    bodyGrad.addColorStop(0.55, skin.mid);
    bodyGrad.addColorStop(1, skin.deep);
    targetCtx.fillStyle = bodyGrad;
    targetCtx.beginPath();
    targetCtx.ellipse(0, 0, 19.5, 15.5, 0, 0, Math.PI * 2);
    targetCtx.fill();

    // Signature body outlines & surface details
    if (skin.accessory === 'neon') {
      targetCtx.strokeStyle = '#22D3EE';
      targetCtx.lineWidth = 2;
      targetCtx.stroke();
    } else if (skin.accessory === 'phantom') {
      targetCtx.strokeStyle = 'rgba(165, 243, 252, 0.85)';
      targetCtx.lineWidth = 1.6;
      targetCtx.stroke();
    } else if (skin.accessory === 'eclipse') {
      targetCtx.strokeStyle = '#FB923C';
      targetCtx.shadowColor = '#F97316';
      targetCtx.shadowBlur = 8;
      targetCtx.lineWidth = 2.1;
      targetCtx.stroke();
      targetCtx.shadowBlur = 0;
    } else if (skin.accessory === 'seraph') {
      targetCtx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
      targetCtx.lineWidth = 1.4;
      targetCtx.stroke();
      // Subtle iridescent crystal facets
      targetCtx.fillStyle = 'rgba(103, 232, 249, 0.28)';
      targetCtx.beginPath();
      targetCtx.moveTo(-9, -6);
      targetCtx.lineTo(-1, -11);
      targetCtx.lineTo(3, -1);
      targetCtx.lineTo(-7, 4);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.fillStyle = 'rgba(244, 114, 182, 0.24)';
      targetCtx.beginPath();
      targetCtx.moveTo(-7, 4);
      targetCtx.lineTo(3, -1);
      targetCtx.lineTo(7, 9);
      targetCtx.lineTo(-4, 12);
      targetCtx.closePath();
      targetCtx.fill();
    } else if (skin.accessory === 'magma') {
      // Glowing incandescent lava fissure cracks across basalt body
      targetCtx.strokeStyle = '#FB923C';
      targetCtx.shadowColor = '#F97316';
      targetCtx.shadowBlur = 6;
      targetCtx.lineWidth = 1.6;
      targetCtx.lineCap = 'round';
      targetCtx.beginPath();
      targetCtx.moveTo(-14, -4);
      targetCtx.lineTo(-7, -1);
      targetCtx.lineTo(-2, 5);
      targetCtx.lineTo(5, 8);
      targetCtx.moveTo(-7, -1);
      targetCtx.lineTo(-4, -9);
      targetCtx.moveTo(-2, 5);
      targetCtx.lineTo(-9, 10);
      targetCtx.stroke();
      targetCtx.strokeStyle = '#FEF08A';
      targetCtx.lineWidth = 0.7;
      targetCtx.stroke();
      targetCtx.shadowBlur = 0;
    } else if (skin.accessory === 'wyrm') {
      // Subtle golden dragon-scale arcs on lower flank
      targetCtx.strokeStyle = 'rgba(254, 240, 138, 0.48)';
      targetCtx.lineWidth = 1.1;
      [
        [-8, 6],
        [-2, 8],
        [4, 7]
      ].forEach(([sx, sy]) => {
        targetCtx.beginPath();
        targetCtx.arc(sx, sy, 3.2, 0.2, Math.PI - 0.2);
        targetCtx.stroke();
      });
    } else if (skin.accessory === 'midas') {
      // Twinkling 24K gold glints
      const glint = 0.55 + 0.45 * Math.sin(time * 6);
      targetCtx.fillStyle = `rgba(255, 255, 255, ${glint.toFixed(2)})`;
      [
        [-9, -5, 2.8],
        [-1, 8, 2.2]
      ].forEach(([gx, gy, gr]) => {
        targetCtx.beginPath();
        targetCtx.moveTo(gx, gy - gr);
        targetCtx.lineTo(gx + gr * 0.35, gy - gr * 0.35);
        targetCtx.lineTo(gx + gr, gy);
        targetCtx.lineTo(gx + gr * 0.35, gy + gr * 0.35);
        targetCtx.lineTo(gx, gy + gr);
        targetCtx.lineTo(gx - gr * 0.35, gy + gr * 0.35);
        targetCtx.lineTo(gx - gr, gy);
        targetCtx.lineTo(gx - gr * 0.35, gy - gr * 0.35);
        targetCtx.closePath();
        targetCtx.fill();
      });
    } else if (skin.accessory === 'aviator') {
      // Vintage dark leather flight cap over upper crown
      targetCtx.save();
      targetCtx.beginPath();
      targetCtx.ellipse(0, 0, 19.5, 15.5, 0, 0, Math.PI * 2);
      targetCtx.clip();
      targetCtx.fillStyle = '#451A03';
      targetCtx.beginPath();
      targetCtx.ellipse(-4, -10, 17, 9, -0.15, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.strokeStyle = '#92400E';
      targetCtx.lineWidth = 1.2;
      targetCtx.stroke();
      targetCtx.restore();
    }

    // Cosmic twinkling starlight inside body
    if (skin.accessory === 'halo') {
      targetCtx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      [
        [-8, -4, 1.3],
        [-2, 6, 1.1],
        [-11, 4, 0.9],
        [1, -7, 1.0],
        [4, 7, 1.2]
      ].forEach(([sx, sy, sr]) => {
        targetCtx.beginPath();
        targetCtx.arc(sx, sy, sr, 0, Math.PI * 2);
        targetCtx.fill();
      });
    }

    // Glossy top rim highlight (softened on dark matte skins)
    if (skin.accessory !== 'eclipse' && skin.accessory !== 'magma') {
      targetCtx.fillStyle = 'rgba(255, 255, 255, 0.32)';
      targetCtx.beginPath();
      targetCtx.ellipse(-3, -7.5, 10.5, 4.2, -0.14, 0, Math.PI * 2);
      targetCtx.fill();
    }
    targetCtx.restore();

    // Cheek blush (skipped on mechanical, spectral, volcanic, or eclipse skins)
    if (
      skin.accessory !== 'visor' &&
      skin.accessory !== 'phantom' &&
      skin.accessory !== 'eclipse' &&
      skin.accessory !== 'magma'
    ) {
      targetCtx.fillStyle = skin.accessory === 'kitsune' ? 'rgba(244, 63, 94, 0.45)' : 'rgba(244, 63, 94, 0.25)';
      targetCtx.beginPath();
      targetCtx.ellipse(7, 4.5, 4.5, 2.8, 0, 0, Math.PI * 2);
      targetCtx.fill();
    }

    // Eye OR Cyber Mecha visor OR Spectral/Eclipse/Magma glowing eyes
    if (skin.accessory === 'visor') {
      targetCtx.fillStyle = '#0F172A';
      targetCtx.beginPath();
      targetCtx.roundRect(1, -10.5, 17, 11, 5.5);
      targetCtx.fill();
      const vGrad = targetCtx.createLinearGradient(3, -9, 17, -1);
      vGrad.addColorStop(0, '#67E8F9');
      vGrad.addColorStop(0.6, '#0EA5E9');
      vGrad.addColorStop(1, '#38BDF8');
      targetCtx.fillStyle = vGrad;
      targetCtx.beginPath();
      targetCtx.roundRect(3, -8.8, 13.5, 7.4, 3.7);
      targetCtx.fill();
      targetCtx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      targetCtx.beginPath();
      targetCtx.roundRect(5, -7.4, 5.5, 2.2, 1.1);
      targetCtx.fill();
    } else if (skin.accessory === 'phantom') {
      targetCtx.save();
      targetCtx.shadowColor = '#67E8F9';
      targetCtx.shadowBlur = 10;
      targetCtx.fillStyle = '#ECFEFF';
      targetCtx.beginPath();
      targetCtx.ellipse(9, -4.2, 5.4, 6.2, -0.08, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.fillStyle = '#06B6D4';
      targetCtx.beginPath();
      targetCtx.arc(10.5, -4.2, 2.2, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.restore();
    } else if (skin.accessory === 'eclipse') {
      // Glowing solar-gold crescent eye
      targetCtx.save();
      targetCtx.shadowColor = '#FACC15';
      targetCtx.shadowBlur = 10;
      targetCtx.fillStyle = '#FEF08A';
      targetCtx.beginPath();
      targetCtx.arc(9.2, -4.5, 5.6, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.shadowBlur = 0;
      targetCtx.fillStyle = '#0F172A';
      targetCtx.beginPath();
      targetCtx.arc(11.3, -5.2, 4.1, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.restore();
    } else if (skin.accessory === 'magma') {
      // Incandescent molten eye
      targetCtx.save();
      targetCtx.shadowColor = '#F97316';
      targetCtx.shadowBlur = 9;
      targetCtx.fillStyle = '#FEF08A';
      targetCtx.beginPath();
      targetCtx.ellipse(9, -4.2, 5.8, 5.4, -0.15, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.fillStyle = '#DC2626';
      targetCtx.beginPath();
      targetCtx.arc(10.6, -4.2, 2.4, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.restore();
    } else {
      targetCtx.fillStyle = '#FFFFFF';
      targetCtx.beginPath();
      targetCtx.ellipse(8.5, -4.5, 6.8, 7.2, 0, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.strokeStyle = 'rgba(15, 23, 42, 0.18)';
      targetCtx.lineWidth = 1.2;
      targetCtx.stroke();

      targetCtx.fillStyle = '#0F172A';
      targetCtx.beginPath();
      targetCtx.arc(10.6, -4.5, 3.1, 0, Math.PI * 2);
      targetCtx.fill();

      targetCtx.fillStyle = '#FFFFFF';
      targetCtx.beginPath();
      targetCtx.arc(9.4, -6.1, 1.35, 0, Math.PI * 2);
      targetCtx.arc(12.0, -3.2, 0.65, 0, Math.PI * 2);
      targetCtx.fill();
    }

    // Sculpted two-tone beak
    const beakGrad = targetCtx.createLinearGradient(13, -3, 27, 6);
    beakGrad.addColorStop(0, skin.beakTop);
    beakGrad.addColorStop(0.5, skin.beakMid);
    beakGrad.addColorStop(1, skin.beakDeep);
    targetCtx.fillStyle = beakGrad;
    targetCtx.beginPath();
    targetCtx.moveTo(14, -2.5);
    targetCtx.quadraticCurveTo(25, -2.5, 27, 2);
    targetCtx.quadraticCurveTo(23, 5.2, 14, 4.5);
    targetCtx.closePath();
    targetCtx.fill();

    targetCtx.fillStyle = skin.beakDeep;
    targetCtx.beginPath();
    targetCtx.moveTo(14, 3.8);
    targetCtx.quadraticCurveTo(22.5, 4.2, 23.5, 7);
    targetCtx.quadraticCurveTo(19, 9.2, 13.5, 7.6);
    targetCtx.closePath();
    targetCtx.fill();

    // Foreground accessories (crowns, goggles, helmets, monocles, whiskers, halos, prism tiara)
    if (skin.accessory === 'crown') {
      targetCtx.save();
      targetCtx.translate(-1, -15);
      targetCtx.rotate(-0.08);
      const cGrad = targetCtx.createLinearGradient(0, -10, 0, 2);
      cGrad.addColorStop(0, '#FEF08A');
      cGrad.addColorStop(1, '#EAB308');
      targetCtx.fillStyle = cGrad;
      targetCtx.strokeStyle = '#A16207';
      targetCtx.lineWidth = 1.2;
      targetCtx.beginPath();
      targetCtx.moveTo(-8, 2);
      targetCtx.lineTo(-9, -8);
      targetCtx.lineTo(-3, -3);
      targetCtx.lineTo(0, -10);
      targetCtx.lineTo(3, -3);
      targetCtx.lineTo(9, -8);
      targetCtx.lineTo(8, 2);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.stroke();
      // Ruby gem
      targetCtx.fillStyle = '#F43F5E';
      targetCtx.beginPath();
      targetCtx.arc(0, -2, 2, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.restore();
    } else if (skin.accessory === 'bow') {
      targetCtx.save();
      targetCtx.translate(-2, -14);
      targetCtx.rotate(-0.2);
      targetCtx.fillStyle = '#FDF4FF';
      targetCtx.strokeStyle = '#DB2777';
      targetCtx.lineWidth = 1.2;
      targetCtx.beginPath();
      targetCtx.ellipse(-5, 0, 5.5, 3.6, -0.25, 0, Math.PI * 2);
      targetCtx.ellipse(5, 0, 5.5, 3.6, 0.25, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.stroke();
      targetCtx.fillStyle = '#F472B6';
      targetCtx.beginPath();
      targetCtx.arc(0, 0, 2.6, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.restore();
    } else if (skin.accessory === 'halo') {
      targetCtx.save();
      targetCtx.translate(0, -22 + Math.sin(time * 4) * 1.4);
      targetCtx.strokeStyle = '#FEF08A';
      targetCtx.shadowColor = '#FACC15';
      targetCtx.shadowBlur = 10;
      targetCtx.lineWidth = 2.6;
      targetCtx.beginPath();
      targetCtx.ellipse(0, 0, 12.5, 3.8, 0, 0, Math.PI * 2);
      targetCtx.stroke();
      targetCtx.restore();
    } else if (skin.accessory === 'aviator') {
      // Brass aviator goggles resting on forehead & leather strap
      targetCtx.save();
      targetCtx.strokeStyle = '#451A03';
      targetCtx.lineWidth = 2.2;
      targetCtx.beginPath();
      targetCtx.moveTo(-16, -6);
      targetCtx.quadraticCurveTo(-5, -13, 10, -11);
      targetCtx.stroke();
      targetCtx.translate(5, -12.5);
      targetCtx.rotate(0.14);
      targetCtx.fillStyle = '#7DD3FC';
      targetCtx.strokeStyle = '#FBBF24';
      targetCtx.lineWidth = 2.1;
      targetCtx.beginPath();
      targetCtx.ellipse(-4.5, 0, 4.4, 3.4, 0, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.stroke();
      targetCtx.beginPath();
      targetCtx.ellipse(4.5, 0.2, 4.4, 3.4, 0, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.stroke();
      targetCtx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      targetCtx.beginPath();
      targetCtx.arc(-5.6, -1, 1.2, 0, Math.PI * 2);
      targetCtx.arc(3.4, -0.8, 1.2, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.restore();
    } else if (skin.accessory === 'midas') {
      // Sparkling diamond-rimmed monocle with delicate gold chain
      targetCtx.save();
      targetCtx.strokeStyle = '#FEF08A';
      targetCtx.lineWidth = 1.8;
      targetCtx.beginPath();
      targetCtx.arc(8.6, -4.5, 7.2, 0, Math.PI * 2);
      targetCtx.stroke();
      targetCtx.strokeStyle = '#F59E0B';
      targetCtx.lineWidth = 1;
      targetCtx.beginPath();
      targetCtx.moveTo(4.2, 1.2);
      targetCtx.quadraticCurveTo(2.5, 8, -1, 11);
      targetCtx.stroke();
      targetCtx.restore();
    } else if (skin.accessory === 'samurai') {
      // Crimson-iron kabuto brow band & golden crescent kuwagata horns
      targetCtx.save();
      targetCtx.fillStyle = '#7F1D1D';
      targetCtx.strokeStyle = '#FACC15';
      targetCtx.lineWidth = 1.2;
      targetCtx.beginPath();
      targetCtx.roundRect(-12, -15.5, 24, 5.2, 2.5);
      targetCtx.fill();
      targetCtx.stroke();
      // Golden crescent moon crest
      const kGrad = targetCtx.createLinearGradient(2, -26, 12, -12);
      kGrad.addColorStop(0, '#FEF08A');
      kGrad.addColorStop(1, '#EAB308');
      targetCtx.fillStyle = kGrad;
      targetCtx.beginPath();
      targetCtx.moveTo(5, -14);
      targetCtx.quadraticCurveTo(-5, -20, -2, -27);
      targetCtx.quadraticCurveTo(1, -21, 6, -18);
      targetCtx.quadraticCurveTo(11, -21, 15, -26);
      targetCtx.quadraticCurveTo(14, -18, 7, -14);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.restore();
    } else if (skin.accessory === 'wyrm') {
      // Flowing golden imperial dragon whisker
      targetCtx.save();
      targetCtx.strokeStyle = '#FDE047';
      targetCtx.lineWidth = 1.6;
      targetCtx.lineCap = 'round';
      const wFlex = Math.sin(time * 7) * 1.8;
      targetCtx.beginPath();
      targetCtx.moveTo(12, 3);
      targetCtx.quadraticCurveTo(4, 11 + wFlex, -6, 9 - wFlex);
      targetCtx.stroke();
      targetCtx.restore();
    } else if (skin.accessory === 'valkyrie') {
      // Silver Valkyrie helm brow & feathered side wing crest
      targetCtx.save();
      targetCtx.fillStyle = '#E2E8F0';
      targetCtx.strokeStyle = '#38BDF8';
      targetCtx.lineWidth = 1.1;
      targetCtx.beginPath();
      targetCtx.moveTo(-11, -11);
      targetCtx.quadraticCurveTo(2, -17, 13, -10.5);
      targetCtx.lineTo(10, -7.5);
      targetCtx.quadraticCurveTo(1, -12.5, -10, -8);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.stroke();
      // Feathered helm side-wing flaring back
      targetCtx.fillStyle = '#F8FAFC';
      targetCtx.beginPath();
      targetCtx.moveTo(0, -12);
      targetCtx.quadraticCurveTo(-11, -24, -17, -19);
      targetCtx.lineTo(-10, -14);
      targetCtx.lineTo(-15, -12);
      targetCtx.quadraticCurveTo(-8, -10, -1, -10);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.stroke();
      targetCtx.restore();
    } else if (skin.accessory === 'kitsune') {
      // Crimson shrine cord & tiny golden bell at throat
      targetCtx.save();
      targetCtx.strokeStyle = '#E11D48';
      targetCtx.lineWidth = 2;
      targetCtx.beginPath();
      targetCtx.moveTo(4, 11);
      targetCtx.quadraticCurveTo(9, 13, 13, 9);
      targetCtx.stroke();
      targetCtx.fillStyle = '#FACC15';
      targetCtx.strokeStyle = '#A16207';
      targetCtx.lineWidth = 0.9;
      targetCtx.beginPath();
      targetCtx.arc(10.5, 12.2, 2.8, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.stroke();
      targetCtx.restore();
    } else if (skin.accessory === 'phantom') {
      // Floating mini spirit wisp orb drifting above head
      targetCtx.save();
      const wy = -21 + Math.sin(time * 5.2) * 2;
      const wx = -5 + Math.cos(time * 3.4) * 2;
      targetCtx.shadowColor = '#67E8F9';
      targetCtx.shadowBlur = 10;
      targetCtx.fillStyle = '#ECFEFF';
      targetCtx.beginPath();
      targetCtx.arc(wx, wy, 2.8, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.restore();
    } else if (skin.accessory === 'seraph') {
      // Levitating prismatic diamond tiara + 3 orbiting crystal shards
      targetCtx.save();
      const bob = Math.sin(time * 4.5) * 1.4;
      targetCtx.translate(1, -21 + bob);
      const dGrad = targetCtx.createLinearGradient(-5, -6, 5, 5);
      dGrad.addColorStop(0, '#FFFFFF');
      dGrad.addColorStop(0.5, '#67E8F9');
      dGrad.addColorStop(1, '#F472B6');
      targetCtx.fillStyle = dGrad;
      targetCtx.shadowColor = '#67E8F9';
      targetCtx.shadowBlur = 9;
      targetCtx.beginPath();
      targetCtx.moveTo(0, -6.5);
      targetCtx.lineTo(4.6, 0);
      targetCtx.lineTo(0, 5);
      targetCtx.lineTo(-4.6, 0);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.restore();

      // Orbiting iridescent prism shards
      for (let i = 0; i < 3; i++) {
        const ang = time * 2.6 + (i * Math.PI * 2) / 3;
        const ox = Math.cos(ang) * 24;
        const oy = Math.sin(ang) * 17;
        targetCtx.save();
        targetCtx.translate(ox, oy);
        targetCtx.rotate(ang);
        targetCtx.fillStyle = i === 0 ? '#67E8F9' : i === 1 ? '#F5D0FE' : '#FEF08A';
        targetCtx.beginPath();
        targetCtx.moveTo(0, -2.8);
        targetCtx.lineTo(2, 0);
        targetCtx.lineTo(0, 2.8);
        targetCtx.lineTo(-2, 0);
        targetCtx.closePath();
        targetCtx.fill();
        targetCtx.restore();
      }
    } else if (skin.accessory === 'raven_plume') {
      // Swept shadow raven crest feathers + violet eye glint
      targetCtx.save();
      targetCtx.fillStyle = '#312E81';
      targetCtx.strokeStyle = '#A855F7';
      targetCtx.lineWidth = 1;
      for (let i = 0; i < 3; i++) {
        targetCtx.beginPath();
        targetCtx.moveTo(-4 - i * 3, -12 + i);
        targetCtx.quadraticCurveTo(-14 - i * 3, -22 + i * 2, -20 - i * 2, -14 + i * 3);
        targetCtx.quadraticCurveTo(-11, -13 + i * 2, -4 - i * 3, -12 + i);
        targetCtx.fill();
        targetCtx.stroke();
      }
      targetCtx.restore();
    } else if (skin.accessory === 'paper_fan') {
      // Crimson & gold folding crest fan
      targetCtx.save();
      targetCtx.translate(-2, -13);
      targetCtx.rotate(-0.22);
      targetCtx.fillStyle = '#E11D48';
      targetCtx.strokeStyle = '#FEF08A';
      targetCtx.lineWidth = 1.1;
      targetCtx.beginPath();
      targetCtx.moveTo(0, 0);
      targetCtx.arc(0, 0, 11.5, -Math.PI * 0.9, -Math.PI * 0.1);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.stroke();
      for (let a = -2.4; a <= -0.7; a += 0.42) {
        targetCtx.beginPath();
        targetCtx.moveTo(0, 0);
        targetCtx.lineTo(Math.cos(a) * 11, Math.sin(a) * 11);
        targetCtx.stroke();
      }
      targetCtx.restore();
    } else if (skin.accessory === 'pharaoh') {
      // Nemes striped gold & lapis headdress + forehead uraeus gem
      targetCtx.save();
      targetCtx.fillStyle = '#1D4ED8';
      targetCtx.strokeStyle = '#FACC15';
      targetCtx.lineWidth = 1.3;
      targetCtx.beginPath();
      targetCtx.moveTo(9, -11);
      targetCtx.quadraticCurveTo(-2, -22, -16, -8);
      targetCtx.lineTo(-14, 6);
      targetCtx.lineTo(-6, 0);
      targetCtx.quadraticCurveTo(-2, -11, 9, -11);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.stroke();
      targetCtx.fillStyle = '#FACC15';
      targetCtx.beginPath();
      targetCtx.arc(4, -13, 2.8, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.fillStyle = '#38BDF8';
      targetCtx.beginPath();
      targetCtx.arc(4, -13, 1.3, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.restore();
    } else if (skin.accessory === 'owl_tufts') {
      // Glowing frosted boreal owl ear tufts
      targetCtx.save();
      targetCtx.fillStyle = '#E0F2FE';
      targetCtx.strokeStyle = '#38BDF8';
      targetCtx.lineWidth = 1.1;
      [[-5, -13, -12, -23, -1, -15], [5, -13, 11, -22, 8, -12]].forEach(([x1, y1, x2, y2, x3, y3]) => {
        targetCtx.beginPath();
        targetCtx.moveTo(x1, y1);
        targetCtx.lineTo(x2, y2);
        targetCtx.lineTo(x3, y3);
        targetCtx.closePath();
        targetCtx.fill();
        targetCtx.stroke();
      });
      targetCtx.restore();
    } else if (skin.accessory === 'cyber_crest') {
      // Electric lime cyber-fin + holographic scanner lens
      targetCtx.save();
      targetCtx.fillStyle = '#84CC16';
      targetCtx.shadowColor = '#84CC16';
      targetCtx.shadowBlur = 7;
      targetCtx.beginPath();
      targetCtx.moveTo(-12, -10);
      targetCtx.lineTo(-18, -21);
      targetCtx.lineTo(-4, -16);
      targetCtx.lineTo(4, -22);
      targetCtx.lineTo(6, -12);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.fillStyle = 'rgba(34, 211, 238, 0.85)';
      targetCtx.beginPath();
      targetCtx.roundRect(4, -7, 11, 5.5, 2.5);
      targetCtx.fill();
      targetCtx.restore();
    } else if (skin.accessory === 'koi_fins') {
      // Flowing dorsal ribbon fin + curved koi whiskers
      targetCtx.save();
      targetCtx.fillStyle = 'rgba(254, 249, 195, 0.9)';
      targetCtx.strokeStyle = '#F97316';
      targetCtx.lineWidth = 1.1;
      targetCtx.beginPath();
      targetCtx.moveTo(-12, -9);
      targetCtx.quadraticCurveTo(-4, -23 + Math.sin(time * 7) * 2, 7, -13);
      targetCtx.quadraticCurveTo(-3, -13, -12, -9);
      targetCtx.fill();
      targetCtx.stroke();
      targetCtx.strokeStyle = '#FDE047';
      targetCtx.lineWidth = 1.4;
      targetCtx.beginPath();
      targetCtx.moveTo(14, 3);
      targetCtx.quadraticCurveTo(21, 7 + Math.sin(time * 8) * 2.5, 24, 2);
      targetCtx.stroke();
      targetCtx.restore();
    } else if (skin.accessory === 'void_horns') {
      // Twin curved violet-cyan void horns + glowing singularity forehead rune
      targetCtx.save();
      targetCtx.strokeStyle = '#C084FC';
      targetCtx.fillStyle = '#09021A';
      targetCtx.lineWidth = 1.5;
      targetCtx.shadowColor = '#A855F7';
      targetCtx.shadowBlur = 8;
      [[-5, -12, -14, -25, -2, -18], [3, -13, -3, -26, 7, -16]].forEach(([x1, y1, cx1, cy1, x2, y2]) => {
        targetCtx.beginPath();
        targetCtx.moveTo(x1, y1);
        targetCtx.quadraticCurveTo(cx1, cy1, x2, y2);
        targetCtx.closePath();
        targetCtx.fill();
        targetCtx.stroke();
      });
      targetCtx.fillStyle = '#22D3EE';
      targetCtx.beginPath();
      targetCtx.arc(4, -9, 2.2, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.restore();
    } else if (skin.accessory === 'dragon_horns') {
      // Crystalline gold dragon antlers + teal spine crest
      targetCtx.save();
      targetCtx.strokeStyle = '#FDE047';
      targetCtx.lineWidth = 2.2;
      targetCtx.lineCap = 'round';
      targetCtx.beginPath();
      targetCtx.moveTo(-4, -13);
      targetCtx.lineTo(-11, -24);
      targetCtx.lineTo(-16, -22);
      targetCtx.moveTo(-8, -19);
      targetCtx.lineTo(-6, -25);
      targetCtx.moveTo(3, -13);
      targetCtx.lineTo(1, -24);
      targetCtx.lineTo(-4, -26);
      targetCtx.stroke();
      targetCtx.restore();
    } else if (skin.accessory === 'diamond_tiara') {
      // Faceted diamond crown + floating crystal sparkles
      targetCtx.save();
      targetCtx.fillStyle = '#E0F2FE';
      targetCtx.strokeStyle = '#38BDF8';
      targetCtx.lineWidth = 1.2;
      targetCtx.shadowColor = '#BAE6FD';
      targetCtx.shadowBlur = 8;
      targetCtx.beginPath();
      targetCtx.moveTo(-8, -12);
      targetCtx.lineTo(-10, -21);
      targetCtx.lineTo(-4, -16);
      targetCtx.lineTo(0, -25);
      targetCtx.lineTo(4, -16);
      targetCtx.lineTo(10, -21);
      targetCtx.lineTo(8, -12);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.stroke();
      targetCtx.fillStyle = '#FFFFFF';
      targetCtx.beginPath();
      targetCtx.arc(0, -20, 2.2, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.restore();
    } else if (skin.accessory === 'sun_crown') {
      // Rotating golden sun-ray deity halo behind head + radiant diadem
      targetCtx.save();
      targetCtx.translate(-1, -17);
      targetCtx.rotate(time * 0.9);
      targetCtx.strokeStyle = '#FEF08A';
      targetCtx.shadowColor = '#FACC15';
      targetCtx.shadowBlur = 10;
      targetCtx.lineWidth = 1.6;
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        targetCtx.beginPath();
        targetCtx.moveTo(Math.cos(a) * 5, Math.sin(a) * 5);
        targetCtx.lineTo(Math.cos(a) * 11, Math.sin(a) * 11);
        targetCtx.stroke();
      }
      targetCtx.fillStyle = '#FFFFFF';
      targetCtx.beginPath();
      targetCtx.arc(0, 0, 4.2, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.restore();
    } else if (skin.accessory === 'gale_crest') {
      // Swept aerodynamic lightning-gold jetstream crest
      targetCtx.save();
      targetCtx.fillStyle = '#38BDF8';
      targetCtx.strokeStyle = '#FEF08A';
      targetCtx.lineWidth = 1.2;
      targetCtx.beginPath();
      targetCtx.moveTo(5, -13);
      targetCtx.lineTo(-17, -21);
      targetCtx.lineTo(-11, -14);
      targetCtx.lineTo(-20, -13);
      targetCtx.lineTo(-8, -9);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.stroke();
      targetCtx.restore();
    } else if (skin.accessory === 'razor_visor') {
      // Sleek crimson target-lock tactical visor + swept fin
      targetCtx.save();
      targetCtx.fillStyle = '#F43F5E';
      targetCtx.shadowColor = '#F43F5E';
      targetCtx.shadowBlur = 8;
      targetCtx.beginPath();
      targetCtx.moveTo(2, -7.5);
      targetCtx.lineTo(15, -5.5);
      targetCtx.lineTo(13, -1);
      targetCtx.lineTo(1, -2.5);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.strokeStyle = '#E2E8F0';
      targetCtx.lineWidth = 1.3;
      targetCtx.beginPath();
      targetCtx.moveTo(-6, -13);
      targetCtx.lineTo(-16, -20);
      targetCtx.lineTo(-2, -15);
      targetCtx.stroke();
      targetCtx.restore();
    } else if (skin.accessory === 'top_hat') {
      // Jaunty gilded baron top hat + emerald/gold hatband
      targetCtx.save();
      targetCtx.translate(-1, -14);
      targetCtx.rotate(-0.14);
      targetCtx.fillStyle = '#0F172A';
      targetCtx.strokeStyle = '#FACC15';
      targetCtx.lineWidth = 1.1;
      targetCtx.beginPath();
      targetCtx.roundRect(-11, -2, 22, 3.5, 1.8);
      targetCtx.fill();
      targetCtx.stroke();
      targetCtx.beginPath();
      targetCtx.roundRect(-7, -14, 14, 12.5, [3, 3, 0, 0]);
      targetCtx.fill();
      targetCtx.stroke();
      targetCtx.fillStyle = '#FACC15';
      targetCtx.fillRect(-7, -5, 14, 3);
      targetCtx.restore();
    } else if (skin.accessory === 'clock_halo') {
      // Rotating golden clockwork astrolabe halo with tiny hands
      targetCtx.save();
      targetCtx.translate(-2, -18);
      targetCtx.strokeStyle = '#FDE047';
      targetCtx.lineWidth = 1.5;
      targetCtx.beginPath();
      targetCtx.arc(0, 0, 8.5, 0, Math.PI * 2);
      targetCtx.stroke();
      targetCtx.strokeStyle = '#67E8F9';
      targetCtx.lineWidth = 1.3;
      targetCtx.beginPath();
      targetCtx.moveTo(0, 0);
      targetCtx.lineTo(Math.cos(time * 2.5) * 6, Math.sin(time * 2.5) * 6);
      targetCtx.moveTo(0, 0);
      targetCtx.lineTo(Math.cos(time * 0.5) * 4.5, Math.sin(time * 0.5) * 4.5);
      targetCtx.stroke();
      targetCtx.restore();
    } else if (skin.accessory === 'lotus_crown') {
      // Blooming pastel lotus petals resting atop head
      targetCtx.save();
      targetCtx.translate(0, -14);
      targetCtx.fillStyle = '#F9A8D4';
      targetCtx.strokeStyle = '#FFFFFF';
      targetCtx.lineWidth = 0.9;
      [-0.55, 0, 0.55].forEach((ang, idx) => {
        targetCtx.save();
        targetCtx.rotate(ang);
        targetCtx.beginPath();
        targetCtx.ellipse(0, -4.5, idx === 1 ? 3.8 : 3.1, idx === 1 ? 6.5 : 5.4, 0, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.stroke();
        targetCtx.restore();
      });
      targetCtx.fillStyle = '#FEF08A';
      targetCtx.beginPath();
      targetCtx.arc(0, -2, 2.2, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.restore();
    } else if (skin.accessory === 'wraith_hood') {
      // Cowl shadow hood + piercing cyan phantom eye glow
      targetCtx.save();
      targetCtx.fillStyle = '#0F172A';
      targetCtx.strokeStyle = '#38BDF8';
      targetCtx.lineWidth = 1.2;
      targetCtx.beginPath();
      targetCtx.moveTo(10, -11);
      targetCtx.quadraticCurveTo(-2, -23, -18, -11);
      targetCtx.quadraticCurveTo(-13, -10, -6, -12);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.stroke();
      targetCtx.fillStyle = '#67E8F9';
      targetCtx.shadowColor = '#38BDF8';
      targetCtx.shadowBlur = 7;
      targetCtx.beginPath();
      targetCtx.arc(7.5, -5, 2.3, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.restore();
    } else if (skin.accessory === 'gem_crown') {
      // Jeweled gold monarch crown with crimson ruby
      targetCtx.save();
      targetCtx.fillStyle = '#FACC15';
      targetCtx.strokeStyle = '#FEF9C3';
      targetCtx.lineWidth = 1.1;
      targetCtx.beginPath();
      targetCtx.moveTo(-8, -12);
      targetCtx.lineTo(-9, -22);
      targetCtx.lineTo(-3, -16);
      targetCtx.lineTo(0, -24);
      targetCtx.lineTo(3, -16);
      targetCtx.lineTo(9, -22);
      targetCtx.lineTo(8, -12);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.stroke();
      targetCtx.fillStyle = '#F43F5E';
      targetCtx.beginPath();
      targetCtx.arc(0, -15.5, 2.5, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.restore();
    } else if (skin.accessory === 'nova_ring') {
      // Twin intersecting nova starlight rings + sparkling comet crown
      targetCtx.save();
      targetCtx.translate(0, -18);
      targetCtx.strokeStyle = '#F5D0FE';
      targetCtx.shadowColor = '#C084FC';
      targetCtx.shadowBlur = 8;
      targetCtx.lineWidth = 1.5;
      targetCtx.beginPath();
      targetCtx.ellipse(0, 0, 12, 4, 0.25, 0, Math.PI * 2);
      targetCtx.stroke();
      targetCtx.strokeStyle = '#67E8F9';
      targetCtx.beginPath();
      targetCtx.ellipse(0, 0, 12, 4, -0.25, 0, Math.PI * 2);
      targetCtx.stroke();
      targetCtx.fillStyle = '#FEF08A';
      targetCtx.beginPath();
      targetCtx.arc(Math.cos(time * 3) * 11, Math.sin(time * 3) * 3.5, 2.2, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.restore();
    } else if (skin.accessory === 'orb_crown') {
      // Orbiting 3-element world spheres floating above head
      targetCtx.save();
      const orbColors = ['#34D399', '#38BDF8', '#C084FC'];
      for (let i = 0; i < 3; i++) {
        const a = time * 2.2 + (i * Math.PI * 2) / 3;
        const ox = Math.cos(a) * 11;
        const oy = -19 + Math.sin(a) * 3.2;
        targetCtx.fillStyle = orbColors[i];
        targetCtx.shadowColor = orbColors[i];
        targetCtx.shadowBlur = 6;
        targetCtx.beginPath();
        targetCtx.arc(ox, oy, 2.8, 0, Math.PI * 2);
        targetCtx.fill();
      }
      targetCtx.restore();
    } else if (skin.accessory === 'eternal_plume') {
      // Radiant tri-flame apex crest + twin rising solar embers
      targetCtx.save();
      targetCtx.shadowColor = '#F97316';
      targetCtx.shadowBlur = 10;
      const flicker = Math.sin(time * 12) * 2.2;
      targetCtx.fillStyle = '#F97316';
      targetCtx.beginPath();
      targetCtx.moveTo(-7, -12);
      targetCtx.quadraticCurveTo(-15, -24 + flicker, -4, -20);
      targetCtx.quadraticCurveTo(0, -28 - flicker, 4, -19);
      targetCtx.quadraticCurveTo(13, -24 + flicker, 7, -12);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.fillStyle = '#FEF9C3';
      targetCtx.beginPath();
      targetCtx.moveTo(-3, -13);
      targetCtx.quadraticCurveTo(0, -23 - flicker * 0.6, 3, -13);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.restore();
    }

    // Animated feathered wing
    const wingY = Math.sin(wingPhase) * 5.2;
    const wingAngle = Math.sin(wingPhase) * 0.42;
    targetCtx.save();
    targetCtx.translate(-5.5, 2 + wingY * 0.45);
    targetCtx.rotate(wingAngle);
    const wingGrad = targetCtx.createLinearGradient(0, -6, 0, 7);
    wingGrad.addColorStop(0, skin.wing);
    wingGrad.addColorStop(1, skin.wingEdge);
    targetCtx.fillStyle = wingGrad;
    targetCtx.shadowColor = 'rgba(0, 0, 0, 0.16)';
    targetCtx.shadowBlur = 4;
    targetCtx.shadowOffsetY = 2;
    targetCtx.beginPath();
    targetCtx.ellipse(0, 0, 10, 6.2, -0.1, 0, Math.PI * 2);
    targetCtx.fill();
    if (skin.accessory === 'eclipse' || skin.accessory === 'magma') {
      targetCtx.strokeStyle = '#FB923C';
      targetCtx.lineWidth = 1.1;
      targetCtx.stroke();
    } else if (skin.accessory === 'seraph') {
      targetCtx.strokeStyle = '#FFFFFF';
      targetCtx.lineWidth = 1.1;
      targetCtx.stroke();
    }
    targetCtx.restore();

    targetCtx.restore();
  }

  // Reusable miniature world preview renderer for the Worlds & Pipes shop tab
  function drawThemePreview(targetCtx, theme, w, h) {
    const playH = h - 16;

    // Sky gradient
    const skyGrad = targetCtx.createLinearGradient(0, 0, 0, playH);
    skyGrad.addColorStop(0, theme.sky[0]);
    skyGrad.addColorStop(0.45, theme.sky[1]);
    skyGrad.addColorStop(0.8, theme.sky[2]);
    skyGrad.addColorStop(1, theme.sky[3]);
    targetCtx.fillStyle = skyGrad;
    targetCtx.fillRect(0, 0, w, playH);

    // Subtle aurora band (fades smoothly vertically so there is no hard edge)
    if (theme.aurora) {
      const cols = theme.auroraColors || ['rgba(45,212,191,0)', 'rgba(45,212,191,0.22)', 'rgba(139,92,246,0.2)'];
      const aGrad = targetCtx.createLinearGradient(0, 6, 0, 44);
      aGrad.addColorStop(0, cols[0]);
      aGrad.addColorStop(0.45, cols[1]);
      aGrad.addColorStop(0.78, cols[2]);
      aGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      targetCtx.fillStyle = aGrad;
      targetCtx.beginPath();
      targetCtx.moveTo(0, 24);
      targetCtx.quadraticCurveTo(w * 0.35, 8, w * 0.7, 22);
      targetCtx.quadraticCurveTo(w * 0.88, 28, w, 16);
      targetCtx.lineTo(w, 44);
      targetCtx.lineTo(0, 44);
      targetCtx.closePath();
      targetCtx.fill();
    }

    // Mini stars
    if (theme.stars) {
      targetCtx.fillStyle = 'rgba(248, 250, 252, 0.82)';
      [
        [0.12, 0.16, 1.1],
        [0.28, 0.28, 0.9],
        [0.44, 0.14, 1.2],
        [0.58, 0.24, 0.9],
        [0.88, 0.14, 1.0],
        [0.2, 0.42, 0.8]
      ].forEach(([rx, ry, r]) => {
        targetCtx.beginPath();
        targetCtx.arc(rx * w, ry * playH, r, 0, Math.PI * 2);
        targetCtx.fill();
      });
    }

    // Celestial body (sun, moon, sliced synth sun, or ringed planet)
    const cx = w * 0.26;
    const cy = playH * 0.32;
    const cr = theme.celestial.sliced ? 13 : 10.5;
    const halo = targetCtx.createRadialGradient(cx, cy, 2, cx, cy, cr * 2.5);
    halo.addColorStop(0, theme.celestial.halo);
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    targetCtx.fillStyle = halo;
    targetCtx.beginPath();
    targetCtx.arc(cx, cy, cr * 2.5, 0, Math.PI * 2);
    targetCtx.fill();

    if (theme.celestial.sliced) {
      const sGrad = targetCtx.createLinearGradient(cx, cy - cr, cx, cy + cr);
      sGrad.addColorStop(0, '#FEF08A');
      sGrad.addColorStop(0.55, '#FB7185');
      sGrad.addColorStop(1, '#DB2777');
      targetCtx.fillStyle = sGrad;
      targetCtx.beginPath();
      targetCtx.arc(cx, cy, cr, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.fillStyle = theme.sky[2];
      for (let sy = cy + 1; sy < cy + cr; sy += 3.2) {
        targetCtx.fillRect(cx - cr, sy, cr * 2, 1.2);
      }
    } else {
      targetCtx.fillStyle = theme.celestial.core;
      targetCtx.beginPath();
      targetCtx.arc(cx, cy, cr, 0, Math.PI * 2);
      targetCtx.fill();
      if (theme.celestial.crescent) {
        targetCtx.fillStyle = theme.sky[0];
        targetCtx.beginPath();
        targetCtx.arc(cx + cr * 0.36, cy - cr * 0.2, cr * 0.8, 0, Math.PI * 2);
        targetCtx.fill();
      }
      if (theme.celestial.ringed) {
        targetCtx.save();
        targetCtx.translate(cx, cy);
        targetCtx.rotate(-0.32);
        targetCtx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
        targetCtx.lineWidth = 2;
        targetCtx.beginPath();
        targetCtx.ellipse(0, 0, cr * 1.9, cr * 0.45, 0, 0, Math.PI * 2);
        targetCtx.stroke();
        targetCtx.restore();
      }
      if (theme.celestial.blackHole) {
        targetCtx.save();
        targetCtx.strokeStyle = '#67E8F9';
        targetCtx.lineWidth = 1.4;
        targetCtx.beginPath();
        targetCtx.arc(cx, cy, cr, 0, Math.PI * 2);
        targetCtx.stroke();
        targetCtx.translate(cx, cy);
        targetCtx.rotate(-0.24);
        targetCtx.strokeStyle = 'rgba(192, 132, 252, 0.85)';
        targetCtx.lineWidth = 2.6;
        targetCtx.beginPath();
        targetCtx.ellipse(0, 0, cr * 2.0, cr * 0.48, 0, 0, Math.PI * 2);
        targetCtx.stroke();
        targetCtx.strokeStyle = 'rgba(103, 232, 249, 0.85)';
        targetCtx.lineWidth = 1.2;
        targetCtx.beginPath();
        targetCtx.ellipse(0, 0, cr * 1.75, cr * 0.34, 0, 0, Math.PI);
        targetCtx.stroke();
        targetCtx.restore();
      }
    }

    // Distant mountains
    targetCtx.fillStyle = theme.mountainFar;
    targetCtx.globalAlpha = 0.6;
    targetCtx.beginPath();
    targetCtx.moveTo(0, playH);
    targetCtx.lineTo(0, playH - 22);
    targetCtx.lineTo(w * 0.22, playH - 42);
    targetCtx.lineTo(w * 0.48, playH - 24);
    targetCtx.lineTo(w * 0.76, playH - 44);
    targetCtx.lineTo(w, playH - 26);
    targetCtx.lineTo(w, playH);
    targetCtx.closePath();
    targetCtx.fill();
    targetCtx.globalAlpha = 1;

    // Mini rolling hill
    targetCtx.fillStyle = theme.hillFront;
    targetCtx.beginPath();
    targetCtx.moveTo(0, playH);
    targetCtx.quadraticCurveTo(w * 0.28, playH - 18, w * 0.56, playH - 8);
    targetCtx.quadraticCurveTo(w * 0.82, playH - 2, w, playH - 14);
    targetCtx.lineTo(w, playH);
    targetCtx.closePath();
    targetCtx.fill();

    // Mini styled pipe pair on the right side so players immediately see the pipe theme too!
    const px = Math.round(w * 0.62);
    const pw = 24;
    const capW = pw + 6;
    const capH = 10;
    const topH = Math.round(playH * 0.34);
    const gap = 25;
    const botY = topH + gap;

    const drawMiniPipe = (x, y, rw, rh, rad, isCap) => {
      if (rh <= 0) return;
      const g = targetCtx.createLinearGradient(x, 0, x + rw, 0);
      g.addColorStop(0, theme.pipeStops[0]);
      g.addColorStop(0.18, theme.pipeStops[1]);
      g.addColorStop(0.34, theme.pipeStops[2]);
      g.addColorStop(0.58, theme.pipeStops[3]);
      g.addColorStop(0.84, theme.pipeStops[4]);
      g.addColorStop(1, theme.pipeStops[5]);
      targetCtx.fillStyle = g;
      targetCtx.beginPath();
      targetCtx.roundRect(x, y, rw, rh, rad);
      targetCtx.fill();

      // Theme-specific pipe signature detail in mini preview
      if (theme.pipeStyle === 'lacquer' && isCap) {
        targetCtx.fillStyle = '#FACC15';
        targetCtx.fillRect(x + 1, y + rh * 0.5 - 1.2, rw - 2, 2.4);
      } else if (theme.pipeStyle === 'cyber') {
        targetCtx.fillStyle = isCap ? '#F472B6' : '#22D3EE';
        if (isCap) {
          targetCtx.fillRect(x + 4, y + rh * 0.5 - 1, rw - 8, 2);
        } else {
          targetCtx.fillRect(x + rw * 0.5 - 1, y, 2, rh);
        }
      } else if (theme.pipeStyle === 'obsidian') {
        targetCtx.strokeStyle = '#FB923C';
        targetCtx.lineWidth = 1.1;
        targetCtx.beginPath();
        targetCtx.moveTo(x + rw * 0.35, y + 2);
        targetCtx.lineTo(x + rw * 0.6, y + rh * 0.55);
        targetCtx.lineTo(x + rw * 0.42, y + rh - 2);
        targetCtx.stroke();
      } else if (theme.pipeStyle === 'astral' && isCap) {
        targetCtx.fillStyle = '#FEF08A';
        targetCtx.beginPath();
        targetCtx.arc(x + rw / 2, y + rh / 2, 2.2, 0, Math.PI * 2);
        targetCtx.fill();
      } else if (theme.pipeStyle === 'ice' && isCap) {
        targetCtx.fillStyle = 'rgba(240, 249, 255, 0.8)';
        targetCtx.fillRect(x + 3, y + 2, rw - 6, 2);
      } else if (theme.pipeStyle === 'bamboo') {
        targetCtx.fillStyle = isCap ? '#FACC15' : 'rgba(20, 83, 45, 0.6)';
        targetCtx.fillRect(x + 1, y + rh * 0.5 - 1, rw - 2, 2);
      } else if (theme.pipeStyle === 'coral_marble') {
        targetCtx.fillStyle = isCap ? 'rgba(251, 113, 133, 0.85)' : 'rgba(8, 51, 68, 0.25)';
        if (isCap) targetCtx.fillRect(x + 1, y + 2, rw - 2, 2.5);
        else targetCtx.fillRect(x + rw * 0.42, y, 2.5, rh);
      } else if (theme.pipeStyle === 'crystal') {
        targetCtx.strokeStyle = 'rgba(245, 208, 254, 0.8)';
        targetCtx.lineWidth = 1;
        targetCtx.beginPath();
        targetCtx.moveTo(x + 2, y + rh * 0.35);
        targetCtx.lineTo(x + rw * 0.5, y + rh * 0.68);
        targetCtx.lineTo(x + rw - 2, y + rh * 0.35);
        targetCtx.stroke();
      } else if (theme.pipeStyle === 'brass') {
        targetCtx.fillStyle = '#FDE68A';
        targetCtx.beginPath();
        targetCtx.arc(x + 5, y + rh * 0.5, 1.3, 0, Math.PI * 2);
        targetCtx.arc(x + rw - 5, y + rh * 0.5, 1.3, 0, Math.PI * 2);
        targetCtx.fill();
      } else if (theme.pipeStyle === 'olympus') {
        targetCtx.fillStyle = isCap ? '#FACC15' : 'rgba(100, 116, 139, 0.3)';
        if (isCap) targetCtx.fillRect(x + 1, y + 2, rw - 2, 2);
        else targetCtx.fillRect(x + rw * 0.35, y, 2.5, rh);
      } else if (theme.pipeStyle === 'candy') {
        targetCtx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
        targetCtx.lineWidth = 2.6;
        targetCtx.beginPath();
        targetCtx.moveTo(x + 1, y + rh * 0.25);
        targetCtx.lineTo(x + rw - 1, y + rh * 0.75);
        targetCtx.stroke();
      } else if (theme.pipeStyle === 'stormsteel') {
        targetCtx.strokeStyle = '#7DD3FC';
        targetCtx.lineWidth = 1.1;
        targetCtx.beginPath();
        targetCtx.moveTo(x + rw * 0.4, y + 1);
        targetCtx.lineTo(x + rw * 0.62, y + rh * 0.5);
        targetCtx.lineTo(x + rw * 0.38, y + rh - 1);
        targetCtx.stroke();
      } else if (theme.pipeStyle === 'singularity') {
        targetCtx.fillStyle = isCap ? '#E879F9' : '#67E8F9';
        if (isCap) {
          targetCtx.beginPath();
          targetCtx.arc(x + rw / 2, y + rh / 2, 2.2, 0, Math.PI * 2);
          targetCtx.fill();
        } else {
          targetCtx.fillRect(x + 3, y, 1.6, rh);
          targetCtx.fillRect(x + rw - 4.6, y, 1.6, rh);
        }
      }

      targetCtx.strokeStyle = theme.pipeRim;
      targetCtx.lineWidth = 0.9;
      targetCtx.beginPath();
      targetCtx.roundRect(x + 0.5, y + 0.5, rw - 1, rh - 1, rad);
      targetCtx.stroke();
    };

    drawMiniPipe(px, -2, pw, topH - capH + 4, 0, false);
    drawMiniPipe(px - 3, topH - capH, capW, capH, 3.5, true);
    drawMiniPipe(px, botY + capH - 2, pw, playH - (botY + capH) + 4, 0, false);
    drawMiniPipe(px - 3, botY, capW, capH, 3.5, true);

    // Floating signature motes in preview
    if (theme.moteStyle === 'petals') {
      targetCtx.fillStyle = '#FBCFE8';
      [[0.16, 0.55], [0.42, 0.38], [0.5, 0.68]].forEach(([mx, my]) => {
        targetCtx.beginPath();
        targetCtx.ellipse(mx * w, my * playH, 2.8, 1.5, 0.5, 0, Math.PI * 2);
        targetCtx.fill();
      });
    } else if (theme.moteStyle === 'embers') {
      targetCtx.fillStyle = '#FDBA74';
      [[0.15, 0.65], [0.4, 0.45], [0.52, 0.72]].forEach(([mx, my]) => {
        targetCtx.beginPath();
        targetCtx.arc(mx * w, my * playH, 1.5, 0, Math.PI * 2);
        targetCtx.fill();
      });
    }

    // Ground strip
    targetCtx.fillStyle = theme.grassTop;
    targetCtx.fillRect(0, playH, w, 5);
    targetCtx.fillStyle = theme.soilTop;
    targetCtx.fillRect(0, playH + 5, w, h - playH - 5);
  }

  function setShopTab(nextTab) {
    if (shopTab === nextTab) return;
    shopTab = nextTab;
    audio.swoosh();
    renderShopGrid();
    updateHudIcons();
  }

  // Build & refresh Shop Grid (Birds, Worlds, Flight Trails, Wing Companions)
  function renderShopGrid() {
    const tabMap = [
      [tabShopSkins, "skins"],
      [tabShopThemes, "themes"],
      [tabShopTrails, "trails"],
      [tabShopCompanions, "companions"]
    ];
    tabMap.forEach(([el, key]) => {
      if (!el) return;
      const active = shopTab === key;
      el.classList.toggle("is-active", active);
      el.setAttribute("aria-selected", String(active));
    });

    shopGrid.innerHTML = "";
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const ctxData = getAchievementContext();

    const appendSectionHeader = (titleText, countText) => {
      const hdr = document.createElement("div");
      hdr.className = "shop-section-header";
      const titleEl = document.createElement("span");
      titleEl.className = "shop-section-title";
      titleEl.textContent = titleText;
      const countEl = document.createElement("span");
      countEl.className = "shop-section-count tabular";
      countEl.textContent = countText;
      hdr.appendChild(titleEl);
      hdr.appendChild(countEl);
      shopGrid.appendChild(hdr);
    };

    const appendGenericCard = ({
      tierText,
      tierClass,
      nameText,
      subText,
      isAchItem,
      linkedAch,
      owned,
      equipped,
      price,
      extraCardClass,
      equippedLabel,
      onEquip,
      onBuy,
      buildPreview
    }) => {
      const canBuy = !isAchItem && !owned && price > 0 && totalCoins >= price;
      const card = document.createElement("div");
      card.className = `skin-card${extraCardClass ? " " + extraCardClass : ""}${equipped ? " equipped" : ""}${canBuy ? " can-buy" : ""}${
        isAchItem ? ` is-ach-skin${owned ? " is-ach-unlocked" : " is-ach-locked"}` : ""
      }`;
      card.setAttribute("role", "listitem");

      const tierTag = document.createElement("span");
      tierTag.className = `skin-tier tier-${tierClass}`;
      tierTag.textContent = tierText;
      card.appendChild(tierTag);

      card.appendChild(buildPreview());

      const title = document.createElement("div");
      title.className = "skin-name";
      title.textContent = nameText;
      card.appendChild(title);

      if (linkedAch) {
        const hint = document.createElement("div");
        hint.className = "skin-unlock-hint";
        hint.textContent = owned ? `✦ ${linkedAch.name}` : `Feat: ${linkedAch.name}`;
        card.appendChild(hint);
      } else if (subText) {
        const sub = document.createElement("div");
        sub.className = "theme-subtitle";
        sub.textContent = subText;
        card.appendChild(sub);
      }

      const btn = document.createElement("button");
      btn.type = "button";
      if (equipped) {
        btn.className = "skin-action-btn is-equipped";
        btn.textContent = equippedLabel || "✓ Equipped";
        btn.disabled = true;
      } else if (owned) {
        btn.className = "skin-action-btn is-equip";
        btn.textContent = "Equip";
        btn.addEventListener("click", () => {
          onEquip();
          audio.swoosh();
          renderShopGrid();
          updateHudIcons();
        });
      } else if (isAchItem && linkedAch) {
        const prog = linkedAch.progress(ctxData);
        btn.className = "skin-action-btn is-feat-lock";
        btn.textContent = `🏆 ${prog.label}`;
        btn.title = `${linkedAch.name}: ${linkedAch.desc}`;
        btn.addEventListener("click", () => {
          const targetTab = linkedAch.category === "mastery" ? "mastery" : "skins";
          openAchievements({ tab: targetTab, highlightId: linkedAch.id });
        });
      } else if (canBuy) {
        btn.className = "skin-action-btn is-buy";
        btn.innerHTML = `<span class="coin-emblem" aria-hidden="true"></span><span>${price.toLocaleString()}</span>`;
        btn.addEventListener("click", () => {
          if (totalCoins < price) return;
          totalCoins -= price;
          safeSet(STORAGE_KEY_COINS, totalCoins);
          recordShopSpend(price);
          onBuy();
          audio.unlock();
          evaluateAchievements();
          renderShopGrid();
          updateHudIcons();
        });
      } else {
        btn.className = "skin-action-btn is-locked";
        btn.disabled = true;
        btn.innerHTML = `<span class="coin-emblem" aria-hidden="true"></span><span>${price.toLocaleString()}</span>`;
      }

      card.appendChild(btn);
      shopGrid.appendChild(card);
    };

    if (shopTab === "themes") {
      const shopThemes = THEME_ORDER.filter((id) => !THEMES[id].achievementId);
      const achThemes = THEME_ORDER.filter((id) => Boolean(THEMES[id].achievementId));
      const appendThemeCard = (themeId) => {
        const theme = THEMES[themeId];
        const isAch = Boolean(theme.achievementId);
        appendGenericCard({
          tierText: !isAch && theme.price === 0 ? "classic" : theme.tier,
          tierClass: theme.tier,
          nameText: theme.name,
          subText: theme.subtitle,
          isAchItem: isAch,
          linkedAch: isAch ? ACH_BY_ID[theme.achievementId] : null,
          owned: unlockedThemes.has(themeId),
          equipped: THEME_ORDER[themeIndex] === themeId,
          price: theme.price,
          extraCardClass: "theme-card",
          equippedLabel: "✓ Active",
          onEquip: () => {
            themeIndex = THEME_ORDER.indexOf(themeId);
            safeSet(STORAGE_KEY_THEME, themeId);
          },
          onBuy: () => {
            unlockedThemes.add(themeId);
            saveUnlockedThemes();
            themeIndex = THEME_ORDER.indexOf(themeId);
            safeSet(STORAGE_KEY_THEME, themeId);
          },
          buildPreview: () => {
            const preview = document.createElement("canvas");
            preview.className = "theme-preview";
            const pw = 160;
            const ph = 100;
            preview.width = pw * dpr;
            preview.height = ph * dpr;
            const pctx = preview.getContext("2d");
            pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            drawThemePreview(pctx, theme, pw, ph);
            return preview;
          }
        });
      };
      appendSectionHeader("Shop Worlds", `${shopThemes.filter((id) => unlockedThemes.has(id)).length} / ${shopThemes.length}`);
      shopThemes.forEach(appendThemeCard);
      appendSectionHeader("Achievement Worlds", `${achThemes.filter((id) => unlockedThemes.has(id)).length} / ${achThemes.length}`);
      achThemes.forEach(appendThemeCard);
      return;
    }

    if (shopTab === "trails") {
      const shopTrails = TRAILS.filter((t) => !t.achievementId);
      const achTrails = TRAILS.filter((t) => Boolean(t.achievementId));
      const appendTrailCard = (tr) => {
        const isAch = Boolean(tr.achievementId);
        appendGenericCard({
          tierText: tr.tier,
          tierClass: tr.tier,
          nameText: tr.name,
          subText: tr.subtitle,
          isAchItem: isAch,
          linkedAch: isAch ? ACH_BY_ID[tr.achievementId] : null,
          owned: unlockedTrails.has(tr.id),
          equipped: equippedTrailId === tr.id,
          price: tr.price,
          extraCardClass: "theme-card",
          equippedLabel: "✓ Active",
          onEquip: () => {
            equippedTrailId = tr.id;
            safeSet(STORAGE_KEY_TRAIL_ID, equippedTrailId);
          },
          onBuy: () => {
            unlockedTrails.add(tr.id);
            saveUnlockedTrails();
            equippedTrailId = tr.id;
            safeSet(STORAGE_KEY_TRAIL_ID, equippedTrailId);
          },
          buildPreview: () => {
            const preview = document.createElement("canvas");
            preview.className = "trail-preview";
            const pw = 148;
            const ph = 54;
            preview.width = pw * dpr;
            preview.height = ph * dpr;
            const pctx = preview.getContext("2d");
            pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            drawTrailPreview(pctx, tr, pw, ph);
            return preview;
          }
        });
      };
      appendSectionHeader("Shop Flight Trails", `${shopTrails.filter((t) => unlockedTrails.has(t.id)).length} / ${shopTrails.length}`);
      shopTrails.forEach(appendTrailCard);
      appendSectionHeader("Achievement Trails", `${achTrails.filter((t) => unlockedTrails.has(t.id)).length} / ${achTrails.length}`);
      achTrails.forEach(appendTrailCard);
      return;
    }

    if (shopTab === "companions") {
      const shopComps = COMPANIONS.filter((c) => !c.achievementId);
      const achComps = COMPANIONS.filter((c) => Boolean(c.achievementId));
      const appendCompCard = (comp) => {
        const isAch = Boolean(comp.achievementId);
        appendGenericCard({
          tierText: comp.tier,
          tierClass: comp.tier,
          nameText: comp.name,
          subText: comp.subtitle,
          isAchItem: isAch,
          linkedAch: isAch ? ACH_BY_ID[comp.achievementId] : null,
          owned: unlockedCompanions.has(comp.id),
          equipped: equippedCompanionId === comp.id,
          price: comp.price,
          extraCardClass: "",
          equippedLabel: "✓ Equipped",
          onEquip: () => {
            equippedCompanionId = comp.id;
            safeSet(STORAGE_KEY_COMPANION_ID, equippedCompanionId);
          },
          onBuy: () => {
            unlockedCompanions.add(comp.id);
            saveUnlockedCompanions();
            equippedCompanionId = comp.id;
            safeSet(STORAGE_KEY_COMPANION_ID, equippedCompanionId);
          },
          buildPreview: () => {
            const preview = document.createElement("canvas");
            preview.className = "companion-preview";
            preview.width = 84 * dpr;
            preview.height = 62 * dpr;
            const pctx = preview.getContext("2d");
            pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            drawCompanionSprite(pctx, comp, { x: 42, y: 34, rotation: -0.05, scale: 1.35, time: 0.5, preview: true });
            return preview;
          }
        });
      };
      appendSectionHeader("Shop Wing Buddies", `${shopComps.filter((c) => unlockedCompanions.has(c.id)).length} / ${shopComps.length}`);
      shopComps.forEach(appendCompCard);
      appendSectionHeader("Achievement Buddies", `${achComps.filter((c) => unlockedCompanions.has(c.id)).length} / ${achComps.length}`);
      achComps.forEach(appendCompCard);
      return;
    }

    // Birds tab (default)
    const shopSkins = BIRD_SKINS.filter((s) => !s.achievementId);
    const achSkins = BIRD_SKINS.filter((s) => Boolean(s.achievementId));
    const appendSkinCard = (skin) => {
      const isAch = Boolean(skin.achievementId);
      appendGenericCard({
        tierText: skin.tier,
        tierClass: skin.tier,
        nameText: skin.name,
        subText: "",
        isAchItem: isAch,
        linkedAch: isAch ? ACH_BY_ID[skin.achievementId] : null,
        owned: unlockedSkins.has(skin.id),
        equipped: equippedSkinId === skin.id,
        price: skin.price,
        extraCardClass: "",
        equippedLabel: "✓ Equipped",
        onEquip: () => {
          equippedSkinId = skin.id;
          safeSet(STORAGE_KEY_SKIN_ID, equippedSkinId);
        },
        onBuy: () => {
          unlockedSkins.add(skin.id);
          saveUnlockedSkins();
          equippedSkinId = skin.id;
          safeSet(STORAGE_KEY_SKIN_ID, equippedSkinId);
        },
        buildPreview: () => {
          const preview = document.createElement("canvas");
          preview.className = "skin-preview";
          preview.width = 84 * dpr;
          preview.height = 62 * dpr;
          const pctx = preview.getContext("2d");
          pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          drawBirdSprite(pctx, skin, { x: 40, y: 36, rotation: -0.08, wingPhase: 0.5, scale: 1.0, time: 0.4 });
          return preview;
        }
      });
    };

    appendSectionHeader("Shop Birds", `${shopSkins.filter((s) => unlockedSkins.has(s.id)).length} / ${shopSkins.length}`);
    shopSkins.forEach(appendSkinCard);
    appendSectionHeader("Achievement Birds", `${achSkins.filter((s) => unlockedSkins.has(s.id)).length} / ${achSkins.length}`);
    achSkins.forEach(appendSkinCard);
  }

  function setAchTab(nextTab) {
    if (achTab === nextTab) return;
    achTab = nextTab;
    if (achTab === "sanctuary") unseenSanctuaryAch = false;
    else if (achTab === "skins") unseenSkinAch = false;
    else if (achTab === "mastery") unseenMasteryAch = false;
    hasUnseenAchievements = unseenSanctuaryAch || unseenSkinAch || unseenMasteryAch;
    if (!hasUnseenAchievements) safeSet(STORAGE_KEY_ACH_UNSEEN, "0");
    audio.swoosh();
    renderAchievementsList();
    updateHudIcons();
  }

  function renderAchievementsList() {
    const ctxData = getAchievementContext();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    [
      [tabAchSanctuary, "sanctuary"],
      [tabAchSkins, "skins"],
      [tabAchMastery, "mastery"]
    ].forEach(([el, key]) => {
      if (!el) return;
      const active = achTab === key;
      el.classList.toggle("is-active", active);
      el.setAttribute("aria-selected", String(active));
    });

    const sanctuaryCount = SANCTUARY_ACHIEVEMENTS.filter((a) => unlockedAchievements.has(a.id)).length;
    const skinAchCount = SKIN_ACHIEVEMENTS.filter((a) => unlockedAchievements.has(a.id)).length;
    const masteryCount = MASTERY_ACHIEVEMENTS.filter((a) => unlockedAchievements.has(a.id)).length;
    const listItems =
      achTab === "skins" ? SKIN_ACHIEVEMENTS : achTab === "mastery" ? MASTERY_ACHIEVEMENTS : SANCTUARY_ACHIEVEMENTS;
    const activeCount = achTab === "skins" ? skinAchCount : achTab === "mastery" ? masteryCount : sanctuaryCount;
    const activeTotal = listItems.length;
    const pct = Math.round((activeCount / Math.max(1, activeTotal)) * 100);
    const hasGC = ctxData.hasGrandCollector;

    if (achTierPill) {
      achTierPill.classList.toggle("is-grand-collector", hasGC);
    }
    if (achTab === "skins") {
      achProgress.textContent = `${skinAchCount} / ${SKIN_ACHIEVEMENTS.length} Exclusive Bird Skins Earned`;
      achTierPill.textContent = hasGC
        ? "★ Grand Collector"
        : skinAchCount === SKIN_ACHIEVEMENTS.length
          ? `ALL ${SKIN_ACHIEVEMENTS.length} Earned`
          : `${skinAchCount} / ${SKIN_ACHIEVEMENTS.length} Skins`;
      achOverviewFill.style.width = `${pct}%`;
      achOverviewMeta.textContent =
        skinAchCount === SKIN_ACHIEVEMENTS.length
          ? "Every exclusive achievement bird skin is unlocked!"
          : `Complete feats to unlock ${SKIN_ACHIEVEMENTS.length} exclusive bird skins • ${stats.totalPipes.toLocaleString()} pipes cleared`;
    } else if (achTab === "mastery") {
      achProgress.textContent = `${masteryCount} / ${MASTERY_ACHIEVEMENTS.length} Mastery & Challenge Feats`;
      achTierPill.textContent = hasGC ? "★ Grand Collector" : `${masteryCount} / ${MASTERY_ACHIEVEMENTS.length} Mastery`;
      achOverviewFill.style.width = `${pct}%`;
      achOverviewMeta.textContent =
        masteryCount === MASTERY_ACHIEVEMENTS.length
          ? "Every Mastery World, Trail, Companion & Badge is unlocked!"
          : `Unlock exclusive Worlds, Trails, Companions & Prestige • ${stats.totalCoinsSpent.toLocaleString()} coins spent`;
    } else {
      achProgress.textContent = `${sanctuaryCount} / ${SANCTUARY_ACHIEVEMENTS.length} Pillar & Nest Upgrades`;
      achTierPill.textContent = hasGC
        ? "★ Grand Collector"
        : sanctuaryCount === SANCTUARY_ACHIEVEMENTS.length
          ? "MAX Sanctuary"
          : `Nest Lv. ${sanctuaryCount}`;
      achOverviewFill.style.width = `${pct}%`;
      achOverviewMeta.textContent =
        sanctuaryCount === SANCTUARY_ACHIEVEMENTS.length
          ? "Your starting sanctuary is completely maxed out!"
          : `Every feat permanently builds onto your starting pillar & nest • ${stats.totalPipes.toLocaleString()} pipes cleared`;
    }

    achList.innerHTML = "";

    listItems.forEach((ach) => {
      const unlocked = unlockedAchievements.has(ach.id);
      const prog = ach.progress(ctxData);
      const fillPct = unlocked ? 100 : Math.min(100, Math.round((prog.current / Math.max(1, prog.target)) * 100));
      const skinReward = ach.unlocksSkin ? SKIN_BY_ID[ach.unlocksSkin] : null;
      const themeReward = ach.unlocksTheme ? THEMES[ach.unlocksTheme] : null;
      const trailReward = ach.unlocksTrail ? TRAIL_BY_ID[ach.unlocksTrail] : null;
      const compReward = ach.unlocksCompanion ? COMPANION_BY_ID[ach.unlocksCompanion] : null;
      const hasCosmeticReward = Boolean(skinReward || themeReward || trailReward || compReward);

      const card = document.createElement("div");
      card.className = `ach-card${unlocked ? ` unlocked tier-${ach.tier}-card` : ""}${
        highlightedAchId === ach.id ? " is-highlighted" : ""
      }`;
      card.dataset.achId = ach.id;
      card.setAttribute("role", "listitem");

      if (skinReward || themeReward || trailReward || compReward) {
        const badgeWrap = document.createElement("div");
        badgeWrap.className = "ach-skin-badge";
        const preview = document.createElement("canvas");
        preview.className = "ach-skin-preview";
        preview.width = 52 * dpr;
        preview.height = 44 * dpr;
        const pctx = preview.getContext("2d");
        pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (skinReward) {
          drawBirdSprite(pctx, skinReward, { x: 25, y: 24, rotation: -0.06, wingPhase: 0.5, scale: 0.68, time: 0.4 });
        } else if (themeReward) {
          drawThemePreview(pctx, themeReward, 52, 44);
        } else if (trailReward) {
          drawTrailPreview(pctx, trailReward, 52, 44);
        } else if (compReward) {
          drawCompanionSprite(pctx, compReward, { x: 26, y: 23, rotation: -0.05, scale: 1.0, time: 0.5, preview: true });
        }
        badgeWrap.appendChild(preview);
        card.appendChild(badgeWrap);
      } else {
        const icon = document.createElement("div");
        icon.className = "ach-icon-badge";
        icon.textContent = ach.icon;
        icon.setAttribute("aria-hidden", "true");
        card.appendChild(icon);
      }

      const content = document.createElement("div");
      content.className = "ach-content";

      const topRow = document.createElement("div");
      topRow.className = "ach-top-row";

      const name = document.createElement("div");
      name.className = "ach-name";
      name.textContent = ach.name;
      topRow.appendChild(name);

      const badge = document.createElement("span");
      badge.className = `ach-badge-pill tier-${ach.tier}`;
      badge.textContent = unlocked ? (hasCosmeticReward || ach.prestigeBadge ? "✓ Unlocked" : "✓ Built") : `+${ach.reward} 🪙`;
      topRow.appendChild(badge);
      content.appendChild(topRow);

      const desc = document.createElement("div");
      desc.className = "ach-desc";
      desc.textContent = ach.desc;
      content.appendChild(desc);

      if (hasCosmeticReward) {
        const footer = document.createElement("div");
        footer.className = "ach-skin-footer";
        const rewardName = skinReward
          ? `Skin: ${skinReward.name}`
          : themeReward
            ? `World: ${themeReward.name}`
            : trailReward
              ? `Trail: ${trailReward.name}`
              : `Buddy: ${compReward.name}`;
        const visTag = document.createElement("div");
        visTag.className = "ach-visual-tag";
        visTag.textContent = unlocked ? `✦ ${rewardName}` : `✧ Unlocks ${rewardName}`;
        footer.appendChild(visTag);

        const canEquip =
          unlocked &&
          ((skinReward && unlockedSkins.has(skinReward.id)) ||
            (themeReward && unlockedThemes.has(themeReward.id)) ||
            (trailReward && unlockedTrails.has(trailReward.id)) ||
            (compReward && unlockedCompanions.has(compReward.id)));
        if (canEquip) {
          const isEq =
            (skinReward && equippedSkinId === skinReward.id) ||
            (themeReward && THEME_ORDER[themeIndex] === themeReward.id) ||
            (trailReward && equippedTrailId === trailReward.id) ||
            (compReward && equippedCompanionId === compReward.id);
          const eqBtn = document.createElement("button");
          eqBtn.type = "button";
          eqBtn.className = `ach-equip-btn${isEq ? " is-equipped" : ""}`;
          eqBtn.textContent = isEq ? "✓ Equipped" : "Equip";
          eqBtn.disabled = isEq;
          if (!isEq) {
            eqBtn.addEventListener("click", () => {
              if (skinReward) {
                equippedSkinId = skinReward.id;
                safeSet(STORAGE_KEY_SKIN_ID, equippedSkinId);
              } else if (themeReward) {
                themeIndex = THEME_ORDER.indexOf(themeReward.id);
                safeSet(STORAGE_KEY_THEME, themeReward.id);
              } else if (trailReward) {
                equippedTrailId = trailReward.id;
                safeSet(STORAGE_KEY_TRAIL_ID, equippedTrailId);
              } else if (compReward) {
                equippedCompanionId = compReward.id;
                safeSet(STORAGE_KEY_COMPANION_ID, equippedCompanionId);
              }
              audio.swoosh();
              renderAchievementsList();
              updateHudIcons();
            });
          }
          footer.appendChild(eqBtn);
        }
        content.appendChild(footer);
      } else {
        const visTag = document.createElement("div");
        visTag.className = "ach-visual-tag";
        visTag.textContent = `${unlocked ? "✦ Active:" : "✧ Builds:"} ${ach.visualLabel}`;
        content.appendChild(visTag);
      }

      const progRow = document.createElement("div");
      progRow.className = "ach-progress-row";

      const track = document.createElement("div");
      track.className = "ach-progress-track";
      const fill = document.createElement("div");
      fill.className = "ach-progress-fill";
      fill.style.width = `${fillPct}%`;
      track.appendChild(fill);
      progRow.appendChild(track);

      const label = document.createElement("div");
      label.className = "ach-progress-label tabular";
      label.textContent = unlocked ? "Complete" : prog.label;
      progRow.appendChild(label);

      content.appendChild(progRow);
      card.appendChild(content);
      achList.appendChild(card);
    });
  }

  function openAchievements(opts = {}) {
    const { tab = null, highlightId = null } = opts;
    if (tab === "sanctuary" || tab === "skins" || tab === "mastery") {
      achTab = tab;
    } else if (unseenMasteryAch && !unseenSanctuaryAch && !unseenSkinAch) {
      achTab = "mastery";
    } else if (unseenSkinAch && !unseenSanctuaryAch) {
      achTab = "skins";
    }
    highlightedAchId = highlightId;

    if (shopOpen) {
      shopOpen = false;
      shopOverlay.hidden = true;
    }
    if (modeOpen && modeOverlay) {
      modeOpen = false;
      modeOverlay.hidden = true;
    }
    if (!achOpen && state === "playing") {
      state = "paused";
      pausedByModal = true;
    }
    achOpen = true;
    if (achTab === "sanctuary") unseenSanctuaryAch = false;
    else if (achTab === "skins") unseenSkinAch = false;
    else if (achTab === "mastery") unseenMasteryAch = false;
    hasUnseenAchievements = unseenSanctuaryAch || unseenSkinAch || unseenMasteryAch;
    if (!hasUnseenAchievements) safeSet(STORAGE_KEY_ACH_UNSEEN, "0");
    audio.swoosh();
    renderAchievementsList();
    updateHudIcons();
    achOverlay.hidden = false;

    if (highlightId) {
      requestAnimationFrame(() => {
        const targetCard = achList.querySelector(`[data-ach-id="${highlightId}"]`);
        if (targetCard) {
          targetCard.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      });
    }
  }

  function closeAchievements() {
    if (!achOpen) return;
    achOpen = false;
    highlightedAchId = null;
    achOverlay.hidden = true;
    if (pausedByModal && state === "paused" && !shopOpen) {
      pausedByModal = false;
    }
    updateHudIcons();
    canvas.focus({ preventScroll: true });
  }

  function openShop() {
    if (shopOpen) return;
    if (achOpen) {
      achOpen = false;
      achOverlay.hidden = true;
    }
    if (modeOpen && modeOverlay) {
      modeOpen = false;
      modeOverlay.hidden = true;
    }
    if (state === "playing") {
      state = "paused";
      pausedByModal = true;
    }
    shopOpen = true;
    audio.swoosh();
    renderShopGrid();
    updateHudIcons();
    shopOverlay.hidden = false;
  }

  function closeShop() {
    if (!shopOpen) return;
    shopOpen = false;
    shopOverlay.hidden = true;
    if (pausedByModal && state === "paused" && !achOpen) {
      pausedByModal = false;
    }
    updateHudIcons();
    canvas.focus({ preventScroll: true });
  }

  function renderModesList() {
    if (!modeList) return;
    modeList.innerHTML = "";
    GAME_MODES.forEach((m) => {
      const isActive = activeModeId === m.id;
      const mb = m.id === "classic" ? bestScore : stats.modeBest[m.id] || 0;
      const card = document.createElement("button");
      card.type = "button";
      card.className = `mode-card${isActive ? " is-active" : ""}`;
      card.setAttribute("role", "listitem");

      const iconBox = document.createElement("div");
      iconBox.className = "mode-icon-box";
      iconBox.textContent = m.icon;
      iconBox.setAttribute("aria-hidden", "true");
      card.appendChild(iconBox);

      const body = document.createElement("div");
      body.className = "mode-body";

      const topRow = document.createElement("div");
      topRow.className = "mode-top-row";
      const nameEl = document.createElement("div");
      nameEl.className = "mode-name";
      nameEl.textContent = m.name;
      const payoutEl = document.createElement("span");
      payoutEl.className = "mode-payout-pill";
      payoutEl.textContent = m.badge;
      topRow.appendChild(nameEl);
      topRow.appendChild(payoutEl);
      body.appendChild(topRow);

      const descEl = document.createElement("div");
      descEl.className = "mode-desc";
      descEl.textContent = m.desc;
      body.appendChild(descEl);

      const metaRow = document.createElement("div");
      metaRow.className = "mode-meta-row tabular";
      const bestEl = document.createElement("span");
      bestEl.textContent = `Best: ${mb.toLocaleString()}`;
      const statusEl = document.createElement("span");
      statusEl.className = isActive ? "mode-active-tag" : "";
      statusEl.textContent = isActive ? "✓ Active" : "Tap to select";
      metaRow.appendChild(bestEl);
      metaRow.appendChild(statusEl);
      body.appendChild(metaRow);

      card.appendChild(body);
      card.addEventListener("click", () => {
        setActiveMode(m.id);
        audio.swoosh();
        closeModeModal();
      });
      modeList.appendChild(card);
    });
  }

  function openModeModal() {
    if (state !== "ready" && state !== "gameover") return false;
    if (!modeOverlay) return false;
    if (shopOpen) {
      shopOpen = false;
      shopOverlay.hidden = true;
    }
    if (achOpen) {
      achOpen = false;
      achOverlay.hidden = true;
    }
    modeOpen = true;
    audio.swoosh();
    renderModesList();
    updateHudIcons();
    modeOverlay.hidden = false;
    return true;
  }

  function closeModeModal() {
    if (!modeOpen) return;
    modeOpen = false;
    if (modeOverlay) modeOverlay.hidden = true;
    updateHudIcons();
    canvas.focus({ preventScroll: true });
  }

  function resetToReady(playSwoosh = true) {
    state = 'ready';
    score = 0;
    displayScore = 0;
    runCoins = 0;
    runStarCoins = 0;
    runCoinStreak = 0;
    runCenterStreak = 0;
    runCountedFlight10 = false;
    pipeCount = 0;
    isNewBest = false;
    runUnlockedAchievements = [];
    pipes = [];
    coins = [];
    particles = [];
    rings = [];
    floatTexts = [];
    trail = [];
    spawnTimer = 0.85;
    flashAlpha = 0;
    shakeTime = 0;
    cardProgress = 0;
    scorePop = 0;
    startPillar = { x: W * 0.28, active: true };
    bird = { x: W * 0.28, y: NEST_PERCH_Y, vy: 0, rotation: 0, wingPhase: 0, flapBoost: 0 };
    companionPos = { x: W * 0.28 + 26, y: NEST_PERCH_Y + 4, vy: 0, rot: 0 };
    if (playSwoosh) audio.swoosh();
    updateHudIcons();
    applyPendingUpdateIfSafe();
  }

  function spawnTakeoffBurst(x, y) {
    const skin = getSkin();
    const hasGold = hasAchievement('score_200');
    const hasFlowers = hasAchievement('score_15');
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
      const spd = 45 + Math.random() * 95;
      let color = i % 2 === 0 ? skin.wing : '#D4A373';
      if (hasGold && i % 3 === 0) color = '#FDE047';
      else if (hasFlowers && i % 4 === 1) color = '#F9A8D4';
      particles.push({
        x: x + (Math.random() - 0.5) * 26,
        y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(a) * spd - 20,
        vy: Math.sin(a) * spd,
        size: 2.5 + Math.random() * 2.8,
        color,
        life: 0.42 + Math.random() * 0.24,
        maxLife: 0.66
      });
    }
    rings.push({
      x,
      y: y + 2,
      r: 10,
      maxR: 46,
      life: 0.34,
      maxLife: 0.34,
      color: hasGold ? 'rgba(253, 224, 71, 0.7)' : 'rgba(255, 255, 255, 0.55)'
    });
  }

  function spawnFlapParticles(x, y) {
    const skin = getSkin();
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

  function spawnCoinBurst(x, y, isStar) {
    const count = isStar ? 16 : 10;
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.25;
      const spd = 60 + Math.random() * 85;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 20,
        size: 2.6 + Math.random() * 2.5,
        color: isStar ? (i % 2 === 0 ? '#38BDF8' : '#FEF08A') : i % 2 === 0 ? '#FACC15' : '#FEF9C3',
        life: 0.42 + Math.random() * 0.2,
        maxLife: 0.62
      });
    }
    rings.push({
      x,
      y,
      r: 8,
      maxR: isStar ? 54 : 38,
      life: 0.34,
      maxLife: 0.34,
      color: isStar ? 'rgba(56, 189, 248, 0.8)' : 'rgba(250, 204, 21, 0.8)'
    });
  }

  function spawnScoreBurst(x, y) {
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * 2 * i) / 12 + Math.random() * 0.25;
      const spd = 58 + Math.random() * 68;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 20,
        size: 2.5 + Math.random() * 2.2,
        color: i % 2 === 0 ? '#FEF08A' : '#FFFFFF',
        life: 0.4 + Math.random() * 0.18,
        maxLife: 0.58
      });
    }
  }

  function addCoins(amount, x, y, isStar = false) {
    totalCoins += amount;
    runCoins += amount;
    runCoinStreak += 1;
    safeSet(STORAGE_KEY_COINS, totalCoins);

    stats.totalCoinsEarned += amount;
    if (runCoinStreak > stats.bestCoinStreak) {
      stats.bestCoinStreak = runCoinStreak;
    }
    if (isStar) {
      runStarCoins += 1;
      stats.totalStarCoins += 1;
      if (runStarCoins > stats.bestRunStarCoins) {
        stats.bestRunStarCoins = runStarCoins;
      }
    }
    if (runCoins > stats.bestRunCoins) {
      stats.bestRunCoins = runCoins;
    }
    if (runCoins > (stats.bestModeRunCoins[activeModeId] || 0)) {
      stats.bestModeRunCoins[activeModeId] = runCoins;
    }
    saveStats();

    audio.coin(isStar);
    spawnCoinBurst(x, y, isStar);
    floatTexts.push({
      x,
      y: y - 16,
      text: `+${amount} 🪙`,
      color: isStar ? '#7DD3FC' : '#FDE047',
      life: 0.78,
      maxLife: 0.78
    });
    updateHudIcons();
    pulseCoinHud();
    evaluateAchievements();
  }

  function hitTestLogicalBtn(lx, ly, rect) {
    return lx >= rect.x && lx <= rect.x + rect.w && ly >= rect.y && ly <= rect.y + rect.h;
  }

  function handleCanvasTap(clientX, clientY) {
    if (isModalOpen()) return;

    if (state === 'gameover') {
      if (elapsed - gameOverTime <= 0.36) return;
      if (typeof clientX === 'number' && typeof clientY === 'number') {
        const rect = canvas.getBoundingClientRect();
        const lx = ((clientX - rect.left) / rect.width) * W;
        const ly = ((clientY - rect.top) / rect.height) * H;
        if (goModeBtn.w > 0 && hitTestLogicalBtn(lx, ly, goModeBtn)) {
          if (typeof openModeModal === 'function') openModeModal();
          return;
        }
        if (hitTestLogicalBtn(lx, ly, goShopBtn)) {
          openShop();
          return;
        }
      }
      resetToReady(true);
      return;
    }

    flap();
  }

  function flap() {
    if (isModalOpen()) return;
    if (state === 'paused') {
      togglePause();
      return;
    }

    const mode = getMode();
    let launchedFromNest = false;
    if (state === 'ready') {
      state = 'playing';
      launchedFromNest = true;
      updateHudIcons();
    }

    if (state === 'playing') {
      bird.vy = mode.flapVelocity;
      bird.rotation = -0.42;
      bird.flapBoost = 1;
      audio.flap();
      if (launchedFromNest) {
        spawnTakeoffBurst(startPillar.x, NEST_PERCH_Y + 6);
      } else {
        spawnFlapParticles(bird.x, bird.y);
      }
    } else if (state === 'gameover') {
      if (elapsed - gameOverTime > 0.36) {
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
    const ownedList = THEME_ORDER.filter((id) => unlockedThemes.has(id));
    if (ownedList.length === 0) return;
    const currentId = THEME_ORDER[themeIndex];
    const pos = ownedList.indexOf(currentId);
    const nextId = ownedList[(pos + 1) % ownedList.length];
    themeIndex = THEME_ORDER.indexOf(nextId);
    safeSet(STORAGE_KEY_THEME, nextId);
    audio.swoosh();
    updateHudIcons();
    if (shopOpen && shopTab === 'themes') renderShopGrid();
  }

  function triggerHit(hitGroundDirectly) {
    if (state !== 'playing') return;
    audio.hit();
    flashAlpha = 0.75;
    shakeTime = 0.24;

    const skin = getSkin();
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

    if (score > (stats.modeBest[activeModeId] || 0)) {
      stats.modeBest[activeModeId] = score;
      isNewBest = true;
      saveStats();
    }
    if (activeModeId === 'classic' && score > bestScore) {
      bestScore = score;
      isNewBest = true;
      safeSet(STORAGE_KEY_BEST, bestScore);
    }
    evaluateAchievements();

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
    const mode = getMode();
    const gap = mode.pipeGap;
    pipeCount += 1;
    const minTop = mode.oscillateAmp > 0 ? 116 : 98;
    const maxTop = PLAY_H - gap - (mode.oscillateAmp > 0 ? 116 : 98);
    const baseTopH = Math.round(minTop + Math.random() * Math.max(20, maxTop - minTop));
    const pipeX = W + 36;
    const pipeObj = {
      x: pipeX,
      topH: baseTopH,
      baseTopH,
      gap,
      oscAmp: mode.oscillateAmp || 0,
      oscSpeed: mode.oscillateSpeed || 0,
      oscPhase: Math.random() * Math.PI * 2,
      scored: false
    };
    pipes.push(pipeObj);

    const isStarCoin = pipeCount % mode.starEvery === 0;
    if (mode.doubleCoins) {
      // Coin Rush: 1 coin inside the gap (Star every 3rd pipe) + 1 bonus Gold Coin arc between pipes
      const gapCoinY = baseTopH + gap * (0.36 + Math.random() * 0.28);
      coins.push({
        x: pipeX + PIPE_WIDTH / 2,
        y: gapCoinY,
        baseY: gapCoinY,
        value: isStarCoin ? mode.starValue : mode.goldValue,
        isStar: isStarCoin,
        phase: Math.random() * Math.PI * 2,
        collected: false
      });
      const arcCoinY = Math.max(120, Math.min(PLAY_H - 120, baseTopH + gap * 0.5 + (Math.random() - 0.5) * 95));
      coins.push({
        x: pipeX + PIPE_WIDTH + 68,
        y: arcCoinY,
        baseY: arcCoinY,
        value: mode.goldValue,
        isStar: false,
        phase: Math.random() * Math.PI * 2,
        collected: false
      });
      return;
    }

    const inGap = isStarCoin || Math.random() < 0.65;
    const coinX = inGap ? pipeX + PIPE_WIDTH / 2 : pipeX + PIPE_WIDTH + 72;
    const relOffset = 0.34 + Math.random() * 0.32;
    const coinY = inGap
      ? baseTopH + gap * relOffset
      : Math.max(120, Math.min(PLAY_H - 120, baseTopH + gap * 0.5 + (Math.random() - 0.5) * 110));

    coins.push({
      x: coinX,
      y: coinY,
      baseY: coinY,
      pipeRef: inGap && pipeObj.oscAmp > 0 ? pipeObj : null,
      pipeRelOffset: relOffset,
      value: isStarCoin ? mode.starValue : mode.goldValue,
      isStar: isStarCoin,
      phase: Math.random() * Math.PI * 2,
      collected: false
    });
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
    const mode = getMode();
    const speed = mode.pipeSpeed;

    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dt * 3.0);
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
    if (scorePop > 0) scorePop = Math.max(0, scorePop - dt * 4.5);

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

    if (state === 'ready') {
      // Gentle living sky while firmly perched on the home pillar & nest
      cloudScroll = (cloudScroll + PIPE_SPEED * 0.06 * dt) % 540;
      startPillar.x = W * 0.28;
      startPillar.active = true;
      bird.y = NEST_PERCH_Y + Math.sin(elapsed * 3.1) * 1.6;
      bird.rotation = Math.sin(elapsed * 1.9) * 0.045;
      // Cozy resting wing with an occasional happy ruffle
      const ruffle = Math.sin(elapsed * 1.35) > 0.86 ? Math.sin(elapsed * 26) * 0.55 : 0;
      bird.wingPhase = -0.35 + ruffle;
      companionPos.x = startPillar.x + 27;
      companionPos.y = NEST_PERCH_Y + 3 + Math.sin(elapsed * 3.8 + 1.2) * 2.2;
      companionPos.rot = Math.sin(elapsed * 2.4) * 0.06;
      return;
    }

    if (state === 'playing') {
      groundScroll = (groundScroll + speed * dt) % 48;
      cloudScroll = (cloudScroll + speed * 0.1 * dt) % 540;
      mountainScroll = (mountainScroll + speed * 0.16 * dt) % 540;
      cityScroll = (cityScroll + speed * 0.24 * dt) % SKYLINE_SPAN;
      hillScroll = (hillScroll + speed * 0.42 * dt) % 540;

      if (startPillar.active) {
        startPillar.x -= speed * dt;
        if (startPillar.x < -160) {
          startPillar.active = false;
        }
      }

      bird.vy = Math.min(bird.vy + mode.gravity * dt, mode.maxFallSpeed);
      bird.y += bird.vy * dt;

      if (bird.y < BIRD_RADIUS + 4) {
        bird.y = BIRD_RADIUS + 4;
        if (bird.vy < 0) bird.vy = 0;
      }

      if (bird.vy < 160) {
        bird.rotation = Math.max(-0.42, bird.rotation - 4.8 * dt);
      } else {
        const fallRatio = Math.min(1, (bird.vy - 160) / (mode.maxFallSpeed - 160));
        const targetRot = -0.42 + fallRatio * (Math.PI / 2 + 0.42);
        bird.rotation += (targetRot - bird.rotation) * Math.min(1, dt * 11);
      }

      bird.flapBoost = Math.max(0, bird.flapBoost - dt * 3.5);
      bird.wingPhase += dt * (11 + bird.flapBoost * 18);

      // Spring-damped purely cosmetic companion follow (zero hitbox impact)
      const targetCompX = bird.x - 36;
      const targetCompY = Math.max(24, Math.min(PLAY_H - 24, bird.y - 10 + Math.sin(elapsed * 5.2) * 5));
      const prevCompY = companionPos.y;
      companionPos.x += (targetCompX - companionPos.x) * Math.min(1, dt * 7.5);
      companionPos.y += (targetCompY - companionPos.y) * Math.min(1, dt * 7.5);
      companionPos.rot = Math.max(-0.35, Math.min(0.45, ((companionPos.y - prevCompY) / Math.max(dt, 0.008)) * 0.0014));

      trail.push({ x: bird.x - 10, y: bird.y + 2 });
      for (let i = 0; i < trail.length; i++) {
        trail[i].x -= speed * dt;
      }
      if (trail.length > 20) trail.shift();

      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnPipe();
        spawnTimer = mode.spawnInterval;
      }

      // Update moving pipes first so attached gap coins track cleanly
      for (let i = 0; i < pipes.length; i++) {
        const pipe = pipes[i];
        if (pipe.oscAmp > 0) {
          const rawTop = pipe.baseTopH + Math.sin(elapsed * pipe.oscSpeed + pipe.oscPhase) * pipe.oscAmp;
          pipe.topH = Math.max(88, Math.min(PLAY_H - pipe.gap - 88, rawTop));
        }
      }

      // Update & collect floating coins (with subtle close-range magnetism)
      for (let i = coins.length - 1; i >= 0; i--) {
        const c = coins[i];
        c.x -= speed * dt;
        if (c.pipeRef) {
          c.baseY = c.pipeRef.topH + c.pipeRef.gap * c.pipeRelOffset;
        }
        c.y = c.baseY + Math.sin(elapsed * 4.2 + c.phase) * 6;

        const dx = bird.x - c.x;
        const dy = bird.y - c.y;
        const dist = Math.hypot(dx, dy);

        if (dist < 56 && dist > 1) {
          c.pipeRef = null;
          c.x += (dx / dist) * 240 * dt;
          c.baseY += (dy / dist) * 240 * dt;
          c.y = c.baseY;
        }

        if (dist < BIRD_RADIUS + 16) {
          addCoins(c.value, c.x, c.y, c.isStar);
          coins.splice(i, 1);
          continue;
        }

        if (!c.missed && c.x < bird.x - 64) {
          c.missed = true;
          runCoinStreak = 0;
        }

        if (c.x < -30) coins.splice(i, 1);
      }

      for (let i = pipes.length - 1; i >= 0; i--) {
        const pipe = pipes[i];
        pipe.x -= speed * dt;

        const pipeGap = pipe.gap || PIPE_GAP;
        const bottomY = pipe.topH + pipeGap;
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

        // Measure minimum pipe-edge clearance while horizontally inside the pipe for Close Call tracking
        if (
          bird.x + BIRD_RADIUS >= pipe.x - PIPE_CAP_OVERHANG &&
          bird.x - BIRD_RADIUS <= pipe.x + PIPE_WIDTH + PIPE_CAP_OVERHANG
        ) {
          const topClear = bird.y - BIRD_RADIUS - pipe.topH;
          const botClear = bottomY - (bird.y + BIRD_RADIUS);
          const clearance = Math.min(topClear, botClear);
          if (pipe.minClearance === undefined || clearance < pipe.minClearance) {
            pipe.minClearance = clearance;
          }
        } else if (!pipe.closeChecked && pipe.scored && pipe.x + PIPE_WIDTH + PIPE_CAP_OVERHANG < bird.x - BIRD_RADIUS) {
          pipe.closeChecked = true;
          if (pipe.minClearance !== undefined && pipe.minClearance >= 0 && pipe.minClearance <= 16) {
            stats.totalCloseCalls += 1;
            saveStats();
            floatTexts.push({
              x: bird.x - 4,
              y: bird.y - 44,
              text: 'CLOSE!',
              color: '#67E8F9',
              life: 0.72,
              maxLife: 0.72
            });
            evaluateAchievements();
          }
        }

        if (!pipe.scored && pipe.x + PIPE_WIDTH / 2 < bird.x) {
          pipe.scored = true;
          score += 1;
          scorePop = 1;
          stats.totalPipes += 1;

          if (score >= 10 && !runCountedFlight10) {
            runCountedFlight10 = true;
            stats.flightsOver10 += 1;
          }

          const gapCenterY = pipe.topH + pipeGap / 2;
          const isCenterPass = Math.abs(bird.y - gapCenterY) <= 32;
          if (isCenterPass) {
            runCenterStreak += 1;
            if (runCenterStreak > stats.bestCenterStreak) {
              stats.bestCenterStreak = runCenterStreak;
            }
          } else {
            runCenterStreak = 0;
          }

          const activeThemeKey = THEME_ORDER[themeIndex];
          if (score > (stats.themeBest[activeThemeKey] || 0)) {
            stats.themeBest[activeThemeKey] = score;
          }
          if (score > (stats.modeBest[activeModeId] || 0)) {
            stats.modeBest[activeModeId] = score;
            isNewBest = true;
          }
          saveStats();
          if (activeModeId === 'classic' && score > bestScore) {
            bestScore = score;
            isNewBest = true;
            safeSet(STORAGE_KEY_BEST, bestScore);
          }
          const displayBest =
            activeModeId === 'classic' ? Math.max(bestScore, score) : Math.max(stats.modeBest[activeModeId] || 0, score);
          hudBestVal.textContent = String(displayBest);

          audio.score();
          spawnScoreBurst(bird.x + 10, bird.y - 12);
          floatTexts.push({
            x: bird.x + 8,
            y: bird.y - 30,
            text: isCenterPass && runCenterStreak >= 3 ? '+1 ✦' : '+1',
            color: isCenterPass && runCenterStreak >= 3 ? '#7DD3FC' : '#FFFFFF',
            life: 0.65,
            maxLife: 0.65
          });
          evaluateAchievements();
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
      bird.vy = Math.min(bird.vy + mode.gravity * 1.15 * dt, mode.maxFallSpeed * 1.15);
      bird.y += bird.vy * dt;
      bird.rotation = Math.min(Math.PI / 2, bird.rotation + 8 * dt);
      companionPos.y = Math.max(24, companionPos.y - 68 * dt);
      companionPos.rot = -0.25;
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

  // --- WORLD RENDERING ---

  function drawSky(theme) {
    const grad = ctx.createLinearGradient(0, 0, 0, PLAY_H);
    grad.addColorStop(0, theme.sky[0]);
    grad.addColorStop(0.42, theme.sky[1]);
    grad.addColorStop(0.78, theme.sky[2]);
    grad.addColorStop(1, theme.sky[3]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, PLAY_H);

    if (theme.aurora) {
      const cols = theme.auroraColors || ['rgba(45, 212, 191, 0)', 'rgba(45, 212, 191, 0.16)', 'rgba(139, 92, 246, 0.14)'];
      ctx.save();
      const aGrad = ctx.createLinearGradient(0, 80, 0, 275);
      aGrad.addColorStop(0, cols[0]);
      aGrad.addColorStop(0.38, cols[1]);
      aGrad.addColorStop(0.72, cols[2]);
      aGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = aGrad;
      ctx.beginPath();
      ctx.moveTo(0, 150);
      for (let x = 0; x <= W; x += 24) {
        const y = 135 + Math.sin(x * 0.014 + elapsed * 0.8) * 28 + Math.cos(x * 0.008 - elapsed * 0.4) * 16;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, 275);
      ctx.lineTo(0, 275);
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

    if (theme.celestial.ringed) {
      // Back half of planetary ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.3);
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.45)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.95, r * 0.46, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (theme.celestial.sliced) {
      // Synthwave sliced retro horizon sun
      ctx.save();
      const sunGrad = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
      sunGrad.addColorStop(0, '#FEF08A');
      sunGrad.addColorStop(0.5, '#FB7185');
      sunGrad.addColorStop(1, '#DB2777');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx, cy, r + 1, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = theme.sky[2];
      for (let i = 0; i < 5; i++) {
        const sliceY = cy + 4 + i * 8.5;
        const sliceH = 1.8 + i * 0.75;
        ctx.fillRect(cx - r - 2, sliceY, r * 2 + 4, sliceH);
      }
      ctx.restore();
    } else if (theme.celestial.ringed) {
      const pGrad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.15, cx, cy, r);
      pGrad.addColorStop(0, '#FAF5FF');
      pGrad.addColorStop(0.55, '#C084FC');
      pGrad.addColorStop(1, '#4C1D95');
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      // Front half of planetary ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.3);
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.95, r * 0.46, 0, 0, Math.PI);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.6)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.68, r * 0.36, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
    } else if (theme.celestial.blackHole) {
      // Event Horizon black hole with luminous violet-cyan accretion disk
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.24);
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.72)';
      ctx.shadowColor = '#A855F7';
      ctx.shadowBlur = 16;
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 2.15, r * 0.52, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#020108';
      ctx.strokeStyle = '#67E8F9';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.24);
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.9)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 2.15, r * 0.52, 0, 0, Math.PI);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(244, 114, 182, 0.75)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.75, r * 0.36, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
    } else {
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

    if (theme.stormFlash) {
      const boltCycle = elapsed % 5.4;
      if (boltCycle < 0.16) {
        const intensity = Math.sin((boltCycle / 0.16) * Math.PI) * 0.16;
        ctx.fillStyle = `rgba(186, 230, 253, ${intensity.toFixed(3)})`;
        ctx.fillRect(0, 0, W, PLAY_H);
      }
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
            ctx.quadraticCurveTo(
              ox + prev[0],
              PLAY_H - baseOffset - prev[1],
              (ox + prev[0] + px) * 0.5,
              (PLAY_H - baseOffset - prev[1] + py) * 0.5
            );
          }
        });
        ctx.lineTo(ox + span, PLAY_H - baseOffset - peaks[0][1]);
        ctx.lineTo(ox + span, PLAY_H);
        ctx.closePath();
        ctx.fill();
      }
    };
    ctx.globalAlpha = 0.55;
    drawRidge(theme.mountainFar, 78, [[0, 72], [90, 148], [195, 86], [305, 168], [420, 102], [540, 72]], 0.85);
    ctx.globalAlpha = 0.75;
    drawRidge(theme.mountainNear, 54, [[0, 58], [115, 118], [235, 62], [365, 128], [465, 76], [540, 58]], 1.15);
    ctx.globalAlpha = 1;
  }

  function drawModernSkyline(theme) {
    const style = theme.skylineStyle || 'city';
    for (let rep = 0; rep <= 1; rep++) {
      const ox = rep * SKYLINE_SPAN - cityScroll;
      SKYLINE.forEach((b, idx) => {
        const bx = ox + b.x;
        const by = PLAY_H - b.h;
        const baseFill = idx % 2 === 0 ? theme.cityFar : theme.cityNear;
        ctx.fillStyle = baseFill;
        ctx.beginPath();
        ctx.roundRect(bx, by, b.w, b.h + 10, [6, 6, 0, 0]);
        ctx.fill();

        if (style === 'pagoda' && idx % 2 === 0) {
          // Graceful upturned pagoda roof eaves
          ctx.fillStyle = baseFill;
          ctx.beginPath();
          ctx.moveTo(bx - 7, by + 3);
          ctx.quadraticCurveTo(bx + b.w * 0.5, by - 12, bx + b.w + 7, by + 3);
          ctx.lineTo(bx + b.w + 2, by + 6);
          ctx.lineTo(bx - 2, by + 6);
          ctx.closePath();
          ctx.fill();
        } else if (style === 'spire' && idx % 2 === 0) {
          // Celestial tapered spire tip
          ctx.fillStyle = baseFill;
          ctx.beginPath();
          ctx.moveTo(bx + 4, by + 2);
          ctx.lineTo(bx + b.w * 0.5, by - 22);
          ctx.lineTo(bx + b.w - 4, by + 2);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = 'rgba(254, 240, 138, 0.75)';
          ctx.beginPath();
          ctx.arc(bx + b.w * 0.5, by - 22, 1.8, 0, Math.PI * 2);
          ctx.fill();
        } else if (style === 'cyber') {
          // Glowing neon rooftop trim
          ctx.fillStyle = idx % 2 === 0 ? 'rgba(34, 211, 238, 0.75)' : 'rgba(244, 114, 182, 0.75)';
          ctx.fillRect(bx + 2, by + 1, b.w - 4, 2.5);
        } else if (style === 'temple' && idx % 2 === 0) {
          // Stepped jungle ziggurat tiers
          ctx.fillStyle = baseFill;
          ctx.fillRect(bx + 4, by - 9, b.w - 8, 10);
          ctx.fillRect(bx + 9, by - 16, Math.max(8, b.w - 18), 8);
        } else if (style === 'atlantis' && idx % 2 === 0) {
          // Sunken coral-glass dome atop tower
          ctx.fillStyle = 'rgba(103, 232, 249, 0.35)';
          ctx.beginPath();
          ctx.arc(bx + b.w * 0.5, by + 2, b.w * 0.44, Math.PI, Math.PI * 2);
          ctx.fill();
        } else if (style === 'cavern') {
          // Jagged amethyst crystal spire peaks
          ctx.fillStyle = baseFill;
          ctx.beginPath();
          ctx.moveTo(bx + 2, by + 2);
          ctx.lineTo(bx + b.w * 0.5, by - 18);
          ctx.lineTo(bx + b.w - 2, by + 2);
          ctx.closePath();
          ctx.fill();
        } else if (style === 'clockwork' && idx % 2 === 0) {
          // Clocktower dial face + spire needle
          ctx.fillStyle = 'rgba(253, 224, 71, 0.5)';
          ctx.beginPath();
          ctx.arc(bx + b.w * 0.5, by + 14, Math.min(9, b.w * 0.28), 0, Math.PI * 2);
          ctx.fill();
        } else if (style === 'acropolis' && idx % 2 === 0) {
          // Classical triangular marble pediment roof
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.moveTo(bx - 3, by + 2);
          ctx.lineTo(bx + b.w * 0.5, by - 12);
          ctx.lineTo(bx + b.w + 3, by + 2);
          ctx.closePath();
          ctx.fill();
        } else if (style === 'candy' && idx % 2 === 0) {
          // Frosted ice-cream turret swirl
          ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
          ctx.beginPath();
          ctx.arc(bx + b.w * 0.5, by, b.w * 0.42, Math.PI, Math.PI * 2);
          ctx.fill();
        } else if (style === 'storm' && idx % 2 === 0) {
          // Lightning conductor rod with glowing tip
          ctx.strokeStyle = 'rgba(125, 211, 252, 0.8)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(bx + b.w * 0.5, by);
          ctx.lineTo(bx + b.w * 0.5, by - 18);
          ctx.stroke();
          ctx.fillStyle = '#E0F2FE';
          ctx.beginPath();
          ctx.arc(bx + b.w * 0.5, by - 18, 2.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (style === 'void' && idx % 2 === 0) {
          // Floating fractured monolith cap
          ctx.fillStyle = 'rgba(168, 85, 247, 0.55)';
          ctx.fillRect(bx + 5, by - 14 + Math.sin(elapsed * 2 + idx) * 2.5, b.w - 10, 7);
        }

        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.fillRect(bx + 2, by + 4, 4, b.h - 20);
        ctx.fillStyle = style === 'cyber' && idx % 3 === 1 ? 'rgba(244, 114, 182, 0.75)' : theme.cityWindow;
        for (let wy = by + 12; wy < PLAY_H - 42; wy += 13) {
          for (let wx = bx + 7; wx < bx + b.w - 9; wx += 9) {
            if ((wx + wy + idx * 3) % 4 !== 0) ctx.fillRect(wx, wy, 5, 5);
          }
        }
      });
    }
    const mist = ctx.createLinearGradient(0, PLAY_H - 72, 0, PLAY_H);
    mist.addColorStop(0, 'rgba(255,255,255,0)');
    mist.addColorStop(1, theme.lighting === 'dark' ? 'rgba(15, 23, 42, 0.35)' : 'rgba(254, 243, 199, 0.25)');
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
        ctx.lineTo(x, PLAY_H - baseH - Math.sin(t) * amp - Math.sin(t * 2.2) * (amp * 0.35));
      }
      ctx.lineTo(W, PLAY_H);
      ctx.closePath();
      ctx.fill();
    };
    drawWave(theme.hillBack, 14, 34, 0);
    drawWave(theme.hillFront, 10, 17, 160);
  }

  function drawMotes(theme) {
    const style = theme.moteStyle || 'default';
    MOTES.forEach((m, idx) => {
      let y = m.y + Math.sin(elapsed * 2 + m.phase) * 10;
      const alpha = 0.35 + 0.5 * Math.sin(elapsed * 2.6 + m.phase);
      ctx.save();
      ctx.globalAlpha = Math.max(0.14, alpha);

      if (style === 'petals') {
        // Gently drifting & tumbling sakura blossom petals
        y = ((m.y + elapsed * (14 + (idx % 3) * 5)) % (PLAY_H - 40)) + 20;
        const swayX = m.x + Math.sin(elapsed * 2.2 + m.phase) * 12;
        ctx.translate(swayX, y);
        ctx.rotate(elapsed * 1.4 + m.phase);
        ctx.fillStyle = idx % 2 === 0 ? '#FCE7F3' : '#F9A8D4';
        ctx.beginPath();
        ctx.ellipse(0, 0, m.r * 1.85, m.r * 0.95, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (style === 'snow') {
        y = ((m.y + elapsed * (20 + (idx % 4) * 6)) % (PLAY_H - 20)) + 10;
        const swayX = m.x + Math.sin(elapsed * 1.8 + m.phase) * 10;
        ctx.fillStyle = theme.moteColor;
        ctx.beginPath();
        ctx.arc(swayX, y, m.r * 1.05, 0, Math.PI * 2);
        ctx.fill();
      } else if (style === 'embers') {
        // Glowing volcanic sparks rising upward
        const spanH = PLAY_H - 40;
        y = PLAY_H - 20 - ((m.y + elapsed * (26 + (idx % 4) * 9)) % spanH);
        const swayX = m.x + Math.sin(elapsed * 3.4 + m.phase) * 9;
        ctx.shadowColor = '#F97316';
        ctx.shadowBlur = 8;
        ctx.fillStyle = idx % 2 === 0 ? '#FEF08A' : '#FB923C';
        ctx.beginPath();
        ctx.arc(swayX, y, m.r * 0.95, 0, Math.PI * 2);
        ctx.fill();
      } else if (style === 'cyber') {
        // Floating neon cyan & magenta holo diamonds
        ctx.translate(m.x, y);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = idx % 2 === 0 ? '#22D3EE' : '#F472B6';
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 6;
        const s = m.r * 1.5;
        ctx.fillRect(-s / 2, -s / 2, s, s);
      } else if (style === 'stardust' || style === 'sugar') {
        // Twinkling 4-point astral or sugar star glints
        const r = m.r * 1.9;
        ctx.translate(m.x, y);
        ctx.fillStyle = style === 'sugar' ? (idx % 2 === 0 ? '#FEF08A' : '#F9A8D4') : idx % 2 === 0 ? '#FEF08A' : '#E9D5FF';
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.quadraticCurveTo(0, 0, r, 0);
        ctx.quadraticCurveTo(0, 0, 0, r);
        ctx.quadraticCurveTo(0, 0, -r, 0);
        ctx.quadraticCurveTo(0, 0, 0, -r);
        ctx.closePath();
        ctx.fill();
      } else if (style === 'fireflies') {
        ctx.shadowColor = '#FDE047';
        ctx.shadowBlur = 8;
        ctx.fillStyle = idx % 2 === 0 ? '#FEF08A' : '#86EFAC';
        ctx.beginPath();
        ctx.arc(m.x + Math.sin(elapsed * 2.5 + m.phase) * 14, y, m.r * 1.15, 0, Math.PI * 2);
        ctx.fill();
      } else if (style === 'bubbles') {
        const spanH = PLAY_H - 40;
        y = PLAY_H - 20 - ((m.y + elapsed * (18 + (idx % 4) * 7)) % spanH);
        const bx = m.x + Math.sin(elapsed * 2.4 + m.phase) * 8;
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(bx, y, m.r * 1.6, 0, Math.PI * 2);
        ctx.stroke();
      } else if (style === 'prism') {
        ctx.translate(m.x, y);
        ctx.rotate(elapsed * 1.2 + m.phase);
        ctx.fillStyle = idx % 2 === 0 ? '#F5D0FE' : '#67E8F9';
        ctx.beginPath();
        ctx.moveTo(0, -m.r * 2);
        ctx.lineTo(m.r * 1.1, 0);
        ctx.lineTo(0, m.r * 2);
        ctx.lineTo(-m.r * 1.1, 0);
        ctx.closePath();
        ctx.fill();
      } else if (style === 'steam') {
        const spanH = PLAY_H - 40;
        y = PLAY_H - 20 - ((m.y + elapsed * (16 + (idx % 3) * 6)) % spanH);
        ctx.fillStyle = 'rgba(254, 243, 199, 0.45)';
        ctx.beginPath();
        ctx.arc(m.x, y, m.r * 2.1, 0, Math.PI * 2);
        ctx.fill();
      } else if (style === 'feathers') {
        y = ((m.y + elapsed * (12 + (idx % 3) * 4)) % (PLAY_H - 40)) + 20;
        ctx.translate(m.x + Math.sin(elapsed * 1.9 + m.phase) * 14, y);
        ctx.rotate(Math.sin(elapsed * 1.5 + m.phase) * 0.6);
        ctx.fillStyle = idx % 2 === 0 ? '#FEF9C3' : '#FFFFFF';
        ctx.beginPath();
        ctx.ellipse(0, 0, m.r * 2.2, m.r * 0.75, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (style === 'rain') {
        y = ((m.y + elapsed * 140) % (PLAY_H - 20)) + 10;
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.72)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(m.x, y);
        ctx.lineTo(m.x - 4, y + 11);
        ctx.stroke();
      } else if (style === 'void_dust') {
        ctx.shadowColor = '#A855F7';
        ctx.shadowBlur = 7;
        ctx.fillStyle = idx % 2 === 0 ? '#C084FC' : '#67E8F9';
        ctx.beginPath();
        ctx.arc(m.x, y, m.r * 1.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = theme.moteColor;
        ctx.beginPath();
        ctx.arc(m.x, y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    });
  }

  function drawCoins() {
    coins.forEach((c) => {
      const spin = 0.42 + 0.58 * Math.abs(Math.cos(elapsed * 4.2 + c.phase));
      const r = c.isStar ? 16 : 13.5;

      ctx.save();
      ctx.translate(c.x, c.y);

      // Soft ambient coin halo
      const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 2.1);
      halo.addColorStop(0, c.isStar ? 'rgba(56, 189, 248, 0.5)' : 'rgba(250, 204, 21, 0.45)');
      halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, r * 2.1, 0, Math.PI * 2);
      ctx.fill();

      // 3D spinning coin body
      ctx.scale(spin, 1);
      const grad = ctx.createLinearGradient(-r, -r, r, r);
      if (c.isStar) {
        grad.addColorStop(0, '#E0F2FE');
        grad.addColorStop(0.45, '#38BDF8');
        grad.addColorStop(1, '#1D4ED8');
      } else {
        grad.addColorStop(0, '#FEF9C3');
        grad.addColorStop(0.48, '#FACC15');
        grad.addColorStop(1, '#CA8A04');
      }

      ctx.fillStyle = grad;
      ctx.strokeStyle = c.isStar ? '#BAE6FD' : '#FEF08A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner embossed emblem
      ctx.fillStyle = c.isStar ? '#FFFFFF' : '#FFFBEB';
      ctx.font = `900 ${c.isStar ? 14 : 12}px -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(c.isStar ? '★' : '$', 0, 1);

      ctx.restore();
    });
  }

  function drawModernPipeRect(x, y, w, h, radius, theme, isCap, isTopCap = false) {
    if (h <= 0) return;
    const style = theme.pipeStyle || 'classic';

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

    // Specular cylinder highlight
    ctx.fillStyle = style === 'obsidian' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.roundRect(x + w * 0.2, y + 2, w * 0.1, Math.max(0, h - 4), 4);
    ctx.fill();

    // Signature per-world pipe architecture details
    if (style === 'lacquer') {
      // Sakura Shrine: Brushed gold torii collar inlay
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
      ctx.clip();
      const goldBand = ctx.createLinearGradient(x, 0, x + w, 0);
      goldBand.addColorStop(0, '#92400E');
      goldBand.addColorStop(0.28, '#FEF08A');
      goldBand.addColorStop(0.55, '#EAB308');
      goldBand.addColorStop(1, '#78350F');
      ctx.fillStyle = goldBand;
      if (isCap) {
        ctx.fillRect(x, y + h * 0.5 - 3, w, 6);
        ctx.fillStyle = 'rgba(69, 10, 10, 0.45)';
        ctx.fillRect(x, y + h * 0.5 - 4.2, w, 1.2);
        ctx.fillRect(x, y + h * 0.5 + 3, w, 1.2);
      } else {
        ctx.fillRect(x + w * 0.5 - 1.5, y, 3, h);
      }
      ctx.restore();
    } else if (style === 'ice') {
      // Glacier Aurora: Crystalline diagonal frost facets
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
      ctx.clip();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
      for (let fy = y - 24; fy < y + h + 24; fy += 38) {
        ctx.beginPath();
        ctx.moveTo(x - 6, fy + 16);
        ctx.lineTo(x + w + 6, fy - 12);
        ctx.lineTo(x + w + 6, fy - 2);
        ctx.lineTo(x - 6, fy + 26);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Subtle crystalline icicle tips beneath the upper pipe cap
      if (isCap && isTopCap) {
        ctx.save();
        ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
        const tips = [
          [0.18, 6],
          [0.44, 8.5],
          [0.72, 6.5],
          [0.86, 4.5]
        ];
        tips.forEach(([frac, len]) => {
          const ix = x + w * frac;
          ctx.beginPath();
          ctx.moveTo(ix - 3.2, y + h - 0.5);
          ctx.lineTo(ix + 3.2, y + h - 0.5);
          ctx.lineTo(ix, y + h + len);
          ctx.closePath();
          ctx.fill();
        });
        ctx.restore();
      }
    } else if (style === 'obsidian') {
      // Magma Caldera: Glowing volcanic lava veins etched into dark basalt
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
      ctx.clip();
      const lavaPulse = 0.72 + 0.28 * Math.sin(elapsed * 3.2 + x * 0.03);
      ctx.strokeStyle = `rgba(251, 146, 60, ${lavaPulse.toFixed(2)})`;
      ctx.shadowColor = '#F97316';
      ctx.shadowBlur = 8;
      ctx.lineWidth = isCap ? 2.2 : 1.9;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (isCap) {
        ctx.beginPath();
        ctx.moveTo(x + 8, y + h * 0.5);
        ctx.lineTo(x + w * 0.36, y + h * 0.34);
        ctx.lineTo(x + w * 0.64, y + h * 0.66);
        ctx.lineTo(x + w - 8, y + h * 0.46);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(x + w * 0.38, y);
        for (let ly = y + 26; ly < y + h + 26; ly += 32) {
          const lx = x + w * ((Math.floor(ly / 32) % 2 === 0) ? 0.66 : 0.32);
          ctx.lineTo(lx, ly);
        }
        ctx.stroke();
      }
      ctx.restore();
    } else if (style === 'cyber') {
      // Cyber Metropolis: Neon cyan rails & magenta energy cap vents
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
      ctx.clip();
      if (isCap) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
        ctx.beginPath();
        ctx.roundRect(x + 9, y + h * 0.5 - 4.5, w - 18, 9, 4.5);
        ctx.fill();
        ctx.fillStyle = '#F472B6';
        ctx.shadowColor = '#EC4899';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.roundRect(x + 12, y + h * 0.5 - 2, w - 24, 4, 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(34, 211, 238, 0.85)';
        ctx.shadowColor = '#22D3EE';
        ctx.shadowBlur = 8;
        ctx.fillRect(x + 7, y, 2.6, h);
        ctx.fillRect(x + w - 9.6, y, 2.6, h);
      }
      ctx.restore();
    } else if (style === 'astral') {
      // Astral Nebula: Starforged gold pinstripes & inlaid celestial cap star
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
      ctx.clip();
      if (isCap) {
        ctx.fillStyle = 'rgba(254, 240, 138, 0.22)';
        ctx.fillRect(x, y + 3, w, 2);
        ctx.fillRect(x, y + h - 5, w, 2);
        // 4-point glowing star crest in center of cap
        const sx = x + w / 2;
        const sy = y + h / 2;
        ctx.fillStyle = '#FEF08A';
        ctx.shadowColor = '#FACC15';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 7);
        ctx.quadraticCurveTo(sx, sy, sx + 7, sy);
        ctx.quadraticCurveTo(sx, sy, sx, sy + 7);
        ctx.quadraticCurveTo(sx, sy, sx - 7, sy);
        ctx.quadraticCurveTo(sx, sy, sx, sy - 7);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(254, 240, 138, 0.32)';
        ctx.fillRect(x + 9, y, 1.8, h);
        ctx.fillRect(x + w - 10.8, y, 1.8, h);
      }
      ctx.restore();
    } else if (style === 'bamboo') {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
      ctx.clip();
      ctx.fillStyle = 'rgba(20, 83, 45, 0.55)';
      for (let ny = y + 24; ny < y + h; ny += 34) {
        ctx.fillRect(x, ny, w, 3);
        ctx.fillStyle = 'rgba(187, 247, 208, 0.5)';
        ctx.fillRect(x, ny + 3, w, 1.5);
        ctx.fillStyle = 'rgba(20, 83, 45, 0.55)';
      }
      if (isCap) {
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(x + 4, y + h * 0.5 - 1.5, w - 8, 3);
      }
      ctx.restore();
    } else if (style === 'coral_marble') {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
      ctx.clip();
      if (isCap) {
        ctx.fillStyle = 'rgba(251, 113, 133, 0.75)';
        ctx.fillRect(x, y + 3, w, 4);
        ctx.fillStyle = 'rgba(254, 240, 138, 0.65)';
        ctx.fillRect(x, y + h - 6, w, 2.5);
      } else {
        ctx.fillStyle = 'rgba(8, 51, 68, 0.18)';
        for (let fx = x + 10; fx < x + w - 8; fx += 12) {
          ctx.fillRect(fx, y, 4, h);
        }
      }
      ctx.restore();
    } else if (style === 'crystal') {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
      ctx.clip();
      ctx.strokeStyle = 'rgba(245, 208, 254, 0.62)';
      ctx.lineWidth = 1.3;
      for (let fy = y + 10; fy < y + h; fy += 28) {
        ctx.beginPath();
        ctx.moveTo(x + 4, fy);
        ctx.lineTo(x + w * 0.5, fy + 14);
        ctx.lineTo(x + w - 4, fy);
        ctx.stroke();
      }
      ctx.restore();
    } else if (style === 'brass') {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
      ctx.clip();
      ctx.fillStyle = 'rgba(69, 26, 3, 0.55)';
      if (isCap) {
        ctx.fillRect(x, y + h * 0.5 - 2, w, 4);
        for (let rx = x + 10; rx < x + w - 8; rx += 14) {
          ctx.fillStyle = '#FDE68A';
          ctx.beginPath();
          ctx.arc(rx, y + h * 0.5, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        for (let ry = y + 18; ry < y + h; ry += 28) {
          ctx.fillStyle = '#FDE68A';
          ctx.beginPath();
          ctx.arc(x + 9, ry, 2, 0, Math.PI * 2);
          ctx.arc(x + w - 9, ry, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    } else if (style === 'olympus') {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
      ctx.clip();
      if (isCap) {
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(x, y + 3, w, 3.5);
        ctx.fillRect(x, y + h - 6.5, w, 3.5);
      } else {
        ctx.fillStyle = 'rgba(100, 116, 139, 0.22)';
        for (let fx = x + 8; fx < x + w - 6; fx += 10) {
          ctx.fillRect(fx, y, 4, h);
        }
      }
      ctx.restore();
    } else if (style === 'candy') {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
      ctx.clip();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 7;
      for (let sy = y - w; sy < y + h + w; sy += 24) {
        ctx.beginPath();
        ctx.moveTo(x - 6, sy);
        ctx.lineTo(x + w + 6, sy + 22);
        ctx.stroke();
      }
      ctx.restore();
    } else if (style === 'stormsteel') {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
      ctx.clip();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)';
      ctx.shadowColor = '#38BDF8';
      ctx.shadowBlur = 8;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.5, y);
      for (let ly = y + 18; ly < y + h + 18; ly += 22) {
        ctx.lineTo(x + w * (Math.floor(ly / 22) % 2 === 0 ? 0.65 : 0.35), ly);
      }
      ctx.stroke();
      ctx.restore();
    } else if (style === 'singularity') {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
      ctx.clip();
      ctx.fillStyle = 'rgba(103, 232, 249, 0.85)';
      ctx.shadowColor = '#A855F7';
      ctx.shadowBlur = 10;
      ctx.fillRect(x + 6, y, 2.2, h);
      ctx.fillRect(x + w - 8.2, y, 2.2, h);
      if (isCap) {
        ctx.fillStyle = '#E879F9';
        ctx.beginPath();
        ctx.arc(x + w / 2, y + h / 2, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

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
      const bottomY = pipe.topH + (pipe.gap || PIPE_GAP);

      drawModernPipeRect(pipe.x, -12, PIPE_WIDTH, pipe.topH - PIPE_CAP_HEIGHT + 16, 0, theme, false, false);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.fillRect(pipe.x, pipe.topH - PIPE_CAP_HEIGHT - 6, PIPE_WIDTH, 7);
      drawModernPipeRect(capX, pipe.topH - PIPE_CAP_HEIGHT, capW, PIPE_CAP_HEIGHT, 9, theme, true, true);

      drawModernPipeRect(pipe.x, bottomY + PIPE_CAP_HEIGHT - 4, PIPE_WIDTH, PLAY_H - (bottomY + PIPE_CAP_HEIGHT) + 8, 0, theme, false, false);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.fillRect(pipe.x, bottomY + PIPE_CAP_HEIGHT, PIPE_WIDTH, 9);
      drawModernPipeRect(capX, bottomY, capW, PIPE_CAP_HEIGHT, 9, theme, true, false);
    });
  }

  function drawGround(theme) {
    const turfGrad = ctx.createLinearGradient(0, PLAY_H, 0, PLAY_H + 26);
    turfGrad.addColorStop(0, theme.grassTop);
    turfGrad.addColorStop(0.55, theme.grassMid);
    turfGrad.addColorStop(1, theme.grassDeep);
    ctx.fillStyle = turfGrad;
    ctx.fillRect(0, PLAY_H, W, 24);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.fillRect(0, PLAY_H, W, 2.5);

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

    const soilGrad = ctx.createLinearGradient(0, PLAY_H + 24, 0, H);
    soilGrad.addColorStop(0, theme.soilTop);
    soilGrad.addColorStop(1, theme.soilBottom);
    ctx.fillStyle = soilGrad;
    ctx.fillRect(0, PLAY_H + 24, W, GROUND_H - 24);

    const lipShadow = ctx.createLinearGradient(0, PLAY_H + 24, 0, PLAY_H + 38);
    lipShadow.addColorStop(0, 'rgba(0, 0, 0, 0.22)');
    lipShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = lipShadow;
    ctx.fillRect(0, PLAY_H + 24, W, 14);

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

  // --- PROGRESSIVE STARTING PILLAR & NEST SANCTUARY ---

  function drawWildflower(x, y, petalColor, size, sway) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(sway);
    ctx.strokeStyle = '#15803D';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(sway * 5, -size * 1.4, 0, -size * 2.5);
    ctx.stroke();

    ctx.translate(0, -size * 2.6);
    ctx.fillStyle = petalColor;
    for (let i = 0; i < 5; i++) {
      const a = (Math.PI * 2 * i) / 5;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * size * 0.72, Math.sin(a) * size * 0.72, size * 0.56, size * 0.36, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawStoneWing(px, topY, side, gilded, isNight) {
    ctx.save();
    ctx.translate(px + side * 26, topY + 28);
    ctx.scale(side, 1);

    const feathers = [
      { rx: 32, ry: 7.5, x: 18, y: -12, rot: -0.34 },
      { rx: 28, ry: 6.8, x: 16, y: 0, rot: -0.14 },
      { rx: 23, ry: 6.2, x: 13, y: 11, rot: 0.08 },
      { rx: 17, ry: 5.2, x: 9, y: 20, rot: 0.28 }
    ];

    feathers.forEach((f, idx) => {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);
      const grad = ctx.createLinearGradient(-f.rx, -f.ry, f.rx, f.ry);
      if (gilded) {
        grad.addColorStop(0, isNight ? '#E2E8F0' : '#FFFBEB');
        grad.addColorStop(0.55, isNight ? '#CBD5E1' : '#FDE68A');
        grad.addColorStop(1, '#CA8A04');
      } else {
        grad.addColorStop(0, isNight ? '#CBD5E1' : '#F8FAFC');
        grad.addColorStop(0.6, isNight ? '#94A3B8' : '#E2E8F0');
        grad.addColorStop(1, isNight ? '#475569' : '#94A3B8');
      }
      ctx.fillStyle = grad;
      ctx.strokeStyle = gilded ? 'rgba(254, 240, 138, 0.75)' : 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(0, 0, f.rx, f.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Feather spine highlight
      ctx.strokeStyle = idx === 0 && gilded ? 'rgba(255, 255, 255, 0.65)' : 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-f.rx * 0.65, 0);
      ctx.lineTo(f.rx * 0.7, 0);
      ctx.stroke();
      ctx.restore();
    });

    ctx.restore();
  }

  function drawStarlightLantern(px, topY, side, isNight, isSunset) {
    const bracketX = px + side * 34;
    const hookX = px + side * 52;
    const bracketY = topY + 22;
    const sway = Math.sin(elapsed * 2.0 + side * 1.1) * 0.09;

    ctx.save();
    // Wrought-gold scroll bracket
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bracketX, bracketY + 12);
    ctx.quadraticCurveTo(bracketX + side * 8, bracketY - 4, hookX, bracketY + 4);
    ctx.stroke();

    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(bracketX, bracketY + 10);
    ctx.quadraticCurveTo(bracketX + side * 8, bracketY - 5, hookX, bracketY + 3);
    ctx.stroke();

    // Hanging lantern body
    ctx.translate(hookX, bracketY + 4);
    ctx.rotate(sway);

    // Chain
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 10);
    ctx.stroke();

    // Warm radiant starlight halo
    const glowR = isNight ? 36 : isSunset ? 30 : 22;
    const glowAlpha = isNight ? 0.55 : isSunset ? 0.44 : 0.28;
    const pulse = 0.88 + 0.12 * Math.sin(elapsed * 3.8 + side);
    const halo = ctx.createRadialGradient(0, 20, 2, 0, 20, glowR * pulse);
    halo.addColorStop(0, `rgba(254, 240, 138, ${glowAlpha.toFixed(2)})`);
    halo.addColorStop(0.5, `rgba(56, 189, 248, ${(glowAlpha * 0.42).toFixed(2)})`);
    halo.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 20, glowR * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Cap & base
    ctx.fillStyle = '#B45309';
    ctx.beginPath();
    ctx.moveTo(-7, 13);
    ctx.lineTo(0, 8);
    ctx.lineTo(7, 13);
    ctx.closePath();
    ctx.fill();

    // Glowing lantern glass
    const glassGrad = ctx.createRadialGradient(0, 19, 1, 0, 20, 9);
    glassGrad.addColorStop(0, '#FFFFFF');
    glassGrad.addColorStop(0.55, '#FEF08A');
    glassGrad.addColorStop(1, '#38BDF8');
    ctx.fillStyle = glassGrad;
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-6, 13, 12, 13, 3);
    ctx.fill();
    ctx.stroke();

    // Lantern finial
    ctx.fillStyle = '#B45309';
    ctx.beginPath();
    ctx.moveTo(-5, 26);
    ctx.lineTo(5, 26);
    ctx.lineTo(0, 31);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  function drawStartSanctuaryBack(theme) {
    if (!startPillar.active) return;

    const px = startPillar.x;
    const topY = PILLAR_TOP_Y;
    const groundY = PLAY_H;
    const isNight = theme.lighting === 'dark';
    const isSunset = theme.lighting === 'dusk';

    const hasMeadow = hasAchievement('score_15');
    const hasSpire = hasAchievement('score_50');
    const hasIvy = hasAchievement('score_100');
    const hasGold = hasAchievement('score_200');
    const hasBanner = hasAchievement('score_300');
    const hasArch = hasAchievement('score_500');
    const hasCitadel = hasAchievement('score_750');
    const hasApex = hasAchievement('score_1000');
    const hasEggs = hasAchievement('pipes_250');
    const hasWings = hasAchievement('pipes_1000');
    const hasObelisks = hasAchievement('pipes_5000');
    const hasHoard = hasAchievement('run_coins_75');
    const hasVault = hasAchievement('run_coins_150');
    const hasMidas = hasAchievement('run_coins_300');
    const hasLanterns = hasAchievement('star_coins_25');
    const hasConstellation = hasAchievement('star_coins_100');
    const hasShootingStar = hasAchievement('run_stars_25');
    const hasSolstice = hasAchievement('all_themes');
    const hasRealmGems = hasAchievement('world_master');
    const hasRunes = hasAchievement('pipes_10000');
    const hasSkyIslands = hasAchievement('pipes_25000');
    const hasWindChimes = hasAchievement('close_calls_75');
    const hasPlinthPrism = hasAchievement('center_streak_15');
    const hasGoldGarland = hasAchievement('coin_streak_25');
    const hasCrescentMoon = hasAchievement('star_coins_250');
    const hasMilkyWay = hasAchievement('star_coins_500');
    const hasBonsai = hasAchievement('flights_100');
    const hasPhoenixPlumes = hasAchievement('skins_30');
    const hasAstrolabe = hasAchievement('worlds_10');

    ctx.save();

    // 00A. GALAXY KEEPER (500 Star Coins): Shimmering Milky Way veil behind Sanctuary
    if (hasMilkyWay) {
      ctx.save();
      const mwGrad = ctx.createRadialGradient(px, topY - 75, 14, px, topY - 50, 140);
      mwGrad.addColorStop(0, isNight ? 'rgba(192, 132, 252, 0.24)' : 'rgba(192, 132, 252, 0.16)');
      mwGrad.addColorStop(0.55, 'rgba(56, 189, 248, 0.12)');
      mwGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = mwGrad;
      ctx.beginPath();
      ctx.ellipse(px, topY - 62, 135, 62, -0.22, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 10; i++) {
        const sx = px - 86 + i * 19;
        const sy = topY - 40 - i * 4.5 + Math.sin(elapsed * 2 + i) * 3;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.85)' : 'rgba(245, 208, 254, 0.8)';
        ctx.beginPath();
        ctx.arc(sx, sy, 1.3 + (i % 2) * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 00B. LEGEND OF THE WIND (25,000 Total Pipes): Twin floating miniature sky-islands behind Sanctuary
    if (hasSkyIslands) {
      [
        { ox: -78, oy: -64, w: 30, phase: 0 },
        { ox: 82, oy: -78, w: 26, phase: 2.1 }
      ].forEach((isl) => {
        const iy = topY + isl.oy + Math.sin(elapsed * 1.4 + isl.phase) * 4.5;
        const ix = px + isl.ox;
        ctx.save();
        ctx.fillStyle = isNight ? '#334155' : '#78716C';
        ctx.beginPath();
        ctx.moveTo(ix - isl.w * 0.5, iy);
        ctx.lineTo(ix + isl.w * 0.5, iy);
        ctx.lineTo(ix + isl.w * 0.16, iy + 16);
        ctx.lineTo(ix - isl.w * 0.1, iy + 12);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#34D399';
        ctx.beginPath();
        ctx.ellipse(ix, iy, isl.w * 0.52, 4.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }

    // 00C. ATLAS MASTER (10 Worlds 100+): Golden Celestial Astrolabe Ring encircling pillar
    if (hasAstrolabe) {
      ctx.save();
      ctx.translate(px, topY + 62);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, 62, 18, Math.sin(elapsed * 0.5) * 0.12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.45)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(0, 0, 56, 14, -Math.sin(elapsed * 0.5) * 0.14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 00D. NEBULA SHEPHERD (250 Star Coins): Orbiting miniature crescent moon above Sanctuary arch
    if (hasCrescentMoon) {
      const mAng = elapsed * 0.85;
      const mx = px + Math.cos(mAng) * 56;
      const my = topY - 108 + Math.sin(mAng) * 14;
      ctx.save();
      ctx.shadowColor = '#FEF08A';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#FEF9C3';
      ctx.beginPath();
      ctx.arc(mx, my, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = theme.sky[1];
      ctx.beginPath();
      ctx.arc(mx + 2.6, my - 1.5, 5.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 00E. GRAND AVIARY (30 Skins): Iridescent phoenix tail plumes fanning behind nest
    if (hasPhoenixPlumes) {
      ctx.save();
      for (let i = -3; i <= 3; i++) {
        const ang = i * 0.24 + Math.sin(elapsed * 2.2 + i) * 0.04;
        ctx.save();
        ctx.translate(px, topY - 10);
        ctx.rotate(ang);
        const pg = ctx.createLinearGradient(0, 0, 0, -48);
        pg.addColorStop(0, 'rgba(249, 115, 22, 0.72)');
        pg.addColorStop(0.6, 'rgba(250, 204, 21, 0.75)');
        pg.addColorStop(1, 'rgba(103, 232, 249, 0.85)');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.ellipse(0, -28, 4.5, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // 0A. SOLAR CITADEL (Score 750): Radiant Golden Sunbeams descending onto Sanctuary
    if (hasCitadel) {
      ctx.save();
      const beamAlpha = isNight ? 0.14 : 0.19;
      const beamGrad = ctx.createLinearGradient(px + 90, topY - 170, px - 20, groundY);
      beamGrad.addColorStop(0, `rgba(254, 240, 138, ${beamAlpha})`);
      beamGrad.addColorStop(0.55, `rgba(253, 224, 71, ${(beamAlpha * 0.55).toFixed(2)})`);
      beamGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(px + 18, topY - 175);
      ctx.lineTo(px + 82, topY - 175);
      ctx.lineTo(px + 20, groundY);
      ctx.lineTo(px - 68, groundY);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(px + 94, topY - 175);
      ctx.lineTo(px + 124, topY - 175);
      ctx.lineTo(px + 66, groundY);
      ctx.lineTo(px + 34, groundY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 0B. SHOOTING STAR (25 Star Coins in One Run): Occasional Shooting Star streaking behind Sanctuary
    if (hasShootingStar) {
      const cycle = elapsed % 4.6;
      if (cycle < 1.15) {
        const p = cycle / 1.15;
        const sx = px + 110 - p * 230;
        const sy = topY - 135 + p * 68;
        const fade = Math.sin(p * Math.PI);
        ctx.save();
        const tail = ctx.createLinearGradient(sx, sy, sx + 56, sy - 17);
        tail.addColorStop(0, `rgba(255, 255, 255, ${(0.95 * fade).toFixed(2)})`);
        tail.addColorStop(0.4, `rgba(125, 211, 252, ${(0.65 * fade).toFixed(2)})`);
        tail.addColorStop(1, 'rgba(125, 211, 252, 0)');
        ctx.strokeStyle = tail;
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + 56, sy - 17);
        ctx.stroke();

        ctx.fillStyle = `rgba(255, 255, 255, ${fade.toFixed(2)})`;
        ctx.shadowColor = '#7DD3FC';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(sx, sy, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 0C. CONSTELLATION WARDEN (100 Star Coins): Twinkling Winged Bird Constellation Overhead
    if (hasConstellation) {
      ctx.save();
      const stars = [
        [px - 58, topY - 102],
        [px - 34, topY - 118],
        [px - 10, topY - 110],
        [px + 12, topY - 122],
        [px + 38, topY - 116],
        [px + 60, topY - 98],
        [px + 6, topY - 96]
      ];
      const edges = [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 4],
        [4, 5],
        [2, 6],
        [6, 3]
      ];
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.34)';
      ctx.lineWidth = 1.1;
      edges.forEach(([a, b]) => {
        ctx.beginPath();
        ctx.moveTo(stars[a][0], stars[a][1]);
        ctx.lineTo(stars[b][0], stars[b][1]);
        ctx.stroke();
      });
      stars.forEach(([sx, sy], idx) => {
        const tw = 0.55 + 0.45 * Math.sin(elapsed * 3.4 + idx * 1.3);
        ctx.fillStyle = `rgba(248, 250, 252, ${tw.toFixed(2)})`;
        ctx.shadowColor = '#7DD3FC';
        ctx.shadowBlur = 7;
        ctx.beginPath();
        ctx.arc(sx, sy, idx === 3 ? 2.6 : 1.9, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    // 1. MYTHIC ASCENSION (Score 500): Celestial Sanctuary Arch & Orbiting Stardust behind Nest
    if (hasArch) {
      ctx.save();
      const archCy = topY - 12;
      const archGrad = ctx.createRadialGradient(px, archCy - 24, 14, px, archCy - 24, 92);
      archGrad.addColorStop(0, 'rgba(254, 240, 138, 0.34)');
      archGrad.addColorStop(0.55, 'rgba(192, 132, 252, 0.16)');
      archGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = archGrad;
      ctx.beginPath();
      ctx.arc(px, archCy - 24, 92, 0, Math.PI * 2);
      ctx.fill();

      // Outer luminous arch
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
      ctx.shadowColor = 'rgba(250, 204, 21, 0.7)';
      ctx.shadowBlur = 14;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(px, archCy + 8, 60, 82, 0, Math.PI * 1.06, Math.PI * 1.94);
      ctx.stroke();

      // Inner delicate filigree arc
      ctx.shadowBlur = 6;
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.65)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(px, archCy + 8, 51, 72, 0, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();

      // Orbiting starlight motes along the celestial arch
      ctx.shadowBlur = 10;
      for (let i = 0; i < 7; i++) {
        const frac = (i / 6 + ((elapsed * 0.08) % 1)) % 1;
        const angle = Math.PI * (1.06 + frac * 0.88);
        const sx = px + Math.cos(angle) * 60;
        const sy = archCy + 8 + Math.sin(angle) * 82;
        const twinkle = 0.55 + 0.45 * Math.sin(elapsed * 4.5 + i * 1.7);
        ctx.fillStyle = i % 2 === 0 ? `rgba(254, 249, 195, ${twinkle.toFixed(2)})` : `rgba(125, 211, 252, ${twinkle.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, i % 2 === 0 ? 2.8 : 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 1B. IMMORTAL APEX (Score 1,000): Levitating Prismatic Diamond Crest crowning the Arch
    if (hasApex) {
      ctx.save();
      const dx = px;
      const dy = topY - 94 + Math.sin(elapsed * 2.8) * 3.8;
      const hue = (elapsed * 45) % 360;

      const dAura = ctx.createRadialGradient(dx, dy, 3, dx, dy, 28);
      dAura.addColorStop(0, `hsla(${hue}, 95%, 82%, 0.72)`);
      dAura.addColorStop(0.55, `hsla(${(hue + 60) % 360}, 90%, 72%, 0.25)`);
      dAura.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = dAura;
      ctx.beginPath();
      ctx.arc(dx, dy, 28, 0, Math.PI * 2);
      ctx.fill();

      // Faceted diamond geometry
      const dGrad = ctx.createLinearGradient(dx - 11, dy - 14, dx + 11, dy + 14);
      dGrad.addColorStop(0, '#FFFFFF');
      dGrad.addColorStop(0.45, `hsl(${hue}, 95%, 78%)`);
      dGrad.addColorStop(1, `hsl(${(hue + 70) % 360}, 85%, 62%)`);
      ctx.fillStyle = dGrad;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(dx, dy - 14);
      ctx.lineTo(dx + 11, dy - 2);
      ctx.lineTo(dx, dy + 14);
      ctx.lineTo(dx - 11, dy - 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner facet lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(dx - 11, dy - 2);
      ctx.lineTo(dx + 11, dy - 2);
      ctx.moveTo(dx, dy - 14);
      ctx.lineTo(dx - 4, dy - 2);
      ctx.lineTo(dx, dy + 14);
      ctx.moveTo(dx, dy - 14);
      ctx.lineTo(dx + 4, dy - 2);
      ctx.lineTo(dx, dy + 14);
      ctx.stroke();
      ctx.restore();
    }

    // 1C. REALM CONQUEROR (100+ in 5 Worlds): Back half of 5 Orbiting Elemental Gems
    if (hasRealmGems) {
      const realmColors = ['#38BDF8', '#F472B6', '#BAE6FD', '#FB923C', '#C084FC'];
      const orbitY = topY + 70;
      realmColors.forEach((col, i) => {
        const a = elapsed * 1.15 + (i * Math.PI * 2) / realmColors.length;
        if (Math.sin(a) >= 0) return; // Front half drawn in drawStartSanctuaryFront
        const gx = px + Math.cos(a) * 52;
        const gy = orbitY + Math.sin(a) * 14;
        ctx.save();
        ctx.fillStyle = col;
        ctx.shadowColor = col;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(gx, gy, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }

    // 2. WINGED MONUMENT (1,000 Pipes): Sculpted Marble & Gold Wings flanking Capital
    if (hasWings) {
      drawStoneWing(px, topY, -1, hasGold, isNight);
      drawStoneWing(px, topY, 1, hasGold, isNight);
    }

    // 2B. ETERNAL ODYSSEY (5,000 Pipes): Twin Glowing Sentinel Obelisks flanking Base
    if (hasObelisks) {
      [-1, 1].forEach((side) => {
        const ox = px + side * 66;
        const obH = 58;
        const obW = 14;
        ctx.save();
        const obGrad = ctx.createLinearGradient(ox - obW / 2, 0, ox + obW / 2, 0);
        obGrad.addColorStop(0, isNight ? '#334155' : '#94A3B8');
        obGrad.addColorStop(0.35, isNight ? '#CBD5E1' : '#F8FAFC');
        obGrad.addColorStop(1, isNight ? '#1E293B' : '#64748B');
        ctx.fillStyle = obGrad;
        ctx.beginPath();
        ctx.moveTo(ox - obW / 2, groundY + 2);
        ctx.lineTo(ox - obW * 0.34, groundY - obH + 12);
        ctx.lineTo(ox, groundY - obH);
        ctx.lineTo(ox + obW * 0.34, groundY - obH + 12);
        ctx.lineTo(ox + obW / 2, groundY + 2);
        ctx.closePath();
        ctx.fill();

        // Gold collar + glowing crystal tip
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(ox - obW * 0.36, groundY - obH + 14, obW * 0.72, 2.5);
        const pulse = 0.65 + 0.35 * Math.sin(elapsed * 3.5 + side);
        ctx.fillStyle = `rgba(125, 211, 252, ${pulse.toFixed(2)})`;
        ctx.shadowColor = '#38BDF8';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(ox, groundY - obH - 2);
        ctx.lineTo(ox + 4, groundY - obH + 9);
        ctx.lineTo(ox - 4, groundY - obH + 9);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });
    }

    // 3. STARLIGHT KEEPER (25 Star Coins): Twin Hanging Starlight Lanterns
    if (hasLanterns) {
      drawStarlightLantern(px, topY, -1, isNight, isSunset);
      drawStarlightLantern(px, topY, 1, isNight, isSunset);
    }

    // 4. PILLAR SHAFT, CAPITAL & PLINTH (evolves with Score 50 Spire & Score 200 Gilded Marble)
    const shaftW = hasSpire ? 54 : 48;
    const shaftX = px - shaftW / 2;
    const shaftTop = topY + 18;
    const shaftH = groundY - shaftTop + 4;

    // Ground contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.beginPath();
    ctx.ellipse(px, groundY + 4, hasSpire ? 48 : 36, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stone / marble palette adapted to sky lighting
    let stLight, stMid, stDark, stRim;
    if (hasGold) {
      stLight = isNight ? '#E2E8F0' : isSunset ? '#FFF1E6' : '#FFFDF7';
      stMid = isNight ? '#94A3B8' : isSunset ? '#E7CFC8' : '#ECE7DC';
      stDark = isNight ? '#475569' : isSunset ? '#9D7B7C' : '#B7AD9B';
      stRim = 'rgba(254, 240, 138, 0.65)';
    } else if (hasSpire) {
      stLight = isNight ? '#CBD5E1' : isSunset ? '#EBD5CE' : '#F5F5F4';
      stMid = isNight ? '#64748B' : isSunset ? '#B79796' : '#D6D3D1';
      stDark = isNight ? '#334155' : isSunset ? '#755B60' : '#A8A29E';
      stRim = 'rgba(255, 255, 255, 0.42)';
    } else {
      stLight = isNight ? '#94A3B8' : isSunset ? '#C8ABA6' : '#E7E0D2';
      stMid = isNight ? '#475569' : isSunset ? '#8E7172' : '#C6B9A3';
      stDark = isNight ? '#1E293B' : isSunset ? '#58434A' : '#8C7E68';
      stRim = 'rgba(255, 255, 255, 0.28)';
    }

    const shaftGrad = ctx.createLinearGradient(shaftX, 0, shaftX + shaftW, 0);
    shaftGrad.addColorStop(0, stDark);
    shaftGrad.addColorStop(0.22, stLight);
    shaftGrad.addColorStop(0.55, stMid);
    shaftGrad.addColorStop(1, stDark);
    ctx.fillStyle = shaftGrad;
    ctx.fillRect(shaftX, shaftTop, shaftW, shaftH);

    // Subtle stone texture or classical fluting
    if (hasSpire) {
      // 4 carved architectural flutes down the marble shaft
      const fluteCount = 4;
      const flutePad = 7;
      const fluteStep = (shaftW - flutePad * 2) / fluteCount;
      for (let i = 0; i < fluteCount; i++) {
        const fx = shaftX + flutePad + i * fluteStep + 2;
        const fw = fluteStep - 4;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
        ctx.beginPath();
        ctx.roundRect(fx, shaftTop + 14, fw, shaftH - 36, 4);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.fillRect(fx + 1.5, shaftTop + 16, 1.5, shaftH - 40);
      }

      // Stepped classical pedestal plinth at base
      const plinth1W = 68;
      const plinth2W = 84;
      const drawStoneBand = (bw, by, bh, radius) => {
        const g = ctx.createLinearGradient(px - bw / 2, 0, px + bw / 2, 0);
        g.addColorStop(0, stDark);
        g.addColorStop(0.24, stLight);
        g.addColorStop(0.6, stMid);
        g.addColorStop(1, stDark);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(px - bw / 2, by, bw, bh, radius);
        ctx.fill();
        ctx.strokeStyle = stRim;
        ctx.lineWidth = 1;
        ctx.stroke();
      };
      drawStoneBand(plinth1W, groundY - 24, 12, [4, 4, 0, 0]);
      drawStoneBand(plinth2W, groundY - 12, 14, [5, 5, 2, 2]);
    } else {
      // Rustic stone block mortar lines on the starter pillar
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)';
      ctx.lineWidth = 1.2;
      for (let my = shaftTop + 34; my < groundY - 10; my += 36) {
        ctx.beginPath();
        ctx.moveTo(shaftX + 1, my);
        ctx.lineTo(shaftX + shaftW - 1, my);
        ctx.stroke();
      }
      // Simple stone base collar
      ctx.fillStyle = stMid;
      ctx.beginPath();
      ctx.roundRect(px - 32, groundY - 10, 64, 12, [4, 4, 2, 2]);
      ctx.fill();
    }

    // Shadow under capital
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.fillRect(shaftX, shaftTop, shaftW, 7);

    // Pillar Capital / Ledge supporting the nest
    const capW = hasSpire ? 78 : 66;
    const capH = hasSpire ? 20 : 17;
    const capX = px - capW / 2;
    const capGrad = ctx.createLinearGradient(capX, 0, capX + capW, 0);
    capGrad.addColorStop(0, stDark);
    capGrad.addColorStop(0.22, stLight);
    capGrad.addColorStop(0.58, stMid);
    capGrad.addColorStop(1, stDark);
    ctx.fillStyle = capGrad;
    ctx.beginPath();
    ctx.roundRect(capX, topY, capW, capH, 6);
    ctx.fill();
    ctx.strokeStyle = stRim;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Sculpted neck molding under capital if Marble Spire unlocked
    if (hasSpire) {
      ctx.fillStyle = stLight;
      ctx.beginPath();
      ctx.roundRect(px - 31, topY + capH - 1, 62, 6, 3);
      ctx.fill();
    }

    // 5. GILDED SOVEREIGN (Score 200): Brushed Metallic Gold Inlays on Capital & Base
    if (hasGold) {
      const goldGrad = ctx.createLinearGradient(capX, 0, capX + capW, 0);
      goldGrad.addColorStop(0, '#A16207');
      goldGrad.addColorStop(0.25, '#FEF08A');
      goldGrad.addColorStop(0.55, '#EAB308');
      goldGrad.addColorStop(0.82, '#FEF9C3');
      goldGrad.addColorStop(1, '#854D0E');

      // Top gold lip & lower capital trim
      ctx.fillStyle = goldGrad;
      ctx.beginPath();
      ctx.roundRect(capX + 2, topY + 2, capW - 4, 4, 2);
      ctx.roundRect(px - 30, topY + capH, 60, 4, 2);
      ctx.roundRect(px - 33, groundY - 25, 66, 3.5, 1.5);
      ctx.fill();
    }

    // 6. VERDANT CLIMB (Score 100): Spiraling Emerald Ivy Vines & Tiny Blossoms
    if (hasIvy) {
      ctx.save();
      ctx.strokeStyle = isNight ? '#10B981' : '#16A34A';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px - shaftW / 2 + 4, groundY - 16);
      ctx.bezierCurveTo(px + shaftW * 0.45, groundY - 72, px - shaftW * 0.45, groundY - 134, px + shaftW * 0.36, topY + 40);
      ctx.stroke();

      const vineNodes = [
        { x: px - 14, y: groundY - 38, a: -0.6, bloom: false },
        { x: px + 6, y: groundY - 68, a: 0.5, bloom: true },
        { x: px + 14, y: groundY - 96, a: 0.8, bloom: false },
        { x: px - 8, y: groundY - 126, a: -0.7, bloom: true },
        { x: px - 14, y: groundY - 156, a: -0.4, bloom: false },
        { x: px + 5, y: groundY - 184, a: 0.6, bloom: true },
        { x: px + 16, y: topY + 44, a: 0.4, bloom: false }
      ];
      vineNodes.forEach((n, idx) => {
        ctx.save();
        ctx.translate(n.x, n.y);
        ctx.rotate(n.a + Math.sin(elapsed * 2.2 + idx) * 0.05);
        ctx.fillStyle = idx % 2 === 0 ? '#22C55E' : '#34D399';
        ctx.beginPath();
        ctx.ellipse(5, 0, 6.2, 3.4, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#15803D';
        ctx.beginPath();
        ctx.ellipse(-4, 2, 4.8, 2.7, -0.4, 0, Math.PI * 2);
        ctx.fill();
        if (n.bloom) {
          ctx.fillStyle = idx % 3 === 1 ? '#F9A8D4' : '#FEF08A';
          ctx.beginPath();
          ctx.arc(2, -3, 3.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(2, -3, 1.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });
      ctx.restore();
    }

    // 7. SKY EMPRESS (Score 300): Swaying Royal Crimson & Gold Tapestry Banner
    if (hasBanner) {
      ctx.save();
      const bTop = topY + capH + 6;
      const bW = 32;
      const bH = 114;
      const sway = Math.sin(elapsed * 2.3) * 4.2;

      // Hanging gold rod
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.roundRect(px - bW / 2 - 4, bTop - 2, bW + 8, 4, 2);
      ctx.fill();

      // Banner shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.beginPath();
      ctx.moveTo(px - bW / 2 + 2, bTop + 2);
      ctx.lineTo(px + bW / 2 + 2, bTop + 2);
      ctx.quadraticCurveTo(px + bW / 2 + sway * 0.55 + 2, bTop + bH * 0.55, px + bW / 2 + sway + 2, bTop + bH + 2);
      ctx.lineTo(px + sway * 0.8 + 2, bTop + bH - 16);
      ctx.lineTo(px - bW / 2 + sway + 2, bTop + bH + 2);
      ctx.quadraticCurveTo(px - bW / 2 + sway * 0.55 + 2, bTop + bH * 0.55, px - bW / 2 + 2, bTop + 2);
      ctx.closePath();
      ctx.fill();

      // Royal velvet crimson gradient
      const banGrad = ctx.createLinearGradient(px - bW / 2, bTop, px + bW / 2, bTop + bH);
      banGrad.addColorStop(0, '#E11D48');
      banGrad.addColorStop(0.55, '#BE123C');
      banGrad.addColorStop(1, '#881337');
      ctx.fillStyle = banGrad;
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px - bW / 2, bTop);
      ctx.lineTo(px + bW / 2, bTop);
      ctx.quadraticCurveTo(px + bW / 2 + sway * 0.55, bTop + bH * 0.55, px + bW / 2 + sway, bTop + bH);
      ctx.lineTo(px + sway * 0.8, bTop + bH - 16);
      ctx.lineTo(px - bW / 2 + sway, bTop + bH);
      ctx.quadraticCurveTo(px - bW / 2 + sway * 0.55, bTop + bH * 0.55, px - bW / 2, bTop);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Embroidered golden star & crown emblem on the tapestry
      const emX = px + sway * 0.4;
      const emY = bTop + 44;
      ctx.fillStyle = '#FEF08A';
      ctx.font = '800 15px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', emX, emY);

      ctx.strokeStyle = 'rgba(254, 240, 138, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(emX - 7, emY + 14);
      ctx.lineTo(emX, emY + 21);
      ctx.lineTo(emX + 7, emY + 14);
      ctx.stroke();
      ctx.restore();
    }

    // 7B. SOLAR CITADEL (Score 750): Floating Golden Rune Ring encircling Pillar Shaft
    if (hasCitadel) {
      ctx.save();
      const ringY = topY + 150 + Math.sin(elapsed * 2.1) * 3;
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
      ctx.shadowColor = '#FACC15';
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(px, ringY, 42, 9.5, 0, 0.08 * Math.PI, 0.92 * Math.PI);
      ctx.stroke();
      ctx.restore();
    }

    // 8. SOLSTICE FLYER (All 3 Themes): Embedded Glowing Sun-Moon Crystal Medallion on Capital
    if (hasSolstice) {
      ctx.save();
      const mx = px;
      const my = topY + capH * 0.52;
      const pulse = 0.8 + 0.2 * Math.sin(elapsed * 3.1);

      const mAura = ctx.createRadialGradient(mx, my, 2, mx, my, 18 * pulse);
      mAura.addColorStop(0, 'rgba(125, 211, 252, 0.65)');
      mAura.addColorStop(1, 'rgba(125, 211, 252, 0)');
      ctx.fillStyle = mAura;
      ctx.beginPath();
      ctx.arc(mx, my, 18 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Gold bezel
      ctx.fillStyle = '#EAB308';
      ctx.beginPath();
      ctx.arc(mx, my, 8.8, 0, Math.PI * 2);
      ctx.fill();

      // Left warm sunlit half
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(mx, my, 7, Math.PI * 0.5, Math.PI * 1.5);
      ctx.fill();

      // Right starlit night half
      ctx.fillStyle = '#0284C7';
      ctx.beginPath();
      ctx.arc(mx, my, 7, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.fill();

      // Center sparkle
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(mx, my, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 9. MEADOW PERCH (Score 15): Mossy Cushions & Wildflowers at Pillar Base
    if (hasMeadow) {
      ctx.save();
      // Mossy tufts hugging pillar base
      ctx.fillStyle = isNight ? '#0D9488' : '#10B981';
      [
        [px - 34, groundY - 1, 14, 7],
        [px - 20, groundY - 2, 11, 6],
        [px + 32, groundY - 1, 15, 7.5],
        [px + 18, groundY - 2, 11, 5.5]
      ].forEach(([mx, my, rx, ry]) => {
        ctx.beginPath();
        ctx.ellipse(mx, my, rx, ry, 0, Math.PI, Math.PI * 2);
        ctx.fill();
      });

      const sway = Math.sin(elapsed * 2.4) * 0.08;
      drawWildflower(px - 38, groundY, '#FFFFFF', 3.4, sway);
      drawWildflower(px - 27, groundY - 2, '#F9A8D4', 3.1, -sway * 0.9);
      drawWildflower(px + 28, groundY - 1, '#FEF08A', 3.2, sway * 1.1);
      drawWildflower(px + 41, groundY, '#93C5FD', 3.4, -sway);
      ctx.restore();
    }

    // 9B. DRAGON'S VAULT (150 Coins in One Run): Jeweled Treasure Chest at Left Base
    if (hasVault) {
      ctx.save();
      const cx = px - (hasSpire ? 44 : 38);
      const cy = groundY - 1;
      // Chest body
      ctx.fillStyle = '#7C2D12';
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(cx - 11, cy - 12, 22, 12, 3);
      ctx.fill();
      ctx.stroke();

      // Open lid behind
      ctx.fillStyle = '#5C1F0C';
      ctx.beginPath();
      ctx.roundRect(cx - 11, cy - 19, 22, 7, [4, 4, 1, 1]);
      ctx.fill();
      ctx.stroke();

      // Overflowing gold + ruby & sapphire gems
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(cx - 5, cy - 12, 3.2, Math.PI, 0);
      ctx.arc(cx + 5, cy - 12, 3.2, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      ctx.arc(cx - 1.5, cy - 13.5, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(cx + 3.2, cy - 13, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Gold clasp
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(cx - 2, cy - 9, 4, 4);
      ctx.restore();
    }

    // 10. GOLDEN HOARD (75 Coins in One Run): Glittering Coin Stash at Base
    if (hasHoard) {
      ctx.save();
      const baseX = px + (hasSpire ? 28 : 22);
      const baseY = groundY;
      const stash = [
        [0, -3, 5.5, false],
        [8, -3, 5.5, false],
        [15, -2.5, 5, false],
        [4, -8, 5.5, false],
        [11, -7.5, 5, false],
        [7.5, -13, 5.2, true]
      ];
      stash.forEach(([ox, oy, r, star]) => {
        const g = ctx.createRadialGradient(baseX + ox - 1.5, baseY + oy - 1.5, 0.5, baseX + ox, baseY + oy, r);
        if (star) {
          g.addColorStop(0, '#E0F2FE');
          g.addColorStop(0.55, '#38BDF8');
          g.addColorStop(1, '#1D4ED8');
        } else {
          g.addColorStop(0, '#FEF9C3');
          g.addColorStop(0.55, '#FACC15');
          g.addColorStop(1, '#B45309');
        }
        ctx.fillStyle = g;
        ctx.strokeStyle = star ? '#BAE6FD' : '#FEF08A';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(baseX + ox, baseY + oy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      // Twinkling glint on the hoard
      const glint = Math.max(0, Math.sin(elapsed * 3.8));
      if (glint > 0.35) {
        ctx.fillStyle = `rgba(255, 255, 255, ${((glint - 0.35) * 1.4).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(baseX + 7.5, baseY - 14.5, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 10B. MIDAS ASCENSION (300 Coins in One Run): Radiant Golden Aura behind Nest Pedestal
    if (hasMidas) {
      ctx.save();
      const mPulse = 0.88 + 0.12 * Math.sin(elapsed * 3.2);
      const mAura = ctx.createRadialGradient(px, topY - 10, 6, px, topY - 10, 56 * mPulse);
      mAura.addColorStop(0, 'rgba(254, 240, 138, 0.5)');
      mAura.addColorStop(0.55, 'rgba(250, 204, 21, 0.2)');
      mAura.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = mAura;
      ctx.beginPath();
      ctx.arc(px, topY - 10, 56 * mPulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 11. NEST BACK WALL & INTERIOR (Cozy woven twig bowl sitting on capital)
    const nestY = topY - 4;
    // Soft shadow under nest on capital
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.beginPath();
    ctx.ellipse(px, topY + 2, 34, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Back rim & dark interior cup
    ctx.fillStyle = '#5C3A21';
    ctx.beginPath();
    ctx.ellipse(px, nestY - 10, 35, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#3F2614';
    ctx.beginPath();
    ctx.ellipse(px, nestY - 8, 29, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // COZY CLUTCH (250 Pipes): Soft Down Cushion & Speckled Pastel Eggs tucked beside bird
    if (hasEggs) {
      // Creamy feather lining
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.ellipse(px, nestY - 9, 27, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Left robin-egg blue speckled egg
      ctx.save();
      ctx.translate(px - 19, nestY - 14);
      ctx.rotate(-0.24);
      const e1 = ctx.createRadialGradient(-2, -3, 1, 0, 0, 9);
      e1.addColorStop(0, '#E0F2FE');
      e1.addColorStop(0.6, '#7DD3FC');
      e1.addColorStop(1, '#0284C7');
      ctx.fillStyle = e1;
      ctx.beginPath();
      ctx.ellipse(0, 0, 6.2, 8.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(120, 53, 15, 0.45)';
      ctx.beginPath();
      ctx.arc(-2, -1, 1.0, 0, Math.PI * 2);
      ctx.arc(2, 2, 0.9, 0, Math.PI * 2);
      ctx.arc(1, -3.5, 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Right blush-pink speckled egg
      ctx.save();
      ctx.translate(px + 20, nestY - 13);
      ctx.rotate(0.28);
      const e2 = ctx.createRadialGradient(-2, -3, 1, 0, 0, 9);
      e2.addColorStop(0, '#FFF1F2');
      e2.addColorStop(0.6, '#FBCFE8');
      e2.addColorStop(1, '#DB2777');
      ctx.fillStyle = e2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.8, 7.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(120, 53, 15, 0.4)';
      ctx.beginPath();
      ctx.arc(-1.5, 1.5, 0.9, 0, Math.PI * 2);
      ctx.arc(1.8, -1.5, 1.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 10A. SKY TITAN (10,000 Pipes): Glowing carved celestial runes down the column
    if (hasRunes) {
      ctx.save();
      const pulse = 0.55 + 0.35 * Math.sin(elapsed * 2.8);
      ctx.strokeStyle = `rgba(103, 232, 249, ${pulse.toFixed(2)})`;
      ctx.shadowColor = '#38BDF8';
      ctx.shadowBlur = 7;
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 4; i++) {
        const ry = topY + 52 + i * 36;
        ctx.beginPath();
        ctx.moveTo(px, ry - 6);
        ctx.lineTo(px + 5, ry);
        ctx.lineTo(px, ry + 6);
        ctx.lineTo(px - 5, ry);
        ctx.closePath();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 10B. GOLDEN TRAJECTORY (25 Coin Streak): Draped golden chain garland across column
    if (hasGoldGarland) {
      ctx.save();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(px - 22, topY + 34);
      ctx.quadraticCurveTo(px, topY + 54, px + 22, topY + 34);
      ctx.stroke();
      for (let i = -2; i <= 2; i++) {
        const gx = px + i * 8;
        const gy = topY + 44 - Math.abs(i) * 3;
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(gx, gy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 10C. RAZOR DANCER (75 Close Calls): Swaying golden wind-chimes beneath capital
    if (hasWindChimes) {
      ctx.save();
      const sway = Math.sin(elapsed * 3.1) * 3;
      [-28, 28].forEach((ox) => {
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 1.3;
        for (let k = -1; k <= 1; k++) {
          const cx = px + ox + k * 3.5;
          ctx.beginPath();
          ctx.moveTo(cx, topY + 14);
          ctx.lineTo(cx + sway * 0.5, topY + 26 + Math.abs(k) * 3);
          ctx.stroke();
        }
      });
      ctx.restore();
    }

    // 10D. LASER FOCUS (15 Center Streak): Radiant diamond prism inlaid in plinth center
    if (hasPlinthPrism) {
      ctx.save();
      const py = groundY - 18;
      ctx.fillStyle = '#67E8F9';
      ctx.strokeStyle = '#FFFFFF';
      ctx.shadowColor = '#38BDF8';
      ctx.shadowBlur = 9;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(px, py - 8);
      ctx.lineTo(px + 6.5, py);
      ctx.lineTo(px, py + 8);
      ctx.lineTo(px - 6.5, py);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 10E. CENTURY FLIER (100 Flights 10+): Twin miniature blossom bonsai trees flanking plinth
    if (hasBonsai) {
      [-64, 64].forEach((ox, idx) => {
        const bx = px + ox;
        const by = groundY - 2;
        ctx.save();
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.quadraticCurveTo(bx + (idx === 0 ? -4 : 4), by - 14, bx + (idx === 0 ? 3 : -3), by - 24);
        ctx.stroke();
        ctx.fillStyle = '#F9A8D4';
        ctx.beginPath();
        ctx.arc(bx + (idx === 0 ? 3 : -3), by - 26, 9, 0, Math.PI * 2);
        ctx.arc(bx + (idx === 0 ? -5 : 5), by - 21, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }

    ctx.restore();
  }

  function drawStartSanctuaryFront(theme) {
    if (!startPillar.active) return;

    const px = startPillar.x;
    const topY = PILLAR_TOP_Y;
    const nestY = topY - 4;

    const hasMeadow = hasAchievement('score_15');
    const hasGold = hasAchievement('score_200');
    const hasHoard = hasAchievement('run_coins_75');
    const hasMidas = hasAchievement('run_coins_300');
    const hasRealmGems = hasAchievement('world_master');
    const hasRoost = hasAchievement('skins_5');

    ctx.save();

    // Front woven twig bowl overlapping the bird's lower belly so it rests snugly INSIDE
    const bowlGrad = ctx.createLinearGradient(px - 36, nestY - 10, px + 36, nestY + 10);
    bowlGrad.addColorStop(0, '#6B4226');
    bowlGrad.addColorStop(0.35, '#9A6338');
    bowlGrad.addColorStop(0.7, '#7C4D2B');
    bowlGrad.addColorStop(1, '#4E2E18');
    ctx.fillStyle = bowlGrad;
    ctx.beginPath();
    ctx.moveTo(px - 36, nestY - 10);
    ctx.quadraticCurveTo(px, nestY - 2, px + 36, nestY - 10);
    ctx.quadraticCurveTo(px + 33, nestY + 10, px, nestY + 10);
    ctx.quadraticCurveTo(px - 33, nestY + 10, px - 36, nestY - 10);
    ctx.closePath();
    ctx.fill();

    // Woven interlacing twig strokes across front bowl
    const twigs = [
      [-34, -9, -4, 3, 2.4, '#B07B4B'],
      [-24, -4, 18, 6, 2.2, '#5C3A21'],
      [-10, 4, 33, -7, 2.4, '#C6925E'],
      [-31, -2, 8, 8, 2.0, '#85532E'],
      [4, 7, 34, -2, 2.0, '#6B4226'],
      [-36, -6, -16, 4, 2.1, '#D4A373'],
      [14, -4, 36, -9, 2.1, '#B07B4B']
    ];
    ctx.lineCap = 'round';
    twigs.forEach(([x1, y1, x2, y2, lw, col]) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(px + x1, nestY + y1);
      ctx.quadraticCurveTo(px + (x1 + x2) * 0.5, nestY + (y1 + y2) * 0.5 + 3.5, px + x2, nestY + y2);
      ctx.stroke();
    });

    // Cute tiny protruding twigs on edges for organic silhouette
    ctx.strokeStyle = '#85532E';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px - 33, nestY - 5);
    ctx.lineTo(px - 41, nestY - 8);
    ctx.moveTo(px + 32, nestY - 3);
    ctx.lineTo(px + 41, nestY - 5);
    ctx.moveTo(px + 28, nestY + 3);
    ctx.lineTo(px + 37, nestY + 5);
    ctx.stroke();

    // GILDED SOVEREIGN (Score 200): Shimmering Golden Straw woven through the nest rim
    if (hasGold) {
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(px - 33, nestY - 8);
      ctx.quadraticCurveTo(px - 4, nestY + 2, px + 26, nestY - 5);
      ctx.moveTo(px - 22, nestY + 2);
      ctx.quadraticCurveTo(px + 6, nestY + 8, px + 32, nestY - 1);
      ctx.stroke();
    }

    // MEADOW PERCH (Score 15): Tiny Blossom tucked into left nest rim
    if (hasMeadow) {
      drawWildflower(px - 26, nestY + 1, '#F9A8D4', 3.4, -0.35 + Math.sin(elapsed * 2.6) * 0.06);
    }

    // GOLDEN HOARD (75 Run Coins): Gleaming gold coin peeking out of right nest twigs
    if (hasHoard) {
      ctx.save();
      ctx.translate(px + 25, nestY - 3);
      ctx.rotate(0.28);
      const cg = ctx.createLinearGradient(-6, -6, 6, 6);
      cg.addColorStop(0, '#FEF9C3');
      cg.addColorStop(0.5, '#FACC15');
      cg.addColorStop(1, '#B45309');
      ctx.fillStyle = cg;
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, 5.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // MIDAS ASCENSION (300 Coins in One Run): Rising Shimmering Gold Sparks from Nest
    if (hasMidas) {
      ctx.save();
      for (let i = 0; i < 6; i++) {
        const life = (elapsed * 0.65 + i * 0.17) % 1;
        const sx = px + Math.sin(i * 2.1 + elapsed * 1.4) * 28;
        const sy = nestY - 2 - life * 48;
        const alpha = Math.sin(life * Math.PI) * 0.9;
        ctx.fillStyle = `rgba(254, 240, 138, ${alpha.toFixed(2)})`;
        ctx.shadowColor = '#FACC15';
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.8 + (1 - life) * 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // REALM CONQUEROR (100+ in 5 Worlds): Front half of 5 Orbiting Elemental Gems
    if (hasRealmGems) {
      const realmColors = ['#38BDF8', '#F472B6', '#BAE6FD', '#FB923C', '#C084FC'];
      const orbitY = topY + 70;
      realmColors.forEach((col, i) => {
        const a = elapsed * 1.15 + (i * Math.PI * 2) / realmColors.length;
        if (Math.sin(a) < 0) return;
        const gx = px + Math.cos(a) * 52;
        const gy = orbitY + Math.sin(a) * 14;
        ctx.save();
        ctx.fillStyle = col;
        ctx.shadowColor = col;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(gx, gy, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.beginPath();
        ctx.arc(gx - 1.1, gy - 1.1, 1.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }

    // ENCHANTED ROOST (5 Skins): Silk Ribbon around Nest & Dancing Glowing Butterflies
    if (hasRoost) {
      // Rose-gold silk ribbon band + bow on the nest front
      ctx.strokeStyle = '#F472B6';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(px - 31, nestY + 1);
      ctx.quadraticCurveTo(px, nestY + 8, px + 31, nestY + 1);
      ctx.stroke();

      const bowX = px - 2;
      const bowY = nestY + 5;
      const tailWave = Math.sin(elapsed * 3.4) * 2.4;
      ctx.strokeStyle = '#F9A8D4';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(bowX - 1, bowY + 1);
      ctx.quadraticCurveTo(bowX - 7, bowY + 9, bowX - 10 + tailWave, bowY + 15);
      ctx.moveTo(bowX + 1, bowY + 1);
      ctx.quadraticCurveTo(bowX + 7, bowY + 9, bowX + 10 + tailWave, bowY + 15);
      ctx.stroke();

      ctx.fillStyle = '#F472B6';
      ctx.strokeStyle = '#FDF2F8';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(bowX - 6, bowY, 6, 3.8, -0.25, 0, Math.PI * 2);
      ctx.ellipse(bowX + 6, bowY, 6, 3.8, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(bowX, bowY, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Two animated glowing butterflies fluttering peacefully around the sanctuary
      const butterflies = [
        { cx: px + 42, cy: nestY - 42, rx: 18, ry: 12, spd: 1.55, phase: 0, color: '#F9A8D4', edge: '#F472B6' },
        { cx: px - 42, cy: nestY - 22, rx: 14, ry: 10, spd: 1.85, phase: 2.3, color: '#BAE6FD', edge: '#38BDF8' }
      ];
      butterflies.forEach((bf) => {
        const t = elapsed * bf.spd + bf.phase;
        const bx = bf.cx + Math.sin(t) * bf.rx;
        const by = bf.cy + Math.sin(t * 2) * bf.ry * 0.65;
        const flapW = 0.32 + 0.68 * Math.abs(Math.sin(elapsed * 11 + bf.phase));
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(Math.cos(t) * 0.25);
        ctx.shadowColor = bf.edge;
        ctx.shadowBlur = 8;
        ctx.fillStyle = bf.color;
        ctx.beginPath();
        ctx.ellipse(-3.5 * flapW, -1.5, 4.4 * flapW, 3.1, -0.35, 0, Math.PI * 2);
        ctx.ellipse(3.5 * flapW, -1.5, 4.4 * flapW, 3.1, 0.35, 0, Math.PI * 2);
        ctx.ellipse(-2.5 * flapW, 2.2, 2.8 * flapW, 2.0, 0.25, 0, Math.PI * 2);
        ctx.ellipse(2.5 * flapW, 2.2, 2.8 * flapW, 2.0, -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }

    const groundY = PLAY_H;

    // F1. UNTOUCHABLE (200 Close Calls): Swirling luminous wind-ribbon currents around column
    if (hasAchievement('close_calls_200')) {
      ctx.save();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.lineWidth = 1.8;
      for (let w = 0; w < 2; w++) {
        ctx.beginPath();
        for (let t = 0; t <= 12; t++) {
          const f = t / 12;
          const wy = topY + 28 + f * 170;
          const wx = px + Math.sin(elapsed * 3.4 + f * Math.PI * 2 + w * Math.PI) * 34;
          if (t === 0) ctx.moveTo(wx, wy);
          else ctx.lineTo(wx, wy);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // F2. SANCTUARY PATRON (5,000 Coins Spent): Twin lit golden braziers with flickering flame
    if (hasAchievement('shop_patron_5000')) {
      [-52, 52].forEach((ox, idx) => {
        const bx = px + ox;
        const by = groundY - 2;
        ctx.save();
        ctx.fillStyle = '#CA8A04';
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(bx - 7, by - 12);
        ctx.lineTo(bx + 7, by - 12);
        ctx.lineTo(bx + 4, by);
        ctx.lineTo(bx - 4, by);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        const fl = Math.sin(elapsed * 11 + idx * 2) * 2.2;
        ctx.shadowColor = '#F97316';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.moveTo(bx - 5, by - 12);
        ctx.quadraticCurveTo(bx, by - 28 + fl, bx + 5, by - 12);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FEF9C3';
        ctx.beginPath();
        ctx.moveTo(bx - 2.4, by - 12);
        ctx.quadraticCurveTo(bx, by - 22 + fl * 0.6, bx + 2.4, by - 12);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });
    }

    // F3. SOVEREIGN TREASURY (500 Run Coins): Jeweled ruby & sapphire chalices at base
    if (hasAchievement('run_coins_500')) {
      [
        { ox: -34, gem: '#F43F5E' },
        { ox: 34, gem: '#38BDF8' }
      ].forEach(({ ox, gem }) => {
        const cx = px + ox;
        const cy = groundY - 2;
        ctx.save();
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(cx - 4, cy - 3, 8, 3);
        ctx.fillRect(cx - 1.2, cy - 9, 2.4, 6);
        ctx.beginPath();
        ctx.arc(cx, cy - 11, 4.5, 0, Math.PI);
        ctx.fill();
        ctx.fillStyle = gem;
        ctx.beginPath();
        ctx.arc(cx, cy - 10, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }

    // F4. MASTER OF TRIALS (100+ in all 4 Challenge Modes): 4 elemental trial mini-banners
    if (hasAchievement('challenge_conqueror')) {
      const trialBanners = [
        { ox: -80, color: '#FACC15' },
        { ox: -42, color: '#F43F5E' },
        { ox: 42, color: '#22D3EE' },
        { ox: 80, color: '#F59E0B' }
      ];
      trialBanners.forEach((tb, idx) => {
        const bx = px + tb.ox;
        const by = groundY - 2;
        const wave = Math.sin(elapsed * 3.8 + idx) * 2;
        ctx.save();
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx, by - 34);
        ctx.stroke();
        ctx.fillStyle = tb.color;
        ctx.beginPath();
        ctx.moveTo(bx, by - 34);
        ctx.lineTo(bx + 10 + wave, by - 29);
        ctx.lineTo(bx, by - 23);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });
    }

    // F5. AVIAN CURATOR (15 Skins): Luminous miniature spirit-birds circling sanctuary arch
    if (hasAchievement('skins_15')) {
      for (let i = 0; i < 3; i++) {
        const ang = elapsed * 1.4 + (i * Math.PI * 2) / 3;
        const sx = px + Math.cos(ang) * 52;
        const sy = nestY - 56 + Math.sin(ang) * 14;
        const flap = Math.sin(elapsed * 12 + i * 2) * 2.4;
        ctx.save();
        ctx.strokeStyle = i === 0 ? '#FEF08A' : i === 1 ? '#67E8F9' : '#F9A8D4';
        ctx.shadowColor = ctx.strokeStyle;
        ctx.shadowBlur = 7;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sx - 5, sy + flap);
        ctx.quadraticCurveTo(sx - 2, sy - 3, sx, sy);
        ctx.quadraticCurveTo(sx + 2, sy - 3, sx + 5, sy + flap);
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  function drawTrailSegments(targetCtx, pts, styleKey, time, fallbackColor = 'rgba(254, 240, 138, 0.62)') {
    if (!pts || pts.length < 2) return;
    targetCtx.save();
    targetCtx.lineCap = 'round';
    for (let i = 1; i < pts.length; i++) {
      const t = i / pts.length;
      const p0 = pts[i - 1];
      const p1 = pts[i];
      targetCtx.globalAlpha = 1;

      if (styleKey === 'rainbow') {
        const hue = (time * 180 + i * 16) % 360;
        targetCtx.strokeStyle = `hsla(${hue}, 92%, 72%, ${(t * 0.72).toFixed(2)})`;
        targetCtx.lineWidth = t * 10.5;
      } else if (styleKey === 'prism' || styleKey === 'celestial_prism') {
        const hue = (time * 220 + i * 22) % 360;
        targetCtx.strokeStyle = `hsla(${hue}, 96%, 78%, ${(t * 0.82).toFixed(2)})`;
        targetCtx.lineWidth = t * 13;
        targetCtx.beginPath();
        targetCtx.moveTo(p0.x, p0.y);
        targetCtx.lineTo(p1.x, p1.y);
        targetCtx.stroke();
        targetCtx.strokeStyle = `rgba(255, 255, 255, ${(t * 0.72).toFixed(2)})`;
        targetCtx.lineWidth = t * 4.5;
        if (styleKey === 'celestial_prism' && i % 4 === 0) {
          targetCtx.fillStyle = `rgba(255, 255, 255, ${(t * 0.92).toFixed(2)})`;
          targetCtx.beginPath();
          targetCtx.arc(p1.x, p1.y + Math.sin(time * 8 + i) * 6, 2.2 * t + 0.8, 0, Math.PI * 2);
          targetCtx.fill();
        }
      } else if (styleKey === 'gold_shimmer' || styleKey === 'liquid_gold') {
        const lum = 60 + Math.sin(time * 12 + i * 0.8) * 18;
        targetCtx.strokeStyle = `hsla(46, 98%, ${lum.toFixed(0)}%, ${(t * 0.8).toFixed(2)})`;
        targetCtx.lineWidth = t * (styleKey === 'liquid_gold' ? 12.5 : 10.5);
        if (styleKey === 'liquid_gold' && i % 3 === 0) {
          targetCtx.fillStyle = `rgba(254, 249, 195, ${(t * 0.9).toFixed(2)})`;
          targetCtx.beginPath();
          targetCtx.arc(p1.x, p1.y + Math.cos(time * 10 + i) * 5, 1.8 * t + 0.7, 0, Math.PI * 2);
          targetCtx.fill();
        }
      } else if (styleKey === 'spectral') {
        const hue = 186 + (1 - t) * 78;
        const drift = Math.sin(time * 10 + i * 0.7) * (1 - t) * 4;
        targetCtx.strokeStyle = `hsla(${hue.toFixed(0)}, 90%, 72%, ${(t * 0.66).toFixed(2)})`;
        targetCtx.lineWidth = t * 11;
        targetCtx.beginPath();
        targetCtx.moveTo(p0.x, p0.y + drift);
        targetCtx.lineTo(p1.x, p1.y + drift);
        targetCtx.stroke();
        continue;
      } else if (styleKey === 'eclipse') {
        targetCtx.strokeStyle = `rgba(249, 115, 22, ${(t * 0.76).toFixed(2)})`;
        targetCtx.lineWidth = t * 12.5;
        targetCtx.beginPath();
        targetCtx.moveTo(p0.x, p0.y);
        targetCtx.lineTo(p1.x, p1.y);
        targetCtx.stroke();
        targetCtx.strokeStyle = `rgba(15, 23, 42, ${(t * 0.72).toFixed(2)})`;
        targetCtx.lineWidth = t * 5.8;
      } else if (styleKey === 'lightning' || styleKey === 'thunder_arc') {
        const jitter = Math.sin(time * 34 + i * 3.1) * (1 - t * 0.4) * (styleKey === 'thunder_arc' ? 7 : 5.5);
        targetCtx.strokeStyle =
          i % 3 === 0 ? `rgba(254, 240, 138, ${(t * 0.9).toFixed(2)})` : `rgba(56, 189, 248, ${(t * 0.84).toFixed(2)})`;
        targetCtx.lineWidth = t * 9;
        targetCtx.beginPath();
        targetCtx.moveTo(p0.x, p0.y + jitter * 0.6);
        targetCtx.lineTo(p1.x, p1.y - jitter * 0.6);
        targetCtx.stroke();
        continue;
      } else if (styleKey === 'sakura' || styleKey === 'sakura_drift') {
        targetCtx.strokeStyle =
          i % 2 === 0 ? `rgba(251, 207, 232, ${(t * 0.76).toFixed(2)})` : `rgba(244, 114, 182, ${(t * 0.66).toFixed(2)})`;
        targetCtx.lineWidth = t * 10;
        if (styleKey === 'sakura_drift' && i % 3 === 0) {
          targetCtx.save();
          targetCtx.translate(p1.x, p1.y + Math.sin(time * 6 + i) * 6);
          targetCtx.rotate(time * 2 + i);
          targetCtx.fillStyle = `rgba(255, 228, 236, ${(t * 0.9).toFixed(2)})`;
          targetCtx.beginPath();
          targetCtx.ellipse(0, 0, 3.8 * t + 1, 2 * t + 0.6, 0, 0, Math.PI * 2);
          targetCtx.fill();
          targetCtx.restore();
        }
      } else if (styleKey === 'magma' || styleKey === 'comet_blaze') {
        const hue = styleKey === 'comet_blaze' ? 18 + t * 38 : 12 + t * 34;
        targetCtx.strokeStyle = `hsla(${hue.toFixed(0)}, 98%, ${(50 + t * 26).toFixed(0)}%, ${(t * 0.84).toFixed(2)})`;
        targetCtx.lineWidth = t * (styleKey === 'comet_blaze' ? 13 : 11.5);
        if (styleKey === 'comet_blaze') {
          targetCtx.beginPath();
          targetCtx.moveTo(p0.x, p0.y);
          targetCtx.lineTo(p1.x, p1.y);
          targetCtx.stroke();
          targetCtx.strokeStyle = `rgba(255, 255, 240, ${(t * 0.75).toFixed(2)})`;
          targetCtx.lineWidth = t * 4.2;
        }
      } else if (styleKey === 'starlight_ribbon') {
        targetCtx.strokeStyle = `rgba(186, 230, 253, ${(t * 0.78).toFixed(2)})`;
        targetCtx.lineWidth = t * 9.5;
        if (i % 4 === 0) {
          targetCtx.fillStyle = `rgba(255, 255, 255, ${(t * 0.95).toFixed(2)})`;
          const sr = 2.6 * t + 0.8;
          targetCtx.beginPath();
          targetCtx.moveTo(p1.x, p1.y - sr);
          targetCtx.lineTo(p1.x + sr * 0.4, p1.y);
          targetCtx.lineTo(p1.x, p1.y + sr);
          targetCtx.lineTo(p1.x - sr * 0.4, p1.y);
          targetCtx.closePath();
          targetCtx.fill();
        }
      } else if (styleKey === 'frost_shards') {
        targetCtx.strokeStyle = `rgba(125, 211, 252, ${(t * 0.8).toFixed(2)})`;
        targetCtx.lineWidth = t * 10.5;
        if (i % 3 === 0) {
          targetCtx.fillStyle = `rgba(240, 249, 255, ${(t * 0.92).toFixed(2)})`;
          targetCtx.beginPath();
          targetCtx.moveTo(p1.x, p1.y - 4.2 * t);
          targetCtx.lineTo(p1.x + 2.8 * t, p1.y);
          targetCtx.lineTo(p1.x, p1.y + 4.2 * t);
          targetCtx.lineTo(p1.x - 2.8 * t, p1.y);
          targetCtx.closePath();
          targetCtx.fill();
        }
      } else if (styleKey === 'neon_glitch') {
        const off = 3.2 * t;
        targetCtx.strokeStyle = `rgba(34, 211, 238, ${(t * 0.85).toFixed(2)})`;
        targetCtx.lineWidth = t * 4.5;
        targetCtx.beginPath();
        targetCtx.moveTo(p0.x, p0.y - off);
        targetCtx.lineTo(p1.x, p1.y - off);
        targetCtx.stroke();
        targetCtx.strokeStyle = `rgba(244, 114, 182, ${(t * 0.85).toFixed(2)})`;
        targetCtx.beginPath();
        targetCtx.moveTo(p0.x, p0.y + off);
        targetCtx.lineTo(p1.x, p1.y + off);
        targetCtx.stroke();
        continue;
      } else if (styleKey === 'aurora_silk') {
        const wave = Math.sin(time * 7 + i * 0.55) * 4.2 * (1 - t * 0.3);
        targetCtx.strokeStyle = `rgba(52, 211, 153, ${(t * 0.72).toFixed(2)})`;
        targetCtx.lineWidth = t * 11;
        targetCtx.beginPath();
        targetCtx.moveTo(p0.x, p0.y + wave);
        targetCtx.lineTo(p1.x, p1.y + wave);
        targetCtx.stroke();
        targetCtx.strokeStyle = `rgba(168, 85, 247, ${(t * 0.62).toFixed(2)})`;
        targetCtx.lineWidth = t * 6.2;
        targetCtx.beginPath();
        targetCtx.moveTo(p0.x, p0.y - wave * 0.8);
        targetCtx.lineTo(p1.x, p1.y - wave * 0.8);
        targetCtx.stroke();
        continue;
      } else if (styleKey === 'void_rift') {
        targetCtx.strokeStyle = `rgba(168, 85, 247, ${(t * 0.85).toFixed(2)})`;
        targetCtx.lineWidth = t * 13.5;
        targetCtx.beginPath();
        targetCtx.moveTo(p0.x, p0.y);
        targetCtx.lineTo(p1.x, p1.y);
        targetCtx.stroke();
        targetCtx.strokeStyle = `rgba(9, 2, 26, ${(t * 0.9).toFixed(2)})`;
        targetCtx.lineWidth = t * 6.5;
      } else if (styleKey === 'bubble_stream') {
        if (i % 2 === 0) {
          const br = 2.5 + t * 4.2;
          const by = p1.y + Math.sin(time * 5 + i * 1.4) * 5;
          targetCtx.strokeStyle = `rgba(165, 243, 252, ${(t * 0.85).toFixed(2)})`;
          targetCtx.fillStyle = `rgba(245, 208, 254, ${(t * 0.28).toFixed(2)})`;
          targetCtx.lineWidth = 1.2;
          targetCtx.beginPath();
          targetCtx.arc(p1.x, by, br, 0, Math.PI * 2);
          targetCtx.fill();
          targetCtx.stroke();
        }
        continue;
      } else {
        targetCtx.strokeStyle = fallbackColor;
        targetCtx.globalAlpha = t * 0.62;
        targetCtx.lineWidth = t * 10.5;
      }

      targetCtx.beginPath();
      targetCtx.moveTo(p0.x, p0.y);
      targetCtx.lineTo(p1.x, p1.y);
      targetCtx.stroke();
    }
    targetCtx.restore();
  }

  function drawTrail() {
    if (trail.length < 2 || state !== 'playing') return;
    const skin = getSkin();
    const activeStyle = equippedTrailId === 'skin_default' ? skin.trail : equippedTrailId;
    drawTrailSegments(ctx, trail, activeStyle, elapsed, skin.trail);
  }

  function drawTrailPreview(targetCtx, trailDef, w, h) {
    targetCtx.save();
    const bg = targetCtx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#0F172A');
    bg.addColorStop(1, '#1E1B4B');
    targetCtx.fillStyle = bg;
    targetCtx.beginPath();
    targetCtx.roundRect(0, 0, w, h, 12);
    targetCtx.fill();

    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const f = i / 16;
      pts.push({
        x: 14 + f * (w - 30),
        y: h * 0.54 + Math.sin(f * Math.PI * 2.1) * (h * 0.22)
      });
    }
    const styleKey = trailDef.id === 'skin_default' ? getSkin().trail : trailDef.id;
    drawTrailSegments(targetCtx, pts, styleKey, 1.4, getSkin().trail);

    // Subtle leading spark at tip of preview ribbon
    const tip = pts[pts.length - 1];
    targetCtx.fillStyle = '#FFFFFF';
    targetCtx.beginPath();
    targetCtx.arc(tip.x, tip.y, 4.2, 0, Math.PI * 2);
    targetCtx.fill();
    targetCtx.restore();
  }

  function drawCompanionSprite(targetCtx, comp, opts = {}) {
    if (!comp) return;
    const { x = 42, y = 31, rotation = 0, scale = 1, time = 0, preview = false } = opts;
    if (comp.id === 'none') {
      if (!preview) return;
      targetCtx.save();
      targetCtx.translate(x, y);
      targetCtx.strokeStyle = 'rgba(148, 163, 184, 0.72)';
      targetCtx.lineWidth = 2;
      targetCtx.beginPath();
      targetCtx.arc(0, 0, 12, 0, Math.PI * 2);
      targetCtx.moveTo(-8, 8);
      targetCtx.lineTo(8, -8);
      targetCtx.stroke();
      targetCtx.restore();
      return;
    }

    targetCtx.save();
    targetCtx.translate(x, y);
    targetCtx.rotate(rotation);
    targetCtx.scale(scale, scale);
    const flapWave = Math.sin(time * 13);

    if (comp.id === 'baby_chick') {
      targetCtx.fillStyle = '#FEF08A';
      targetCtx.strokeStyle = '#EAB308';
      targetCtx.lineWidth = 1.2;
      targetCtx.beginPath();
      targetCtx.arc(0, 0, 8.5, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.stroke();
      targetCtx.fillStyle = '#F97316';
      targetCtx.beginPath();
      targetCtx.moveTo(7, -1);
      targetCtx.lineTo(12, 1);
      targetCtx.lineTo(7, 3);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.fillStyle = '#0F172A';
      targetCtx.beginPath();
      targetCtx.arc(3.2, -2, 1.4, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.fillStyle = '#FDE047';
      targetCtx.beginPath();
      targetCtx.ellipse(-2, 1 + flapWave * 2.2, 4.5, 2.6, -0.2, 0, Math.PI * 2);
      targetCtx.fill();
    } else if (comp.id === 'origami_crane') {
      targetCtx.fillStyle = '#FFF1F2';
      targetCtx.strokeStyle = '#E11D48';
      targetCtx.lineWidth = 1.1;
      targetCtx.beginPath();
      targetCtx.moveTo(-11, 2);
      targetCtx.lineTo(-1, -4);
      targetCtx.lineTo(11, 0);
      targetCtx.lineTo(0, 5);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.stroke();
      targetCtx.fillStyle = '#FB7185';
      targetCtx.beginPath();
      targetCtx.moveTo(-3, -2);
      targetCtx.lineTo(-7, -11 + flapWave * 3);
      targetCtx.lineTo(4, -2);
      targetCtx.closePath();
      targetCtx.fill();
    } else if (comp.id === 'star_wisp') {
      targetCtx.shadowColor = '#67E8F9';
      targetCtx.shadowBlur = 10;
      targetCtx.fillStyle = '#FEF9C3';
      targetCtx.beginPath();
      targetCtx.moveTo(0, -10);
      targetCtx.quadraticCurveTo(2, -2, 10, 0);
      targetCtx.quadraticCurveTo(2, 2, 0, 10);
      targetCtx.quadraticCurveTo(-2, 2, -10, 0);
      targetCtx.quadraticCurveTo(-2, -2, 0, -10);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.fillStyle = '#38BDF8';
      targetCtx.beginPath();
      targetCtx.arc(0, 0, 3.2, 0, Math.PI * 2);
      targetCtx.fill();
    } else if (comp.id === 'cloud_puff') {
      targetCtx.fillStyle = '#F8FAFC';
      targetCtx.strokeStyle = '#BAE6FD';
      targetCtx.lineWidth = 1.1;
      targetCtx.beginPath();
      targetCtx.arc(-5, 2, 5.5, 0, Math.PI * 2);
      targetCtx.arc(0, -2, 6.8, 0, Math.PI * 2);
      targetCtx.arc(6, 2, 5.2, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.stroke();
      targetCtx.strokeStyle = '#FACC15';
      targetCtx.lineWidth = 1.4;
      targetCtx.beginPath();
      targetCtx.ellipse(0, -11, 6, 2, 0, 0, Math.PI * 2);
      targetCtx.stroke();
    } else if (comp.id === 'moon_moth') {
      targetCtx.shadowColor = '#22D3EE';
      targetCtx.shadowBlur = 8;
      targetCtx.fillStyle = '#A5F3FC';
      targetCtx.strokeStyle = '#8B5CF6';
      targetCtx.lineWidth = 1;
      targetCtx.beginPath();
      targetCtx.ellipse(-3, -4 + flapWave * 3, 8.5, 5.2, -0.35, 0, Math.PI * 2);
      targetCtx.ellipse(-2, 4 - flapWave * 2, 6.5, 3.8, 0.35, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.stroke();
      targetCtx.fillStyle = '#F5D0FE';
      targetCtx.beginPath();
      targetCtx.ellipse(2, 0, 5.5, 2.5, 0, 0, Math.PI * 2);
      targetCtx.fill();
    } else if (comp.id === 'golden_koi') {
      const wag = Math.sin(time * 10) * 3;
      targetCtx.fillStyle = '#F97316';
      targetCtx.strokeStyle = '#FEF08A';
      targetCtx.lineWidth = 1.1;
      targetCtx.beginPath();
      targetCtx.ellipse(1, 0, 9.5, 5.2, 0, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.stroke();
      targetCtx.fillStyle = '#FFFFFF';
      targetCtx.beginPath();
      targetCtx.arc(2, -1, 3.2, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.fillStyle = '#FDE047';
      targetCtx.beginPath();
      targetCtx.moveTo(-8, 0);
      targetCtx.lineTo(-14, -5 + wag);
      targetCtx.lineTo(-14, 5 + wag);
      targetCtx.closePath();
      targetCtx.fill();
    } else if (comp.id === 'mini_dragon') {
      targetCtx.shadowColor = '#F97316';
      targetCtx.shadowBlur = 8;
      targetCtx.fillStyle = '#DC2626';
      targetCtx.strokeStyle = '#FACC15';
      targetCtx.lineWidth = 1.1;
      targetCtx.beginPath();
      targetCtx.ellipse(0, 1, 9, 6.2, 0, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.stroke();
      targetCtx.fillStyle = '#F97316';
      targetCtx.beginPath();
      targetCtx.moveTo(-2, -3);
      targetCtx.lineTo(-9, -12 + flapWave * 3.5);
      targetCtx.lineTo(3, -5);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.strokeStyle = '#FEF08A';
      targetCtx.beginPath();
      targetCtx.moveTo(-8, 2);
      targetCtx.quadraticCurveTo(-14, 5, -16, 0);
      targetCtx.stroke();
    } else if (comp.id === 'chrono_orb') {
      targetCtx.shadowColor = '#38BDF8';
      targetCtx.shadowBlur = 9;
      targetCtx.strokeStyle = '#FACC15';
      targetCtx.lineWidth = 1.4;
      targetCtx.beginPath();
      targetCtx.ellipse(0, 0, 10.5, 4.5, time * 1.4, 0, Math.PI * 2);
      targetCtx.stroke();
      targetCtx.beginPath();
      targetCtx.ellipse(0, 0, 10.5, 4.5, -time * 1.1 + 1.1, 0, Math.PI * 2);
      targetCtx.stroke();
      targetCtx.fillStyle = '#67E8F9';
      targetCtx.beginPath();
      targetCtx.arc(0, 0, 4.4, 0, Math.PI * 2);
      targetCtx.fill();
    } else if (comp.id === 'crown_seraph') {
      targetCtx.shadowColor = '#67E8F9';
      targetCtx.shadowBlur = 11;
      targetCtx.fillStyle = '#E0F2FE';
      for (let i = -1; i <= 1; i++) {
        targetCtx.beginPath();
        targetCtx.ellipse(-5, i * 3.8 + flapWave * 2, 7.5, 2.5, i * 0.28, 0, Math.PI * 2);
        targetCtx.fill();
      }
      targetCtx.fillStyle = '#FFFFFF';
      targetCtx.strokeStyle = '#C084FC';
      targetCtx.lineWidth = 1.2;
      targetCtx.beginPath();
      targetCtx.arc(2, 0, 6.2, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.stroke();
      targetCtx.strokeStyle = '#FEF08A';
      targetCtx.beginPath();
      targetCtx.ellipse(2, -9, 5.5, 1.8, 0, 0, Math.PI * 2);
      targetCtx.stroke();
    }
    targetCtx.restore();
  }

  function drawCompanion() {
    const comp = getCompanion();
    if (!comp || comp.id === 'none') return;
    if (state === 'gameover') return;
    drawCompanionSprite(ctx, comp, {
      x: companionPos.x,
      y: companionPos.y,
      rotation: companionPos.rot,
      scale: 0.92,
      time: elapsed,
      preview: false
    });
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
      ctx.font = '800 19px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = ft.color || '#FEF08A';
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

    if (activeModeId !== 'classic') {
      const mode = getMode();
      ctx.save();
      ctx.font = '800 11px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
      const label = `${mode.icon} ${mode.shortName} • ${mode.badge}`;
      const pillW = Math.min(W - 40, ctx.measureText(label).width + 22);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.44)';
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(W / 2 - pillW / 2, 166, pillW, 22, 11);
      ctx.fill();
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FEF08A';
      ctx.fillText(label, W / 2, 177.5);
      ctx.restore();
    }
  }

  function drawReadyOverlay() {
    if (state !== 'ready') return;
    const bob = Math.sin(elapsed * 3.1) * 4;
    const sanctuaryCount = SANCTUARY_ACHIEVEMENTS.filter((a) => unlockedAchievements.has(a.id)).length;
    const allComplete = unlockedAchievements.size === ACHIEVEMENTS.length;
    const hasGC = unlockedAchievements.has('mastery_shop_tycoon');

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(15, 23, 42, 0.35)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 6;
    ctx.font = '900 42px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
    const titleGrad = ctx.createLinearGradient(0, 122 + bob, 0, 172 + bob);
    titleGrad.addColorStop(0, '#FFFFFF');
    titleGrad.addColorStop(1, '#FEF08A');
    ctx.fillStyle = titleGrad;
    ctx.fillText('FLAPPY BIRD', W / 2, 148 + bob);

    ctx.font = '700 12.2px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
    const subText = allComplete
      ? `★ All ${ACHIEVEMENTS.length} Feats Complete • Living Legend ★`
      : hasGC
        ? `★ Grand Collector • Sanctuary ${sanctuaryCount}/${SANCTUARY_ACHIEVEMENTS.length} • ${unlockedSkins.size}/${BIRD_SKINS.length} Birds`
        : `Sanctuary Lv. ${sanctuaryCount} / ${SANCTUARY_ACHIEVEMENTS.length}  •  Birds ${unlockedSkins.size} / ${BIRD_SKINS.length}`;
    const subW = Math.min(W - 28, ctx.measureText(subText).width + 26);
    const subY = 188 + bob;
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = hasGC ? 'rgba(120, 53, 15, 0.48)' : 'rgba(15, 23, 42, 0.32)';
    ctx.strokeStyle = hasGC ? 'rgba(253, 224, 71, 0.72)' : 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(W / 2 - subW / 2, subY - 13, subW, 26, 13);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = hasGC ? '#FEF08A' : 'rgba(255, 255, 255, 0.96)';
    ctx.fillText(subText, W / 2, subY + 0.5);
    ctx.restore();

    // Position the TAP TO FLY prompt gracefully in the open sky ahead of the perched bird
    const pillW = 154;
    const pillH = 44;
    const cx = Math.min(W - pillW / 2 - 14, Math.max(startPillar.x + 148, W * 0.71));
    const cy = NEST_PERCH_Y + 6;
    const pulse = (elapsed * 1.1) % 1;

    ctx.save();
    ctx.strokeStyle = `rgba(255, 255, 255, ${((1 - pulse) * 0.6).toFixed(2)})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, 18 + pulse * 24, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(15, 23, 42, 0.4)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(cx - pillW / 2, cy - pillH / 2, pillW, pillH, 22);
    ctx.fill();
    ctx.stroke();

    ctx.font = '800 14.5px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('TAP TO FLY  ›', cx + 2, cy + 1);
    ctx.restore();
  }

  function drawPausedOverlay() {
    if (state !== 'paused' || isModalOpen()) return;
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
    if (pts >= 1500) return { label: 'Transcendent', stops: ['#FFFFFF', '#A5F3FC', '#F472B6'], glow: 'rgba(244,114,182,0.92)' };
    if (pts >= 1250) return { label: 'Eternal', stops: ['#FEF9C3', '#FB7185', '#FACC15'], glow: 'rgba(251,113,133,0.88)' };
    if (pts >= 1000) return { label: 'Immortal', stops: ['#FFFFFF', '#67E8F9', '#C084FC'], glow: 'rgba(103,232,249,0.85)' };
    if (pts >= 750) return { label: 'Celestial', stops: ['#FEF9C3', '#FACC15', '#EC4899'], glow: 'rgba(250,204,21,0.78)' };
    if (pts >= 500) return { label: 'Astral', stops: ['#F5D0FE', '#C084FC', '#38BDF8'], glow: 'rgba(192,132,252,0.72)' };
    if (pts >= 300) return { label: 'Sovereign', stops: ['#FEF08A', '#F43F5E', '#9F1239'], glow: 'rgba(244,63,94,0.68)' };
    if (pts >= 200) return { label: 'Diamond', stops: ['#F0F9FF', '#38BDF8', '#0284C7'], glow: 'rgba(56,189,248,0.68)' };
    if (pts >= 100) return { label: 'Emerald', stops: ['#D1FAE5', '#10B981', '#047857'], glow: 'rgba(16,185,129,0.6)' };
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
    const mode = getMode();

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
    ctx.fillText('Game Over', W / 2, 146);
    ctx.shadowBlur = 0;

    ctx.font = '800 12px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
    const modeLabel = `${mode.icon} ${mode.name} ▾`;
    const modeBtnW = Math.min(240, ctx.measureText(modeLabel).width + 28);
    const modeBtnH = 26;
    const modeBtnX = (W - modeBtnW) / 2;
    const modeBtnY = 174;
    goModeBtn = { x: modeBtnX, y: modeBtnY, w: modeBtnW, h: modeBtnH };
    ctx.fillStyle = activeModeId === 'classic' ? 'rgba(30, 41, 59, 0.78)' : 'rgba(120, 53, 15, 0.72)';
    ctx.strokeStyle = activeModeId === 'classic' ? 'rgba(255, 255, 255, 0.28)' : 'rgba(250, 204, 21, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(modeBtnX, modeBtnY, modeBtnW, modeBtnH, 13);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = activeModeId === 'classic' ? '#E2E8F0' : '#FEF08A';
    ctx.fillText(modeLabel, W / 2, modeBtnY + modeBtnH / 2 + 0.5);

    const hasRunAch = runUnlockedAchievements.length > 0;
    const cardW = Math.min(328, W - 36);
    const cardH = hasRunAch ? 276 : 248;
    const cardX = (W - cardW) / 2;
    const cardY = 212;

    const cardGrad = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
    cardGrad.addColorStop(0, 'rgba(30, 41, 59, 0.88)');
    cardGrad.addColorStop(1, 'rgba(15, 23, 42, 0.94)');
    ctx.fillStyle = cardGrad;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 28);
    ctx.fill();
    ctx.stroke();

    // Medal column
    const medalX = cardX + cardW * 0.28;
    const medalY = cardY + 102;
    ctx.font = '700 12px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.95)';
    ctx.fillText('MEDAL', medalX, cardY + 38);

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
      ctx.arc(medalX, medalY, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(medalX, medalY, 25, 0, Math.PI * 2);
      ctx.stroke();

      ctx.font = '800 24px -apple-system, sans-serif';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('★', medalX, medalY + 1);

      ctx.font = '700 13px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
      ctx.fillStyle = '#E2E8F0';
      ctx.fillText(medal.label, medalX, cardY + 158);
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(medalX, medalY, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = '600 12px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
      ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
      ctx.fillText('Score 10+', medalX, medalY);
    }

    // Divider
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cardX + cardW * 0.54, cardY + 30);
    ctx.lineTo(cardX + cardW * 0.54, cardY + 178);
    ctx.stroke();

    // Score & Best column
    const statX = cardX + cardW * 0.77;
    ctx.font = '700 12px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.95)';
    ctx.fillText('SCORE', statX, cardY + 38);

    ctx.font = '800 38px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(String(displayScore), statX, cardY + 74);

    ctx.font = '700 12px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.95)';
    ctx.fillText(activeModeId === 'classic' ? 'BEST' : `${mode.shortName} BEST`, statX, cardY + 118);

    const shownBest = activeModeId === 'classic' ? bestScore : stats.modeBest[activeModeId] || 0;
    ctx.font = '800 30px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
    ctx.fillStyle = '#FEF08A';
    ctx.fillText(String(shownBest), statX, cardY + 152);

    if (isNewBest) {
      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      ctx.roundRect(statX - 34, cardY + 168, 68, 18, 9);
      ctx.fill();
      ctx.font = '800 9.5px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('NEW BEST', statX, cardY + 177.5);
    }

    // Bottom Run Coins bar inside card
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.beginPath();
    ctx.moveTo(cardX + 20, cardY + 196);
    ctx.lineTo(cardX + cardW - 20, cardY + 196);
    ctx.stroke();

    ctx.font = '700 14px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
    ctx.fillStyle = '#FDE047';
    ctx.fillText(`+${runCoins.toLocaleString()} Coins   •   Bank: ${totalCoins.toLocaleString()}`, W / 2, cardY + 222);

    if (hasRunAch) {
      const unlockedCosmetics = runUnlockedAchievements.filter((a) =>
        Boolean(a.unlocksSkin || a.unlocksTheme || a.unlocksTrail || a.unlocksCompanion)
      );
      const isCosmeticHighlight = unlockedCosmetics.length > 0;
      ctx.fillStyle = isCosmeticHighlight ? 'rgba(56, 189, 248, 0.18)' : 'rgba(52, 211, 153, 0.18)';
      ctx.strokeStyle = isCosmeticHighlight ? 'rgba(103, 232, 249, 0.5)' : 'rgba(52, 211, 153, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(cardX + 22, cardY + 239, cardW - 44, 24, 12);
      ctx.fill();
      ctx.stroke();

      ctx.font = '700 12px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
      ctx.fillStyle = isCosmeticHighlight ? '#BAE6FD' : '#A7F3D0';
      let label;
      if (runUnlockedAchievements.length === 1) {
        const only = runUnlockedAchievements[0];
        if (only.unlocksSkin && SKIN_BY_ID[only.unlocksSkin]) {
          label = `✦ New Bird Skin: ${SKIN_BY_ID[only.unlocksSkin].name}!`;
        } else if (only.unlocksTheme && THEMES[only.unlocksTheme]) {
          label = `✦ New World: ${THEMES[only.unlocksTheme].name}!`;
        } else if (only.unlocksTrail && TRAIL_BY_ID[only.unlocksTrail]) {
          label = `✦ New Trail: ${TRAIL_BY_ID[only.unlocksTrail].name}!`;
        } else if (only.unlocksCompanion && COMPANION_BY_ID[only.unlocksCompanion]) {
          label = `✦ New Buddy: ${COMPANION_BY_ID[only.unlocksCompanion].name}!`;
        } else {
          label = `✦ Sanctuary Upgrade: ${only.name}!`;
        }
      } else if (unlockedCosmetics.length > 0) {
        label = `✦ ${runUnlockedAchievements.length} Feats & ${unlockedCosmetics.length} New Unlock${
          unlockedCosmetics.length > 1 ? 's' : ''
        }!`;
      } else {
        label = `✦ ${runUnlockedAchievements.length} New Sanctuary Upgrades Built!`;
      }
      ctx.fillText(label, W / 2, cardY + 251.5);
    }

    // Side-by-side Action Pills: "Play Again" + "Shop"
    const gap = 10;
    const totalW = cardW;
    const playW = Math.round(totalW * 0.62);
    const shopW = totalW - playW - gap;
    const btnH = 54;
    const btnY = cardY + cardH + 20;

    goPlayBtn = { x: cardX, y: btnY, w: playW, h: btnH };
    goShopBtn = { x: cardX + playW + gap, y: btnY, w: shopW, h: btnH };

    // Play Again pill
    const playGrad = ctx.createLinearGradient(goPlayBtn.x, btnY, goPlayBtn.x, btnY + btnH);
    playGrad.addColorStop(0, '#34D399');
    playGrad.addColorStop(1, '#059669');
    ctx.save();
    ctx.shadowColor = 'rgba(16, 185, 129, 0.45)';
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = playGrad;
    ctx.beginPath();
    ctx.roundRect(goPlayBtn.x, goPlayBtn.y, goPlayBtn.w, goPlayBtn.h, 27);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(goPlayBtn.x + 0.75, goPlayBtn.y + 0.75, goPlayBtn.w - 1.5, goPlayBtn.h - 1.5, 26.25);
    ctx.stroke();
    ctx.font = '800 17px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('Play Again', goPlayBtn.x + goPlayBtn.w / 2, btnY + btnH / 2 + 1);

    // Shop pill
    const affordable = hasAffordableShopItem();
    const shopGrad = ctx.createLinearGradient(goShopBtn.x, btnY, goShopBtn.x, btnY + btnH);
    if (affordable) {
      shopGrad.addColorStop(0, '#FDE047');
      shopGrad.addColorStop(1, '#EAB308');
    } else {
      shopGrad.addColorStop(0, 'rgba(51, 65, 85, 0.92)');
      shopGrad.addColorStop(1, 'rgba(30, 41, 59, 0.96)');
    }
    ctx.save();
    if (affordable) {
      ctx.shadowColor = 'rgba(234, 179, 8, 0.42)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 5;
    }
    ctx.fillStyle = shopGrad;
    ctx.beginPath();
    ctx.roundRect(goShopBtn.x, goShopBtn.y, goShopBtn.w, goShopBtn.h, 27);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = affordable ? 'rgba(255, 255, 255, 0.5)' : 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(goShopBtn.x + 0.75, goShopBtn.y + 0.75, goShopBtn.w - 1.5, goShopBtn.h - 1.5, 26.25);
    ctx.stroke();

    ctx.font = '800 16px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
    ctx.fillStyle = affordable ? '#0F172A' : '#FFFFFF';
    ctx.fillText('Shop', goShopBtn.x + goShopBtn.w / 2, btnY + btnH / 2 + 1);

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
    drawCoins();
    drawGround(theme);
    drawStartSanctuaryBack(theme);
    drawTrail();
    drawEffects();
    drawCompanion();
    drawBirdSprite(ctx, getSkin(), {
      x: bird.x,
      y: bird.y,
      rotation: bird.rotation,
      wingPhase: bird.wingPhase,
      scale: 1,
      time: elapsed
    });
    drawStartSanctuaryFront(theme);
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
      const t = e.touches[0];
      handleCanvasTap(t ? t.clientX : undefined, t ? t.clientY : undefined);
    },
    { passive: false }
  );

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' || performance.now() - lastTouchTs < 350) return;
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    handleCanvasTap(e.clientX, e.clientY);
  });

  document.addEventListener('gesturestart', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'Escape' && isModalOpen()) {
      e.preventDefault();
      if (shopOpen) closeShop();
      if (achOpen) closeAchievements();
      if (modeOpen) closeModeModal();
      return;
    }
    if (e.code === 'KeyS') {
      e.preventDefault();
      if (shopOpen) closeShop();
      else openShop();
      return;
    }
    if (e.code === 'KeyA') {
      e.preventDefault();
      if (achOpen) closeAchievements();
      else openAchievements();
      return;
    }
    if (isModalOpen()) return;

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

  btnAchievements.addEventListener('click', (e) => {
    e.stopPropagation();
    openAchievements();
  });
  hudBestPill.addEventListener('click', (e) => {
    e.stopPropagation();
    openAchievements();
  });
  btnAchClose.addEventListener('click', (e) => {
    e.stopPropagation();
    closeAchievements();
  });
  achBackdrop.addEventListener('click', (e) => {
    e.stopPropagation();
    closeAchievements();
  });
  if (tabAchSanctuary) {
    tabAchSanctuary.addEventListener('click', (e) => {
      e.stopPropagation();
      setAchTab('sanctuary');
    });
  }
  if (tabAchSkins) {
    tabAchSkins.addEventListener('click', (e) => {
      e.stopPropagation();
      setAchTab('skins');
    });
  }
  if (tabAchMastery) {
    tabAchMastery.addEventListener('click', (e) => {
      e.stopPropagation();
      setAchTab('mastery');
    });
  }

  btnShop.addEventListener('click', (e) => {
    e.stopPropagation();
    openShop();
  });
  hudCoinPill.addEventListener('click', (e) => {
    e.stopPropagation();
    openShop();
  });
  btnShopClose.addEventListener('click', (e) => {
    e.stopPropagation();
    closeShop();
  });
  shopBackdrop.addEventListener('click', (e) => {
    e.stopPropagation();
    closeShop();
  });
  if (tabShopSkins) {
    tabShopSkins.addEventListener('click', (e) => {
      e.stopPropagation();
      setShopTab('skins');
    });
  }
  if (tabShopThemes) {
    tabShopThemes.addEventListener('click', (e) => {
      e.stopPropagation();
      setShopTab('themes');
    });
  }
  if (tabShopTrails) {
    tabShopTrails.addEventListener('click', (e) => {
      e.stopPropagation();
      setShopTab('trails');
    });
  }
  if (tabShopCompanions) {
    tabShopCompanions.addEventListener('click', (e) => {
      e.stopPropagation();
      setShopTab('companions');
    });
  }
  if (btnModePill) {
    btnModePill.addEventListener('click', (e) => {
      e.stopPropagation();
      openModeModal();
    });
  }
  if (btnModeClose) {
    btnModeClose.addEventListener('click', (e) => {
      e.stopPropagation();
      closeModeModal();
    });
  }
  if (modeBackdrop) {
    modeBackdrop.addEventListener('click', (e) => {
      e.stopPropagation();
      closeModeModal();
    });
  }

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

  // Flight-safe automatic update detection (works on both Cloud Run & GitHub Pages)
  let loadedBuildFingerprint = null;
  let pendingAppUpdate = false;
  let lastUpdateCheckAt = 0;

  function hashText(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16);
  }

  async function fetchBuildFingerprint() {
    if (!window.fetch || !/^https?:$/.test(window.location.protocol)) return null;
    try {
      const assets = ['./index.html', './style.css', './catalog.js', './game.js'];
      const responses = await Promise.all(assets.map((url) => fetch(url, { cache: 'no-cache' })));
      if (responses.some((r) => !r.ok)) return null;
      const bodies = await Promise.all(responses.map((r) => r.text()));
      return bodies.map(hashText).join('-');
    } catch {
      return null;
    }
  }

  function applyPendingUpdateIfSafe() {
    if (!pendingAppUpdate) return;
    if (state !== 'ready' || isModalOpen()) return;
    pendingAppUpdate = false;
    window.location.reload();
  }

  async function checkForAppUpdate(force = false) {
    const now = Date.now();
    if (!force && now - lastUpdateCheckAt < 12000) return;
    lastUpdateCheckAt = now;

    const latest = await fetchBuildFingerprint();
    if (!latest) return;
    if (loadedBuildFingerprint === null) {
      loadedBuildFingerprint = latest;
      return;
    }
    if (latest !== loadedBuildFingerprint) {
      pendingAppUpdate = true;
      applyPendingUpdateIfSafe();
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state === 'playing') {
      togglePause();
    } else if (!document.hidden) {
      checkForAppUpdate();
    }
  });

  window.addEventListener('pageshow', (e) => {
    if (e.persisted) checkForAppUpdate(true);
  });

  window.addEventListener('focus', () => {
    checkForAppUpdate();
  });

  setInterval(() => {
    if (!document.hidden && state === 'ready') {
      checkForAppUpdate();
    }
  }, 60000);

  // Retroactively unlock any achievements already earned by saved high scores / skins
  evaluateAchievements({ silent: true });

  if (window.__FLAPPY_ENABLE_TEST_HOOK__) {
    window.__FLAPPY_TEST__ = {
      getSnapshot: () => ({
        state,
        score,
        bestScore,
        totalCoins,
        activeModeId,
        equippedSkinId,
        equippedTrailId,
        equippedCompanionId,
        unlockedSkins: Array.from(unlockedSkins),
        unlockedThemes: Array.from(unlockedThemes),
        unlockedTrails: Array.from(unlockedTrails),
        unlockedCompanions: Array.from(unlockedCompanions),
        unlockedAchievements: Array.from(unlockedAchievements),
        hasAffordableSkin: hasAffordableSkin(),
        hasAffordableTheme: hasAffordableTheme(),
        hasAffordableTrail: hasAffordableTrail(),
        hasAffordableCompanion: hasAffordableCompanion(),
        hasAffordableShopItem: hasAffordableShopItem(),
        stats: JSON.parse(JSON.stringify(stats))
      }),
      setActiveMode: (id) => setActiveMode(id),
      setState: (next) => {
        state = next;
      },
      setCoins: (n) => {
        totalCoins = n;
        safeSet(STORAGE_KEY_COINS, totalCoins);
      },
      setAchievements: (ids) => {
        unlockedAchievements = new Set(ids);
      },
      simulateScore: (pts) => {
        score = pts;
        stats.totalPipes += pts;
        if (pts > (stats.modeBest[activeModeId] || 0)) {
          stats.modeBest[activeModeId] = pts;
        }
        const activeThemeKey = THEME_ORDER[themeIndex];
        if (pts > (stats.themeBest[activeThemeKey] || 0)) {
          stats.themeBest[activeThemeKey] = pts;
        }
        if (activeModeId === 'classic' && pts > bestScore) {
          bestScore = pts;
          safeSet(STORAGE_KEY_BEST, bestScore);
        }
        saveStats();
        evaluateAchievements({ silent: true });
      },
      getMedal,
      drawBirdSprite,
      drawThemePreview,
      drawSky,
      drawModernSkyline,
      drawMotes,
      drawModernPipeRect,
      drawStartSanctuaryBack,
      drawStartSanctuaryFront,
      drawTrail,
      getTrailPreviewFn: () => (typeof drawTrailPreview === 'function' ? drawTrailPreview : null),
      getCompanionSpriteFn: () => (typeof drawCompanionSprite === 'function' ? drawCompanionSprite : null),
      openModeModal: () => (typeof openModeModal === 'function' ? openModeModal() : false),
      openShop,
      setShopTab,
      openAchievements,
      setAchTab,
      recordShopSpend,
      evaluateAchievements,
      render
    };
  }

  let lastFrame = performance.now();
  function loop(now) {
    const dt = Math.min((now - lastFrame) / 1000, 0.05);
    lastFrame = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  resetToReady(false);
  checkForAppUpdate(true);
  requestAnimationFrame(loop);
})();
