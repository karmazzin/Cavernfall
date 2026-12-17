const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
function loadGame() {
  const storage = new Map();
  const context = vm.createContext({ window: {}, document: { getElementById: () => null }, console,
    localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k,v) => storage.set(k,v), removeItem: k => storage.delete(k) } });
  for (const [, file] of fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/src="\.\/(src\/[^" ]+\.js)"/g)) {
    if (file === 'src/app/menuUi.js') break;
    vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
  }
  return {G:context.window.MC2D,context};
}


function generate(G,meta,seed='center-spawn') {
  const s=G.state.createGameState(meta);
  G.random.withSeed(seed,()=>G.generation.generateWorld(s));
  return s;
}

function reachable(G,s,x,y) {
  const B=G.blocks.BLOCK, seen=new Set(), todo=[[x,y]];
  const solid=(i,j)=>G.world.blockSolid(G.world.getBlock(s,i,j,1));
  while(todo.length) {
    const [i,j]=todo.pop(),key=i+','+j;
    if(seen.has(key)||solid(i,j)||solid(i,j-1)) continue;
    seen.add(key);
    const climb=s.world[j][i]===B.LADDER || s.world[j-1][i]===B.LADDER;
    if(climb) todo.push([i,j-1]);
    // A one-block rise is jumpable with two tiles of headroom.
    if(solid(i,j+1) && !solid(i,j-2)) for(const dx of [-1,1]) {
      if(solid(i+dx,j)) todo.push([i+dx,j-1]);
    }
    if(climb || solid(i,j+1) || s.world[j+1]?.[i]===B.LADDER) todo.push([i-1,j],[i+1,j]);
    todo.push([i,j+1]);
  }
  return (i,j)=>seen.has(i+','+j);
}

test('two surface mazes, accessible mines and dwarf galleries across seeds',()=>{
  const {G}=loadGame(),B=G.blocks.BLOCK,layouts=new Set();
  for(const seed of ['166','8','15','7','corridor']) {
    const s=generate(G,{id:seed,seed,worldType:'normal',newGeneration:seed!=='corridor',interworld:true,unknown:true},seed);
    const u=s.undergroundSites;
    assert.equal(u.dungeons.length,2);
    assert.equal(u.mines.length,2);
    for(const d of u.dungeons) {
      const open=reachable(G,s,d.x,s.surfaceAt[d.x]-1);
      for(const p of d.cells) assert.ok(open(p.x,p.y),seed+' maze '+JSON.stringify(p));
      layouts.add(d.cells.map(p=>p.links).join(''));
      for(let y=d.top;y<=d.bottom;y++) assert.ok(!s.world[y].slice(d.left,d.right+1).includes(B.CHEST));
      assert.ok(Number.isFinite(G.tools.getBreakTime(B.WET_BRICK,G.items.ITEM.STONE_PICKAXE)));
      assert.ok(!G.ancient.locked(s,d.left,d.top,B.WET_BRICK));
    }
    for(const m of u.mines) {
      const open=reachable(G,s,m.x,s.surfaceAt[m.x]-1);
      for(const [k,l] of m.levels.entries()) {
        for(let i=l.lo;i<=l.hi;i++) assert.ok(open(i,l.floor[i-l.lo]),seed+' mine '+i+' level '+k);
        assert.ok(m.carts.some(c=>Math.abs(c.x-m.x)===3 && c.y===l.y));
        if(k>0) assert.ok(l.exits.length>=2);
      }
      for(let y=s.surfaceAt[m.x];y<=m.levels.at(-1).y;y++) assert.equal(s.world[y][m.x],B.LADDER);
      for(const cart of m.carts) assert.equal(s.world[cart.y+1][cart.x],B.PLANK);
      assert.equal(m.bridges.length,2);
    }
    const c=s.dwarfColony;
    for(const a of c.settlements.filter(a=>a.entry)) {
      const open=reachable(G,s,a.entry.x,a.entry.y);
      for(const room of [...c.homes,...c.stockpiles,...c.worksites]) {
        if(c.settlements.find(t=>t.id===room.settlementId).groupId!==a.groupId) continue;
        assert.ok(open(room.x,room.y+(room.halfH||1)-1),seed+' room '+JSON.stringify(room));
      }
    }
    assert.ok(s.world.slice(102,124).flat().filter(b=>b===B.AIR).length>3000);
    assert.equal(G.world.getLocationInfo(s,10,126).biome,'deep');
    assert.deepEqual(new Set(s.horrorMobs.map(m=>m.kind)),new Set(['bat','witch','skeleton']));
    G.horrorMobs.update(s,.016);
    assert.equal(s.horrorMobs.length,10);
    if(seed==='8') {
      assert.equal(G.saveSystem.saveWorld(s),true);
      const restored=G.saveSystem.loadWorld(seed);
      assert.equal(restored.worldMeta.unknown,true);
      assert.equal(restored.horrorMobs.length,10);
      assert.equal(JSON.stringify(restored.undergroundSites),JSON.stringify(u));
    }
  }
  assert.ok(layouts.size>4);
});

test('unknown is opt in and covers the space beyond the exposed wall',()=>{
  const {G}=loadGame();
  assert.equal(G.state.createGameState({}).worldMeta.unknown,false);
  const wall=x=>x>=3 && x<=5;
  assert.deepEqual([2,3,4,5,6,9].map(x=>G.unknown.trace(0,0,x,0,wall)),[0,0,1,2,3,3]);
  assert.equal(G.unknown.trace(7,0,1,0,wall),3);
});

test('assistant explains the corridor update',()=>{
  const {G}=loadGame();
  for(const [question,expected] of [
    ['Где найти Подземелье?',/два Подземелья/],
    ['Как найти ближайшее Подземелье?',/В путь/],
    ['Как перейти между этажами шахты?',/главная лестница/],
    ['Где вагонетки?',/с углём/],
    ['Чем ломать стены Подземелья?',/обычной киркой/],
    ['Где найти скелета?',/нет звуков/],
    ['Как включить Неизвестность?',/выключена/],
    ['Почему темнеет земля?',/темнеет с глубиной/],
    ['Как устроены заброшенные шахты?',/подвесные мосты/],
    ['Как попасть к дворфам?',/ложных входов больше нет/],
    ['Где искать глубокие пещеры?',/разломы/],
    ['Почему меняется биом внутри блока?',/застрял/],
  ]) assert.match(G.gameAssistant.answerQuestion(question),expected,question);
});

test('unknown keeps distant village floors and soil but conceals underground discoveries',()=>{
  const {G}=loadGame(),B=G.blocks.BLOCK,s=G.state.createGameState({});
  const x=40;
  s.surfaceAt[x]=25;
  s.biomeAt[x]='plains';
  for(const [depth,id,expected] of [[0,B.PATH,B.PATH],[0,B.PLANK,B.PLANK],[1,B.DIRT,B.DIRT],
      [2,B.IRON_ORE,B.DIRT],[3,B.CHEST,B.DIRT],[5,B.AIR,B.STONE]]) {
    s.world[25+depth][x]=id;
    assert.equal(G.unknown.cover(s,x,25+depth,depth),expected);
  }
});

test('unknown leaves the street, roofs and interiors untouched',()=>{
  const {G}=loadGame(),s=G.state.createGameState({unknown:true});
  s.surfaceAt.fill(25);
  s.humanSettlements.villages=[{houses:[{x:10,x0:6,x1:14,groundY:25}]}];
  s.player.x=3*16;s.player.y=23*16;
  for(let y=20;y<=25;y++)s.world[y][6]=G.blocks.BLOCK.PLANK;
  G.unknown.draw({},s,{x:0,y:0},{width:320,height:24*16});
  assert.equal(G.unknown.visible(s,160,368),true);
  assert.match(G.gameAssistant.answerQuestion('Фасады домов'),/дома и улицы выглядят как обычно/);
});

test('compass selects the nearest surface entrance and skips missing or off-world sites',()=>{
  const {G}=loadGame(),s=G.state.createGameState({mode:'creative'});
  const canvas={width:1024,height:768};
  s.pause.showCompass=true;
  const button=()=>G.pauseRenderer.getPauseLayout(canvas,s).buttons.find(b=>b.id==='compass_track_dungeon');
  assert.equal(button(),undefined);
  s.undergroundSites={dungeons:[{x:60},{x:120}]};
  s.surfaceAt[60]=30;s.surfaceAt[120]=18;
  s.player.x=63*16;
  assert.equal(button().label,'В путь');
  assert.equal(G.corridors.nearestDungeon(s).x,60.5*16);
  s.pause.activeCompassTarget='dungeon';
  s.player.x=118*16;
  assert.equal(button().label,'Убрать');
  assert.equal(G.corridors.nearestDungeon(s).y,17.5*16);
  s.activeDimension='fire';
  assert.equal(button(),undefined);
  assert.equal(G.corridors.nearestDungeon(s),null);
});

test('compass navigation and target buttons fit on compact screens',()=>{
  const {G}=loadGame(),s=G.state.createGameState({mode:'creative'});
  s.pause.showCompass=true;
  s.undergroundSites={dungeons:[{x:60}]};
  for(const [width,height] of [[800,640],[390,740],[768,360],[1200,800]]) {
    const {buttons}=G.pauseRenderer.getPauseLayout({width,height},s);
    const prev=buttons.find(b=>b.id==='compass_prev_page');
    for(const b of buttons.filter(b=>b.id.startsWith('compass_track_')))assert.ok(b.y+b.h<prev.y);
    assert.ok(buttons.at(-1).y+buttons.at(-1).h<=height);
  }
});
