const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
function setup(storage=new Map()) {
 const ctx=vm.createContext({window:{},document:{getElementById:()=>null},console,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}});
 for(const [,f] of fs.readFileSync('index.html','utf8').matchAll(/src="\.\/(src\/[^" ]+\.js)"/g)) {if(f==='src/app/menuUi.js')break;vm.runInContext(fs.readFileSync(f,'utf8'),ctx,{filename:f});}
 return {G:ctx.window.MC2D,storage};
}
function flat(G,biome='plains') {const s=G.state.createGameState();s.biomeAt.fill(biome);s.surfaceAt.fill(30);for(let x=0;x<G.constants.WORLD_W;x++){s.world[30][x]=G.blocks.BLOCK.GRASS;s.world[31][x]=G.blocks.BLOCK.DIRT;}s.wildlife=[];s.player.x=1000;s.player.y=28*G.constants.TILE;return s;}
test('overworld keeps the larger width and unchanged depth',()=>{const {G}=setup();assert.equal(G.constants.WORLD_W,3360);assert.equal(G.constants.WORLD_H,128);});
test('transition influence stays at edges, preserves short biome centers and biome IDs',()=>{
 const {G}=setup(),s=flat(G);s.biomeAt.fill('forest',100,200);s.biomeAt.fill('desert',200,208);s.biomeAt.fill('snow_plains',208);
 const original=s.biomeAt.slice();assert.ok(G.biomeTransitions);
 assert.equal(G.biomeTransitions.sample(s,150).mix,0);assert.equal(G.biomeTransitions.sample(s,204).mix,0);
 assert.ok(G.biomeTransitions.sample(s,99).mix>0);assert.ok(G.biomeTransitions.sample(s,100).mix>0);
 G.biomeTransitions.decorate(s);assert.deepEqual(s.biomeAt,original);
});
test('natural grass and sand mingle at a boundary without replacing structures',()=>{
 const {G}=setup(),s=flat(G),B=G.blocks.BLOCK;s.biomeAt.fill('desert',100);for(let x=100;x<G.constants.WORLD_W;x++)s.world[30][x]=B.SAND;
 s.world[30][99]=B.PLANK;G.biomeTransitions.decorate(s);
 assert.equal(s.world[30][99],B.PLANK);assert.ok(s.world[30].slice(88,100).includes(B.SAND));assert.ok(s.world[30].slice(100,112).includes(B.GRASS));assert.equal(s.world[30][80],B.GRASS);assert.equal(s.world[30][120],B.SAND);
});
test('meadow flowers have transparent silhouettes, are passable and obtainable',()=>{
 const {G}=setup(),B=G.blocks.BLOCK;
 for(const name of ['DAISY','POPPY','CORNFLOWER']) {
  const id=B[name];assert.ok(Number.isInteger(id));assert.equal(G.world.blockSolid(id),false);assert.ok(G.blocks.PLACEABLE.has(id));assert.ok(G.items.getItemDefinition(id));
  const pixels=new Set(),colors=new Set();const ctx={fillRect(x,y,w,h){colors.add(this.fillStyle);for(let xx=x;xx<x+w;xx++)for(let yy=y;yy<y+h;yy++)pixels.add(`${xx},${yy}`);}};
  G.worldRenderer.drawBlock(ctx,id,0,0,0,0);assert.ok(pixels.size>15&&pixels.size<100);assert.ok(colors.size>=3);
 }
 const s=flat(G);G.ambientNature.decorate(s);for(const name of ['DAISY','POPPY','CORNFLOWER'])assert.ok(s.world[29].includes(B[name]));
});
test('butterflies visit planted flowers and leave when the flowers are removed',()=>{
 const {G}=setup(),s=flat(G),B=G.blocks.BLOCK;s.player.x=50*16;s.player.y=28*16;
 s.world[29][50]=B.DAISY;G.wildlife.update(s,0);assert.ok(s.wildlife.some(e=>e.kind==='butterfly'));
 s.world[29][50]=B.AIR;G.wildlife.update(s,5);assert.equal(s.wildlife.some(e=>e.kind==='butterfly'),false);
});
test('forest birds perch on trees, flee visible players and stay out of solid blocks',()=>{
 const {G}=setup(),s=flat(G,'forest'),B=G.blocks.BLOCK;
 for(let x=20;x<100;x+=8){s.world[22][x]=B.LEAF;s.world[23][x]=B.WOOD;}
 G.wildlife.update(s,0);const bird=s.wildlife.find(e=>e.kind==='bird');assert.ok(bird);assert.equal(bird.behavior,'perched');
 s.player.x=bird.x;s.player.y=bird.y;s.player.layer=2;G.wildlife.update(s,.1);assert.equal(bird.behavior,'perched');
 s.player.layer=1;G.wildlife.update(s,.1);assert.equal(bird.behavior,'flying');const start=bird.x;G.wildlife.update(s,.2);assert.notEqual(bird.x,start);
 assert.equal(G.world.blockSolid(G.world.getBlock(s,Math.floor(bird.x/16),Math.floor(bird.y/16))),false);
 for(let i=0;i<8;i++)G.wildlife.update(s,5);assert.ok(s.wildlife.filter(e=>e.kind==='bird').length<20);
});
test('ambient animals do not appear in other dimensions and survive save reload',()=>{
 const {G}=setup(),s=flat(G);s.worldMeta.id='ambient';s.world[29][50]=G.blocks.BLOCK.POPPY;G.wildlife.update(s,0);
 assert.ok(s.wildlife.some(e=>e.kind==='butterfly'));assert.equal(G.saveSystem.saveWorld(s),true);const restored=G.saveSystem.loadWorld('ambient');assert.ok(restored.wildlife.some(e=>e.kind==='butterfly'));
 const other=flat(G,'forest');other.activeDimension='fire';G.wildlife.update(other,0);assert.equal(other.wildlife.length,0);
});
module.exports={setup,flat};
test('1680-wide saves stay at their native width while preserving explored cells and pets',()=>{
 const {G,storage}=setup(),s=flat(G),B=G.blocks.BLOCK;s.worldMeta.id='old1680';
 for(const key of ['world'])s[key]=s[key].map(row=>row.slice(0,1680));
 for(const key of ['surfaceAt','biomeAt','climateAt'])s[key]=s[key].slice(0,1680);
 s.world[29][1679]=B.PLANK;s.blockLayers['1679,29']=2;s.layersVersion=5;
 s.wildlife=[{kind:'wolf',x:100,y:100,w:22,h:14,hp:12,tamed:true}];
 const original=JSON.stringify(s.world);storage.set('cavernfall-world-old1680',JSON.stringify(s));
 const loaded=G.saveSystem.loadWorld('old1680');assert.ok(loaded);
 assert.equal(loaded.world[0].length,1680);assert.equal(JSON.stringify(loaded.world.map(r=>r.slice(0,1680))),original);
 assert.equal(loaded.blockLayers['1679,29'],2);assert.equal(loaded.wildlife[0].tamed,true);
 assert.equal(G.saveSystem.saveWorld(loaded),true);const again=G.saveSystem.loadWorld('old1680');assert.equal(JSON.stringify(again.world),JSON.stringify(loaded.world));assert.equal(again.wildlife[0].tamed,true);
});
test('flowers keep their grass substrate alive and drop themselves when mined',()=>{
 const {G}=setup(),s=flat(G),B=G.blocks.BLOCK;G.world.setBlock(s,50,29,B.DAISY);G.farming.update(s,20);assert.equal(G.world.getBlock(s,50,30),B.GRASS);
 assert.equal(G.farming.getDrop(s,50,29)?.id,B.DAISY);
});
test('ambient population follows the player to eastern forests and planted gardens',()=>{
 const {G}=setup(),s=flat(G),B=G.blocks.BLOCK;G.ambientNature.decorate(s);G.wildlife.update(s,0);
 s.player.x=1620*16;s.player.y=28*16;s.world[29][1620]=B.DAISY;
 s.biomeAt.fill('forest',1570);for(let x=1570;x<1670;x+=8)s.world[22][x]=B.LEAF;
 G.wildlife.update(s,5);
 assert.ok(s.wildlife.some(e=>e.kind==='butterfly'&&Math.abs(e.x-s.player.x)<200),'eastern garden attracts butterflies');
 assert.ok(s.wildlife.some(e=>e.kind==='bird'&&Math.abs(e.x-s.player.x)<700),'eastern forest has birds');
 assert.ok(s.wildlife.filter(e=>['bird','butterfly'].includes(e.kind)).length<=140);
});
test('snowy peaks retain their permanent snow when neighboring biomes blend',()=>{
 const {G}=setup(),s=flat(G,'mountains'),B=G.blocks.BLOCK;s.biomeAt.fill('snowy_peaks',100,150);for(let x=100;x<150;x++)s.world[30][x]=B.SNOW;
 G.biomeTransitions.decorate(s);for(let x=100;x<150;x++)assert.equal(s.world[30][x],B.SNOW);
});
test('simulating the surface with a hidden player preserves existing ambient animals',()=>{
 const {G}=setup(),s=flat(G,'forest'),B=G.blocks.BLOCK;s.world[22][60]=B.LEAF;G.wildlife.update(s,0);
 const bird=s.wildlife.find(e=>e.kind==='bird');assert.ok(bird);
 const player=s.player;s.player={...player,x:-100000,y:-100000,layer:2};s._interactionLayer=1;
 G.wildlife.update(s,5);assert.ok(s.wildlife.includes(bird));assert.ok(bird.hp>0);
});

test('Wide saves retain their eastern edge across reloads including previously generated wide dimensions',()=>{
 const {G,storage}=setup(),B=G.blocks.BLOCK;
 const s=G.state.createGameState({id:'wide',seed:'wide',width:3360,interworld:true});
 s.world[27][3359]=B.PLANK;
 s.player.x=3310*16;
 s.dimensions.fire=G.state.captureDimensionState(G.state.createGameState(s.worldMeta));
 s.dimensions.fire.world[23][3300]=B.CHEST;
 delete s.worldMeta.width;
 assert.ok(G.saveSystem.saveWorld(s));
 const fresh=setup(storage).G;
 const loaded=fresh.saveSystem.loadWorld('wide');
 assert.ok(loaded);
 assert.equal(loaded.world[0].length,3360);
 assert.equal(loaded.worldMeta.width,3360);
 assert.equal(loaded.player.x,3310*16);
 assert.equal(fresh.world.getBlock(loaded,3359,27),B.PLANK);
 fresh.state.switchDimension(loaded,'fire');
 assert.equal(fresh.world.getBlock(loaded,3300,23),B.CHEST);
 assert.ok(fresh.saveSystem.saveWorld(loaded));
 const second=fresh.saveSystem.loadWorld('wide');
 assert.equal(fresh.world.getBlock(second,3300,23),B.CHEST);
 assert.equal(second.dimensions.overworld.world[27][3359],B.PLANK);
 const small=fresh.generation.generateFireDimensionBundle(second.worldMeta,'small');
 assert.equal(small.world[0].length,1680);
 assert.equal(fresh.world.getBlock(small,1680,27),B.BEDROCK);
});

test('Saving on either side of a portal keeps independent map bounds and both eastern edges',()=>{
 const {G,storage}=setup(),B=G.blocks.BLOCK;
 const s=G.state.createGameState({id:'mixed',seed:'mixed',interworld:true,newGeneration:true});
 s.world[27][3359]=B.PLANK;
 s.dimensions.water=G.generation.generateWaterDimensionBundle(s.worldMeta,'mixed');
 const water=s.dimensions.water;
 assert.equal(G.constants.WORLD_W,3360);
 G.world.setBlock(water,1680,27,B.PLANK);
 assert.equal(water.world[27].length,1680);
 water.world[27][1679]=B.CHEST;
 G.state.switchDimension(s,'water');
 assert.equal(G.constants.WORLD_W,1680);
 assert.equal(G.world.getBlock(s.dimensions.overworld,3359,27),B.PLANK);
 assert.ok(G.saveSystem.saveWorld(s));
 const fresh=setup(storage).G;
 const loaded=fresh.saveSystem.loadWorld('mixed');
 assert.equal(loaded.activeDimension,'water');
 assert.equal(loaded.worldMeta.width,3360);
 assert.equal(fresh.constants.WORLD_W,1680);
 assert.equal(fresh.world.getBlock(loaded,1679,27),B.CHEST);
 assert.equal(fresh.world.getBlock(loaded,1680,27),B.BEDROCK);
 fresh.state.switchDimension(loaded,'overworld');
 assert.equal(fresh.constants.WORLD_W,3360);
 assert.equal(fresh.world.getBlock(loaded,3359,27),B.PLANK);
 assert.ok(fresh.saveSystem.saveWorld(loaded));
 const again=fresh.saveSystem.loadWorld('mixed');
 assert.equal(again.world[0].length,3360);
 assert.equal(again.dimensions.water.world[0].length,1680);
 fresh.state.switchDimension(again,'water');
 assert.equal(fresh.constants.WORLD_W,1680);
 assert.equal(fresh.world.getBlock(again,1679,27),B.CHEST);
});
