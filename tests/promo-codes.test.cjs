const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const browserLocks = {
  tail: Promise.resolve(),
  request(name, work) {
    const result = this.tail.then(work);
    this.tail = result.catch(() => {});
    return result;
  },
};
function load(storage = new Map(), failWrites = false) {
  const fixedTime = Date.parse('2026-10-30T12:00:00+03:00');
  const FixedDate = class extends Date { constructor(...args) { super(...(args.length ? args : [fixedTime])); } static now() { return fixedTime; } };
  const c = vm.createContext({ window: { location: { hostname: 'localhost', protocol: 'http:' } }, Date: FixedDate, navigator: { locks: browserLocks }, document: { getElementById: () => null }, console,
    localStorage: { getItem: k => storage.get(k) ?? null,
      setItem(k, v) { if (failWrites) throw new Error('disk full'); storage.set(k, v); },
      removeItem: k => storage.delete(k) } });
  for (const [, file] of fs.readFileSync('index.html', 'utf8').matchAll(/src="\.\/(src\/[^" ]+\.js)"/g)) {
    if (file === 'src/app/menuUi.js') break;
    vm.runInContext(fs.readFileSync(file, 'utf8'), c, { filename: file });
  }
  return { G: c.window.MC2D, c, storage };
}
function code(G, extra = {}) {
  const definition = { id: 'test-prize', code: 'TEST', singleUse: true, expiresAt: null,
    effect: { type: 'chest', items: [{ id: G.items.ITEM.COAL, count: 3 }] }, ...extra };
  G.promoCodes.catalog.unshift(definition);
  return definition;
}
test('catalog contains only the agreed promo; blank input needs no storage', () => {
  const { G, storage } = load();
  assert.ok(G.promoCodes, 'promo code system is installed');
  assert.deepEqual(Array.from(G.promoCodes.catalog, entry => entry.code), ['scary_26']);
  storage.set(G.promoCodes.historyKey, 'broken');
  assert.equal(G.promoCodes.validate('  ').definition, null);
});
test('validation distinguishes unknown, expiry boundary, and unlimited duration', () => {
  const { G } = load(); code(G, { expiresAt: '2030-01-01T00:00:00+03:00' });
  assert.equal(G.promoCodes.validate('missing').error, 'Такого промокода нет.');
  assert.equal(G.promoCodes.validate(' test ', Date.parse('2029-12-31T20:59:59Z')).definition.id, 'test-prize');
  assert.equal(G.promoCodes.validate('TEST', Date.parse('2029-12-31T21:00:00Z')).error, 'Срок действия этого промокода истёк.');
  G.promoCodes.catalog[0].expiresAt = null;
  assert.equal(G.promoCodes.validate('TEST', 9999999999999).definition.id, 'test-prize');
});
test('one-time redemption survives fresh session and deletion of its world', async () => {
  const { G, storage } = load(); const d = code(G);
  const meta = G.saveSystem.createWorldMeta({ promoCode: G.promoCodes.snapshot(d) });
  const state = G.state.createGameState(meta);
  assert.equal(G.promoCodes.validate('TEST').error, undefined, 'not spent before saving');
  assert.equal(await G.saveSystem.saveWorld(state), true);
  assert.equal(G.promoCodes.validate('TEST').error, 'Этот промокод есть, но вы его уже использовали');
  assert.equal(await G.saveSystem.deleteWorld(meta.id), true);
  const fresh = load(storage); code(fresh.G);
  assert.equal(fresh.G.promoCodes.validate('TEST').error, 'Этот промокод есть, но вы его уже использовали');
});
test('repeatable codes remain valid and failed saves do not consume codes', async () => {
  const { G } = load(); const d = code(G, { singleUse: false });
  assert.equal(await G.saveSystem.saveWorld(G.state.createGameState(G.saveSystem.createWorldMeta({ promoCode: G.promoCodes.snapshot(d) }))), true);
  assert.equal(G.promoCodes.validate('TEST').definition.id, 'test-prize');
  const failed = load(new Map(), true); const once = code(failed.G);
  const s = failed.G.state.createGameState(failed.G.saveSystem.createWorldMeta({ promoCode: failed.G.promoCodes.snapshot(once) }));
  assert.equal(await failed.G.saveSystem.saveWorld(s), false);
  assert.equal(failed.G.promoCodes.validate('TEST').definition.id, 'test-prize');
});
test('broken history blocks one-time use, while saved world metadata recovers missing history', async () => {
  const { G, storage } = load(); const d = code(G);
  storage.set(G.promoCodes.historyKey, '{}');
  assert.ok(G.promoCodes.validate('TEST').error);
  storage.delete(G.promoCodes.historyKey);
  const s = G.state.createGameState(G.saveSystem.createWorldMeta({ promoCode: G.promoCodes.snapshot(d) }));
  await G.saveSystem.saveWorld(s);
  storage.delete(G.promoCodes.historyKey);
  const fresh = load(storage); code(fresh.G);
  assert.equal(fresh.G.promoCodes.validate('TEST').error, 'Этот промокод есть, но вы его уже использовали');
  assert.equal(await fresh.G.saveSystem.deleteWorld(s.worldMeta.id), true);
  assert.equal(fresh.G.promoCodes.validate('TEST').error, 'Этот промокод есть, но вы его уже использовали');
});
test('chest is placed near spawn on free safe ground with exact rewards', () => {
  const { G } = load(); const d = code(G); const s = G.state.createGameState({});
  const { TILE } = G.constants, B = G.blocks.BLOCK;
  s.player.x = 20 * TILE; s.player.y = 9 * TILE; s.player.w = TILE * .7; s.player.h = TILE * 1.8;
  for (let x = 12; x < 30; x++) s.world[11][x] = B.STONE;
  s.world[10][22] = B.CHEST; G.chestSystem.ensureChestAt(s, 22, 10).slots[0] = G.inventory.createItemStack(G.items.ITEM.COAL, 9);
  G.promoCodes.applyChest(s, G.promoCodes.snapshot(d));
  const chests = Object.entries(s.chests);
  assert.equal(chests.length, 2);
  assert.equal(s.chests['22,10'].slots[0].count, 9);
  const [key, chest] = chests.find(([k]) => k !== '22,10');
  const [x, y] = key.split(',').map(Number);
  assert.ok(Math.abs(x - 20) <= 12);
  assert.equal(s.world[y][x], B.CHEST);
  assert.equal(s.world[y + 1][x], B.STONE);
  assert.equal(chest.slots[0].id, G.items.ITEM.COAL);
  assert.equal(chest.slots[0].count, 3);
});
test('map effects invoke a registered generator and unknown maps are rejected', () => {
  const { G } = load(); code(G, { effect: { type: 'map', mapId: 'island' } });
  assert.ok(G.promoCodes.validate('TEST').error);
  G.promoCodes.registerMap('island', { generate(s) { s.world[5][5] = G.blocks.BLOCK.STONE; }, options: { worldType: 'flat' } });
  const d = G.promoCodes.validate('TEST').definition, s = G.state.createGameState({});
  assert.equal(G.promoCodes.mapOptions(d).worldType, 'flat');
  G.promoCodes.generateMap(s, G.promoCodes.snapshot(d));
  assert.equal(s.world[5][5], G.blocks.BLOCK.STONE);
});
test('creation lock serializes competing redemptions through durable saving', async () => {
  const { G } = load(); const d = code(G);
  const attempt = () => G.promoCodes.withCreationLock(async () => {
    const result = G.promoCodes.validate('TEST');
    if (result.error) return result.error;
    const s = G.state.createGameState(G.saveSystem.createWorldMeta({ promoCode: G.promoCodes.snapshot(d) }));
    await G.saveSystem.saveWorld(s);
    return 'created';
  });
  const results = await Promise.all([attempt(), attempt()]);
  assert.equal(results[0], 'created');
  assert.equal(results[1], 'Этот промокод есть, но вы его уже использовали');
  assert.equal(G.saveSystem.listWorlds().length, 1);
});
test('loading a rewarded world keeps the exact chest contents without giving it again', async () => {
  const { G, storage } = load(); const d = code(G);
  const s = G.state.createGameState(G.saveSystem.createWorldMeta({ promoCode: G.promoCodes.snapshot(d) }));
  s.world[10][10] = G.blocks.BLOCK.CHEST;
  G.chestSystem.ensureChestAt(s, 10, 10).slots[0] = G.inventory.createItemStack(G.items.ITEM.COAL, 2);
  await G.saveSystem.saveWorld(s);
  const fresh = load(storage);
  const restored = await fresh.G.saveSystem.loadWorld(s.worldMeta.id);
  assert.equal(Object.keys(restored.chests).length, 1);
  assert.equal(restored.chests['10,10'].slots[0].count, 2);
  assert.equal(restored.worldMeta.promoCode.id, 'test-prize');
});
test('creation form renders optional promo input and escaped accessible feedback', () => {
  const { G, c } = load();
  const root = { classList: { toggle() {} }, addEventListener() {}, innerHTML: '' };
  c.matchMedia = () => ({ matches: false }); c.navigator = { ...c.navigator, maxTouchPoints: 0 }; c.window.innerWidth = 1440;
  vm.runInContext(fs.readFileSync('src/app/menuUi.js', 'utf8'), c);
  const app = G.appState.createAppState(); app.screen = 'new-world';
  app.newWorld.promoCode = '\"><b>TEST</b>'; app.promoError = '<error>';
  G.menuUi.createMenuUi(root, {}).render(app);
  assert.match(root.innerHTML, /data-menu-input="promoCode"/);
  assert.match(root.innerHTML, /&quot;&gt;&lt;b&gt;TEST&lt;\/b&gt;/);
  assert.match(root.innerHTML, /role="alert"/);
  assert.match(root.innerHTML, /&lt;error&gt;/);
});
function appEnvironment() {
  const env = load(), { G, c } = env;
  let remaining = false;
  for (const [, file] of fs.readFileSync('index.html', 'utf8').matchAll(/src="\.\/(src\/[^" ]+\.js)"/g)) {
    if (file === 'src/app/menuUi.js') remaining = true;
    if (file === 'src/main.js') break;
    if (remaining) vm.runInContext(fs.readFileSync(file, 'utf8'), c, { filename: file });
  }
  const root = { classList: { toggle() {} }, addEventListener() {}, innerHTML: '', querySelector() { return null; } };
  const canvas = { width: 1280, height: 800, getContext: () => ({}), toDataURL: () => null };
  Object.assign(c.window, { innerWidth: 1280, innerHeight: 800, addEventListener() {}, removeEventListener() {} });
  c.matchMedia = () => ({ matches: false }); c.navigator = { ...c.navigator, maxTouchPoints: 0 };
  c.document = { getElementById: id => id === 'game' ? canvas : id === 'menuRoot' ? root : null,
    addEventListener() {}, body: { classList: { toggle() {} } } };
  c.performance = { now: () => 0 }; c.requestAnimationFrame = () => {};
  let state, app, menu;
  const createState = G.state.createGameState, createApp = G.appState.createAppState, createMenu = G.menuUi.createMenuUi;
  G.state.createGameState = (...args) => { const next = createState(...args); state ||= next; return next; };
  G.appState.createAppState = () => app = createApp();
  G.menuUi.createMenuUi = (root, handlers) => { menu = handlers; return createMenu(root, handlers); };
  G.input.setupInput = () => ({ keys: new Set(), mouse: { x: 0, y: 0, justPressed: false, down: false }, syncUiState() {} });
  G.gameAssistant.createAssistantUi = () => ({ setVisible() {}, reset() {} });
  vm.runInContext(fs.readFileSync('src/main.js', 'utf8'), c, { filename: 'src/main.js' });
  return { ...env, root, state, app, menu };
}
test('actual app retains options for invalid promo and creates one saved prize world', async () => {
  const { G, app, menu, state } = appEnvironment(); code(G);
  menu.onAction('open-new'); menu.onInput('name', 'Мой мир'); menu.onInput('seed', 'promo-flat');
  menu.onWorldTypeChange('flat'); menu.onInput('promoCode', 'BAD');
  await menu.onAction('create-world');
  assert.equal(app.screen, 'new-world'); assert.equal(app.promoError, 'Такого промокода нет.');
  assert.equal(app.newWorld.name, 'Мой мир'); assert.equal(app.newWorld.seed, 'promo-flat');
  assert.equal(G.saveSystem.listWorlds().length, 0);
  menu.onInput('promoCode', 'test');
  await menu.onAction('create-world');
  assert.equal(app.screen, 'playing'); assert.equal(app.creatingWorld, false);
  assert.equal(G.saveSystem.listWorlds().length, 1);
  assert.equal(state.worldMeta.promoCode.id, 'test-prize');
  assert.ok(Object.values(state.chests).some(chest => chest.slots[0].id === G.items.ITEM.COAL && chest.slots[0].count === 3));
  menu.onAction('open-new');
  await menu.onAction('create-world');
  assert.equal(app.screen, 'new-world');
  assert.equal(app.promoError, 'Этот промокод есть, но вы его уже использовали');
  assert.equal(G.saveSystem.listWorlds().length, 1);
});
test('unreadable world index cannot turn a saved one-time reward into an unused code', async () => {
  const { G, storage } = load(); const d = code(G);
  const s = G.state.createGameState(G.saveSystem.createWorldMeta({ promoCode: G.promoCodes.snapshot(d) }));
  await G.saveSystem.saveWorld(s);
  storage.delete(G.promoCodes.historyKey);
  storage.set('cavernfall-world-index-v2', 'broken');
  assert.ok(G.promoCodes.validate('TEST').error, 'accounting read errors must block redemption');
  assert.equal(await G.saveSystem.deleteWorld(s.worldMeta.id), true, 'saved snapshot recovers history before deletion');
  assert.equal(G.promoCodes.validate('TEST').error, 'Этот промокод есть, но вы его уже использовали');
});
test('one-time creation fails safely when the browser cannot lock across tabs', async () => {
  const { G, c } = load(); code(G); c.navigator = {};
  await assert.rejects(G.promoCodes.withCreationLock(() => 'created', 'TEST'), /браузер/);
  G.promoCodes.catalog[0].singleUse = false;
  assert.equal(await G.promoCodes.withCreationLock(() => 'created', 'TEST'), 'created');
});
test('scary_26 is repeatable through October 31 Moscow and expires at midnight November 1', () => {
  const { G } = load();
  const result = G.promoCodes.validate(' scary_26 ', Date.parse('2026-10-31T23:59:59+03:00'));
  assert.equal(result.definition?.singleUse, false);
  assert.equal(result.definition?.effect.mapId, 'scary-26-workshop');
  assert.equal(G.promoCodes.validate('scary_26', Date.parse('2026-11-01T00:00:00+03:00')).error, 'Срок действия этого промокода истёк.');
});
test('scary_26 starts in creative with a small pumpkin workshop and five kinds of eggs', async () => {
  const { G, c, menu, app, state } = appEnvironment();
  G.horror.isAvailable = () => false; // Promo has its own Moscow expiry, independent of the local seasonal calendar.
  menu.onAction('open-new'); menu.onInput('promoCode', 'scary_26'); menu.onModeChange('survival');
  await menu.onAction('create-world');
  assert.equal(app.screen, 'playing'); assert.equal(state.worldMeta.mode, 'creative');
  assert.equal(G.horror.isWorld(state), true);
  const slots = G.inventory.getStorageSlots(state);
  assert.ok(slots.every(slot => slot.id === G.items.ITEM.PUMPKIN_FRUIT && slot.count > 0));
  const hut = state.horror.hut, T = G.constants.TILE;
  assert.ok(hut.x1 - hut.x0 <= 12);
  assert.ok(state.player.x > hut.x0 * T && state.player.x + state.player.w < hut.x1 * T);
  const bench = [];
  for (let y = hut.roof; y <= hut.floor; y++) for (let x = hut.x0; x <= hut.x1; x++) {
    if (state.world[y][x] === G.blocks.BLOCK.CARVING_BENCH) bench.push([x, y]);
  }
  assert.equal(bench.length, 1);
  G.carving.open(state, ...bench[0]);
  assert.equal(G.carving.finish(state), true, 'a completely occupied pumpkin inventory still allows carving');
  assert.ok(G.inventory.getStorageSlots(state).some(slot => G.carving.parseItemId(slot.id)));
  assert.ok(Math.hypot(bench[0][0] * T - state.player.x, bench[0][1] * T - state.player.y) < 5 * T);
  const eggs = Object.values(state.chests).flatMap(chest => chest.slots).filter(slot => G.items.getItemDefinition(slot.id)?.kind === 'spawn_egg');
  for (const type of ['ZOMBIE', 'SPIDER', 'SKELETON', 'WITCH', 'BAT']) assert.ok(eggs.some(slot => slot.id === G.items.ITEM['SPAWN_EGG_' + type]));
  state.pause.showModePicker = true;
  const layout = G.pauseRenderer.getPauseLayout({ width: 1280, height: 800 }, state);
  assert.deepEqual(Array.from(layout.buttons, button => button.id), ['mode_creative', 'mode_back']);
  const restored = await G.saveSystem.loadWorld(state.worldMeta.id);
  assert.equal(restored.worldMeta.mode, 'creative');
  assert.equal(G.promoCodes.requiredMode(restored.worldMeta.promoCode), 'creative');
  state.worldMeta.mode = 'survival';
  await G.saveSystem.saveWorld(state);
  c.Date = class extends Date { constructor(...args) { super(...(args.length ? args : ['2026-11-02T12:00:00+03:00'])); } static now() { return Date.parse('2026-11-02T12:00:00+03:00'); } };
  assert.ok(G.promoCodes.validate('scary_26').error, 'the promotion has ended');
  menu.onAction('load-world', state.worldMeta.id);
  assert.equal(app.screen, 'playing', 'saved workshop remains playable after expiry');
  assert.equal(state.worldMeta.mode, 'creative', 'loading enforces the required mode');
});
test('special horror eggs are hidden and unusable outside scary_26 and summon correctly inside it', () => {
  const { G } = load(), T = G.constants.TILE;
  for (const [type, kind] of [['SKELETON', 'skeleton'], ['WITCH', 'witch'], ['BAT', 'bat']]) {
    const s = G.state.createGameState({ mode: 'creative' });
    const id = G.items.ITEM['SPAWN_EGG_' + type];
    assert.ok(id);
    s.world[50][20] = G.blocks.BLOCK.STONE;
    s.player.hotbar[0] = G.inventory.createItemStack(id, 1); s.player.selectedSlot = 0;
    assert.equal(G.creativeInventory.getSpawnEggCreativeEntries(s).some(slot => slot.id === id), false);
    G.spawnEggSystem.tryUseSelectedSpawnEgg(s, 20, 49);
    assert.equal(s.horrorMobs.length, 0);
    s.worldMeta.promoCode = { id: 'scary_26', effect: { type: 'map', mapId: 'scary-26-workshop', requiredMode: 'creative' } };
    s.worldMeta.worldType = 'horror'; s.horror = { grace: 0 };
    s.player.x = 15 * T; s.player.y = 48 * T;
    assert.equal(G.creativeInventory.getSpawnEggCreativeEntries(s).some(slot => slot.id === id), true);
    G.spawnEggSystem.tryUseSelectedSpawnEgg(s, 20, 49);
    assert.equal(s.horrorMobs.length, 1); assert.equal(s.horrorMobs[0].kind, kind);
    assert.equal(s.player.hotbar[0].count, 1);
    G.horrorMobs.update(s, .1);
    assert.equal(s.horrorMobs.length, 1); assert.ok(Number.isFinite(s.horrorMobs[0].x));
  }
});
test('opening index as a local file bypasses expiry and redemption limits only for known configured codes', async () => {
  const { G, c, storage } = load();
  c.window.location = { protocol: 'file:' }; c.navigator = {};
  const definition = code(G, { expiresAt: '2020-01-01T00:00:00+03:00' });
  storage.set(G.promoCodes.historyKey, JSON.stringify(['test-prize']));
  assert.equal(G.promoCodes.validate('TEST').definition.id, 'test-prize');
  assert.equal(G.promoCodes.validate('scary_26', Date.parse('2026-11-05T12:00:00+03:00')).definition.id, 'scary_26');
  assert.ok(G.promoCodes.validate('not-a-code').error);
  assert.equal(G.promoCodes.snapshot(definition).singleUse, false);
  storage.set(G.promoCodes.historyKey, 'broken');
  assert.equal(G.promoCodes.remember({ id: 'test-prize', singleUse: true }), true);
  assert.equal(await G.promoCodes.withCreationLock(() => G.promoCodes.validate('TEST').definition.id, 'TEST'), 'test-prize');
  c.window.location = { protocol: 'https:', hostname: 'example.com' };
  assert.ok(G.promoCodes.validate('TEST').error, 'website retains normal rules');
  assert.ok(G.promoCodes.validate('scary_26', Date.parse('2026-11-05T12:00:00+03:00')).error);
});
