const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
function loadGame() {
  const data = new Map();
  const context = vm.createContext({
    window: {}, document: { getElementById: () => null }, navigator: {}, console,
    localStorage: {
      getItem: key => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, value),
      removeItem: key => data.delete(key),
    },
  });
  for (const [, file] of fs.readFileSync('index.html', 'utf8').matchAll(/src="\.\/(src\/[^" ]+\.js)"/g)) {
    if (file === 'src/app/menuUi.js') break;
    vm.runInContext(fs.readFileSync(file, 'utf8'), context, {filename: file});
  }
  return context.window.MC2D;
}

function player() {
  const G = loadGame();
  let audio;
  class Audio {
    constructor() { audio = this; this.paused = true; }
    play() { this.paused = false; return Promise.resolve(); }
    pause() { this.paused = true; }
  }
  vm.runInNewContext(fs.readFileSync('src/systems/winterUi.js','utf8'), {window:{MC2D:G}, document:{}, Audio});
  const state = { player:{x:2,y:4,w:12,h:24} };
  return { G, tick(biome, frames=1) {
    G.world.getLocationInfo = () => ({biome});
    for (let i=0;i<frames;i++) G.winterUi.music(!!biome,0.05,state);
    return audio;
  }};
}

test('every biome has its own local recording and only icy biomes use winter tracks',()=>{
  const {G,tick} = player();
  const sources = new Set();
  for (const biome of Object.keys(G.world.BIOME_LABELS)) {
    const {src} = tick(biome,80);
    if (['snow_plains','snowy_peaks','ice_caves'].includes(biome)) assert.match(src,/\/winter\/[0-9]+\.mp3$/);
    else assert.equal(src,'./assets/audio/biomes/'+biome+'.mp3');
    assert.ok(fs.statSync(src).size>50000,src);
    assert.ok(!sources.has(src),src);
    sources.add(src);
  }
});

test('short crossings, pause, slider and sustained changes use one music player',()=>{
  const {G,tick} = player();
  const audio = tick('desert',60);
  assert.equal(audio.volume,0.35);
  tick('snow_plains',30);
  assert.match(audio.src,/desert.mp3/);
  tick('desert',20);
  tick('snow_plains',48);
  assert.ok(audio.volume<0.35 && audio.volume>0);
  assert.equal(tick('snow_plains',45),audio);
  assert.match(audio.src,/winter/);
  tick(null);
  assert.ok(audio.paused);
  tick('jungle',20);
  assert.match(audio.src,/jungle.mp3/);
  G.winterUi.settings.music=0;
  tick('jungle');
  assert.ok(audio.paused);
});

test('calibration is applied before canvas scaling and a quick tap survives until the next frame',()=>{
  const G = {}, listeners = {};
  const window = {MC2D:G,addEventListener(){},matchMedia:()=>({matches:true})};
  const document = {getElementById:()=>null,addEventListener(){},body:{classList:{toggle(){}}}};
  const localStorage = {getItem:()=>JSON.stringify({x:-3,y:4})};
  vm.runInNewContext(fs.readFileSync('src/core/input.js','utf8'),{window,document,navigator:{},localStorage});
  const state = {player:{},crafting:{open:false}};
  const canvas = {width:800,height:600,getBoundingClientRect:()=>({width:400,height:300,left:10,top:15}),
    addEventListener:(name,fn)=>listeners[name]=fn};
  const input = G.input.setupInput(canvas,state,{unlockAudio(){}});
  const touch = (type,timeStamp,id=1)=>listeners[type]({type,timeStamp,preventDefault(){},
    changedTouches:[{identifier:id,clientX:113,clientY:111}]});
  touch('touchstart',0);
  assert.equal(input.mouse.x,200);
  assert.equal(input.mouse.y,200);
  touch('touchend',10,2);
  assert.ok(input.mouse.down);
  touch('touchend',15);
  assert.ok(!input.mouse.down && input.mouse.justPressed);
  state.crafting.open=true;
  touch('touchstart',100);
  touch('touchend',550);
  assert.equal(input.mouse.button,2);
  touch('touchstart',600);
  touch('touchcancel',700);
  assert.equal(input.mouse.justPressed,false);
});

test('legacy mobile save retains the world and becomes survival',()=>{
  const G=loadGame();
  const s=G.state.createGameState({id:'touch-save',mode:'mobile',worldType:'flat'});
  s.world[12][23]=G.blocks.BLOCK.STONE;
  G.state.ensureDimensions(s);
  assert.ok(G.saveSystem.saveWorld(s));
  const loaded=G.saveSystem.loadWorld('touch-save');
  assert.equal(loaded.worldMeta.mode,'survival');
  assert.equal(loaded.world[12][23],G.blocks.BLOCK.STONE);
});
