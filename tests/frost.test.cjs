const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'),
  vm = require('node:vm');
function setup() {
  const data = new Map();
  const context = vm.createContext({
    window: {},
    document: { getElementById: () => null },
    navigator: {},
    console,
    btoa,
    atob,
    crypto: require('node:crypto').webcrypto,
    localStorage: {
      getItem: (k) => data.get(k) ?? null,
      setItem: (k, v) => data.set(k, v),
      removeItem: (k) => data.delete(k),
    },
  });
  for (const [, file] of fs.readFileSync('index.html', 'utf8').matchAll(/src="\.\/(src\/[^" ]+\.js)"/g)) {
    if (file === 'src/main.js') break;
    vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: file });
  }
  const G = context.window.MC2D,
    s = G.state.createGameState({ id: 'snow' });
  s.surfaceAt.fill(40);
  s.biomeAt.fill('snow_plains');
  s.player.x = 160;
  s.player.y = 600;
  return { G, s, W: G.winter, B: G.blocks.BLOCK, I: G.items.ITEM, V: G.inventory, U: G.winterUi };
}
function click(G, s, x, y, button = 0) {
  const mouse = { x: (x + 0.5) * 16 * 1.2, y: (y + 0.5) * 16 * 1.2, button, down: true, justPressed: true };
  G.interaction.handleMouse(s, { mouse, keys: new Set() }, { x: 0, y: 0 }, 0.016);
}
function craft(G, s, grid) {
  G.crafting.openCrafting(s);
  s.crafting.grid = grid;
  G.crafting.updateCraftingResult(s);
  const c = { width: 1280, height: 800 },
    r = G.crafting.getCraftingLayout(c, s).result;
  G.crafting.handleCraftingPointer(s, { mouse: { x: r.x + 2, y: r.y + 2, justPressed: true, button: 0 } }, c);
  return s.crafting.cursor;
}
test('winter recipes consume the centre stack once, reject containers and keep existing planks', () => {
  const { G, s, W, V, I, B } = setup();
  const grid = Array.from({ length: 9 }, () => V.createItemStack(I.PAPER, 3));
  const recipe = G.craftingRecipes.findMatchingRecipe;
  for (const id of [
    B.GIFT,
    B.CHEST,
    B.FURNACE,
    B.BLUE_GIFT,
    B.WRAPPED,
    W.wrap({ id: I.BERRIES, count: 4 }),
  ]) {
    grid[4] = V.createItemStack(id);
    assert.equal(recipe(grid), null);
  }
  grid[4] = V.createItemStack(I.BERRIES, 63);
  const gift = craft(G, s, grid);
  assert.equal(W.unpack(gift.id).count, 63);
  assert.equal(grid[4].count, 0);
  assert.equal(grid[0].count, 2);
  assert.equal(recipe([V.createItemStack(B.PLANK)]).result.id, I.PAPER);
  assert.equal(recipe([V.createItemStack(B.WOOD)]).result.id, B.PLANK);
  assert.equal(G.items.getFoodRestore(I.GINGER), 80);
});
test('crafting fireworks returns glass, frees the firefly and creates four working items', () => {
  const { G, s, V, I } = setup();
  const grid = Array.from({ length: 9 }, () => V.createSlot());
  [I.PAPER, I.FIREFLY_JAR, I.PAPER].forEach((a, i) => (grid[i] = V.createItemStack(a)));
  assert.equal(craft(G, s, grid).count, 4);
  assert.equal(V.countItem(s, I.GLASS_JAR), 1);
  assert.equal(s.wildlife.at(-1).kind, 'firefly');
});
test('place, save, mine sealed, re-place and open with original durability plus eight sheets', async () => {
  const { G, s, V, W, I, B } = setup();
  const id = W.wrap(V.createItemStack(I.IRON_PICKAXE, 1, 7));
  s.player.hotbar[0] = V.createItemStack(id);
  click(G, s, 12, 38);
  assert.equal(s.world[38][12], B.WRAPPED);
  assert.ok(await G.saveSystem.saveWorld(s));
  const loaded = await G.saveSystem.loadWorld('snow');
  assert.equal(loaded.parcels['12,38'], id);
  loaded.worldMeta.mode = 'creative';
  click(G, loaded, 12, 38);
  assert.equal(V.countItem(loaded, id), 1);
  click(G, loaded, 12, 38);
  assert.equal(V.countItem(loaded, id), 0);
  click(G, loaded, 12, 38, 2);
  assert.equal(loaded.world[38][12], B.AIR);
  assert.equal(V.countItem(loaded, I.PAPER), 8);
  assert.equal(V.getStorageSlots(loaded).find((a) => a.id === I.IRON_PICKAXE).durability, 7);
});
test('gift codes survive world deletion, cannot be reused or self-redeemed and failed saves roll back', async () => {
  const { G, s, V, W, I, U } = setup();
  const id = W.wrap(V.createItemStack(I.COAL, 99));
  const a = (s.player.hotbar[0] = V.createItemStack(id));
  s.worldMeta.mode = 'creative';
  await assert.rejects(U.send(s, a, () => true));
  s.worldMeta.mode = 'survival';
  await assert.rejects(U.send(s, a, () => false));
  assert.equal(a.id, id);
  const sent = await U.send(s, a, () => G.saveSystem.saveWorld(s));
  assert.equal(a.id, null);
  await assert.rejects(U.redeem(sent, s, () => true), /использован/);
  const receiver = setup();
  const { G: R, s: t, U: A } = receiver;
  for (const slot of V.getStorageSlots(t)) V.copySlot(slot, V.createItemStack(I.PAPER, 99));
  await R.saveSystem.saveWorld(t);
  await assert.rejects(A.redeem(sent, t, () => true), /Освободи/);
  V.copySlot(t.player.hotbar[0], null);
  await R.saveSystem.saveWorld(t);
  assert.equal(A.decode(sent + 'z'), null);
  await assert.rejects(A.redeem(sent, t, () => false), /сохранить/);
  assert.equal(V.countItem(t, id), 0);
  await A.redeem(sent, t, () => R.saveSystem.saveWorld(t));
  assert.equal(V.countItem(t, id), 1);
  assert.equal(V.countItem(await R.saveSystem.loadWorld('snow'), id), 1);
  await R.saveSystem.deleteWorld('snow');
  t.worldMeta.id = 'next';
  await R.saveSystem.saveWorld(t);
  await assert.rejects(A.redeem(sent, t, () => true), /использован/);
});
test('snowmen assemble only with the right head, detect danger, produce snow and melt', () => {
  const { G, s, B, W, V, I } = setup();
  for (const [x, head] of [
    [12, B.SNOWMAN_HEAD],
    [13, G.carving.createItemId(G.carving.presets.smile)],
    [14, B.SCARECROW_HEAD],
  ]) {
    s.world[39][x] = B.SNOW;
    if (x === 12) s.world[40][x] = B.SNOW;
    s.player.hotbar[0] = V.createItemStack(head);
    click(G, s, x, 38);
  }
  assert.equal(s.christmasMobs.length, 3);
  const [plain, pumpkin] = s.christmasMobs;
  W.update(s, 30);
  assert.equal(plain.stock, 1);
  click(G, s, 12, 39, 2);
  assert.equal(V.countItem(s, I.SNOWBALL), 1);
  s.dwarves.push({ x: 200, y: 600, hp: 3 });
  W.update(s, 0.01);
  assert.equal(pumpkin.mood, 1);
  s.zombies.push({ x: 195, y: 600, hp: 3 });
  W.update(s, 0.01);
  assert.equal(pumpkin.mood, 2);
  assert.equal(s.zombies[0].fleeWinter, -1);
  s.biomeAt[12] = 'desert';
  W.update(s, 9);
  assert.equal(s.world[40][12], B.WATER);
  assert.equal(s.christmasMobs.length, 2);
});
test('snow village tree is left of the village, outside existing fields, and its loot is persistent', async () => {
  const { G, s, W, B } = setup();
  s.worldMeta.worldType = 'infinite_village';
  s.worldMeta.singleBiome = 'snow_plains';
  G.random.withSeed('snow', () => G.generation.generateWorld(s));
  const v = s.humanSettlements.villages[0],
    t = v.newYearTree;
  assert.ok(t.x < v.bounds.x0);
  assert.equal(s.world[t.floor - 10][t.x], B.TREE_STAR);
  assert.equal(s.christmasMobs.filter((m) => m.villageSanta).length, 1);
  assert.ok(Object.keys(s.parcels).length >= 3);
  for (const key in s.parcels) {
    assert.ok(W.unpack(s.parcels[key]));
    const x = +key.split(',')[0];
    assert.ok(x > v.fields[0].x + v.fields[0].width);
  }
  const [x, y] = Object.keys(s.parcels)[0].split(',').map(Number);
  assert.equal(W.collect(s, x, y, true), true);
  await G.saveSystem.saveWorld(s);
  const t2 = await G.saveSystem.loadWorld('snow');
  assert.equal(t2.world[y][x], B.AIR);
  assert.equal(t2.christmasMobs.length, 1);
});
test('winter boundary, celebration timing, holiday numbers and configured items', () => {
  const { G, s, W, V, I } = setup(),
    F = G.shows;
  assert.ok(W.isWinter(new Date(2028, 1, 29)));
  assert.equal(W.isWinter(new Date(2028, 2, 1)), false);
  assert.equal(F.shapes.length, 24);
  assert.equal(F.shapes[17], 'Коллаборация');
  assert.equal(Object.keys(F.holidays).length, 16);
  const d = new Date(2026, 11, 31);
  assert.equal(F.holiday(d).number, 2027);
  s.humans.push({ x: 170, y: 610, hp: 5, w: 12, h: 24 });
  F.update(s, 0.1, d);
  assert.equal(F.frame(s).shots.length, 0);
  s.cycleTime = 160;
  F.update(s, 0.01, d);
  assert.equal(F.frame(s).shots.length, 7);
  F.update(s, 0.01, d);
  assert.equal(F.frame(s).shots.length, 7);
  const id = 'show:3:1024:31:0';
  assert.equal(W.unpack(W.wrap(V.createItemStack(id, 4))).id, id);
  assert.equal(F.parse(id).name, 'Круг');
  assert.equal(F.parse('show:99:2:0:1'), null);
  assert.equal(G.items.getItemDefinition(I.SNOWBALL).stackLimit, G.constants.STACK_LIMIT);
});
test('a winter village in an ordinary snow biome has a five-tile gap, no tree in a warm village', () => {
  const { G, s, W } = setup();
  const village = { type: 'winter_village', bounds: { x0: 90, x1: 110 } };
  const warm = { type: 'plains_village', bounds: { x0: 190, x1: 210 } };
  s.humanSettlements.villages = [village, warm];
  W.trees(s);
  W.trees(s);
  assert.equal(village.newYearTree.x, 80);
  assert.equal(warm.newYearTree, undefined);
  assert.equal(s.christmasMobs.length, 1);
  for (let i = 0; i < 300; i++) {
    G.christmas.updateMobs(s, 0.04);
    W.update(s, 0.04);
  }
  assert.ok(Math.abs(s.christmasMobs[0].x - 80 * 16) <= 81);
});
test('snowballs hit once, fire guards take double damage and festive worlds stay peaceful', () => {
  for (const [group, damage, mode] of [
    ['zombies', 0.5, 'normal'],
    ['fireGuards', 1, 'normal'],
    ['zombies', 0, 'christmas'],
  ]) {
    const { G, s, I, V } = setup();
    s.worldMeta.worldType = mode;
    s[group] = [{ x: 190, y: 600, w: 12, h: 24, hp: 3 }];
    s.player.hotbar[0] = V.createItemStack(I.SNOWBALL, 5);
    click(G, s, 15, 38);
    for (let i = 0; i < 15; i++) G.shows.update(s, 0.02);
    assert.equal(s[group][0].hp, 3 - damage);
    assert.equal(s.player.hotbar[0].count, 4);
  }
});
test('baking ingredients have distinct recipes, winter knowledge and sound assets exist', () => {
  const { G, I, V } = setup();
  assert.equal(G.craftingRecipes.findMatchingRecipe([V.createItemStack(I.WHEAT)]).result.id, I.WHEAT_SEEDS);
  assert.equal(
    G.craftingRecipes.findMatchingRecipe([V.createItemStack(I.WHEAT), V.createItemStack(I.WHEAT)]).result.id,
    I.FLOUR,
  );
  assert.equal(G.furnaceSystem.getSmeltRecipes().find(([id]) => id === I.DOUGH_MAN)[1].id, I.GINGER);
  for (const q of [
    'Как сделать бумагу?',
    'Как отправить подарок другу?',
    'Какой сегодня праздник?',
    'Как создать снеговика?',
    'Где найти Дедушку Мороза?',
  ])
    assert.notEqual(G.gameAssistant.answerQuestion(q), G.gameAssistant.FALLBACK_TEXT);
  assert.equal(fs.readdirSync('assets/audio/winter').filter((x) => x.endsWith('.mp3')).length, 12);
});

test('crafted and decorative heads share one stack, including old worlds and parcels', async () => {
  const { G, s, B, V, W } = setup();
  const recipe = G.craftingRecipes.RECIPES.find(r => r.name === 'Голова снеговика');
  assert.equal(recipe.result.id, B.SNOWMAN_HEAD);
  const oldGift = 'parcel:[158,1,null,0,false]';
  const code = G.winterUi.encode(oldGift, 'a'.repeat(32));
  assert.equal(W.unpack(G.winterUi.decode(code).id).id, B.SNOWMAN_HEAD);
  s.world[38][12] = 158;
  s.world[39][12] = B.SNOWMAN_BODY;
  s.player.hotbar[0] = { id: 158, count: 2 };
  s.player.hotbar[1] = { id: oldGift, count: 1 };
  await G.saveSystem.saveWorld(s);
  const loaded = await G.saveSystem.loadWorld('snow');
  assert.equal(loaded.world[38][12], B.SNOWMAN_HEAD);
  assert.equal(W.unpack(loaded.player.hotbar[1].id).id, B.SNOWMAN_HEAD);
  V.addItem(loaded, B.SNOWMAN_HEAD, 1);
  assert.equal(loaded.player.hotbar[0].count, 3);
  assert.equal(loaded.christmasMobs.length, 0);
});

test('Santa gifts and player-wrapped presents have distinct names', () => {
  const { G, B, W } = setup();
  const label = id => G.items.getItemDefinition(id).label;
  assert.equal(label(B.GIFT), 'Подарок Деда Мороза');
  assert.equal(label(W.wrap({ id: B.SNOW, count: 1 })), 'Подарок в обёртке');
});

test('each village tree offers distinct modest rewards, including gold boxes', () => {
  const { G, s, W, I } = setup();
  let gold = 0;
  for (let seed = 0; seed < 40; seed++) {
    s.parcels = {};
    const village = { type: 'winter_village', bounds: { x0: 90, x1: 110 } };
    G.random.withSeed('gifts-' + seed, () => W.trees(s, [village]));
    const rewards = Object.values(s.parcels).map(W.unpack);
    assert.ok(rewards.length >= 3 && rewards.length <= 6);
    assert.equal(new Set(rewards.map(r => r.id)).size, rewards.length);
    assert.ok(rewards.every(r => r.id !== I.SMALL_DIAMOND));
    gold += rewards.filter(r => r.color === 2).length;
  }
  assert.ok(gold > 0);
});
