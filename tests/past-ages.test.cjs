const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
function game() {
  const storage = new Map();
  const c = vm.createContext({
    window: {},
    document: { getElementById: () => null },
    console,
    localStorage: {
      getItem: (k) => storage.get(k) || null,
      setItem: (k, v) => storage.set(k, v),
      removeItem: (k) => storage.delete(k),
    },
  });
  for (const [, file] of fs.readFileSync('index.html', 'utf8').matchAll(/src="\.\/(src\/[^" ]+\.js)"/g)) {
    if (file === 'src/app/menuUi.js') break;
    vm.runInContext(fs.readFileSync(file, 'utf8'), c, { filename: file });
  }
  return { G: c.window.MC2D, storage };
}

const { G } = game(),
  B = G.blocks.BLOCK;
const I = G.items.ITEM,
  T = G.constants.TILE;
function fixture() {
  const s = G.state.createGameState({ id: 'past-test', worldType: 'normal', mode: 'survival' });
  s.wildlife = [];
  for (let x = 0; x < 100; x++) {
    s.surfaceAt[x] = 50;
    s.world[50][x] = B.GRASS;
  }
  Object.assign(s.player, { x: 20 * T, y: 50 * T - s.player.h, layer: 1 });
  return s;
}
function hold(s, id, count = 1) {
  s.player.hotbar[0] = G.inventory.createItemStack(id, count);
  s.player.selectedSlot = 0;
}
function click(s, x, y, button = 0, down = true, dt = 0.05) {
  const z = G.constants.VIEW_ZOOM;
  G.interaction.handleMouse(
    s,
    { mouse: { x: x * z, y: y * z, button, justPressed: down, down }, keys: new Set() },
    { x: 0, y: 0 },
    dt,
  );
}
test('oases, buried walls and village cats persist through a save', () => {
  for (const seed of ['x', 'oasis2', 'Прошлые века']) {
    const s = G.state.createGameState(G.saveSystem.createWorldMeta({ seed }));
    G.random.withSeed(seed, () => G.generation.generateWorld(s));
    const sites = s.biomeAt.flatMap((b, i) =>
      ['oasis', 'dry_oasis'].includes(b) && b !== s.biomeAt[i - 1] ? [i] : [],
    );
    assert.ok([1, 2].includes(sites.length));
    for (const start of sites) {
      for (let d=1;d<=6;d++) {
        assert.equal(s.biomeAt[start-d],'desert');
        assert.equal(s.biomeAt[start+36+d],'desert');
      }
      assert.ok(s.firePyramid && s.waterWell);
      const protectedSites = [s.firePyramid, s.waterWell, ...s.humanSettlements.villages];
      for (const {bounds} of protectedSites)
        assert.ok(start + 39 < bounds.x0 || start - 3 > bounds.x1);
      const x = start + 26, y = s.surfaceAt[x];
      assert.equal(s.world[y][x], B.SILT);
      assert.equal(s.world[y - 1][x], s.biomeAt[x] === 'dry_oasis' ? B.DRY_PALM : B.WATER);
    }
    const ruins = [];
    s.world.forEach((row, y) =>
      row.forEach((id, x) => {
        if (id === B.SUSPICIOUS_SAND && ['oasis','dry_oasis'].includes(s.biomeAt[x])) {
          assert.match(s.biomeAt[x], /^(dry_)?oasis$/);
          assert.ok(y >= s.surfaceAt[x]);
          ruins.push(x);
        }
      }),
    );
    assert.ok(ruins.length >= 3);
    G.humansEntity.updateHumans(s, 1 / 60);
    G.wildlife.update(s, 1 / 60);
    for (const kind of ['crab', 'gull', 'cat'])
      assert.ok(
        s.wildlife.some((e) => e.kind === kind),
        kind,
      );
    if (seed === 'x') {
      assert.ok(G.saveSystem.saveWorld(s));
      const loaded = G.saveSystem.loadWorld(s.worldMeta.id);
      const cat = loaded.wildlife.find((e) => e.kind === 'cat');
      assert.ok(loaded.humans.some((h) => h.id === cat.ownerId));
      assert.equal(loaded.biomeAt[sites[0]], s.biomeAt[sites[0]]);
      assert.ok(loaded.world.some((row) => row.includes(B.SUSPICIOUS_SAND)));
    }
  }
});
test('all registered items and blocks have a creative entry apart from explicit exceptions and shared forms', () => {
  const s = fixture();
  s.worldMeta.mode = 'creative';
  const ids = new Set(
    G.creativeInventory
      .getCreativeEntries()
      .concat(G.creativeInventory.getSpawnEggCreativeEntries(s))
      .map((e) => e.id),
  );
  const excluded = [B.AIR, B.BEDROCK, B.JACK_O_LANTERN, B.GOLD_GIFT, B.BLUE_GIFT, B.WRAPPED, B.STALAGMITE];
  for (const id of [...Object.values(B), ...Object.values(I)])
    assert.equal(ids.has(id), !excluded.includes(id), String(id));
  for (const [k, id] of Object.entries(I))
    if (k.startsWith('SPAWN_EGG_')) {
      const next = fixture();
      hold(next, id);
      assert.ok(G.spawnEggSystem.tryUseSelectedSpawnEgg(next, 20, 49), k);
      assert.equal(G.past.actors(next).length, 1, k);
      assert.equal(next.player.hotbar[0].count, 0);
    }
});
test('wolf detects excavations and the one sand uses biome wash tables', () => {
  const s = fixture(),
    e = G.wildlife.create('wolf', 20 * T, 49 * T);
  s.world[51][23] = B.SUSPICIOUS_SAND;
  assert.equal(G.past.sniff(s, e, 0.05).x, 23 * T);
  assert.equal(G.caveFeatures.rollLoot(() => 0, 'oasis').id, I.TIP);
  assert.equal(G.caveFeatures.rollLoot(() => 0.99, 'desert').id, I.COIN);
  assert.equal(G.caveFeatures.rollLoot(() => 0.99, 'beach').id, I.IRON_INGOT);
  s.world[48][20] = B.WATER;
  const sand = { itemId: B.SUSPICIOUS_SAND, x: 20 * T, y: 48 * T, w: 6, h: 6, amount: 6 };
  assert.ok(G.caveFeatures.wash(s, sand));
  assert.notEqual(sand.itemId, B.SUSPICIOUS_SAND);
});
test('bow charges, consumes one arrow on release and hits a mob, spear thrust works', () => {
  const s = fixture();
  hold(s, I.BOW);
  G.inventory.addItem(s, I.ARROW, 2);
  const target = G.wildlife.create('wolf', 25 * T, 49 * T);
  s.wildlife.push(target);
  click(s, 25 * T, 49 * T, 2, true, 1);
  assert.equal(s.aim.power, 1);
  click(s, 25 * T, 49 * T, 2, false);
  assert.equal(G.inventory.countItem(s, I.ARROW), 1);
  for (let i = 0; i < 15; i++) G.past.update(s, 1 / 60);
  assert.equal(target.hp, 9);
  hold(s, I.SPEAR);
  click(s, 25 * T, 49 * T);
  assert.equal(target.hp, 5);
  s.player.vx = 100;
  G.past.update(s, 0.5);
  click(s, 25 * T, 49 * T, 2);
  assert.ok(target.hp <= 0);
});
test('claw only extends construction and a defeated crab drops it', () => {
  const s = fixture(),
    crab = G.past.create('crab', 20 * T, 50 * T);
  s.wildlife.push(crab);
  crab.hp = 0;
  G.wildlife.update(s, 0.01);
  assert.equal(s.foods[0].itemId, I.CLAW);
  hold(s, B.STONE, 3);
  const place = () => click(s, 28 * T + 8, 49 * T + 8);
  place();
  assert.equal(s.world[49][28], B.AIR);
  G.inventory.addItem(s, I.CLAW, 1);
  place();
  assert.equal(s.world[49][28], B.STONE);
  click(s, 33*T+8, 49*T+8);
  assert.equal(s.world[49][33], B.STONE);
  click(s, 34*T+8, 49*T+8);
  assert.equal(s.world[49][34], B.AIR);
});
test('swamp witches require night and do not spawn in peaceful mode', () => {
  const s = fixture();
  s.biomeAt.fill('swamp');
  s.cycleTime = 0;
  G.horrorMobs.update(s, 0.1);
  assert.equal(s.horrorMobs.length, 0);
  s.cycleTime = G.constants.DAY + G.constants.SUNSET + 1;
  s.worldMeta.mode = 'peaceful';
  G.horrorMobs.update(s, 0.1);
  assert.equal(s.horrorMobs.length, 0);
  s.worldMeta.mode = 'survival';
  G.horrorMobs.update(s, 0.1);
  assert.equal(s.horrorMobs[0].kind, 'witch');
  assert.ok(Number.isFinite(s.horrorMobs[0].x));
});
test('assistant explains the new rules', () => {
  for (const [q, word] of [
    ['Где найти оазис', 'один или два'],
    ['Где искать древние руины', 'внутри оазисов'],
    ['Что выпадает из песка руин', '35 %'],
    ['Как волк ищет песок', 'лапой'],
    ['Как сделать лук', 'три нити'],
    ['Как сделать стрелу', 'одну стрелу'],
    ['Как сделать копьё', 'двумя палками'],
    ['Как добыть нить', 'паутина'],
    ['Как вырастить пальму', 'саженец'],
    ['Как испечь кокосовую булочку', 'печи'],
    ['Где найти пляж', 'чайки'],
    ['Зачем крабья клешня', 'вдвое'],
    ['Где найти кошку', 'хозяином'],
    ['Где найти ведьму', 'Ночью'],
    ['Как призвать мумию', 'Дедушка Мороз'],
    ['Почему мобы краснеют', 'урон'],
    ['Как работает рождественский режим', 'убрано'],
    ['Что такое древние семена', 'цветок'],
  ])
    assert.ok(G.gameAssistant.answerQuestion(q).includes(word), q);
});
test('new recipes, palm growth, coconut dough and baking work with the real inventories', () => {
  const s = fixture();
  const craft = (ids, result) => {
    const grid = Array.from({ length: 9 }, (_, i) =>
      ids[i] == null ? G.inventory.createSlot() : G.inventory.createItemStack(ids[i]),
    );
    assert.equal(G.craftingRecipes.findMatchingRecipe(grid)?.result.id, result);
  };
  craft([B.COBWEB], I.THREAD);
  craft([null, I.STICK, I.THREAD, I.STICK, null, I.THREAD, null, I.STICK, I.THREAD], I.BOW);
  craft([I.TIP, null, null, I.STICK], I.ARROW);
  craft([I.TIP, null, null, I.STICK, null, null, I.STICK], I.SPEAR);
  craft([B.DRY_PALM], B.DRY_PALM_PLANK);
  craft([B.PALM_LOG], B.PALM_PLANK);
  craft([B.COCONUT], I.COCONUT_FLOUR);
  craft([I.COCONUT_HALF], I.COCONUT_FLOUR);
  s.world[50][25] = B.SAND;
  hold(s, B.PALM_SAPLING);
  assert.ok(G.farming.tryPlant(s, 25, 49));
  assert.ok(G.farming.growTree(s, 25, 49, B.PALM_SAPLING));
  assert.equal(s.world[44][24], B.COCONUT);
  s.foods.push({ itemId: I.COCONUT_FLOUR, amount: 1, x: 24 * T, y: 48 * T, w: 6, h: 6, t: 0 });
  s.world[48][24] = B.WATER;
  G.foodEntity.updateFood(s, 0.05);
  assert.equal(s.foods[0].itemId, I.COCONUT_DOUGH);
  assert.equal(G.furnaceSystem.getSmeltRecipe(I.COCONUT_DOUGH).id, I.COCONUT_BUN);
});
test('summoned mobs survive updates away from flowers, ordinary worlds support witches and mummy combat', () => {
  const s = fixture();
  s.worldMeta.mode = 'creative';
  for (const [i, name] of [
    'BUTTERFLY',
    'MUMMY',
    'WITCH',
    'GULL',
    'BIRD',
    'SANTA',
    'SNOW',
    'CAT',
    'UNDERGROUND_KING',
  ].entries()) {
    hold(s, I['SPAWN_EGG_' + name]);
    G.spawnEggSystem.tryUseSelectedSpawnEgg(s, 22 + i * 3, 49);
  }
  for (let i = 0; i < 5; i++) {
    G.horrorMobs.update(s, 0.05);
    G.ancient.update(s, 0.05);
    G.wildlife.update(s, 0.05);
  }
  assert.equal(G.past.actors(s).length, 9);
  for (const { mob } of G.past.actors(s)) assert.ok(Number.isFinite(mob.x) && Number.isFinite(mob.y));
  const mummy = s.wildlife.find((e) => e.kind === 'mummy');
  assert.equal(mummy.hp, 48);
  assert.ok(G.ancient.hit(s, mummy.x + 2, mummy.y + 2, 48));
  G.wildlife.update(s, 0.05);
  assert.ok(!s.wildlife.includes(mummy));
  assert.equal(s.foods.length, 0);
});
test('residents can take damage while Santa and peaceful kings remain protected', () => {
  const s = fixture();
  for (const name of ['SANTA', 'UNDERGROUND_KING', 'WATERFOLK_CHIEF', 'WATERFOLK', 'HUMAN_FARMER', 'REINDEER']) {
    hold(s, I['SPAWN_EGG_' + name]);
    G.spawnEggSystem.tryUseSelectedSpawnEgg(s, 23, 49);
    const m = G.past.actors(s)[0].mob;
    s.player.hotbar[0] = G.inventory.createSlot();
    const before = m.hp ?? 6;
    click(s, m.x + 4, m.y + 5);
    assert.equal(m.hp ?? 6, before - (['WATERFOLK', 'HUMAN_FARMER', 'REINDEER'].includes(name) ? 1 : 0), name);
    s.wildlife = [];
    s.humans = [];
    s.waterfolk = [];
    s.christmasMobs = [];
  }
});
test('distant witches can be hit by arrows and missed shots stick to the first solid wall', () => {
  const s = fixture();
  const witch = G.horrorMobs.create('witch', 33 * T, 50 * T - 24);
  s.horrorMobs.push(witch);
  const shoot = () => {
    hold(s, I.BOW);
    G.inventory.addItem(s, I.ARROW, 1);
    click(s, 33 * T, 48 * T - 10, 2, true, 1);
    click(s, 33 * T, 48 * T - 10, 2, false);
    for (let i = 0; i < 32; i++) G.past.update(s, 1 / 60);
  };
  s.world[48][28] = B.STONE;
  s.world[49][28] = B.STONE;
  shoot();
  assert.equal(witch.hp, 5);
  assert.ok(s.foods.some((m) => m.itemId === I.ARROW && m.stuck));
  s.world[48][28] = s.world[49][28] = B.AIR;
  shoot();
  assert.ok(witch.hp <= 0);
});
test('assistant distinguishes sand origins and explains trading, achievements, silt and eggs', () => {
  for (const [question, expected] of [
    ['Где найти ил', 'сухой котловины'],
    ['Могут ли оазисы заменить пирамиду или колодец', '86'],
    ['Как торговать с жителем', 'ПКМ'],
    ['Что выпадает из подозрительного песка руин', '35 %'],
    ['Что выпадает из подозрительного песка пляжа', '55 %'],
    ['Какие достижения есть в обновлении Прошлые века', 'девять'],
    ['Как призвать ведьму', 'без промокода'],
  ])
    assert.ok(G.gameAssistant.answerQuestion(question).includes(expected), question);
});

test('single beach starts on sand beside shallow water, with shore wildlife and buried finds', () => {
  for (const seed of ['beach-1', 'beach-2']) {
    const meta = G.saveSystem.createWorldMeta({ seed, worldType: 'single_biome', singleBiome: 'beach' });
    const s = G.state.createGameState(meta);
    G.random.withSeed(seed, () => G.generation.generateWorld(s));
    const mid = Math.floor((s.player.x + s.player.w / 2) / T);
    assert.ok(s.biomeAt.every(b => b === 'beach'));
    for (const x of [mid - 1, mid]) {
      assert.equal(s.world[s.surfaceAt[x]][x], B.SAND);
      assert.equal(s.world[s.surfaceAt[x]-1][x], B.AIR);
    }
    const shore = s.surfaceAt.slice(mid - 10, mid + 11);
    assert.ok(shore.some((y, i) => s.world[y - 1][mid - 10 + i] === B.WATER));
    assert.ok(s.world.some(row => row.slice(mid - 10, mid + 11).includes(B.SUSPICIOUS_SAND)));
    for (const kind of ['crab', 'gull']) {
      assert.ok(s.wildlife.some(e => e.kind === kind && Math.abs(e.x - s.player.x) < T * 12));
    }
  }
  assert.match(G.gameAssistant.answerQuestion('Как выглядит один биом Пляж'), /мелководье/);
});

for (const singleBiome of ['oasis', 'dry_oasis']) {
  test('single biome starts on the bank of a real ' + singleBiome, () => {
    const dry = singleBiome === 'dry_oasis';
    const seed = 'oasis-fix';
    const meta = G.saveSystem.createWorldMeta({ seed, worldType: 'single_biome', singleBiome });
    const s = G.state.createGameState(meta);
    G.random.withSeed(seed, () => G.generation.generateWorld(s));
    const mid = Math.floor((s.player.x + s.player.w / 2) / T);
    const y = s.surfaceAt[mid];
    assert.ok(s.biomeAt.every(b => b === singleBiome));
    assert.equal(s.world[y][mid], dry ? B.CRACKED_SOIL : B.GRASS);
    assert.equal(s.world[y-1][mid], B.AIR);
    const profile = [1,2,2,3,4,4,5,5,5,4,4,3,2,2,1];
    profile.forEach((depth,i) => {
      const x = mid+1+i;
      assert.equal(s.surfaceAt[x], y+depth);
      assert.equal(s.world[y+depth][x], B.SILT);
      if (dry) assert.equal(s.backdrop.columns[x][2],y+depth+1);
    });
    if (dry) {
      for (let x=mid+4; x<mid+10; x++) assert.equal(s.world[s.surfaceAt[x]-1][x], B.DRY_PALM);
      assert.equal(s.world[s.surfaceAt[mid+10]-1][mid+10], B.DRY_PALM_LEAF);
      assert.ok(!s.world.slice(y-1,y+6).some(row=>row.slice(mid-18,mid+19).includes(B.WATER)));
    } else {
      assert.equal(s.world[y-1][mid-6], B.PALM_LOG);
      assert.equal(s.world[y-6][mid+15], B.COCONUT);
      assert.ok(s.world[y].slice(mid+1,mid+16).every(id=>id===B.WATER));
      assert.equal(s.world[y+5][mid+8], B.SILT);
    }
    assert.ok(s.world.some(row => row.includes(B.SUSPICIOUS_SAND)));
    const question = 'Как выглядит один биом ' + (dry ? 'Засохший оазис' : 'Оазис');
    assert.match(G.gameAssistant.answerQuestion(question), dry ? /сухие пальмы/ : /кокосами/);
  });
}

test('breaking a palm coconut gives two usable halves and milk leaves food', () => {
  for (const mode of ['survival', 'creative']) {
    const s = fixture();
    s.worldMeta.mode = mode;
    G.world.setBlock(s, 22, 48, B.COCONUT, 2);
    for (let i=0; i<3 && s.world[48][22] === B.COCONUT; i++) click(s, 22*T+8, 48*T+8, 0, true, 3);
    assert.equal(s.world[48][22], B.AIR, mode);
    assert.equal(G.inventory.countItem(s, B.COCONUT), 0);
    for (const id of [I.COCONUT_HALF, I.COCONUT_MILK]) assert.equal(G.inventory.countItem(s,id), 1);
    s.player.selectedSlot = s.player.hotbar.findIndex(slot => slot.id === I.COCONUT_MILK);
    s.player.health = 2;
    s.player.satiety = 40;
    assert.ok(G.inventory.eatFood(s));
    assert.equal(s.player.health, G.combat.getMaxHealth(s));
    assert.equal(s.player.satiety, 40);
    assert.equal(G.inventory.countItem(s, I.COCONUT_HALF), 2);
    assert.ok(G.inventory.eatFood(s));
    assert.equal(s.player.satiety, 48);
  }
  assert.match(G.gameAssistant.answerQuestion('Как выпить кокосовое молоко'), /восстановит здоровье/);
  assert.match(G.gameAssistant.answerQuestion('Что выпадает из кокоса'), /две половинки/);
});

test('milk is preserved at full health and the extra half is never lost with full bags', () => {
  const s = fixture();
  for (const slot of G.inventory.getStorageSlots(s)) Object.assign(slot, G.inventory.createItemStack(B.STONE, 1));
  hold(s, I.COCONUT_MILK, 2);
  s.player.health = G.combat.getMaxHealth(s);
  assert.equal(G.inventory.eatFood(s), false);
  assert.equal(s.player.hotbar[0].count, 2);
  s.player.health--;
  assert.ok(G.inventory.eatFood(s));
  assert.equal(s.player.hotbar[0].count, 1);
  assert.equal(s.foods.at(-1).itemId, I.COCONUT_HALF);
});

test('ten different solid first-layer ruins guard buried finds', () => {
  const s = fixture(), profiles = new Set();
  for (let i=0; i<G.oases.layouts.length; i++) {
    for(let y=40;y<=59;y++) s.world[y].fill(y<50 ? B.AIR : B.SAND,20,35);
    G.oases.ruins(s,20,50,i);
    profiles.add(JSON.stringify(s.world.slice(40,50).map(row=>row.slice(20,35))));
    for(let x=20;x<35;x++) for(let y=40;y<=59;y++) {
      assert.equal(G.layers.at(s,x,y),1);
      if(s.world[y][x]===B.SUSPICIOUS_SAND) {
        assert.ok(y>=53);
        assert.equal(s.world[51][x],B.DUNE_BRICK);
      }
    }
    assert.ok(s.world.slice(54,59).some(row=>row.includes(B.AMPHORA)));
  }
  assert.equal(profiles.size,10);
  assert.match(G.gameAssistant.answerQuestion('Где искать древние руины'), /10 типов/);
  assert.match(G.gameAssistant.answerQuestion('Что сделать из сухой пальмы'), /четыре доски/);
});

test('survival drops retain stacks and durability until collected', () => {
  const s=fixture();
  hold(s,I.SPEAR,1);
  s.player.hotbar[0].durability=4;
  s.player.armor.head=G.inventory.createItemStack(I.IRON_HELMET);
  s.crafting.grid[0]=G.inventory.createItemStack(B.SAND,13);
  s.crafting.cursor=G.inventory.createItemStack(I.COIN,7);
  G.inventory.dropOnDeath(s);
  assert.equal(s.foods.length,4);
  assert.ok(G.inventory.isSlotEmpty(s.player.armor.head));
  const x=s.player.x;
  s.player.x+=100;
  G.foodEntity.updateFood(s,35);
  assert.equal(s.foods.length,4);
  s.player.x=x;
  G.foodEntity.updateFood(s,0.1);
  assert.equal(s.foods.length,0);
  assert.equal(G.inventory.countItem(s,B.SAND),13);
  assert.equal(G.inventory.countItem(s,I.COIN),7);
  assert.equal(s.player.hotbar.find(slot=>slot.id===I.SPEAR).durability,4);
  s.worldMeta.mode='peaceful';
  G.inventory.dropOnDeath(s);
  assert.equal(s.foods.length,0);
  assert.match(G.gameAssistant.answerQuestion('Где мои вещи после смерти'), /месте гибели/);
});

test('death loot stays in its own dimension across a save and reload', () => {
  const s=fixture();
  G.state.ensureDimensions(s);
  s.dimensions.fire=G.state.captureDimensionState(fixture());
  assert.ok(G.state.switchDimension(s,'fire'));
  hold(s,I.COIN,9);
  G.inventory.dropOnDeath(s);
  const {x,y}=s.foods[0];
  assert.ok(G.state.switchDimension(s,'overworld'));
  assert.equal(s.foods.length,0);
  assert.ok(G.saveSystem.saveWorld(s));
  const loaded=G.saveSystem.loadWorld(s.worldMeta.id);
  assert.ok(G.state.switchDimension(loaded,'fire'));
  const [drop]=loaded.foods;
  assert.ok(drop.deathDrop);
  assert.equal(drop.amount,9);
  assert.equal(drop.x,x);
  assert.equal(drop.y,y);
});

test('one sand stack uses the washing biome and old sand IDs migrate on load', () => {
  const s = fixture();
  for (const [biome,expected] of [['beach',I.CARROT],['oasis',I.SMALL_DIAMOND],['dry_oasis',I.SMALL_DIAMOND],['desert',I.IRON_INGOT],['lake',I.CARROT]]) {
    s.biomeAt[20]=biome;
    if (biome==='lake') {
      s.player.x=19*T;
      s.biomeAt[19]='beach';
    }
    s.world[48][20]=B.WATER;
    const food={itemId:B.SUSPICIOUS_SAND,x:20*T,y:48*T,w:6,h:6,amount:1};
    // The same 90.85% roll yields different items in all three tables.
    G.random.withSeed('3',()=>G.caveFeatures.wash(s,food));
    assert.equal(food.itemId,expected,biome);
  }
  s.world[50][20]=191;
  s.world[50][21]=192;
  s.player.hotbar[0]={id:192,count:3,durability:null};
  assert.ok(G.saveSystem.saveWorld(s));
  const saved=G.saveSystem.loadWorld(s.worldMeta.id);
  for (const x of [20,21]) assert.equal(saved.world[50][x],B.SUSPICIOUS_SAND);
  assert.equal(G.inventory.countItem(saved,B.SUSPICIOUS_SAND),3);
  assert.match(G.gameAssistant.answerQuestion('От чего зависит добыча из песка'),/биома промывки/);
});

test('swamp hut, resident, chest, spirit exclusion and night vision survive a save', () => {
  const seed = 'hut';
  const s = G.state.createGameState(G.saveSystem.createWorldMeta({ seed }));
  G.random.withSeed(seed, () => G.generation.generateWorld(s));
  const [{ x, floor }] = s.undergroundSites.witchHuts;
  assert.equal(s.biomeAt[x], 'swamp');
  const witch = s.horrorMobs.find(m => m.hutFloor && m.anchorX === x * T);
  assert.equal(witch.kind, 'witch');
  assert.equal(s.world[floor - 1][x + 3], B.CHEST);
  const chest = G.chestSystem.getChestAt(s, x + 3, floor - 1);
  assert.equal(chest.slots[0].id, I.NIGHT_VISION);
  assert.equal(chest.slots[1].id, I.FIREFLY_JAR);
  assert.ok([I.SMALL_DIAMOND, I.GOLD_INGOT].includes(chest.slots[2].id));
  s.player.x = (x + 16) * T;
  s.player.y = witch.y;
  witch.x = (x + 8) * T;
  G.horrorMobs.update(s, 0.05);
  assert.ok(witch.x + witch.w <= (x + 5) * T);
  s.cycleTime = G.constants.DAY + G.constants.SUNSET + 1;
  const spirit = G.wildlife.create('spirit', (x - 8) * T, (floor - 2) * T);
  s.wildlife = [spirit, G.wildlife.create('firefly', x * T, spirit.y)];
  for (let i = 0; i < 80; i++) G.wildlife.update(s, .05);
  assert.ok(spirit.x + spirit.w < (x - 6) * T);
  hold(s, I.NIGHT_VISION, 2);
  s.player.selectedSlot = 1;
  G.inventory.eatFood(s);
  assert.equal(s.player.nightVisionTimer, 0);
  s.player.selectedSlot = 0;
  const hints = G.interaction.controlHints(s, {mouse:{x:0,y:0}, keys:new Set()}, {x:0,y:0});
  assert.ok(hints.some(([key, text]) => key === 'E' && text === 'Выпить зелье'));
  assert.ok(G.inventory.eatFood(s));
  assert.equal(s.player.hotbar[0].count, 1);
  assert.equal(s.player.nightVisionTimer, 300);
  G.dayCycle.updateNightVision(s.player, 42);
  assert.ok(G.saveSystem.saveWorld(s));
  const loaded = G.saveSystem.loadWorld(s.worldMeta.id);
  assert.equal(loaded.horrorMobs.find(m => m.hutFloor).homeLeft, (x - 5) * T);
  assert.equal(loaded.undergroundSites.witchHuts[0].x, x);
  assert.equal(loaded.player.nightVisionTimer, 258);
  const phase = G.dayCycle.phaseInfo(loaded);
  assert.equal(phase.phase, 'night');
  assert.equal(G.dayCycle.darknessForPlayer(loaded.player, phase, .72), 0);
  G.dayCycle.updateNightVision(loaded.player, 258);
  assert.equal(G.dayCycle.darknessForPlayer(loaded.player, phase, .72), .72);
  assert.equal(G.dayCycle.darknessForPlayer(loaded.player, phase, 0), phase.darkness);
});

test('peaceful swamp huts have loot without a witch', () => {
  const seed = 'hut';
  const s = G.state.createGameState(G.saveSystem.createWorldMeta({seed, mode:'peaceful', worldType:'single_biome', singleBiome:'swamp'}));
  G.random.withSeed(seed, () => G.generation.generateWorld(s));
  const [{x, floor}] = s.undergroundSites.witchHuts;
  assert.equal(G.chestSystem.getChestAt(s,x+3,floor-1).slots[0].id, I.NIGHT_VISION);
  assert.ok(!s.horrorMobs.some(m => m.kind === 'witch'));
});

test('assistant explains the hut, its guardian, spirits and potion', () => {
  for (const [q, re] of [
    ['Где найти домик ведьмы?', /на болоте/],
    ['Где найти ведьму?', /привязана/],
    ['Почему болотные духи облетают домик?', /светлячком/],
    ['Где найти зелье?', /сундука/],
    ['Почему духи боятся ведьмы?', /светлячком/],
    ['Как выпить зелье ночного зрения?', /нажми E/],
    ['Сколько действует зелье ночного зрения?', /5 минут/],
  ]) assert.match(G.gameAssistant.answerQuestion(q), re);
});

test('witches and skeletons turn only toward a valid target', () => {
  for (const kind of ['witch', 'skeleton']) {
    const s = fixture();
    const m = G.horrorMobs.create(kind, 25 * T, 50 * T - 24);
    s.horrorMobs = [m];
    m.dir = 1;
    for (const mode of ['creative', 'spectator', 'hardcore_spectator']) {
      s.worldMeta.mode = mode;
      for (const x of [20, 30, 20]) {
        s.player.x = x * T;
        G.horrorMobs.update(s, .016);
        assert.equal(m.dir, 1, kind + ' ' + mode);
        assert.equal(m.vx, 0);
        assert.equal(s.horrorShots.length, 0);
      }
    }
    s.worldMeta.mode = 'survival';
    G.horrorMobs.update(s, .016);
    assert.equal(m.dir, -1);
    assert.equal(s.horrorShots.length, 1);
    s.player.x = 30 * T;
    G.horrorMobs.update(s, .016);
    assert.equal(m.dir, 1);
  }
  assert.match(G.gameAssistant.answerQuestion('Следят ли ведьмы за игроком в креативе?'), /не поворачиваются/);
});
