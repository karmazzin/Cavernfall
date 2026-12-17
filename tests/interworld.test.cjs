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
   assert.ok(s.world.every(row=>row.length===3360));
   assert.ok(s.waterWell&&s.firePyramid&&s.airCaves,'well/pyramid/air '+[!!s.waterWell,!!s.firePyramid,!!s.airCaves]);
   G.generation.spawnAirEntrance(s);
   assert.ok(s.airCaves.entrance.spawned);
   continue;
  }
  s.dimensions[k]=G.generation['generate'+k[0].toUpperCase()+k.slice(1)+'DimensionBundle'](meta,seed);
  assert.equal(G.constants.WORLD_W,3360);
  G.state.switchDimension(s,k);
  assert.equal(G.constants.WORLD_W,1680);
  const m=s[k+'WorldMeta'];
  assert.ok(s.world.every(row=>row.length===1680));
  assert.equal(s.biomeAt.length,1680);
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
  if(k==='water'||k==='air'){
    for(const h of m.houses)assert.equal(s.world[h.bedY][h.bedX],B.PILLOW,k+' bed '+h.bedX);
    if(k==='air'){
      assert.equal(s.world[m.portalY][m.portalX],B.AIR_DIMENSION_PORTAL);
      assert.ok(G.world.blockSolid(s.world[m.portalY+2][m.portalX]));
      assert.ok(loot(G.items.ITEM.STEAM_AMULET));
    }
  }
  if(k!=='end')assert.ok(m.castle&&m.castle.throneX,k);
  for(const key of Object.keys(s.chests)){
   const [x,y]=key.split(',').map(Number);
   assert.equal(s.world[y][x],B.CHEST,k+' lost chest '+key);
  }
  if(k==='fire'){
   assert.ok(m.burnedTower&&m.ashCache&&s.fireDungeon&&s.fireKing&&s.friendlyFireKing);
   assert.equal(m.castle.centerX,1680-72);
   for(let x=m.portalX;x<m.castle.x0;x++)for(let j=1;j<=4;j++)
    assert.ok(!G.world.blockSolid(G.world.getBlock(s,x,m.castle.floorY-j,1)),[x,j]);
  }
  if(k==='fire'){
    const d=s.fireDungeon,king=s.friendlyFireKing;
    s.player.x=d.sealX*16;s.player.y=d.sealY*16;
    G.inventory.addToInventory(s,G.items.ITEM.FIRE_DUNGEON_KEY,1);
    assert.ok(G.interaction.useNearbyDungeonSeal(s));
   assert.equal(s.world[d.sealY][d.sealX],B.AIR);
    const maxTicks=60*(30+Math.ceil((m.castle.throneX-d.access.shaftX)*16/82));
    for(let i=0;i<maxTicks&&king.state!=='returned';i++)G.friendlyFireKingEntity.updateFriendlyFireKing(s,1/60);
    assert.equal(king.state,'returned',[king.state,king.x/16,king.y/16,king.vy]);
  }
  if(k==='water'){
   assert.ok(m.shipwreck&&m.pirateTreasure&&m.houses.length===7&&m.arrivalDome);
   assert.equal(m.castle.centerX,1680-74);
   assert.equal(m.goldenGarden.centerX,56);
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
 const key=G.items.ITEM.FIRE_DUNGEON_KEY;
 assert.equal(G.inventory.countItem(s,key),1);
 G.inventory.removeItem(s,key,1);
 G.fireKingEntity.updateFireKing(s,1/60);
 assert.equal(G.inventory.countItem(s,key),0,'no duplicate key');
 delete s.fireWorldMeta.keyPending;
 for(const slot of G.inventory.getStorageSlots(s))Object.assign(slot,{id:B.STONE,count:10});
 G.fireKingEntity.updateFireKing(s,1/60);
 assert.equal(s.fireWorldMeta.keyPending,true);
 Object.assign(s.player.hotbar[0],{id:null,count:0});
 G.fireKingEntity.updateFireKing(s,1/60);
 assert.equal(G.inventory.countItem(s,key),1,'recover a lost key after freeing a slot');
 for(const slot of G.inventory.getStorageSlots(s))if(slot.id===B.STONE)Object.assign(slot,{id:null,count:0});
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
  ['Что делать, если нет места для награды','повторно нажми E'],
  ['Какой размер мира','3360 × 128'],
  ['Ширина мира','1680 × 128'],
  ['Где зомби-пираты','не тонут'],
  ['Как найти пиратский клад','под морским дном'],
  ['Что делает портал домой','нажми E'],
  ['Кто такой Кракен','вернуть кристалл'],
  ['Как снять водный купол','Брони дружбы'],
  ['Как выйти из огненного мира','нажми E'],
  ['Как получить ключ от огненной темницы','автоматически'],
  ['Как найти огненную темницу','лестницу слева'],
  ['Где живут подземники','скальных домах'],
  ['Как торговать с огненными стражами','нейтральными'],
  ['Как подняться на Великое Древо','лианах'],
  ['Чем болен король воды','лекарство'],
  ['Что такое Междумирье','пяти существующих']
 ]) assert.ok(ask(question).includes(expected),question+' — '+ask(question));
});

test('Water dome and king prioritize usable actions and wait for inventory space',()=>{
 const meta=G.saveSystem.createWorldMeta({seed:'royal'});
 const s=G.state.createGameState(meta);
 s.dimensions.water=G.generation.generateWaterDimensionBundle(meta,meta.seed);
 G.state.switchDimension(s,'water');
 const m=s.waterWorldMeta,I=G.items.ITEM;
 s.player.x=m.portalX*16;s.player.y=(m.portalY-1)*16;
 assert.equal(G.portalSystem.findUsablePortal(s).type,'water');
 for(const id of [I.FRIENDSHIP_HELMET,I.FRIENDSHIP_CHESTPLATE,I.FRIENDSHIP_LEGGINGS,I.FRIENDSHIP_BOOTS]){
   s.player.armor[G.items.getArmorSlot(id)]={id,count:1};
 }
 assert.equal(G.portalSystem.findUsablePortal(s),null);
 assert.ok(G.waterDimensionSystem.useNearbyWaterDome(s));
 assert.ok(m.domeReleased);
 const king=s.waterfolk.find(e=>e.chief);
 s.player.x=king.x;s.player.y=king.y;
 for(const slot of G.inventory.getStorageSlots(s))Object.assign(slot,{id:B.STONE,count:10});
 const tick=()=>G.waterfolkEntity.updateWaterfolk(s,1/60);
 for(const [flag,id] of [['questGiven',I.MAGIC_GARDEN_MAP],['medicineDelivered',I.MAIN_WELL_MAP],['steamAmuletGiven',I.STEAM_AMULET]]){
   if(flag==='medicineDelivered')Object.assign(s.player.hotbar[8],{id:I.MEDICINE,count:1});
   if(flag==='steamAmuletGiven')m.mainWell.completed=true;
   tick();assert.ok(!m[flag],flag);
   Object.assign(s.player.hotbar[0],{id:null,count:0});
   tick();assert.ok(m[flag],flag);
   assert.equal(G.inventory.countItem(s,id),1);
 }
});

test('Quest rewards remain available when storage is full',()=>{
 const meta=G.saveSystem.createWorldMeta({seed:'royal'}), I=G.items.ITEM;
 const s=G.state.createGameState(meta);
 const fill=()=>{for(const slot of G.inventory.getStorageSlots(s))Object.assign(slot,{id:B.STONE,count:10});};
 const free=()=>Object.assign(s.player.hotbar[0],{id:null,count:0});
 s.dimensions.air=G.generation.generateAirDimensionBundle(meta,meta.seed);
 G.state.switchDimension(s,'air');
 const king=s.windfolk.find(e=>e.chief);
 s.player.x=king.x;s.player.y=king.y;
 fill();
 Object.assign(s.player.hotbar[1],{id:I.LOST_WIND,count:6});
 Object.assign(s.airWorldMeta,{questGiven:true,thiefBossDefeated:true});
 G.windfolkEntity.updateWindfolk(s,1/60);
 assert.equal(G.inventory.countItem(s,I.LOST_WIND),6);
 assert.ok(!s.airWorldMeta.lostWindsDelivered);
 free();
 G.windfolkEntity.updateWindfolk(s,1/60);
 assert.equal(G.inventory.countItem(s,I.LOST_WIND),1);
 assert.equal(G.inventory.countItem(s,I.INVISIBILITY_AMULET),1);
 s.dimensions.underground=G.generation.generateUndergroundDimensionBundle(meta,meta.seed);
 G.state.switchDimension(s,'underground');
 const q=G.undergroundQuestSystem;
 const {rootShrine,echoTemple}=q.ensureUndergroundMeta(s);
 rootShrine.activated.fill(true);
 for(const id of [I.DEPTH_CRYSTAL,I.LAKE_CRYSTAL,I.RIFT_CRYSTAL])echoTemple.inserted[id]=true;
 for(const [place,use,id] of [[rootShrine,q.useNearbyRootShrine,I.ROOT_HEART],[echoTemple,q.useNearbyEchoTemple,I.ECHO_CRYSTAL]]){
   fill();s.player.x=place.coreX*16;s.player.y=place.coreY*16;
   assert.ok(use(s));assert.ok(!place.rewardGiven);
   free();assert.ok(use(s));assert.ok(place.rewardGiven);
   assert.equal(G.inventory.countItem(s,id),1);
 }
});

test('Crossing the fire arch is safe, E returns home and arrival does not bounce',()=>{
 const meta=G.saveSystem.createWorldMeta({seed:'royal'});
 const s=G.state.createGameState(meta);
 s.dimensions.fire=G.generation.generateFireDimensionBundle(meta,meta.seed);
 G.state.switchDimension(s,'fire');
 const m=s.fireWorldMeta;
 s.portalLinks.fireGate={overworld:{x:120,y:25},fire:{x:m.portalX,y:m.portalY}};
 s.player.x=m.portalX*16+2;s.player.y=(m.portalY-1)*16;
 G.portalSystem.updatePortals(s,2);
 assert.equal(s.activeDimension,'fire');
 assert.ok(G.portalSystem.useNearbyPortal(s));
 assert.equal(s.activeDimension,'overworld');
 G.portalSystem.updatePortals(s,2);
 assert.equal(s.activeDimension,'overworld');
 s.player.x+=48;
 G.portalSystem.updatePortals(s,1/60);
 s.player.x-=48;
 G.portalSystem.updatePortals(s,1/60);
 assert.equal(s.activeDimension,'fire');
});

test('Survival: pyramid, Kraken, water well and air sanctuary open all three portals',()=>{
 const meta=G.saveSystem.createWorldMeta({name:'Врата',seed:'royal',mode:'survival'});
 const s=G.state.createGameState(meta),I=G.items.ITEM,dt=1/60;
 G.random.withSeed(meta.seed,()=>G.generation.generateWorld(s));
 const at=(x,y)=>{s.player.x=x*16;s.player.y=y*16;};
 const drop=(itemId,x,y)=>({itemId,x:x*16+3,y:y*16+3,w:10,h:10});
 const f=s.firePyramid;
 at(f.lavaX,f.lavaY-2);
 assert.ok(G.firePyramidSystem.tryActivateFirePyramid(s,drop(I.FIRE_CRYSTAL,f.lavaX,f.lavaY)));
 for(let i=0;i<520&&!s.fireBoss;i++)G.firePyramidSystem.updateFirePyramid(s,dt);
 assert.ok(s.fireBoss);
 for(let i=0;i<80&&s.fireBoss.hp>0;i++)G.firePyramidSystem.hitFireBoss(s);
 G.firePyramidSystem.updateFirePyramid(s,dt);
 assert.equal(s.world[f.portalY][f.portalX],B.FIRE_PORTAL);
 const c=s.waterCaves;
 at(c.crystalX,c.crystalY);
 for(const id of [I.FRIENDSHIP_PICKAXE,I.FRIENDSHIP_AXE,I.FRIENDSHIP_SHOVEL,I.FRIENDSHIP_SWORD])G.inventory.addToInventory(s,id,1);
 assert.ok(G.interaction.useNearbyWaterCrystal(s));
 assert.ok(s.kraken);
 for(const slot of G.inventory.getStorageSlots(s))if(!slot.id)Object.assign(slot,{id:B.STONE,count:10});
 for(let i=0;i<220&&s.kraken.hp>0;i++)G.krakenEntity.hitKraken(s);
 G.krakenEntity.updateKraken(s,dt);
 assert.ok(c.krakenDefeated);
 Object.assign(s.player.hotbar[8],{id:null,count:0});
 G.krakenEntity.updateKraken(s,dt);
 assert.equal(G.inventory.countItem(s,B.WATER_CRYSTAL),1);
 const well=s.waterWell;
 at(well.centerX,well.baseY-3);
 G.inventory.removeItem(s,B.WATER_CRYSTAL,1);
 assert.ok(G.waterWellSystem.tryActivateWaterWell(s,drop(B.WATER_CRYSTAL,well.centerX,well.baseY-1)));
 for(let i=0;i<180;i++)G.waterWellSystem.updateWaterWell(s,dt);
 assert.equal(s.world[well.portalY][well.portalX],B.WATER_DIMENSION_PORTAL);
 const air=s.airCaves;
 at(air.crystalX,air.crystalY);
 assert.ok(G.interaction.useNearbyAirCrystal(s));
 G.generation.spawnAirEntrance(s);
 const gate=air.entrance;
 at(gate.altarX,gate.altarY);
 s.player.steamForm=true;
 G.steamQuestSystem.updateSteamQuest(s,dt);
 assert.ok(G.interaction.useNearbyAirEntrance(s));
 assert.ok(s.airGuardian);
 for(let i=0;i<460&&s.airGuardian.hp>0;i++)G.airGuardianEntity.hitAirGuardian(s);
 G.airGuardianEntity.updateAirGuardian(s,dt);
 assert.equal(s.world[gate.portalY][gate.portalX],B.AIR_DIMENSION_PORTAL);
});

test('Garden tree opens the End, chest and exit survive a reload, poem ends at home',()=>{
 const meta=G.saveSystem.createWorldMeta({name:'Финал',seed:'royal',mode:'survival'});
 let s=G.state.createGameState(meta);
 G.random.withSeed(meta.seed,()=>G.generation.generateWorld(s));
 const I=G.items.ITEM, q=G.undergroundQuestSystem;
 s.dimensions.underground=G.generation.generateUndergroundDimensionBundle(meta,meta.seed);
 G.state.switchDimension(s,'underground');
 const m=s.undergroundWorldMeta;
 s.player.x=m.king.x;s.player.y=m.king.y;
 q.updateUndergroundQuest(s,1/60);
 assert.ok(m.saplingGiven);
 const slot=s.player.hotbar.findIndex(e=>e.id===I.GREAT_TREE_SAPLING);
 assert.ok(slot>=0);
 s.player.selectedSlot=slot;
 let x=m.garden.centerX;
 while(x<m.garden.x1&&!(s.world[s.surfaceAt[x]-1][x]===B.AIR&&[B.GRASS,B.DIRT].includes(s.world[s.surfaceAt[x]][x])))x++;
 const y=s.surfaceAt[x]-1;
 s.player.x=(x-5)*16;s.player.y=(y-1)*16;
 assert.ok(q.tryPlantGreatTreeSapling(s,x,y));
 for(let i=0;i<700;i++)q.updateUndergroundQuest(s,1/60);
 const gate=m.endEntrance;
 assert.equal(G.world.getBlock(s,gate.tx,gate.ty,1),B.END_GATE);
 s.player.x=(gate.tx-3)*16;s.player.y=(gate.ty-1)*16;
 assert.ok(G.portalSystem.useNearbyPortal(s));
 assert.equal(s.activeDimension,'end');
 const e=s.endWorldMeta;
 s.player.y=e.summit.lockY*16;
 G.evilTrunkEntity.updateEvilTrunk(s,1/60);
 assert.equal(s.player.y,e.spawnY*16);
 while(s.evilTrunk.hp>0)G.evilTrunkEntity.hitEvilTrunk(s);
 G.evilTrunkEntity.updateEvilTrunk(s,1/60);
 assert.ok(e.bossDefeated);
 const {tx,ty}=e.artifactChest;
 assert.equal(G.world.getBlock(s,tx,ty,1),B.CHEST);
 const chest=G.chestSystem.getChestAt(s,tx,ty);
 assert.equal(chest.slots[0].id,I.FOUR_ELEMENTS_ARTIFACT);
 G.inventory.addToInventory(s,chest.slots[0].id,1);
 G.inventory.removeFromSlot(chest.slots[0],1);
 G.endQuestSystem.updateEndQuest(s,1/60);
 assert.ok(e.elementalPortalSpawned);
 assert.equal(G.world.getBlock(s,e.elementalPortal.tx,e.elementalPortal.ty,1),B.ELEMENTAL_RETURN_PORTAL,JSON.stringify([e.elementalPortal,G.layers.at(s,e.elementalPortal.tx,e.elementalPortal.ty),s.world[e.elementalPortal.ty][e.elementalPortal.tx]]));
 // Reproduce a 3.2.0.0 save where the exit inherited the layer of the leaves.
 s.blockLayers[e.elementalPortal.tx+','+e.elementalPortal.ty]=3;
 assert.ok(G.saveSystem.saveWorld(s));
 s=G.saveSystem.loadWorld(meta.id);
 G.endQuestSystem.updateEndQuest(s,1/60);
 assert.equal(s.activeDimension,'end');
 const portal=s.endWorldMeta.elementalPortal;
 assert.equal(G.world.getBlock(s,portal.tx,portal.ty,1),B.ELEMENTAL_RETURN_PORTAL);
 s.player.x=portal.tx*16;s.player.y=portal.ty*16;
 G.portalSystem.updatePortals(s,2);
 assert.ok(s.endingScene.active);
 G.endQuestSystem.updateEndQuest(s,s.endingScene.totalSeconds+1);
 assert.equal(s.activeDimension,'overworld');
 assert.ok(G.endQuestSystem.hasFourElementsArtifact(s));
});

test('Семь пиратов дожидаются игрока у корабля и плывут за ним',()=>{
 const meta=G.saveSystem.createWorldMeta({seed:'pirates',mode:'survival'});
 const s=G.state.createGameState(meta);
 s.dimensions.water=G.generation.generateWaterDimensionBundle(meta,meta.seed);
 G.state.switchDimension(s,'water');
 const crew=s.zombies.filter(z=>z.pirate);
 assert.equal(crew.length,7);
 const tick=n=>G.layers.withLayer(s,1,()=>{
   for(let i=0;i<n;i++)G.zombiesEntity.updateZombies(s,1/30);
 });
 for(const time of [0,G.constants.DAY+G.constants.SUNSET+10]){
   s.cycleTime=time;
   tick(450);
   assert.equal(s.zombies.length,7);
   assert.ok(crew.every(z=>z.hp===4&&z.inWater));
 }
 const guard=crew[0];
 s.player.x=guard.x;
 s.player.y=guard.y-80;
 const y=guard.y;
 tick(8);
 assert.ok(guard.y<y);
 guard.hp=0;
 tick(1);
 assert.equal(s.zombies.length,6);
});

test('Карта ведёт до открытия пиратского сундука даже при смене инструмента',()=>{
 const s=G.state.createGameState({mode:'survival'});
 s.activeDimension='water';
 const treasure={tx:184,ty:125,visited:false};
 s.waterWorldMeta={pirateTreasure:treasure};
 G.chestSystem.ensureChestAt(s,184,125);
 G.chestSystem.ensureChestAt(s,127,60);
 s.player.hotbar[0]=G.inventory.createItemStack(G.items.ITEM.TREASURE_MAP,1);
 s.player.selectedSlot=0;
 const tick=()=>G.chestSystem.updatePirateCompass(s);
 tick();
 assert.equal(s.pause.activeCompassTarget,'pirate_treasure');
 s.player.selectedSlot=1;
 tick();
 G.crafting.openChest(s,127,60);
 assert.equal(treasure.visited,false);
 assert.equal(s.pause.activeCompassTarget,'pirate_treasure');
 G.crafting.openChest(s,184,125);
 assert.ok(treasure.visited);
 s.player.selectedSlot=0;
 tick();
 assert.equal(s.pause.activeCompassTarget,null);
});

test('Запасное место для структуры на узкой карте не выходит за границы мира',()=>{
 const seed='iw-9';
 const s=G.state.createGameState({seed,id:seed,width:1680,worldType:'normal',mode:'survival',interworld:true,landscape3d:true});
 G.random.withSeed(seed,()=>G.generation.generateWorld(s));
 assert.ok(s.world.every(row=>row.length===1680));
 for(const structure of [s.waterWell,s.firePyramid]){
  assert.ok(structure.centerX>0&&structure.centerX<1680);
 }
});
