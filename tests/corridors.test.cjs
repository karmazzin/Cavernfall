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

test('two surface mazes, classic mines and accessible dwarf galleries across seeds',()=>{
  const {G}=loadGame(),B=G.blocks.BLOCK,layouts=new Set();
  for(const seed of ['166','8','15','7','corridor']) {
    const s=generate(G,{id:seed,seed,worldType:'normal',newGeneration:seed!=='corridor',interworld:true,unknown:true},seed);
    const u=s.undergroundSites;
    assert.equal(u.dungeons.length,2,seed);
    assert.equal(u.mines,undefined);
    assert.equal(G.unknown.mineDetails,undefined);
    // A timbered mine gallery has a wooden floor and ceiling five tiles apart.
    assert.ok(s.world.slice(36,64).some((row,i)=>row.some((id,x)=>
      id===B.PLANK && s.world[41+i][x]===B.PLANK && s.world[38+i][x]===B.PILLAR)));
    for(const d of u.dungeons) {
      const open=reachable(G,s,d.x,s.surfaceAt[d.x]-1);
      for(const p of d.cells) assert.ok(open(p.x,p.y),seed+' maze '+JSON.stringify(p));
      layouts.add(d.cells.map(p=>p.links).join(''));
      assert.equal(new Set(d.cells.map(p=>p.y)).size,4);
      assert.ok(d.cells.length<4*(d.right-d.left)/11);
      let count=0;
      for(const p of d.cells) for(const x of [p.x-3,p.x+3]) {
        if(s.world[p.y][x]!==B.CHEST) continue;
        count++;
        assert.ok(open(x,p.y));
        assert.ok(p.distance>0);
        const chest=G.chestSystem.getChestAt(s,x,p.y);
        assert.ok(chest.slots.some(slot=>slot.count>0));
        assert.equal(chest.ownerSettlementId,null);
      }
      assert.equal(count,3);
      assert.ok(Number.isFinite(G.tools.getBreakTime(B.WET_BRICK,G.items.ITEM.STONE_PICKAXE)));
      assert.ok(!G.ancient.locked(s,d.left,d.top,B.WET_BRICK));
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
    const huts = u.witchHuts || [];
    const residents = s.horrorMobs.filter(m => Number.isFinite(m.hutFloor));
    assert.equal(residents.length, huts.length);
    assert.ok(residents.every(m => m.kind === 'witch' && huts.some(h =>
      h.x * G.constants.TILE === m.anchorX && h.floor * G.constants.TILE === m.hutFloor)));
    const dungeonMobs = s.horrorMobs.filter(m => !Number.isFinite(m.hutFloor));
    assert.deepEqual(new Set(dungeonMobs.map(m=>m.kind)),new Set(['bat','skeleton']));
    G.horrorMobs.update(s,.016);
    assert.equal(s.horrorMobs.length,8 + huts.length);
    if(seed==='8') {
      assert.equal(G.saveSystem.saveWorld(s),true);
      const restored=G.saveSystem.loadWorld(seed);
      assert.equal(restored.worldMeta.unknown,true);
      assert.equal(restored.horrorMobs.length,8 + huts.length);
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
    ['Монстры между этажами',/ищут лестницу/],
    ['Где найти Подземелье?',/два Подземелья/],
    ['Как найти ближайшее Подземелье?',/В путь/],
    ['Как перейти между этажами шахты?',/лестницы в ответвлениях/],
    ['Где вагонетки?',/Вагонеток и подвесных мостов нет/],
    ['Чем ломать стены Подземелья?',/обычной киркой/],
    ['Где найти скелета?',/нет звуков/],
    ['Есть ли ведьмы в Подземелье?',/Ведьмы здесь не появляются/],
    ['Где искать сундуки в Подземелье?',/три сундука/],
    ['Как включить Неизвестность?',/выключена/],
    ['Почему темнеет земля?',/настоящие блоки.*100 %/],
    ['Как устроены заброшенные шахты?',/деревянные подпорки/],
    ['Как попасть к дворфам?',/ложных входов больше нет/],
    ['Где искать глубокие пещеры?',/разломы/],
    ['Почему меняется биом внутри блока?',/застрял/],
  ]) assert.match(G.gameAssistant.answerQuestion(question),expected,question);
});

test('unknown only dims occluded terrain, even at maximum depth',()=>{
  const {G}=loadGame(),surface=Array(50).fill(25);
  assert.equal(G.unknown.dimming(surface,20,25,3),0);
  assert.equal(G.unknown.dimming(surface,20,80,0),0);
  assert.equal(G.unknown.dimming(surface,20,80,3),1);
  assert.equal(G.unknown.dimming(surface,20,31,3),.5);
  assert.equal(G.unknown.dimming(surface,20,36,3),1);
});

test('unknown leaves the street, roofs and interiors untouched',()=>{
  const {G}=loadGame(),s=G.state.createGameState({unknown:true});
  s.surfaceAt.fill(25);
  s.humanSettlements.villages=[{houses:[{x:10,x0:6,x1:14,groundY:25}]}];
  s.player.x=3*16;s.player.y=23*16;
  for(let y=20;y<=25;y++)s.world[y][6]=G.blocks.BLOCK.PLANK;
  G.unknown.draw({},s,{x:0,y:0},{width:320,height:24*16});
  assert.equal(G.unknown.dimming(s.surfaceAt,10,23,3),0);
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

test('ranged mobs keep moving above and below the player and use open ladders',()=>{
  const {G}=loadGame(),T=G.constants.TILE,B=G.blocks.BLOCK;
  for(const kind of ['witch','skeleton']) for(const up of [true,false]) {
    const s=G.state.createGameState({mode:'survival',worldType:'normal'});
    s.undergroundSites={dungeons:[{}]};
    for(let y=10;y<=26;y++) s.world[y].fill(y===20||y===26?B.STONE:B.AIR);
    const m=G.horrorMobs.create(kind,20*T,(up?26:20)*T-24);
    Object.assign(m,{homeLeft:0,homeRight:50*T});
    s.horrorMobs=[m];
    Object.assign(s.player,{x:m.x,y:(up?20:26)*T-s.player.h});
    const tick=n=>{for(let i=0;i<n;i++) G.horrorMobs.update(s,1/60);};
    tick(60);
    assert.ok(Math.abs(m.x-20*T)>T);
    assert.equal(m.attackCd,0);
    for(let y=18;y<26;y++) s.world[y][24]=B.LADDER;
    tick(220);
    assert.ok(Math.abs(m.y+m.h-(up?20:26)*T)<2,JSON.stringify(m));
  }
});

test('unknown fades continuously below steep cliffs',()=>{
  const {G}=loadGame(),surface=Array.from({length:50},(_,i)=>i<25?20:30);
  const depth=(x,y)=>G.unknown.surfaceDistance(surface,x,y);
  assert.equal(depth(24,29),1);
  assert.equal(depth(10,31),10);
  for(let y=21;y<=43;y++) for(let x=1;x<50;x++) {
    assert.ok(Math.abs(depth(x,y)-depth(x-1,y))<=1.00001);
    assert.ok(depth(x,y)>=depth(x,y-1));
  }
});

test('one tile of elevation does not stop a visible ranged attacker',()=>{
  const {G}=loadGame(),T=G.constants.TILE,B=G.blocks.BLOCK;
  for(const kind of ['witch','skeleton']) for(const offset of [-T,T]) {
    const s=G.state.createGameState({mode:'survival',worldType:'normal'});
    s.undergroundSites={dungeons:[{}]};
    s.world[20].fill(B.STONE);
    const m=G.horrorMobs.create(kind,20*T,20*T-24);
    Object.assign(m,{homeLeft:0,homeRight:50*T});
    s.horrorMobs=[m];
    Object.assign(s.player,{x:m.x+6*T,y:20*T-s.player.h+offset});
    if(offset>0) s.world[20].fill(B.AIR,24,30);
    for(let i=0;i<30;i++) G.horrorMobs.update(s,1/60);
    assert.ok(m.x>21*T);
    assert.ok(m.attackCd>0);
  }
});
