const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
function loadGame(dom = null) {
  const storage = new Map();
  const context = vm.createContext({ window: dom?.window || {}, document: dom?.document || { getElementById: () => null }, console,
    localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k,v) => storage.set(k,v), removeItem: k => storage.delete(k) } });
  for (const [, file] of fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/src="\.\/(src\/[^" ]+\.js)"/g)) {
    if (file === 'src/app/menuUi.js') break;
    vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
  }
  return context.window.MC2D;
}
function fixture(G) {
  const s = G.state.createGameState({id:'farm-test'});
  for(let x=0;x<G.constants.WORLD_W;x++) { s.surfaceAt[x]=50; s.world[50][x]=G.blocks.BLOCK.GRASS; }
  s.player.x=20*G.constants.TILE; s.player.y=48*G.constants.TILE;
  return s;
}
function select(G,s,id,count=4) { s.player.hotbar[0]=G.inventory.createItemStack(id,count); s.player.selectedSlot=0; }
test('tasty stick is ordinary stick plus meat; eating returns a stick even with full storage',()=>{
 const G=loadGame(),I=G.items.ITEM,s=fixture(G);assert.ok(I.TASTY_STICK);
 const r=G.craftingRecipes.RECIPES.find(r=>r.result.id===I.TASTY_STICK);assert.deepEqual(Array.from(r.pattern.flat()),[I.STICK,I.RAW_MUTTON]);
 for(const slot of G.inventory.getStorageSlots(s)) G.inventory.copySlot(slot,G.inventory.createItemStack(I.COAL,64));
 select(G,s,I.TASTY_STICK,2);s.player.satiety=10;
 assert.equal(G.inventory.eatFood(s),true);assert.equal(s.player.satiety,12);assert.equal(s.player.hotbar[0].count,1);
 assert.equal(s.foods.filter(d=>d.itemId===I.STICK).reduce((n,d)=>n+d.amount,0),1);
});
test('four raw pies craft and bake into filling food and one pumpkin gives six seeds',()=>{
 const G=loadGame(),I=G.items.ITEM;
 for(const [type,filling] of [['BERRY','BERRIES'],['MEAT','RAW_MUTTON'],['PUMPKIN','PUMPKIN_FRUIT'],['CARROT','CARROT']]) {
  const r=G.craftingRecipes.RECIPES.find(r=>r.result.id===I['RAW_'+type+'_PIE']);assert.ok(r);
  assert.deepEqual(Array.from(r.pattern.flat()),[I.DOUGH,I[filling]]);
  assert.equal(G.furnaceSystem.getSmeltRecipe(r.result.id).id,I[type+'_PIE']);assert.ok(G.items.getFoodRestore(I[type+'_PIE'])>=24);
 }
 assert.ok(G.craftingRecipes.RECIPES.some(r=>r.pattern[0][0]===I.PUMPKIN_FRUIT && r.result.id===I.PUMPKIN_SEEDS && r.result.count===6));
});
test('carving creates persistent distinct designs and torch crafting preserves their pixels',()=>{
 const G=loadGame();assert.ok(G.carving);const C=G.carving,s=fixture(G),I=G.items.ITEM;
 const a=C.createItemId(C.presets.smile),b=C.createItemId(C.presets.cat);assert.notEqual(a,b);
 assert.equal(G.items.getPlacedBlockId(a),G.blocks.BLOCK.CARVED_PUMPKIN);
 const grid=Array.from({length:9},()=>G.inventory.createSlot());grid[0]=G.inventory.createItemStack(a);grid[1]=G.inventory.createItemStack(G.blocks.BLOCK.TORCH);
 const r=G.craftingRecipes.findMatchingRecipe(grid);assert.ok(r);assert.deepEqual(C.parseItemId(r.result.id).mask,C.parseItemId(a).mask);assert.equal(C.parseItemId(r.result.id).lit,true);
 select(G,s,I.PUMPKIN_FRUIT,2);C.open(s,20,49);C.setPreset(s,'cat');assert.equal(C.finish(s),true);assert.equal(G.inventory.countItem(s,b),1);assert.equal(G.inventory.countItem(s,I.PUMPKIN_FRUIT),1);
 assert.equal(G.saveSystem.saveWorld(s),true);const loaded=G.saveSystem.loadWorld('farm-test');assert.equal(G.inventory.countItem(loaded,b),1);
});
test('bench uses eight ordinary planks around iron; glass jars come from smelted sand',()=>{
 const G=loadGame(),B=G.blocks.BLOCK,I=G.items.ITEM;
 const recipe=G.craftingRecipes.RECIPES.find(r=>r.result.id===B.CARVING_BENCH);assert.ok(recipe);
 assert.deepEqual(Array.from(recipe.pattern.flat()),[B.PLANK,B.PLANK,B.PLANK,B.PLANK,I.IRON_INGOT,B.PLANK,B.PLANK,B.PLANK,B.PLANK]);
 assert.equal(G.furnaceSystem.getSmeltRecipe(B.SAND).id,I.GLASS);
 const jar=G.craftingRecipes.RECIPES.find(r=>r.result.id===I.GLASS_JAR);assert.ok(jar);assert.equal(jar.pattern.flat().filter(id=>id===I.GLASS).length,3);
});
test('carving strokes interpolate pixels, undo restores a preset and full bags lose nothing',()=>{
 const G=loadGame(),s=fixture(G),C=G.carving,I=G.items.ITEM;assert.ok(C);
 C.open(s,20,49);C.clear(s);C.drawLine(s,0,0,11,11);assert.equal(s.carving.mask.reduce((a,b)=>a+b,0),12);
 C.setPreset(s,'evil');C.undo(s);assert.equal(s.carving.mask.reduce((a,b)=>a+b,0),12);
 for(const slot of G.inventory.getStorageSlots(s)) G.inventory.copySlot(slot,G.inventory.createItemStack(I.COAL,64));
 select(G,s,I.PUMPKIN_FRUIT,2);const before=JSON.stringify(G.inventory.getStorageSlots(s));
 assert.equal(C.finish(s),false);assert.equal(JSON.stringify(G.inventory.getStorageSlots(s)),before);
 select(G,s,I.PUMPKIN_FRUIT,1);assert.equal(C.finish(s),true);assert.equal(C.parseItemId(s.player.hotbar[0].id).mask.reduce((a,b)=>a+b,0),12);
});
test('every pie actually cooks in a fueled furnace',()=>{
 const G=loadGame(),s=fixture(G),B=G.blocks.BLOCK,I=G.items.ITEM;
 G.world.setBlock(s,20,49,B.FURNACE);
 for(const type of ['BERRY','MEAT','PUMPKIN','CARROT']) {
  const f=G.furnaceSystem.ensureFurnaceAt(s,20,49);f.input=G.inventory.createItemStack(I['RAW_'+type+'_PIE']);f.fuel=G.inventory.createItemStack(I.COAL);f.output=G.inventory.createSlot();f.progress=0;
  for(let i=0;i<70;i++)G.furnaceSystem.updateFurnaces(s,.1);
  assert.equal(f.output.id,I[type+'_PIE']);assert.equal(f.output.count,1);assert.equal(f.input.count,0);
 }
});
test('recipe book includes a working lantern example and actual crafting preserves custom faces',()=>{
 const G=loadGame(),s=fixture(G),C=G.carving,B=G.blocks.BLOCK;
 const examples=G.crafting.getRecipeBookEntries();const lantern=examples.find(r=>r.name.includes('любой рисунок'));assert.ok(lantern);
 assert.equal(C.parseItemId(lantern.result.id).lit,true);
 const id=C.createItemId(C.presets.sad);G.crafting.openCrafting(s);
 s.crafting.grid[0]=G.inventory.createItemStack(id,2);s.crafting.grid[8]=G.inventory.createItemStack(B.TORCH,2);G.crafting.updateCraftingResult(s);
 const canvas={width:1280,height:800},layout=G.crafting.getCraftingLayout(canvas,s);
 G.crafting.handleCraftingPointer(s,{mouse:{x:layout.result.x+4,y:layout.result.y+4,justPressed:true,button:0}},canvas);
 assert.equal(s.crafting.cursor.id,C.createItemId(C.presets.sad,true));assert.equal(s.crafting.cursor.count,1);
 assert.equal(s.crafting.grid[0].count,1);assert.equal(s.crafting.grid[8].count,1);
 for(const recipe of examples) {assert.ok(G.items.getItemDefinition(recipe.result.id),recipe.name);for(const id of recipe.pattern.flat()) if(id!=null)assert.ok(G.items.getItemDefinition(id),recipe.name);}
});
test('the last tasty stick reuses its slot; eating a stack returns each stick exactly once',()=>{
 const G=loadGame(),s=fixture(G),I=G.items.ITEM;
 for(const slot of G.inventory.getStorageSlots(s)) G.inventory.copySlot(slot,G.inventory.createItemStack(I.COAL,64));
 select(G,s,I.TASTY_STICK,3);s.player.satiety=10;
 for(let n=0;n<3;n++)assert.equal(G.inventory.eatFood(s),true);
 assert.equal(G.inventory.countItem(s,I.STICK),1);assert.equal(G.inventory.countItem(s,I.TASTY_STICK),0);
 assert.equal(s.foods.filter(d=>d.itemId===I.STICK).reduce((n,d)=>n+d.amount,0),2);assert.equal(s.player.satiety,16);
});

test('DOM editor builds canvas and buttons, captures keyboard even outside focus, and cleans listeners',()=>{
 const listeners=new Map(),paint=[];let focused=null;
 class Element {
  constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.style={};this.attrs={};}
  setAttribute(k,v){this.attrs[k]=v;}
  append(...els){this.children.push(...els);for(const el of els)el.parent=this;}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(el=>el!==this);}
  focus(){focused=this;}
  getContext(){return {fillRect:(...r)=>paint.push(r)};}
  getBoundingClientRect(){return {left:0,top:0,width:288,height:288};}
  setPointerCapture(){}
 }
 const body=new Element('body');
 const dom={document:{body,createElement:t=>new Element(t),getElementById:()=>null,get activeElement(){return focused;}},window:{addEventListener:(type,fn,capture)=>listeners.set(type,{fn,capture}),removeEventListener:(type,fn)=>{if(listeners.get(type)?.fn===fn)listeners.delete(type);}}};
 const G=loadGame(dom),s=fixture(G);select(G,s,G.items.ITEM.PUMPKIN_FRUIT,1);G.carving.open(s,20,49);
 const overlay=body.children[0],panel=overlay.children[0];assert.equal(overlay.attrs.role,'dialog');assert.ok(paint.length>144);
 const canvas=panel.children.find(el=>el.tagName==='CANVAS');assert.ok(canvas);
 const buttons=panel.children.flatMap(el=>el.children).filter(el=>el.tagName==='BUTTON');assert.equal(buttons.length,9);assert.equal(focused.textContent,'Готово');
 buttons.find(b=>b.textContent==='Очистить').onclick();canvas.onpointerdown({preventDefault(){},button:0,pointerId:1,clientX:1,clientY:1});canvas.onpointermove({clientX:287,clientY:287});canvas.onpointerup();assert.equal(s.carving.mask.reduce((a,b)=>a+b,0),12);
 const listener=listeners.get('keydown');assert.ok(listener);assert.equal(listener.capture,true);
 let stopped=false,prevented=false;listener.fn({key:'e',code:'KeyE',stopImmediatePropagation(){stopped=true;},preventDefault(){prevented=true;}});assert.equal(stopped,true);assert.equal(s.carving.open,true);
 listener.fn({key:'Escape',code:'Escape',stopImmediatePropagation(){},preventDefault(){prevented=true;}});assert.equal(prevented,true);assert.equal(s.carving.open,false);assert.equal(body.children.length,0);assert.equal(listeners.has('keydown'),false);
});

test('one placeable, edible pumpkin also accepts legacy fruit stacks and drops', () => {
  const G = loadGame(), s = fixture(G), pumpkin = G.blocks.BLOCK.PUMPKIN;
  const entries = G.creativeInventory.getCreativeEntries();
  assert.equal(entries.filter(slot => G.items.getItemDefinition(slot.id).label === 'Тыква').length, 1);
  assert.equal(G.items.ITEM.PUMPKIN_FRUIT, pumpkin);
  s.player.hotbar[0] = { id: 'pumpkin_fruit', count: 2 };
  s.player.selectedSlot = 0;
  s.foods.push({ itemId: 'pumpkin_fruit', amount: 1 });
  assert.equal(G.saveSystem.saveWorld(s), true);
  const loaded = G.saveSystem.loadWorld('farm-test');
  assert.equal(loaded.foods.at(-1).itemId, pumpkin);
  assert.equal(G.inventory.selectedPlaceableId(loaded), pumpkin);
  G.inventory.addItem(loaded, pumpkin, 1);
  assert.equal(loaded.player.hotbar[0].count, 3);
  loaded.player.satiety = 40;
  assert.equal(G.inventory.eatFood(loaded), true);
  assert.equal(loaded.player.satiety, 50);
  assert.equal(loaded.player.hotbar[0].count, 2);
});
