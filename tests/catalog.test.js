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
  const origShopSkins = {
    solar: 0,
    glacier: 10,
    coral: 15,
    jade: 20,
    neon: 30,
    bubblegum: 40,
    royal: 55,
    mecha: 75,
    phoenix: 100,
    cosmic: 150
  };
  for (const [id, price] of Object.entries(origShopSkins)) {
    assert.equal(catalog.SKIN_BY_ID[id]?.price, price);
  }
  const origAchSkins = [
    'aviator',
    'midas',
    'samurai',
    'phantom',
    'jade_wyrm',
    'eclipse',
    'valkyrie',
    'kitsune',
    'magma_titan',
    'prism_seraph'
  ];
  for (const id of origAchSkins) {
    assert.ok(catalog.SKIN_BY_ID[id], `missing original ach skin ${id}`);
  }
  const origWorlds = {
    day: 0,
    sunset: 0,
    night: 0,
    sakura: 35,
    arctic: 55,
    volcano: 85,
    cyberpunk: 120,
    nebula: 175
  };
  for (const [id, price] of Object.entries(origWorlds)) {
    assert.equal(catalog.THEMES[id]?.price, price);
  }
});

test('new shop coin sinks sum to 67,950', () => {
  const origSkinIds = new Set([
    'solar',
    'glacier',
    'coral',
    'jade',
    'neon',
    'bubblegum',
    'royal',
    'mecha',
    'phoenix',
    'cosmic'
  ]);
  const origWorldIds = new Set(['day', 'sunset', 'night', 'sakura', 'arctic', 'volcano', 'cyberpunk', 'nebula']);
  const newBirds = catalog.BIRD_SKINS.filter((s) => !s.achievementId && !origSkinIds.has(s.id)).reduce((a, b) => a + b.price, 0);
  const newWorlds = catalog.THEME_ORDER.filter((id) => !catalog.THEMES[id].achievementId && !origWorldIds.has(id)).reduce(
    (a, id) => a + catalog.THEMES[id].price,
    0
  );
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
    assert.equal(tr.unlockType, 'achievement');
    assert.equal(catalog.ACH_BY_ID[tr.achievementId]?.unlocksTrail, tr.id);
  }
  for (const cp of catalog.COMPANIONS.filter((x) => x.achievementId)) {
    assert.equal(cp.price, 0);
    assert.equal(cp.unlockType, 'achievement');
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
