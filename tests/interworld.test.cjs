const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
function game(){
 const storage=new Map();
 const c=vm.createContext({window:{},document:{getElementById:()=>null},console,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}});
 for(const [,file]of fs.readFileSync('index.html','utf8').matchAll(/src="\.\/(src\/[^" ]+\.js)"/g)){
  if(file==='src/app/menuUi.js')break;vm.compileFunction(fs.readFileSync(file,'utf8'),['window','document','localStorage'],{filename:file})(c.window,c.document,c.localStorage);
 }
 return {G:c.window.MC2D,storage};
}
const {G}=game(),B=G.blocks.BLOCK;
const count=Number(process.env.SEEDS||1);
for(let index=Number(process.env.START||0);index<count+Number(process.env.START||0);index++) test('Междумирье '+index,()=>{
 const seed='iw-'+index,meta={seed,id:seed,worldType:'normal',mode:'survival',interworld:true,landscape3d:true};
 for(const k of process.env.WATER_ONLY?['water']:['water','fire','air','underground','end','overworld']){
  const s=G.state.createGameState(meta);
  if(k==='overworld'){
   G.random.withSeed(seed,()=>G.generation.generateWorld(s));
   assert.ok(s.waterWell&&s.firePyramid&&s.airCaves,'well/pyramid/air '+[!!s.waterWell,!!s.firePyramid,!!s.airCaves]);
   G.generation.spawnAirEntrance(s);
   assert.ok(s.airCaves.entrance.spawned);
   continue;
  }
  s.dimensions[k]=G.generation['generate'+k[0].toUpperCase()+k.slice(1)+'DimensionBundle'](meta,seed);
  G.state.switchDimension(s,k);
  const m=s[k+'WorldMeta'];
  for(const row of s.world)assert.ok(!row.includes(undefined),k+' unknown block');
  const loot=id=>Object.values(s.chests).some(ch=>ch.slots.some(v=>v?.id===id&&v.count>0));
  const bg=x=>G.backgroundRenderer.materialAt(s.backdrop,x,85);
  if(k==='fire')assert.ok(loot(G.items.ITEM.CHARRED_MAP)&&loot(G.items.ITEM.EMBER_CORE));
  if(k==='water'){
    assert.ok(loot(G.items.ITEM.TREASURE_MAP)&&s.zombies.some(z=>z.pirate));
    assert.equal(bg(m.portalX),B.SAND);assert.equal(bg(m.goldenGarden.centerX),B.AIR);
  }
  if(k==='underground')assert.equal(bg(m.garden.centerX),B.AIR);
  if(k==='end'){assert.equal(bg(m.centerX),B.AIR);assert.ok(loot(G.items.ITEM.FOUR_ELEMENTS_ARTIFACT));}
  if(k!=='end')assert.ok(m.castle&&m.castle.throneX,k);
  for(const key of Object.keys(s.chests)){
   const [x,y]=key.split(',').map(Number);
   assert.equal(s.world[y][x],B.CHEST,k+' lost chest '+key);
  }
  if(k==='fire'){
   assert.ok(m.burnedTower&&m.ashCache&&s.fireDungeon&&s.fireKing&&s.friendlyFireKing);
   assert.ok(m.castle.centerX-m.portalX<=350);
   for(let x=m.portalX;x<m.castle.x0;x++)for(let j=1;j<=4;j++)
    assert.ok(!G.world.blockSolid(G.world.getBlock(s,x,m.castle.floorY-j,1)),[x,j]);
  }
  if(k==='fire'){
    const d=s.fireDungeon,king=s.friendlyFireKing;
    s.player.x=d.sealX*16;s.player.y=d.sealY*16;
    G.inventory.addToInventory(s,G.items.ITEM.FIRE_DUNGEON_KEY,1);
    assert.ok(G.interaction.useNearbyDungeonSeal(s));
    for(let i=0;i<6500&&king.state!=='returned';i++)G.friendlyFireKingEntity.updateFriendlyFireKing(s,1/60);
    assert.equal(king.state,'returned',[king.state,king.x/16,king.y/16,king.vy]);
  }
  if(k==='water'){
   assert.ok(m.shipwreck&&m.pirateTreasure&&m.houses.length===7&&m.arrivalDome);
   assert.ok(m.castle.centerX-m.goldenGarden.centerX<=350);
   assert.equal(m.mainWell.centerX,m.castle.x0-64);
   assert.ok(m.houses.every(h=>h.x1<m.mainWell.centerX-9||h.x0>m.mainWell.centerX+9));
   G.inventory.addToInventory(s,G.items.ITEM.MAIN_WELL_MAP,1);
   G.steamQuestSystem.updateSteamQuest(s,1/60);
   assert.ok(m.mainWell.revealed);
   assert.equal(s.world[m.mainWell.baseY][m.mainWell.centerX],B.MAIN_WELL_FRAME);
   assert.ok(G.steamQuestSystem.tryActivateMainWell(s,{itemId:G.items.ITEM.MEDICINE,x:m.mainWell.centerX*16,y:(m.mainWell.baseY-2)*16,w:8,h:8}));
   assert.equal(s.world[m.mainWell.baseY-1][m.mainWell.centerX],B.WATER);
  }
  if(k==='air')assert.ok(m.houses.length&&m.hiddenApartments.length&&m.thiefRefuge);
  if(k==='underground')assert.ok(m.residents.length&&m.rootShrine&&m.echoTemple);
  if(k==='end'){
   s.player.x=m.spawnX*16;s.player.y=m.spawnY*16;
   const input={keys:new Set(['KeyW']),mouse:{}};
   for(let i=0;i<620;i++)G.layers.withLayer(s,1,()=>G.playerEntity.updatePlayer(s,input,1/60));
   assert.ok(s.player.y<19*16,'climb '+s.player.y/16);
  }
 }
});

test('Новое королевство, нейтральность, торговля и совместимость',()=>{
 const meta=G.saveSystem.createWorldMeta({name:'Дорога',seed:'royal'});
 assert.equal(G.state.createGameState({id:'old'}).worldMeta.interworld,false);
 assert.equal(meta.interworld,true);
 const s=G.state.createGameState(meta);
 s.dimensions.fire=G.generation.generateFireDimensionBundle(meta,meta.seed);
 G.state.switchDimension(s,'fire');
 const g=s.fireGuards.find(e=>e.profession==='basalt');
 s.player.x=g.x;s.player.y=g.y;
 const trade=()=>G.humansEntity.getNearestHumanTrader(s,86,g.id);
 assert.ok(!trade());
 s.fireKing.awakened=true;s.fireKing.hp=0;
 G.layers.withLayer(s,1,()=>G.fireKingEntity.updateFireKing(s,1/60));
 assert.ok(s.fireWorldMeta.defeated);
 const health=s.player.health;
 G.layers.withLayer(s,1,()=>G.fireGuardsEntity.updateFireGuards(s,1/60));
 assert.equal(s.player.health,health);
 assert.ok(!trade());
 s.friendlyFireKing.freed=true;
 const trader=trade(),offer=G.tradeSystem.getTraderOffers(trader)[0];
 G.inventory.addToInventory(s,G.items.ITEM.COIN,offer.cost);
 assert.ok(G.tradeSystem.performTrade(s,trader,offer.id));
 assert.equal(G.inventory.countItem(s,B.BASALT),offer.rewardCount);
 g.anger=2;
 assert.ok(!trade());
});

test('Водной ночью у сада и в открытой воде нет новых зомби и пауков',()=>{
 const meta=G.saveSystem.createWorldMeta({seed:'ocean'});
 const s=G.state.createGameState(meta);
 s.dimensions.water=G.generation.generateWaterDimensionBundle(meta,meta.seed);
 G.state.switchDimension(s,'water');
 s.cycleTime=G.constants.DAY+G.constants.SUNSET+10;
 for(const x of [s.waterWorldMeta.goldenGarden.centerX,s.waterWorldMeta.portalX]){
   s.player.x=x*16;s.player.y=250;
   s.zombieSpawnTick=s.spiderSpawnTick=s.zombieCaveSpawnTick=s.spiderCaveSpawnTick=3;
   G.layers.withLayer(s,1,()=>{
     G.zombiesEntity.updateZombies(s,1/60);
     G.spidersEntity.updateSpiders(s,1/60);
   });
   assert.equal(s.zombieSpawnTick+s.spiderSpawnTick,0);
   assert.ok(s.zombies.every(e=>e.pirate)&&!s.spiders.length);
 }
});

test('assistant explains updated routes and inhabitants',()=>{
 const window={MC2D:{}};
 vm.runInNewContext(fs.readFileSync('src/systems/gameAssistant.js','utf8'),{window});
 const ask=window.MC2D.gameAssistant.answerQuestion;
 for (const [question,expected] of [
  ['Как найти главный колодец','64 блока влево'],
  ['Как найти огненную темницу','лестницу слева'],
  ['Где живут подземники','скальных домах'],
  ['Как торговать с огненными стражами','нейтральными'],
  ['Как подняться на Великое Древо','лианах'],
  ['Чем болен король воды','лекарство'],
  ['Что такое Междумирье','пяти существующих']
 ]) assert.ok(ask(question).includes(expected),question+' — '+ask(question));
});
