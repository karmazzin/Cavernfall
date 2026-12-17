(() => {
  const Game = window.MC2D;
  const { WORLD_H, TILE, UPPER_CAVE_END, DWARF_END, DEEP_START } = Game.constants;
  const { BLOCK } = Game.blocks;
  const BIOME_LABELS = {
    horror: 'Страшный',
    plains: 'Равнина',
    field: 'Поле',
    forest: 'Лес',
    swamp: 'Болото', jungle: 'Джунгли',
    mixed_forest: 'Смешанный лес',
    mixed_deciduous_forest: 'Смешанный лиственный лес',
    conifer_forest: 'Хвойный лес',
    autumn_forest: 'Осенний лес',
    cherry_forest: 'Вишнёвый лес',
    forest_clearing: 'Лесная поляна',
    sequoia_forest: 'Секвойный лес',
    mountains: 'Горы',
    snowy_peaks: 'Снежные вершины',
    lush_caves: 'Заросшие пещеры',
    wet_caves: 'Затопленные заросшие пещеры',
    karst_caves: 'Карстовые пещеры',
    ice_caves: 'Ледяные пещеры',
    desert_caves: 'Пустынные пещеры',
    snow_plains: 'Снежная равнина',
    desert: 'Пустыня',
    volcano: 'Вулкан',
    cave: 'Пещера',
    dwarf_caves: 'Пещеры гномов',
    deep: 'Глубины',
    fire_caves: 'Огненные пещеры',
    water_caves: 'Водные пещеры',
    red_land: 'Красные земли',
    lava_lake: 'Лавовое озеро',
    ash_fields: 'Пепельные поля',
    blazing_gardens: 'Пылающие сады',
    water_surface: 'Водная гладь',
    water_floor: 'Дно',
    golden_garden: 'Сад золотых цветков',
    coral_gardens: 'Коралловые сады',
    glow_kelp_fields: 'Поля светящихся водорослей',
    air_caves: 'Воздушные пещеры',
    air_plains: 'Воздушная равнина',
    air_isles: 'Облачные острова',
    air_void: 'Небесная пустота',
    underground_plains: 'Подземная равнина',
    underground_lakes: 'Подземные озёра',
    lava_fissures: 'Лавовые трещины',
    crystal_vaults: 'Кристальные своды',
    great_roots: 'Корни великих древ',
    great_tree_garden: 'Сад великих древ',
    mushroom_halls: 'Грибные залы',
    end_great_tree: 'Великое Древо',
    lake: 'Озеро',
    void: 'Пустота',
  };
  const SINGLE_BIOME_EXCLUDED = new Set(['horror', 'lake', 'void', 'end_great_tree', 'forest_clearing', 'field', 'snowy_peaks', 'lush_caves', 'wet_caves', 'karst_caves', 'ice_caves', 'desert_caves']);
  const SINGLE_BIOME_CAVE_SET = new Set(['cave', 'dwarf_caves', 'deep', 'fire_caves', 'water_caves', 'air_caves']);
  const SINGLE_BIOME_FIRE_SET = new Set(['red_land', 'lava_lake', 'ash_fields', 'blazing_gardens']);
  const SINGLE_BIOME_WATER_SET = new Set(['water_surface', 'water_floor', 'golden_garden', 'coral_gardens', 'glow_kelp_fields']);
  const SINGLE_BIOME_AIR_SET = new Set(['air_plains', 'air_isles', 'air_void']);
  const SINGLE_BIOME_UNDERGROUND_SET = new Set([
    'underground_plains',
    'underground_lakes',
    'lava_fissures',
    'crystal_vaults',
    'great_roots',
    'great_tree_garden',
    'mushroom_halls',
  ]);

  function biomeLabel(biome) {
    return BIOME_LABELS[biome] || biome;
  }

  function getVillageBiomes() {
    return ['plains', 'mountains', 'snow_plains', 'desert'];
  }

  function getSelectableSingleBiomes() {
    return Object.keys(BIOME_LABELS).filter((biome) => !SINGLE_BIOME_EXCLUDED.has(biome));
  }

  function createGrid() {
    return Array.from({ length: WORLD_H }, () => Array(Game.constants.WORLD_W).fill(BLOCK.AIR));
  }

  function blockSolid(id) {
    if (Game.blocks.SAPLINGS.has(id)) return false;
    if (Game.blocks.SEASON_LEAVES.has(id) || Game.blocks.GROUND_COVER.has(id)) return false;
    if (id === BLOCK.DOOR) return true;
    return (
      id !== BLOCK.AIR &&
      id !== BLOCK.WATER &&
      id !== BLOCK.LAVA &&
      id !== BLOCK.COBWEB &&
      id !== BLOCK.LEAF &&
      id !== BLOCK.SPRUCE_LEAF &&
      id !== BLOCK.SEQUOIA_LEAF &&
      id !== BLOCK.TORCH &&
      id !== BLOCK.PILLAR &&
      id !== BLOCK.LADDER &&
      id !== BLOCK.CHEST &&
      id !== BLOCK.DRY_BUSH &&
      id !== BLOCK.FIRE_PORTAL &&
      id !== BLOCK.WATER_DIMENSION_PORTAL &&
      id !== BLOCK.AIR_CRYSTAL &&
      id !== BLOCK.AIR_DIMENSION_PORTAL &&
      id !== BLOCK.AIR_HOME_PORTAL &&
      id !== BLOCK.END_GATE &&
      id !== BLOCK.ELEMENTAL_RETURN_PORTAL &&
      id !== BLOCK.FRIENDSHIP_AMULET &&
      id !== BLOCK.WATER_CRYSTAL &&
      id !== BLOCK.GOLDEN_GARDEN_SHELL &&
      id !== BLOCK.STEAM_WATER &&
      id !== BLOCK.WHITE_MUSHROOM_STEM &&
      id !== BLOCK.FLY_AGARIC_STEM &&
      id !== BLOCK.GLOW_MUSHROOM_STEM &&
      id !== BLOCK.SMALL_WHITE_MUSHROOM &&
      id !== BLOCK.SMALL_FLY_AGARIC &&
      id !== BLOCK.SMALL_GLOW_MUSHROOM &&
      id !== BLOCK.PINK_CORAL &&
      id !== BLOCK.BLUE_CORAL &&
      id !== BLOCK.GOLD_CORAL &&
      id !== BLOCK.GLOW_ALGAE &&
      id !== BLOCK.TALL_GLOW_ALGAE &&
      id !== BLOCK.EMBER_FLOWER &&
      id !== BLOCK.EMBER_SHRUB
    );
  }

  function isOpenDoorAt(state, tx, ty) {
    const block = getBlock(state, tx, ty);
    if (block !== BLOCK.DOOR) return false;
    const door = state.doors && state.doors[`${tx},${ty}`];
    return !!(door && door.open);
  }

  function liquid(id) {
    return id === BLOCK.WATER || id === BLOCK.LAVA;
  }

  function getBlock(state, tx, ty, layer = state._interactionLayer) {
    if (tx < 0 || tx >= Game.constants.WORLD_W || ty < 0 || ty >= WORLD_H) return BLOCK.BEDROCK;
    // The grid keeps the rear block and its metadata. Mining targets the torch first.
    if (state.world[ty][tx] !== BLOCK.AIR && (layer == null || layer === 1) && state.wallTorches?.[`${tx},${ty}`]) return BLOCK.TORCH;
    if (layer != null && Game.layers && Game.layers.at(state, tx, ty) !== layer) return BLOCK.AIR;
    return state.world[ty][tx];
  }

  function setBlock(state, tx, ty, id, layer = state._interactionLayer) {
    if (tx < 0 || tx >= Game.constants.WORLD_W || ty < 0 || ty >= WORLD_H) return;
    const previousLayer = layer ?? (Game.layers?.at(state, tx, ty) || 1);
    const key = `${tx},${ty}`;
    if (state.world[ty][tx] !== BLOCK.AIR && state.wallTorches?.[key]) {
      if (layer === 3) return false;
      if (layer !== 2 && id === BLOCK.AIR) {
        delete state.wallTorches[key];
        return true;
      }
      if (layer === 1 || id === BLOCK.TORCH) return false;
      if (id === BLOCK.AIR) {
        // Removing the backing directly leaves a normal freestanding torch.
        delete state.wallTorches[key];
        id = BLOCK.TORCH;
        delete state.blockLayers[key];
        layer = 1;
      }
    }
    if (id === BLOCK.TORCH && layer === 1 && Game.layers.canMountTorch(state, tx, ty, id, layer)) {
      (state.wallTorches ||= {})[key] = true;
      return true;
    }
    if (layer != null && state.world[ty][tx] !== BLOCK.AIR && Game.layers.at(state, tx, ty) !== layer) return false;
    if (state.world[ty][tx] !== id && state.parcels) delete state.parcels[key];
    if(state.world[ty][tx] !== id && state.carvedPumpkins) delete state.carvedPumpkins[`${tx},${ty}`];
    state.blockLayers ||= {};
    if (id === BLOCK.AIR) delete state.blockLayers[key];
    else if (layer != null) {
      if (layer === 1) delete state.blockLayers[key];
      else state.blockLayers[key] = layer;
    } else if (state.world[ty][tx] === BLOCK.AIR) delete state.blockLayers[key];
    if (Game.seasons) Game.seasons.markChanged(state, tx, ty, id);
    const previous = state.world[ty][tx];
    if (state.fluidFlows?.[key]) delete state.fluidFlows[key];
    state.world[ty][tx] = id;
    Game.doorSystem?.onBlockChanged(state, tx, ty, previous, id, previousLayer);
    Game.caveFeatures?.changed(state, tx, ty, previous, id, previousLayer);
    if (Game.farming) Game.farming.onBlockChanged(state, tx, ty, previous, id);
    if (Game.seasons) Game.seasons.trackGround(state, tx, ty);
    return true;
  }

  function isSolidAtPixel(state, px, py, ent = null) {
    const tx = Math.floor(px / TILE);
    const ty = Math.floor(py / TILE);
    const block = getBlock(state, tx, ty, ent ? (ent.layer || 1) : (state._interactionLayer || 1));
    if(ent && ent===state.player && ent.sandTime>0 && (block===BLOCK.SAND||block===BLOCK.SANDSTONE)) return false;
    // A village shaft has a walkable path across its mouth. Only the player
    // climbing through the paired ladder segments can cross this tile.
    if (block === BLOCK.PATH && ent && ent === state.player &&
        ent.crossingLadder &&
        getBlock(state,tx,ty-1,1) === BLOCK.LADDER && getBlock(state,tx,ty+1,1) === BLOCK.LADDER) return false;
    if (block === BLOCK.DOOR) return !isOpenDoorAt(state, tx, ty);
    if (block === BLOCK.INVISIBLE_BLOCK && ent === state.player && Game.invisibilitySystem && Game.invisibilitySystem.canPhaseInvisibleBlocks(state)) return false;
    return blockSolid(block);
  }

  function layerOffset(tx) {
    return Math.round(Math.sin(tx / 37) * 2 + Math.sin(tx / 13) * 1.2);
  }

  function columnHasForestTree(state, tx) {
    if (tx < 0 || tx >= Game.constants.WORLD_W) return false;
    const surfaceY = state.surfaceAt[tx];
    if (!Number.isFinite(surfaceY)) return false;
    for (let ty = Math.max(0, surfaceY - 8); ty < surfaceY; ty += 1) {
      const block = getBlock(state, tx, ty);
      if (block === BLOCK.WOOD || block === BLOCK.LEAF) return true;
    }
    return false;
  }

  function isForestClearingAt(state, tx) {
    const safeTx = Math.max(0, Math.min(Game.constants.WORLD_W - 1, tx));
    if ((state.biomeAt[safeTx] || '') !== 'forest') return false;
    if (columnHasForestTree(state, safeTx)) return false;
    let x0 = safeTx;
    while (x0 > 0 && state.biomeAt[x0 - 1] === 'forest' && !columnHasForestTree(state, x0 - 1)) x0 -= 1;
    let x1 = safeTx;
    while (x1 < Game.constants.WORLD_W - 1 && state.biomeAt[x1 + 1] === 'forest' && !columnHasForestTree(state, x1 + 1)) x1 += 1;
    return x1 - x0 + 1 > 3;
  }

  function caveStartY(state, tx) {
    return state.surfaceAt[tx] + 8;
  }

  function getLocationInfo(state, tx, ty) {
    const safeTx = Math.max(0, Math.min(Game.constants.WORLD_W - 1, tx));
    const singleBiome = state.worldMeta && state.worldMeta.worldType === 'single_biome' ? state.worldMeta.singleBiome : null;
    if (singleBiome === 'sequoia_forest') {
      return {
        biome: state.biomeAt[safeTx] || singleBiome,
        climate: 'temperate',
        inCave: false,
        surfaceY: state.surfaceAt[safeTx] || 0,
      };
    }
    if (singleBiome && SINGLE_BIOME_CAVE_SET.has(singleBiome)) {
      const biome = state.biomeAt[safeTx] || singleBiome;
      return {
        biome,
        climate: biome === 'fire_caves' ? 'warm' : 'any',
        inCave: true,
        surfaceY: state.surfaceAt[safeTx] || 0,
      };
    }
    if (singleBiome && SINGLE_BIOME_FIRE_SET.has(singleBiome)) {
      return {
        biome: state.biomeAt[safeTx] || singleBiome,
        climate: 'warm',
        inCave: true,
        surfaceY: state.surfaceAt[safeTx] || 0,
      };
    }
    if (singleBiome && SINGLE_BIOME_WATER_SET.has(singleBiome)) {
      return {
        biome: state.biomeAt[safeTx] || singleBiome,
        climate: 'any',
        inCave: false,
        surfaceY: state.surfaceAt[safeTx] || 0,
      };
    }
    if (singleBiome && SINGLE_BIOME_AIR_SET.has(singleBiome)) {
      return {
        biome: state.biomeAt[safeTx] || singleBiome,
        climate: 'any',
        inCave: false,
        surfaceY: state.surfaceAt[safeTx] || 0,
      };
    }
    if (singleBiome && SINGLE_BIOME_UNDERGROUND_SET.has(singleBiome)) {
      const biome = state.biomeAt[safeTx] || singleBiome;
      return {
        biome,
        climate: 'any',
        inCave: biome !== 'great_tree_garden',
        surfaceY: state.surfaceAt[safeTx] || 0,
      };
    }
    if (state.worldMeta && state.worldMeta.worldType === 'cavern') {
      const biome = state.worldMeta.cavernBiome && state.worldMeta.cavernBiome !== 'mix'
        ? state.worldMeta.cavernBiome
        : (state.biomeAt[safeTx] || 'cave');
      return {
        biome,
        climate: biome === 'fire_caves' ? 'warm' : 'any',
        inCave: true,
        surfaceY: state.surfaceAt[safeTx] || 0,
      };
    }
    if (state.worldMeta && state.worldMeta.worldType === 'floating_islands') {
      const surfaceBiome = state.biomeAt[safeTx] || 'void';
      return {
        biome: surfaceBiome,
        climate: surfaceBiome === 'void' ? 'any' : (state.climateAt && state.climateAt[safeTx] ? state.climateAt[safeTx] : 'temperate'),
        inCave: false,
        surfaceY: state.surfaceAt[safeTx] || 0,
      };
    }
    if (state.activeDimension === 'fire') {
      const fireMeta = state.fireWorldMeta || {};
      const lavaLakeStart = Number.isFinite(fireMeta.lavaLakeStart) ? fireMeta.lavaLakeStart : WORLD_H - 18;
      return {
        biome: ty >= lavaLakeStart ? 'lava_lake' : (state.biomeAt[safeTx] || 'red_land'),
        climate: 'warm',
        inCave: true,
        surfaceY: state.surfaceAt[safeTx] || 0,
      };
    }
    if (state.activeDimension === 'water') {
      const waterMeta = state.waterWorldMeta || {};
      const floorStart = Number.isFinite(waterMeta.floorStart) ? waterMeta.floorStart : WORLD_H - 18;
      const garden = waterMeta.goldenGarden || null;
      const inGarden = !!(garden && tx >= garden.x0 && tx <= garden.x1 && ty >= garden.y0 && ty <= garden.y1);
      const columnBiome = state.biomeAt[safeTx] || 'water_surface';
      return {
        biome: inGarden ? 'golden_garden' : (columnBiome === 'coral_gardens' || columnBiome === 'glow_kelp_fields' ? columnBiome : (ty >= floorStart ? 'water_floor' : columnBiome)),
        climate: 'any',
        inCave: false,
        surfaceY: state.surfaceAt[safeTx] || 0,
      };
    }
    if (state.activeDimension === 'air') {
      return {
        biome: state.biomeAt[safeTx] || 'air_plains',
        climate: 'any',
        inCave: false,
        surfaceY: state.surfaceAt[safeTx] || 0,
      };
    }
    if (state.activeDimension === 'underground') {
      const biome = state.biomeAt[safeTx] || 'underground_plains';
      return {
        biome,
        climate: 'any',
        inCave: biome !== 'great_tree_garden',
        surfaceY: state.surfaceAt[safeTx] || 0,
      };
    }
    if (state.activeDimension === 'end') {
      return {
        biome: state.biomeAt[safeTx] || 'end_great_tree',
        climate: 'any',
        inCave: false,
        surfaceY: state.surfaceAt[safeTx] || 0,
      };
    }
    const surfaceY = state.surfaceAt[safeTx];
    const block = getBlock(state, tx, ty);
    const airLike = Game.blocks.GROUND_COVER.has(block) || block === BLOCK.AIR || block === BLOCK.COBWEB || block === BLOCK.TORCH || block === BLOCK.PILLAR || block === BLOCK.LADDER || liquid(block);
    const inCave = ty >= caveStartY(state, safeTx) && airLike;
    const offset = layerOffset(safeTx);
    const deepStart = DEEP_START + offset;
    const dwarfEnd = DWARF_END + offset;
    const upperEnd = UPPER_CAVE_END + offset;
    const caveBiome = ty >= deepStart ? 'deep' : ty > upperEnd && ty <= dwarfEnd ? 'dwarf_caves' : 'cave';
    const fireRegion = state.fireCaves && state.fireCaves.region;
    const inFireCaves = !!(fireRegion && tx >= fireRegion.x0 && tx <= fireRegion.x1 && ty >= fireRegion.y0 && ty <= fireRegion.y1);
    const waterRegion = state.waterCaves && state.waterCaves.region;
    const inWaterCaves = !!(waterRegion && tx >= waterRegion.x0 && tx <= waterRegion.x1 && ty >= waterRegion.y0 && ty <= waterRegion.y1);
    const airRegion = state.airCaves && state.airCaves.region;
    const inAirCaves = !!(airRegion && tx >= airRegion.x0 && tx <= airRegion.x1 && ty >= airRegion.y0 && ty <= airRegion.y1);
    const surfaceBiome = state.biomeAt[safeTx];
    const surfaceClimate = state.climateAt && state.climateAt[safeTx] ? state.climateAt[safeTx] : 'temperate';
    const biome = inAirCaves
      ? 'air_caves'
      : inWaterCaves
        ? 'water_caves'
        : inFireCaves
          ? 'fire_caves'
          : inCave
            ? (caveBiome === 'cave' && Game.biomeCaves ? Game.biomeCaves.at(state, safeTx, ty) : caveBiome)
            : (surfaceBiome === 'forest' && isForestClearingAt(state, safeTx) ? 'forest_clearing' : surfaceBiome);
    const climate = inFireCaves ? 'warm' : inAirCaves || inWaterCaves || inCave || surfaceBiome === 'lake' ? 'any' : surfaceClimate;
    return {
      biome,
      climate,
      inCave: inCave || inWaterCaves || inAirCaves,
      surfaceY,
    };
  }

  function getStaticLightRadius(state, tx, ty) {
    const block = getBlock(state, tx, ty);
    if (block === BLOCK.TORCH) return 6;
    if (block === BLOCK.LAVA) return 7;
    if (block === BLOCK.FURNACE) {
      const furnace = state.furnaces && state.furnaces[`${tx},${ty}`];
      return furnace && furnace.burnTime > 0 ? 4 : 0;
    }
    return 0;
  }

  function isLitAt(state, tx, ty) {
    for (let yy = ty - 7; yy <= ty + 7; yy += 1) {
      for (let xx = tx - 7; xx <= tx + 7; xx += 1) {
        const radius = getStaticLightRadius(state, xx, yy);
        if (radius <= 0) continue;
        if (Math.hypot(xx - tx, yy - ty) <= radius) return true;
      }
    }
    return false;
  }

  Game.world = {
    BIOME_LABELS,
    biomeLabel,
    getSelectableSingleBiomes,
    getVillageBiomes,
    createGrid,
    blockSolid,
    liquid,
    getBlock,
    setBlock,
    isSolidAtPixel,
    getLocationInfo,
    caveStartY,
    isLitAt,
    getStaticLightRadius,
    isOpenDoorAt,
  };
})();
