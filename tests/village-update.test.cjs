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

for (const worldType of ['normal','infinite_village']) test(worldType+' has clear plots and walkable roads',()=>{
  const {G}=game(),B=G.blocks.BLOCK;
  const s=G.state.createGameState({worldType,singleBiome:'plains',mode:'survival'});
  G.random.withSeed('review',()=>G.generation.generateWorld(s));
  assert.ok(s.humanSettlements.villages.length);
  for(const v of s.humanSettlements.villages){
    const y=v.towers[0].groundY;
    const floors=new Set();
    for(const h of v.houses){
      for(let x=h.x0;x<=h.x1;x++){
        assert.ok(!floors.has(x));floors.add(x);
      }
      assert.equal(G.world.getBlock(s,h.bedX,h.bedY,2),B.PILLOW);
      if(h.profession==='smith'){
        for(const x of [h.x+3,h.x+4]){
          assert.equal(G.world.getBlock(s,x,y-1,2),B.FURNACE);
          assert.ok(G.furnaceSystem.getFurnaceAt(s,x,y-1));
        }
      }
    }
    for(let x=v.bounds.x0;x<=v.bounds.x1;x++){
      assert.equal(G.world.getBlock(s,x,y,1),floors.has(x)?B.PLANK:B.PATH);
      for(const ty of [y-1,y-2]){
        assert.equal(G.world.isSolidAtPixel(s,x*16+8,ty*16+8,s.player),false);
        assert.ok(!G.blocks.FLOWERS.has(s.world[ty][x]));
      }
    }
  }
  if(worldType!=='infinite_village')return;
  const v=s.humanSettlements.villages[0], y=v.towers[0].groundY;
  const input={keys:new Set(),mouse:{x:0,y:0}};
  const x=v.entrances[0];
  Object.assign(s.player,{x:x*16+2,y:y*16-s.player.h-0.01});
  const move=(key,n)=>{
    input.keys=new Set([key]);
    for(let i=0;i<n;i++)G.layers.withLayer(s,1,()=>G.playerEntity.updatePlayer(s,input,1/60));
  };
  move('KeyS',20);
  assert.ok(s.player.y>y*16,'descends through the path');
  move('KeyW',20);
  assert.ok(s.player.y+s.player.h<=y*16+1,'climbs back to the street');
  const farm=v.houses.find(h=>h.profession==='farmer');
  s.player.x=farm.x*16;
  const Z=G.constants.VIEW_ZOOM;
  G.interaction.handleMouse(s,{keys:new Set(),mouse:{x:(farm.x+2.5)*16*Z,y:(y-0.5)*16*Z,justPressed:true,down:true,button:0}},{x:0,y:0},0.1);
  assert.ok(G.crafting.getActiveChest(s));
  G.crafting.closeCrafting(s);
  assert.ok(G.interaction.findUsablePillow(s));
  s.cycleTime=G.constants.DAY+G.constants.SUNSET+1;
  for(let i=0;i<240;i++)G.humansEntity.updateHumans(s,1/60);
  for(const h of v.houses){
    const npc=s.humans.find(n=>n.homeId===h.id);
    assert.ok(npc);
    if(h.role==='guard')assert.ok(npc.y<(y-10)*16,'on watch '+npc.y);
    else assert.ok(npc.sleeping,h.id);
  }
});

test('each profession and dwarves buy and sell atomically via desktop and touch controls',()=>{
  const {G}=game(),inv=G.inventory,I=G.items.ITEM,B=G.blocks.BLOCK,cr=G.crafting;
  const s=G.state.createGameState({mode:'survival'});
  s.humanSettlements.villages=[{id:'v',houses:[]}];
  s.dwarfColony.settlements=[{id:'d'}];
  const npc={x:s.player.x+8,y:s.player.y,role:'villager',id:'chosen',villageId:'v',settlementId:'d'};
  const closer={...npc,id:'closer',x:s.player.x,profession:'merchant'};
  for(const profession of [...Object.keys(G.tradeSystem.HUMAN_OFFERS),'dwarf']){
    npc.profession=profession;
    const dwarf=profession==='dwarf';
    s.humans=dwarf?[]:[npc,closer];s.dwarves=dwarf?[npc,closer]:[];
    if(dwarf)cr.openTrade(s,'d',npc.id);else cr.openHumanTrade(s,npc.id);
    const tr=dwarf?cr.getActiveTrader(s):cr.getActiveHumanTrader(s);
    assert.equal((tr.dwarf||tr.human).id,npc.id);
    const offers=G.tradeSystem.getTraderOffers(tr);
    for(const canvas of [{width:1280,height:800},{width:390,height:844},{width:844,height:390}]){
      const layout=cr.getCraftingLayout(canvas,s),rows=cr.tradeRows(layout,offers);
      for(const [i,offer] of offers.entries()){
        if(offer.sheepCount)continue;
        const r=rows[i];
        const click=()=>cr.handleCraftingPointer(s,{mouse:{x:r.x+r.w/2,y:r.y+r.h/2,justPressed:true,button:0}},canvas);
        const slots=inv.getStorageSlots(s);
        for(const slot of slots)inv.copySlot(slot,inv.createSlot());
        click();assert.equal(inv.countItem(s,offer.rewardId),0);
        inv.addToInventory(s,offer.costId,offer.cost);
        click();assert.equal(inv.countItem(s,offer.costId),0,profession+' '+offer.id);
        assert.equal(inv.countItem(s,offer.rewardId),offer.rewardCount);
        for(const slot of slots)inv.copySlot(slot,inv.createItemStack(B.BEDROCK,1));
        inv.copySlot(slots[0],inv.createItemStack(offer.costId,offer.cost+1));
        if(offer.rewardCount>1)inv.copySlot(slots[1],inv.createItemStack(offer.rewardId,inv.getItemStackLimit(offer.rewardId)-1));
        const before=JSON.stringify(slots);
        click();assert.equal(JSON.stringify(slots),before);
        assert.match(s.crafting.tradeStatus,/Нет места/);
        inv.copySlot(slots[0],inv.createItemStack(offer.costId,offer.cost));
        click();assert.equal(inv.countItem(s,offer.costId),0);
      }
    }
    npc.layer=2;
    assert.equal(dwarf?cr.getActiveTrader(s):cr.getActiveHumanTrader(s),null);
    npc.layer=1;
  }
});

for (const kind of ['human','dwarf','christmas']) test(kind+' pauses only the selected trader until closing',()=>{
  const {G}=game(), cr=G.crafting;
  const s=G.state.createGameState({mode:'survival',worldType:kind==='christmas'?'christmas':'normal'});
  const dwarf=kind==='dwarf';
  const graph=dwarf?s.dwarfColony:s.humanSettlements;
  graph.nodes=[{id:'goal',x:30,y:19,kind:'work',settlementId:'v'}];
  if(dwarf)graph.settlements=[{id:'v'}];
  else if(kind==='human')graph.villages=[{id:'v',houses:[]}];
  s.world[20].fill(G.blocks.BLOCK.STONE);
  Object.assign(s.player,{x:240,y:296});
  const trader={id:'chosen',x:304,y:298,w:12,h:22,vx:48,vy:0,hp:5,dir:1,
    role:dwarf?'miner':'villager',profession:'farmer',settlementId:'v',villageId:'v',
    state:'roam',stateTimer:10,route:['goal'],routeIndex:0,attackCd:0,
    festiveWalking:true,festiveWalkTimer:10};
  const other={...trader,id:'other',x:288};
  s[dwarf?'dwarves':'humans']=[trader,other];
  const tick=dwarf?G.dwarvesEntity.updateDwarves:kind==='christmas'?G.christmas.updateMobs:G.humansEntity.updateHumans;
  if(dwarf)cr.openTrade(s,'v',trader.id);else cr.openHumanTrade(s,trader.id);
  for(let i=0;i<120;i++)tick(s,1/60);
  assert.deepEqual([trader.x,trader.y,trader.vx,trader.vy],[304,298,0,0]);
  assert.ok(other.x>288);
  assert.equal((dwarf?cr.getActiveTrader(s).dwarf:cr.getActiveHumanTrader(s).human),trader);
  cr.closeCrafting(s);
  tick(s,1/60);
  assert.ok(trader.x>304);
});
