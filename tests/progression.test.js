const test = require('node:test');
const assert = require('node:assert/strict');
const catalog = require('../catalog.js');
const { bootGameSandbox } = require('./helpers/game-sandbox.js');

test('veteran save migration preserves progress and backfills new stats cleanly', () => {
  const veteranStorage = {
    flappy_modern_best_v2: '650',
    flappy_modern_coins_v1: '420',
    flappy_modern_skin_id_v1: 'prism_seraph',
    flappy_modern_theme_v2: 'nebula',
    flappy_modern_unlocked_v1: JSON.stringify([
      'solar', 'glacier', 'coral', 'jade', 'neon', 'bubblegum', 'royal', 'mecha', 'phoenix', 'cosmic',
      'aviator', 'midas', 'samurai', 'phantom', 'jade_wyrm', 'eclipse', 'valkyrie', 'kitsune', 'magma_titan', 'prism_seraph'
    ]),
    flappy_modern_unlocked_themes_v1: JSON.stringify([
      'day', 'sunset', 'night', 'sakura', 'arctic', 'volcano', 'cyberpunk', 'nebula'
    ]),
    flappy_modern_achievements_v1: JSON.stringify([
      'score_15', 'score_50', 'score_100', 'score_200', 'score_300', 'score_500',
      'pipes_250', 'pipes_1000', 'pipes_5000', 'run_coins_75', 'run_coins_150', 'run_coins_300',
      'star_coins_25', 'star_coins_100', 'run_stars_25', 'all_themes', 'world_master', 'skins_5',
      'skin_ach_flights_25', 'skin_ach_coin_streak_15', 'skin_ach_precision_10', 'skin_ach_close_calls_30',
      'skin_ach_lifetime_coins_500', 'skin_ach_dark_200', 'skin_ach_score_400', 'skin_ach_worlds_200',
      'skin_ach_pipes_2500', 'skin_ach_score_600'
    ]),
    flappy_modern_stats_v1: JSON.stringify({
      totalPipes: 5400,
      totalStarCoins: 140,
      bestRunCoins: 320,
      bestRunStarCoins: 27,
      flightsOver10: 60,
      totalCoinsEarned: 1900,
      bestCoinStreak: 19,
      bestCenterStreak: 12,
      totalCloseCalls: 42,
      themeBest: { day: 650, sunset: 240, night: 220, sakura: 150, arctic: 140, volcano: 110, cyberpunk: 100, nebula: 260 }
    })
  };

  const { localStorage, hook } = bootGameSandbox(veteranStorage);
  assert.ok(hook, 'Expected __FLAPPY_TEST__ hook to be defined');

  const snap = hook.getSnapshot();
  // Classic PB untouched
  assert.equal(snap.bestScore, 650);
  assert.equal(localStorage.getItem('flappy_modern_best_v2'), '650');
  // Backfilled new stats
  assert.ok(snap.stats.modeBest.classic >= 650);
  // Original shop skins total = 10+15+20+30+40+55+75+100+150 = 495; original shop worlds = 35+55+85+120+175 = 470 -> 965
  assert.ok(snap.stats.totalCoinsSpent >= 965, `expected totalCoinsSpent >= 965, got ${snap.stats.totalCoinsSpent}`);
  // New equip defaults
  assert.equal(snap.equippedTrailId, 'skin_default');
  assert.equal(snap.equippedCompanionId, 'none');
  assert.equal(snap.activeModeId, 'classic');
  // Retroactive unlock: skins_15 should unlock since 20 skins are owned
  assert.ok(snap.unlockedAchievements.includes('skins_15'));
  // Existing per-theme best must NOT be overwritten by Classic bestScore
  assert.equal(snap.stats.themeBest.nebula, 260);
  // Classic 750 & 1000 still locked
  assert.ok(!snap.unlockedAchievements.includes('score_750'));
  assert.ok(!snap.unlockedAchievements.includes('score_1000'));
});

test('reloading with a newly equipped world does not backfill Classic bestScore into its themeBest', () => {
  const { hook } = bootGameSandbox({
    flappy_modern_best_v2: '650',
    flappy_modern_theme_v2: 'emerald_jungle',
    flappy_modern_unlocked_themes_v1: JSON.stringify(['day', 'sunset', 'night', 'emerald_jungle']),
    flappy_modern_stats_v1: JSON.stringify({
      totalPipes: 1200,
      themeBest: { day: 650, sunset: 120, night: 90, emerald_jungle: 0 }
    })
  });
  const snap = hook.getSnapshot();
  assert.equal(snap.stats.themeBest.emerald_jungle, 0);
  assert.equal(snap.stats.themeBest.day, 650);
});

test('Classic PB and Classic score achievements remain strictly isolated from Challenge Modes', () => {
  const { hook, localStorage } = bootGameSandbox({
    flappy_modern_best_v2: '650',
    flappy_modern_coins_v1: '100'
  });

  // Switch to turbo mode and simulate scoring 800 pipes
  assert.equal(hook.setActiveMode('turbo'), true);
  hook.simulateScore(800);

  const snap = hook.getSnapshot();
  assert.equal(snap.activeModeId, 'turbo');
  assert.equal(snap.bestScore, 650);
  assert.equal(localStorage.getItem('flappy_modern_best_v2'), '650');
  assert.equal(snap.stats.modeBest.turbo, 800);
  assert.ok(!snap.unlockedAchievements.includes('score_750'), 'Turbo 800 must not unlock Classic score_750');
  assert.ok(!snap.unlockedAchievements.includes('score_1000'), 'Turbo 800 must not unlock Classic score_1000');
  // Turbo feats DO unlock
  assert.ok(snap.unlockedAchievements.includes('skin_ach_turbo_75'));
  assert.ok(snap.unlockedAchievements.includes('mastery_world_storm'));
  assert.ok(snap.unlockedSkins.includes('storm_hawk'));
  assert.ok(snap.unlockedThemes.includes('storm_citadel'));
});

test('Challenge mode coin payouts and Coin Rush farming density match spec', () => {
  const modes = catalog.MODE_BY_ID;
  assert.deepEqual(
    { g: modes.classic.goldValue, s: modes.classic.starValue, e: modes.classic.starEvery, d: modes.classic.doubleCoins },
    { g: 1, s: 3, e: 5, d: false }
  );
  assert.deepEqual(
    { g: modes.turbo.goldValue, s: modes.turbo.starValue, e: modes.turbo.starEvery, d: modes.turbo.doubleCoins },
    { g: 1, s: 4, e: 4, d: false }
  );
  assert.deepEqual(
    { g: modes.narrow.goldValue, s: modes.narrow.starValue, e: modes.narrow.starEvery, d: modes.narrow.doubleCoins },
    { g: 2, s: 5, e: 5, d: false }
  );
  assert.deepEqual(
    { g: modes.moving.goldValue, s: modes.moving.starValue, e: modes.moving.starEvery, d: modes.moving.doubleCoins },
    { g: 2, s: 5, e: 5, d: false }
  );
  assert.deepEqual(
    { g: modes.coin_rush.goldValue, s: modes.coin_rush.starValue, e: modes.coin_rush.starEvery, d: modes.coin_rush.doubleCoins },
    { g: 2, s: 5, e: 3, d: true }
  );

  // Verify Coin Rush has the highest expected coins/sec
  const rate = (m) => {
    const coinsPerPipe = (m.doubleCoins ? m.goldValue : 0) + ((m.starEvery - 1) * m.goldValue + m.starValue) / m.starEvery;
    return coinsPerPipe / m.spawnInterval;
  };
  for (const m of catalog.GAME_MODES) {
    if (m.id !== 'coin_rush') {
      assert.ok(rate(modes.coin_rush) > rate(m), `coin_rush should out-earn ${m.id}`);
    }
  }
});

test('achievement-locked price:0 items never report as affordable', () => {
  const { hook } = bootGameSandbox({
    flappy_modern_coins_v1: '0'
  });
  const snap = hook.getSnapshot();
  assert.equal(snap.hasAffordableSkin, false);
  assert.equal(snap.hasAffordableTheme, false);
  assert.equal(snap.hasAffordableTrail, false);
  assert.equal(snap.hasAffordableCompanion, false);
  assert.equal(snap.hasAffordableShopItem, false);
});

test('getMedal includes 1250 Eternal and 1500 Transcendent tiers', () => {
  const { hook } = bootGameSandbox();
  assert.equal(hook.getMedal(1000)?.label, 'Immortal');
  assert.equal(hook.getMedal(1250)?.label, 'Eternal');
  assert.equal(hook.getMedal(1500)?.label, 'Transcendent');
});
