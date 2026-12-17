(() => {
  const Game = window.MC2D;
  const { TILE, GRAVITY } = Game.constants;
  const { ITEM } = Game.items;
  const { rand } = Game.math;
  const { getBlock, blockSolid } = Game.world;
  const { createItemStack, removeFromSlot } = Game.inventory;

  function isCreativeLike(state) {
    return !!(state.worldMeta && (state.worldMeta.mode === 'creative' || state.worldMeta.mode === 'infinite_inventory'));
  }

  function findSpawnSpot(state, tx, ty, wTiles = 1, hTiles = 2, layer = 1) {
    for (let dy = 0; dy >= -4; dy -= 1) {
      const baseTy = ty + dy;
      let clear = true;
      for (let oy = 0; oy < hTiles; oy += 1) {
        for (let ox = 0; ox < wTiles; ox += 1) {
          const block = getBlock(state, tx + ox, baseTy - oy, layer);
          if (block !== Game.blocks.BLOCK.AIR && block !== Game.blocks.BLOCK.WATER) clear = false;
        }
      }
      if (!clear) continue;
      let solidFloor = false;
      for (let ox = 0; ox < wTiles; ox += 1) {
        if (Game.layers.supportAt(state, (tx + ox) * TILE + 1, (baseTy + 1) * TILE, {layer})) solidFloor = true;
      }
      if (solidFloor) return { x: tx * TILE + 2, y: (baseTy - (hTiles - 1)) * TILE };
    }
    return null;
  }

  function createAnimal(tx, ty) {
    return Game.animalsEntity.createSheep(tx, ty);
  }

  function createZombie(tx, ty) {
    return { x: tx * TILE, y: ty * TILE, w: 12, h: 24, vx: 0, vy: 0, onGround: false, attackCd: 0, hp: 3, burnTimer: 0, jumpCd: 0, obstacleTimer: 0 };
  }

  function createPirateZombie(tx, ty, dir = 1) {
    return {
      x: tx * TILE,
      y: ty * TILE,
      w: 12,
      h: 24,
      vx: 0,
      vy: 0,
      onGround: false,
      attackCd: 0,
      hp: 4,
      burnTimer: 0,
      jumpCd: 0,
      obstacleTimer: 0,
      pirate: true,
      dir,
    };
  }

  function createAshGuardian(tx, ty) {
    return {
      x: tx * TILE,
      y: ty * TILE,
      w: 14,
      h: 26,
      vx: 0,
      vy: 0,
      onGround: false,
      attackCd: 0.4,
      hp: 12,
      maxHp: 12,
      burnTimer: 0,
      jumpCd: 0,
      obstacleTimer: 0,
      ashGuardian: true,
      dir: Math.random() < 0.5 ? -1 : 1,
    };
  }

  function createSpider(tx, ty) {
    return { x: tx * TILE + 1, y: ty * TILE + 4, w: 14, h: 10, vx: 0, vy: 0, onGround: false, hp: 2, attackCd: 0, clickCd: 0, moveTimer: rand(0.4, 1.5), dir: Math.random() < 0.5 ? -1 : 1, jumpCd: 0, obstacleTimer: 0 };
  }

  function createHuman(tx, ty, profession = 'farmer', role = 'villager') {
    return {
      id: `egg-human-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e5).toString(36)}`,
      villageId: null, homeId: null, x: tx * TILE + 2, y: ty * TILE, w: 12, h: 22, vx: 0, vy: 0, hp: 4,
      onGround: false, dir: Math.random() < 0.5 ? -1 : 1, role, profession,
      palette: { body: '#75624f', accent: role === 'guard' ? '#5477a7' : '#84a96e', hat: '#8f6a3f' },
      state: role === 'guard' ? 'guard' : 'idle', stateTimer: rand(1.2, 2.8), route: [], routeIndex: 0,
      routeTargetId: null, attackCd: 0, clickCd: 0, homeNodeId: null, workNodeId: null, towerNodeId: null,
      sleepBlockX: null, sleepBlockY: null, sleeping: false,
    };
  }

  function createDwarf(tx, ty, role = 'miner') {
    return {
      id: `egg-dwarf-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e5).toString(36)}`,
      settlementId: null, homeId: null, x: tx * TILE + 2, y: ty * TILE, w: 12, h: 20, vx: 0, vy: 0,
      onGround: false, hp: 5, dir: Math.random() < 0.5 ? -1 : 1, state: 'idle', stateTimer: rand(1.2, 2.8),
      attackCd: 0, mineTimer: 0, jumpCd: 0, obstacleTimer: 0, targetX: tx, targetY: ty, route: [], routeIndex: 0,
      routeTargetId: null, role, worksiteIndex: -1,
    };
  }

  function createFireGuard(tx, ty, role = 'guard') {
    return { x: tx * TILE + 1, y: ty * TILE, w: 14, h: 24, vx: 0, vy: 0, onGround: false, hp: 50, maxHp: 50, dir: 1, attackCd: 0, jumpCd: 0, obstacleTimer: 0, patrolTimer: 2, role, breakTimer: 0, miningSwing: 0 };
  }

  function createFireBoss(tx, ty) {
    return { x: tx * TILE - 15, y: ty * TILE - 18, w: 30, h: 42, vx: 0, vy: 0, onGround: false, hp: 70, maxHp: 70, attackCd: 0, dir: 1, phase: 'idle', arenaX: tx, isBoss: true, name: 'Огненный страж' };
  }

  function createFireKing(tx, ty) {
    return { x: tx * TILE - 40, y: ty * TILE - 140, w: 80, h: 160, vx: 0, vy: 0, onGround: false, hp: 100, maxHp: 100, attackCd: 0, phase: 'idle', phaseTimer: 0, dir: 1, summonStage: 0, awakened: true, erupted: false, castleCenterX: tx, castleBaseY: ty + 10, isBoss: true, name: 'Огненный король' };
  }

  function createFriendlyFireKing(tx, ty) {
    return { x: tx * TILE, y: ty * TILE - 24, w: 20, h: 30, state: 'freed', stateTimer: 0, targetX: null, targetY: null, freed: true };
  }

  function createKraken(tx, ty) {
    return {
      x: tx * TILE - 24, y: ty * TILE - 16, w: 64, h: 48, hp: 200, maxHp: 200, phase: 'idle', phaseTimer: 0, attackCd: 0.6,
      dir: 1, vx: 0, vy: 0, isBoss: true, name: 'Кракен', arena: { x0: Math.max(0, (tx - 12) * TILE), x1: (tx + 12) * TILE, y0: Math.max(0, (ty - 8) * TILE), y1: (ty + 8) * TILE },
    };
  }

  function createWaterfolk(tx, ty, chief = false) {
    return {
      x: tx * TILE + 2,
      y: ty * TILE,
      w: 16,
      h: 20,
      dir: Math.random() < 0.5 ? -1 : 1,
      dirTimer: rand(1.8, 4),
      timer: 0,
      anchorX: tx * TILE + 2,
      anchorY: ty * TILE,
      anchorPhase: Math.random() * Math.PI * 2,
      chief,
    };
  }

  function createWindfolk(tx, ty, chief = false) {
    return {
      x: tx * TILE + 2,
      y: ty * TILE,
      w: 14,
      h: 20,
      dir: Math.random() < 0.5 ? -1 : 1,
      dirTimer: rand(1.8, 4),
      timer: 0,
      anchorX: tx * TILE + 2,
      anchorY: ty * TILE,
      anchorPhase: Math.random() * Math.PI * 2,
      chief,
      steamForm: false,
      chestKey: null,
      sleeping: false,
      sleepBlockX: null,
      sleepBlockY: null,
    };
  }

  function createGoldenFlowerGuardian(tx, ty) {
    return {
      x: tx * TILE - 20,
      y: ty * TILE - 24,
      w: 44,
      h: 60,
      hp: 300,
      maxHp: 300,
      phase: 'idle',
      phaseTimer: 0,
      attackCd: 0.8,
      dir: 1,
      vx: 0,
      vy: 0,
      isBoss: true,
      name: 'Страж золотых цветов',
      arena: { x0: Math.max(0, (tx - 16) * TILE), x1: (tx + 16) * TILE, y0: Math.max(0, (ty - 12) * TILE), y1: (ty + 10) * TILE },
    };
  }

  function createAirGuardian(tx, ty) {
    return {
      x: tx * TILE - 18,
      y: ty * TILE - 18,
      w: 36,
      h: 36,
      hp: 450,
      maxHp: 450,
      vx: 0,
      vy: 0,
      dir: 1,
      phaseTimer: 0,
      isBoss: true,
      name: 'Страж воздуха',
      arena: { x0: Math.max(0, (tx - 18) * TILE), x1: (tx + 18) * TILE, y0: Math.max(0, (ty - 16) * TILE), y1: (ty + 16) * TILE },
    };
  }

  function createAirThief(tx, ty) {
    return {
      x: tx * TILE - 14,
      y: ty * TILE - 28,
      w: 28,
      h: 40,
      hp: 550,
      maxHp: 550,
      vx: 0,
      vy: 0,
      dir: 1,
      phaseTimer: 0,
      attackCooldown: 0,
      isBoss: true,
      name: 'Воздушный вор',
      arena: { x0: Math.max(0, (tx - 14) * TILE), x1: (tx + 14) * TILE, y0: Math.max(0, (ty - 10) * TILE), y1: (ty + 10) * TILE },
    };
  }

  function createEvilTrunk(tx, ty) {
    return {
      x: tx * TILE - 18,
      y: ty * TILE - 24,
      w: 36,
      h: 52,
      hp: 550,
      maxHp: 550,
      vx: 0,
      vy: 0,
      dir: 1,
      phaseTimer: 0,
      attackCooldown: 0,
      isBoss: true,
      name: 'Злой ствол',
      arena: { x0: Math.max(0, (tx - 10) * TILE), x1: (tx + 10) * TILE, y0: Math.max(0, (ty - 10) * TILE), y1: (ty + 12) * TILE },
    };
  }

  const EGG_DEFS = [
    {id:ITEM.SPAWN_EGG_SMITH,spawn(s,x,y){s.humans.push(createHuman(x,y,'smith'));}},
    ...['mummy','santa','reindeer','snowman','snow','scare','pumpkin','bird','butterfly',
      'keeper','keeper_crystal','keeper_lake','keeper_mushroom','underground_king','resident','crab','gull','cat'].map(kind=>({
      id:ITEM['SPAWN_EGG_'+kind.toUpperCase()], wTiles:['mummy','reindeer'].includes(kind)?2:1,
      hTiles:kind==='mummy'?4:['bird','butterfly','gull','cat','crab'].includes(kind)?1:2,
      hostile:kind==='mummy',
      spawn(s,x,y,layer){Game.past.summon(s,kind,x,y,this.hTiles,layer);}
    })),
    ...[[ITEM.SPAWN_EGG_SKELETON, 'skeleton'], [ITEM.SPAWN_EGG_WITCH, 'witch'], [ITEM.SPAWN_EGG_BAT, 'bat']]
      .map(([id, kind]) => ({ id, wTiles: 1, hTiles: kind === 'bat' ? 1 : 2, hostile: true,
        spawn(state, tx, ty, layer) { (state.horrorMobs ||= []).push({...Game.horrorMobs.create(kind, tx * TILE + 2, ty * TILE),layer}); } })),
    ...[
      [ITEM.SPAWN_EGG_TIGER, 'tiger', 2, 2],
      [ITEM.SPAWN_EGG_WOLF, 'wolf', 2, 1],
      [ITEM.SPAWN_EGG_FOX, 'fox', 2, 1],
      [ITEM.SPAWN_EGG_SWAMP_SPIRIT, 'spirit', 1, 1],
      [ITEM.SPAWN_EGG_FIREFLY, 'firefly', 1, 1],
    ].map(([id, kind, wTiles, hTiles]) => ({ id, wTiles, hTiles, spawn(state, tx, ty) {
      (state.wildlife ||= []).push(Game.wildlife.create(kind, tx * TILE, ty * TILE));
    } })),
    { id: ITEM.SPAWN_EGG_SHEEP, wTiles: 1, hTiles: 2, spawn(state, tx, ty) { state.animals.push(createAnimal(tx, ty)); } },
    { id: ITEM.SPAWN_EGG_ZOMBIE, hostile: true, wTiles: 1, hTiles: 2, spawn(state, tx, ty) { state.zombies.push(createZombie(tx, ty)); } },
    { id: ITEM.SPAWN_EGG_PIRATE_ZOMBIE, hostile: true, wTiles: 1, hTiles: 2, spawn(state, tx, ty) { state.zombies.push(createPirateZombie(tx, ty, Math.random() < 0.5 ? -1 : 1)); } },
    { id: ITEM.SPAWN_EGG_ASH_GUARDIAN, hostile: true, wTiles: 1, hTiles: 2, spawn(state, tx, ty) { state.zombies.push(createAshGuardian(tx, ty)); } },
    { id: ITEM.SPAWN_EGG_SPIDER, hostile: true, wTiles: 2, hTiles: 1, spawn(state, tx, ty) { state.spiders.push(createSpider(tx, ty)); } },
    { id: ITEM.SPAWN_EGG_DWARF_GUARD, wTiles: 1, hTiles: 2, spawn(state, tx, ty) { state.dwarves.push(createDwarf(tx, ty, 'guard')); } },
    { id: ITEM.SPAWN_EGG_DWARF_MINER, wTiles: 1, hTiles: 2, spawn(state, tx, ty) { state.dwarves.push(createDwarf(tx, ty, 'miner')); } },
    { id: ITEM.SPAWN_EGG_HUMAN_FARMER, wTiles: 1, hTiles: 2, spawn(state, tx, ty) { state.humans.push(createHuman(tx, ty, 'farmer')); } },
    { id: ITEM.SPAWN_EGG_HUMAN_SHEPHERD, wTiles: 1, hTiles: 2, spawn(state, tx, ty) { state.humans.push(createHuman(tx, ty, 'shepherd')); } },
    { id: ITEM.SPAWN_EGG_HUMAN_MASON, wTiles: 1, hTiles: 2, spawn(state, tx, ty) { state.humans.push(createHuman(tx, ty, 'mason')); } },
    { id: ITEM.SPAWN_EGG_HUMAN_LUMBER, wTiles: 1, hTiles: 2, spawn(state, tx, ty) { state.humans.push(createHuman(tx, ty, 'lumber')); } },
    { id: ITEM.SPAWN_EGG_HUMAN_MINER, wTiles: 1, hTiles: 2, spawn(state, tx, ty) { state.humans.push(createHuman(tx, ty, 'miner')); } },
    { id: ITEM.SPAWN_EGG_HUMAN_MERCHANT, wTiles: 1, hTiles: 2, spawn(state, tx, ty) { state.humans.push(createHuman(tx, ty, 'merchant')); } },
    { id: ITEM.SPAWN_EGG_HUMAN_GUARD, wTiles: 1, hTiles: 2, spawn(state, tx, ty) { state.humans.push(createHuman(tx, ty, 'guard', 'guard')); } },
    ...['basalt','cinder'].map(profession=>({id:ITEM['SPAWN_EGG_'+profession.toUpperCase()],
      spawn(s,x,y){s.fireGuards.push({...createFireGuard(x,y),profession,id:profession+'-'+Date.now()});}})),
    { id: ITEM.SPAWN_EGG_FIRE_GUARD, hostile: true, wTiles: 1, hTiles: 2, spawn(state, tx, ty) { state.fireGuards.push(createFireGuard(tx, ty)); } },
    { id: ITEM.SPAWN_EGG_FIRE_GUARDIAN, wTiles: 2, hTiles: 3, spawn(state, tx, ty) { state.fireBoss = createFireBoss(tx, ty); } },
    { id: ITEM.SPAWN_EGG_FIRE_KING, wTiles: 5, hTiles: 10, spawn(state, tx, ty) { state.fireKing = createFireKing(tx, ty); } },
    { id: ITEM.SPAWN_EGG_FRIENDLY_FIRE_KING, wTiles: 2, hTiles: 3, spawn(state, tx, ty) { state.friendlyFireKing = createFriendlyFireKing(tx, ty); } },
    { id: ITEM.SPAWN_EGG_KRAKEN, wTiles: 4, hTiles: 4, spawn(state, tx, ty) { state.kraken = createKraken(tx, ty); } },
    { id: ITEM.SPAWN_EGG_WATERFOLK, wTiles: 1, hTiles: 2, spawn(state, tx, ty) { state.waterfolk.push(createWaterfolk(tx, ty, false)); } },
    { id: ITEM.SPAWN_EGG_WATERFOLK_CHIEF, wTiles: 1, hTiles: 2, spawn(state, tx, ty) { state.waterfolk.push(createWaterfolk(tx, ty, true)); } },
    { id: ITEM.SPAWN_EGG_WINDFOLK, wTiles: 1, hTiles: 2, spawn(state, tx, ty) { if (!Array.isArray(state.windfolk)) state.windfolk = []; state.windfolk.push(createWindfolk(tx, ty, false)); } },
    { id: ITEM.SPAWN_EGG_WINDFOLK_CHIEF, wTiles: 1, hTiles: 2, spawn(state, tx, ty) { if (!Array.isArray(state.windfolk)) state.windfolk = []; state.windfolk.push(createWindfolk(tx, ty, true)); } },
    { id: ITEM.SPAWN_EGG_GOLDEN_FLOWER_GUARDIAN, wTiles: 3, hTiles: 4, spawn(state, tx, ty) { state.goldenFlowerGuardian = createGoldenFlowerGuardian(tx, ty); } },
    { id: ITEM.SPAWN_EGG_AIR_GUARDIAN, wTiles: 3, hTiles: 3, spawn(state, tx, ty) { state.airGuardian = createAirGuardian(tx, ty); } },
    { id: ITEM.SPAWN_EGG_AIR_THIEF, wTiles: 3, hTiles: 4, spawn(state, tx, ty) { state.airThief = createAirThief(tx, ty); } },
    { id: ITEM.SPAWN_EGG_EVIL_TRUNK, wTiles: 3, hTiles: 4, spawn(state, tx, ty) { state.evilTrunk = createEvilTrunk(tx, ty); } },
  ];

  const EGG_MAP = Object.fromEntries(EGG_DEFS.map((entry) => [entry.id, entry]));

  function isSpawnEgg(itemId) {
    return !!EGG_MAP[itemId];
  }

  function getSpawnEggEntries(state) {
    return EGG_DEFS.map((entry) => createItemStack(entry.id, 64));
  }

  function canSummon(state, id, tx, ty, layer) {
    const egg = EGG_MAP[id];
    return !!egg && !(egg.hostile && state.worldMeta?.mode === 'peaceful') &&
      !!findSpawnSpot(state, tx, ty, egg.wTiles || 1, egg.hTiles || 2, layer);
  }

  function tryUseSelectedSpawnEgg(state, tx, ty, layer = 1) {
    const slot = state.player.hotbar[state.player.selectedSlot];
    if (!slot || !slot.id || !isSpawnEgg(slot.id)) return false;
    const egg = EGG_MAP[slot.id];
    if (egg.hostile && state.worldMeta?.mode === 'peaceful') {
      state.ui.noticeText = 'В мирном режиме нельзя призвать этого врага.';
      state.ui.noticeTimer = 3;
      return true;
    }
    const spot = findSpawnSpot(state, tx, ty, egg.wTiles || 1, egg.hTiles || 2, layer);
    if (!spot) {
      state.ui.noticeText = 'Нет места для призыва.';
      state.ui.noticeTimer = 2.5;
      return true;
    }
    const before = new Set(Game.layers.arrays.flatMap(key => state[key] || []));
    const bosses = Object.fromEntries(Game.layers.singles.map(key => [key, state[key]]));
    egg.spawn(state, tx, Math.floor(spot.y / TILE), layer);
    for (const key of Game.layers.arrays) for (const entity of state[key] || []) if (!before.has(entity)) entity.layer = layer;
    for (const key of Game.layers.singles) if (state[key] && state[key] !== bosses[key]) state[key].layer = layer;
    if (!isCreativeLike(state)) removeFromSlot(slot, 1);
    state.ui.noticeText = 'Моб призван.';
    state.ui.noticeTimer = 2;
    Game.layers.notify(state, layer, true);
    return true;
  }

  Game.spawnEggSystem = { isSpawnEgg, canSummon, getSpawnEggEntries, tryUseSelectedSpawnEgg };
})();
