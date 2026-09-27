const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
function setup() {
  const storage = new Map();
  const context = vm.createContext({window:{}, document:{getElementById:()=>null}, console,
    localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}});
  for (const [,file] of fs.readFileSync('index.html','utf8').matchAll(/src="\.\/(src\/[^" ]+\.js)"/g)) {
    if (file === 'src/app/menuUi.js') break;
    let source = fs.readFileSync(file,'utf8');
    if (file === 'src/config/constants.js') source = source.replace(/WORLD_W: \d+/, 'WORLD_W: 1680');
    vm.runInContext(source,context,{filename:file});
  }
  return {G:context.window.MC2D,storage};
}
function oldBundle(G) {
  const s=G.state.createGameState();
  s.world=s.world.map(row=>row.slice(0,840));
  for(const key of ['surfaceAt','biomeAt','climateAt']) s[key]=s[key].slice(0,840);
  s.world[10][839]=G.blocks.BLOCK.WOOD;
  s.blockLayers['839,10']=2;s.layersVersion=5;s.backdrop={columns:Array(840).fill([1]),regions:[]};
  delete s.wildlife;delete s.carvedPumpkins;
  return s;
}
test('legacy narrow active and alternate dimensions expand without changing old cells or layers',()=>{
  const {G,storage}=setup(),s=oldBundle(G);s.worldMeta.id='old';
  s.dimensions.water=G.state.captureDimensionState(oldBundle(G));
  const original=JSON.stringify(s.world);
  storage.set('cavernfall-world-old',JSON.stringify(s));
  const loaded=G.saveSystem.loadWorld('old');assert.ok(loaded);
  for(const bundle of [loaded,loaded.dimensions.water]) {
    assert.equal(bundle.world.every(row=>row.length===1680 && row.every(Number.isFinite)),true);
    assert.equal(JSON.stringify(bundle.world.map(row=>row.slice(0,840))),original);
    assert.equal(bundle.blockLayers['839,10'],2);
    for(const key of ['surfaceAt','biomeAt','climateAt']) assert.equal(bundle[key].length,1680);
    assert.equal(bundle.wildlife,null);assert.equal(Object.keys(bundle.carvedPumpkins).length,0);
  }
  assert.equal(loaded.backdrop.columns.length,1680);
  G.state.switchDimension(loaded,'water');assert.equal(loaded.backdrop.columns.length,1680);
});
test('wildlife and pumpkin designs roundtrip independently in both dimensions',()=>{
 const {G}=setup(),s=G.state.createGameState({id:'nature'}),other=G.state.createGameState();
 s.wildlife=[{kind:'wolf',tamed:true,tameThreshold:9,feeds:4,sitting:true,giftTimer:71}];s.carvedPumpkins={'10,20':'carved_pumpkin:123'};
 other.wildlife=[{kind:'firefly',x:80,y:40}];other.carvedPumpkins={'3,4':'carved_pumpkin:456'};
 s.dimensions.water=G.state.captureDimensionState(other);
 assert.equal(G.saveSystem.saveWorld(s),true);
 const loaded=G.saveSystem.loadWorld('nature');assert.ok(loaded);
 assert.equal(JSON.stringify(loaded.wildlife),JSON.stringify(s.wildlife));
 assert.equal(JSON.stringify(loaded.carvedPumpkins),JSON.stringify(s.carvedPumpkins));
 G.state.switchDimension(loaded,'water');
 assert.equal(JSON.stringify(loaded.wildlife),JSON.stringify(other.wildlife));
 assert.equal(JSON.stringify(loaded.carvedPumpkins),JSON.stringify(other.carvedPumpkins));
});
test('compressed old save with an active alternate dimension expands and remains stable after resaving',()=>{
 const {G,storage}=setup(),s=oldBundle(G);s.worldMeta.id='rle-old';s.activeDimension='water';
 s.dimensions.overworld=G.state.captureDimensionState(oldBundle(G));
 s.biomeAt.fill('water_caves');s.world[12][830]=G.blocks.BLOCK.STONE;
 // The normal codec also encodes deliberately narrow rows, like an old build.
 assert.equal(G.saveSystem.saveWorld(s),true);
 assert.match(storage.get('cavernfall-world-rle-old'),/gridRle/);
 const loaded=G.saveSystem.loadWorld('rle-old');assert.ok(loaded);
 assert.equal(loaded.activeDimension,'water');assert.equal(loaded.world[12][830],G.blocks.BLOCK.STONE);
 assert.equal(loaded.world[0].length,1680);assert.equal(loaded.dimensions.overworld.world[0].length,1680);
 assert.equal(G.saveSystem.saveWorld(loaded),true);
 const again=G.saveSystem.loadWorld('rle-old');
 assert.equal(JSON.stringify(again.world),JSON.stringify(loaded.world));
 G.state.switchDimension(again,'overworld');assert.equal(again.world[10][839],G.blocks.BLOCK.WOOD);
});
test('compact repeated records reload as independent mutable slots and preserve special-shaped metadata',()=>{
 const {G,storage}=setup(),s=G.state.createGameState({id:'compact'});
 for(let i=0;i<100;i++)s.chests[`${i},10`]={slots:Array.from({length:12},()=>G.inventory.createSlot()),ownerSettlementId:'settlement-repeated-identifier'};
 s.worldMeta.extra={r:0};s.worldMeta.other={s:0};s.worldMeta.third={$:[0]};
 assert.equal(G.saveSystem.saveWorld(s),true);
 assert.match(storage.get('cavernfall-world-compact'),/objectSchemas/);
 const loaded=G.saveSystem.loadWorld('compact');assert.ok(loaded);
 loaded.chests['0,10'].slots[0].count=7;
 assert.equal(loaded.chests['0,10'].slots[1].count,0);
 assert.equal(loaded.chests['1,10'].slots[0].count,0);
 assert.equal(JSON.stringify(loaded.worldMeta.extra),'\u007b"r":0}');
 assert.equal(JSON.stringify(loaded.worldMeta.other),'\u007b"s":0}');
 assert.equal(JSON.stringify(loaded.worldMeta.third),'\u007b"$":[0]}');
});
