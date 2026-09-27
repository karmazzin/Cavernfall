const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function game(environment) {
  const storage = new Map();
  const c = vm.createContext({ window: {}, document: { getElementById: () => null }, console,
    matchMedia: () => ({matches:false}), navigator: {},
    localStorage: { getItem: k => storage.get(k) || null, setItem: (k,v) => storage.set(k,v), removeItem: k => storage.delete(k) } });
  for (const [, f] of fs.readFileSync('index.html','utf8').matchAll(/src="\.\/(src\/[^" ]+\.js)"/g)) {
    if (f === 'src/main.js') break;
    vm.runInContext(fs.readFileSync(f,'utf8'),c,{filename:f});
  }
  if(environment)environment.context=c;
  return c.window.MC2D;
}
function generate(G, seed = 'haunted') {
  const s = G.state.createGameState({id:'horror-test',worldType:'horror',mode:'survival',seed});
  G.random.withSeed(seed, () => G.generation.generateWorld(s));
  return s;
}
test('horror is locally available year round, public October 25–31 only', () => {
  const G=game(); assert.ok(G.horror, 'horror rules exist');
  const publicSite={protocol:'https:',hostname:'example.com'};
  for (const [month,day,expected] of [[8,26,false],[9,24,false],[9,25,true],[9,31,true],[10,1,false]]) {
    assert.equal(G.horror.isAvailable(publicSite,new Date(2026,month,day)),expected);
  }
  for(const hostname of ['localhost','127.0.0.1','[::1]','192.168.1.9','10.0.0.5','172.16.1.2'])
    assert.equal(G.horror.isAvailable({protocol:'http:',hostname},new Date(2026,0,1)),true,hostname);
  for(const hostname of ['localhost.evil.com','172.32.1.2','192.168.example.com'])
    assert.equal(G.horror.isAvailable({protocol:'https:',hostname},new Date(2026,0,1)),false,hostname);
  assert.equal(G.horror.isAvailable({protocol:'file:',hostname:''},new Date(2026,0,1)),true);
});
test('horror options only allow survival/hardcore and never offer the biome normally', () => {
  const G=game(); assert.ok(G.horror);
  for(const mode of ['creative','mobile','spectator','infinite_inventory']) assert.equal(G.horror.prepareOptions({worldType:'horror',mode}).mode,'survival');
  assert.equal(G.horror.prepareOptions({worldType:'horror',mode:'hardcore',seed:'42'}).mode,'hardcore');
  assert.equal(G.horror.prepareOptions({worldType:'normal',mode:'creative'}).mode,'creative');
  assert.equal(G.world.biomeLabel('horror'),'Страшный');
  assert.ok(!G.world.getSelectableSingleBiomes().includes('horror'));
});
test('horror creation renders two modes and no type or biome picker', () => {
  const G=game(),root={classList:{toggle(){}},addEventListener(){},innerHTML:''};
  G.menuUi.createMenuUi(root,{}).render({screen:'new-world',newWorld:{name:'',seed:'',worldType:'horror',mode:'survival'}});
  assert.match(root.innerHTML,/data-menu-mode="survival"/);
  assert.match(root.innerHTML,/data-menu-mode="hardcore"/);
  assert.doesNotMatch(root.innerHTML,/data-menu-mode="(?:creative|mobile|spectator|infinite_inventory)"|data-menu-world-type|data-menu-single-biome/);
});
test('horror generation has a safe empty start, existing bench, sparse loot, dead oaks and landmarks', () => {
  const G=game(),s=generate(G),B=G.blocks.BLOCK;
  assert.ok(s.biomeAt.every(b=>b==='horror'));
  assert.ok(s.horror?.hut,'abandoned starting hut exists');
  const hut=s.horror.hut,T=G.constants.TILE;
  assert.ok(s.player.x/T>hut.x0 && s.player.x/T<hut.x1);
  assert.equal(G.world.getBlock(s,Math.floor(s.player.x/T),Math.floor(s.player.y/T)),B.AIR);
  assert.equal(G.world.getBlock(s,Math.floor(s.player.x/T),Math.floor((s.player.y+s.player.h)/T)),B.PLANK);
  assert.equal(s.world[hut.floor-1][hut.x0+2],B.CARVING_BENCH);
  const chest=s.chests[`${hut.x1-2},${hut.floor-1}`];
  assert.ok(chest); assert.ok(chest.slots.filter(x=>x.count>0).length<=4);
  assert.ok(chest.slots.every(x=>!String(G.items.getItemDefinition(x.id)?.label||'').toLowerCase().includes('меч')));
  G.horror.seedInventory(s);
  assert.ok(G.inventory.getStorageSlots(s).every(x=>!x.count));
  const ids=new Set(s.world.flat());
  for(const b of [B.WOOD,B.WATER,B.MUD,B.JACK_O_LANTERN,B.COAL_ORE,B.IRON_ORE]) assert.ok(ids.has(b),String(b));
  assert.ok(!ids.has(B.LEAF));
  assert.ok(s.horror.structures.some(x=>x.kind==='graveyard'));
  assert.ok(s.horror.structures.some(x=>x.kind==='mill'));
  assert.ok(s.horror.structures.some(x=>x.kind==='witch_hut'));
});
test('horror remains night across the cycle and survives save/reload with its inhabitants', () => {
  const G=game(),s=generate(G); assert.ok(s.horror);
  for(const cycleTime of [0,100,1000,99999]) {s.cycleTime=cycleTime;assert.equal(G.dayCycle.phaseInfo(s).phase,'night');}
  s.horrorMobs=[{kind:'witch',x:100,y:100,w:12,h:24,hp:5,layer:1}];
  assert.equal(G.saveSystem.saveWorld(s),true);
  const loaded=G.saveSystem.loadWorld(s.worldMeta.id);
  assert.ok(loaded); assert.equal(loaded.worldMeta.worldType,'horror');
  assert.equal(JSON.stringify(loaded.horror),JSON.stringify(s.horror));
  assert.equal(JSON.stringify(loaded.horrorMobs),JSON.stringify(s.horrorMobs));
  assert.equal(JSON.stringify(loaded.carvedPumpkins),JSON.stringify(s.carvedPumpkins));
  assert.equal(G.dayCycle.phaseInfo(loaded).phase,'night');
});
test('horror seed reproduces terrain and ordinary starter inventory is preserved', () => {
  const G=game(),a=generate(G,'same'),b=generate(G,'same'),c=generate(G,'different');
  assert.ok(a.horror);assert.equal(JSON.stringify(a.world),JSON.stringify(b.world));
  assert.notEqual(JSON.stringify(a.world),JSON.stringify(c.world));
  const normal=G.state.createGameState(); G.horror.seedInventory(normal);
  assert.equal(G.inventory.countItem(normal,G.blocks.BLOCK.DIRT),20);
});
function arena(G) {
  const s=G.state.createGameState({worldType:'horror',mode:'survival'}),T=G.constants.TILE;
  s.surfaceAt.fill(40);s.biomeAt.fill('horror');
  for(let x=0;x<G.constants.WORLD_W;x++)s.world[40][x]=G.blocks.BLOCK.STONE;
  s.player.x=30*T;s.player.y=40*T-s.player.h;
  s.horror={grace:0,spawnTick:0,time:0,structures:[]};return s;
}
test('skeletons and witches shoot the player, while a solid wall blocks shots',()=>{
  const G=game();assert.ok(G.horrorMobs,'new mob system exists');
  for(const kind of ['skeleton','witch']) {
    const s=arena(G),m=G.horrorMobs.create(kind,23*16,40*16-24);s.horrorMobs=[m];
    G.horrorMobs.update(s,.01);assert.equal(s.horrorShots.length,1,kind);
    for(let i=0;i<90;i++)G.horrorMobs.update(s,1/60);
    assert.ok(s.player.health<10,kind);
    const blocked=arena(G);blocked.horrorMobs=[G.horrorMobs.create(kind,23*16,40*16-24)];
    G.horrorMobs.update(blocked,.01);
    for(let y=32;y<40;y++)blocked.world[y][26]=G.blocks.BLOCK.STONE;
    for(let i=0;i<90;i++)G.horrorMobs.update(blocked,1/60);
    assert.equal(blocked.player.health,10,'projectile stopped by wall');
    assert.equal(blocked.horrorShots.length,0);
  }
});
test('decorative bats never attack and hostile mobs can be defeated in melee',()=>{
  const G=game();assert.ok(G.horrorMobs);const s=arena(G);
  const bat=G.horrorMobs.create('bat',s.player.x,s.player.y);s.horrorMobs=[bat];
  for(let i=0;i<60;i++)G.horrorMobs.update(s,1/60);
  assert.equal(s.player.health,10);assert.equal(s.horrorShots.length,0);
  const skeleton=G.horrorMobs.create('skeleton',s.player.x+24,s.player.y);s.horrorMobs.push(skeleton);
  assert.equal(G.horrorMobs.hit(s,skeleton,10),true);assert.ok(skeleton.hp<=0);
  const behind=G.horrorMobs.create('witch',s.player.x+48,s.player.y);s.horrorMobs.push(behind);
  s.world[39][32]=G.blocks.BLOCK.STONE;s.world[38][32]=G.blocks.BLOCK.STONE;
  assert.equal(G.horrorMobs.hit(s,behind,10),false);assert.equal(behind.hp,5);
});
test('grace period suppresses enemies and horror adds greater zombie pressure afterward',()=>{
  const G=game();assert.ok(G.horrorMobs);const s=arena(G);s.horror.grace=18;
  G.zombiesEntity.updateZombies(s,4);G.spidersEntity.updateSpiders(s,5);
  assert.equal(s.zombies.length+s.spiders.length,0);
  for(let i=0;i<19;i++)G.horrorMobs.update(s,1);
  assert.equal(s.horror.grace,0);
  G.zombiesEntity.updateZombies(s,2);assert.ok(s.zombies.length>0);
});
test('horror music waits for a gesture, stops on pause and resumes without overlapping loops',()=>{
  let created=0;const voices=[];
  const parameter=()=>({setValueAtTime(){},exponentialRampToValueAtTime(){}});
  class AudioContext {
    constructor(){created++;this.currentTime=0;this.state='running';this.destination={};}
    createGain(){return {gain:parameter(),connect(){},disconnect(){}};}
    createOscillator(){const node={frequency:parameter(),connect(){},disconnect(){},start(){node.started=true;},stop(){node.stopped=true;}};voices.push(node);return node;}
  }
  const c=vm.createContext({window:{MC2D:{},AudioContext}});
  vm.runInContext(fs.readFileSync('src/core/audio.js','utf8'),c);
  const audio=c.window.MC2D.audio;assert.equal(typeof audio.updateHorrorMusic,'function');
  audio.updateHorrorMusic(true,.1);assert.equal(created,0);
  audio.unlock();audio.updateHorrorMusic(true,.1);assert.ok(voices.length>0);
  const count=voices.length;audio.updateHorrorMusic(true,.01);assert.equal(voices.length,count);
  audio.updateHorrorMusic(false,.01);assert.ok(voices.every(n=>n.stopped));
  audio.updateHorrorMusic(true,.01);assert.ok(voices.length>count);
});
test('actual app creates, simulates and reloads horror, then creates a normal world with starter items',()=>{
  const env={},G=game(env),c=env.context,browser=c.window;
  const root={classList:{toggle(){}},addEventListener(){},innerHTML:''};
  const canvas={width:1280,height:800,getContext:()=>({}),toDataURL:()=>null};
  Object.assign(browser,{innerWidth:1280,innerHeight:800,location:{protocol:'http:',hostname:'localhost'},addEventListener(){},removeEventListener(){}});
  c.document={getElementById:id=>id==='game'?canvas:id==='menuRoot'?root:null,addEventListener(){},body:{classList:{toggle(){}}}};
  c.performance={now:()=>0};let frame,state,app,menu;
  c.requestAnimationFrame=fn=>{frame=fn;};
  const createState=G.state.createGameState,createApp=G.appState.createAppState,createMenu=G.menuUi.createMenuUi;
  G.state.createGameState=(...args)=>{const next=createState(...args);state ||= next;return next;};
  G.appState.createAppState=()=>app=createApp();
  G.menuUi.createMenuUi=(root,handlers)=>{menu=handlers;return createMenu(root,handlers);};
  G.input.setupInput=()=>({keys:new Set(),mouse:{x:0,y:0,justPressed:false,down:false},syncUiState(){}});
  G.gameAssistant.createAssistantUi=()=>({setVisible(){},reset(){}});G.renderer.draw=()=>{};
  vm.runInContext(fs.readFileSync('src/main.js','utf8'),c,{filename:'src/main.js'});
  assert.match(root.innerHTML,/Играть в страшном режиме/);
  menu.onAction('open-horror');menu.onInput('seed','app-horror');menu.onAction('create-world');
  assert.equal(app.screen,'playing');assert.equal(state.worldMeta.worldType,'horror');
  assert.ok(G.inventory.getStorageSlots(state).every(x=>!x.count));
  for(let i=1;i<=180;i++)frame(i*16);
  assert.ok(Number.isFinite(state.player.x));assert.equal(state.player.health,10);
  assert.ok(Math.abs(state.player.y-(state.horror.hut.floor*16-state.player.h))<.02);
  assert.equal(G.saveSystem.saveWorld(state),true);
  const beforeLoad=JSON.stringify(state.world);
  const id=state.worldMeta.id;menu.onAction('load-world',id);
  assert.equal(state.worldMeta.worldType,'horror');assert.equal(G.dayCycle.phaseInfo(state).phase,'night');
  assert.equal(JSON.stringify(state.world),beforeLoad,'loading must not retrofit ordinary structures into this world');
  state.horror.waveCountdown=.01;state.pause.open=true;
  frame(2896);assert.equal(state.horror.waveCountdown,.01,'pause stops the event clock');
  state.pause.open=false;frame(2912);
  assert.equal(G.horrorWaves.active(state),true,'real app loop starts the wave');
  const tx=Math.floor(state.player.x/16)-2,ty=Math.ceil((state.player.y+state.player.h)/16)-1;
  state.world[ty][tx]=G.blocks.BLOCK.DIRT;
  const digging=G.zombiesEntity.createZombie(tx-1,ty-1);
  digging.x=tx*16-digging.w-.01;digging.y=(ty+1)*16-digging.h-.01;digging.onGround=true;
  digging.horrorDig={tx,ty,blockId:G.blocks.BLOCK.DIRT,elapsed:.999,need:1};state.zombies=[digging];
  state.horror.grace=0;state.horror.waveRemaining=.001;
  frame(2928);assert.equal(state.world[ty][tx],G.blocks.BLOCK.DIRT,'wave ends before another block can be broken');
  for(let death=1;death<=5;death++) {
    state.player.health=0;frame(2928+death*32);
    assert.equal(state.worldMeta.horrorDeaths,death);
    assert.equal(state.gameOver,death===5);
    assert.equal(G.horror.deathCount(state),death);
    if(death<5)assert.ok(state.player.health>0);
    menu.onAction('load-world',id);
    assert.equal(G.horror.deathCount(state),death,'infection survives reload');
  }
  frame(3136);assert.equal(state.worldMeta.horrorDeaths,5,'game over does not count repeated deaths');
  assert.equal(state.hardcoreDeath.reason,'horror');
  const lossButtons=G.renderer.getHardcoreDeathLayout(canvas,state).buttons;
  assert.ok(lossButtons.some(b=>b.id==='horror_menu'));
  assert.ok(!lossButtons.some(b=>b.id==='hardcore_spectator'));
  menu.onAction('open-new');assert.equal(app.newWorld.worldType,'normal');
  menu.onWorldTypeChange('flat');menu.onAction('create-world');
  assert.equal(state.worldMeta.worldType,'flat');assert.equal(G.inventory.countItem(state,G.blocks.BLOCK.DIRT),20);
  state.player.health=0;frame(3152);assert.equal(state.gameOver,false);assert.equal(G.horror.deathCount(state),0);
  menu.onAction('open-horror');menu.onModeChange('hardcore');menu.onAction('create-world');
  state.player.health=0;frame(3168);
  assert.equal(state.gameOver,true,'hardcore still ends at the first death');
  assert.equal(G.horror.deathCount(state),1);assert.equal(state.hardcoreDeath.reason,'hardcore');
});
test('horror pause picker cannot switch into creative or spectator modes on desktop or touch',()=>{
  const G=game(),s=G.state.createGameState({worldType:'horror'});
  s.pause.showModePicker=true;
  for(const controlMode of ['desktop','touch']) {
    s.ui.controlMode=controlMode;
    const buttons=G.pauseRenderer.getPauseLayout({width:1280,height:800},s).buttons;
    assert.deepEqual(Array.from(buttons,b=>b.id),['mode_survival','mode_hardcore','mode_back']);
  }
});
test('open doors allow arrows and melee while closed doors still block them',()=>{
  const G=game(),s=arena(G),B=G.blocks.BLOCK;
  s.world[39][26]=B.DOOR;s.doors['26,39']={open:true};
  assert.equal(G.horrorMobs.clearLine(s,25*16,39*16+8,28*16,39*16+8),true);
  s.horrorShots=[{kind:'arrow',x:25*16,y:39*16+8,vx:190,vy:0,life:3,layer:1}];
  for(let i=0;i<35;i++)G.horrorMobs.update(s,1/60);
  assert.equal(s.player.health,9);
  s.doors['26,39'].open=false;
  assert.equal(G.horrorMobs.clearLine(s,25*16,39*16+8,28*16,39*16+8),false);
});
test('big waves begin every 180 active seconds, notify once and end after 30 seconds',()=>{
  const G=game(),s=arena(G);assert.ok(G.horrorWaves);
  G.horrorWaves.update(s,179);assert.equal(G.horrorWaves.active(s),false);
  G.horrorWaves.update(s,1);assert.equal(G.horrorWaves.active(s),true);
  assert.match(s.ui.noticeText,/Большая волна/);assert.equal(s.horror.waveNumber,1);
  G.horrorWaves.update(s,29);assert.equal(G.horrorWaves.active(s),true);
  G.horrorWaves.update(s,1);assert.equal(G.horrorWaves.active(s),false);
  G.horrorWaves.update(s,149);assert.equal(G.horrorWaves.active(s),false);
  G.horrorWaves.update(s,1);assert.equal(s.horror.waveNumber,2);
  const ordinary=G.state.createGameState();G.horrorWaves.update(ordinary,180);
  assert.equal(G.horrorWaves.active(ordinary),false);
});
test('wave zombies spawn twice as often near the player despite torches and shelter',()=>{
  const G=game(),s=arena(G);assert.ok(G.horrorWaves);
  s.horror.hut={x0:20,x1:40,floor:40};s.horror.waveRemaining=30;
  for(let x=18;x<43;x+=3)s.world[37][x]=G.blocks.BLOCK.TORCH;
  G.random.withSeed('lit-wave',()=>{
    for(let i=0;i<18;i++)G.zombiesEntity.updateZombies(s,.05);
    assert.equal(s.zombies.length,1);
    assert.ok(Math.abs(s.zombies[0].x-s.player.x)<=8*16);
    assert.ok(Math.abs(s.zombies[0].x-s.player.x)>=2*16);
    assert.equal(G.world.isLitAt(s,Math.floor(s.zombies[0].x/16),39),true);
    for(let i=0;i<18;i++)G.zombiesEntity.updateZombies(s,.05);
    assert.equal(s.zombies.length,2);
  });
});
test('wave spawning respects solid rooms and retains event progress after saving',()=>{
  const G=game(),s=arena(G);assert.ok(G.horrorWaves);s.worldMeta.id='wave-save';
  s.horror.waveRemaining=17;s.horror.waveCountdown=167;s.horror.waveNumber=2;
  for(let y=33;y<44;y++)for(let x=19;x<42;x++)s.world[y][x]=G.blocks.BLOCK.STONE;
  for(const kind of ['zombie','spider','skeleton','witch']) assert.equal(G.horrorWaves.spawnNear(s,kind),false);
  assert.equal(s.zombies.length+s.spiders.length+s.horrorMobs.length,0);
  assert.equal(G.saveSystem.saveWorld(s),true);const loaded=G.saveSystem.loadWorld('wave-save');
  G.horrorWaves.update(loaded,16);assert.equal(G.horrorWaves.active(loaded),true);
  G.horrorWaves.update(loaded,1);assert.equal(G.horrorWaves.active(loaded),false);
  assert.equal(loaded.horror.waveCountdown,150);
});
function siege(G,block) {
  const s=arena(G),m=G.zombiesEntity.createZombie(27,38);
  m.x=28*16-m.w-.01;m.y=40*16-m.h-.01;m.onGround=true;
  s.zombies=[m];s.world[39][28]=block;
  s.horror.waveRemaining=30;
  return {s,m};
}
test('a horror zombie digs through dirt in one second, stone takes six and normal worlds stay intact',()=>{
  const G=game();assert.ok(G.horrorSiege);const B=G.blocks.BLOCK;
  for(const [block,seconds] of [[B.DIRT,1],[B.STONE,6],[B.PLANK,3]]) {
    const {s,m}=siege(G,block);G.horrorSiege.update(s,seconds-.01);
    assert.equal(s.world[39][28],block);assert.equal(m.horrorDigging,true);
    G.horrorSiege.update(s,.01);assert.equal(s.world[39][28],B.AIR);
    assert.equal(s.foods.filter(x=>x.itemId===block).reduce((n,x)=>n+x.amount,0),1);
  }
  const {s}=siege(G,B.DIRT);s.worldMeta.worldType='normal';G.horrorSiege.update(s,10);
  assert.equal(s.world[39][28],B.DIRT);
});
test('mobs dig only during a wave and discard unfinished damage when it ends',()=>{
  const G=game(),{s,m}=siege(G,G.blocks.BLOCK.DIRT);
  s.horror.waveRemaining=0;G.horrorSiege.update(s,5);
  assert.equal(s.world[39][28],G.blocks.BLOCK.DIRT);
  s.horror.waveRemaining=30;G.horrorSiege.update(s,.8);assert.ok(m.horrorDig);
  s.horror.waveRemaining=0;G.horrorSiege.update(s,.1);assert.equal(m.horrorDig,undefined);
  s.horror.waveRemaining=30;G.horrorSiege.update(s,.3);assert.equal(s.world[39][28],G.blocks.BLOCK.DIRT);
});
test('lightning lands on the real foreground block and spawns exactly one hostile at its endpoint',()=>{
  const G=game(),s=arena(G),B=G.blocks.BLOCK,seen=new Set();
  // Raised roof: surfaceAt is deliberately stale, so a terrain-only strike would miss it.
  for(let x=1;x<G.constants.WORLD_W-1;x++)s.world[34][x]=B.PLANK;
  for(let i=0;i<40;i++) {
    s.zombies=[];s.spiders=[];s.horrorMobs=[];
    s.horror.storm={nextFlash:0,flash:0,thunderDelay:null,bolt:[]};
    G.random.withSeed('strike-'+i,()=>G.horrorStorm.update(s,.01));
    const mobs=[...s.zombies,...s.spiders,...s.horrorMobs];assert.equal(mobs.length,1);
    const m=mobs[0],end=s.horror.storm.bolt.at(-1);
    assert.equal(end[1],34*16);assert.equal(m.y+m.h,end[1]);
    assert.equal(Math.floor(m.x/16),Math.floor(end[0]/16));
    assert.ok(m.hp>0);seen.add(m.kind||(s.zombies.length?'zombie':'spider'));
    G.horrorStorm.update(s,.1);assert.equal(s.zombies.length+s.spiders.length+s.horrorMobs.length,1);
  }
  assert.deepEqual([...seen].sort(),['skeleton','spider','witch','zombie']);
});
test('digging resets when a mob leaves, respects other layers and cannot destroy bedrock',()=>{
  const G=game();assert.ok(G.horrorSiege);const B=G.blocks.BLOCK;
  const {s,m}=siege(G,B.DIRT);G.horrorSiege.update(s,.8);
  m.x-=100;G.horrorSiege.update(s,.3);m.x+=100;
  G.horrorSiege.update(s,.3);assert.equal(s.world[39][28],B.DIRT);
  s.blockLayers['28,39']=2;G.horrorSiege.update(s,10);assert.equal(s.world[39][28],B.DIRT);
  delete s.blockLayers['28,39'];s.world[39][28]=B.BEDROCK;
  G.horrorSiege.update(s,100);assert.equal(s.world[39][28],B.BEDROCK);
});
test('destroying containers drops their contents once and paired doors disappear together',()=>{
  const G=game();assert.ok(G.horrorSiege);const B=G.blocks.BLOCK,I=G.items.ITEM;
  const {s}=siege(G,B.CHEST),chest=G.chestSystem.ensureChestAt(s,28,39);
  chest.slots[0]=G.inventory.createItemStack(I.COAL,7);
  G.horrorSiege.update(s,10);G.horrorSiege.update(s,10);
  assert.equal(s.chests['28,39'],undefined);
  assert.equal(s.foods.filter(x=>x.itemId===I.COAL).reduce((n,x)=>n+x.amount,0),7);
  const door=siege(G,B.AIR).s;G.doorSystem.placeDoor(door,28,39,{height:2,open:false});
  G.horrorSiege.update(door,10);
  assert.equal(door.world[39][28],B.AIR);assert.equal(door.world[38][28],B.AIR);
});
test('horror weather remains heavy rain and lightning produces delayed thunder',()=>{
  const G=game(),s=arena(G);assert.ok(G.horrorStorm);
  for(let i=0;i<20;i++) {G.weatherSystem.updateWeather(s,50);assert.equal(G.weatherSystem.getWeatherState(s).type,'rain');assert.equal(s.weather.intensity,1);}
  let thunder=0;G.audio.playHorrorThunder=()=>thunder++;
  s.horror.storm={nextFlash:.01,flash:0,thunderDelay:null};
  G.horrorStorm.update(s,.02);assert.ok(s.horror.storm.flash>0);assert.ok(s.horror.storm.bolt.length>2);assert.equal(thunder,0);
  G.horrorStorm.update(s,2);assert.equal(thunder,1);
  G.horrorStorm.update(s,.1);assert.equal(thunder,1);
  s.worldMeta.id='storm';assert.equal(G.saveSystem.saveWorld(s),true);
  const loaded=G.saveSystem.loadWorld('storm');assert.equal(G.weatherSystem.getWeatherState(loaded).type,'rain');
});
test('lightning does not summon enemies during the initial shelter grace period',()=>{
  const G=game(),s=arena(G);s.horror.grace=18;
  for(let i=0;i<18;i++)G.horrorStorm.update(s,1);
  assert.equal(s.zombies.length+s.spiders.length+s.horrorMobs.length,0);
});
test('horror ambience is gesture-gated, voices differ and pause stops rain and pending sounds',()=>{
  let contexts=0;const nodes=[],gains=[];
  const param=()=>({values:[],setValueAtTime(v){this.values.push(v);},exponentialRampToValueAtTime(v){this.values.push(v);}});
  class AudioContext {
    constructor(){contexts++;this.currentTime=0;this.sampleRate=1000;this.state='running';this.destination={};}
    createGain(){const g={gain:param(),connect(){},disconnect(){}};gains.push(g);return g;}
    createBiquadFilter(){return {frequency:param(),connect(){},disconnect(){}};}
    createBuffer(ch,length){const data=new Float32Array(length);return {getChannelData:()=>data};}
    node(type){const n={type,frequency:param(),connect(){},disconnect(){this.disconnected=true;},start(){},stop(t){this.stopAt=t??0;}};nodes.push(n);return n;}
    createOscillator(){return this.node('oscillator');}
    createBufferSource(){return this.node('noise');}
  }
  const c=vm.createContext({window:{MC2D:{},AudioContext},atob:value=>Buffer.from(value,'base64').toString('binary')});
  vm.runInContext(fs.readFileSync('src/data/horrorSounds.js','utf8'),c);
  vm.runInContext(fs.readFileSync('src/core/audio.js','utf8'),c);
  const a=c.window.MC2D.audio;assert.equal(typeof a.updateHorrorAmbience,'function');
  a.updateHorrorAmbience(true,null,.1);assert.equal(contexts,0);
  a.unlock();a.updateHorrorAmbience(true,null,.1);
  assert.equal(nodes.filter(n=>n.loop).length,1);
  const fingerprints=[];
  for(const kind of ['zombie','spider','skeleton','witch','bat']) {
    const start=nodes.length,firstGain=gains.length;assert.equal(a.playHorrorMob(kind),true);
    fingerprints.push(JSON.stringify(nodes.slice(start).map(n=>[n.type,n.frequency.values,n.buffer ? require('node:crypto').createHash('sha256').update(Buffer.from(n.buffer.getChannelData(0).buffer)).digest('hex') : null])));
    if(kind!=='bat') {
      const recorded=nodes.slice(start);
      assert.equal(recorded.length,1,'one complete recorded sound per hostile');
      const samples=recorded[0].buffer.getChannelData(0);
      assert.ok(samples.length>15000,'full recording instead of a short synthesized pulse');
      assert.ok(samples.every(Number.isFinite));
      assert.ok(samples.some(x=>Math.abs(x)>.1));
      assert.ok(samples.every(x=>Math.abs(x)<.99),'no sample clipping');
    }
    if(kind!=='bat')assert.ok(Math.max(...gains.slice(firstGain).flatMap(g=>g.gain.values))>=.08,'hostile voices clearly above rain');
  }
  assert.equal(new Set(fingerprints).size,5);
  assert.equal(a.playHorrorThunder(),true);
  a.updateHorrorAmbience(false,null,.1);
  assert.ok(nodes.every(n=>n.disconnected));
  assert.equal(a.playHorrorMob('witch'),false);
  a.updateHorrorAmbience(true,null,.1);assert.equal(nodes.filter(n=>n.loop&&!n.disconnected).length,1);
  c.window.MC2D.constants={TILE:16};c.window.MC2D.world={getLocationInfo:()=>({inCave:false})};
  const mob={x:16,y:0,hp:4},state={player:{x:0,y:0},zombies:[mob],spiders:[mob],horrorMobs:['skeleton','witch','bat'].map(kind=>({...mob,kind}))};
  const before=nodes.length;
  for(let i=0;i<25;i++)a.updateHorrorAmbience(true,state,.1);
  assert.ok(nodes.length-before>=5,'each nearby species gets a voice promptly');
});
test('real hostile movement holds a digging position until the obstruction breaks',()=>{
  const G=game(),B=G.blocks.BLOCK;
  for(const [kind,seconds] of [['zombie',1],['spider',2],['skeleton',1.4],['witch',1.6]]) {
    const {s,m:zombie}=siege(G,B.DIRT);
    let m=zombie;
    if(kind==='spider'){s.zombies=[];m=G.spidersEntity.createSpider(27,39);m.x=28*16-m.w-.01;m.y=40*16-m.h-.01;m.onGround=true;s.spiders=[m];}
    else if(kind!=='zombie'){s.zombies=[];m=G.horrorMobs.create(kind,zombie.x,zombie.y);m.onGround=true;s.horrorMobs=[m];}
    const tick=()=>{
      G.horrorSiege.update(s,.05);
      if(kind==='zombie')G.zombiesEntity.updateZombies(s,.05);
      else if(kind==='spider')G.spidersEntity.updateSpiders(s,.05);
      else G.horrorMobs.update(s,.05);
    };
    for(let i=0;i<Math.round(seconds/.05)-1;i++)tick();
    assert.equal(s.world[39][28],B.DIRT,kind);
    tick();assert.equal(s.world[39][28],B.AIR,kind);
    assert.ok(Number.isFinite(m.x)&&Number.isFinite(m.y));
  }
});

test('infection changes every skin stage and the fifth stage uses the exact zombie skin',()=>{
  const G=game(),s=G.state.createGameState({worldType:'horror'}),camera={x:0,y:0};
  function paint(draw){const marks=[];const ctx={fillRect(...rect){marks.push([this.fillStyle,...rect]);},save(){},restore(){},translate(){},rotate(){}};draw(ctx);return marks;}
  const stages=[];
  for(let i=0;i<=5;i++){s.worldMeta.horrorDeaths=i;stages.push(paint(ctx=>G.entityRenderer.drawPlayer(ctx,s,camera,0)));}
  assert.equal(new Set(stages.map(x=>JSON.stringify(x))).size,6);
  assert.deepEqual(stages[5],paint(ctx=>G.entityRenderer.drawZombie(ctx,s.player,camera,0)));
  s.worldMeta.worldType='normal';assert.deepEqual(paint(ctx=>G.entityRenderer.drawPlayer(ctx,s,camera,0)),stages[0]);
});
