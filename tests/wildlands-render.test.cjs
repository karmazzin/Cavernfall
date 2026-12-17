const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function fixture(){
 const rectangles=[],texts=[];
 const ctx=new Proxy({fillText:text=>texts.push(text),measureText:t=>({width:String(t).length*7}),createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}}),fillRect(...args){assert.ok(args.every(Number.isFinite),`Invalid rectangle ${args}`);rectangles.push(args);}}, {get(o,k){return k in o?o[k]:()=>{}},set(o,k,v){o[k]=v;return true;}});
 const canvas={width:1024,height:640,getContext:()=>ctx};
 const document={createElement:()=>({...canvas}),getElementById:()=>null};
 const c=vm.createContext({window:{},document,console,performance:{now:()=>1000}});
 for(const [,file]of fs.readFileSync('index.html','utf8').matchAll(/src="\.\/(src\/[^" ]+\.js)"/g)){if(file==='src/app/menuUi.js')break;vm.runInContext(fs.readFileSync(file,'utf8'),c,{filename:file});}
 return {G:c.window.MC2D,canvas,ctx,rectangles,texts};
}
test('full night renderer handles each biome, wildlife and a custom glowing pumpkin',()=>{
 const {G,canvas,ctx,rectangles,texts}=fixture();
 for(const biome of ['swamp','jungle','mixed_forest','mixed_deciduous_forest','conifer_forest']){
  const s=G.state.createGameState({worldType:'single_biome',singleBiome:biome});G.random.withSeed('render-'+biome,()=>G.generation.generateWorld(s));
  s.cycleTime=G.constants.DAY+G.constants.SUNSET+10;
  const tx=Math.floor(s.player.x/G.constants.TILE)+2,ty=Math.floor(s.player.y/G.constants.TILE);
  G.world.setBlock(s,tx,ty,G.blocks.BLOCK.JACK_O_LANTERN);s.carvedPumpkins[`${tx},${ty}`]=G.carving.createItemId(G.carving.presets.cat,true);
  const camera={x:s.player.x-250,y:Math.max(0,s.player.y-250)};
  texts.length=0;
  assert.doesNotThrow(()=>G.renderer.draw(ctx,canvas,s,camera,{keys:new Set(),mouse:{x:0,y:0,down:false}}));
  assert.ok(texts.includes(`Биом: ${G.world.biomeLabel(biome)}`),`HUD mislabeled ${biome}: ${texts.filter(t=>String(t).startsWith('Биом:'))}`);
  if(biome==='mixed_deciduous_forest')assert.ok(texts.includes('Биом: Смешанный лиственный лес'));
 }
 assert.ok(rectangles.length>1000);
});
test('HUD displays catalog labels for every biome rather than a plains fallback',()=>{
 const {G,canvas,ctx,texts}=fixture(),s=G.state.createGameState();
 s.surfaceAt.fill(30);s.player.x=20*G.constants.TILE;s.player.y=28*G.constants.TILE;
 // The existing forest clearing classification needs a tree at the sampled column.
 G.world.setBlock(s,20,29,G.blocks.BLOCK.WOOD,3);
 for(const [biome,label]of Object.entries(G.world.BIOME_LABELS)) {
  s.biomeAt.fill(biome);texts.length=0;
  G.uiRenderer.drawUI(ctx,canvas,s,{phase:'day'});
  assert.ok(texts.includes(`Биом: ${label}`),`${biome} rendered ${texts.filter(t=>String(t).startsWith('Биом:'))}`);
 }
});

 test('HUD text stays inside its panel without overlapping at desktop and phone widths',()=>{
  for(const width of [320,390,899,1024]) for(const mode of ['creative','survival','mobile']) {
   const {G,canvas,ctx,rectangles}=fixture(),s=G.state.createGameState();
   canvas.width=width;s.worldMeta.mode=mode;
   s.player.invisibilityTimer=30;s.player.rootHeartCooldown=25;
   s.surfaceAt.fill(30);s.player.x=20*G.constants.TILE;s.player.y=28*G.constants.TILE;
   s.biomeAt.fill('mixed_deciduous_forest');G.world.setBlock(s,20,29,G.blocks.BLOCK.WOOD,3);
   const boxes=[];
   ctx.fillText=(text,x,y,maxWidth)=>{
    if(y>300)return;
    const h=parseFloat(ctx.font),w=Math.min(ctx.measureText(text).width,maxWidth??Infinity);
    boxes.push({text,x,y:y-h,w,h});
   };
   G.uiRenderer.drawUI(ctx,canvas,s,{phase:'day'});
   const [px,py,pw,ph]=rectangles[0];
   assert.ok(px+pw<=width,`panel outside viewport ${width}`);
   for(const a of boxes){
    assert.ok(a.x>=px&&a.x+a.w<=px+pw&&a.y>=py&&a.y+a.h<=py+ph,`outside panel: ${a.text} at ${width}`);
    for(const b of boxes)if(a!==b)assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,`overlap: ${a.text} / ${b.text}`);
   }
  }
 });

test('Long king dialogue wraps within the screen and avoids the HUD',()=>{
 for(const width of [360,960,1280]){
  const {G,canvas,ctx,rectangles,texts}=fixture(),s=G.state.createGameState();
  canvas.width=width;
  s.ui.noticeText='Воздушный король: Возьми магнит в руку, чтобы найти портал. Верни пять потерянных ветров.';
  G.uiRenderer.drawUI(ctx,canvas,s,{phase:'day'});
  const [x,y,w,h]=rectangles.at(-1),[px,py,pw,ph]=rectangles[0];
  assert.ok(x>=0&&x+w<=width&&y+h<=canvas.height);
  assert.ok(x>=px+pw||y>=py+ph);
  assert.equal(texts.slice(texts.findIndex(t=>t.startsWith('Воздушный король'))).join(' '),s.ui.noticeText);
 }
});
