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

  // 20 distinct cosmetic skins (10 coin-purchasable Shop Birds + 10 Achievement Birds) with unique accessories & trails
  const BIRD_SKINS = [
    {
      id: 'solar',
      name: 'Solar Classic',
      tier: 'starter',
      price: 0,
      top: '#FEF08A',
      mid: '#FACC15',
      deep: '#EA580C',
      wing: '#FFFBEB',
      wingEdge: '#FDE68A',
      beakTop: '#FDBA74',
      beakMid: '#F97316',
      beakDeep: '#C2410C',
      trail: 'rgba(254, 240, 138, 0.55)',
      glow: 'rgba(250, 204, 21, 0.45)',
      accessory: 'crest'
    },
    {
      id: 'glacier',
      name: 'Glacier Frost',
      tier: 'rare',
      price: 10,
      top: '#E0F2FE',
      mid: '#38BDF8',
      deep: '#0369A1',
      wing: '#F0F9FF',
      wingEdge: '#BAE6FD',
      beakTop: '#BAE6FD',
      beakMid: '#0EA5E9',
      beakDeep: '#075985',
      trail: 'rgba(186, 230, 253, 0.62)',
      glow: 'rgba(56, 189, 248, 0.5)',
      accessory: 'ice'
    },
    {
      id: 'coral',
      name: 'Coral Sunset',
      tier: 'rare',
      price: 15,
      top: '#FFE4E6',
      mid: '#FB7185',
      deep: '#BE123C',
      wing: '#FFF1F2',
      wingEdge: '#FECDD3',
      beakTop: '#FDE68A',
      beakMid: '#F59E0B',
      beakDeep: '#B45309',
      trail: 'rgba(254, 205, 211, 0.58)',
      glow: 'rgba(251, 113, 133, 0.48)',
      accessory: 'crest'
    },
    {
      id: 'jade',
      name: 'Emerald Sprout',
      tier: 'rare',
      price: 20,
      top: '#D1FAE5',
      mid: '#34D399',
      deep: '#047857',
      wing: '#ECFDF5',
      wingEdge: '#A7F3D0',
      beakTop: '#FEF08A',
      beakMid: '#F59E0B',
      beakDeep: '#B45309',
      trail: 'rgba(167, 243, 208, 0.6)',
      glow: 'rgba(52, 211, 153, 0.48)',
      accessory: 'leaf'
    },
    {
      id: 'neon',
      name: 'Neon Pulse',
      tier: 'epic',
      price: 30,
      top: '#67E8F9',
      mid: '#4F46E5',
      deep: '#1E1B4B',
      wing: '#F472B6',
      wingEdge: '#DB2777',
      beakTop: '#67E8F9',
      beakMid: '#06B6D4',
      beakDeep: '#0E7490',
      trail: 'rgba(244, 114, 182, 0.65)',
      glow: 'rgba(34, 211, 238, 0.6)',
      accessory: 'neon'
    },
    {
      id: 'bubblegum',
      name: 'Cotton Cloud',
      tier: 'epic',
      price: 40,
      top: '#FDF2F8',
      mid: '#F472B6',
      deep: '#9333EA',
      wing: '#FCE7F3',
      wingEdge: '#FBCFE8',
      beakTop: '#FEF08A',
      beakMid: '#FBBF24',
      beakDeep: '#D97706',
      trail: 'rgba(249, 168, 212, 0.65)',
      glow: 'rgba(244, 114, 182, 0.5)',
      accessory: 'bow'
    },
    {
      id: 'royal',
      name: 'Royal Majesty',
      tier: 'epic',
      price: 55,
      top: '#E9D5FF',
      mid: '#9333EA',
      deep: '#4C1D95',
      wing: '#FEF9C3',
      wingEdge: '#FACC15',
      beakTop: '#FEF08A',
      beakMid: '#EAB308',
      beakDeep: '#A16207',
      trail: 'rgba(250, 204, 21, 0.62)',
      glow: 'rgba(168, 85, 247, 0.55)',
      accessory: 'crown'
    },
    {
      id: 'mecha',
      name: 'Cyber Mecha',
      tier: 'epic',
      price: 75,
      top: '#F8FAFC',
      mid: '#94A3B8',
      deep: '#334155',
      wing: '#CBD5E1',
      wingEdge: '#64748B',
      beakTop: '#38BDF8',
      beakMid: '#0284C7',
      beakDeep: '#0C4A6E',
      trail: 'rgba(56, 189, 248, 0.68)',
      glow: 'rgba(56, 189, 248, 0.55)',
      accessory: 'visor'
    },
    {
      id: 'phoenix',
      name: 'Inferno Phoenix',
      tier: 'legendary',
      price: 100,
      top: '#FEF08A',
      mid: '#F97316',
      deep: '#991B1B',
      wing: '#FDE047',
      wingEdge: '#EF4444',
      beakTop: '#FEF9C3',
      beakMid: '#FACC15',
      beakDeep: '#CA8A04',
      trail: 'rgba(251, 146, 60, 0.72)',
      glow: 'rgba(249, 115, 22, 0.65)',
      accessory: 'flame'
    },
    {
      id: 'cosmic',
      name: 'Cosmic Astral',
      tier: 'legendary',
      price: 150,
      top: '#C084FC',
      mid: '#312E81',
      deep: '#090D1F',
      wing: '#38BDF8',
      wingEdge: '#818CF8',
      beakTop: '#FEF08A',
      beakMid: '#FACC15',
      beakDeep: '#B45309',
      trail: 'rainbow',
      glow: 'rgba(192, 132, 252, 0.65)',
      accessory: 'halo'
    },
    // 10 Exclusive Achievement-Unlocked Bird Skins (each unlocked by its matching Skin Feat)
    {
      id: 'aviator',
      name: 'Ace Aviator',
      tier: 'rare',
      price: 0,
      unlockType: 'achievement',
      achievementId: 'skin_ach_flights_25',
      top: '#FDE68A',
      mid: '#D97706',
      deep: '#78350F',
      wing: '#FFFBEB',
      wingEdge: '#F59E0B',
      beakTop: '#FDE68A',
      beakMid: '#F59E0B',
      beakDeep: '#92400E',
      trail: 'rgba(255, 251, 235, 0.66)',
      glow: 'rgba(245, 158, 11, 0.5)',
      accessory: 'aviator'
    },
    {
      id: 'midas',
      name: 'Gilded Midas',
      tier: 'rare',
      price: 0,
      unlockType: 'achievement',
      achievementId: 'skin_ach_coin_streak_15',
      top: '#FEFCE8',
      mid: '#FACC15',
      deep: '#A16207',
      wing: '#FEF9C3',
      wingEdge: '#CA8A04',
      beakTop: '#FEF9C3',
      beakMid: '#EAB308',
      beakDeep: '#854D0E',
      trail: 'gold_shimmer',
      glow: 'rgba(250, 204, 21, 0.68)',
      accessory: 'midas'
    },
    {
      id: 'samurai',
      name: 'Ronin Blade',
      tier: 'epic',
      price: 0,
      unlockType: 'achievement',
      achievementId: 'skin_ach_precision_10',
      top: '#FFF1F2',
      mid: '#E11D48',
      deep: '#4C0519',
      wing: '#475569',
      wingEdge: '#0F172A',
      beakTop: '#FEF08A',
      beakMid: '#EAB308',
      beakDeep: '#92400E',
      trail: 'rgba(244, 63, 94, 0.72)',
      glow: 'rgba(225, 29, 72, 0.56)',
      accessory: 'samurai'
    },
    {
      id: 'phantom',
      name: 'Spectral Wraith',
      tier: 'epic',
      price: 0,
      unlockType: 'achievement',
      achievementId: 'skin_ach_close_calls_30',
      top: '#ECFEFF',
      mid: '#22D3EE',
      deep: '#4C1D95',
      wing: '#A5F3FC',
      wingEdge: '#8B5CF6',
      beakTop: '#CFFAFE',
      beakMid: '#38BDF8',
      beakDeep: '#4338CA',
      trail: 'spectral',
      glow: 'rgba(34, 211, 238, 0.68)',
      accessory: 'phantom'
    },
    {
      id: 'jade_wyrm',
      name: 'Jade Wyrm',
      tier: 'epic',
      price: 0,
      unlockType: 'achievement',
      achievementId: 'skin_ach_lifetime_coins_500',
      top: '#A7F3D0',
      mid: '#10B981',
      deep: '#064E3B',
      wing: '#6EE7B7',
      wingEdge: '#047857',
      beakTop: '#FEF08A',
      beakMid: '#F59E0B',
      beakDeep: '#92400E',
      trail: 'rgba(52, 211, 153, 0.72)',
      glow: 'rgba(16, 185, 129, 0.62)',
      accessory: 'wyrm'
    },
    {
      id: 'eclipse',
      name: 'Solar Eclipse',
      tier: 'legendary',
      price: 0,
      unlockType: 'achievement',
      achievementId: 'skin_ach_dark_200',
      top: '#312E81',
      mid: '#0F172A',
      deep: '#020617',
      wing: '#1E1B4B',
      wingEdge: '#F97316',
      beakTop: '#FEF08A',
      beakMid: '#F97316',
      beakDeep: '#9A3412',
      trail: 'eclipse',
      glow: 'rgba(249, 115, 22, 0.75)',
      accessory: 'eclipse'
    },
    {
      id: 'valkyrie',
      name: 'Tempest Valkyrie',
      tier: 'legendary',
      price: 0,
      unlockType: 'achievement',
      achievementId: 'skin_ach_score_400',
      top: '#F0F9FF',
      mid: '#0284C7',
      deep: '#1E1B4B',
      wing: '#F8FAFC',
      wingEdge: '#38BDF8',
      beakTop: '#FEF9C3',
      beakMid: '#FACC15',
      beakDeep: '#B45309',
      trail: 'lightning',
      glow: 'rgba(56, 189, 248, 0.72)',
      accessory: 'valkyrie'
    },
    {
      id: 'kitsune',
      name: 'Kitsune Blossom',
      tier: 'legendary',
      price: 0,
      unlockType: 'achievement',
      achievementId: 'skin_ach_worlds_200',
      top: '#FFFFFF',
      mid: '#FCE7F3',
      deep: '#EC4899',
      wing: '#FFF1F2',
      wingEdge: '#F472B6',
      beakTop: '#FDE68A',
      beakMid: '#FB7185',
      beakDeep: '#BE123C',
      trail: 'sakura',
      glow: 'rgba(244, 114, 182, 0.64)',
      accessory: 'kitsune'
    },
    {
      id: 'magma_titan',
      name: 'Magma Warden',
      tier: 'mythic',
      price: 0,
      unlockType: 'achievement',
      achievementId: 'skin_ach_pipes_2500',
      top: '#57534E',
      mid: '#292524',
      deep: '#0C0A09',
      wing: '#44403C',
      wingEdge: '#EA580C',
      beakTop: '#FEF08A',
      beakMid: '#F97316',
      beakDeep: '#B91C1C',
      trail: 'magma',
      glow: 'rgba(234, 88, 12, 0.72)',
      accessory: 'magma'
    },
    {
      id: 'prism_seraph',
      name: 'Prism Seraph',
      tier: 'apex',
      price: 0,
      unlockType: 'achievement',
      achievementId: 'skin_ach_score_600',
      top: '#FFFFFF',
      mid: '#E0F2FE',
      deep: '#A855F7',
      wing: '#FEF9C3',
      wingEdge: '#67E8F9',
      beakTop: '#FEF9C3',
      beakMid: '#FACC15',
      beakDeep: '#C084FC',
      trail: 'prism',
      glow: 'rgba(103, 232, 249, 0.78)',
      accessory: 'seraph'
    }
  ];

  // 30 Achievements: 20 Sanctuary Achievements (building visual layers onto the starting pillar & nest)
  // + 10 Skin Feats (each permanently unlocking an exclusive bird skin), tuned for high-skill players up to 1,000+!
  const ACHIEVEMENTS = [
    {
      id: 'score_15',
      name: 'Meadow Perch',
      icon: '🌼',
      tier: 'starter',
      desc: 'Score 15 in a single flight',
      visualLabel: 'Adds mossy base & wildflowers',
      toastVisual: 'Wildflowers added to your pillar & nest',
      reward: 5,
      check: (c) => c.peakScore >= 15,
      progress: (c) => ({ current: Math.min(15, c.peakScore), target: 15, label: `${Math.min(15, c.peakScore)} / 15` })
    },
    {
      id: 'score_50',
      name: 'Marble Spire',
      icon: '🏛️',
      tier: 'rare',
      desc: 'Score 50 in a single flight',
      visualLabel: 'Carves fluted column & stepped plinth',
      toastVisual: 'Fluted marble stonework carved on pillar',
      reward: 10,
      check: (c) => c.peakScore >= 50,
      progress: (c) => ({ current: Math.min(50, c.peakScore), target: 50, label: `${Math.min(50, c.peakScore)} / 50` })
    },
    {
      id: 'score_100',
      name: 'Verdant Climb',
      icon: '🌿',
      tier: 'rare',
      desc: 'Score 100 in a single flight',
      visualLabel: 'Grows climbing ivy & blossoms on pillar',
      toastVisual: 'Blooming emerald vines added to pillar',
      reward: 20,
      check: (c) => c.peakScore >= 100,
      progress: (c) => ({ current: Math.min(100, c.peakScore), target: 100, label: `${Math.min(100, c.peakScore)} / 100` })
    },
    {
      id: 'score_200',
      name: 'Gilded Sovereign',
      icon: '👑',
      tier: 'epic',
      desc: 'Score 200 in a single flight',
      visualLabel: 'Gilds pillar trim & weaves gold into nest',
      toastVisual: 'Gold trim & gilded nest unlocked',
      reward: 35,
      check: (c) => c.peakScore >= 200,
      progress: (c) => ({ current: Math.min(200, c.peakScore), target: 200, label: `${Math.min(200, c.peakScore)} / 200` })
    },
    {
      id: 'score_300',
      name: 'Sky Empress',
      icon: '🚩',
      tier: 'legendary',
      desc: 'Score 300 in a single flight',
      visualLabel: 'Hangs swaying royal crimson & gold banner',
      toastVisual: 'Royal tapestry banner added to pillar',
      reward: 50,
      check: (c) => c.peakScore >= 300,
      progress: (c) => ({ current: Math.min(300, c.peakScore), target: 300, label: `${Math.min(300, c.peakScore)} / 300` })
    },
    {
      id: 'score_500',
      name: 'Mythic Ascension',
      icon: '✨',
      tier: 'mythic',
      desc: 'Score 500 in a single flight',
      visualLabel: 'Raises celestial starlight arch & halo',
      toastVisual: 'Celestial sanctuary arch raised above nest',
      reward: 100,
      check: (c) => c.peakScore >= 500,
      progress: (c) => ({ current: Math.min(500, c.peakScore), target: 500, label: `${Math.min(500, c.peakScore)} / 500` })
    },
    {
      id: 'score_750',
      name: 'Solar Citadel',
      icon: '☀️',
      tier: 'mythic',
      desc: 'Score 750 in a single flight',
      visualLabel: 'Casts golden sunbeams & floating rune halo',
      toastVisual: 'Radiant sunbeams & rune halo added to pillar',
      reward: 125,
      check: (c) => c.peakScore >= 750,
      progress: (c) => ({ current: Math.min(750, c.peakScore), target: 750, label: `${Math.min(750, c.peakScore)} / 750` })
    },
    {
      id: 'score_1000',
      name: 'Immortal Apex',
      icon: '💎',
      tier: 'apex',
      desc: 'Score 1,000 in a single flight',
      visualLabel: 'Levitates a prismatic diamond crest above arch',
      toastVisual: 'Levitating prismatic diamond crest unlocked',
      reward: 200,
      check: (c) => c.peakScore >= 1000,
      progress: (c) => ({
        current: Math.min(1000, c.peakScore),
        target: 1000,
        label: `${Math.min(1000, c.peakScore).toLocaleString()} / 1,000`
      })
    },
    {
      id: 'pipes_250',
      name: 'Cozy Clutch',
      icon: '🥚',
      tier: 'rare',
      desc: 'Clear 250 total pipes across all runs',
      visualLabel: 'Lines nest with down & speckled pastel eggs',
      toastVisual: 'Speckled eggs & feather cushion added',
      reward: 15,
      check: (c) => c.stats.totalPipes >= 250,
      progress: (c) => ({
        current: Math.min(250, c.stats.totalPipes),
        target: 250,
        label: `${Math.min(250, c.stats.totalPipes)} / 250`
      })
    },
    {
      id: 'pipes_1000',
      name: 'Winged Monument',
      icon: '🪽',
      tier: 'legendary',
      desc: 'Clear 1,000 total pipes across all runs',
      visualLabel: 'Sculpts marble & gold wings onto pillar',
      toastVisual: 'Sculpted angel wings added to pillar',
      reward: 40,
      check: (c) => c.stats.totalPipes >= 1000,
      progress: (c) => ({
        current: Math.min(1000, c.stats.totalPipes),
        target: 1000,
        label: `${Math.min(1000, c.stats.totalPipes).toLocaleString()} / 1,000`
      })
    },
    {
      id: 'pipes_5000',
      name: 'Eternal Odyssey',
      icon: '⚡',
      tier: 'mythic',
      desc: 'Clear 5,000 total pipes across all runs',
      visualLabel: 'Raises twin glowing sentinel obelisks',
      toastVisual: 'Twin sentinel obelisks raised beside pillar',
      reward: 100,
      check: (c) => c.stats.totalPipes >= 5000,
      progress: (c) => ({
        current: Math.min(5000, c.stats.totalPipes),
        target: 5000,
        label: `${Math.min(5000, c.stats.totalPipes).toLocaleString()} / 5,000`
      })
    },
    {
      id: 'run_coins_75',
      name: 'Golden Hoard',
      icon: '🪙',
      tier: 'epic',
      desc: 'Collect 75 coins in a single flight',
      visualLabel: 'Piles glittering treasure at pillar & nest',
      toastVisual: 'Glittering coin hoard added to base & nest',
      reward: 25,
      check: (c) => c.peakRunCoins >= 75,
      progress: (c) => ({ current: Math.min(75, c.peakRunCoins), target: 75, label: `${Math.min(75, c.peakRunCoins)} / 75` })
    },
    {
      id: 'run_coins_150',
      name: "Dragon's Vault",
      icon: '💰',
      tier: 'legendary',
      desc: 'Collect 150 coins in a single flight',
      visualLabel: 'Places a jeweled treasure chest at pillar base',
      toastVisual: 'Jeweled treasure chest placed beside pillar',
      reward: 75,
      check: (c) => c.peakRunCoins >= 150,
      progress: (c) => ({ current: Math.min(150, c.peakRunCoins), target: 150, label: `${Math.min(150, c.peakRunCoins)} / 150` })
    },
    {
      id: 'run_coins_300',
      name: 'Midas Ascension',
      icon: '🏆',
      tier: 'apex',
      desc: 'Collect 300 coins in a single flight',
      visualLabel: 'Radiates golden aura & rising gold sparks',
      toastVisual: 'Midas golden aura awakened around your nest',
      reward: 150,
      check: (c) => c.peakRunCoins >= 300,
      progress: (c) => ({ current: Math.min(300, c.peakRunCoins), target: 300, label: `${Math.min(300, c.peakRunCoins)} / 300` })
    },
    {
      id: 'star_coins_25',
      name: 'Starlight Keeper',
      icon: '🏮',
      tier: 'epic',
      desc: 'Collect 25 Star Coins (★) across all runs',
      visualLabel: 'Hangs twin glowing starlight lanterns',
      toastVisual: 'Glowing starlight lanterns hung on pillar',
      reward: 25,
      check: (c) => c.stats.totalStarCoins >= 25,
      progress: (c) => ({
        current: Math.min(25, c.stats.totalStarCoins),
        target: 25,
        label: `${Math.min(25, c.stats.totalStarCoins)} / 25`
      })
    },
    {
      id: 'star_coins_100',
      name: 'Constellation Warden',
      icon: '🌠',
      tier: 'mythic',
      desc: 'Collect 100 Star Coins (★) across all runs',
      visualLabel: 'Weaves a glowing bird constellation above nest',
      toastVisual: 'Starlight bird constellation woven overhead',
      reward: 80,
      check: (c) => c.stats.totalStarCoins >= 100,
      progress: (c) => ({
        current: Math.min(100, c.stats.totalStarCoins),
        target: 100,
        label: `${Math.min(100, c.stats.totalStarCoins)} / 100`
      })
    },
    {
      id: 'run_stars_25',
      name: 'Shooting Star',
      icon: '☄️',
      tier: 'legendary',
      desc: 'Collect 25 Star Coins (★) in a single flight',
      visualLabel: 'Sends radiant shooting stars across sanctuary sky',
      toastVisual: 'Shooting stars now streak behind your sanctuary',
      reward: 90,
      check: (c) => c.peakRunStarCoins >= 25,
      progress: (c) => ({
        current: Math.min(25, c.peakRunStarCoins),
        target: 25,
        label: `${Math.min(25, c.peakRunStarCoins)} / 25`
      })
    },
    {
      id: 'all_themes',
      name: 'Solstice Flyer',
      icon: '🌗',
      tier: 'rare',
      desc: 'Score 25+ in Day, Sunset & Night skies',
      visualLabel: 'Sets glowing Sun & Moon crystal into pillar',
      toastVisual: 'Sun-Moon crystal crest set into pillar',
      reward: 20,
      check: (c) => c.themesCleared >= 3,
      progress: (c) => {
        const tb = c.stats.themeBest;
        const marks = [
          tb.day >= 25 ? '☀✓' : '☀',
          tb.sunset >= 25 ? '🌅✓' : '🌅',
          tb.night >= 25 ? '🌙✓' : '🌙'
        ].join(' ');
        return { current: c.themesCleared, target: 3, label: `${c.themesCleared}/3 (${marks})` };
      }
    },
    {
      id: 'world_master',
      name: 'Realm Conqueror',
      icon: '🌍',
      tier: 'mythic',
      desc: 'Score 100+ in 5 different World Themes',
      visualLabel: 'Orbits 5 elemental realm gems around pillar',
      toastVisual: 'Elemental realm gems now orbit your pillar',
      reward: 120,
      check: (c) => c.worldsMastered >= 5,
      progress: (c) => ({
        current: Math.min(5, c.worldsMastered),
        target: 5,
        label: `${Math.min(5, c.worldsMastered)} / 5 Worlds`
      })
    },
    {
      id: 'skins_5',
      name: 'Enchanted Roost',
      icon: '🦋',
      tier: 'epic',
      desc: 'Unlock 5 different bird skins',
      visualLabel: 'Ties silk nest ribbon & summons butterflies',
      toastVisual: 'Silk ribbon & butterflies added to nest',
      reward: 30,
      check: (c) => c.skinsOwned >= 5,
      progress: (c) => ({ current: Math.min(5, c.skinsOwned), target: 5, label: `${Math.min(5, c.skinsOwned)} / 5` })
    },
    // 10 Skin Feat Achievements — each permanently unlocks a unique exclusive bird skin!
    {
      id: 'skin_ach_flights_25',
      category: 'skin',
      unlocksSkin: 'aviator',
      name: 'Sky Veteran',
      icon: '🥽',
      tier: 'rare',
      desc: 'Complete 25 flights with a score of 10+',
      visualLabel: 'Unlocks Ace Aviator bird skin',
      toastVisual: 'Unlocked Bird Skin: Ace Aviator',
      reward: 15,
      check: (c) => c.stats.flightsOver10 >= 25,
      progress: (c) => ({
        current: Math.min(25, c.stats.flightsOver10),
        target: 25,
        label: `${Math.min(25, c.stats.flightsOver10)} / 25`
      })
    },
    {
      id: 'skin_ach_coin_streak_15',
      category: 'skin',
      unlocksSkin: 'midas',
      name: 'Magnet Wings',
      icon: '🧲',
      tier: 'rare',
      desc: 'Collect 15 coins in a row without missing one',
      visualLabel: 'Unlocks Gilded Midas bird skin',
      toastVisual: 'Unlocked Bird Skin: Gilded Midas',
      reward: 20,
      check: (c) => c.peakCoinStreak >= 15,
      progress: (c) => ({
        current: Math.min(15, c.peakCoinStreak),
        target: 15,
        label: `${Math.min(15, c.peakCoinStreak)} / 15`
      })
    },
    {
      id: 'skin_ach_precision_10',
      category: 'skin',
      unlocksSkin: 'samurai',
      name: 'Thread the Needle',
      icon: '🎯',
      tier: 'epic',
      desc: 'Pass dead-center through 10 pipes in a row',
      visualLabel: 'Unlocks Ronin Blade bird skin',
      toastVisual: 'Unlocked Bird Skin: Ronin Blade',
      reward: 25,
      check: (c) => c.peakCenterStreak >= 10,
      progress: (c) => ({
        current: Math.min(10, c.peakCenterStreak),
        target: 10,
        label: `${Math.min(10, c.peakCenterStreak)} / 10`
      })
    },
    {
      id: 'skin_ach_close_calls_30',
      category: 'skin',
      unlocksSkin: 'phantom',
      name: 'Phantom Graze',
      icon: '👻',
      tier: 'epic',
      desc: 'Pull off 30 close calls skimming past pipe edges',
      visualLabel: 'Unlocks Spectral Wraith bird skin',
      toastVisual: 'Unlocked Bird Skin: Spectral Wraith',
      reward: 30,
      check: (c) => c.stats.totalCloseCalls >= 30,
      progress: (c) => ({
        current: Math.min(30, c.stats.totalCloseCalls),
        target: 30,
        label: `${Math.min(30, c.stats.totalCloseCalls)} / 30`
      })
    },
    {
      id: 'skin_ach_lifetime_coins_500',
      category: 'skin',
      unlocksSkin: 'jade_wyrm',
      name: 'Vault Tycoon',
      icon: '🐉',
      tier: 'epic',
      desc: 'Collect 500 lifetime coins across all runs',
      visualLabel: 'Unlocks Jade Wyrm bird skin',
      toastVisual: 'Unlocked Bird Skin: Jade Wyrm',
      reward: 35,
      check: (c) => c.stats.totalCoinsEarned >= 500,
      progress: (c) => ({
        current: Math.min(500, c.stats.totalCoinsEarned),
        target: 500,
        label: `${Math.min(500, c.stats.totalCoinsEarned).toLocaleString()} / 500`
      })
    },
    {
      id: 'skin_ach_dark_200',
      category: 'skin',
      unlocksSkin: 'eclipse',
      name: 'Midnight Ace',
      icon: '🌘',
      tier: 'legendary',
      desc: 'Score 200+ in Night, Arctic, Volcano, Cyberpunk, or Nebula',
      visualLabel: 'Unlocks Solar Eclipse bird skin',
      toastVisual: 'Unlocked Bird Skin: Solar Eclipse',
      reward: 45,
      check: (c) => c.bestDarkScore >= 200,
      progress: (c) => ({
        current: Math.min(200, c.bestDarkScore),
        target: 200,
        label: `${Math.min(200, c.bestDarkScore)} / 200`
      })
    },
    {
      id: 'skin_ach_score_400',
      category: 'skin',
      unlocksSkin: 'valkyrie',
      name: 'Cloudbreaker',
      icon: '🌩️',
      tier: 'legendary',
      desc: 'Score 400 in a single flight',
      visualLabel: 'Unlocks Tempest Valkyrie bird skin',
      toastVisual: 'Unlocked Bird Skin: Tempest Valkyrie',
      reward: 60,
      check: (c) => c.peakScore >= 400,
      progress: (c) => ({
        current: Math.min(400, c.peakScore),
        target: 400,
        label: `${Math.min(400, c.peakScore)} / 400`
      })
    },
    {
      id: 'skin_ach_worlds_200',
      category: 'skin',
      unlocksSkin: 'kitsune',
      name: 'Grand Voyager',
      icon: '🦊',
      tier: 'legendary',
      desc: 'Score 200+ in 3 different World Themes',
      visualLabel: 'Unlocks Kitsune Blossom bird skin',
      toastVisual: 'Unlocked Bird Skin: Kitsune Blossom',
      reward: 75,
      check: (c) => c.worlds200Cleared >= 3,
      progress: (c) => ({
        current: Math.min(3, c.worlds200Cleared),
        target: 3,
        label: `${Math.min(3, c.worlds200Cleared)} / 3 Worlds`
      })
    },
    {
      id: 'skin_ach_pipes_2500',
      category: 'skin',
      unlocksSkin: 'magma_titan',
      name: 'Iron Wings',
      icon: '🌋',
      tier: 'mythic',
      desc: 'Clear 2,500 total pipes across all runs',
      visualLabel: 'Unlocks Magma Warden bird skin',
      toastVisual: 'Unlocked Bird Skin: Magma Warden',
      reward: 90,
      check: (c) => c.stats.totalPipes >= 2500,
      progress: (c) => ({
        current: Math.min(2500, c.stats.totalPipes),
        target: 2500,
        label: `${Math.min(2500, c.stats.totalPipes).toLocaleString()} / 2,500`
      })
    },
    {
      id: 'skin_ach_score_600',
      category: 'skin',
      unlocksSkin: 'prism_seraph',
      name: 'Supernova Sovereign',
      icon: '🪽',
      tier: 'apex',
      desc: 'Score 600 in a single flight',
      visualLabel: 'Unlocks Prism Seraph bird skin',
      toastVisual: 'Unlocked Bird Skin: Prism Seraph',
      reward: 150,
      check: (c) => c.peakScore >= 600,
      progress: (c) => ({
        current: Math.min(600, c.peakScore),
        target: 600,
        label: `${Math.min(600, c.peakScore)} / 600`
      })
    }
  ];

  const SANCTUARY_ACHIEVEMENTS = ACHIEVEMENTS.filter((a) => !a.unlocksSkin);
  const SKIN_ACHIEVEMENTS = ACHIEVEMENTS.filter((a) => Boolean(a.unlocksSkin));
  const SKIN_BY_ID = Object.fromEntries(BIRD_SKINS.map((s) => [s.id, s]));
  const ACH_BY_ID = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));

  const CLASSIC_THEMES = ['day', 'sunset', 'night'];
  const DARK_THEMES = ['night', 'arctic', 'volcano', 'cyberpunk', 'nebula'];
  const THEME_ORDER = ['day', 'sunset', 'night', 'sakura', 'arctic', 'volcano', 'cyberpunk', 'nebula'];
  const THEMES = {
    day: {
      id: 'day',
      name: 'Classic Day',
      subtitle: 'Emerald Classic Pipes',
      tier: 'starter',
      price: 0,
      lighting: 'day',
      pipeStyle: 'classic',
      moteStyle: 'default',
      skylineStyle: 'city',
      hudIcon:
        '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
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
      id: 'sunset',
      name: 'Golden Sunset',
      subtitle: 'Dusk Emerald Pipes',
      tier: 'starter',
      price: 0,
      lighting: 'dusk',
      pipeStyle: 'classic',
      moteStyle: 'default',
      skylineStyle: 'city',
      hudIcon:
        '<path d="M12 10V2M4.93 10.93l1.41 1.41M2 18h2M20 18h2M19.07 10.93l1.41 1.41M22 22H2M16 18a4 4 0 0 0-8 0"/>',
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
      id: 'night',
      name: 'Aurora Night',
      subtitle: 'Moonlit Teal Pipes',
      tier: 'starter',
      price: 0,
      lighting: 'dark',
      pipeStyle: 'classic',
      moteStyle: 'default',
      skylineStyle: 'city',
      hudIcon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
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
      aurora: true,
      auroraColors: ['rgba(45, 212, 191, 0)', 'rgba(45, 212, 191, 0.16)', 'rgba(139, 92, 246, 0.14)']
    },
    sakura: {
      id: 'sakura',
      name: 'Sakura Shrine',
      subtitle: 'Crimson Lacquer Pipes',
      tier: 'rare',
      price: 35,
      lighting: 'dusk',
      pipeStyle: 'lacquer',
      moteStyle: 'petals',
      skylineStyle: 'pagoda',
      hudIcon:
        '<circle cx="12" cy="12" r="2.2"/><path d="M12 4.5c1.5 0 2.5 1.8 1.5 3.6-1 1.7-2 1.7-3 0C9.5 6.3 10.5 4.5 12 4.5Z"/><path d="M19.1 9.7c.5 1.4-.9 3-2.9 2.6-2-.4-2.3-1.3-.9-2.8 1.4-1.5 3.3-1.2 3.8.2Z"/><path d="M16.4 18.1c-1.2.9-3.1.1-3.4-1.9-.3-2 .5-2.6 2.3-1.7 1.8.9 2.3 2.7 1.1 3.6Z"/><path d="M7.6 18.1c-1.2-.9-.7-2.7 1.1-3.6 1.8-.9 2.6-.3 2.3 1.7-.3 2-2.2 2.8-3.4 1.9Z"/><path d="M4.9 9.7c.5-1.4 2.4-1.7 3.8-.2 1.4 1.5 1.1 2.4-.9 2.8-2 .4-3.4-1.2-2.9-2.6Z"/>',
      metaColor: '#9D174D',
      sky: ['#6B214F', '#DB2777', '#F9A8D4', '#FFF1F2'],
      celestial: { x: 0.76, y: 0.21, r: 38, core: '#FFF5F7', halo: 'rgba(251, 207, 232, 0.5)' },
      cloudTop: 'rgba(255, 241, 242, 0.9)',
      cloudBottom: 'rgba(249, 168, 212, 0.52)',
      mountainFar: '#C06C94',
      mountainNear: '#8C3B67',
      cityFar: '#6D2853',
      cityNear: '#4D193C',
      cityWindow: 'rgba(254, 240, 138, 0.72)',
      hillBack: '#A24273',
      hillFront: '#7A2954',
      pipeStops: ['#450A0A', '#B91C1C', '#F87171', '#DC2626', '#991B1B', '#450A0A'],
      pipeRim: 'rgba(254, 240, 138, 0.7)',
      pipeGlow: 'rgba(244, 63, 94, 0.24)',
      grassTop: '#F472B6',
      grassMid: '#DB2777',
      grassDeep: '#9D174D',
      soilTop: '#5C3A45',
      soilBottom: '#361D28',
      soilAccent: 'rgba(251, 207, 232, 0.16)',
      moteColor: 'rgba(255, 228, 236, 0.92)',
      stars: false,
      aurora: false
    },
    arctic: {
      id: 'arctic',
      name: 'Glacier Aurora',
      subtitle: 'Frosted Ice Pillars',
      tier: 'rare',
      price: 55,
      lighting: 'dark',
      pipeStyle: 'ice',
      moteStyle: 'snow',
      skylineStyle: 'city',
      hudIcon:
        '<path d="M12 2v20M4.93 4.93l14.14 14.14M2 12h20M19.07 4.93 4.93 19.07"/><circle cx="12" cy="12" r="2.5"/>',
      metaColor: '#0C4A6E',
      sky: ['#030D21', '#0C2D57', '#0284C7', '#BAE6FD'],
      celestial: { x: 0.78, y: 0.17, r: 30, core: '#F0F9FF', halo: 'rgba(125, 211, 252, 0.45)', crescent: true },
      cloudTop: 'rgba(224, 242, 254, 0.85)',
      cloudBottom: 'rgba(125, 211, 252, 0.36)',
      mountainFar: '#7DD3FC',
      mountainNear: '#38BDF8',
      cityFar: '#164E63',
      cityNear: '#0E3A54',
      cityWindow: 'rgba(254, 240, 138, 0.7)',
      hillBack: '#E0F2FE',
      hillFront: '#BAE6FD',
      pipeStops: ['#075985', '#38BDF8', '#F0F9FF', '#7DD3FC', '#0284C7', '#0C4A6E'],
      pipeRim: 'rgba(240, 249, 255, 0.9)',
      pipeGlow: 'rgba(125, 211, 252, 0.35)',
      grassTop: '#F8FAFC',
      grassMid: '#BAE6FD',
      grassDeep: '#38BDF8',
      soilTop: '#1E3A5F',
      soilBottom: '#0F2342',
      soilAccent: 'rgba(186, 230, 253, 0.2)',
      moteColor: 'rgba(240, 249, 255, 0.92)',
      stars: true,
      aurora: true,
      auroraColors: ['rgba(52, 211, 153, 0)', 'rgba(52, 211, 153, 0.24)', 'rgba(56, 189, 248, 0.22)']
    },
    volcano: {
      id: 'volcano',
      name: 'Magma Caldera',
      subtitle: 'Obsidian Lava Pipes',
      tier: 'epic',
      price: 85,
      lighting: 'dusk',
      pipeStyle: 'obsidian',
      moteStyle: 'embers',
      skylineStyle: 'city',
      hudIcon:
        '<path d="M12 2c1.5 3 5 5.4 5 10a5 5 0 1 1-10 0c0-2.6 1.2-4.7 2.4-6.4.4 1.6 1.5 2.4 2.1 2.4-.5-2.1-.5-4 .5-6Z"/>',
      metaColor: '#450A0A',
      sky: ['#140407', '#450A0A', '#9A3412', '#F97316'],
      celestial: { x: 0.75, y: 0.27, r: 40, core: '#FEF08A', halo: 'rgba(249, 115, 22, 0.56)' },
      cloudTop: 'rgba(124, 45, 18, 0.8)',
      cloudBottom: 'rgba(41, 14, 14, 0.65)',
      mountainFar: '#451A13',
      mountainNear: '#2B0D0B',
      cityFar: '#270A0A',
      cityNear: '#1A0606',
      cityWindow: 'rgba(251, 146, 60, 0.8)',
      hillBack: '#3A110C',
      hillFront: '#220908',
      pipeStops: ['#0C0A09', '#292524', '#57534E', '#292524', '#1C1917', '#090707'],
      pipeRim: 'rgba(251, 146, 60, 0.78)',
      pipeGlow: 'rgba(249, 115, 22, 0.4)',
      grassTop: '#FB923C',
      grassMid: '#EA580C',
      grassDeep: '#7C2D12',
      soilTop: '#292524',
      soilBottom: '#141110',
      soilAccent: 'rgba(251, 146, 60, 0.2)',
      moteColor: 'rgba(253, 186, 116, 0.95)',
      stars: true,
      aurora: false
    },
    cyberpunk: {
      id: 'cyberpunk',
      name: 'Cyber Metropolis',
      subtitle: 'Neon Chrome Conduits',
      tier: 'epic',
      price: 120,
      lighting: 'dark',
      pipeStyle: 'cyber',
      moteStyle: 'cyber',
      skylineStyle: 'cyber',
      hudIcon: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
      metaColor: '#1E0942',
      sky: ['#070215', '#1E0942', '#4C1D95', '#DB2777'],
      celestial: { x: 0.74, y: 0.31, r: 46, core: '#FDE047', halo: 'rgba(236, 72, 153, 0.5)', sliced: true },
      cloudTop: 'rgba(139, 92, 246, 0.42)',
      cloudBottom: 'rgba(236, 72, 153, 0.25)',
      mountainFar: '#3B0764',
      mountainNear: '#24054A',
      cityFar: '#160733',
      cityNear: '#0D0421',
      cityWindow: 'rgba(34, 211, 238, 0.8)',
      hillBack: '#2E1065',
      hillFront: '#1A073B',
      pipeStops: ['#0F172A', '#1E293B', '#64748B', '#334155', '#1E1B4B', '#090D1F'],
      pipeRim: 'rgba(34, 211, 238, 0.9)',
      pipeGlow: 'rgba(34, 211, 238, 0.45)',
      grassTop: '#22D3EE',
      grassMid: '#A855F7',
      grassDeep: '#4C1D95',
      soilTop: '#130A2A',
      soilBottom: '#070314',
      soilAccent: 'rgba(244, 114, 182, 0.26)',
      moteColor: 'rgba(34, 211, 238, 0.9)',
      stars: true,
      aurora: false
    },
    nebula: {
      id: 'nebula',
      name: 'Astral Nebula',
      subtitle: 'Starforged Astral Pipes',
      tier: 'legendary',
      price: 175,
      lighting: 'dark',
      pipeStyle: 'astral',
      moteStyle: 'stardust',
      skylineStyle: 'spire',
      hudIcon:
        '<circle cx="12" cy="12" r="5"/><ellipse cx="12" cy="12" rx="10" ry="3.5" transform="rotate(-24 12 12)"/>',
      metaColor: '#170B3B',
      sky: ['#03020D', '#170B3B', '#3B0764', '#1E1B4B'],
      celestial: { x: 0.74, y: 0.2, r: 30, core: '#E9D5FF', halo: 'rgba(192, 132, 252, 0.45)', ringed: true },
      cloudTop: 'rgba(168, 85, 247, 0.34)',
      cloudBottom: 'rgba(56, 189, 248, 0.22)',
      mountainFar: '#312E81',
      mountainNear: '#1E1B4B',
      cityFar: '#1E1545',
      cityNear: '#110B2B',
      cityWindow: 'rgba(254, 240, 138, 0.8)',
      hillBack: '#2E1065',
      hillFront: '#170A36',
      pipeStops: ['#1E1B4B', '#4C1D95', '#C084FC', '#6D28D9', '#3B0764', '#170B3B'],
      pipeRim: 'rgba(254, 240, 138, 0.85)',
      pipeGlow: 'rgba(192, 132, 252, 0.45)',
      grassTop: '#E9D5FF',
      grassMid: '#7C3AED',
      grassDeep: '#3B0764',
      soilTop: '#160E33',
      soilBottom: '#08041A',
      soilAccent: 'rgba(254, 240, 138, 0.22)',
      moteColor: 'rgba(254, 249, 195, 0.92)',
      stars: true,
      aurora: true,
      auroraColors: ['rgba(192, 132, 252, 0)', 'rgba(244, 114, 182, 0.22)', 'rgba(56, 189, 248, 0.2)']
    }
  };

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
    const fallback = {
      totalPipes: 0,
      totalStarCoins: 0,
      bestRunCoins: 0,
      bestRunStarCoins: 0,
      flightsOver10: 0,
      totalCoinsEarned: 0,
      bestCoinStreak: 0,
      bestCenterStreak: 0,
      totalCloseCalls: 0,
      themeBest: makeEmptyThemeBest()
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
      return {
        totalPipes: Math.max(0, Number(p.totalPipes) || 0),
        totalStarCoins: Math.max(0, Number(p.totalStarCoins) || 0),
        bestRunCoins: Math.max(0, Number(p.bestRunCoins) || 0),
        bestRunStarCoins: Math.max(0, Number(p.bestRunStarCoins) || 0),
        flightsOver10: Math.max(0, Number(p.flightsOver10) || 0),
        totalCoinsEarned: Math.max(0, Number(p.totalCoinsEarned) || 0),
        bestCoinStreak: Math.max(0, Number(p.bestCoinStreak) || 0),
        bestCenterStreak: Math.max(0, Number(p.bestCenterStreak) || 0),
        totalCloseCalls: Math.max(0, Number(p.totalCloseCalls) || 0),
        themeBest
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
  let unlockedAchievements = loadUnlockedAchievements();
  let stats = loadStats();
  let hasUnseenAchievements = safeGet(STORAGE_KEY_ACH_UNSEEN, '0') === '1';
  let unseenSanctuaryAch = hasUnseenAchievements;
  let unseenSkinAch = false;

  // Ensure any already-earned Skin Feat achievements grant their matching bird skin
  function syncAchievementSkins() {
    let added = false;
    SKIN_ACHIEVEMENTS.forEach((ach) => {
      if (unlockedAchievements.has(ach.id) && ach.unlocksSkin && !unlockedSkins.has(ach.unlocksSkin)) {
        unlockedSkins.add(ach.unlocksSkin);
        added = true;
      }
    });
    if (added) saveUnlockedSkins();
    return added;
  }
  syncAchievementSkins();

  const savedSkinId = safeGet(STORAGE_KEY_SKIN_ID, 'solar');
  let equippedSkinId = unlockedSkins.has(savedSkinId) && BIRD_SKINS.some((s) => s.id === savedSkinId) ? savedSkinId : 'solar';

  const savedTheme = safeGet(STORAGE_KEY_THEME, 'day');
  const validSavedTheme = unlockedThemes.has(savedTheme) && THEMES[savedTheme] ? savedTheme : 'day';
  let themeIndex = Math.max(0, THEME_ORDER.indexOf(validSavedTheme));

  // Backfill baseline stats gracefully from any pre-existing saved records & purchases
  {
    let dirty = false;
    if (bestScore > 0) {
      if (stats.totalPipes < bestScore) {
        stats.totalPipes = bestScore;
        dirty = true;
      }
      const activeThemeKey = THEME_ORDER[themeIndex];
      if ((stats.themeBest[activeThemeKey] || 0) < bestScore) {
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
      (sum, id) => sum + (unlockedThemes.has(id) ? THEMES[id].price : 0),
      0
    );
    const minLifetimeCoins = totalCoins + spentOnSkins + spentOnThemes;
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
  let shopTab = 'skins'; // 'skins' | 'themes'
  let achOpen = false;
  let achTab = 'sanctuary'; // 'sanctuary' | 'skins'
  let highlightedAchId = null;
  let pausedByModal = false;
  let runUnlockedAchievements = [];

  let bird = { x: W * 0.28, y: NEST_PERCH_Y, vy: 0, rotation: 0, wingPhase: 0, flapBoost: 0 };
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

  // DOM HUD, Achievements & Shop references
  const hudBestPill = document.getElementById('hud-best-pill');
  const hudBestVal = document.getElementById('hud-best-val');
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
  const tabAchSanctuaryDot = document.getElementById('tab-ach-sanctuary-dot');
  const tabAchSkinsDot = document.getElementById('tab-ach-skins-dot');

  const shopOverlay = document.getElementById('shop-overlay');
  const shopBackdrop = document.getElementById('shop-backdrop');
  const btnShopClose = document.getElementById('btn-shop-close');
  const shopGrid = document.getElementById('shop-grid');
  const shopCoinVal = document.getElementById('shop-coin-val');
  const shopProgress = document.getElementById('shop-progress');
  const tabShopSkins = document.getElementById('tab-shop-skins');
  const tabShopThemes = document.getElementById('tab-shop-themes');
  const tabSkinsDot = document.getElementById('tab-skins-dot');
  const tabThemesDot = document.getElementById('tab-themes-dot');

  function isModalOpen() {
    return shopOpen || achOpen;
  }

  function hasAffordableSkin() {
    return BIRD_SKINS.some((s) => !s.achievementId && !unlockedSkins.has(s.id) && totalCoins >= s.price);
  }

  function hasAffordableTheme() {
    return THEME_ORDER.some((id) => !unlockedThemes.has(id) && totalCoins >= THEMES[id].price);
  }

  function hasAffordableShopItem() {
    return hasAffordableSkin() || hasAffordableTheme();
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

    const isSkinFeat = Boolean(ach.unlocksSkin);
    achToastIcon.textContent = ach.icon;
    if (achToastKicker) {
      achToastKicker.textContent = isSkinFeat ? 'NEW BIRD SKIN UNLOCKED' : 'SANCTUARY UPGRADE UNLOCKED';
    }
    achToastTitle.textContent = ach.name;
    achToastSub.textContent = ach.toastVisual;
    achToastCoins.textContent = `+${ach.reward}`;
    achToast.classList.toggle('is-skin-toast', isSkinFeat);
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
    const peakScore = Math.max(bestScore, score);
    const peakRunCoins = Math.max(stats.bestRunCoins, runCoins);
    const peakRunStarCoins = Math.max(stats.bestRunStarCoins, runStarCoins);
    const peakCoinStreak = Math.max(stats.bestCoinStreak, runCoinStreak);
    const peakCenterStreak = Math.max(stats.bestCenterStreak, runCenterStreak);
    const themesCleared = CLASSIC_THEMES.filter((k) => (stats.themeBest[k] || 0) >= 25).length;
    const worldsMastered = THEME_ORDER.filter((k) => (stats.themeBest[k] || 0) >= 100).length;
    const worlds200Cleared = THEME_ORDER.filter((k) => (stats.themeBest[k] || 0) >= 200).length;
    const bestDarkScore = DARK_THEMES.reduce((best, k) => Math.max(best, stats.themeBest[k] || 0), 0);
    return {
      peakScore,
      peakRunCoins,
      peakRunStarCoins,
      peakCoinStreak,
      peakCenterStreak,
      themesCleared,
      worldsMastered,
      worlds200Cleared,
      bestDarkScore,
      skinsOwned: unlockedSkins.size,
      stats
    };
  }

  function evaluateAchievements(opts = {}) {
    const { silent = false } = opts;
    let unlockedAny = false;
    let unlockedSkinAny = false;

    // Run up to 2 passes so unlocking a skin feat can immediately satisfy skins_5
    for (let pass = 0; pass < 2; pass++) {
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

        if (ach.reward > 0) {
          totalCoins += ach.reward;
          safeSet(STORAGE_KEY_COINS, totalCoins);
        }

        if (!silent) {
          hasUnseenAchievements = true;
          if (ach.unlocksSkin) unseenSkinAch = true;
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
    const canBuySkin = hasAffordableSkin();
    const canBuyTheme = hasAffordableTheme();

    hudBestVal.textContent = String(Math.max(bestScore, score));
    hudCoinVal.textContent = String(totalCoins);
    shopCoinVal.textContent = String(totalCoins);

    if (shopTab === 'themes') {
      const premiumOwned = THEME_ORDER.filter((id) => THEMES[id].price > 0 && unlockedThemes.has(id)).length;
      const premiumTotal = THEME_ORDER.filter((id) => THEMES[id].price > 0).length;
      shopProgress.textContent = `${premiumOwned} / ${premiumTotal} Shop Worlds Owned`;
    } else {
      shopProgress.textContent = `${unlockedSkins.size} / ${BIRD_SKINS.length} Birds Unlocked`;
    }

    shopBadge.hidden = !(canBuySkin || canBuyTheme);
    if (tabSkinsDot) tabSkinsDot.hidden = !canBuySkin;
    if (tabThemesDot) tabThemesDot.hidden = !canBuyTheme;
    achBadge.hidden = !hasUnseenAchievements;
    if (tabAchSanctuaryDot) tabAchSanctuaryDot.hidden = !unseenSanctuaryAch;
    if (tabAchSkinsDot) tabAchSkinsDot.hidden = !unseenSkinAch;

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

  // Build & refresh Shop Grid (Birds OR Worlds & Pipes)
  function renderShopGrid() {
    if (tabShopSkins && tabShopThemes) {
      const isSkins = shopTab === 'skins';
      tabShopSkins.classList.toggle('is-active', isSkins);
      tabShopSkins.setAttribute('aria-selected', String(isSkins));
      tabShopThemes.classList.toggle('is-active', !isSkins);
      tabShopThemes.setAttribute('aria-selected', String(!isSkins));
    }

    shopGrid.innerHTML = '';
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (shopTab === 'themes') {
      THEME_ORDER.forEach((themeId) => {
        const theme = THEMES[themeId];
        const owned = unlockedThemes.has(themeId);
        const equipped = THEME_ORDER[themeIndex] === themeId;
        const canBuy = !owned && totalCoins >= theme.price;

        const card = document.createElement('div');
        card.className = `skin-card theme-card${equipped ? ' equipped' : ''}${canBuy ? ' can-buy' : ''}`;
        card.setAttribute('role', 'listitem');

        const tierTag = document.createElement('span');
        tierTag.className = `skin-tier tier-${theme.tier}`;
        tierTag.textContent = theme.price === 0 ? 'classic' : theme.tier;
        card.appendChild(tierTag);

        const preview = document.createElement('canvas');
        preview.className = 'theme-preview';
        const pw = 160;
        const ph = 100;
        preview.width = pw * dpr;
        preview.height = ph * dpr;
        const pctx = preview.getContext('2d');
        pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawThemePreview(pctx, theme, pw, ph);
        card.appendChild(preview);

        const title = document.createElement('div');
        title.className = 'skin-name';
        title.textContent = theme.name;
        card.appendChild(title);

        const sub = document.createElement('div');
        sub.className = 'theme-subtitle';
        sub.textContent = theme.subtitle;
        card.appendChild(sub);

        const btn = document.createElement('button');
        btn.type = 'button';
        if (equipped) {
          btn.className = 'skin-action-btn is-equipped';
          btn.textContent = '✓ Active';
          btn.disabled = true;
        } else if (owned) {
          btn.className = 'skin-action-btn is-equip';
          btn.textContent = 'Equip';
          btn.addEventListener('click', () => {
            themeIndex = THEME_ORDER.indexOf(themeId);
            safeSet(STORAGE_KEY_THEME, themeId);
            audio.swoosh();
            renderShopGrid();
            updateHudIcons();
          });
        } else if (canBuy) {
          btn.className = 'skin-action-btn is-buy';
          btn.innerHTML = `<span class="coin-emblem" aria-hidden="true"></span><span>${theme.price}</span>`;
          btn.addEventListener('click', () => {
            if (totalCoins < theme.price) return;
            totalCoins -= theme.price;
            safeSet(STORAGE_KEY_COINS, totalCoins);
            unlockedThemes.add(themeId);
            saveUnlockedThemes();
            themeIndex = THEME_ORDER.indexOf(themeId);
            safeSet(STORAGE_KEY_THEME, themeId);
            audio.unlock();
            evaluateAchievements();
            renderShopGrid();
            updateHudIcons();
          });
        } else {
          btn.className = 'skin-action-btn is-locked';
          btn.disabled = true;
          btn.innerHTML = `<span class="coin-emblem" aria-hidden="true"></span><span>${theme.price}</span>`;
        }

        card.appendChild(btn);
        shopGrid.appendChild(card);
      });
      return;
    }

    const ctxData = getAchievementContext();
    const shopSkins = BIRD_SKINS.filter((s) => !s.achievementId);
    const achSkins = BIRD_SKINS.filter((s) => Boolean(s.achievementId));

    const appendSectionHeader = (titleText, countText) => {
      const hdr = document.createElement('div');
      hdr.className = 'shop-section-header';
      const titleEl = document.createElement('span');
      titleEl.className = 'shop-section-title';
      titleEl.textContent = titleText;
      const countEl = document.createElement('span');
      countEl.className = 'shop-section-count tabular';
      countEl.textContent = countText;
      hdr.appendChild(titleEl);
      hdr.appendChild(countEl);
      shopGrid.appendChild(hdr);
    };

    const appendSkinCard = (skin) => {
      const isAchSkin = Boolean(skin.achievementId);
      const linkedAch = isAchSkin ? ACH_BY_ID[skin.achievementId] : null;
      const owned = unlockedSkins.has(skin.id);
      const equipped = equippedSkinId === skin.id;
      const canBuy = !isAchSkin && !owned && totalCoins >= skin.price;

      const card = document.createElement('div');
      card.className = `skin-card${equipped ? ' equipped' : ''}${canBuy ? ' can-buy' : ''}${
        isAchSkin ? ` is-ach-skin${owned ? ' is-ach-unlocked' : ' is-ach-locked'}` : ''
      }`;
      card.setAttribute('role', 'listitem');

      const tierTag = document.createElement('span');
      tierTag.className = `skin-tier tier-${skin.tier}`;
      tierTag.textContent = skin.tier;
      card.appendChild(tierTag);

      const preview = document.createElement('canvas');
      preview.className = 'skin-preview';
      preview.width = 84 * dpr;
      preview.height = 62 * dpr;
      const pctx = preview.getContext('2d');
      pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawBirdSprite(pctx, skin, { x: 40, y: 36, rotation: -0.08, wingPhase: 0.5, scale: 1.0, time: 0.4 });
      card.appendChild(preview);

      const title = document.createElement('div');
      title.className = 'skin-name';
      title.textContent = skin.name;
      card.appendChild(title);

      if (linkedAch) {
        const hint = document.createElement('div');
        hint.className = 'skin-unlock-hint';
        hint.textContent = owned ? `✦ ${linkedAch.name}` : `Feat: ${linkedAch.name}`;
        card.appendChild(hint);
      }

      const btn = document.createElement('button');
      btn.type = 'button';
      if (equipped) {
        btn.className = 'skin-action-btn is-equipped';
        btn.textContent = '✓ Equipped';
        btn.disabled = true;
      } else if (owned) {
        btn.className = 'skin-action-btn is-equip';
        btn.textContent = 'Equip';
        btn.addEventListener('click', () => {
          equippedSkinId = skin.id;
          safeSet(STORAGE_KEY_SKIN_ID, equippedSkinId);
          audio.swoosh();
          renderShopGrid();
          updateHudIcons();
        });
      } else if (isAchSkin && linkedAch) {
        const prog = linkedAch.progress(ctxData);
        btn.className = 'skin-action-btn is-feat-lock';
        btn.textContent = `🏆 ${prog.label}`;
        btn.title = `${linkedAch.name}: ${linkedAch.desc}`;
        btn.addEventListener('click', () => {
          openAchievements({ tab: 'skins', highlightId: linkedAch.id });
        });
      } else if (canBuy) {
        btn.className = 'skin-action-btn is-buy';
        btn.innerHTML = `<span class="coin-emblem" aria-hidden="true"></span><span>${skin.price}</span>`;
        btn.addEventListener('click', () => {
          if (totalCoins < skin.price) return;
          totalCoins -= skin.price;
          safeSet(STORAGE_KEY_COINS, totalCoins);
          unlockedSkins.add(skin.id);
          saveUnlockedSkins();
          equippedSkinId = skin.id;
          safeSet(STORAGE_KEY_SKIN_ID, equippedSkinId);
          audio.unlock();
          evaluateAchievements();
          renderShopGrid();
          updateHudIcons();
        });
      } else {
        btn.className = 'skin-action-btn is-locked';
        btn.disabled = true;
        btn.innerHTML = `<span class="coin-emblem" aria-hidden="true"></span><span>${skin.price}</span>`;
      }

      card.appendChild(btn);
      shopGrid.appendChild(card);
    };

    const shopOwnedCount = shopSkins.filter((s) => unlockedSkins.has(s.id)).length;
    const achOwnedCount = achSkins.filter((s) => unlockedSkins.has(s.id)).length;

    appendSectionHeader('Shop Birds', `${shopOwnedCount} / ${shopSkins.length}`);
    shopSkins.forEach(appendSkinCard);

    appendSectionHeader('Achievement Birds', `${achOwnedCount} / ${achSkins.length}`);
    achSkins.forEach(appendSkinCard);
  }

  function setAchTab(nextTab) {
    if (achTab === nextTab) return;
    achTab = nextTab;
    if (achTab === 'sanctuary') unseenSanctuaryAch = false;
    else unseenSkinAch = false;
    hasUnseenAchievements = unseenSanctuaryAch || unseenSkinAch;
    if (!hasUnseenAchievements) safeSet(STORAGE_KEY_ACH_UNSEEN, '0');
    audio.swoosh();
    renderAchievementsList();
    updateHudIcons();
  }

  function renderAchievementsList() {
    const ctxData = getAchievementContext();
    const isSkinsTab = achTab === 'skins';
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (tabAchSanctuary && tabAchSkins) {
      tabAchSanctuary.classList.toggle('is-active', !isSkinsTab);
      tabAchSanctuary.setAttribute('aria-selected', String(!isSkinsTab));
      tabAchSkins.classList.toggle('is-active', isSkinsTab);
      tabAchSkins.setAttribute('aria-selected', String(isSkinsTab));
    }

    const sanctuaryCount = SANCTUARY_ACHIEVEMENTS.filter((a) => unlockedAchievements.has(a.id)).length;
    const skinAchCount = SKIN_ACHIEVEMENTS.filter((a) => unlockedAchievements.has(a.id)).length;
    const listItems = isSkinsTab ? SKIN_ACHIEVEMENTS : SANCTUARY_ACHIEVEMENTS;
    const activeCount = isSkinsTab ? skinAchCount : sanctuaryCount;
    const activeTotal = listItems.length;
    const pct = Math.round((activeCount / activeTotal) * 100);

    if (isSkinsTab) {
      achProgress.textContent = `${skinAchCount} / ${SKIN_ACHIEVEMENTS.length} Exclusive Bird Skins Earned`;
      achTierPill.textContent = skinAchCount === SKIN_ACHIEVEMENTS.length ? 'ALL 10 Earned' : `${skinAchCount} / 10 Skins`;
      achOverviewFill.style.width = `${pct}%`;
      achOverviewMeta.textContent =
        skinAchCount === SKIN_ACHIEVEMENTS.length
          ? 'Every exclusive achievement bird skin is unlocked!'
          : `Complete feats to unlock 10 exclusive bird skins • ${stats.totalPipes.toLocaleString()} pipes cleared`;
    } else {
      achProgress.textContent = `${sanctuaryCount} / ${SANCTUARY_ACHIEVEMENTS.length} Pillar & Nest Upgrades`;
      achTierPill.textContent = sanctuaryCount === SANCTUARY_ACHIEVEMENTS.length ? 'MAX Sanctuary' : `Nest Lv. ${sanctuaryCount}`;
      achOverviewFill.style.width = `${pct}%`;
      achOverviewMeta.textContent =
        sanctuaryCount === SANCTUARY_ACHIEVEMENTS.length
          ? 'Your starting sanctuary is completely maxed out!'
          : `Every feat permanently builds onto your starting pillar & nest • ${stats.totalPipes.toLocaleString()} pipes cleared`;
    }

    achList.innerHTML = '';

    listItems.forEach((ach) => {
      const unlocked = unlockedAchievements.has(ach.id);
      const prog = ach.progress(ctxData);
      const fillPct = unlocked ? 100 : Math.min(100, Math.round((prog.current / Math.max(1, prog.target)) * 100));
      const skinReward = ach.unlocksSkin ? SKIN_BY_ID[ach.unlocksSkin] : null;

      const card = document.createElement('div');
      card.className = `ach-card${unlocked ? ` unlocked tier-${ach.tier}-card` : ''}${
        highlightedAchId === ach.id ? ' is-highlighted' : ''
      }`;
      card.dataset.achId = ach.id;
      card.setAttribute('role', 'listitem');

      if (skinReward) {
        const badgeWrap = document.createElement('div');
        badgeWrap.className = 'ach-skin-badge';
        const preview = document.createElement('canvas');
        preview.className = 'ach-skin-preview';
        preview.width = 52 * dpr;
        preview.height = 44 * dpr;
        const pctx = preview.getContext('2d');
        pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawBirdSprite(pctx, skinReward, { x: 25, y: 24, rotation: -0.06, wingPhase: 0.5, scale: 0.68, time: 0.4 });
        badgeWrap.appendChild(preview);
        card.appendChild(badgeWrap);
      } else {
        const icon = document.createElement('div');
        icon.className = 'ach-icon-badge';
        icon.textContent = ach.icon;
        icon.setAttribute('aria-hidden', 'true');
        card.appendChild(icon);
      }

      const content = document.createElement('div');
      content.className = 'ach-content';

      const topRow = document.createElement('div');
      topRow.className = 'ach-top-row';

      const name = document.createElement('div');
      name.className = 'ach-name';
      name.textContent = ach.name;
      topRow.appendChild(name);

      const badge = document.createElement('span');
      badge.className = `ach-badge-pill tier-${ach.tier}`;
      badge.textContent = unlocked ? (skinReward ? '✓ Unlocked' : '✓ Built') : `+${ach.reward} 🪙`;
      topRow.appendChild(badge);
      content.appendChild(topRow);

      const desc = document.createElement('div');
      desc.className = 'ach-desc';
      desc.textContent = ach.desc;
      content.appendChild(desc);

      if (skinReward) {
        const footer = document.createElement('div');
        footer.className = 'ach-skin-footer';

        const visTag = document.createElement('div');
        visTag.className = 'ach-visual-tag';
        visTag.textContent = unlocked ? `✦ Skin: ${skinReward.name}` : `✧ Unlocks: ${skinReward.name}`;
        footer.appendChild(visTag);

        if (unlocked && unlockedSkins.has(skinReward.id)) {
          const isEq = equippedSkinId === skinReward.id;
          const eqBtn = document.createElement('button');
          eqBtn.type = 'button';
          eqBtn.className = `ach-equip-btn${isEq ? ' is-equipped' : ''}`;
          eqBtn.textContent = isEq ? '✓ Equipped' : 'Equip';
          eqBtn.disabled = isEq;
          if (!isEq) {
            eqBtn.addEventListener('click', () => {
              equippedSkinId = skinReward.id;
              safeSet(STORAGE_KEY_SKIN_ID, equippedSkinId);
              audio.swoosh();
              renderAchievementsList();
              updateHudIcons();
            });
          }
          footer.appendChild(eqBtn);
        }

        content.appendChild(footer);
      } else {
        const visTag = document.createElement('div');
        visTag.className = 'ach-visual-tag';
        visTag.textContent = `${unlocked ? '✦ Active:' : '✧ Builds:'} ${ach.visualLabel}`;
        content.appendChild(visTag);
      }

      const progRow = document.createElement('div');
      progRow.className = 'ach-progress-row';

      const track = document.createElement('div');
      track.className = 'ach-progress-track';
      const fill = document.createElement('div');
      fill.className = 'ach-progress-fill';
      fill.style.width = `${fillPct}%`;
      track.appendChild(fill);
      progRow.appendChild(track);

      const label = document.createElement('div');
      label.className = 'ach-progress-label tabular';
      label.textContent = unlocked ? 'Complete' : prog.label;
      progRow.appendChild(label);

      content.appendChild(progRow);
      card.appendChild(content);
      achList.appendChild(card);
    });
  }

  function openAchievements(opts = {}) {
    const { tab = null, highlightId = null } = opts;
    if (tab === 'sanctuary' || tab === 'skins') {
      achTab = tab;
    } else if (unseenSkinAch && !unseenSanctuaryAch) {
      achTab = 'skins';
    }
    highlightedAchId = highlightId;

    if (shopOpen) {
      shopOpen = false;
      shopOverlay.hidden = true;
    }
    if (!achOpen && state === 'playing') {
      state = 'paused';
      pausedByModal = true;
    }
    achOpen = true;
    if (achTab === 'sanctuary') unseenSanctuaryAch = false;
    else unseenSkinAch = false;
    hasUnseenAchievements = unseenSanctuaryAch || unseenSkinAch;
    if (!hasUnseenAchievements) safeSet(STORAGE_KEY_ACH_UNSEEN, '0');
    audio.swoosh();
    renderAchievementsList();
    updateHudIcons();
    achOverlay.hidden = false;

    if (highlightId) {
      requestAnimationFrame(() => {
        const targetCard = achList.querySelector(`[data-ach-id="${highlightId}"]`);
        if (targetCard) {
          targetCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });
    }
  }

  function closeAchievements() {
    if (!achOpen) return;
    achOpen = false;
    highlightedAchId = null;
    achOverlay.hidden = true;
    if (pausedByModal && state === 'paused' && !shopOpen) {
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
    if (state === 'playing') {
      state = 'paused';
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
    if (pausedByModal && state === 'paused' && !achOpen) {
      pausedByModal = false;
    }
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

    let launchedFromNest = false;
    if (state === 'ready') {
      state = 'playing';
      launchedFromNest = true;
      updateHudIcons();
    }

    if (state === 'playing') {
      bird.vy = FLAP_VELOCITY;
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

    if (score > bestScore) {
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
    pipeCount += 1;
    const minTop = 98;
    const maxTop = PLAY_H - PIPE_GAP - 98;
    const topH = Math.round(minTop + Math.random() * (maxTop - minTop));
    const pipeX = W + 36;
    pipes.push({ x: pipeX, topH, scored: false });

    // Spawn collectible coins:
    // Every 5th pipe spawns a gleaming +3 Star Coin inside the gap;
    // Other pipes spawn a classic +1 Gold Coin either in the gap or mid-way between pipes!
    const isStarCoin = pipeCount % 5 === 0;
    const inGap = isStarCoin || Math.random() < 0.65;
    const coinX = inGap ? pipeX + PIPE_WIDTH / 2 : pipeX + PIPE_WIDTH + 72;
    const coinY = inGap
      ? topH + PIPE_GAP * (0.34 + Math.random() * 0.32)
      : Math.max(120, Math.min(PLAY_H - 120, topH + PIPE_GAP * 0.5 + (Math.random() - 0.5) * 110));

    coins.push({
      x: coinX,
      y: coinY,
      baseY: coinY,
      value: isStarCoin ? 3 : 1,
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
      return;
    }

    if (state === 'playing') {
      groundScroll = (groundScroll + PIPE_SPEED * dt) % 48;
      cloudScroll = (cloudScroll + PIPE_SPEED * 0.1 * dt) % 540;
      mountainScroll = (mountainScroll + PIPE_SPEED * 0.16 * dt) % 540;
      cityScroll = (cityScroll + PIPE_SPEED * 0.24 * dt) % SKYLINE_SPAN;
      hillScroll = (hillScroll + PIPE_SPEED * 0.42 * dt) % 540;

      if (startPillar.active) {
        startPillar.x -= PIPE_SPEED * dt;
        if (startPillar.x < -160) {
          startPillar.active = false;
        }
      }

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

      // Update & collect floating coins (with subtle close-range magnetism)
      for (let i = coins.length - 1; i >= 0; i--) {
        const c = coins[i];
        c.x -= PIPE_SPEED * dt;
        c.y = c.baseY + Math.sin(elapsed * 4.2 + c.phase) * 6;

        const dx = bird.x - c.x;
        const dy = bird.y - c.y;
        const dist = Math.hypot(dx, dy);

        if (dist < 56 && dist > 1) {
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
        pipe.x -= PIPE_SPEED * dt;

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

          const gapCenterY = pipe.topH + PIPE_GAP / 2;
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
          saveStats();
          if (score > bestScore) {
            bestScore = score;
            isNewBest = true;
            safeSet(STORAGE_KEY_BEST, bestScore);
            hudBestVal.textContent = String(bestScore);
          }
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
      } else if (style === 'stardust') {
        // Twinkling 4-point astral glints
        const r = m.r * 1.9;
        ctx.translate(m.x, y);
        ctx.fillStyle = idx % 2 === 0 ? '#FEF08A' : '#E9D5FF';
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.quadraticCurveTo(0, 0, r, 0);
        ctx.quadraticCurveTo(0, 0, 0, r);
        ctx.quadraticCurveTo(0, 0, -r, 0);
        ctx.quadraticCurveTo(0, 0, 0, -r);
        ctx.closePath();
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
      const bottomY = pipe.topH + PIPE_GAP;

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

    ctx.save();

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

    ctx.restore();
  }

  function drawTrail() {
    if (trail.length < 2 || state !== 'playing') return;
    const skin = getSkin();
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < trail.length; i++) {
      const t = i / trail.length;
      const p0 = trail[i - 1];
      const p1 = trail[i];
      ctx.globalAlpha = 1;

      if (skin.trail === 'rainbow') {
        const hue = (elapsed * 180 + i * 16) % 360;
        ctx.strokeStyle = `hsla(${hue}, 92%, 72%, ${(t * 0.72).toFixed(2)})`;
        ctx.lineWidth = t * 10.5;
      } else if (skin.trail === 'prism') {
        const hue = (elapsed * 220 + i * 22) % 360;
        ctx.strokeStyle = `hsla(${hue}, 96%, 80%, ${(t * 0.78).toFixed(2)})`;
        ctx.lineWidth = t * 12;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255, 255, 255, ${(t * 0.65).toFixed(2)})`;
        ctx.lineWidth = t * 4.5;
      } else if (skin.trail === 'gold_shimmer') {
        const lum = 62 + Math.sin(elapsed * 12 + i * 0.8) * 18;
        ctx.strokeStyle = `hsla(46, 98%, ${lum.toFixed(0)}%, ${(t * 0.72).toFixed(2)})`;
        ctx.lineWidth = t * 10.5;
      } else if (skin.trail === 'spectral') {
        const hue = 186 + (1 - t) * 78;
        const drift = Math.sin(elapsed * 10 + i * 0.7) * (1 - t) * 4;
        ctx.strokeStyle = `hsla(${hue.toFixed(0)}, 90%, 72%, ${(t * 0.66).toFixed(2)})`;
        ctx.lineWidth = t * 11;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y + drift);
        ctx.lineTo(p1.x, p1.y + drift);
        ctx.stroke();
        continue;
      } else if (skin.trail === 'eclipse') {
        ctx.strokeStyle = `rgba(249, 115, 22, ${(t * 0.76).toFixed(2)})`;
        ctx.lineWidth = t * 12.5;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
        ctx.strokeStyle = `rgba(15, 23, 42, ${(t * 0.72).toFixed(2)})`;
        ctx.lineWidth = t * 5.8;
      } else if (skin.trail === 'lightning') {
        const jitter = Math.sin(elapsed * 32 + i * 3.1) * (1 - t) * 5.5;
        ctx.strokeStyle = i % 3 === 0 ? `rgba(254, 240, 138, ${(t * 0.85).toFixed(2)})` : `rgba(56, 189, 248, ${(t * 0.78).toFixed(2)})`;
        ctx.lineWidth = t * 8.5;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y + jitter * 0.6);
        ctx.lineTo(p1.x, p1.y - jitter * 0.6);
        ctx.stroke();
        continue;
      } else if (skin.trail === 'sakura') {
        ctx.strokeStyle = i % 2 === 0 ? `rgba(251, 207, 232, ${(t * 0.74).toFixed(2)})` : `rgba(244, 114, 182, ${(t * 0.62).toFixed(2)})`;
        ctx.lineWidth = t * 10;
      } else if (skin.trail === 'magma') {
        const hue = 12 + t * 34;
        ctx.strokeStyle = `hsla(${hue.toFixed(0)}, 95%, ${(46 + t * 18).toFixed(0)}%, ${(t * 0.78).toFixed(2)})`;
        ctx.lineWidth = t * 11.5;
      } else {
        ctx.strokeStyle = skin.trail;
        ctx.globalAlpha = t * 0.62;
        ctx.lineWidth = t * 10.5;
      }

      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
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
  }

  function drawReadyOverlay() {
    if (state !== 'ready') return;
    const bob = Math.sin(elapsed * 3.1) * 4;
    const sanctuaryCount = SANCTUARY_ACHIEVEMENTS.filter((a) => unlockedAchievements.has(a.id)).length;
    const allComplete = unlockedAchievements.size === ACHIEVEMENTS.length;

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

    ctx.font = '700 12.5px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
    const subText = allComplete
      ? '★ All 30 Feats Complete • Living Legend ★'
      : `Sanctuary Lv. ${sanctuaryCount} / ${SANCTUARY_ACHIEVEMENTS.length}  •  Birds ${unlockedSkins.size} / ${BIRD_SKINS.length}`;
    const subW = Math.min(W - 36, ctx.measureText(subText).width + 28);
    const subY = 188 + bob;
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(W / 2 - subW / 2, subY - 13, subW, 26, 13);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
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
    ctx.fillText('Game Over', W / 2, 174);
    ctx.shadowBlur = 0;

    const hasRunAch = runUnlockedAchievements.length > 0;
    const cardW = Math.min(328, W - 36);
    const cardH = hasRunAch ? 276 : 248;
    const cardX = (W - cardW) / 2;
    const cardY = 208;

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
    ctx.fillText('BEST', statX, cardY + 118);

    ctx.font = '800 30px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
    ctx.fillStyle = '#FEF08A';
    ctx.fillText(String(bestScore), statX, cardY + 152);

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
    ctx.fillText(`+${runCoins} Coins Collected   •   Bank: ${totalCoins}`, W / 2, cardY + 222);

    if (hasRunAch) {
      const unlockedSkinsThisRun = runUnlockedAchievements.filter((a) => Boolean(a.unlocksSkin));
      const isSkinHighlight = unlockedSkinsThisRun.length > 0;
      ctx.fillStyle = isSkinHighlight ? 'rgba(56, 189, 248, 0.18)' : 'rgba(52, 211, 153, 0.18)';
      ctx.strokeStyle = isSkinHighlight ? 'rgba(103, 232, 249, 0.5)' : 'rgba(52, 211, 153, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(cardX + 22, cardY + 239, cardW - 44, 24, 12);
      ctx.fill();
      ctx.stroke();

      ctx.font = '700 12px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
      ctx.fillStyle = isSkinHighlight ? '#BAE6FD' : '#A7F3D0';
      let label;
      if (runUnlockedAchievements.length === 1) {
        const only = runUnlockedAchievements[0];
        if (only.unlocksSkin && SKIN_BY_ID[only.unlocksSkin]) {
          label = `✦ New Bird Skin: ${SKIN_BY_ID[only.unlocksSkin].name}!`;
        } else {
          label = `✦ Nest Upgrade: ${only.name}!`;
        }
      } else if (unlockedSkinsThisRun.length > 0) {
        label = `✦ ${runUnlockedAchievements.length} Feats & ${unlockedSkinsThisRun.length} New Skin${
          unlockedSkinsThisRun.length > 1 ? 's' : ''
        } Unlocked!`;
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
      const assets = ['./index.html', './style.css', './game.js'];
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
