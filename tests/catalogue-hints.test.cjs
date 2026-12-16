const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function loadGame() {
  const context = vm.createContext({ window: {}, document: { getElementById: () => null }, console });
  for (const [, file] of fs.readFileSync('index.html', 'utf8').matchAll(/src="\.\/(src\/[^" ]+\.js)"/g)) {
    if (file === 'src/main.js') break;
    vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: file });
  }
  return context.window.MC2D;
}

test('nested categories cover the full catalogue in both inventory modes', () => {
  const G = loadGame(), C = G.creativeInventory, I = G.items.ITEM;
  for (const mode of ['creative', 'infinite_inventory']) {
    const s = G.state.createGameState({mode});
    G.crafting.openCrafting(s);
    const ids = (category, query = '') => {
      Object.assign(s.crafting, {category, query});
      return C.getCatalogue(s).map(e => e.id);
    };
    const all = ids('all');
    const bench = G.blocks.BLOCK.CARVING_BENCH;
    assert.ok(all.includes(bench));
    assert.ok(ids('decor').includes(bench));
    assert.ok(ids('search', 'верстак').includes(bench));
    const groups = C.categories.slice(1).flatMap(([key]) => ids(key));
    assert.deepEqual(groups.sort(), all.sort());
    assert.ok(ids('equipment').includes(I.IRON_SWORD));
    assert.ok(ids('equipment').includes(I.IRON_HELMET));
    assert.ok(ids('tools').includes(I.IRON_PICKAXE));
    assert.ok(ids('eggs').includes(I.SPAWN_EGG_TIGER));
    assert.ok(ids('search','ПРИЗЫВА').includes(I.SPAWN_EGG_TIGER));
    for (const q of ['ДуШк','gjlei','подуш']) assert.ok(ids('search',q).includes(G.blocks.BLOCK.PILLOW));
    assert.equal(ids('search','неттакогопредмета').length,0);
    for (const canvas of [{width:1280,height:800},{width:390,height:844},{width:780,height:360}]) {
      const layout = G.crafting.getCraftingLayout(canvas,s);
      assert.ok(!layout.tabs.spawn_eggs);
      const click = rect => G.crafting.handleCraftingPointer(s,{mouse:{x:rect.x+3,y:rect.y+3,button:0,justPressed:true}},canvas);
      click(layout.tabs.creative);
      assert.equal(s.crafting.category,'all');
      click(layout.creative.filters[0]);
      assert.equal(s.crafting.category,'search');
      s.crafting.query = 'подуш';
      click({...layout.creative.area,x:layout.creative.area.x+12,y:layout.creative.area.y+layout.creative.header});
      assert.ok(G.inventory.countItem(s,G.blocks.BLOCK.PILLOW)>0);
    }
  }
});

test('hints follow pointer and held item without consuming items or changing blocks', () => {
  const G = loadGame(), s = G.state.createGameState(), B = G.blocks.BLOCK, I = G.items.ITEM;
  Object.assign(s.player,{x:128,y:144,selectedSlot:0});
  const input = {keys:new Set(),mouse:{x:168*G.constants.VIEW_ZOOM,y:168*G.constants.VIEW_ZOOM}};
  const hints = () => Object.fromEntries(G.interaction.controlHints(s,input,{x:0,y:0}));
  const hold = id => s.player.hotbar[0] = G.inventory.createItemStack(id,1);
  s.world[10][10] = B.DIRT;
  assert.equal(hints().ЛКМ,'Ломать блок');
  hold(I.WHEAT_SEEDS);
  assert.equal(hints().ЛКМ,'Посадить');
  assert.equal(s.world[10][10],B.DIRT);
  assert.equal(s.player.hotbar[0].count,1);
  hold(I.BREAD);
  s.world[10][10] = B.CHEST;
  assert.equal(hints().ЛКМ,'Открыть сундук');
  assert.equal(hints().E,'Съесть');
  hold(I.EMBER_CORE);
  assert.equal(hints().ЛКМ,'Активировать');
  s.settings.controlHints = false;
  assert.deepEqual(hints(),{});
});

test('villager edge over a wall consumes mining and opens trade on right click or touch', () => {
  const G = loadGame(), s = G.state.createGameState(), camera = {x:0,y:0};
  Object.assign(s.player,{x:128,y:144});
  s.humanSettlements.villages = [{id:'v',houses:[]}];
  s.humans = [{id:'seller',role:'villager',villageId:'v',x:172,y:150,w:12,h:30}];
  s.world[10][10] = G.blocks.BLOCK.DIRT;
  const input = {keys:new Set(),mouse:{x:173*G.constants.VIEW_ZOOM,y:168*G.constants.VIEW_ZOOM}};
  const click = button => {
    Object.assign(input.mouse,{button,justPressed:true,down:true});
    G.interaction.handleMouse(s,input,camera,1);
    assert.equal(s.world[10][10],G.blocks.BLOCK.DIRT);
    assert.equal(s.breaking,null);
  };
  assert.equal(Object.fromEntries(G.interaction.controlHints(s,input,camera)).ПКМ,'Торговать');
  click(0);
  assert.equal(s.crafting.open,false);
  click(2);
  assert.equal(G.crafting.getActiveHumanTrader(s).human.id,'seller');
  G.crafting.closeCrafting(s);
  s.ui.controlMode = 'touch';
  click(0);
  assert.equal(G.crafting.getActiveHumanTrader(s).human.id,'seller');
});
