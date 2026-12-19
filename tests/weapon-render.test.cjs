const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
function game() {
  const context = vm.createContext({
    window: {}, document: { getElementById: () => null }, console,
    localStorage: { getItem: () => null, setItem() {} },
  });
  for (const [,file] of fs.readFileSync('index.html','utf8').matchAll(/src="\.\/(src\/[^" ]+\.js)"/g)) {
    if (file === 'src/app/menuUi.js') break;
    vm.runInContext(fs.readFileSync(file,'utf8'),context,{filename:file});
  }
  return context.window.MC2D;
}

test('one held weapon follows the aim and returns to rest without rendering a second icon',()=>{
 const G=game(), I=G.items.ITEM;
 for(const enabled of [true,false]){
  G.graphics.set(enabled);
  for(const id of [I.SPEAR,I.BOW]){
   const s=G.state.createGameState({mode:'survival'});
   s.player.hotbar[0]=G.inventory.createItemStack(id);
   s.player.selectedSlot=0;
   const pixels=[];
   const ctx=new Proxy({fillRect(...args){pixels.push(args);}}, {get:(o,k)=>o[k]??(()=>{})});
   G.itemRenderer.drawItem=()=>assert.fail('duplicate inventory icon');
   const draw=t=>{
     pixels.length=0;
     G.entityRenderer.drawPlayer(ctx,s,{x:s.player.x,y:s.player.y},t);
     assert.ok(pixels.length>30 && pixels.flat().every(Number.isFinite));
     return pixels.map(([x,y])=>[x,y]);
   };
   const idle=draw(0);
   s.aim={id,dx:1,dy:0,power:.01};
   const first=draw(.016);
   s.aim.power=1;
   const raised=draw(.21);
   assert.notDeepEqual(first,idle);
   assert.notDeepEqual(first,raised);
   if(id===I.SPEAR){
    assert.ok(Math.max(...raised.map(([x])=>x))>44);
    s.aim.dx=-1;
    assert.ok(Math.min(...draw(.23).map(([x])=>x))<-32);
    s.spearStrike={dx:-1,dy:0};
    s.thrustCd=.27;
    assert.ok(Math.min(...draw(.25).map(([x])=>x))<-36);
    s.thrustCd=0;
   } else {
    assert.equal(G.pastArt.weaponPose(s,id,.21).nocked,false);
    G.inventory.addItem(s,I.ARROW,1);
    assert.ok(G.pastArt.weaponPose(s,id,.22).nocked);
    assert.notDeepEqual(draw(.22),raised);
    assert.equal(G.inventory.countItem(s,I.ARROW),1);
   }
   const before=JSON.stringify(s.aim);
   pixels.length=0;
   G.pastArt.effects(ctx,s,{x:0,y:0},.26);
   assert.equal(pixels.length,0);
   assert.equal(JSON.stringify(s.aim),before);
   delete s.aim;
   const released=draw(.28);
   assert.notDeepEqual(released,raised);
   assert.equal(G.pastArt.weaponPose(s,I.STICK,.3),null);
  }
 }
});
