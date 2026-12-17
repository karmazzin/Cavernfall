// Run from project root with @napi-rs/canvas available. Pipe RGBA into ffmpeg at 24 fps.
const {createCanvas}=require('@napi-rs/canvas');
const fs=require('node:fs'),vm=require('node:vm');
const env=vm.createContext({window:{},document:{getElementById:()=>null,createElement:()=>createCanvas(16,16)},localStorage:{getItem:()=>null},console});
for(const [,file] of fs.readFileSync('index.html','utf8').matchAll(/src="\.\/(src\/[^" ]+\.js)"/g)){
  if(file==='src/app/menuUi.js')break;
  vm.runInContext(fs.readFileSync(file,'utf8'),env,{filename:file});
}
const G=env.window.MC2D,B=G.blocks.BLOCK,s=G.state.createGameState({}),camera={x:0,y:0};
const canvas=createCanvas(384,144),ctx=canvas.getContext('2d');
const tile=(id,x,y)=>G.worldRenderer.drawBlock(ctx,id,x*16,y*16);
Object.assign(s.player,{y:112-24,vx:110,facing:1,onGround:true});
for(let frame=0;frame<120;frame++)G.random.withSeed('chase',()=>{
  const t=frame/24,x=4*frame-18;
  const sky=ctx.createLinearGradient(0,0,0,112);
  sky.addColorStop(0,'#283458'); sky.addColorStop(.65,'#d27968'); sky.addColorStop(1,'#ffcb83');
  ctx.fillStyle=sky;ctx.fillRect(0,0,384,144);
  ctx.fillStyle='#ffdc96';ctx.fillRect(298,35,22,22);
  for(let i=0;i<96;i++){
    ctx.fillStyle='#635778';ctx.fillRect(i*4,68+Math.round(11*Math.sin(i/6)+5*Math.sin(i/2)),4,80);
    ctx.fillStyle='#34415a';ctx.fillRect(i*4,84+Math.round(11*Math.sin(i/7)),4,80);
  }
  for(const i of [1,5,19,23]){
    for(let j=3;j<7;j++)tile(B.WOOD,i,j);
    for(let j=-2;j<=2;j++)for(let k=-1;k<=1;k++)if(Math.abs(j)+Math.abs(k)<3)tile(B.LEAF,i+j,3+k);
  }
  for(let i=0;i<24;i++){tile(B.GRASS,i,7);tile(B.DIRT,i,8);}
  ctx.fillStyle='#191626';ctx.fillRect(112,64,160,48);
  for(const i of [7,16])tile(B.TORCH,i,5);
  s.player.x=x;
  G.entityRenderer.drawPlayer(ctx,s,camera,t);
  G.entityRenderer.drawZombie(ctx,{x:x-60,y:88,w:12,h:24,vx:100,dir:1,onGround:true},camera,t);
  for(let i=7;i<=16;i++){
    const top=[4,3,2,2,1,1,2,2,3,4][i-7];
    for(let j=top;j<=(i>=10&&i<=13?6:4);j++)tile(j===top?B.GRASS:j===top+1?B.DIRT:B.STONE,i,j);
  }
  process.stdout.write(Buffer.from(ctx.getImageData(0,0,384,144).data));
});
