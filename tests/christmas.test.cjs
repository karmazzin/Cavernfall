const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
function game(env={}) {
  const storage=new Map();
  const c=vm.createContext({window:{location:{protocol:'http:',hostname:'localhost'}},document:{getElementById:()=>null},console,
    matchMedia:()=>({matches:false}),navigator:{},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}});
  for(const [,file] of fs.readFileSync('index.html','utf8').matchAll(/src="\.\/(src\/[^" ]+\.js)"/g)) {
    if(file==='src/main.js')break;
    vm.runInContext(fs.readFileSync(file,'utf8'),c,{filename:file});
  }
  env.context=c;return c.window.MC2D;
}
function generate(G,seed='christmas') {
  const s=G.state.createGameState({id:'christmas-test',worldType:'christmas',mode:'survival',seed});
  G.random.withSeed(seed,()=>G.generation.generateWorld(s));return s;
}
function arena(G) {
  const s=G.state.createGameState({id:'gifts',worldType:'christmas'}),T=G.constants.TILE;
  s.surfaceAt.fill(40);s.biomeAt.fill('snow_plains');
  for(let x=0;x<G.constants.WORLD_W;x++)s.world[40][x]=G.blocks.BLOCK.SNOW;
  s.player.x=30*T;s.player.y=40*T-s.player.h;
  return s;
}
test('Christmas access includes both year boundaries, only local hosts bypass the dates',()=>{
  const G=game();assert.ok(G.christmas,'Christmas rules exist');
  for(const [month,day,want] of [[11,19,false],[11,20,true],[11,31,true],[0,1,true],[0,14,true],[0,15,false],[8,26,false]])
    assert.equal(G.christmas.isAvailable({protocol:'https:',hostname:'example.com'},new Date(2026,month,day)),want);
  for(const hostname of ['localhost','127.0.0.1','[::1]','192.168.1.2','10.0.1.2','172.31.0.4'])
    assert.equal(G.christmas.isAvailable({protocol:'http:',hostname},new Date(2026,5,1)),true,hostname);
  for(const hostname of ['localhost.evil.com','172.32.0.1','192.168.example.com','127.999.0.1'])
    assert.equal(G.christmas.isAvailable({protocol:'https:',hostname},new Date(2026,5,1)),false,hostname);
  assert.equal(G.christmas.isAvailable({protocol:'file:'},new Date(2026,5,1)),true);
});
test('Christmas mode has no creation button, old world labels remain readable',()=>{
  const G=game(),root={classList:{toggle(){}},addEventListener(){},innerHTML:''};
  const ui=G.menuUi.createMenuUi(root,{});ui.render({screen:'menu'});
  assert.doesNotMatch(root.innerHTML,/data-menu-action="open-christmas"/);
  ui.render({screen:'new-world',newWorld:{name:'Winter',seed:'42',worldType:'christmas',mode:'creative'}});
  assert.match(root.innerHTML,/Рождественский режим/);
  assert.match(root.innerHTML,/data-menu-input="name"/);assert.match(root.innerHTML,/data-menu-input="seed"/);
  assert.match(root.innerHTML,/data-menu-mode="creative"/);assert.match(root.innerHTML,/data-menu-input="landscape3d"/);
  assert.doesNotMatch(root.innerHTML,/data-menu-world-type|data-menu-single-biome/);
});
test('winter generation is repeatable, spawn is safe, all structures exist and gifts occur only at trees',()=>{
  const G=game(),s=generate(G),B=G.blocks.BLOCK,T=G.constants.TILE;
  assert.ok(s.christmas,'Christmas world exists');assert.ok(s.biomeAt.every(b=>b==='snow_plains'));
  const sites=s.christmas.structures;
  for(const kind of ['santa_house','reindeer_pen','winter_village','ice_cave','christmas_tree','snowman'])assert.ok(sites.some(x=>x.kind===kind),kind);
  const gifts=[];for(let y=0;y<s.world.length;y++)for(let x=0;x<s.world[y].length;x++)if(s.world[y][x]===B.GIFT)gifts.push({x,y});
  assert.ok(gifts.length>=3);
  assert.ok(gifts.every(p=>sites.some(site=>site.kind==='christmas_tree'&&p.x>=site.x0&&p.x<=site.x1&&p.y===site.floor-1)));
  for(const kind of ['santa','reindeer','snowman'])assert.ok(s.christmasMobs.some(m=>m.kind===kind),kind);
  const x=Math.floor((s.player.x+s.player.w/2)/T),y=Math.floor(s.player.y/T);
  assert.equal(G.world.getBlock(s,x,y,1),B.AIR);
  assert.ok(G.world.blockSolid(G.world.getBlock(s,x,Math.floor((s.player.y+s.player.h)/T),1)));
  assert.equal(JSON.stringify(s.world),JSON.stringify(generate(G).world));
  assert.notEqual(JSON.stringify(s.world),JSON.stringify(generate(G,'other').world));
});
test('gift progression remembers spent iron and diamond resources and uses the correct tool tier',()=>{
  const G=game();assert.ok(G.christmas);const s=arena(G),I=G.items.ITEM;
  G.inventory.addToInventory(s,I.RAW_IRON,1);G.inventory.removeItem(s,I.RAW_IRON,1);
  let reward=G.christmas.openGift(s,s.player.x,s.player.y);assert.equal(G.items.getItemDefinition(reward).tier,'iron');
  G.inventory.addToInventory(s,I.SMALL_DIAMOND,1);G.inventory.removeItem(s,I.SMALL_DIAMOND,1);
  reward=G.christmas.openGift(s,s.player.x,s.player.y);assert.equal(G.items.getItemDefinition(reward).tier,'diamond');
  G.inventory.addToInventory(s,I.RAW_IRON,1);
  assert.equal(G.items.getItemDefinition(G.christmas.openGift(s,0,0)).tier,'diamond');
});
test('Santa gives the actual recipient once per day, checks sight and does not duplicate on reload',()=>{
  const G=game();assert.ok(G.christmas);const s=arena(G),T=G.constants.TILE;
  const santa=G.christmas.createMob('santa',s.player.x-3*T,s.player.y);s.christmasMobs=[santa];
  const sheep=G.animalsEntity.createSheep(29,38);s.animals=[sheep];
  assert.equal(G.christmas.giveGift(s,santa,sheep),true);
  assert.equal(sheep.christmasGifts,1);assert.equal(G.inventory.countItem(s,G.blocks.BLOCK.GIFT),0);
  assert.equal(G.christmas.giveGift(s,santa,sheep),false);
  assert.equal(G.christmas.giveGift(s,santa,s.player),true);
  assert.equal(G.inventory.countItem(s,G.blocks.BLOCK.GIFT),1);
  assert.equal(G.christmas.giveGift(s,{...santa},s.player),false);
  assert.equal(G.saveSystem.saveWorld(s),true);const loaded=G.saveSystem.loadWorld(s.worldMeta.id);
  assert.equal(G.christmas.giveGift(loaded,loaded.christmasMobs[0],loaded.player),false);
  loaded.cycleTime=G.constants.CYCLE;
  assert.equal(G.christmas.giveGift(loaded,loaded.christmasMobs[0],loaded.player),true);
  s.cycleTime=G.constants.CYCLE;
  for(let y=35;y<40;y++)s.world[y][28]=G.blocks.BLOCK.STONE;
  assert.equal(G.christmas.giveGift(s,santa,s.player),false,'wall blocks Santa sight');
});
test('full inventory drops the gift reward instead of destroying it',()=>{
  const G=game();assert.ok(G.christmas);const s=arena(G);
  for(const slot of G.inventory.getStorageSlots(s))Object.assign(slot,{id:G.blocks.BLOCK.DIRT,count:99});
  const reward=G.christmas.openGift(s,50,60);
  assert.ok(s.foods.some(f=>f.itemId===reward&&f.amount===1));
});
test('peaceful simulation does not harm player or NPCs and attackers cannot damage player',()=>{
  const G=game();assert.ok(G.christmas);const s=arena(G),p=s.player;
  const zombie={x:p.x+4,y:p.y,w:12,h:24,hp:3,vx:0,vy:0,attackCd:0};
  const human={x:p.x+4,y:p.y,w:12,h:24,hp:5,vx:0,vy:0};s.zombies=[zombie];s.humans=[human];
  for(let i=0;i<120;i++)G.christmas.updateMobs(s,1/60);
  assert.equal(p.health,10);assert.equal(human.hp,5);assert.equal(zombie.hp,3);
  assert.equal(G.combat.applyPlayerDamage(s,5,{attacker:zombie}),0);
  assert.equal(G.combat.applyPlayerDamage(s,1,{ignoreArmor:true}),1,'environmental damage still applies');
});
test('every kind of mob, including sheep and zombies, participates in holiday speech',()=>{
  const G=game();assert.ok(G.christmas);const s=arena(G),p=s.player;
  for(const key of ['animals','zombies','spiders','wildlife','humans','dwarves','fireGuards','waterfolk','windfolk','horrorMobs','christmasMobs']) {
    const mob={x:p.x+20,y:p.y,w:12,h:24,hp:3};s[key]=[mob];s.speechBubbles=[];s.christmasSpeechTick=0;
    G.speechSystem.updateSpeech(s,5);
    assert.ok(s.speechBubbles.some(b=>b.text==='С Новым годом!'&&b.speakerRef?.listKey===key),key);
    s[key]=[];
  }
});
test('mining a gift grants a reward once, while clicking a sheep causes no damage or tool wear',()=>{
  const G=game();assert.ok(G.christmas);const s=arena(G),T=G.constants.TILE,B=G.blocks.BLOCK;
  G.inventory.addToInventory(s,G.items.ITEM.IRON_PICKAXE,1);
  const sheep=G.animalsEntity.createSheep(32,38);s.animals=[sheep];
  const input={keys:new Set(),mouse:{down:true,justPressed:true,button:0,x:(sheep.x+5)*G.constants.VIEW_ZOOM,y:(sheep.y+5)*G.constants.VIEW_ZOOM}};
  const hp=sheep.hp,dur=s.player.hotbar[0].durability;
  G.interaction.handleMouse(s,input,{x:0,y:0},2);
  assert.equal(sheep.hp,hp);assert.equal(s.player.hotbar[0].durability,dur);
  s.animals=[];s.world[39][32]=B.GIFT;
  input.mouse={down:true,justPressed:true,button:0,x:(32*T+8)*G.constants.VIEW_ZOOM,y:(39*T+8)*G.constants.VIEW_ZOOM};
  G.interaction.handleMouse(s,input,{x:0,y:0},2);
  assert.equal(s.world[39][32],B.AIR);assert.equal(G.inventory.countItem(s,B.GIFT),0);
  assert.equal(G.inventory.getStorageSlots(s).filter(x=>x.count&&G.items.getItemDefinition(x.id)?.tier==='iron').length,2);
});
test('actual app opens a legacy world, simulates, saves and reloads Christmas, then switches to an ordinary world',()=>{
  const env={},G=game(env),c=env.context,browser=c.window;
  const root={classList:{toggle(){}},addEventListener(){},innerHTML:''};
  const canvas={width:1280,height:800,getContext:()=>({}),toDataURL:()=>null};
  Object.assign(browser,{innerWidth:1280,innerHeight:800,addEventListener(){},removeEventListener(){}});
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
  const legacy=generate(G,'app-christmas');
  assert.equal(G.saveSystem.saveWorld(legacy),true);
  menu.onAction('load-world',legacy.worldMeta.id);
  assert.equal(app.screen,'playing');assert.equal(state.worldMeta.worldType,'christmas');
  const count=state.christmasMobs.length;
  for(let i=1;i<=240;i++)frame(i*16);
  assert.equal(state.player.health,10);assert.ok(Number.isFinite(state.player.y));
  assert.equal(state.christmasMobs.length,count);
  G.inventory.addToInventory(state,G.items.ITEM.SMALL_DIAMOND,1);G.inventory.removeItem(state,G.items.ITEM.SMALL_DIAMOND,1);
  assert.equal(G.saveSystem.saveWorld(state),true);const world=JSON.stringify(state.world);
  menu.onAction('load-world',state.worldMeta.id);
  assert.equal(JSON.stringify(state.world),world);assert.equal(state.christmasProgress,3);
  assert.equal(state.christmasMobs.length,count);
  menu.onAction('open-new');assert.equal(app.newWorld.worldType,'normal');
  menu.onWorldTypeChange('flat');menu.onAction('create-world');
  assert.equal(state.worldMeta.worldType,'flat');assert.equal(state.christmasProgress,0);
  assert.equal(state.christmasMobs.length,0);
});
test('gift state stays with recipients across dimensions and same-layer sight is required',()=>{
  const G=game(),s=arena(G),santa=G.christmas.createMob('santa',s.player.x+30,s.player.y);
  s.christmasMobs=[santa];G.christmas.giveGift(s,santa,s.player);
  G.inventory.addToInventory(s,G.items.ITEM.SMALL_DIAMOND,1);
  G.state.ensureDimensions(s);
  const other=G.state.createGameState({worldType:'christmas'});s.dimensions.fire=G.state.captureDimensionState(other);
  assert.equal(G.state.switchDimension(s,'fire'),true);assert.equal(s.christmasMobs.length,0);
  assert.equal(s.christmasProgress,3);
  assert.equal(G.state.switchDimension(s,'overworld'),true);
  assert.equal(G.christmas.giveGift(s,s.christmasMobs[0],s.player),false);
  s.cycleTime=G.constants.CYCLE;santa.layer=2;
  assert.equal(G.christmas.giveGift(s,santa,s.player),false);
});
test('Christmas blocks and mobs produce distinct finite drawing geometry',()=>{
  const G=game(),rects=[];
  const ctx={fillStyle:'',fillRect(...args){assert.ok(args.every(Number.isFinite));rects.push([...args,this.fillStyle]);}};
  for(const key of ['GIFT','FESTIVE_LEAF','TREE_STAR','SNOWMAN_BODY','SNOWMAN_HEAD','ICE','HAY_BALE']) {
    rects.length=0;G.worldRenderer.drawBlock(ctx,G.blocks.BLOCK[key],0,0);
    assert.ok(new Set(rects.map(r=>r[4])).size>=2,key);
  }
  const s=arena(G);
  for(const kind of ['santa','reindeer','snowman']) {
    s.christmasMobs=[G.christmas.createMob(kind,10,20)];rects.length=0;
    G.christmasRenderer.draw(ctx,s,{x:0,y:0},1);
    assert.ok(rects.length>=10,kind);
  }
});
test('placing and opening one Santa gift consumes it in every playable inventory mode',()=>{
  const G=game(),T=G.constants.TILE;
  for(const mode of ['survival','creative','infinite_inventory']) {
    const s=arena(G);s.worldMeta.mode=mode;
    G.inventory.addToInventory(s,G.blocks.BLOCK.GIFT,1);
    const input={keys:new Set(),mouse:{down:true,justPressed:true,button:0,x:(32*T+8)*G.constants.VIEW_ZOOM,y:(39*T+8)*G.constants.VIEW_ZOOM}};
    G.interaction.handleMouse(s,input,{x:0,y:0},1);
    assert.equal(s.world[39][32],G.blocks.BLOCK.GIFT,mode);
    assert.equal(G.inventory.countItem(s,G.blocks.BLOCK.GIFT),0,`${mode}: placed gift must leave the inventory`);
    input.mouse.justPressed=true;G.interaction.handleMouse(s,input,{x:0,y:0},1);
    assert.equal(s.world[39][32],G.blocks.BLOCK.AIR,mode);
    assert.equal(G.inventory.countItem(s,G.blocks.BLOCK.GIFT),0,mode);
    assert.equal(G.inventory.getStorageSlots(s).filter(x=>x.count).length,1,`${mode}: one reward only`);
  }
});
test('winter terrain reuses bounded sprites and avoids live filters for tree foliage',()=>{
  const env={},G=game(env),c=env.context;let canvases=0,images=0,filters=0;
  const noop=()=>{};
  const spriteContext=new Proxy({}, {get:(o,k)=>k in o?o[k]:noop,set:(o,k,v)=>{if(k==='filter')filters++;o[k]=v;return true;}});
  c.document.createElement=()=>{canvases++;return {getContext:()=>spriteContext};};
  const screen={drawImage(){images++;}};
  assert.equal(typeof G.christmasRenderer.drawTerrainBlock,'function');
  for(let i=0;i<1000;i++) {
    assert.equal(G.christmasRenderer.drawTerrainBlock(screen,G.blocks.BLOCK.STONE,i,0,false),true);
    assert.equal(G.christmasRenderer.drawTerrainBlock(screen,G.blocks.BLOCK.FESTIVE_LEAF,i,16,true),true);
    assert.equal(G.christmasRenderer.drawTerrainBlock(screen,G.blocks.BLOCK.SPRUCE_LEAF,i,32,true),true);
  }
  assert.equal(canvases,3);assert.equal(images,3000);assert.equal(filters,0);
  for(const name of ['TORCH','WATER','LAVA','DOOR','WHEAT_FARMLAND'])assert.equal(G.christmasRenderer.drawTerrainBlock(screen,G.blocks.BLOCK[name],0,0,false),false,name);
  assert.equal(canvases,3);
});
test('overflow Christmas rewards survive waiting and reloading until picked up',()=>{
  const G=game(),s=arena(G);
  for(const slot of G.inventory.getStorageSlots(s))Object.assign(slot,{id:G.blocks.BLOCK.DIRT,count:99});
  const reward=G.christmas.openGift(s,10,10);
  G.foodEntity.updateFood(s,31);
  assert.ok(s.foods.some(f=>f.itemId===reward),'reward must not expire when inventory is full');
  assert.equal(G.saveSystem.saveWorld(s),true);const loaded=G.saveSystem.loadWorld(s.worldMeta.id);
  G.foodEntity.updateFood(loaded,31);assert.equal(loaded.foods.length,1);
  Object.assign(loaded.player.hotbar[0],G.inventory.createSlot());
  loaded.player.x=10;loaded.player.y=10;G.foodEntity.updateFood(loaded,1);
  assert.equal(loaded.foods.length,0);assert.equal(G.inventory.countItem(loaded,reward),1);
});

test('neighbouring Christmas trees have different rewards and no two trees share a parcel set', () => {
  const G = game(), s = generate(G), B = G.blocks.BLOCK;
  const trees = s.christmas.structures.filter(a => a.kind === 'christmas_tree').sort((a,b) => a.x0-b.x0);
  assert.ok(trees.length > 4);
  const seen = new Set();
  let previous = [];
  for (const tree of trees) {
    const ids = [], y = tree.floor - 1;
    for (let x = tree.x0; x <= tree.x1; x++) {
      const parcel = G.winter.unpack(s.parcels[x + ',' + y]);
      if (parcel) ids.push(parcel.id);
    }
    assert.ok(ids.length >= 3);
    const signature = ids.slice().sort().join(',');
    assert.ok(!seen.has(signature));
    seen.add(signature);
    for (let x = tree.x0; x <= tree.x1; x++) {
      if (s.world[y][x] === B.GIFT) ids.push(G.christmas.openGift(s, x*G.constants.TILE, y*G.constants.TILE));
    }
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(ids.every(id => !previous.includes(id) && id !== G.items.ITEM.SMALL_DIAMOND));
    previous = ids;
  }
  assert.equal(JSON.stringify(s.parcels), JSON.stringify(generate(G).parcels));
});
