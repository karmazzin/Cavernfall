const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function fixture() {
  const classes = new Set(['is-hidden']);
  const tooltip = { style: {}, classList: {
    add: name => classes.add(name), remove: name => classes.delete(name), contains: name => classes.has(name),
  }};
  const gradient = () => ({ addColorStop() {} });
  const ctx = new Proxy({
    measureText: text => ({ width: String(text).length * 7 }),
    createLinearGradient: gradient, createRadialGradient: gradient,
  }, { get: (obj, key) => obj[key] ?? (() => {}) });
  const canvas = { width: 1024, height: 640, getContext: () => ctx, getBoundingClientRect: () => ({ left: 0, top: 0 }) };
  const document = { createElement: () => ({ ...canvas }), getElementById: id => id === 'itemTooltip' ? tooltip : null };
  let now = 3600000;
  const env = vm.createContext({ window: { innerWidth: 1024, innerHeight: 640 }, document, console, performance: { now: () => now } });
  for (const [, file] of fs.readFileSync('index.html', 'utf8').matchAll(/src="\.\/(src\/[^" ]+\.js)"/g)) {
    if (file === 'src/app/menuUi.js') break;
    vm.runInContext(fs.readFileSync(file, 'utf8'), env, { filename: file });
  }
  const game = env.window.MC2D;
  const state = game.state.createGameState();
  return { game, state, canvas, ctx, classes, nextFrame() { now += 1000 / 60; }, time: () => now / 1000 };
}

test('snow keeps falling smoothly as intensity rises and falls after an hour of play', () => {
  const { game, state, canvas, ctx, nextFrame, time } = fixture();
  const camera = { x: 0, y: 0 };
  const positions = [];
  ctx.fillRect = (x, y) => positions.push(y);
  let previous;
  Object.assign(state.weather, { type: 'snow', intensity: .3 });
  game.precipitation.draw(ctx, canvas, state, camera, state.weather, time(), false);
  nextFrame();
  for (const intensity of [0.3, 0.3075, 0.3]) {
    Object.assign(state.weather, { type: 'snow', intensity });
    positions.length = 0;
    game.precipitation.draw(ctx, canvas, state, camera, state.weather, time(), false);
    const y = positions[0];
    assert.ok(Number.isFinite(y));
    if (previous !== undefined) assert.ok(y >= previous && y - previous <= 3);
    previous = y;
    nextFrame();
  }
});

test('rain is scattered, follows its streaks and respects roofs, water and caves', () => {
  const { game, state, canvas, ctx } = fixture();
  const camera = { x: 0, y: 0 };
  const B = game.blocks.BLOCK;
  const tile = game.constants.TILE * game.constants.VIEW_ZOOM;
  state.world[10].fill(B.PLANK);
  state.world[10].fill(B.WATER, 20, 40);
  const drops = [], clips = [];
  let rings = 0, sprays = 0, from;
  ctx.rect = (...args) => clips.push(args);
  ctx.moveTo = (x, y) => { from = [x, y]; };
  ctx.lineTo = (x, y) => drops.push([x, y, x - from[0], y - from[1]]);
  ctx.ellipse = () => rings++;
  ctx.fillRect = () => sprays++;
  const weather = { type: 'rain', intensity: 1 };
  const draw = (t, cave = false) => game.precipitation.draw(ctx, canvas, state, camera, weather, t, cave);
  draw(0);
  draw(1 / 60);
  assert.ok(drops.length > 200);
  assert.ok(drops.every(([, y, dx, dy]) => y < 10 * tile && dx > 0 && dy > 0));
  assert.ok(new Set(drops.map(([, y]) => Math.floor(y))).size > 100);
  assert.ok(new Set(drops.map(([, , , dy]) => Math.round(dy))).size > 6);
  assert.ok(clips.every(rect => rect[3] === 10 * tile));
  for (let i = 2; i < 30; i++) draw(i / 60);
  assert.ok(rings > 0 && sprays > 0);
  state.world[6][0] = B.STONE;
  clips.length = 0;
  draw(.5);
  assert.equal(clips[0][3], 6 * tile);
  state.world[6][0] = state.world[10][0] = B.AIR;
  state.surfaceAt[0] = 10;
  clips.length = 0;
  draw(.55);
  assert.equal(clips[0][3], 18 * tile);
  drops.length = 0;
  draw(.6, true);
  assert.equal(drops.length, 0);
});

test('closing inventory hides the hovered item without moving the pointer', () => {
  const { game, state, canvas, ctx, classes } = fixture();
  game.crafting.openCrafting(state);
  state.player.inventory[0] = game.inventory.createItemStack(game.blocks.BLOCK.LADDER, 2);
  const slot = game.crafting.getCraftingLayout(canvas, state).inventory[0];
  const input = { mouse: { x: slot.x + 4, y: slot.y + 4 } };
  const draw = () => game.craftingRenderer.drawCraftingOverlay(ctx, canvas, state, input);
  draw();
  assert.equal(classes.has('is-hidden'), false);
  game.crafting.closeCrafting(state);
  draw();
  assert.equal(classes.has('is-hidden'), true);
});

test('ash is visible between the basalt ceiling and floor, and reduced particles lower density', () => {
  const { game, state, canvas, ctx } = fixture();
  const tile = game.constants.TILE * game.constants.VIEW_ZOOM;
  const B = game.blocks.BLOCK;
  state.activeDimension = 'fire';
  state.world[0].fill(B.BASALT);
  state.world[1].fill(B.BASALT);
  state.world[20].fill(B.BASALT);
  const clips = [];
  let flakes = 0;
  ctx.rect = (...rect) => clips.push(rect);
  ctx.fillRect = (x, y, width) => { if (width < 10) flakes++; };
  const weather = { type: 'ashfall', intensity: 1 };
  const draw = t => game.precipitation.draw(ctx, canvas, state, { x: 0, y: 0 }, weather, t, true);
  draw(0);
  draw(.03);
  assert.ok(clips.length && clips.every(([, y, , h]) => y === 2 * tile && y + h === 20 * tile));
  const normal = flakes;
  game.winterUi = { settings: { low: true } };
  flakes = 0;
  draw(.06);
  assert.ok(flakes > 0 && flakes < normal * .6);
});
