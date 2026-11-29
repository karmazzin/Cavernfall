const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
function setup(){
  const storage=new Map();
  const c=vm.createContext({window:{},document:{getElementById:()=>null},console,
    localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}});
  for(const [,f] of fs.readFileSync('index.html','utf8').matchAll(/src="\.\/(src\/[^" ]+\.js)"/g)){
    if(f==='src/app/menuUi.js')break;
    vm.runInContext(fs.readFileSync(f,'utf8'),c,{filename:f});
  }
  const G=c.window.MC2D,s=G.state.createGameState({id:'doors'}),B=G.blocks.BLOCK;
  s.player.x=128;s.player.y=144;s.player.hotbar[0]={id:B.DOOR,count:3};s.player.selectedSlot=0;
  G.world.setBlock(s,10,11,B.STONE);
  return {G,s,B,storage};
}
function click(G,s,x,y,button=0,dt=0.01,keys=[]){
  const input={keys:new Set(keys),mouse:{x:(x*16+8)*G.constants.VIEW_ZOOM,y:(y*16+8)*G.constants.VIEW_ZOOM,button,down:true,justPressed:true}};
  G.interaction.handleMouse(s,input,{x:0,y:0},dt);
  return input;
}
test('placing one item creates a closed two-block door',()=>{
  const {G,s,B}=setup();click(G,s,10,10);
  assert.equal(G.world.getBlock(s,10,9),B.DOOR);
  assert.equal(s.player.hotbar[0].count,2);
  assert.equal(G.world.isSolidAtPixel(s,168,152),true);
  assert.equal(G.world.isSolidAtPixel(s,168,168),true);
  assert.equal(G.doorSystem.getDoorAt(s,10,9).upper,true);
});
test('door placement rejects missing support, obstructed headroom, overlap and world edge without consuming items',()=>{
  for(const obstruction of ['support','headroom','player','edge','other-layer']){
    const {G,s,B}=setup();let y=10;
    if(obstruction==='support')G.world.setBlock(s,10,11,B.AIR);
    if(obstruction==='headroom')G.world.setBlock(s,10,9,B.STONE);
    if(obstruction==='other-layer')G.world.setBlock(s,10,9,B.STONE,2);
    if(obstruction==='player')Object.assign(s.player,{x:160,y:130});
    if(obstruction==='edge'){y=0;G.world.setBlock(s,10,1,B.STONE);s.player.y=0;}
    click(G,s,10,y);
    assert.equal(G.world.getBlock(s,10,y),B.AIR,obstruction);
    assert.equal(s.player.hotbar[0].count,3,obstruction);
  }
});
test('a door can also be placed with right click without dropping its item',()=>{
  const {G,s,B}=setup();click(G,s,10,10,2);
  assert.equal(G.world.getBlock(s,10,9),B.DOOR);
  assert.equal(s.player.hotbar[0].count,2);assert.equal(s.foods.length,0);
});
test('E ignores doors on other layers and never targets stale metadata',()=>{
  const {G,s,B}=setup();
  G.doorSystem.placeDoor(s,10,10,{open:false,layer:2});
  assert.equal(G.interaction.useNearbyDoor(s),false);
  assert.equal(s.doors['10,10'].open,false);
});
test('right click toggles both halves once without throwing the held item; E also toggles',()=>{
  const {G,s,B}=setup();G.doorSystem.placeDoor(s,10,10,{open:false});
  const input=click(G,s,10,9,2);
  assert.equal(G.world.isSolidAtPixel(s,168,152),false);
  assert.equal(G.world.isSolidAtPixel(s,168,168),false);
  assert.equal(s.player.hotbar[0].count,3);assert.equal(s.foods.length,0);
  G.interaction.handleMouse(s,input,{x:0,y:0},0.1);
  assert.equal(s.doors['10,10'].open,true);
  assert.equal(G.interaction.useNearbyDoor(s,input,{x:0,y:0}),true);
  assert.equal(s.doors['10,9'].open,false);
});
test('left click mines either half and returns exactly one door',()=>{
  for(const y of [9,10]){
    const {G,s,B}=setup();G.doorSystem.placeDoor(s,10,10,{open:false});
    click(G,s,10,y,0,0.01);
    assert.equal(s.doors['10,10'].open,false);
    assert.ok(s.breaking);
    click(G,s,10,y,0,2);
    assert.equal(G.world.getBlock(s,10,9),B.AIR);assert.equal(G.world.getBlock(s,10,10),B.AIR);
    assert.equal(s.player.hotbar[0].count,4);assert.equal(Object.keys(s.doors).length,0);
  }
});
test('removing the support drops one item and removes both halves',()=>{
  const {G,s,B}=setup();G.doorSystem.placeDoor(s,10,10,{open:false});
  G.world.setBlock(s,10,11,B.AIR);
  assert.equal(G.world.getBlock(s,10,9),B.AIR);assert.equal(G.world.getBlock(s,10,10),B.AIR);
  assert.equal(s.foods.length,1);assert.equal(s.foods[0].itemId,B.DOOR);assert.equal(s.foods[0].amount,1);
});
test('saved doors still toggle and break as one object after loading',()=>{
  const {G,s,B}=setup();G.doorSystem.placeDoor(s,10,10,{open:false});
  assert.equal(G.saveSystem.saveWorld(s),true);
  const loaded=G.saveSystem.loadWorld('doors');assert.ok(loaded);
  G.doorSystem.toggleDoor(loaded,10,9);
  assert.equal(loaded.doors['10,10'].open,true);
  G.doorSystem.removeDoorAt(loaded,10,9);
  assert.equal(G.world.getBlock(loaded,10,10),B.AIR);
});
test('legacy saved doors recover their paired halves',()=>{
  const {G,s,B,storage}=setup();G.doorSystem.placeDoor(s,10,10,{open:false});
  for(const key of ['10,9','10,10'])s.doors[key]={open:false,ownerSettlementId:'village',tower:true};
  storage.set('cavernfall-world-doors',JSON.stringify(s));
  const loaded=G.saveSystem.loadWorld('doors');assert.ok(loaded);
  G.doorSystem.toggleDoor(loaded,10,9);
  assert.equal(loaded.doors['10,10'].open,true);
  assert.equal(loaded.doors['10,9'].ownerSettlementId,'village');
});
test('legacy door linkage is also recovered when entering a saved alternate dimension',()=>{
  const {G,s,B,storage}=setup();
  const other=G.state.createGameState();G.doorSystem.placeDoor(other,10,10,{open:false});
  for(const key of ['10,9','10,10'])other.doors[key]={open:false};
  s.dimensions.water=G.state.captureDimensionState(other);
  storage.set('cavernfall-world-doors',JSON.stringify(s));
  const loaded=G.saveSystem.loadWorld('doors');assert.ok(loaded);
  assert.equal(G.state.switchDimension(loaded,'water'),true);
  G.doorSystem.toggleDoor(loaded,10,9);
  assert.equal(loaded.doors['10,10'].open,true);
  G.doorSystem.removeDoorAt(loaded,10,9);
  assert.equal(G.world.getBlock(loaded,10,10),B.AIR);
});
