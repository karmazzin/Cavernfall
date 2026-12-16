const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const context = vm.createContext({ navigator: {}, window: {}, document: { getElementById: () => null }, console });
for (const [, file] of fs.readFileSync('index.html', 'utf8').matchAll(/src="\.\/(src\/[^" ]+\.js)"/g)) {
  vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: file });
  if (file === 'src/app/menuUi.js') break;
}
const G = context.window.MC2D;
const peaceful = () => G.state.createGameState({ mode: 'peaceful' });

test('peaceful damage, regeneration, hunger, food and breath', () => {
  const s = peaceful();
  const p = s.player;
  p.satiety = 0;
  assert.equal(G.combat.applyPlayerDamage(s, 8, { ignoreArmor: true }), 4);
  G.survival.updateSatiety(s, {}, 2.9);
  assert.equal(p.health, 6);
  G.survival.updateSatiety(s, {}, 0.1);
  assert.equal(p.health, 7);
  assert.equal(p.satiety, 100);
  p.hotbar[0] = G.inventory.createItemStack(G.items.ITEM.BERRY_PIE, 2);
  assert.ok(G.inventory.eatFood(s));
  assert.equal(p.health, 10);
  assert.equal(G.inventory.eatFood(s), false);
  assert.equal(p.hotbar[0].count, 1);
  p.underwater = true;
  G.survival.updateBreath(s, G.constants.BREATH_TOTAL);
  assert.equal(p.breath, G.constants.BREATH_TOTAL / 2);
  s.worldMeta.mode = 'survival';
  assert.equal(G.combat.applyPlayerDamage(s, 2, { ignoreArmor: true }), 2);
  G.survival.updateBreath(s, 1);
  assert.equal(p.breath, G.constants.BREATH_TOTAL / 2 - 1);
});

test('changing mode and entering a dimension removes only enemies, including other layers', () => {
  const s = peaceful();
  s.zombies.push({ layer: 3 });
  s.dimensions = { water: { zombies: [{ pirate: true }] } };
  s.animals.push({ layer: 2 });
  G.state.enforcePeacefulMode(s);
  assert.equal(s.zombies.length + s.dimensions.water.zombies.length, 0);
  assert.equal(s.animals.length, 1);
  const fire = G.state.captureDimensionState(s);
  fire.fireGuards = [{}];
  fire.spiders = [{}];
  fire.fireKing = { hp: 65, x: 360, y: 320, w: 48, h: 64, vy: 0, summonStage: 0, phase: 'slam', phaseTimer: 0 };
  G.state.applyDimensionState(s, fire);
  s.activeDimension = 'fire';
  s.player.x = s.player.y = 320;
  G.fireKingEntity.updateFireKing(s, 0.01);
  assert.equal(s.fireKing.awakened, true);
  assert.equal(s.player.health, 7);
  assert.equal(s.fireGuards.length + s.spiders.length, 0);
});

test('hostile eggs are blocked without consumption', () => {
  const s = peaceful();
  for (const kind of ['ZOMBIE', 'PIRATE_ZOMBIE', 'ASH_GUARDIAN', 'SPIDER', 'FIRE_GUARD']) {
    const id = G.items.ITEM['SPAWN_EGG_' + kind];
    s.player.hotbar[0] = G.inventory.createItemStack(id, 1);
    assert.equal(G.spawnEggSystem.canSummon(s, id, 10, 10, 1), false);
    assert.ok(G.spawnEggSystem.tryUseSelectedSpawnEgg(s, 10, 10));
    assert.equal(s.player.hotbar[0].count, 1);
    assert.match(s.ui.noticeText, /мирном/);
  }
});

test('pause picker fits small screens and respects horror world restrictions', () => {
  const s = peaceful();
  s.pause.showModePicker = true;
  for (const height of [320, 400, 800]) {
    const { buttons } = G.pauseRenderer.getPauseLayout({ width: 800, height }, s);
    assert.ok(buttons.some(b => b.id === 'mode_peaceful'));
    buttons.forEach((b, i) => assert.ok(b.h > 0 && b.y + b.h < (buttons[i + 1]?.y ?? height)));
  }
  s.worldMeta.worldType = 'horror';
  const layout = G.pauseRenderer.getPauseLayout({ width: 800, height: 600 }, s);
  assert.ok(!layout.buttons.some(b => b.id === 'mode_peaceful'));
});

test('world creation menu and HUD reflect peaceful mode', () => {
  const root = { classList: { toggle() {} }, addEventListener() {} };
  context.matchMedia = () => ({ matches: false });
  G.graphics = { apply() {}, enabled: false };
  const menu = G.menuUi.createMenuUi(root, {});
  const s = peaceful();
  menu.render({ screen: 'new-world', newWorld: s.worldMeta });
  assert.match(root.innerHTML, /is-active" data-menu-mode="peaceful">Мирный/);
  const labels = [];
  const ctx = new Proxy({
    fillText: text => labels.push(text),
    measureText: text => ({ width: text.length * 7 }),
  }, { get: (target, key) => target[key] ?? (() => {}) });
  const draw = () => G.uiRenderer.drawUI(ctx, { width: 1200, height: 800 }, s, { phase: 'day' });
  draw();
  assert.ok(labels.some(label => label.startsWith('Жизни')));
  assert.ok(!labels.some(label => label.startsWith('Сытость')));
  s.worldMeta.mode = 'survival';
  draw();
  assert.ok(labels.some(label => label.startsWith('Сытость')));
});
