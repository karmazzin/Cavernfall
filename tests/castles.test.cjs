const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
function game(){
 const storage=new Map();
 const c=vm.createContext({window:{},document:{getElementById:()=>null},console,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}});
 for(const [,file]of fs.readFileSync('index.html','utf8').matchAll(/src="\.\/(src\/[^" ]+\.js)"/g)){
  if(file==='src/app/menuUi.js')break;vm.runInContext(fs.readFileSync(file,'utf8'),c,{filename:file});
 }
 return {G:c.window.MC2D,storage};
}

for (const kind of ['fire', 'air', 'underground', 'water']) test(kind + ' palace in survival', () => {
  const {G} = game();
  const {TILE} = G.constants;
  const B = G.blocks.BLOCK;
  const meta = {mode: 'survival', id: kind, worldType: 'normal', landscape3d: true};
  const s = G.state.createGameState(meta);
  const generate = G.generation['generate' + kind[0].toUpperCase() + kind.slice(1) + 'DimensionBundle'];
  s.dimensions[kind] = generate(meta, 'castle');
  assert.ok(G.state.switchDimension(s, kind));
  const m = s[kind + 'WorldMeta'], c = m.castle, p = s.player;
  if (kind === 'air') G.inventory.addToInventory(s, G.items.ITEM.STEAM_AMULET, 1);
  if (kind === 'water') m.domeReleased = true;
  const input = {keys: new Set(), mouse: {}};
  function move(key, reached) {
    input.keys = new Set([key]);
    for (let i = 0; i < 800 && !reached(); i++) {
      G.layers.withLayer(s, 1, () => {
        G.playerEntity.updatePlayer(s, input, 1/60);
        G.survival.updateBreath(s, 1/60);
      });
    }
    assert.ok(reached(), key + ' blocked at ' + [p.x/TILE - c.centerX, p.y/TILE]);
    assert.ok(p.health > 0 && !p.creativeFlight);
  }
  for (let x = c.x0 - 6; x <= c.x1 + 6; x++) {
    assert.ok(G.world.blockSolid(G.world.getBlock(s, x, c.floorY, 1)));
    for (let h = 1; h <= 3; h++) {
      assert.ok(!G.world.blockSolid(G.world.getBlock(s, x, c.floorY-h, 1)), [x, h].join(','));
    }
  }
  p.x = (c.x0 - 6) * TILE + 2;
  p.y = c.floorY * TILE - p.h - 0.01;
  move('KeyD', () => p.x >= c.throneX * TILE);
  if (kind === 'air') {
    G.windfolkEntity.updateWindfolk(s, 1/60);
    assert.ok(m.questGiven);
  }
  if (kind === 'water') {
    G.waterfolkEntity.updateWaterfolk(s, 1/60);
    assert.ok(m.questGiven);
  }
  if (kind === 'underground') {
    G.undergroundQuestSystem.updateUndergroundQuest(s, 1/60);
    assert.ok(m.saplingGiven);
  }
  move('KeyD', () => p.x >= (c.x1 + 5) * TILE);
  move('KeyA', () => p.x <= (c.x0 - 5) * TILE);
  for (const side of [-1, 1]) {
    const shaft = side < 0 ? c.x0 + 3 : c.x1 - 3;
    p.x = shaft * TILE + 2;
    p.y = c.floorY * TILE - p.h - 0.01;
    p.vx = p.vy = 0;
    const level = kind === 'air' ? 6 : 7;
    move('KeyW', () => p.y + p.h <= (c.floorY - level) * TILE);
    const chestX = shaft + side * 2;
    assert.ok(G.chestSystem.getChestAt(s, chestX, c.floorY - level - 1)?.slots[0].count);
    if (kind === 'fire') move('KeyW', () => p.y + p.h <= (c.floorY - 14) * TILE);
  }
  if (kind === 'air') {
    assert.equal(G.world.getBlock(s, c.throneX+6, c.throneY), B.AIR);
    assert.equal(G.world.getBlock(s, c.throneX+6, c.throneY+1), B.CLOUD);
    p.x = c.throneX * TILE;
    p.y = c.floorY * TILE - p.h;
    m.invisibilityArmorCalled = true;
    G.layers.withLayer(s, 1, () => G.windfolkEntity.updateWindfolk(s, 1/60));
    assert.equal(G.world.getBlock(s, c.throneX+6, c.throneY), B.AIR_HOME_PORTAL);
  }
  if (kind === 'fire') {
    const king = s.fireKing;
    assert.equal(king.y + king.h, c.floorY * TILE);
    p.x = king.x + 8;
    p.y = c.floorY * TILE - p.h;
    king.attackCd = 2;
    const before = p.health;
    for (let i = 0; i < 15; i++) G.layers.withLayer(s, 1, () => G.fireKingEntity.updateFireKing(s, 1/60));
    assert.equal(before - p.health, 4);
    assert.ok(G.saveSystem.saveWorld(s));
    const loaded = G.saveSystem.loadWorld(kind);
    for (const state of [s, loaded]) {
      assert.equal(state.activeDimension, 'fire');
      for (let x = 0; x < G.constants.WORLD_W; x += 17) {
        for (let y = state.surfaceAt[x]; y < 50; y++) {
          assert.ok([B.BASALT, B.RED_EARTH, B.BLACKSTONE].includes(G.backgroundRenderer.materialAt(state.backdrop, x, y)));
        }
      }
    }
  }
});
