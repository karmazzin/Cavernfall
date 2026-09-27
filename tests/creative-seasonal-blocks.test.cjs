const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function loadGame() {
  const context = vm.createContext({ window: {}, document: { getElementById: () => null }, console });
  for (const [, file] of fs.readFileSync('index.html', 'utf8').matchAll(/src="\.\/(src\/[^" ]+\.js)"/g)) {
    if (file === 'src/main.js') break;
    vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: file });
  }
  return context.window.MC2D;
}

test('shared creative catalogue excludes seasonal discoveries while keeping ordinary materials', () => {
  const G = loadGame(), B = G.blocks.BLOCK;
  const ids = new Set(G.creativeInventory.getCreativeEntries().map(entry => entry.id));
  for (const name of ['GIFT', 'FESTIVE_LEAF', 'TREE_STAR', 'SNOWMAN_BODY', 'SNOWMAN_HEAD', 'ICE', 'HAY_BALE',
    'CARVING_BENCH', 'CARVED_PUMPKIN', 'JACK_O_LANTERN']) {
    assert.equal(ids.has(B[name]), false, `${name} must be discovered in play, not taken from the catalogue`);
    assert.ok(G.items.getItemDefinition(B[name]), `${name} remains a valid saved item`);
    assert.ok(G.items.isPlaceableItem(B[name]), `${name} can still be placed after obtaining it`);
  }
  for (const name of ['SNOW', 'SPRUCE_WOOD', 'SPRUCE_LEAF', 'PUMPKIN', 'PLANK', 'STONE'])
    assert.equal(ids.has(B[name]), true, `${name} remains an ordinary creative material`);
  assert.ok(ids.has(G.items.ITEM.IRON_PICKAXE));
});

test('holiday structures still contain their discoveries after creative catalogue filtering', () => {
  const G = loadGame(), B = G.blocks.BLOCK;
  for (const [worldType, blocks] of [['christmas', [B.GIFT, B.FESTIVE_LEAF, B.SNOWMAN_HEAD]],
    ['horror', [B.CARVING_BENCH, B.JACK_O_LANTERN]]]) {
    const state = G.state.createGameState({ worldType, seed: 'seasonal-catalogue' });
    G.random.withSeed('seasonal-catalogue', () => G.generation.generateWorld(state));
    const generated = new Set(state.world.flat());
    for (const id of blocks) assert.ok(generated.has(id), `${worldType}: seasonal structure block ${id}`);
  }
});
