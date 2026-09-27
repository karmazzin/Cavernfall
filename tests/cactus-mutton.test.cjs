const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
function loadGame(dom = null) {
  const storage = new Map();
  const context = vm.createContext({ window: dom?.window || {}, document: dom?.document || { getElementById: () => null }, console,
    localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k,v) => storage.set(k,v), removeItem: k => storage.delete(k) } });
  for (const [, file] of fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/src="\.\/(src\/[^" ]+\.js)"/g)) {
    if (file === 'src/app/menuUi.js') break;
    vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
  }
  return context.window.MC2D;
}

const input = { keys: new Set() };
function contact(G, mode, layer = 1, side = 'right') {
  const s = G.state.createGameState({ mode });
  const T = G.constants.TILE;
  Object.assign(s.player, { x: 20*T, y: 20*T, health: 10, vy: 0, respawnInvuln: 0 });
  const p = s.player;
  let x=20, y=20;
  if(side==='right') { x=22; p.x=x*T-p.w-0.01; }
  if(side==='left') { x=19; p.x=(x+1)*T+0.01; }
  if(side==='top') { y=19; p.y=(y+1)*T+0.01; }
  if(side==='bottom') { y=23; p.y=y*T-p.h-0.01; }
  G.world.setBlock(s,x,y,G.blocks.BLOCK.CACTUS,layer);
  return s;
}
for(const mode of ['survival','hardcore','infinite_inventory']) for(const side of ['left','right','top','bottom'])
test(`foreground cactus hurts on ${side} in ${mode}`,()=>{
  const G=loadGame(),s=contact(G,mode,1,side);
  G.playerEntity.updatePlayer(s,input,0); assert.equal(s.player.health,9);
  G.playerEntity.updatePlayer(s,input,0); assert.equal(s.player.health,9,'contact has cooldown');
});
for(const mode of ['creative','spectator','hardcore_spectator'])
test(`cactus does not hurt in ${mode}`,()=>{
  const G=loadGame(),s=contact(G,mode); G.playerEntity.updatePlayer(s,input,0); assert.equal(s.player.health,10);
});
for(const layer of [2,3]) test(`background cactus on layer ${layer} is harmless`,()=>{
  const G=loadGame(),s=contact(G,'survival',layer); G.playerEntity.updatePlayer(s,input,0); assert.equal(s.player.health,10);
});
test('cactus contact repeats after a second and ignores distant blocks',()=>{
  const G=loadGame(),s=contact(G,'survival',1,'bottom');
  G.playerEntity.updatePlayer(s,input,0); assert.equal(s.player.health,9);
  G.playerEntity.updatePlayer(s,input,1); assert.equal(s.player.health,8);
  s.player.x=30*G.constants.TILE;
  G.playerEntity.updatePlayer(s,input,1); assert.equal(s.player.health,8);
});
test('generated desert cacti all use the second layer',()=>{
  const G=loadGame(),s=G.state.createGameState({worldType:'single_biome',singleBiome:'desert'});
  G.random.withSeed('cactus-layers',()=>G.generation.generateWorld(s));
  let count=0;
  s.world.forEach((row,y)=>row.forEach((id,x)=>{if(id===G.blocks.BLOCK.CACTUS){count++;assert.equal(G.layers.at(s,x,y),2);}}));
  assert.ok(count>0);
});
test('furnace cooks mutton, consumes fuel and food restores double raw satiety',()=>{
  const G=loadGame(),s=G.state.createGameState({mode:'survival'}),I=G.items.ITEM;
  assert.ok(I.COOKED_MUTTON);
  G.world.setBlock(s,20,20,G.blocks.BLOCK.FURNACE);
  const f=G.furnaceSystem.ensureFurnaceAt(s,20,20);
  Object.assign(f.input,G.inventory.createItemStack(I.RAW_MUTTON,2));
  Object.assign(f.fuel,G.inventory.createItemStack(I.COAL,1));
  for(let n=0;n<60;n++) G.furnaceSystem.updateFurnaces(s,0.1);
  assert.equal(f.output.id,I.COOKED_MUTTON);assert.equal(f.output.count,1);assert.equal(f.input.count,1);assert.equal(f.fuel.count,0);
  s.player.hotbar[0]=G.inventory.cloneSlot(f.output);s.player.selectedSlot=0;s.player.satiety=10;
  assert.equal(G.inventory.eatFood(s),true);
  assert.equal(s.player.satiety,10+2*G.items.getFoodRestore(I.RAW_MUTTON));
});
