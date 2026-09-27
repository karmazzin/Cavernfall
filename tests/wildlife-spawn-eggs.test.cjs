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
function fixture(G) {
  const s = G.state.createGameState({id:'farm-test'});
  for(let x=0;x<G.constants.WORLD_W;x++) { s.surfaceAt[x]=50; s.world[50][x]=G.blocks.BLOCK.GRASS; }
  s.player.x=20*G.constants.TILE; s.player.y=48*G.constants.TILE;
  return s;
}
function select(G,s,id,count=4) { s.player.hotbar[0]=G.inventory.createItemStack(id,count); s.player.selectedSlot=0; }
const types=[['TIGER','tiger'],['WOLF','wolf'],['FOX','fox'],['SWAMP_SPIRIT','spirit'],['FIREFLY','firefly']];
test('all five wildlife eggs appear in creative egg inventory with distinct colors and labels',()=>{
 const G=loadGame();const entries=G.creativeInventory.getSpawnEggCreativeEntries();
 for(const [name] of types){const id=G.items.ITEM['SPAWN_EGG_'+name];assert.ok(id);assert.equal(entries.filter(e=>e.id===id).length,1);const def=G.items.getItemDefinition(id);assert.equal(def.kind,'spawn_egg');assert.ok(def.label.includes('Яйцо'));assert.equal(def.spawnEggColors.length,2);}
});
test('real egg actions create all five wild mobs with room for their bodies and consume one egg',()=>{
 const G=loadGame(),T=G.constants.TILE;
 for(const [name,kind] of types){const s=fixture(G);s.wildlife=[];select(G,s,G.items.ITEM['SPAWN_EGG_'+name],2);assert.equal(G.spawnEggSystem.tryUseSelectedSpawnEgg(s,20,49),true);assert.equal(s.wildlife.length,1);const e=s.wildlife[0];assert.equal(e.kind,kind);assert.equal(e.tamed,false);assert.equal(e.layer,1);assert.ok(e.y+e.h<=50*T);assert.equal(s.player.hotbar[0].count,1);}
});
test('wildlife eggs respect dimension and selected layer, creative count and blocked placement',()=>{
 const G=loadGame(),B=G.blocks.BLOCK;
 for(const [name,kind] of types){const s=fixture(G);s.activeDimension='fire';s.worldMeta.mode='creative';s.wildlife=[];s.blockLayers['20,50']=2;s.blockLayers['21,50']=2;select(G,s,G.items.ITEM['SPAWN_EGG_'+name],2);G.spawnEggSystem.tryUseSelectedSpawnEgg(s,20,49,2);assert.equal(s.wildlife.length,1);assert.equal(s.wildlife[0].kind,kind);assert.equal(s.wildlife[0].layer,2);assert.equal(s.player.hotbar[0].count,2);assert.equal(s.activeDimension,'fire');
 const blocked=fixture(G);blocked.wildlife=[];for(let y=40;y<=49;y++)for(let x=20;x<23;x++)blocked.world[y][x]=B.STONE;select(G,blocked,G.items.ITEM['SPAWN_EGG_'+name],2);assert.equal(G.spawnEggSystem.tryUseSelectedSpawnEgg(blocked,20,49),true);assert.equal(blocked.wildlife.length,0);assert.equal(blocked.player.hotbar[0].count,2);}
});
