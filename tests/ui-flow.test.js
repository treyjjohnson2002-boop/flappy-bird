const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { bootGameSandbox } = require('./helpers/game-sandbox.js');

test('index.html has 4 shop tabs, 3 achievement tabs, mode modal, mode pill, and preserves 7 HUD controls', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  for (const id of [
    'tab-shop-skins',
    'tab-shop-themes',
    'tab-shop-trails',
    'tab-shop-companions',
    'tab-ach-sanctuary',
    'tab-ach-skins',
    'tab-ach-mastery',
    'mode-overlay',
    'mode-list',
    'btn-mode-pill'
  ]) {
    assert.ok(html.includes(`id="${id}"`), `Missing element id="${id}" in index.html`);
  }
  const hudMatch = html.match(/<header class="floating-hud"[\s\S]*?<\/header>/);
  assert.ok(hudMatch, 'Missing .floating-hud header');
  const buttonMatches = hudMatch[0].match(/<button\b/g) || [];
  assert.equal(buttonMatches.length, 7, `Expected exactly 7 HUD buttons, got ${buttonMatches.length}`);
});

test('mode switching is allowed on ready/gameover and strictly blocked mid-flight', () => {
  const { hook } = bootGameSandbox();
  assert.equal(hook.setActiveMode('turbo'), true);
  assert.equal(hook.getSnapshot().activeModeId, 'turbo');

  hook.setState('playing');
  assert.equal(hook.setActiveMode('narrow'), false, 'Mode switch must be rejected while playing');
  assert.equal(hook.openModeModal(), false, 'Mode modal must be blocked while playing');
  assert.equal(hook.getSnapshot().activeModeId, 'turbo');

  hook.setState('paused');
  assert.equal(hook.setActiveMode('moving'), false, 'Mode switch must be rejected while paused');
  assert.equal(hook.openModeModal(), false, 'Mode modal must be blocked while paused');

  hook.setState('dying');
  assert.equal(hook.setActiveMode('coin_rush'), false, 'Mode switch must be rejected while dying');

  hook.setState('gameover');
  assert.equal(hook.setActiveMode('coin_rush'), true, 'Mode switch from gameover should succeed');
  assert.equal(hook.getSnapshot().activeModeId, 'coin_rush');
  assert.equal(hook.getSnapshot().state, 'ready', 'Switching mode from gameover resets to ready');
});

test('shop tabs render all 4 categories and purchasing updates coins, totalCoinsSpent, and unlocks', () => {
  const { hook, elementsById } = bootGameSandbox({
    flappy_modern_coins_v1: '10000'
  });

  const startCoins = hook.getSnapshot().totalCoins;
  // Trails tab
  hook.openShop();
  hook.setShopTab('trails');
  const shopGrid = elementsById.get('shop-grid');
  assert.ok(shopGrid.children.length >= 12, `Expected trail cards in shop grid, got ${shopGrid.children.length}`);

  // Find buy button for starlight_ribbon (250 coins) and click it
  const buyTrailCard = shopGrid.children.find((el) =>
    el.children.some((c) => c.className.includes('skin-name') && c.textContent === 'Starlight Ribbon')
  );
  assert.ok(buyTrailCard, 'Expected Starlight Ribbon card in Trails tab');
  const buyTrailBtn = buyTrailCard.children.find((c) => c.tagName === 'BUTTON');
  buyTrailBtn.click();

  let snap = hook.getSnapshot();
  assert.ok(snap.unlockedTrails.includes('starlight_ribbon'));
  assert.equal(snap.equippedTrailId, 'starlight_ribbon');
  assert.equal(snap.totalCoins, startCoins - 250);
  assert.equal(snap.stats.totalCoinsSpent, 250);

  // Companions tab
  hook.setShopTab('companions');
  const buyCompCard = shopGrid.children.find((el) =>
    el.children.some((c) => c.className.includes('skin-name') && c.textContent === 'Sunny Chick')
  );
  assert.ok(buyCompCard, 'Expected Sunny Chick card in Companions tab');
  const buyCompBtn = buyCompCard.children.find((c) => c.tagName === 'BUTTON');
  buyCompBtn.click();

  snap = hook.getSnapshot();
  assert.ok(snap.unlockedCompanions.includes('baby_chick'));
  assert.equal(snap.equippedCompanionId, 'baby_chick');
  assert.equal(snap.totalCoins, startCoins - 650);
  assert.equal(snap.stats.totalCoinsSpent, 650);
});

test('achievements sheet renders all 3 tabs (Sanctuary 35, Skins 20, Mastery 9)', () => {
  const { hook, elementsById } = bootGameSandbox();
  const achList = elementsById.get('ach-list');

  hook.openAchievements({ tab: 'sanctuary' });
  assert.equal(achList.children.length, 35);

  hook.setAchTab('skins');
  assert.equal(achList.children.length, 20);

  hook.setAchTab('mastery');
  assert.equal(achList.children.length, 9);
});
