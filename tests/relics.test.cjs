const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
function game(){
 const c=vm.createContext({window:{},document:{getElementById:()=>null},console});
 for(const [,file]of fs.readFileSync('index.html','utf8').matchAll(/src="\.\/(src\/[^" ]+\.js)"/g)){
  if(file==='src/app/menuUi.js')break;vm.runInContext(fs.readFileSync(file,'utf8'),c,{filename:file});
 }
 const G=c.window.MC2D;G.audio.playHit=()=>{};return G;
}
const G=game(), {TILE:T}=G.constants, {ITEM}=G.items, {BLOCK}=G.blocks;
function fixture(id) {
  const s=G.state.createGameState();
  s.player.x=s.player.y=20*T;
  s.player.hotbar[0]=G.inventory.createItemStack(id,1);
  return s;
}
function tick(s,n,keys=[]) {
  for(let i=0;i<n;i++) G.relics.update(s,new Set(keys),0.025);
}
const mob=(x,y=20)=>({x:x*T,y:y*T,w:12,h:24,hp:30,vx:0,vy:0});
test('new sky worlds always have a separate entrance',()=>{
  for(let i=0;i<12;i++){
    const m=G.generation.generateAirDimensionBundle({},'portal-'+i).airWorldMeta;
    assert.equal(m.hiddenApartments.filter(a=>a.withPortal).length,1);
    assert.ok(m.thiefPortalApartment.tunnelX0>m.thiefRefuge.x1);
  }
});
test('old populated sky, missing portal, secondary layer, boss and return trip',()=>{
  const s=fixture(ITEM.AIR_THIEF_MAGNET);
  G.state.applyDimensionState(s,G.generation.generateAirDimensionBundle({},'old'));
  s.activeDimension='air';
  const m=s.airWorldMeta;
  m.houses.push(...m.islands.map(({centerX})=>({centerX})));
  m.hiddenApartments=[];
  m.hiddenApartmentsVisible=true;
  const update=()=>G.layers.simulate(s,()=>G.windfolkEntity.updateWindfolk(s,0.01));
  s.zombies.push({...mob(10),layer:2});
  update();
  const a=m.thiefPortalApartment, b=m.thiefRefuge;
  assert.ok(a && m.hiddenApartmentsVisible);
  for(const entry of [a,b]) G.world.setBlock(s,entry.portalX,entry.portalY,BLOCK.AIR);
  update();
  for(const entry of [a,b]) assert.equal(G.world.getBlock(s,entry.portalX,entry.portalY),BLOCK.AIR_THIEF_PORTAL);
  s.player.x=a.portalX*T;s.player.y=a.portalY*T;
  assert.ok(G.interaction.useNearbyAirThiefPortal(s));
  assert.ok(s.airThief);
  s.airThief.hp=0;
  G.airThiefEntity.updateAirThief(s,0.01);
  assert.ok(b.cleared && b.chestSpawned);
  assert.ok(G.interaction.useNearbyAirThiefPortal(s));
  assert.equal(s.player.x,a.centerX*T);
  G.interaction.useNearbyAirThiefPortal(s);
  assert.ok(!s.airThief);
});
test('cloud flight preserves magnet and winds',()=>{
  const s=fixture(ITEM.STEAM_AMULET);
  for(const id of [ITEM.AIR_THIEF_MAGNET,ITEM.LOST_WIND]) G.inventory.addToInventory(s,id,1);
  assert.ok(G.steamQuestSystem.useSteamCloud(s));
  for(const id of [ITEM.AIR_THIEF_MAGNET,ITEM.LOST_WIND]) assert.equal(G.inventory.countItem(s,id),1);
});
test('aim uses real time and waits for a new movement, cancel is free',()=>{
  const s=fixture(ITEM.EMBER_CORE), held=new Set(['KeyD']);
  G.relics.use(s,held);
  assert.ok(Math.abs(G.relics.update(s,held,0.05)-0.01)<1e-8);
  assert.ok(s.relics.aim);
  G.relics.use(s,held);
  assert.ok(!s.relics.aim && !s.player.emberCooldown);
  G.relics.use(s,held);
  tick(s,121);
  assert.ok(!s.relics && !s.player.emberCooldown);
});
test('dash is normalized, collision safe, burns enemies and cools down',()=>{
  const s=fixture(ITEM.EMBER_CORE);
  G.relics.use(s,new Set());
  tick(s,1,['KeyD']);tick(s,8,['KeyD','KeyW']);
  assert.ok(Math.abs(Math.hypot(s.player.x-20*T,s.player.y-20*T)-8*T)<0.01);
  G.relics.use(s,new Set());
  assert.ok(!s.relics.aim);
  const w=fixture(ITEM.EMBER_CORE);
  w.zombies.push(mob(22),mob(27));
  for(let y=18;y<24;y++) G.world.setBlock(w,24,y,BLOCK.STONE);
  G.relics.use(w,new Set());tick(w,10,['KeyD']);
  assert.ok(w.player.x+12<=24*T && w.player.x>22*T);
  assert.equal(w.zombies[0].hp,25);
  tick(w,40);
  assert.ok(w.zombies[0].hp<25 && w.zombies[1].hp===30);
});
test('four waves travel together to the precise click and only hit enemies on that path',()=>{
  const s=fixture(ITEM.FOUR_ELEMENTS_ARTIFACT);
  const enemy=mob(28);
  s.zombies.push(enemy,mob(34),{...mob(21),layer:2});
  s.humans.push(mob(21));
  const camera={x:170,y:111}, zoom=G.constants.VIEW_ZOOM;
  const target={x:30*T+3,y:20*T+12};
  const input={keys:new Set(),mouse:{x:(target.x-camera.x)*zoom,y:(target.y-camera.y)*zoom,button:0,justPressed:true,down:true}};
  s.zombies.push(mob(18),mob(24,23),mob(31),mob(30));
  G.interaction.handleMouse(s,input,camera,0.01);
  tick(s,1);
  const c=s.relics.combo;
  assert.equal(new Set(c.colors).size,4);
  assert.equal(c.angle,0);
  assert.equal(c.x+c.length,target.x);
  assert.equal(enemy.hp,30);
  const hits=[];
  for(let i=0;i<100;i++){
    const before=enemy.hp;
    tick(s,1);
    if(before!==enemy.hp) hits.push(before-enemy.hp);
  }
  assert.deepEqual(hits,[20]);
  assert.equal(s.zombies.pop().hp,10);
  assert.equal(enemy.x,28*T);
  assert.equal(enemy.vy,0);
  assert.equal(enemy.hp,10);
  for(const m of [s.humans[0],...s.zombies.slice(1)]) assert.equal(m.hp,30);
  assert.equal(G.combat.applyPlayerDamage(s,4,{elementalKind:'fire'}),2);
  assert.ok(s.player.elementsCooldown>42 && !s.relics);
});
test('a quick movement tap between frames launches a dash',()=>{
  const s=fixture(ITEM.EMBER_CORE);
  G.relics.use(s,new Set());
  G.relics.readDirection(s,new Set(['KeyA']));
  G.relics.readDirection(s,new Set());
  tick(s,12);
  assert.ok(Math.abs(s.player.x-12*T)<0.01);
});
test('a congested inventory can be freed and a missing magnet reclaimed',()=>{
  const s=fixture(ITEM.STEAM_AMULET);
  G.state.applyDimensionState(s,G.generation.generateAirDimensionBundle({},'king'));
  s.activeDimension='air';
  const chief=s.windfolk.find(w=>w.chief);
  s.player.x=chief.x;s.player.y=chief.y;
  for (const slot of [...s.player.hotbar,...s.player.inventory]) Object.assign(slot,{id:ITEM.STEAM_AMULET,count:1});
  const update=()=>G.windfolkEntity.updateWindfolk(s,0.01);
  update();
  assert.ok(!s.airWorldMeta.questGiven);
  s.player.hotbar[0]={id:null,count:0};
  update();
  assert.equal(G.inventory.countItem(s,ITEM.AIR_THIEF_MAGNET),1);
  G.inventory.removeItem(s,ITEM.AIR_THIEF_MAGNET,1);
  update();
  assert.equal(G.inventory.countItem(s,ITEM.AIR_THIEF_MAGNET),1);
});
test('only left click arms once even when held, and the hint follows the action',()=>{
  const s=fixture(ITEM.EMBER_CORE);
  const input={keys:new Set(),mouse:{x:200,y:200,button:2,down:true,justPressed:true}};
  const click=()=>G.interaction.handleMouse(s,input,{x:0,y:0},0.01);
  assert.match(G.relics.hint(s),/ЛКМ/);
  click();
  assert.ok(!s.relics);
  assert.equal(G.inventory.selectedItemId(s),ITEM.EMBER_CORE);
  input.mouse.button=0;
  input.mouse.justPressed=true;
  click();click();
  assert.ok(s.relics.aim);
  assert.match(G.relics.hint(s),/направление/);
  tick(s,12,['KeyD']);
  assert.ok(s.player.emberCooldown>0);
});
