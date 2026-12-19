(() => {
  const Game = window.MC2D;
  const { TILE, VIEW_ZOOM, CYCLE, DAY, SUNSET } = Game.constants;
  const { BLOCK, PLACEABLE } = Game.blocks;
  const { rand, aabb } = Game.math;
  const { ITEM } = Game.items;
  const { getBlock, setBlock } = Game.world;
  const {
    selectedPlaceableId,
    selectedItemId,
    consumeSelectedPlaceable,
    addToInventory,
    countItem,
    removeItem,
    selectedToolId,
    selectedToolSlot,
    damageSlotTool,
  } = Game.inventory;
  const { getBreakTime, getAttackDamage } = Game.tools;
  const { spawnFood, ANIMAL_STATE, setWalk } = Game.animalsEntity;
  const { ensureFurnaceAt, removeFurnaceAt } = Game.furnaceSystem;
  const { removeChestAt } = Game.chestSystem;
  const { toggleDoor, removeDoorAt, resolveDoorBase } = Game.doorSystem;
  const { onColonyBlockBroken, hitDwarf, removeDwarf, getNearestTrader } = Game.dwarvesEntity;
  const { getNearestHumanTrader } = Game.humansEntity;
  const { removeFromSlot } = Game.inventory;
  const { phaseInfo } = Game.dayCycle;
  const audio = Game.audio;
  const INVISIBLE_BLOCK_BREAK_FACTOR = 0.4;
  const undergroundQuestSystem = Game.undergroundQuestSystem || {};

  function isCreative(state) {
    return !!(state.worldMeta && state.worldMeta.mode === 'creative');
  }

  const BUILD_REACH = 110;
  const CLAW_REACH = BUILD_REACH * 2;

  function hasCreativePlacement(state) {
    return !!(state.worldMeta && (state.worldMeta.mode === 'creative' || state.worldMeta.mode === 'infinite_inventory'));
  }

  function isSpectator(state) {
    return !!(state.worldMeta && (state.worldMeta.mode === 'spectator' || state.worldMeta.mode === 'hardcore_spectator'));
  }


  function getBlockDrops(blockId, state, tx, ty) {
    if (blockId === BLOCK.COCONUT) return [{id: ITEM.COCONUT_HALF, count: 1}, {id: ITEM.COCONUT_MILK, count: 1}];
    return [getBlockDrop(blockId, state, tx, ty)];
  }

  function collectDrops(state, block, tx, ty) {
    for (const drop of getBlockDrops(block, state, tx, ty)) {
      if (!addToInventory(state, drop.id, drop.count) && block === BLOCK.COCONUT)
        spawnFood(state, tx*TILE, ty*TILE, drop.id, drop.count);
    }
  }

  function getBlockDrop(blockId, state, tx, ty) {
    if (blockId===BLOCK.PALM_LEAF && Math.random()<.30) return {id:BLOCK.PALM_SAPLING,count:1};
    if (blockId === BLOCK.AMPHORA && Game.items.getItemDefinition(selectedToolId(state))?.toolType !== 'pickaxe')
      return {id:ITEM.COIN,count:1};
    if (blockId === BLOCK.TORCH) return { id: BLOCK.TORCH, count: 1 };
    if (blockId === BLOCK.STALAGMITE) return { id: BLOCK.STALACTITE, count: 1 };
    const carved = state.carvedPumpkins?.[`${tx},${ty}`];
    if (carved && Game.carving?.parseItemId(carved)) return { id: carved, count: 1 };
    const farmDrop = Game.farming.getDrop(state, tx, ty);
    if (farmDrop) return farmDrop;
    if (blockId === BLOCK.COAL_ORE) return { id: ITEM.COAL, count: 1 };
    if (blockId === BLOCK.IRON_ORE) return { id: ITEM.RAW_IRON, count: 1 };
    if (blockId === BLOCK.GOLD_ORE) return { id: ITEM.RAW_GOLD, count: 1 };
    if (blockId === BLOCK.DIAMOND_ORE) return { id: ITEM.SMALL_DIAMOND, count: Math.floor(rand(1, 5)) };
    if (blockId === BLOCK.DEEP_ORE) return { id: ITEM.DEEP_CRYSTAL, count: 1 };
    if (blockId === BLOCK.FRIENDSHIP_ORE) return { id: ITEM.FRIENDSHIP_INGOT, count: 1 };
    if (blockId === BLOCK.STEAM_ORE) return { id: ITEM.STEAM_INGOT, count: 1 };
    return { id: blockId, count: 1 };
  }

  function notifyMedicineRecipe(state) {
    const garden = state.waterWorldMeta && state.waterWorldMeta.goldenGarden;
    if (!garden || garden.recipeShown) return;
    garden.recipeShown = true;
    state.ui.noticeText = 'Рецепт лекарства: сверху и снизу золотой цветок, по бокам хлеб, в центре морковь.';
    state.ui.noticeTimer = 7;
  }

  function releaseFriendlyFireKing(state) {
    if (!state.fireDungeon || !state.friendlyFireKing || state.friendlyFireKing.freed) return;
    const dungeon = state.fireDungeon;
    for (let ty = dungeon.cageY0; ty <= dungeon.cageY1; ty += 1) {
      setBlock(state, dungeon.cageX0, ty, BLOCK.AIR);
      setBlock(state, dungeon.cageX1, ty, BLOCK.AIR);
    }
    for (let tx = dungeon.cageX0; tx <= dungeon.cageX1; tx += 1) {
      setBlock(state, tx, dungeon.cageY0, BLOCK.AIR);
      setBlock(state, tx, dungeon.cageY1, BLOCK.AIR);
    }
    if(state.worldMeta.interworld){
      setBlock(state, dungeon.sealX, dungeon.sealY, BLOCK.AIR);
      state.quake={timer:.8,strength:3};
      Game.audio.realmSound('chains');
    }
    state.friendlyFireKing.freed = true;
    state.friendlyFireKing.state = 'awakening';
    state.friendlyFireKing.stateTimer = 1.1;
    state.friendlyFireKing.targetX = dungeon.centerX * TILE + 18;
    state.fireDungeon.released = true;
    if (Game.achievementsSystem) Game.achievementsSystem.recordEvent(state, 'free_friendly_king');
  }

  function findUsableDungeonSeal(state, input, camera) {
    if (state.activeDimension !== 'fire' || !state.fireDungeon || state.fireDungeon.released) return null;
    const dungeon = state.fireDungeon;
    const playerCx = state.player.x + state.player.w / 2;
    const playerCy = state.player.y + state.player.h / 2;
    const distToSeal = Math.hypot(dungeon.sealX * TILE + TILE / 2 - playerCx, dungeon.sealY * TILE + TILE / 2 - playerCy);
    if (distToSeal > 110) return null;

    if (input && input.mouse && camera) {
      const { tx, ty } = screenToTile(input.mouse.x, input.mouse.y, camera);
      if (tx === dungeon.sealX && ty === dungeon.sealY) return { tx, ty };
    }
    return { tx: dungeon.sealX, ty: dungeon.sealY };
  }

  function useNearbyDungeonSeal(state, input, camera) {
    const target = findUsableDungeonSeal(state, input, camera);
    if (!target) return false;
    if (countItem(state, ITEM.FIRE_DUNGEON_KEY) <= 0) return false;
    releaseFriendlyFireKing(state);
    return true;
  }

  function useSelectedTool(state, amount = 1) {
    const slot = selectedToolSlot(state);
    if (slot) damageSlotTool(slot, amount);
  }

  function isAshCacheChest(state, tx, ty) {
    const cache = state.fireWorldMeta && state.fireWorldMeta.ashCache;
    return !!(cache && tx === cache.tx && ty === cache.ty);
  }

  function hasAshGuardian(state) {
    return (state.zombies || []).some((zombie) => zombie && zombie.ashGuardian);
  }

  function spawnAshGuardian(state, cache) {
    if (!cache || cache.guardianDefeated || hasAshGuardian(state)) return false;
    cache.guardianSpawned = true;
    const spawnTx = Math.max(2, Math.min(state.world[0].length - 3, cache.tx - 3));
    const spawnTy = Math.max(2, cache.ty - 3);
    state.zombies.push({
      x: spawnTx * TILE,
      y: spawnTy * TILE,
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
      dir: 1,
    });
    state.ui.noticeText = 'Пепельный страж поднялся из тайника.';
    state.ui.noticeTimer = 4;
    return true;
  }

  function guardAshCache(state, tx, ty) {
    if (state.worldMeta?.mode === 'peaceful' || !isAshCacheChest(state, tx, ty)) return false;
    const cache = state.fireWorldMeta.ashCache;
    if (cache.guardianDefeated) return false;
    spawnAshGuardian(state, cache);
    state.breaking = null;
    state.ui.noticeText = 'Пока жив Пепельный страж, сундук не открыть.';
    state.ui.noticeTimer = 3.5;
    return true;
  }

  function screenToTile(mx, my, camera) {
    return {
      tx: Math.floor((mx / VIEW_ZOOM + camera.x) / TILE),
      ty: Math.floor((my / VIEW_ZOOM + camera.y) / TILE),
    };
  }

  function resolvePointerTarget(state, input, camera) {
    const touchMode = !!(state.ui && state.ui.controlMode === 'touch');
    const pointerX = touchMode && input.touchTarget && input.touchTarget.active ? input.touchTarget.x : input.mouse.x;
    const pointerY = touchMode && input.touchTarget && input.touchTarget.active ? input.touchTarget.y : input.mouse.y;
    const worldX = pointerX / VIEW_ZOOM + camera.x;
    const worldY = pointerY / VIEW_ZOOM + camera.y;
    const baseTx = Math.floor(worldX / TILE);
    const baseTy = Math.floor(worldY / TILE);
    let best = { tx: baseTx, ty: baseTy };
    let bestScore = Infinity;
    for (let yy = baseTy - 1; yy <= baseTy + 1; yy += 1) {
      for (let xx = baseTx - 1; xx <= baseTx + 1; xx += 1) {
        const cx = xx * TILE + TILE / 2;
        const cy = yy * TILE + TILE / 2;
        const score = Math.hypot(cx - worldX, cy - worldY);
        if (score < bestScore) {
          bestScore = score;
          best = { tx: xx, ty: yy };
        }
      }
    }
    return {
      tx: best.tx,
      ty: best.ty,
      wx: best.tx * TILE + TILE / 2,
      wy: best.ty * TILE + TILE / 2,
      pointerX,
      pointerY,
      worldX,
      worldY,
    };
  }

  function canPlaceBlock(state, tx, ty, id, layer = 1) {
    if (id === BLOCK.DOOR) return Game.doorSystem.canPlaceDoor(state, tx, ty, layer);
    if (!Game.caveFeatures.canPlace(state, tx, ty, id, layer)) return false;
    if (!PLACEABLE.has(id) && !(hasCreativePlacement(state) && typeof id === 'number' && id !== BLOCK.AIR && id !== BLOCK.BEDROCK)) return false;
    if (Game.layers.canMountTorch(state, tx, ty, id, layer)) return true;
    const targetBlock = getBlock(state, tx, ty, null);
    if (targetBlock !== BLOCK.AIR && targetBlock !== BLOCK.WATER && targetBlock !== BLOCK.LAVA) return false;
    if (id === BLOCK.GOLDEN_FLOWER) {
      const below = getBlock(state, tx, ty + 1);
      if (below !== BLOCK.GRASS && below !== BLOCK.DIRT) return false;
    }

    const blockPx = tx * TILE;
    const blockPy = ty * TILE;
    if (layer === 1 && aabb(blockPx, blockPy, TILE, TILE, state.player.x, state.player.y, state.player.w, state.player.h)) return false;

    return true;
  }

  function findUsableDoor(state, input, camera) {
    const candidates = [];
    const playerCx = state.player.x + state.player.w / 2;
    const playerCy = state.player.y + state.player.h / 2;
    const usable = base => base && getBlock(state, base.tx, base.ty) === BLOCK.DOOR
      && Game.layers.at(state, base.tx, base.ty) === (state.player.layer || 1);

    if (input && input.mouse && camera) {
      const { tx, ty } = screenToTile(input.mouse.x, input.mouse.y, camera);
      const base = resolveDoorBase(state, tx, ty);
      if (usable(base)) {
        const dist = Math.hypot(base.tx * TILE + TILE / 2 - playerCx, base.ty * TILE + TILE / 2 - playerCy);
        if (dist <= 110) return base;
      }
    }

    const centerTx = Math.floor(playerCx / TILE);
    const centerTy = Math.floor(playerCy / TILE);
    let best = null;
    let bestDist = Infinity;
    for (let yy = centerTy - 3; yy <= centerTy + 3; yy += 1) {
      for (let xx = centerTx - 3; xx <= centerTx + 3; xx += 1) {
        const base = resolveDoorBase(state, xx, yy);
        if (!usable(base)) continue;
        const key = `${base.tx},${base.ty}`;
        if (candidates.includes(key)) continue;
        candidates.push(key);
        const dist = Math.hypot(base.tx * TILE + TILE / 2 - playerCx, base.ty * TILE + TILE / 2 - playerCy);
        if (dist < bestDist && dist <= 110) {
          bestDist = dist;
          best = base;
        }
      }
    }
    return best;
  }

  function useNearbyDoor(state, input, camera) {
    if (isSpectator(state)) return false;
    const target = findUsableDoor(state, input, camera);
    if (!target) return false;
    toggleDoor(state, target.tx, target.ty);
    return true;
  }

  function findUsablePillow(state, input, camera) {
    if (isSpectator(state) || state.player.sleeping) return null;
    const playerCx = state.player.x + state.player.w / 2;
    const playerCy = state.player.y + state.player.h / 2;
    if (input && input.mouse && camera) {
      const { tx, ty } = screenToTile(input.mouse.x, input.mouse.y, camera);
      if (getBlock(state, tx, ty) === BLOCK.PILLOW) {
        const dist = Math.hypot(tx * TILE + TILE / 2 - playerCx, ty * TILE + TILE / 2 - playerCy);
        if (dist <= 110) return { tx, ty };
      }
    }
    const centerTx = Math.floor(playerCx / TILE);
    const centerTy = Math.floor(playerCy / TILE);
    let best = null;
    let bestDist = Infinity;
    for (let yy = centerTy - 3; yy <= centerTy + 3; yy += 1) {
      for (let xx = centerTx - 3; xx <= centerTx + 3; xx += 1) {
        if (getBlock(state, xx, yy) !== BLOCK.PILLOW) continue;
        const dist = Math.hypot(xx * TILE + TILE / 2 - playerCx, yy * TILE + TILE / 2 - playerCy);
        if (dist <= 110 && dist < bestDist) {
          bestDist = dist;
          best = { tx: xx, ty: yy };
        }
      }
    }
    return best;
  }

  function sleepSkipTime(state) {
    const phase = phaseInfo(state).phase;
    const t = state.cycleTime % CYCLE;
    const base = state.cycleTime - t;
    if (phase === 'night') state.cycleTime = base + CYCLE;
    else if (t < DAY + SUNSET) state.cycleTime = base + DAY + SUNSET;
    else state.cycleTime = base + CYCLE + DAY + SUNSET;
  }

  function useNearbyPillow(state, input, camera) {
    const target = findUsablePillow(state, input, camera);
    if (!target) return false;
    if (!Array.isArray(state.player.sleepRespawnHistory)) state.player.sleepRespawnHistory = [];
    const lastPoint = state.player.sleepRespawnHistory[state.player.sleepRespawnHistory.length - 1];
    if (!lastPoint || lastPoint.dimension !== state.activeDimension || lastPoint.tx !== target.tx || lastPoint.ty !== target.ty) {
      state.player.sleepRespawnHistory.push({
        dimension: state.activeDimension,
        tx: target.tx,
        ty: target.ty,
      });
      if (state.player.sleepRespawnHistory.length > 16) state.player.sleepRespawnHistory.shift();
    }
    state.player.sleeping = true;
    state.player.sleepTimer = 0.8;
    state.player.sleepBlockX = target.tx * TILE;
    state.player.sleepBlockY = target.ty * TILE;
    state.player.vx = 0;
    state.player.vy = 0;
    sleepSkipTime(state);
    return true;
  }

  function hasAllFriendshipTools(state) {
    return countItem(state, ITEM.FRIENDSHIP_PICKAXE) > 0 &&
      countItem(state, ITEM.FRIENDSHIP_AXE) > 0 &&
      countItem(state, ITEM.FRIENDSHIP_SHOVEL) > 0 &&
      countItem(state, ITEM.FRIENDSHIP_SWORD) > 0;
  }

  function findUsableWaterCrystal(state, input, camera) {
    if (isSpectator(state) || state.activeDimension === 'fire' || !state.waterCaves || state.waterCaves.crystalTaken) return null;
    const wc = state.waterCaves;
    if (getBlock(state, wc.crystalX, wc.crystalY) !== BLOCK.WATER_CRYSTAL) return null;
    const playerCx = state.player.x + state.player.w / 2;
    const playerCy = state.player.y + state.player.h / 2;
    const dist = Math.hypot(wc.crystalX * TILE + TILE / 2 - playerCx, wc.crystalY * TILE + TILE / 2 - playerCy);
    if (dist > 110) return null;
    if (input && input.mouse && camera) {
      const { tx, ty } = screenToTile(input.mouse.x, input.mouse.y, camera);
      if (tx === wc.crystalX && ty === wc.crystalY) return { tx, ty };
    }
    return { tx: wc.crystalX, ty: wc.crystalY };
  }

  function useNearbyWaterCrystal(state, input, camera) {
    const target = findUsableWaterCrystal(state, input, camera);
    if (!target) return false;
    if (!hasAllFriendshipTools(state)) {
      state.ui.noticeText = 'Нужны все инструменты дружбы.';
      state.ui.noticeTimer = 3;
      return true;
    }
    const wc = state.waterCaves;
    wc.crystalTaken = true;
    wc.krakenSpawned = true;
    setBlock(state, wc.crystalX, wc.crystalY, BLOCK.WATER);
    removeItem(state, BLOCK.WATER_CRYSTAL, 99);
    state.quake = { timer: 1.1, strength: 6 };
    state.attackFlash = Math.max(state.attackFlash || 0, 0.18);
    state.kraken = {
      x: (wc.region.centerX - 2) * TILE,
      y: (wc.region.centerY - 2) * TILE,
      w: 64,
      h: 48,
      hp: 200,
      maxHp: 200,
      phase: 'idle',
      phaseTimer: 0,
      attackCd: 0.6,
      dir: 1,
      vx: 0,
      vy: 0,
      isBoss: true,
      name: 'Кракен',
      arena: {
        x0: wc.region.x0 * TILE,
        x1: (wc.region.x1 + 1) * TILE,
        y0: wc.region.y0 * TILE,
        y1: (wc.region.y1 + 1) * TILE,
      },
    };
    state.ui.noticeText = 'Кракен вырывает Кристалл воды и пробуждается!';
    state.ui.noticeTimer = 4.5;
    return true;
  }

  function findUsableAirCrystal(state, input, camera) {
    if (isSpectator(state) || state.activeDimension !== 'overworld' || !state.airCaves || state.airCaves.crystalTaken) return null;
    const air = state.airCaves;
    if (getBlock(state, air.crystalX, air.crystalY) !== BLOCK.AIR_CRYSTAL) return null;
    const playerCx = state.player.x + state.player.w / 2;
    const playerCy = state.player.y + state.player.h / 2;
    const dist = Math.hypot(air.crystalX * TILE + TILE / 2 - playerCx, air.crystalY * TILE + TILE / 2 - playerCy);
    if (dist > 120) return null;
    return { tx: air.crystalX, ty: air.crystalY };
  }

  function useNearbyAirCrystal(state, input, camera) {
    const target = findUsableAirCrystal(state, input, camera);
    if (!target) return false;
    if (!addToInventory(state, ITEM.AIR_CRYSTAL, 1)) {
      state.ui.noticeText = 'Инвентарь заполнен. Освободи слот для Кристалла воздуха.';
      state.ui.noticeTimer = 3.5;
      return true;
    }
    state.airCaves.crystalTaken = true;
    state.airCaves.cleared = true;
    setBlock(state, target.tx, target.ty, BLOCK.AIR);
    state.ui.noticeText = 'Воздушный кристалл получен. Теперь можно покинуть Воздушные пещеры.';
    state.ui.noticeTimer = 4.5;
    return true;
  }

  function findUsableAirEntrance(state) {
    if (isSpectator(state) || state.activeDimension !== 'overworld' || !state.airCaves || !state.airCaves.entrance) return null;
    const entrance = state.airCaves.entrance;
    if (!entrance.spawned || !entrance.revealed || entrance.guardianSpawned || entrance.guardianDefeated) return null;
    const playerCx = state.player.x + state.player.w / 2;
    const playerCy = state.player.y + state.player.h / 2;
    const dist = Math.hypot(entrance.altarX * TILE + TILE / 2 - playerCx, entrance.altarY * TILE + TILE / 2 - playerCy);
    if (dist > 110) return null;
    return entrance;
  }

  function useNearbyAirEntrance(state) {
    const entrance = findUsableAirEntrance(state);
    if (!entrance) return false;
    if (countItem(state, ITEM.AIR_CRYSTAL) <= 0) {
      state.ui.noticeText = 'Нужен Кристалл воздуха.';
      state.ui.noticeTimer = 3;
      return true;
    }
    removeItem(state, ITEM.AIR_CRYSTAL, 1);
    entrance.crystalPlaced = true;
    entrance.guardianSpawned = true;
    state.airGuardian = {
      x: entrance.centerX * TILE - 18,
      y: (entrance.y0 + 3) * TILE,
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
      arena: {
        x0: (entrance.x0 - 6) * TILE,
        x1: (entrance.x1 + 6) * TILE,
        y0: Math.max(0, (entrance.y0 - 6) * TILE),
        y1: Math.min(state.world.length * TILE, (entrance.y1 + 6) * TILE),
      },
    };
    state.ui.noticeText = 'Страж воздуха пробудился.';
    state.ui.noticeTimer = 4;
    return true;
  }

  function findUsableAirThiefPortal(state) {
    if (isSpectator(state) || state.activeDimension !== 'air' || !state.airWorldMeta) return null;
    const meta = state.airWorldMeta;
    const playerCx = state.player.x + state.player.w / 2;
    const playerCy = state.player.y + state.player.h / 2;
    const apartment = meta.thiefPortalApartment || null;
    const refuge = meta.thiefRefuge || null;
    if (apartment && meta.hiddenApartmentsVisible && Number.isFinite(apartment.portalX) && Number.isFinite(apartment.portalY)) {
      const dist = Math.hypot(apartment.portalX * TILE + TILE / 2 - playerCx, apartment.portalY * TILE + TILE / 2 - playerCy);
      if (dist <= 92 && getBlock(state, apartment.portalX, apartment.portalY) === BLOCK.AIR_THIEF_PORTAL) {
        return { type: 'to_refuge', apartment, refuge };
      }
    }
    if (refuge && Number.isFinite(refuge.portalX) && Number.isFinite(refuge.portalY)) {
      const dist = Math.hypot(refuge.portalX * TILE + TILE / 2 - playerCx, refuge.portalY * TILE + TILE / 2 - playerCy);
      if (dist <= 92 && getBlock(state, refuge.portalX, refuge.portalY) === BLOCK.AIR_THIEF_PORTAL) {
        return { type: 'from_refuge', apartment, refuge };
      }
    }
    return null;
  }

  function useNearbyAirThiefPortal(state) {
    const target = findUsableAirThiefPortal(state);
    if (!target) return false;
    if (target.type === 'to_refuge') {
      if (!target.refuge) return false;
      state.player.x = target.refuge.portalX * TILE + 6;
      state.player.y = (target.refuge.portalY - 2) * TILE;
      state.player.vx = 0;
      state.player.vy = 0;
      if (!target.refuge.cleared && !state.airThief && Game.airThiefEntity && Game.airThiefEntity.createAirThief) {
        state.airThief = Game.airThiefEntity.createAirThief(target.refuge.thiefX, target.refuge.thiefY, {
          x0: (target.refuge.x0 + 1) * TILE,
          x1: target.refuge.x1 * TILE,
          y0: (target.refuge.y0 + 1) * TILE,
          y1: target.refuge.y1 * TILE,
        });
      }
      state.ui.noticeText = 'Ты вошёл в укрытие вора.';
      state.ui.noticeTimer = 3.5;
      return true;
    }
    if (!target.refuge || !target.refuge.cleared) {
      state.ui.noticeText = 'Пока вор жив, выбраться нельзя.';
      state.ui.noticeTimer = 3;
      return true;
    }
    if (target.apartment && state.airWorldMeta.hiddenApartmentsVisible) {
      state.player.x = target.apartment.centerX * TILE;
      state.player.y = (target.apartment.roomY1 - 2) * TILE;
    } else if (state.airWorldMeta && state.airWorldMeta.castle) {
      state.player.x = state.airWorldMeta.castle.centerX * TILE;
      state.player.y = (state.airWorldMeta.castle.baseY - 3) * TILE;
    } else {
      return false;
    }
    state.player.vx = 0;
    state.player.vy = 0;
    state.ui.noticeText = 'Портал вернул тебя на облако.';
    state.ui.noticeTimer = 3;
    return true;
  }

  function canPourBucket(state, tx, ty, layer, liquid, block) {
    return block === BLOCK.AIR || (block === liquid && Game.layers.at(state, tx, ty) === layer &&
      !!state.fluidFlows?.[`${tx},${ty}`]);
  }

  function useBucket(state, tx, ty, layer, def) {
    const slot = state.player.hotbar[state.player.selectedSlot];
    // The world stores one block per cell, even when that block is on another layer.
    const block = getBlock(state, tx, ty, null);
    if (block !== BLOCK.AIR && Game.layers.at(state, tx, ty) !== layer) return;
    let nextItem;
    let nextBlock;
    if (def.liquidBlock == null) {
      nextItem = [BLOCK.WATER, BLOCK.LAVA].find(id => id === block);
      if (!nextItem) return;
      if (state.fluidFlows?.[`${tx},${ty}`]) {
        state.ui.noticeText = 'Это течение. Набери жидкость у источника.';
        state.ui.noticeTimer = 2;
        return;
      }
      nextBlock = BLOCK.AIR;
    } else {
      if (!canPourBucket(state, tx, ty, layer, def.liquidBlock, block)) return;
      nextItem = ITEM.BUCKET;
      nextBlock = def.liquidBlock;
      if (isCreative(state)) {
        setBlock(state, tx, ty, nextBlock, layer);
        return;
      }
    }
    // A single bucket changes in place, including when the inventory is full.
    // For a stack, reserve room before removing any liquid from the world.
    if (slot.count > 1) {
      if (!addToInventory(state, nextItem, 1)) {
        state.ui.noticeText = 'Освободи место для ведра.';
        state.ui.noticeTimer = 3;
        return;
      }
      removeFromSlot(slot, 1);
    } else {
      Game.inventory.copySlot(slot, Game.inventory.createItemStack(nextItem, 1));
    }
    setBlock(state, tx, ty, nextBlock, layer);
  }

  function canOpenChest(state, tx, ty) {
    const layer = Game.layers.at(state, tx, ty);
    return layer === 1 || (layer === 2 &&
      Game.chestSystem.getChestAt(state, tx, ty)?.ownerSettlementId?.startsWith('human-village-'));
  }

  function isPlantingItem(id) {
    return id === ITEM.WHEAT_SEEDS || id === ITEM.CARROT_SEEDS || id === ITEM.PUMPKIN_SEEDS || Game.blocks.SAPLINGS.has(id);
  }

  function humanAtPointer(state, { worldX, worldY }) {
    const merchants=state.undergroundWorldMeta?.residents||[];
    return (merchants.length?merchants:state.humans).find(h => worldX >= h.x && worldX <= h.x + h.w &&
      worldY >= h.y && worldY <= h.y + h.h && Game.layers.same(state.player, h));
  }

  function canTradeWithHuman(state, human) {
    return human.role !== 'guard' && !!getNearestHumanTrader(state, 86, human.id);
  }

  function mouseHints(state, input, camera, id, def) {
    const p = state.player;
    if (state.relics?.aim) return [['WASD', 'Направление'], ['ЛКМ', 'Отменить рывок']];
    if(id===ITEM.BOW)return [['ПКМ','Натянуть и отпустить']];
    if(id===ITEM.SPEAR)return [['ЛКМ','Укол'],['ПКМ','Выставить копьё']];
    if (id === ITEM.EMBER_CORE || id === ITEM.FOUR_ELEMENTS_ARTIFACT) {
      const cooldown = id === ITEM.EMBER_CORE ? p.emberCooldown : p.elementsCooldown;
      return cooldown > 0 || state.relics?.dash ? [] : [['ЛКМ', 'Активировать']];
    }
    const pointer = resolvePointerTarget(state, input, camera);
    const human = humanAtPointer(state, pointer);
    if (human) return canTradeWithHuman(state, human) ? [['ПКМ', 'Торговать']] : [];
    const merchant=state.fireWorldMeta?.defeated&&getNearestHumanTrader(state,86);
    if(merchant?.human?.profession&&['basalt','cinder'].includes(merchant.human.profession)){
      const g=merchant.human;
      if(Math.abs(g.x-pointer.worldX)<17&&Math.abs(g.y-pointer.worldY)<25)return [['ПКМ','Торговать']];
    }
    if (id === ITEM.SNOWBALL) return [['ЛКМ', 'Бросить снежок']];
    if (Game.shows?.parse(id)) return [['ЛКМ', 'Запустить салют']];
    const { tx, ty, wx, wy } = pointer;
    const reach=Game.items.isPlaceableItem(id) && countItem(state,ITEM.CLAW)>0 && getBlock(state,tx,ty)===BLOCK.AIR ? CLAW_REACH : BUILD_REACH;
    if (Math.hypot(wx - p.x - p.w / 2, wy - p.y - p.h / 2) > reach) return [];
    const over = m => m && wx >= m.x && wx <= m.x + m.w && wy >= m.y && wy <= m.y + m.h;
    const dwarf = state.dwarves.find(over);
    if (dwarf) {
      const home = state.dwarfColony?.settlements?.find(s => s.id === dwarf.settlementId);
      if (!selectedToolId(state) && home && !home.hostileToPlayer && !home.alertLevel && Game.layers.same(p, dwarf)) return [['ЛКМ', 'Торговать']];
    }
    const animal = state.animals.find(over);
    if (animal && id === ITEM.WHEAT && Game.layers.same(p, animal)) return [['ЛКМ', 'Покормить']];
    const wild = state.wildlife?.find(over);
    if (wild?.kind === 'firefly' && id === ITEM.GLASS_JAR) return [['ЛКМ', 'Поймать']];
    if ((wild?.kind === 'wolf' && id === ITEM.TASTY_STICK) ||
        (wild?.kind === 'tiger' && id === ITEM.RAW_MUTTON)) return [['ЛКМ', 'Покормить']];
    if (wild?.tamed) return [['ПКМ', wild.sitting ? 'Позвать' : 'Оставить здесь']];
    if (wild || animal || dwarf || state.zombies.some(over) || state.spiders.some(over) ||
        state.fireGuards?.some(over) || state.horrorMobs?.some(over) || Game.layers.singles.some(key => over(state[key]))) {
      return Game.christmas?.isWorld(state) || wild?.kind === 'spirit' ? [] : [['ЛКМ', 'Атаковать']];
    }

    const block = getBlock(state, tx, ty);
    const empty = block === BLOCK.AIR || block === BLOCK.WATER || block === BLOCK.LAVA;
    const layer = Game.layers.selected(state, input);
    let left, right;
    if (Game.layers.canMountTorch(state, tx, ty, id, layer)) left = 'Поставить факел';
    else if (def?.kind === 'bucket') {
      if (def.liquidBlock == null && empty && block !== BLOCK.AIR && !state.fluidFlows?.[`${tx},${ty}`] && Game.layers.at(state, tx, ty) === layer) left = 'Набрать жидкость';
      if (def.liquidBlock != null && canPourBucket(state, tx, ty, layer, def.liquidBlock, block)) {
        left = block === BLOCK.AIR ? 'Вылить жидкость' : 'Создать источник';
      }
    } else if (isPlantingItem(id)) {
      if (Game.farming.tryPlant(state, tx, ty, true)) left = 'Посадить';
    } else if (id === ITEM.FIREFLY_JAR && block === BLOCK.AIR) left = 'Выпустить светлячка';
    else if (block === BLOCK.CARVING_BENCH && layer === 1) left = 'Открыть верстак';
    else if (block === BLOCK.BERRY_BUSH_RIPE) left = 'Собрать ягоды';
    else if (block === BLOCK.CHEST && canOpenChest(state, tx, ty)) left = 'Открыть сундук';
    else if (empty) {
      const place = selectedPlaceableId(state) || (hasCreativePlacement(state) && id);
      if (def?.kind === 'spawn_egg' && Game.spawnEggSystem.canSummon(state, id, tx, ty, layer)) left = 'Призвать';
      else if (id === ITEM.FINAL_AMULET && block === BLOCK.AIR) left = 'Активировать';
      else if (id === ITEM.GREAT_TREE_SAPLING && block === BLOCK.AIR) left = 'Посадить';
      else if (place && canPlaceBlock(state, tx, ty, place, layer)) left = 'Поставить блок';
    } else if (block !== BLOCK.BEDROCK && (isCreative(state) || Number.isFinite(getBreakTime(block, selectedToolId(state))))) {
      left = 'Ломать блок';
    }
    if (Game.winter?.giftBlocks.has(block)) right = 'Открыть подарок';
    else if (block === BLOCK.SHOW_TABLE) right = 'Настроить салют';
    else if (block === BLOCK.DOOR) right = 'Открыть / закрыть';
    else if (id === BLOCK.DOOR && empty) right = left;
    else if (id != null) right = 'Выбросить предмет';
    return [['ЛКМ', left], ['ПКМ', right]].filter(([, label]) => label);
  }

  function controlHints(state, input, camera) {
    if (state.settings?.controlHints === false || state.ui?.controlMode === 'touch' || isSpectator(state) ||
        state.pause?.open || state.crafting?.open || state.carving?.open || state.gameOver ||
        state.endingScene?.active || state.player.sleeping || Game.winterUi?.busy()) return [];
    const id = selectedItemId(state);
    const def = Game.items.getItemDefinition(id);
    const hints = mouseHints(state, input, camera, id, def);
    if (id === ITEM.NIGHT_VISION) hints.push(['E', 'Выпить зелье']);
    else if (!(state.player.portalCooldown > 0) && Game.portalSystem.findUsablePortal(state, input, camera)) hints.push(['E', 'Войти в портал']);
    else if (Game.waterDimensionSystem.getDomeActionTarget(state)) hints.push(['E', 'Снять купол']);
    else if (findUsableWaterCrystal(state, input, camera) || findUsableAirCrystal(state, input, camera)) hints.push(['E', 'Взять кристалл']);
    else if (findUsableAirEntrance(state) || findUsableAirThiefPortal(state)) hints.push(['E', 'Активировать вход']);
    else if (findUsableDungeonSeal(state, input, camera) && countItem(state, ITEM.FIRE_DUNGEON_KEY)) hints.push(['E', 'Снять печать']);
    else if (findUsablePillow(state, input, camera)) hints.push(['E', 'Спать']);
    else if (findUsableDoor(state, input, camera)) hints.push(['E', 'Открыть / закрыть дверь']);
    else if (def?.foodRestore > 0) hints.push(['E', 'Съесть']);
    if (isCreative(state)) hints.push(['F', state.player.creativeFlight ? 'Выключить полёт' : 'Включить полёт']);
    hints.push(['Y', 'Инвентарь']);
    return hints;
  }

  function handleMouse(state, input, camera, dt) {
    if(state.gameOver||state.pause?.open||state.crafting?.open||state.carving?.open||isSpectator(state))delete state.aim;
    if (isSpectator(state) || state.player.sandTime>0) {
      state.breaking = null;
      input.mouse.justPressed = false;
      return;
    }

    if (state.pause && state.pause.open) {
      state.breaking = null;
      input.mouse.justPressed = false;
      return;
    }

    if (state.carving?.open || (state.crafting && state.crafting.open)) {
      state.breaking = null;
      input.mouse.justPressed = false;
      return;
    }


    Game.christmas?.scanProgress(state);
    const placementLayer = Game.layers.selected(state, input);
    const pointer = resolvePointerTarget(state, input, camera);
    const { tx, ty } = pointer;
    const wx = pointer.worldX;
    const wy = pointer.worldY;
    const rightClick = input.mouse.button === 2;
    if (!state.gameOver && (state.relics?.aim ||
        [ITEM.EMBER_CORE, ITEM.FOUR_ELEMENTS_ARTIFACT].includes(selectedItemId(state)))) {
      if (input.mouse.button === 0 && input.mouse.justPressed) Game.relics.use(state, input.keys, pointer.worldX, pointer.worldY);
      state.breaking = null;
      input.mouse.justPressed = false;
      return;
    }
    const dist = Math.hypot(
      tx * TILE + TILE / 2 - (state.player.x + state.player.w / 2),
      ty * TILE + TILE / 2 - (state.player.y + state.player.h / 2)
    );

    if (!state.gameOver && Game.past?.input(state,input.mouse,pointer,dt)) {
      state.breaking=null;input.mouse.justPressed=false;return;
    }
    if ((!input.mouse.down && !input.mouse.justPressed) || state.gameOver) {
      state._berryHarvestLatch = false;
      state.breaking = null;
      input.mouse.justPressed = false;
      return;
    }

    if (!rightClick && dist<=110 && Game.ancient?.hit(state,pointer.worldX,pointer.worldY)) {
      state.breaking=null;
      input.mouse.justPressed=false;
      return;
    }
    if (state._berryHarvestLatch && !input.mouse.justPressed) {state.breaking=null;return;}
    state._berryHarvestLatch=false;
    if(input.mouse.justPressed&&(rightClick||state.ui.controlMode==='touch')){
      const over=n=>n&&pointer.worldX>=n.x&&pointer.worldX<=n.x+n.w&&pointer.worldY>=n.y&&pointer.worldY<=n.y+n.h;
      const guard=state.fireGuards.find(over);
      if(guard?.id&&getNearestHumanTrader(state,86,guard.id)){
        Game.crafting.openHumanTrade(state,guard.id);input.mouse.justPressed=false;state.breaking=null;return;
      }
      if(state.friendlyFireKing?.state==='returned'&&over(state.friendlyFireKing)&&dist<100){
        state.ui.noticeText='Король: Мой дом открыт для тебя, друг.';state.ui.noticeTimer=4;input.mouse.justPressed=false;return;
      }
    }
    const human = humanAtPointer(state, pointer);
    if (human) {
      if (input.mouse.justPressed && (rightClick || state.ui.controlMode === 'touch') &&
          canTradeWithHuman(state, human)) {
        Game.crafting.openHumanTrade(state, human.id);
      }
      state.breaking = null;
      input.mouse.justPressed = false;
      return;
    }
    if (Game.winter?.click(state,input,pointer,dist)) {
      state.breaking=null;
      input.mouse.justPressed=false;
      return;
    }
    if (!rightClick && Game.christmas?.isWorld(state)) {
      const target = Game.christmas.mobEntries(state).find(({mob}) => wx >= mob.x && wx <= mob.x+mob.w && wy >= mob.y && wy <= mob.y+mob.h);
      if (target) {
        // Preserve friendly feeding interactions; stop all attack paths here.
        const mob = target.mob;
        if (input.mouse.justPressed && dist <= 110 && Game.layers.same(state.player, mob)) {
          if (target.ref.listKey === 'animals' && selectedItemId(state) === ITEM.WHEAT) Game.animalsEntity.feedSheep(state, mob);
          else if (target.ref.listKey === 'wildlife') Game.wildlife.interact(state, mob);
        }
        state.breaking = null; input.mouse.justPressed = false; return;
      }
    }
    for (const mob of state.horrorMobs || []) {
      if (mob.hp <= 0) continue;
      if (wx < mob.x || wx > mob.x + mob.w || wy < mob.y || wy > mob.y + mob.h || dist > 110) continue;
      if (!rightClick && Game.layers.withLayer(state,mob.layer||1,()=>Game.horrorMobs.hit(state, mob, getAttackDamage(selectedToolId(state))))) useSelectedTool(state);
      state.breaking = null; input.mouse.justPressed = false; return;
    }
    for (const animal of state.wildlife || []) {
      if (animal.hp<=0 || (animal.kind==='spirit' && phaseInfo(state).phase!=='night')) continue;
      if(wx<animal.x || wx>animal.x+animal.w || wy<animal.y || wy>animal.y+animal.h || dist>110)continue;
      if(input.mouse.justPressed) {
        const held=selectedItemId(state);
        const feeding=animal.kind==='tiger'&&held===ITEM.RAW_MUTTON || animal.kind==='wolf'&&held===ITEM.TASTY_STICK || animal.kind==='firefly'&&held===ITEM.GLASS_JAR;
        if(rightClick || feeding) {
          if(Game.wildlife.interact(state,animal)) {
            state.ui.noticeText=animal.kind==='firefly'?'Светлячок пойман':animal.tamed?(animal.sitting?'Ждёт здесь':'Идёт за тобой'):`Угощений: ${animal.fed}`;
            state.ui.noticeTimer=3;
          }
        } else if(animal.kind!=='underground_king'&&animal.kind!=='mummy') {Game.wildlife.hit(state,animal,getAttackDamage(selectedToolId(state)));useSelectedTool(state);}
      }
      state.breaking=null;input.mouse.justPressed=false;return;
    }
    // Direct player attacks can target mobs on any foreground layer.
    if (state.fireBoss && wx >= state.fireBoss.x && wx <= state.fireBoss.x + state.fireBoss.w && wy >= state.fireBoss.y && wy <= state.fireBoss.y + state.fireBoss.h) {
      if (!rightClick && input.mouse.justPressed && Game.firePyramidSystem && Game.firePyramidSystem.hitFireBoss(state)) {
        audio.playHit();
        useSelectedTool(state);
      }
      input.mouse.justPressed = false;
      return;
    }

    if (state.fireKing && wx >= state.fireKing.x && wx <= state.fireKing.x + state.fireKing.w && wy >= state.fireKing.y && wy <= state.fireKing.y + state.fireKing.h) {
      if (!rightClick && input.mouse.justPressed && Game.fireKingEntity && Game.fireKingEntity.hitFireKing(state)) {
        audio.playHit();
        useSelectedTool(state);
      }
      input.mouse.justPressed = false;
      return;
    }

    if (state.kraken && wx >= state.kraken.x && wx <= state.kraken.x + state.kraken.w && wy >= state.kraken.y && wy <= state.kraken.y + state.kraken.h) {
      if (!rightClick && input.mouse.justPressed && Game.krakenEntity && Game.krakenEntity.hitKraken(state)) {
        audio.playHit();
        useSelectedTool(state);
      }
      input.mouse.justPressed = false;
      return;
    }

    if (state.goldenFlowerGuardian && wx >= state.goldenFlowerGuardian.x && wx <= state.goldenFlowerGuardian.x + state.goldenFlowerGuardian.w && wy >= state.goldenFlowerGuardian.y && wy <= state.goldenFlowerGuardian.y + state.goldenFlowerGuardian.h) {
      if (!rightClick && input.mouse.justPressed && Game.goldenFlowerGuardianEntity && Game.goldenFlowerGuardianEntity.hitGoldenFlowerGuardian(state)) {
        audio.playHit();
        useSelectedTool(state);
      }
      input.mouse.justPressed = false;
      return;
    }

    if (state.airGuardian && wx >= state.airGuardian.x && wx <= state.airGuardian.x + state.airGuardian.w && wy >= state.airGuardian.y && wy <= state.airGuardian.y + state.airGuardian.h) {
      if (!rightClick && input.mouse.justPressed && Game.airGuardianEntity && Game.airGuardianEntity.hitAirGuardian(state)) {
        audio.playHit();
        useSelectedTool(state);
      }
      input.mouse.justPressed = false;
      return;
    }

    if (state.airThief && wx >= state.airThief.x && wx <= state.airThief.x + state.airThief.w && wy >= state.airThief.y && wy <= state.airThief.y + state.airThief.h) {
      if (!rightClick && input.mouse.justPressed && Game.airThiefEntity && Game.airThiefEntity.hitAirThief(state)) {
        audio.playHit();
        useSelectedTool(state);
      }
      input.mouse.justPressed = false;
      return;
    }

    if (state.evilTrunk && wx >= state.evilTrunk.x && wx <= state.evilTrunk.x + state.evilTrunk.w && wy >= state.evilTrunk.y && wy <= state.evilTrunk.y + state.evilTrunk.h) {
      if (!rightClick && input.mouse.justPressed && Game.evilTrunkEntity && Game.evilTrunkEntity.hitEvilTrunk(state)) {
        audio.playHit();
        useSelectedTool(state);
      }
      input.mouse.justPressed = false;
      return;
    }

    for (let i = state.fireGuards.length - 1; i >= 0; i -= 1) {
      const guard = state.fireGuards[i];
      if (wx >= guard.x && wx <= guard.x + guard.w && wy >= guard.y && wy <= guard.y + guard.h) {
        if (rightClick) {
          input.mouse.justPressed = false;
          return;
        }
        if (!guard.chief && (!guard.clickCd || guard.clickCd <= 0)) {
          if(state.fireWorldMeta?.defeated)for(const g of state.fireGuards)
            if(Math.hypot(g.x-guard.x,g.y-guard.y)<150)g.anger=15;
          guard.hp -= getAttackDamage(selectedToolId(state));
          guard.clickCd = 0.25;
          audio.playHit();
          useSelectedTool(state);
          if (guard.hp <= 0) state.fireGuards.splice(i, 1);
        }
        input.mouse.justPressed = false;
        return;
      }
    }

    for (let i = state.zombies.length - 1; i >= 0; i -= 1) {
      const zombie = state.zombies[i];
      if (wx >= zombie.x && wx <= zombie.x + zombie.w && wy >= zombie.y && wy <= zombie.y + zombie.h) {
        if (rightClick) {
          input.mouse.justPressed = false;
          return;
        }
        if (!zombie.clickCd || zombie.clickCd <= 0) {
          zombie.hp -= getAttackDamage(selectedToolId(state));
          zombie.clickCd = 0.25;
          audio.playHit();
          useSelectedTool(state);
          if (zombie.hp <= 0) {
            if (Game.zombiesEntity && Game.zombiesEntity.defeatZombie) Game.zombiesEntity.defeatZombie(state, i);
            else state.zombies.splice(i, 1);
          }
        }
        input.mouse.justPressed = false;
        return;
      }
    }

    for (let i = state.spiders.length - 1; i >= 0; i -= 1) {
      const spider = state.spiders[i];
      if (wx >= spider.x && wx <= spider.x + spider.w && wy >= spider.y && wy <= spider.y + spider.h) {
        if (rightClick) {
          input.mouse.justPressed = false;
          return;
        }
        if (!spider.clickCd || spider.clickCd <= 0) {
          spider.hp -= getAttackDamage(selectedToolId(state));
          spider.clickCd = 0.25;
          audio.playHit();
          useSelectedTool(state);
          if (spider.hp <= 0) state.spiders.splice(i, 1);
        }
        input.mouse.justPressed = false;
        return;
      }
    }

    for (let i = state.animals.length - 1; i >= 0; i -= 1) {
      const animal = state.animals[i];
      if (wx >= animal.x && wx <= animal.x + animal.w && wy >= animal.y && wy <= animal.y + animal.h) {
        if (Game.layers.same(state.player, animal) && selectedItemId(state) === ITEM.WHEAT) {
          if (input.mouse.justPressed && dist <= 110) Game.animalsEntity.feedSheep(state, animal);
          state.breaking = null;
          input.mouse.justPressed = false;
          return;
        }
        if (rightClick) {
          input.mouse.justPressed = false;
          return;
        }
        if (!animal.clickCd || animal.clickCd <= 0) {
          animal.hp -= getAttackDamage(selectedToolId(state));
          animal.clickCd = 0.25;
          animal.state = ANIMAL_STATE.PANIC;
          animal.stateTimer = rand(2.2, 3.8);
          animal.dir = animal.x < state.player.x ? -1 : 1;
          animal.grazing = false;
          animal.edgeCooldown = 0.35;
          setWalk(animal, true);
          animal.state = ANIMAL_STATE.PANIC;
          animal.stateTimer = rand(2.2, 3.8);
          audio.playHit();
          useSelectedTool(state);
          if (animal.hp <= 0) {
            spawnFood(state, animal.x, animal.y, ITEM.RAW_MUTTON, Math.floor(rand(1, 3)));
            state.animals.splice(i, 1);
          }
        }
        input.mouse.justPressed = false;
        return;
      }
    }

    for (let i = state.dwarves.length - 1; i >= 0; i -= 1) {
      const dwarf = state.dwarves[i];
      if (wx >= dwarf.x && wx <= dwarf.x + dwarf.w && wy >= dwarf.y && wy <= dwarf.y + dwarf.h) {
        const settlement = state.dwarfColony && state.dwarfColony.settlements
          ? state.dwarfColony.settlements.find((entry) => entry.id === dwarf.settlementId)
          : null;
        if (rightClick) {
          input.mouse.justPressed = false;
          return;
        }
        if (!selectedToolId(state) && Game.layers.same(state.player, dwarf) && input.mouse.justPressed && settlement && !settlement.hostileToPlayer && (settlement.alertLevel || 0) === 0) {
          Game.crafting.openTrade(state, dwarf.settlementId, dwarf.id);
          input.mouse.justPressed = false;
          return;
        }
        if (!dwarf.clickCd || dwarf.clickCd <= 0) {
          hitDwarf(state, dwarf, getAttackDamage(selectedToolId(state)));
          dwarf.clickCd = 0.25;
          audio.playHit();
          useSelectedTool(state);
          if (dwarf.hp <= 0) removeDwarf(state, i, true);
        }
        input.mouse.justPressed = false;
        return;
      }
    }

    const extended = !rightClick && Game.items.isPlaceableItem(selectedItemId(state)) &&
      getBlock(state,tx,ty)===BLOCK.AIR && Game.inventory.countItem(state,ITEM.CLAW)>0;
    if (dist > (extended ? CLAW_REACH : BUILD_REACH)) {
      state.breaking = null;
      input.mouse.justPressed = false;
      return;
    }

    const heldId = selectedItemId(state);
    const mounting = !rightClick && Game.layers.canMountTorch(state, tx, ty, heldId, placementLayer);
    const block = mounting ? BLOCK.AIR : getBlock(state, tx, ty);
    if (Game.ancient?.locked(state,tx,ty,block)) {
      state.breaking=null;
      input.mouse.justPressed=false;
      return;
    }
    const heldDef = Game.items.getItemDefinition(heldId);
    if (!rightClick && heldDef?.kind === 'bucket') {
      if (input.mouse.justPressed) useBucket(state, tx, ty, placementLayer, heldDef);
      state.breaking = null;
      input.mouse.justPressed = false;
      return;
    }
    if (!rightClick && isPlantingItem(heldId)) {
      if (input.mouse.justPressed) Game.farming.tryPlant(state, tx, ty);
      state.breaking = null;
      input.mouse.justPressed = false;
      return;
    }

    if(!rightClick && input.mouse.justPressed && heldId===ITEM.FIREFLY_JAR && Game.wildlife.releaseFirefly(state,tx,ty)) {
      state.breaking=null;input.mouse.justPressed=false;return;
    }
    if(!rightClick && block===BLOCK.CARVING_BENCH && !input.keys.has('ShiftLeft') && !input.keys.has('ShiftRight')) {
      if(input.mouse.justPressed)Game.carving.open(state,tx,ty);
      state.breaking=null;input.mouse.justPressed=false;return;
    }
    if(!rightClick && block===BLOCK.BERRY_BUSH_RIPE) {
      if(input.mouse.justPressed)Game.farming.harvestBerries(state,tx,ty);
      state._berryHarvestLatch=true;state.breaking=null;input.mouse.justPressed=false;return;
    }
    if (block === BLOCK.DOOR && rightClick) {
      if (input.mouse.justPressed) toggleDoor(state, tx, ty);
      state.breaking = null;
      input.mouse.justPressed = false;
      return;
    }

    const placingDoor = heldId === BLOCK.DOOR
      && (block === BLOCK.AIR || block === BLOCK.WATER || block === BLOCK.LAVA);
    if (rightClick && input.mouse.justPressed && !placingDoor) {
      const slot = state.player.hotbar[state.player.selectedSlot];
      if (slot && slot.id != null && slot.count > 0) {
        const itemId = slot.id;
        const durability = slot.durability ?? null;
        removeFromSlot(slot, 1);
        state.foods.push({
          x: tx * TILE + 3,
          y: ty * TILE + 3,
          w: 10,
          h: 10,
          itemId,
          amount: 1,
          durability,
          t: 0,
        });
      }
      state.breaking = null;
      input.mouse.justPressed = false;
      return;
    }

    if (Game.layers.at(state, tx, ty) === 1 && block === BLOCK.CHEST && guardAshCache(state, tx, ty)) {
      input.mouse.justPressed = false;
      return;
    }

    if (block === BLOCK.CHEST && input.mouse.justPressed &&
        canOpenChest(state, tx, ty)) {
      Game.crafting.openChest(state, tx, ty);
      state.breaking = null;
      input.mouse.justPressed = false;
      return;
    }

    if (block === BLOCK.AIR || block === BLOCK.WATER || block === BLOCK.LAVA) {
      if (input.mouse.justPressed) {
        if (block === BLOCK.AIR && Game.undergroundQuestSystem && Game.undergroundQuestSystem.tryUseFinalAmulet(state, tx, ty)) {
          input.mouse.justPressed = false;
          return;
        }
        if (block === BLOCK.AIR && Game.undergroundQuestSystem && Game.undergroundQuestSystem.tryPlantGreatTreeSapling(state, tx, ty)) {
          input.mouse.justPressed = false;
          return;
        }
        if (Game.spawnEggSystem && Game.spawnEggSystem.tryUseSelectedSpawnEgg(state, tx, ty, placementLayer)) {
          input.mouse.justPressed = false;
          return;
        }
        const id = selectedPlaceableId(state) || (hasCreativePlacement(state) ? selectedItemId(state) : null);
        if (id && canPlaceBlock(state, tx, ty, id, placementLayer)) {
          const used = hasCreativePlacement(state) && id !== BLOCK.GIFT && id !== BLOCK.WRAPPED ? id : consumeSelectedPlaceable(state);
          if (used) {
            const placed=Game.layers.place(state, tx, ty, used, placementLayer);
            if(extended&&dist>BUILD_REACH&&placed)Game.achievementsSystem.unlockAchievement(state,'past_claw');
            if(Game.carving?.parseItemId(heldId)) (state.carvedPumpkins ||= {})[`${tx},${ty}`]=heldId;
            Game.winter?.placed(state,tx,ty,used,heldId,placementLayer);
            Game.layers.notify(state, placementLayer);
            if (used === BLOCK.FURNACE) ensureFurnaceAt(state, tx, ty);
          }
        }
      }
      state.breaking = null;
      input.mouse.justPressed = false;
      return;
    }

    if (isCreative(state)) {
      if (!input.mouse.justPressed) return;
      if (Game.winter?.giftBlocks.has(block)) {
        if (!Game.winter.collect(state,tx,ty,false)) { state.breaking=null; input.mouse.justPressed=false; return; }
      } else if (block === BLOCK.GIFT) Game.christmas.openGift(state, tx*TILE, ty*TILE);
      else collectDrops(state, block, tx, ty);
      if (block === BLOCK.GOLDEN_FLOWER && state.activeDimension === 'water' && state.waterWorldMeta && state.waterWorldMeta.goldenGarden) {
        state.waterWorldMeta.goldenGarden.flowerTaken = true;
        notifyMedicineRecipe(state);
      }
      onColonyBlockBroken(state, tx, ty);
      if (block === BLOCK.FURNACE) {
        const furnace = removeFurnaceAt(state, tx, ty);
        if (furnace) {
          for (const slot of [furnace.input, furnace.fuel, furnace.output]) {
            if (slot && slot.id != null && slot.count > 0) addToInventory(state, slot.id, slot.count, slot.durability ?? null);
          }
        }
      }
      if (block === BLOCK.CHEST) {
        const chest = removeChestAt(state, tx, ty);
        if (chest) {
          for (const slot of chest.slots) {
            if (slot && slot.id != null && slot.count > 0) addToInventory(state, slot.id, slot.count, slot.durability ?? null);
          }
        }
      }
      if (block === BLOCK.DOOR) removeDoorAt(state, tx, ty);
      setBlock(state, tx, ty, BLOCK.AIR);
      state.breaking = null;
      input.mouse.justPressed = false;
      return;
    }

    const invisibilityMining = !!(Game.invisibilitySystem && Game.invisibilitySystem.isInvisibilityAmuletSelected(state));
    const invisibleBreakNeed = Number.isFinite(Game.blocks.BREAK_TIME[block])
      ? Math.max(0.25, Game.blocks.BREAK_TIME[block] * INVISIBLE_BLOCK_BREAK_FACTOR)
      : Infinity;

    if (!state.breaking || state.breaking.tx !== tx || state.breaking.ty !== ty) {
      state.breaking = {
        tx,
        ty,
        progress: 0,
        need: invisibilityMining ? invisibleBreakNeed : getBreakTime(block, selectedToolId(state)),
        blockId: block,
        invisibilityMining,
      };
      audio.playDig();
    }

    if (!Number.isFinite(state.breaking.need)) {
      input.mouse.justPressed = false;
      return;
    }

    state.breaking.progress += dt;
    if (state.breaking.progress >= state.breaking.need) {
      audio.playDig();
      if (state.breaking.invisibilityMining && Game.invisibilitySystem) {
        Game.invisibilitySystem.hideBlockWithAmulet(state, tx, ty, block);
        state.breaking = null;
        input.mouse.justPressed = false;
        return;
      }
      if (Game.winter?.giftBlocks.has(block)) {
        if (!Game.winter.collect(state,tx,ty,false)) { state.breaking=null; input.mouse.justPressed=false; return; }
      } else if (block === BLOCK.GIFT) Game.christmas.openGift(state, tx*TILE, ty*TILE);
      else collectDrops(state, block, tx, ty);
      if (block === BLOCK.GOLDEN_FLOWER && state.activeDimension === 'water' && state.waterWorldMeta && state.waterWorldMeta.goldenGarden) {
        state.waterWorldMeta.goldenGarden.flowerTaken = true;
        notifyMedicineRecipe(state);
      }
      onColonyBlockBroken(state, tx, ty);
      if (block === BLOCK.FURNACE) {
        const furnace = removeFurnaceAt(state, tx, ty);
        if (furnace) {
          for (const slot of [furnace.input, furnace.fuel, furnace.output]) {
            if (slot && slot.id != null && slot.count > 0) addToInventory(state, slot.id, slot.count, slot.durability ?? null);
          }
        }
      }
      if (block === BLOCK.CHEST) {
        const chest = removeChestAt(state, tx, ty);
        if (chest) {
          for (const slot of chest.slots) {
            if (slot && slot.id != null && slot.count > 0) addToInventory(state, slot.id, slot.count, slot.durability ?? null);
          }
        }
      }
      if (block === BLOCK.DOOR) removeDoorAt(state, tx, ty);
      setBlock(state, tx, ty, BLOCK.AIR);
      useSelectedTool(state);
      state.breaking = null;
    }

    input.mouse.justPressed = false;
  }

  Game.interaction = {
    getBlockDrop, getBlockDrops,
    screenToTile,
    resolvePointerTarget,
    humanAtPointer,
    canTradeWithHuman,
    canPlaceBlock,
    useNearbyDoor,
    useNearbyPillow,
    findUsablePillow,
    hasAllFriendshipTools,
    useNearbyWaterCrystal,
    findUsableWaterCrystal,
    useNearbyAirCrystal,
    findUsableAirCrystal,
    useNearbyAirEntrance,
    useNearbyAirThiefPortal,
    useNearbyDungeonSeal,
    findUsableDungeonSeal,
    controlHints,
    handleMouse,
    useNearbyEchoTemple: undergroundQuestSystem.useNearbyEchoTemple,
    useNearbyEchoShard: undergroundQuestSystem.useNearbyEchoShard,
    useNearbyRootShrine: undergroundQuestSystem.useNearbyRootShrine,
  };
})();
