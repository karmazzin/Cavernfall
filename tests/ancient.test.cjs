const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), vm=require('node:vm');
function game(){const storage=new Map();const c=vm.createContext({window:{},document:{getElementById:()=>null},console,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}});for(const [,f]of fs.readFileSync('index.html','utf8').matchAll(/src="\.\/(src\/[^" ]+\.js)"/g)){if(f==='src/app/menuUi.js')break;vm.runInContext(fs.readFileSync(f,'utf8'),c,{filename:f});}return c.window.MC2D;}
const G=game(),B=G.blocks.BLOCK,I=G.items.ITEM,A=G.ancient;
function room(kind){
 const s=G.state.createGameState({id:'ancient',mode:'survival'});
 s.cavesMountains={version:1,structures:[],valleys:[]};
 G.ancientSites.cave(s,60,10,kind);
 return s;
}
function approach(s,x,y){
 Object.assign(s.player,{x:x*16+8-s.player.w/2,y:y*16+8-s.player.h/2});
}
test('Порядок плит сохраняется, ошибка сбрасывает знаки и алтарь выдаёт один сундук',()=>{
 let s=room('shrine'),r=A.rooms(s)[0];
 function press(i){
   const q=r.plates[i];
   approach(s,q.x-1,q.y);
   assert.ok(A.use(s));
 }
 assert.ok(A.locked(s,66,46,B.SEALED));
 press(r.order[0]);press(r.order[2]);assert.equal(r.progress,0);
 press(r.order[0]);
 assert.ok(G.saveSystem.saveWorld(s));
 s=G.saveSystem.loadWorld('ancient');r=A.rooms(s)[0];
 assert.equal(r.progress,1);
 press(r.order[1]);press(r.order[2]);
 approach(s,60,44);assert.ok(A.use(s));
 assert.equal(G.world.getBlock(s,66,46),B.WATER);
 const chest=G.chestSystem.getChestAt(s,68,48);
 assert.equal(chest.slots[0].count,4);
 chest.slots[0].count=0;
 assert.equal(A.use(s),false);assert.equal(chest.slots[0].count,0);
});
test('Мумия ждёт подтверждения, мирный режим безопасен, награда сохраняется при полном рюкзаке',()=>{
 const s=room('tomb'),r=A.rooms(s)[0];
 approach(s,60,46);
 s.worldMeta.mode='peaceful';A.use(s);A.use(s);A.update(s,2);
 assert.equal(r.coffin.stage,'closed');
 s.worldMeta.mode='survival';A.use(s);approach(s,30,46);A.update(s,.1);
 approach(s,60,46);A.use(s);assert.equal(r.coffin.stage,'closed');
 A.use(s);A.update(s,1.7);assert.equal(r.boss.hp,48);
 for(let i=0;i<320;i++)A.update(s,1/30);
 for(const slot of [...s.player.hotbar,...s.player.inventory])Object.assign(slot,{id:B.STONE,count:64});
 r.boss.hp=1;G.audio.playHit=()=>{};
 assert.ok(A.hit(s,r.boss.x+8,r.boss.y+10));
 assert.ok(G.achievementsSystem.isUnlocked(s,'defeat_mummy'));
 assert.equal(r.coffin.stage,'reward');
 s.player.hotbar[0]=G.inventory.createSlot();A.use(s);
 assert.equal(G.inventory.countItem(s,I.SAND_ARTIFACT),1);
 assert.equal(r.coffin.stage,'empty');assert.ok(!r.boss);
 s.player.selectedSlot=1;A.use(s);assert.ok(s.crafting.chestOpenKey);
});
test('Форма проходит через песок, возвращает из стены и не позволяет повторное использование до 30 с',()=>{
 const s=room('tomb'),p=s.player;
 p.hotbar[0]=G.inventory.createItemStack(I.SAND_ARTIFACT,1);p.selectedSlot=0;
 approach(s,60,44);const x=p.x;
 G.world.setBlock(s,65,44,B.SANDSTONE);A.use(s);
 assert.ok(!G.world.isSolidAtPixel(s,65*16,44*16,p));
 assert.equal(G.combat.applyPlayerDamage(s,2,{attacker:{}}),0);
 approach(s,65,44);A.update(s,8);assert.equal(p.x,x);
 assert.ok(G.world.isSolidAtPixel(s,65*16,44*16,p));
 A.use(s);assert.equal(p.sandTime,0);
 A.update(s,22);A.use(s);assert.equal(p.sandTime,8);
});
test('22 блока доступны, все 15 рецептов дают нужный результат и объясняются в помощнике',()=>{
 const entries=G.creativeInventory.getCreativeEntries();
 const found=new Set();
 for(let id=B.DARK_BRICK;id<=B.AMPHORA;id++)assert.ok(entries.some(item=>item.id===id));
 for(const recipe of G.craftingRecipes.RECIPES){
   const id=recipe.result.id;
   if(!(id>=B.DARK_BRICK&&id<=B.AMPHORA))continue;
   found.add(id);
   const grid=Array.from({length:9},(_,i)=>{
     const item=recipe.pattern[Math.floor(i/3)]?.[i%3];
     return item==null?G.inventory.createSlot():G.inventory.createItemStack(item,1);
   });
   assert.equal(G.craftingRecipes.findMatchingRecipe(grid)?.result.id,id,recipe.name);
   assert.ok(G.gameAssistant.answerQuestion('Как сделать '+recipe.name).includes('× '+recipe.result.count),recipe.name);
 }
 assert.equal(found.size,15);
});
test('Помощник знает постройки, подсказки, бой и награду',()=>{
 for(const [q,a] of [['Затопленное святилище','плит'],['Где найти Пепельную башню','карта'],['Пепельный клад','стража'],
 ['Как открыть саркофаг','необязательный'],['Как использовать Артефакт песка','30 секунд'],['Как добыть живой корень','лианам'],
 ['Древняя амфора','киркой'],['Где найти тлеющие угли','железной'],['Друза кристаллов эха','алмазная'],
 ['Храм кристального эха','Кристалл озера'],['Святилище корней','узла']]){
   const answer=G.gameAssistant.answerQuestion(q);assert.ok(answer.includes(a),q+' '+answer);
 }
});
test('Кладка и силуэт храма есть в мире, сундуки башни доступны на первом слое',()=>{
 const meta={mode:'survival',interworld:true,worldType:'normal'};
 const u=G.generation.generateUndergroundDimensionBundle(meta,'echo');
 const e=u.undergroundWorldMeta.echoTemple,r=u.undergroundWorldMeta.rootShrine;
 assert.equal(u.world[e.y1-14][e.coreX-4],B.ECHO_CARVED);
 assert.equal(u.world[e.y1-14][e.coreX],B.ECHO_COLUMN);
 assert.equal(u.world[e.coreY][e.coreX],B.ECHO_CORE);
 for(const n of r.nodes)assert.equal(u.world[n.ty][n.tx],B.ROOT_NODE);
 const f=G.generation.generateFireDimensionBundle(meta,'ash');
 const t=f.fireWorldMeta.burnedTower;
 for(const [x,y] of [[2,t.floorY-2],[-1,t.floorY-14],[1,t.topY+2]])
   assert.equal(G.world.getBlock(f,t.centerX+x,y,1),B.CHEST);
});
