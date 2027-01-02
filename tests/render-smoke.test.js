const test = require('node:test');
const assert = require('node:assert/strict');
const catalog = require('../catalog.js');
const { bootGameSandbox, createStrictMockCtx } = require('./helpers/game-sandbox.js');

test('all 40 bird skins render cleanly with distinct accessory drawing', () => {
  const { hook } = bootGameSandbox();
  const baseSkin = { ...catalog.SKIN_BY_ID.solar, accessory: '__none__' };
  const baseCtx = createStrictMockCtx();
  hook.drawBirdSprite(baseCtx, baseSkin, { x: 80, y: 80, rotation: 0, wingPhase: 0.5, scale: 1, time: 1.2 });
  const baseOps = baseCtx.getOpCount();

  const newSkinIds = new Set([...catalog.BIRD_SKINS.slice(10, 20), ...catalog.BIRD_SKINS.slice(30, 40)].map((s) => s.id));
  for (const skin of catalog.BIRD_SKINS) {
    const mctx = createStrictMockCtx();
    hook.drawBirdSprite(mctx, skin, { x: 80, y: 80, rotation: -0.1, wingPhase: 0.6, scale: 1, time: 1.4 });
    assert.ok(mctx.getOpCount() > 25, `Expected draw ops for bird ${skin.id}`);
    if (newSkinIds.has(skin.id)) {
      assert.ok(mctx.getOpCount() > baseOps, `Expected accessory draw ops for new bird ${skin.id} (${skin.accessory})`);
    }
  }
});

test('all 16 worlds render sky, skyline, motes, pipes, and preview cleanly', () => {
  const { hook } = bootGameSandbox();
  for (const id of catalog.THEME_ORDER) {
    const theme = catalog.THEMES[id];
    const pctx = createStrictMockCtx();
    hook.drawThemePreview(pctx, theme, 160, 100);
    assert.ok(pctx.getOpCount() > 15, `Expected preview draw ops for theme ${id}`);

    hook.drawSky(theme);
    hook.drawModernSkyline(theme);
    hook.drawMotes(theme);
    hook.drawModernPipeRect(120, 100, 68, 220, 8, theme, true, false);
    hook.drawModernPipeRect(120, 130, 68, 190, 0, theme, false, false);
  }
  const plainRef = {
    ...catalog.THEMES.day,
    pipeStyle: 'classic',
    moteStyle: 'default',
    stars: false,
    aurora: false
  };
  const refCtx = createStrictMockCtx();
  hook.drawThemePreview(refCtx, plainRef, 160, 100);
  const plainOps = refCtx.getOpCount();

  for (const id of catalog.THEME_ORDER.slice(8)) {
    const theme = catalog.THEMES[id];
    const tOnlyPipe = { ...plainRef, pipeStyle: theme.pipeStyle };
    const pOnlyCtx = createStrictMockCtx();
    hook.drawThemePreview(pOnlyCtx, tOnlyPipe, 160, 100);
    assert.ok(pOnlyCtx.getOpCount() > plainOps, `Expected drawThemePreview custom pipeStyle ops for ${id} (${theme.pipeStyle})`);
  }

  const bhOnly = { ...plainRef, celestial: catalog.THEMES.void_singularity.celestial };
  const bhCtx = createStrictMockCtx();
  hook.drawThemePreview(bhCtx, bhOnly, 160, 100);
  assert.ok(bhCtx.getOpCount() > plainOps + 5, 'Expected drawThemePreview blackHole accretion disk ops for void_singularity');
});

test('all 12 flight trails render preview cleanly', () => {
  const { hook } = bootGameSandbox();
  const drawTrailPreview = hook.getTrailPreviewFn();
  assert.equal(typeof drawTrailPreview, 'function', 'Expected drawTrailPreview function');
  for (const tr of catalog.TRAILS) {
    const tctx = createStrictMockCtx();
    drawTrailPreview(tctx, tr, 140, 56);
    assert.ok(tctx.getOpCount() > 5, `Expected trail preview draw ops for ${tr.id}`);
  }
});

test('all 10 wing companions render cleanly', () => {
  const { hook } = bootGameSandbox();
  const drawCompanionSprite = hook.getCompanionSpriteFn();
  assert.equal(typeof drawCompanionSprite, 'function', 'Expected drawCompanionSprite function');
  for (const comp of catalog.COMPANIONS) {
    const cctx = createStrictMockCtx();
    drawCompanionSprite(cctx, comp, { x: 42, y: 31, rotation: 0.05, scale: 1, time: 1.5, preview: true });
    assert.ok(cctx.getOpCount() > 2, `Expected companion draw ops for ${comp.id}`);
  }
});

test('Sanctuary renders 0, 20, and all 35 upgrades with increasing visual layers', () => {
  const { hook, elementsById } = bootGameSandbox();
  const mainCtx = elementsById.get('game-canvas')._ctx;
  const theme = catalog.THEMES.day;

  const orig20 = catalog.SANCTUARY_ACHIEVEMENTS.slice(0, 20).map((a) => a.id);
  const all35 = catalog.SANCTUARY_ACHIEVEMENTS.map((a) => a.id);

  hook.setAchievements([]);
  mainCtx.resetOpCount();
  hook.drawStartSanctuaryBack(theme);
  hook.drawStartSanctuaryFront(theme);
  const ops0 = mainCtx.getOpCount();

  hook.setAchievements(orig20);
  mainCtx.resetOpCount();
  hook.drawStartSanctuaryBack(theme);
  hook.drawStartSanctuaryFront(theme);
  const ops20 = mainCtx.getOpCount();

  hook.setAchievements(all35);
  mainCtx.resetOpCount();
  hook.drawStartSanctuaryBack(theme);
  hook.drawStartSanctuaryFront(theme);
  const ops35 = mainCtx.getOpCount();

  assert.ok(ops20 > ops0, `Expected 20 upgrades (${ops20}) > 0 upgrades (${ops0})`);
  assert.ok(ops35 > ops20 + 60, `Expected 35 upgrades (${ops35}) to add substantial draw ops over 20 (${ops20})`);
});
