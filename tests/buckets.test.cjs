const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm');
function setup() {
  const storage = new Map();
  const localStorage = { getItem: k => storage.get(k) || null, setItem: (k,v) => storage.set(k,v), removeItem: k => storage.delete(k) };
  const c = vm.createContext({ window: {}, localStorage, document: { getElementById: () => null }, console });
  for (const [, f] of fs.readFileSync('index.html', 'utf8').matchAll(/src="\.\/(src\/[^" ]+\.js)"/g)) {
    if (f === 'src/app/menuUi.js') break;
    vm.runInContext(fs.readFileSync(f, 'utf8'), c, { filename: f });
  }
  const G = c.window.MC2D, s = G.state.createGameState();
  Object.assign(s.player, { x: 128, y: 144, selectedSlot: 0 });
  s.player.hotbar[0] = { id: 'bucket', count: 1, durability: null };
  return { G, s, B: G.blocks.BLOCK };
}
function click(G, s, x = 10, y = 10, keys = []) {
  const input = { keys: new Set(keys), mouse: { x: (x * 16 + 8) * G.constants.VIEW_ZOOM,
    y: (y * 16 + 8) * G.constants.VIEW_ZOOM, button: 0, down: true, justPressed: true } };
  G.interaction.handleMouse(s, input, { x: 0, y: 0 }, .01);
  return input;
}
test('three iron ingots in a V craft one bucket and consume exactly three ingots', () => {
  const { G, s } = setup();
  G.crafting.openCrafting(s);
  for (const i of [0, 2, 4]) s.crafting.grid[i] = G.inventory.createItemStack('iron_ingot', 2);
  G.crafting.updateCraftingResult(s);
  assert.equal(s.crafting.result?.result.id, 'bucket');
  const canvas = { width: 1280, height: 800 }, rect = G.crafting.getCraftingLayout(canvas, s).result;
  G.crafting.handleCraftingPointer(s, { mouse: { x: rect.x + 2, y: rect.y + 2, button: 0, justPressed: true } }, canvas);
  assert.equal(s.crafting.cursor.id, 'bucket');
  assert.equal(s.crafting.cursor.count, 1);
  for (const i of [0, 2, 4]) assert.equal(s.crafting.grid[i].count, 1);
  s.crafting.grid[4].count = 0;
  G.crafting.updateCraftingResult(s);
  assert.equal(s.crafting.result, null);
});
for (const liquid of ['WATER', 'LAVA']) {
  test(`survival bucket collects and places ${liquid} once per click`, () => {
    const { G, s, B } = setup();
    G.world.setBlock(s, 10, 10, B[liquid]);
    const input = click(G, s);
    assert.equal(G.world.getBlock(s, 10, 10), B.AIR);
    assert.equal(s.player.hotbar[0].id, B[liquid]);
    G.interaction.handleMouse(s, input, { x: 0, y: 0 }, .1);
    assert.equal(G.world.getBlock(s, 10, 10), B.AIR);
    click(G, s, 11, 10);
    assert.equal(G.world.getBlock(s, 11, 10), B[liquid]);
    assert.equal(s.player.hotbar[0].id, 'bucket');
    assert.equal(s.player.hotbar[0].count, 1);
  });
}
test('a stack fills one bucket into inventory; a full inventory never loses liquid or buckets', () => {
  for (const full of [false, true]) for (const count of [1, 2]) {
    const { G, s, B } = setup();
    if (full) for (const slot of [...s.player.hotbar, ...s.player.inventory]) Object.assign(slot, { id: B.STONE, count: 64 });
    Object.assign(s.player.hotbar[0], { id: 'bucket', count });
    G.world.setBlock(s, 10, 10, B.WATER);
    click(G, s);
    const blocked = full && count === 2;
    assert.equal(G.world.getBlock(s, 10, 10), blocked ? B.WATER : B.AIR);
    assert.equal(G.inventory.countItem(s, 'bucket'), blocked ? 2 : count - 1);
    assert.equal(G.inventory.countItem(s, B.WATER), blocked ? 0 : 1);
  }
});
test('bucket refuses occupied cells, other layers and out of reach without changing items', () => {
  for (const target of ['solid', 'liquid', 'layer', 'far', 'edge']) {
    const { G, s, B } = setup();
    s.player.hotbar[0].id = B.WATER;
    let x = 10, y = 10;
    if (target === 'solid') G.world.setBlock(s, x, y, B.STONE);
    if (target === 'liquid') G.world.setBlock(s, x, y, B.LAVA);
    if (target === 'layer') G.world.setBlock(s, x, y, B.WATER, 2);
    if (target === 'far') x = 30;
    if (target === 'edge') { x = -1; s.player.x = 0; }
    const before = G.world.getBlock(s, x, y);
    click(G, s, x, y);
    assert.equal(G.world.getBlock(s, x, y), before, target);
    assert.equal(s.player.hotbar[0].id, B.WATER, target);
  }
});
test('bucket collection respects selected layer and placement keeps it', () => {
  const { G, s, B } = setup();
  G.world.setBlock(s, 10, 10, B.WATER, 2);
  click(G, s);
  assert.equal(s.player.hotbar[0].id, 'bucket');
  click(G, s, 10, 10, ['ShiftLeft']);
  assert.equal(s.player.hotbar[0].id, B.WATER);
  click(G, s, 11, 10, ['ShiftLeft']);
  assert.equal(G.world.getBlock(s, 11, 10, 2), B.WATER);
});
test('creative water and lava entries are the only filled buckets', () => {
  const { G, B } = setup(), entries = G.creativeInventory.getCreativeEntries();
  for (const [id, label] of [[B.WATER, 'Ведро воды'], [B.LAVA, 'Ведро лавы'], ['bucket', 'Ведро']]) {
    const matches = entries.filter(e => e.id === id);
    assert.equal(matches.length, 1);
    assert.equal(matches[0].count, id === 'bucket' ? 16 : 1);
    assert.equal(G.items.getItemDefinition(id).label, label);
  }
  for (const id of ['water_bucket', 'lava_bucket', 'steam_water_bucket']) {
    assert.equal(G.items.getItemDefinition(id), null);
    assert.equal(entries.some(e => e.id === id), false);
  }
});
test('empty bucket cannot collect steam amulet water', () => {
  const { G, s, B } = setup();
  G.world.setBlock(s, 10, 10, B.STEAM_WATER);
  click(G, s);
  assert.equal(G.world.getBlock(s, 10, 10), B.STEAM_WATER);
  assert.equal(s.player.hotbar[0].id, 'bucket');
});
test('existing water and lava inventory stacks pour in survival and return empty buckets', () => {
  for (const liquid of ['WATER', 'LAVA']) {
    const { G, s, B } = setup();
    Object.assign(s.player.hotbar[0], { id: B[liquid], count: 3 });
    click(G, s);
    assert.equal(G.world.getBlock(s, 10, 10), B[liquid]);
    assert.equal(s.player.hotbar[0].count, 2);
    assert.equal(G.inventory.countItem(s, 'bucket'), 1);
  }
});
test('water and lava item icons share the empty bucket silhouette with colored contents', () => {
  const { G, B } = setup();
  function pixels(id) {
    const result = new Map();
    const ctx = { fillStyle: null, fillRect(x, y, w, h) {
      for (let xx = Math.ceil(x); xx < x + w; xx++) for (let yy = Math.ceil(y); yy < y + h; yy++) result.set(`${xx},${yy}`, this.fillStyle);
    } };
    G.itemRenderer.drawItem(ctx, id, 0, 0, 100);
    return result;
  }
  const empty = pixels('bucket');
  for (const [id, color] of [[B.WATER, '#398bea'], [B.LAVA, '#ff8b26']]) {
    const filled = pixels(id);
    assert.deepEqual([...filled.keys()], [...empty.keys()]);
    assert.equal(filled.get('50,35'), color);
    assert.equal(filled.get('50,60'), empty.get('50,60'));
    assert.equal(filled.has('0,0'), false);
  }
});

for (const [liquid, range, ticks] of [['WATER', 5, 1], ['LAVA', 3, 2]]) {
  test(`creative can pour ${liquid} repeatedly without empty buckets`, () => {
    const { G, s, B } = setup();
    s.worldMeta.mode = 'creative';
    s.player.hotbar[0].id = B[liquid];
    for (const x of [10, 11]) {
      click(G, s, x, 10);
      assert.equal(s.world[10][x], B[liquid]);
      assert.equal(s.player.hotbar[0].id, B[liquid]);
      assert.equal(G.inventory.countItem(s, 'bucket'), 0);
    }
  });

  test(`${liquid} spreads a limited distance, cannot be duplicated and dries`, () => {
    const { G, s, B } = setup();
    s.world[11].fill(B.STONE, 1, 25);
    s.player.hotbar[0].id = B[liquid];
    click(G, s);
    for (let i = 0; i < 15; i++) {
      G.fluids.updateFluids(s);
      const reach = Math.min(range, Math.floor(i / ticks) + 1);
      for (const sign of [-1, 1]) {
        assert.equal(s.world[10][10 + sign * reach], B[liquid]);
        assert.equal(s.world[10][10 + sign * (reach + 1)], B.AIR);
      }
    }
    click(G, s, 11, 10);
    assert.equal(s.player.hotbar[0].id, 'bucket');
    click(G, s);
    assert.equal(s.player.hotbar[0].id, B[liquid]);
    for (let i = 0; i < 15; i++) G.fluids.updateFluids(s);
    assert.equal(s.world[10].includes(B[liquid]), false);
    assert.equal(Object.keys(s.fluidFlows).length, 0);
  });
}

test('waterfall remains uncollectable after saving and dries below a dam', () => {
  const { G, s, B } = setup();
  Object.assign(s.worldMeta, { id: 'flow', worldType: 'flat' });
  G.state.ensureDimensions(s);
  G.world.setBlock(s, 10, 10, B.WATER);
  for (let i = 0; i < 7; i++) G.fluids.updateFluids(s);
  assert.equal(s.world[15][10], B.WATER);
  assert.equal(s.world[16][10], B.AIR);
  assert.ok(G.saveSystem.saveWorld(s));
  const loaded = G.saveSystem.loadWorld('flow');
  click(G, loaded, 10, 11);
  assert.equal(loaded.player.hotbar[0].id, 'bucket');
  G.world.setBlock(loaded, 10, 13, B.STONE);
  for (let i = 0; i < 10; i++) G.fluids.updateFluids(loaded);
  assert.equal(loaded.world[12][10], B.WATER);
  assert.equal(loaded.world[14][10], B.AIR);
});

test('a refilled gap between two sources gives no extra bucket', () => {
  const { G, s, B } = setup();
  s.world[11].fill(B.STONE, 8, 13);
  s.world[10][8] = s.world[10][12] = B.STONE;
  s.world[10].fill(B.WATER, 9, 12);
  s.player.hotbar[0].count = 4;
  for (const x of [10, 10, 9, 11]) {
    click(G, s, x, 10);
    G.fluids.updateFluids(s);
    if (x === 10) assert.equal(s.world[10][10], B.WATER);
  }
  for (let i = 0; i < 6; i++) G.fluids.updateFluids(s);
  assert.equal(G.inventory.countItem(s, B.WATER), 3);
  assert.equal(s.player.hotbar[0].count, 1);
  assert.equal(s.world[10].includes(B.WATER), false);
});

test('flows respect layers and turn to stone on contact with lava', () => {
  const { G, s, B } = setup();
  G.world.setBlock(s, 10, 10, B.WATER, 2);
  G.world.setBlock(s, 10, 12, B.LAVA, 1);
  const tick = () => G.layers.withLayer(s, 2, () => G.fluids.updateFluids(s));
  tick();
  tick();
  assert.equal(s.world[12][10], B.LAVA);
  assert.equal(G.world.getBlock(s, 10, 11, 2), B.WATER);
  G.world.setBlock(s, 11, 11, B.LAVA, 2);
  tick();
  assert.equal(s.world[11][10], B.STONE);
  assert.equal(s.world[11][11], B.STONE);
  assert.equal(s.fluidFlows['10,11'], undefined);
});

test('a disconnected waterfall cannot keep advancing while it dries', () => {
  const { G, s, B } = setup();
  G.world.setBlock(s, 10, 10, B.WATER);
  for (let i = 0; i < 4; i++) G.fluids.updateFluids(s);
  click(G, s);
  G.fluids.updateFluids(s);
  assert.equal(s.world[15][10], B.AIR);
});

for (const liquid of ['WATER', 'LAVA']) {
  for (const mode of ['survival', 'creative']) {
    test(`${mode}: pouring into ${liquid} flow creates an independent source`, () => {
      const { G, s, B } = setup();
      s.worldMeta.mode = mode;
      G.world.setBlock(s, 10, 10, B[liquid], 2);
      const tick = () => G.layers.withLayer(s, 2, () => G.fluids.updateFluids(s));
      tick();
      const slot = s.player.hotbar[0];
      slot.id = liquid === 'WATER' ? B.LAVA : B.WATER;
      click(G, s, 10, 11, ['ShiftLeft']);
      assert.ok(s.fluidFlows['10,11']);
      assert.equal(slot.id, liquid === 'WATER' ? B.LAVA : B.WATER);
      slot.id = B[liquid];
      click(G, s, 10, 11);
      assert.ok(s.fluidFlows['10,11']);
      assert.equal(slot.id, B[liquid]);
      click(G, s, 10, 11, ['ShiftLeft']);
      assert.equal(slot.id, mode === 'creative' ? B[liquid] : 'bucket');
      assert.equal(s.fluidFlows['10,11'], undefined);
      G.world.setBlock(s, 10, 10, B.AIR, 2);
      for (let i = 0; i < 12; i++) tick();
      assert.equal(G.world.getBlock(s, 10, 11, 2), B[liquid]);
      slot.id = 'bucket';
      click(G, s, 10, 11, ['ShiftLeft']);
      assert.equal(slot.id, B[liquid]);
      assert.equal(s.world[11][10], B.AIR);
    });
  }
}

test('assistant explains how to turn both flows into sources', () => {
  const { G } = setup();
  for (const q of ['Как вылить ведро в течение?', 'Как создать источник лавы?', 'Как создать источник воды?']) {
    assert.match(G.gameAssistant.answerQuestion(q), /ведро воды.*ведро лавы.*ЛКМ.*самостоятельным источником/);
  }
});
