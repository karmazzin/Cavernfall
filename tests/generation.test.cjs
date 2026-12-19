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

const {G}=game(),B=G.blocks.BLOCK;
const phases=[1,2,3,4,5,6,7,8];
function generate(name,seed){
  const meta=G.saveSystem.createWorldMeta({seed});
  const seen=[];
  G.generation.onPhase=n=>seen.push(n);
  const s=G.state.createGameState(meta);
  if(name==='overworld')G.random.withSeed(seed,()=>G.generation.generateWorld(s));
  else {
    const bundle=G.generation['generate'+name[0].toUpperCase()+name.slice(1)+'DimensionBundle'](meta,seed);
    G.state.applyDimensionState(s,bundle);
  }
  delete G.generation.onPhase;
  const width=name==='overworld'?3360:1680;
  assert.equal(G.constants.WORLD_W,width);
  assert.ok(s.world.every(row=>row.length===width));
  assert.deepEqual(seen,phases,name);
  return s;
}
test('World settings and assistant explain the new generator',()=>{
  assert.equal(G.saveSystem.createWorldMeta({}).newGeneration,true);
  assert.equal(G.saveSystem.createWorldMeta({newGeneration:false}).newGeneration,false);
  assert.equal(G.state.createGameState({}).worldMeta.newGeneration,false);
  for(const [q,a] of [['Как отключить новую генерацию','галочку'],['Когда создаются измерения','первом переходе'],
    ['Что означают фазы генерации','Восемь'],['Где найти подводные пещеры','гроты'],['Как попасть в деревню','башни']])
    assert.ok(G.gameAssistant.answerQuestion(q).includes(a),q);
});
for(const seed of ['gate4','gate6','gate10'])test('Clear approaches and separate plots '+seed,()=>{
  const s=generate('overworld',seed);
  assert.ok(s.waterWell && s.firePyramid);
  assert.ok(s.humanSettlements.villages.length);
  const base=s.cavesMountains.baseBiomes;
  const deserts=[];
  for(let x=0;x<base.length;){
    let end=x+1;
    while(end<base.length && base[end]===base[x]) end++;
    if(base[x]==='desert'){
      assert.ok(end-x>=50);
      deserts.push(x);
    }
    x=end;
  }
  assert.ok(deserts.length>=1);
  if(seed==='gate4') assert.ok(deserts.length>2, 'deserts are not capped at two');
  let bank=-Infinity;
  for(let x=0;x<s.biomeAt.length;x++){
    if(s.biomeAt[x]!=='lake') continue;
    assert.ok(x-bank-1>=100);
    while(s.biomeAt[x+1]==='lake')x++;
    bank=x;
  }
  const plots=[s.waterWell.bounds,s.firePyramid.bounds];
  for(const v of s.humanSettlements.villages){
    const y=v.towers[0].groundY;
    plots.push({x0:v.bounds.x0-3,x1:v.field.x+v.field.width});
    for(let x=v.bounds.x0-3;x<=v.bounds.x1+2;x++){
      for(const ty of [y-1,y-2]){
        const id=G.world.getBlock(s,x,ty,1);
        assert.ok(id===B.DOOR || (!G.world.blockSolid(id)&&id!==B.WATER&&id!==B.LAVA),[x,ty,id]);
      }
    }
  }
  plots.sort((a,b)=>a.x0-b.x0);
  for(let i=1;i<plots.length;i++)assert.ok(plots[i].x0>plots[i-1].x1+1);
});
for(const name of ['water','air','fire','underground','end'])test(name+' varies by seed and reproduces terrain',()=>{
  const s=generate(name,'gate4');
  const signature=s=>require('crypto').createHash('sha256').update(JSON.stringify(s.world)).digest('hex');
  const hash=signature(s);
  assert.notEqual(hash,signature(generate(name,'gate6')));
  assert.equal(hash,signature(generate(name,'gate4')));
  if(name==='water'){
    const depths=Array.from({length:550},(_,i)=>s.world.findIndex(row=>row[230+i]===B.SAND||row[230+i]===B.STONE));
    assert.ok(Math.max(...depths)-Math.min(...depths)>20);
  }
});

test('Only the first player visit generates a dimension, including after reload',async()=>{
  const s=generate('overworld','gate4');
  G.state.ensureDimensions(s);
  const x=3300,y=16;
  G.world.setBlock(s,x,y,B.WATER_DIMENSION_PORTAL);
  s.animals.push({x:x*16,y:y*16,w:12,h:10});
  G.portalSystem.updatePortals(s,1/60);
  assert.equal(s.dimensions.water,null);
  let jobs=0;
  G.loading={run:async(meta,name,generate)=>{
    assert.equal(name,'water');
    jobs++;
    return generate();
  }};
  try {
    s.player.x=x*16;
    s.player.y=y*16;
    G.portalSystem.updatePortals(s,1/60);
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(s.activeDimension,'water');
    G.world.setBlock(s,42,18,B.PLANK);
    delete s.player.arrivalPortal;
    G.portalSystem.updatePortals(s,2);
    assert.equal(s.activeDimension,'overworld');
    assert.equal(G.constants.WORLD_W,3360);
    assert.ok(s.player.x>3200*G.constants.TILE);
    assert.ok(await G.saveSystem.saveWorld(s));
    const loaded=await G.saveSystem.loadWorld(s.worldMeta.id);
    assert.equal(loaded.worldMeta.newGeneration,true);
    delete loaded.player.arrivalPortal;
    G.portalSystem.updatePortals(loaded,2);
    assert.equal(loaded.activeDimension,'water');
    assert.equal(G.constants.WORLD_W,1680);
    assert.equal(G.world.getBlock(loaded,42,18),B.PLANK);
    assert.equal(jobs,1);
  } finally {delete G.loading;}
});

test('Seed oasis2 has two contained surface lakes east of spawn',()=>{
  const s=generate('overworld','oasis2');
  const spawn=(s.player.x+s.player.w/2)/G.constants.TILE;
  const lakes=[[1833,1843,B.LAVA,4,30],[1989,2005,B.WATER,5,29]];
  assert.equal(lakes[0][0]-spawn,153);
  assert.equal(lakes[1][0]-lakes[0][1]-1,145);
  for(const [left,right,id,depth,y] of lakes){
    for(const bank of [left-1,right+1])assert.ok(s.surfaceAt[bank]<y);
    assert.equal(s.surfaceAt[(left+right)/2],y+depth);
    for(let x=left;x<=right;x++){
      assert.ok(s.surfaceAt[x]>y);
      assert.equal(G.world.getBlock(s,x,y-1,1),B.AIR);
      for(let j=y;j<s.surfaceAt[x];j++){
        assert.equal(G.world.getBlock(s,x,j,1),id);
        for(const [dx,dy] of [[-1,0],[1,0],[0,1]]){
          const adjacent=G.world.getBlock(s,x+dx,j+dy,1);
          assert.ok(adjacent===id||G.world.blockSolid(adjacent),[x,j,dx,dy]);
        }
      }
    }
  }
  const section=()=>s.world.slice(25,37).map(row=>row.slice(1831,2008));
  const before=section();
  for(let i=0;i<24;i++) G.fluids.updateFluids(s);
  assert.deepEqual(section(),before);
  assert.match(G.gameAssistant.answerQuestion('Где найти рядом озёра воды и лавы?'),/сидом oasis2.*вправо.*153.*углублениях/);
});

test('assistant explains the second phase, desert distribution and lake spacing',()=>{
  assert.match(G.gameAssistant.answerQuestion('Что означают фазы генерации'), /50 блоков/);
  assert.match(G.gameAssistant.answerQuestion('Почему пустыня такая большая'), /Лимита на число пустынь нет/);
  assert.match(G.gameAssistant.answerQuestion('Как появляются озёра и пляжи'), /100 блоков/);
});

test('phase two gathers separated short runs without swallowing a 50-block biome',()=>{
  let start=0;
  const markers=[['desert',26],['forest',50],['desert',24],['plains',110],['desert',49],['forest',70]]
    .map(([biome,width])=>({biome,start,end:(start+=width)-1}));
  const bands=G.generation.consolidateBands(markers);
  assert.deepEqual(Array.from(bands,b=>[b.biome,b.end-b.start+1]),
    [['forest',50],['plains',110],['desert',99],['forest',70]]);
  assert.equal(bands.at(-1).end,start-1);
});

test('lake planning separates lava and water and reserves dry shores over 100 seeds',()=>{
  const state=G.state.createGameState(G.saveSystem.createWorldMeta({seed:'spacing'}));
  const spawn=state.biomeAt.length/2;
  for(let i=0;i<100;i++){
    const blocked=new Set();
    const sites=G.random.withSeed('spacing-'+i,()=>G.generation.planSurfaceBasins(state,blocked));
    assert.ok(sites.some(b=>b.fluid===B.LAVA));
    assert.ok(sites.some(b=>b.fluid===B.WATER));
    for(const a of sites){
      assert.ok(Math.abs(spawn-a.center)>=a.radius+(a.fluid===B.LAVA?60:14));
      assert.ok(blocked.has(a.left-3)&&blocked.has(a.right+3));
      for(const b of sites){
        if(b.center<=a.center)continue;
        const minimum=a.fluid!==b.fluid ? 65 : a.fluid===B.WATER ? 100 : 360;
        assert.ok(b.left-a.right+1>=minimum);
      }
    }
  }
});
