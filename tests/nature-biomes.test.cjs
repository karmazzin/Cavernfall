const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
function game(){const c=vm.createContext({window:{},document:{getElementById:()=>null},console,localStorage:{getItem:()=>null,setItem(){},removeItem(){}}});for(const [,f] of fs.readFileSync(path.join(__dirname,'../index.html'),'utf8').matchAll(/src="\.\/(src\/[^" ]+\.js)"/g)){if(f==='src/app/menuUi.js')break;vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),c,{filename:f});}return c.window.MC2D;}
function flat(G){const s=G.state.createGameState();for(let x=0;x<G.constants.WORLD_W;x++){s.surfaceAt[x]=40;s.world[40][x]=G.blocks.BLOCK.GRASS;}return s;}
test('overworld uses the larger width and all new biomes are selectable',()=>{const G=game();assert.equal(G.constants.WORLD_W,3360);for(const name of ['swamp','jungle','mixed_forest','mixed_deciduous_forest','conifer_forest'])assert.ok(G.world.getSelectableSingleBiomes().includes(name),name);});
test('berries regrow in60s; water does not speed them and snow takes40s',()=>{const G=game(),B=G.blocks.BLOCK;assert.ok(B.BERRY_BUSH);for(const [neighbor,time] of [[B.WATER,60],[B.SNOW,40]]){const s=flat(G);G.world.setBlock(s,20,39,B.BERRY_BUSH);G.world.setBlock(s,22,39,neighbor);G.farming.update(s,time-1);assert.equal(s.world[39][20],B.BERRY_BUSH);G.farming.update(s,1);assert.equal(s.world[39][20],B.BERRY_BUSH_RIPE);assert.equal(G.farming.harvestBerries(s,20,39),true);assert.equal(s.world[39][20],B.BERRY_BUSH);assert.equal(G.inventory.countItem(s,G.items.ITEM.BERRIES),2);}});
test('pumpkin completes fourth stage into separate block; blocked crop waits',()=>{const G=game(),B=G.blocks.BLOCK;assert.ok(B.PUMPKIN_FARMLAND);const s=flat(G);G.world.setBlock(s,20,40,B.PUMPKIN_FARMLAND);G.farming.update(s,119);assert.equal(s.world[39][20],B.AIR);G.world.setBlock(s,20,39,B.PLANK);G.farming.update(s,1);assert.equal(s.world[40][20],B.PUMPKIN_FARMLAND);G.world.setBlock(s,20,39,B.AIR);G.farming.update(s,1);assert.equal(s.world[39][20],B.PUMPKIN);assert.equal(s.world[40][20],B.DIRT);assert.equal(G.farming.getDrop(s,20,39).id,G.items.ITEM.PUMPKIN_FRUIT);});
test('new saplings grow distinct trunks without overwriting structures',()=>{const G=game(),B=G.blocks.BLOCK;for(const n of ['WILLOW','MANGROVE','JUNGLE']){assert.ok(B[n+'_SAPLING']);const s=flat(G);G.world.setBlock(s,30,39,B[n+'_SAPLING']);G.farming.update(s,120);assert.equal(s.world[39][30],B[n+'_WOOD'],n);assert.ok(s.world.some(r=>r.includes(B[n+'_LEAF'])));}});
function assertForestTrees(G,s,expected,minX=0) {
  const ids=new Set();
  for(let x=minX;x<s.biomeAt.length;x++)for(let y=0;y<s.surfaceAt[x];y++)ids.add(s.world[y][x]);
  const species=[...G.farming.SPECIES].filter(p=>ids.has(p.wood)).map(p=>p.name).sort();
  assert.deepEqual(species,[...expected].sort());
  assert.ok(!ids.has(G.blocks.BLOCK.GREAT_TREE_WOOD));
}
const mixedForests=[
  ['mixed_forest',['OAK','SPRUCE']],
  ['mixed_deciduous_forest',['OAK','MAPLE','ROWAN','ASPEN','BIRCH','CHERRY']],
];
for(const [biome,species] of mixedForests) {
  test(`${biome} decorates with exactly its allowed tree species`,()=>{
    const G=game(),s=flat(G);s.biomeAt.fill(biome);
    G.natureBiomes.decorate(s);
    assertForestTrees(G,s,species);
  });
  test(`${biome} single-biome world generates its tree mix in a temperate climate`,()=>{
    const G=game(),s=G.state.createGameState({worldType:'single_biome',singleBiome:biome});
    G.random.withSeed('forest-mix-'+biome,()=>G.generation.generateWorld(s));
    assert.ok(s.biomeAt.includes(biome));
    assert.ok(s.climateAt.every(c=>c==='temperate'));
    assertForestTrees(G,s,species);
  });
  test(`${biome} expansion grows the right trees and preserves existing terrain`,()=>{
    const G=game(),s=flat(G),oldWidth=G.constants.WORLD_W/2;
    s.worldMeta.worldType='single_biome';s.worldMeta.singleBiome=biome;s.biomeAt.fill(biome);
    s.world[39][oldWidth-1]=G.blocks.BLOCK.PLANK;
    const before=JSON.stringify(s.world.map(row=>row.slice(0,oldWidth)));
    G.natureBiomes.expandBundle(s,s,oldWidth,'overworld');
    assert.equal(JSON.stringify(s.world.map(row=>row.slice(0,oldWidth))),before);
    assertForestTrees(G,s,species,oldWidth);
  });
}
test('mixed deciduous forest participates in natural biome transitions without changing IDs',()=>{
  const G=game(),s=flat(G);s.biomeAt.fill('plains');s.biomeAt.fill('mixed_deciduous_forest',100,200);
  const before=s.biomeAt.slice();
  assert.ok(G.biomeTransitions.sample(s,99).mix>0);
  assert.ok(G.biomeTransitions.sample(s,100).mix>0);
  assert.equal(G.biomeTransitions.sample(s,150).mix,0);
  G.biomeTransitions.decorate(s);
  assert.deepEqual(s.biomeAt,before);
});
test('mixed deciduous forest has lush caves below its surface',()=>{
  const G=game(),s=flat(G);s.biomeAt.fill('mixed_deciduous_forest');
  s.cavesMountains={baseBiomes:s.biomeAt.slice()};
  assert.equal(G.biomeCaves.at(s,100,45),'lush_caves');
});
test('each new single biome generates playable trees and its own content',()=>{const G=game(),B=G.blocks.BLOCK;assert.ok(G.natureBiomes);for(const biome of ['swamp','jungle','conifer_forest']){const s=G.state.createGameState({worldType:'single_biome',singleBiome:biome});G.generation.generateWorld(s);assert.ok(s.biomeAt.includes(biome));const ids=new Set(s.world.flat());for(const id of biome==='swamp'?[B.WILLOW_WOOD,B.MANGROVE_WOOD,B.WATER]:biome==='jungle'?[B.JUNGLE_WOOD,B.VINE]:[B.SPRUCE_WOOD,B.PODZOL,B.PUMPKIN,B.BERRY_BUSH_RIPE])assert.ok(ids.has(id),`${biome}: ${id}`);}});
function click(G,s,tx,ty,button=0,first=true,dt=1){s.player.x=(tx-2)*G.constants.TILE;s.player.y=(ty-1)*G.constants.TILE;const z=G.constants.VIEW_ZOOM;const input={keys:new Set(),mouse:{x:(tx+.5)*G.constants.TILE*z,y:(ty+.5)*G.constants.TILE*z,down:true,justPressed:first,button}};G.interaction.handleMouse(s,input,{x:0,y:0},dt);return input;}
test('one held harvest click leaves bush intact until button released',()=>{const G=game(),s=flat(G),B=G.blocks.BLOCK;G.world.setBlock(s,20,39,B.BERRY_BUSH_RIPE);click(G,s,20,39);click(G,s,20,39,0,false);assert.equal(s.world[39][20],B.BERRY_BUSH);assert.equal(G.inventory.countItem(s,G.items.ITEM.BERRIES),2);});
test('carved pumpkin placement and mining keep its exact custom face',()=>{const G=game(),s=flat(G),B=G.blocks.BLOCK;const id=G.carving.createItemId(G.carving.presets?.cat||Array(144).fill(1));s.player.hotbar[0]=G.inventory.createItemStack(id,1);click(G,s,20,39);assert.equal(s.world[39][20],B.CARVED_PUMPKIN);assert.equal(s.carvedPumpkins['20,39'],id);click(G,s,20,39);assert.equal(s.world[39][20],B.AIR);assert.equal(G.inventory.countItem(s,id),1);assert.equal(s.carvedPumpkins['20,39'],undefined);});
test('carving bench opens its editor through world interaction',()=>{const G=game(),s=flat(G);G.world.setBlock(s,20,39,G.blocks.BLOCK.CARVING_BENCH);click(G,s,20,39);assert.equal(s.carving?.open,true);});
test('partial full bag harvest neither duplicates nor loses berries',()=>{const G=game(),s=flat(G),I=G.items.ITEM,B=G.blocks.BLOCK;for(const slot of G.inventory.getStorageSlots(s))Object.assign(slot,G.inventory.createItemStack(B.STONE,99));s.player.hotbar[0]=G.inventory.createItemStack(I.BERRIES,98);G.world.setBlock(s,20,39,B.BERRY_BUSH_RIPE);G.farming.harvestBerries(s,20,39);assert.equal(G.inventory.countItem(s,I.BERRIES)+s.foods.filter(f=>f.itemId===I.BERRIES).reduce((n,f)=>n+f.amount,0),100);});
test('failed cross layer replacement preserves carved metadata',()=>{const G=game(),s=flat(G),B=G.blocks.BLOCK;G.world.setBlock(s,20,39,B.CARVED_PUMPKIN,2);const id=G.carving.createItemId(Array(144).fill(1));s.carvedPumpkins['20,39']=id;assert.equal(G.world.setBlock(s,20,39,B.AIR,1),false);assert.equal(s.carvedPumpkins['20,39'],id);});
test('normal generation contains all five nature biomes across varied seeds',()=>{const G=game();for(let n=0;n<8;n++){const s=G.state.createGameState();G.random.withSeed('wildlands-'+n,()=>G.generation.generateWorld(s));for(const biome of ['swamp','jungle','mixed_forest','mixed_deciduous_forest','conifer_forest'])assert.ok(s.biomeAt.includes(biome),`${n}: ${biome}`);}});
