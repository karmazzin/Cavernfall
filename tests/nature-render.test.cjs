const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
function setup(){
 const context=vm.createContext({window:{},document:{getElementById:()=>null},console});
 for(const [,file]of fs.readFileSync('index.html','utf8').matchAll(/src="\.\/(src\/[^" ]+\.js)"/g)){
  if(file==='src/app/menuUi.js')break;vm.runInContext(fs.readFileSync(file,'utf8'),context,{filename:file});
 }
 return context.window.MC2D;
}
function draw(G,name,growth=0){
 const rects=[];const ctx={fillStyle:null,fillRect(x,y,w,h){rects.push([x,y,w,h,this.fillStyle]);}};
 G.worldRenderer.drawBlock(ctx,G.blocks.BLOCK[name],0,0,0,growth);return rects;
}
test('small wetland and jungle plants retain transparent space around their silhouettes',()=>{
 const G=setup();
 for(const name of ['REED','LILY','VINE','FERN','BERRY_BUSH','BERRY_BUSH_RIPE']){
  const pixels=new Set();
  for(const [x,y,w,h]of draw(G,name))for(let xx=x;xx<x+w;xx++)for(let yy=y;yy<y+h;yy++)pixels.add(`${xx},${yy}`);
  assert.ok(pixels.size<256,`${name} must not be an opaque tile`);
 }
});
test('new materials have textures and distinct species colors; ripe berries add fruit',()=>{
 const G=setup();
 for(const name of ['WILLOW_WOOD','MANGROVE_WOOD','JUNGLE_WOOD','WILLOW_LEAF','MANGROVE_LEAF','JUNGLE_LEAF','PODZOL','MUD','PUMPKIN','CARVING_BENCH']){
  assert.ok(new Set(draw(G,name).map(r=>r[4])).size>=3,`${name} needs texture`);
 }
 assert.ok(draw(G,'BERRY_BUSH_RIPE').length>draw(G,'BERRY_BUSH').length);
});
test('pumpkin farmland renders four distinct growth stages above tilled soil',()=>{
 const G=setup(),stages=[0,30,60,90].map(age=>draw(G,'PUMPKIN_FARMLAND',age));
 assert.equal(new Set(stages.map(r=>JSON.stringify(r))).size,4);
 for(const rects of stages)assert.ok(rects.some(r=>r[1]<0),'crop rises above soil');
});
module.exports={setup,draw};
