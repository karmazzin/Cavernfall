(() => {
  const Game = window.MC2D;
  const {
    TILE,
    WORLD_H,
    SURFACE_BASE,
    UPPER_CAVE_START,
    UPPER_CAVE_END,
    DWARF_START,
    DWARF_END,
    DEEP_START,
  } = Game.constants;
  const { BLOCK } = Game.blocks;
  const { ITEM } = Game.items;
  const { rand, clamp } = Game.math;
  const { createGrid, getBlock, setBlock } = Game.world;
  const { chestKey, createChestState, fillChestLoot, ensureChestAt } = Game.chestSystem;
  const { createItemStack } = Game.inventory;
  const { placeDoor } = Game.doorSystem;
  const { createGameState, captureDimensionState } = Game.state;
  const { withSeed } = Game.random;
  const DWARF_COLORS = [
    { tunic: '#8a5c34', hood: '#6c727f' },
    { tunic: '#5a6f8f', hood: '#7e868f' },
    { tunic: '#6f5d8d', hood: '#88808f' },
    { tunic: '#4f7a64', hood: '#758174' },
    { tunic: '#8a4f4f', hood: '#7f6c6c' },
    { tunic: '#8b7442', hood: '#867b67' },
  ];
  const VILLAGER_PALETTES = [
    { body: '#5477a7', accent: '#d6c28a', hat: '#8f6a3f' },
    { body: '#7b8d4f', accent: '#d8b57f', hat: '#75522d' },
    { body: '#8a5c5c', accent: '#d7cab4', hat: '#6f4b2d' },
    { body: '#6f6294', accent: '#d5c69e', hat: '#725537' },
  ];
  const PLAINS_PROFESSIONS = ['farmer', 'farmer', 'shepherd', 'shepherd', 'lumber', 'lumber', 'merchant', 'mason'];
  const MOUNTAIN_PROFESSIONS = ['miner', 'miner', 'miner', 'mason', 'mason', 'merchant', 'lumber', 'farmer'];
  const DESERT_PROFESSIONS = ['merchant', 'merchant', 'mason', 'mason', 'miner', 'miner', 'farmer', 'shepherd'];
  const WINTER_PROFESSIONS = ['lumber', 'lumber', 'shepherd', 'shepherd', 'merchant', 'mason', 'miner', 'farmer'];

  const CLIMATE = {
    ANY: 'any',
    COLD: 'cold',
    TEMPERATE: 'temperate',
    WARM: 'warm',
  };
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

  function clearChestSlots(chest) {
    for (let i = 0; i < chest.slots.length; i += 1) chest.slots[i] = { id: null, count: 0, durability: null };
  }

  function chestHasItem(chest, itemId, count = 1) {
    let total = 0;
    for (const slot of chest.slots) {
      if (slot && slot.id === itemId) total += slot.count || 0;
      if (total >= count) return true;
    }
    return false;
  }

  function removeItemFromChest(chest, itemId, count = 1) {
    let left = count;
    for (const slot of chest.slots) {
      if (!slot || slot.id !== itemId || !slot.count) continue;
      const take = Math.min(left, slot.count);
      slot.count -= take;
      left -= take;
      if (slot.count <= 0) {
        slot.id = null;
        slot.count = 0;
        slot.durability = null;
      }
      if (left <= 0) return true;
    }
    return false;
  }

  function isUpperBand(y) {
    return y >= UPPER_CAVE_START && y <= UPPER_CAVE_END;
  }

  function isDwarfBand(y) {
    return y >= DWARF_START && y <= DWARF_END;
  }

  function isDeepBand(y) {
    return y >= DEEP_START;
  }

  function layerOffset(tx) {
    return Math.round(Math.sin(tx / 37) * 2 + Math.sin(tx / 13) * 1.2);
  }

  function upperStartAt(tx) {
    return UPPER_CAVE_START + layerOffset(tx);
  }

  function upperEndAt(tx) {
    return UPPER_CAVE_END + layerOffset(tx);
  }

  function dwarfStartAt(tx) {
    return DWARF_START + layerOffset(tx);
  }

  function dwarfEndAt(tx) {
    return DWARF_END + layerOffset(tx);
  }

  function deepStartAt(tx) {
    return DEEP_START + layerOffset(tx);
  }

  function isRockLike(blockId) {
    return blockId === BLOCK.STONE || blockId === BLOCK.BLACKSTONE || blockId === BLOCK.DEEPSTONE || blockId === BLOCK.SANDSTONE || blockId === BLOCK.DIRT || blockId === BLOCK.GRASS || blockId === BLOCK.SAND || blockId === BLOCK.COAL_ORE || blockId === BLOCK.GOLD_ORE;
  }

  function isDesertBiome(biome) {
    return biome === 'desert';
  }

  function climateForBiome(biome) {
    if (biome === 'conifer_forest') return CLIMATE.COLD;
    if (biome === 'jungle') return CLIMATE.WARM;
    if (biome === 'swamp' || biome === 'mixed_forest' || biome === 'mixed_deciduous_forest') return CLIMATE.TEMPERATE;
    if (biome === 'snowy_peaks' || biome === 'snow_plains') return CLIMATE.COLD;
    if (biome === 'mountains') return CLIMATE.TEMPERATE;
    if (biome === 'desert' || biome === 'volcano') return CLIMATE.WARM;
    if (biome === 'autumn_forest' || biome === 'cherry_forest' || biome === 'field' || biome === 'plains' || biome === 'forest' || biome === 'sequoia_forest') return CLIMATE.TEMPERATE;
    return CLIMATE.ANY;
  }

  function chooseBiomeForClimate(climate, lastBiome) {
    if (climate === CLIMATE.COLD) return 'snow_plains';
    if (climate === CLIMATE.TEMPERATE && Math.random() < 0.22) return 'mountains';
    if (climate === CLIMATE.WARM) return 'desert';
    const woodlandRoll = Math.random();
    if (woodlandRoll < 0.2) return 'autumn_forest';
    if (woodlandRoll < 0.34) return 'cherry_forest';
    if (lastBiome === 'sequoia_forest') return Math.random() < 0.68 ? 'forest' : 'plains';
    if (lastBiome === 'forest') return Math.random() < 0.62 ? 'plains' : 'forest';
    if (lastBiome === 'plains') return Math.random() < 0.38 ? 'forest' : 'plains';
    const roll = Math.random();
    if (roll < 0.12) return 'sequoia_forest';
    return roll < 0.42 ? 'forest' : 'plains';
  }

  function chooseClimate(lastClimate) {
    const roll = Math.random();
    if (lastClimate === CLIMATE.COLD) {
      if (roll < 0.58) return CLIMATE.COLD;
      if (roll < 0.88) return CLIMATE.TEMPERATE;
      return CLIMATE.WARM;
    }
    if (lastClimate === CLIMATE.WARM) {
      if (roll < 0.54) return CLIMATE.WARM;
      if (roll < 0.86) return CLIMATE.TEMPERATE;
      return CLIMATE.COLD;
    }
    if (roll < 0.62) return CLIMATE.TEMPERATE;
    if (roll < 0.81) return CLIMATE.WARM;
    return CLIMATE.COLD;
  }

  function getVillageStyle(type) {
    if (type === 'mountain_village') {
      return { surface: BLOCK.STONE, subsoil: BLOCK.STONE, deepSubsoil: BLOCK.STONE, wall: BLOCK.STONE, support: BLOCK.STONE, roof: BLOCK.DEEPSTONE, tower: BLOCK.STONE };
    }
    if (type === 'desert_village') {
      return { surface: BLOCK.SAND, subsoil: BLOCK.SANDSTONE, deepSubsoil: BLOCK.SANDSTONE, wall: BLOCK.SANDSTONE, support: BLOCK.SANDSTONE, roof: BLOCK.SANDSTONE, tower: BLOCK.SANDSTONE };
    }
    if (type === 'winter_village') {
      return { surface: BLOCK.SNOW, subsoil: BLOCK.DIRT, deepSubsoil: BLOCK.STONE, wall: BLOCK.PLANK, support: BLOCK.SPRUCE_WOOD, roof: BLOCK.STONE, tower: BLOCK.STONE };
    }
    return { surface: BLOCK.GRASS, subsoil: BLOCK.DIRT, deepSubsoil: BLOCK.STONE, wall: BLOCK.PLANK, support: BLOCK.WOOD, roof: BLOCK.STONE, tower: BLOCK.STONE };
  }

  function carveCircle(state, cx, cy, radius, blockId = BLOCK.AIR) {
    const { WORLD_W } = Game.constants;
    for (let yy = -radius; yy <= radius; yy += 1) {
      for (let xx = -radius; xx <= radius; xx += 1) {
        if (xx * xx + yy * yy > radius * radius + 1) continue;
        const tx = Math.round(cx + xx);
        const ty = Math.round(cy + yy);
        if (tx < 1 || tx >= WORLD_W - 1 || ty < 1 || ty >= WORLD_H - 1) continue;
        if (getBlock(state, tx, ty) !== BLOCK.BEDROCK) setBlock(state, tx, ty, blockId);
      }
    }
  }

  function carveRect(state, x0, y0, x1, y1, blockId = BLOCK.AIR) {
    const { WORLD_W } = Game.constants;
    for (let ty = y0; ty <= y1; ty += 1) {
      for (let tx = x0; tx <= x1; tx += 1) {
        if (tx < 1 || tx >= WORLD_W - 1 || ty < 1 || ty >= WORLD_H - 1) continue;
        if (getBlock(state, tx, ty) !== BLOCK.BEDROCK) setBlock(state, tx, ty, blockId);
      }
    }
  }

  function carveTunnel(state, startX, startY, length, radius, minY, maxY, depth = 0) {
    const { WORLD_W } = Game.constants;
    let x = startX;
    let y = startY;
    let angle = rand(-0.38, 0.38);
    let verticalDrift = rand(-0.06, 0.06);

    for (let step = 0; step < length; step += 1) {
      carveCircle(state, x, y, Math.max(2, Math.round(radius + rand(-0.4, 0.6))));
      if (Math.random() < 0.08) carveCircle(state, x + rand(-1, 1), y + rand(-1, 1), radius + 1);

      x += Math.cos(angle) * rand(1.4, 2.2);
      y += Math.sin(angle) * 1 + verticalDrift;
      angle += rand(-0.2, 0.2);
      verticalDrift = clamp(verticalDrift + rand(-0.03, 0.03), -0.12, 0.12);
      x = clamp(x, 4, WORLD_W - 5);
      y = clamp(y, minY, maxY);

      if (depth < 1 && step > 10 && Math.random() < 0.04) {
        carveTunnel(state, x, y + rand(-2, 2), Math.floor(length * rand(0.35, 0.55)), Math.max(2, radius - 1), minY, maxY, depth + 1);
      }
    }
  }

  function smoothSurface(state, passes = 1) {
    const { WORLD_W } = Game.constants;
    for (let pass = 0; pass < passes; pass += 1) {
      const next = state.surfaceAt.slice();
      for (let tx = 2; tx < WORLD_W - 2; tx += 1) {
        const biome = state.biomeAt[tx];
        if (biome === 'volcano') continue;
        const left = state.surfaceAt[tx - 1];
        const mid = state.surfaceAt[tx];
        const right = state.surfaceAt[tx + 1];
        const avg = Math.round((left + mid * 2 + right) / 4);
        const blend = biome === 'mountains' ? 3 : biome === 'forest' || biome === 'sequoia_forest' ? 4 : biome === 'desert' ? 5 : 5;
        next[tx] = clamp(Math.round((mid * blend + avg) / (blend + 1)), 8, 38);
      }
      state.surfaceAt = next;
    }
  }

  function flattenPlains(state) {
    const { WORLD_W } = Game.constants;
    let tx = 0;
    while (tx < WORLD_W) {
      if (state.biomeAt[tx] !== 'plains' && state.biomeAt[tx] !== 'desert' && state.biomeAt[tx] !== 'snow_plains') {
        tx += 1;
        continue;
      }

      const start = tx;
      while (tx < WORLD_W && (state.biomeAt[tx] === 'plains' || state.biomeAt[tx] === 'desert' || state.biomeAt[tx] === 'snow_plains')) tx += 1;
      const end = tx - 1;
      if (end - start + 1 < 18) continue;

      let cursor = start;
      while (cursor <= end) {
        const plateauLen = Math.min(end - cursor + 1, Math.floor(rand(9, 18)));
        const base = state.surfaceAt[Math.min(end, cursor + Math.floor(plateauLen / 2))];
        for (let px = cursor; px < cursor + plateauLen; px += 1) {
          const edge = px === cursor || px === cursor + plateauLen - 1 ? Math.round(rand(0, 1)) : 0;
          const micro = px > cursor && px < cursor + plateauLen - 1 && Math.random() < 0.12 ? (Math.random() < 0.5 ? -1 : 1) : 0;
          state.surfaceAt[px] = clamp(base + edge + micro, 20, 36);
        }
        cursor += plateauLen;
      }
    }
  }

  function addPlainMicroRelief(state) {
    const { WORLD_W } = Game.constants;
    for (let tx = 3; tx < WORLD_W - 3; tx += 1) {
      if (state.biomeAt[tx] !== 'plains' && state.biomeAt[tx] !== 'desert' && state.biomeAt[tx] !== 'snow_plains') continue;
      if (Math.random() < 0.7) continue;
      const prev = state.surfaceAt[tx - 1];
      const next = state.surfaceAt[tx + 1];
      state.surfaceAt[tx] = clamp(state.surfaceAt[tx] + (Math.random() < 0.5 ? -1 : 1), Math.min(prev, next) - 1, Math.max(prev, next) + 1);
    }
  }

  function applyVolcanoSegment(state, start, end) {
    const center = (start + end) / 2;
    const half = Math.max(1, (end - start) / 2);
    const lift = rand(14, 20);
    for (let x = start; x <= end; x += 1) {
      const t = Math.abs((x - center) / half);
      const ridge = Math.pow(Math.max(0, 1 - t), 0.42);
      const target = SURFACE_BASE - lift * ridge + rand(-0.5, 0.5);
      const prev = x > 0 ? state.surfaceAt[x - 1] : SURFACE_BASE;
      state.surfaceAt[x] = Math.round(clamp(prev + clamp(target - prev, -2, 2), 6, 22));
      state.biomeAt[x] = 'volcano';
      state.climateAt[x] = CLIMATE.WARM;
    }
  }

  function applyDesertSegment(state, start, end) {
    const center = (start + end) / 2;
    const half = Math.max(1, (end - start) / 2);
    for (let x = start; x <= end; x += 1) {
      const t = Math.abs((x - center) / half);
      const dune = Math.sin((1 - t) * Math.PI) * 1.2;
      const prev = x > 0 ? state.surfaceAt[x - 1] : SURFACE_BASE;
      const target = SURFACE_BASE + dune + rand(-0.3, 0.3);
      state.surfaceAt[x] = Math.round(clamp(prev + clamp(target - prev, -0.7, 0.7), 20, 36));
      state.biomeAt[x] = 'desert';
      state.climateAt[x] = CLIMATE.WARM;
    }
  }

  function phase(n) {
    Game.generation.onPhase?.(n);
  }

  // The legacy iterator draws the next region only after the previous terrain is complete.
  function* biomeRegions(state, start) {
    const { WORLD_W } = Game.constants;
    let x = start;
    let lastBiome = state.biomeAt[start - 1] || 'plains';
    let lastClimate = state.climateAt[start - 1] || CLIMATE.TEMPERATE;
    while (x < WORLD_W) {
      let climate = chooseClimate(lastClimate);
      // Warm regions have only one base biome. A repeated warm roll would
      // concatenate entire deserts before the normal band merge.
      if (state.worldMeta?.newGeneration && climate === CLIMATE.WARM && lastClimate === CLIMATE.WARM)
        climate = CLIMATE.TEMPERATE;
      let biome = chooseBiomeForClimate(climate, lastBiome);
      if (start > 0 && biome === lastBiome) {
        biome = climate === CLIMATE.COLD ? 'conifer_forest' : lastBiome === 'forest' ? 'plains' : 'forest';
        climate = climateForBiome(biome);
      }

      let segLen = Math.floor(rand(90, 170));
      if (biome === 'mountains') segLen = Math.floor(rand(104, 164));
      if (biome === 'snow_plains') segLen = Math.floor(rand(96, 156));
      if (biome === 'forest') segLen = Math.floor(rand(72, 136));
      if (biome === 'sequoia_forest') segLen = Math.floor(rand(70, 118));
      if (biome === 'desert' && !state.worldMeta?.newGeneration) segLen = Math.floor(rand(112, 176));

      const segmentStart = x;
      const segmentEnd = Math.min(WORLD_W - 1, x + segLen - 1);
      yield {start:segmentStart, end:segmentEnd, biome, climate, segLen};
      x = segmentEnd + 1;
      lastBiome = biome;
      lastClimate = climate;
    }
  }

  function mergeMarkers(markers) {
    const bands = [];
    for (let i=0; i<markers.length; i++) {
      const mark = markers[i], prev = bands.at(-1);
      const bridge = prev && markers[i+1]?.biome === prev.biome && mark.end-mark.start < 32;
      if (prev && (prev.biome === mark.biome || bridge)) prev.end = mark.end;
      else bands.push({...mark});
    }
    return bands;
  }

  // Combine whole runs, not individual 26-column markers. Preserve the width
  // of intervening biomes by moving fragments instead of painting over them.
  function consolidateBands(markers) {
    const bands = [];
    for (const mark of markers) {
      const last = bands.at(-1);
      const width = mark.end - mark.start + 1;
      if (last?.biome === mark.biome) last.width += width;
      else bands.push({biome:mark.biome, climate:mark.climate, width});
    }
    const largest = new Map();
    for (const band of bands) {
      if (band.width > (largest.get(band.biome)?.width || 0)) largest.set(band.biome, band);
    }
    for (const band of bands) {
      const target = largest.get(band.biome);
      if (band.width < 50 && target !== band) {
        target.width += band.width;
        band.width = 0;
      }
    }
    // Keep rare biomes even if all their fragments together were too short.
    for (const band of largest.values()) {
      if (band.width >= 50) continue;
      const donor = bands.reduce((a,b)=>a.width>b.width?a:b);
      const extra = Math.min(50-band.width, Math.max(0,donor.width-50));
      donor.width -= extra;
      band.width += extra;
    }
    let start = 0;
    const result = [];
    for (const {biome,climate,width} of bands) {
      if (!width) continue;
      if (result.at(-1)?.biome === biome) result.at(-1).end += width;
      else result.push({start,end:start+width-1,biome,climate});
      start += width;
    }
    return result;
  }

  function balanceSurfaceBands(state) {
    // Reservations for valleys and forests can split an already merged band.
    const markers = state.biomeAt.map((biome,x)=>({start:x,end:x,biome,climate:climateForBiome(biome)}));
    const bands = consolidateBands(markers);
    const heights = new Map();
    for (const [x,biome] of state.biomeAt.entries()) {
      if (!heights.has(biome)) heights.set(biome,[]);
      heights.get(biome).push(state.surfaceAt[x]);
    }
    for (const profile of heights.values()) profile.reverse();
    const deserts = bands.filter(b=>b.biome==='desert')
      .sort((a,b)=>(b.end-b.start)-(a.end-a.start));
    // Reserve room for a full oasis, a desert margin and the fire pyramid.
    const main = deserts[0];
    if (main && main.end-main.start+1 < 120) {
      let missing = 120-(main.end-main.start+1);
      for (const donor of bands) {
        if (!missing) break;
        if (['desert','volcano','mountains'].includes(donor.biome)) continue;
        const take = Math.min(missing,donor.end-donor.start+1-50);
        donor.end -= take;
        main.end += take;
        missing -= take;
      }
      let pos=0;
      for (const band of bands) {
        const length=band.end-band.start+1;
        band.start=pos;
        pos+=length;
        band.end=pos-1;
      }
    }
    for (const band of bands) {
      const {start,end,biome,climate} = band;
      state.biomeAt.fill(biome,start,end+1);
      state.climateAt.fill(climate,start,end+1);
      const source = heights.get(biome);
      for (let x=start;x<=end;x++) state.surfaceAt[x]=source.pop() ?? state.surfaceAt[x-1] ?? SURFACE_BASE;
    }
  }

  function generateBiomeBands(state, start = 0) {
    let regions = biomeRegions(state,start);
    if (state.worldMeta?.newGeneration && start === 0) {
      const markers = [];
      for (const region of regions) {
        for (let x=region.start; x<=region.end; x+=26) {
          const biome = x>region.start && Math.random()<0.16
            ? chooseBiomeForClimate(region.climate,region.biome) : region.biome;
          markers.push({start:x,end:Math.min(region.end,x+25),biome,climate:climateForBiome(biome)});
        }
      }
      phase(2);
      regions = consolidateBands(markers).map(r=>({...r,segLen:r.end-r.start+1}));
      phase(3);
    }
    for (const {start:segmentStart,end:segmentEnd,biome,climate,segLen} of regions) {
      let x = segmentStart;
      const center = (segmentStart + segmentEnd) / 2;
      const half = Math.max(1, (segmentEnd - segmentStart) / 2);
      const peakLift = biome === 'mountains' ? rand(10, 18) : biome === 'forest' || biome === 'sequoia_forest' ? rand(1, 3) : biome === 'desert' ? rand(0, 1.4) : biome === 'snow_plains' ? rand(0.4, 1.8) : rand(0, 1.2);
      const segmentBase = biome === 'plains' || biome === 'desert' || biome === 'snow_plains' ? SURFACE_BASE + rand(-0.6, 0.6) : SURFACE_BASE + rand(-1.2, 1.2);

      for (; x <= segmentEnd; x += 1) {
        const prev = x > 0 ? state.surfaceAt[x - 1] : SURFACE_BASE;
        let target = segmentBase;
        if (biome === 'mountains') {
          const t = Math.abs((x - center) / half);
          const ridge = Math.pow(Math.max(0, 1 - t), 0.55);
          target = SURFACE_BASE - peakLift * ridge + rand(-0.6, 0.6);
        } else if (biome === 'snow_plains') {
          target += Math.sin((x - segmentStart) / 12) * 0.7 + rand(-0.2, 0.2);
        } else if (biome === 'forest') {
          target += Math.sin((x - segmentStart) / 9) * 1.2 + rand(-0.4, 0.4);
        } else if (biome === 'sequoia_forest') {
          target += Math.sin((x - segmentStart) / 13) * 1.5 + Math.sin((x - segmentStart) / 5) * 0.5 + rand(-0.35, 0.35);
        } else if (biome === 'desert') {
          target += Math.sin((x - segmentStart) / 14) * 0.9 + rand(-0.25, 0.25);
        } else if ((x - segmentStart) % Math.floor(rand(12, 22)) === 0) {
          target += rand(-0.4, 0.4);
        }

        const maxStep = biome === 'mountains' ? 2 : biome === 'forest' || biome === 'sequoia_forest' ? 1.1 : biome === 'desert' ? 0.6 : biome === 'snow_plains' ? 0.55 : 0.4;
        state.surfaceAt[x] = Math.round(clamp(prev + clamp(target - prev, -maxStep, maxStep), biome === 'mountains' ? 8 : 20, biome === 'mountains' ? 28 : 36));
        state.biomeAt[x] = biome;
        state.climateAt[x] = climate;
      }

      if (biome === 'mountains' && (!state.worldMeta?.newGeneration || segLen>=46) && Math.random() < 0.24) {
        const width = Math.floor(rand(26, 46));
        const volcanoStart = clamp(segmentStart + Math.floor(rand(8, Math.max(9, segLen - width - 8))), segmentStart, segmentEnd - width + 1);
        const volcanoEnd = Math.min(segmentEnd, volcanoStart + width - 1);
        applyVolcanoSegment(state, volcanoStart, volcanoEnd);
      }

    }
  }

  function ensureVolcanoSegment(state) {
    const { WORLD_W } = Game.constants;
    for (let tx = 0; tx < WORLD_W; tx += 1) {
      if (state.biomeAt[tx] === 'volcano') return;
    }

    const mountainSegments = [];
    let x = 0;
    while (x < WORLD_W) {
      if (state.biomeAt[x] !== 'mountains') {
        x += 1;
        continue;
      }
      const start = x;
      while (x < WORLD_W && state.biomeAt[x] === 'mountains') x += 1;
      const end = x - 1;
      if (end - start + 1 >= 32) mountainSegments.push({ start, end });
    }

    if (mountainSegments.length > 0) {
      const host = mountainSegments[Math.floor(rand(0, mountainSegments.length))];
      const width = Math.floor(rand(28, Math.min(44, host.end - host.start + 1) + 1));
      const center = Math.floor((host.start + host.end) / 2);
      const start = clamp(center - Math.floor(width / 2), host.start, host.end - width + 1);
      applyVolcanoSegment(state, start, start + width - 1);
      return;
    }

    const width = Math.floor(rand(28, 42));
    const start = clamp(Math.floor(rand(40, WORLD_W - 41)) - Math.floor(width / 2), 20, WORLD_W - width - 20);
    applyVolcanoSegment(state, start, start + width - 1);
  }

  function ensureDesertSegment(state) {
    const { WORLD_W } = Game.constants;
    for (let tx = 0; tx < WORLD_W; tx += 1) {
      if (state.biomeAt[tx] === 'desert') return;
    }

    const hostStart = Math.floor(rand(80, WORLD_W - 160));
    const width = Math.floor(rand(120, 182));
    applyDesertSegment(state, hostStart, Math.min(WORLD_W - 40, hostStart + width));
  }

  function ensureSequoiaSegment(state) {
    const { WORLD_W } = Game.constants;
    for (let tx = 0; tx < WORLD_W; tx += 1) {
      if (state.biomeAt[tx] === 'sequoia_forest') return;
    }

    const candidates = [];
    let x = 20;
    while (x < WORLD_W - 20) {
      const biome = state.biomeAt[x];
      if (biome !== 'forest' && biome !== 'plains' && biome !== 'snow_plains') {
        x += 1;
        continue;
      }
      const start = x;
      while (x < WORLD_W - 20 && (state.biomeAt[x] === 'forest' || state.biomeAt[x] === 'plains' || state.biomeAt[x] === 'snow_plains')) x += 1;
      const end = x - 1;
      if (end - start + 1 >= 50) candidates.push({ start, end });
    }
    if (candidates.length === 0) {
      x = 20;
      while (x < WORLD_W - 20) {
        const biome = state.biomeAt[x];
        if (biome === 'volcano' || biome === 'desert' || biome === 'mountains') {
          x += 1;
          continue;
        }
        const start = x;
        while (x < WORLD_W - 20 && state.biomeAt[x] !== 'volcano' && state.biomeAt[x] !== 'desert' && state.biomeAt[x] !== 'mountains') x += 1;
        const end = x - 1;
        if (end - start + 1 >= 42) candidates.push({ start, end });
      }
    }
    if (candidates.length === 0) return;
    const host = candidates[Math.floor(rand(0, candidates.length))];
    const width = Math.min(host.end - host.start + 1, Math.floor(rand(54, 92)));
    const start = clamp(Math.floor((host.start + host.end) / 2) - Math.floor(width / 2), host.start, host.end - width + 1);
    for (let tx = start; tx < start + width; tx += 1) {
      state.biomeAt[tx] = 'sequoia_forest';
      state.climateAt[tx] = CLIMATE.TEMPERATE;
    }
  }

  function ensureClimateAt(state) {
    const { WORLD_W } = Game.constants;
    if (!Array.isArray(state.climateAt) || state.climateAt.length !== WORLD_W) {
      state.climateAt = Array(WORLD_W).fill(CLIMATE.TEMPERATE);
    }
  }

  function shapeVolcanoes(state, volcanoSegments) {
    for (const segment of volcanoSegments) {
      const radius = Math.max(10, Math.floor((segment.end - segment.start) / 2));
      for (let tx = segment.start; tx <= segment.end; tx += 1) {
        const edge = Math.abs(tx - segment.center) / radius;
        const cone = Math.max(0, 1 - edge * edge);
        const lift = Math.round(5 * cone + 3 * Math.sqrt(cone));
        state.surfaceAt[tx] = Math.max(5, state.surfaceAt[tx] - lift);
      }
      const craterHalf = Math.max(4, Math.floor(radius * 0.24));
      for (let tx = segment.center - craterHalf; tx <= segment.center + craterHalf; tx += 1) {
        if (tx < segment.start || tx > segment.end) continue;
        const depth = craterHalf - Math.abs(tx - segment.center) + 3;
        state.surfaceAt[tx] = clamp(state.surfaceAt[tx] + depth, 6, 24);
      }
    }
  }

  // Ease steep joins on the high side so plains, desert and valley floors
  // stay at their intended elevation. Keep the centre of each crater intact.
  function gradeBiomeEdges(state) {
    const heights = state.surfaceAt;
    for (const dir of [-1,1]) {
      for (let x=dir>0 ? 1 : heights.length-2; x>=0 && x<heights.length; x+=dir) {
        const previous = x-dir;
        if (state.biomeAt[x]===state.biomeAt[previous]) continue;
        if (heights[previous]-heights[x]<=2) continue;
        for (let i=x; i>=0 && i<heights.length && Math.abs(i-x)<16; i+=dir) {
          const limit = heights[i-dir]-2;
          if (heights[i]>=limit) break;
          heights[i]=limit;
        }
      }
    }
  }

  function fillTerrain(state) {
    const { WORLD_W } = Game.constants;
    for (let tx = 0; tx < WORLD_W; tx += 1) {
      const s = state.surfaceAt[tx];
      const biome = state.biomeAt[tx];
      const deepStart = deepStartAt(tx);
      const upperStart = upperStartAt(tx);
      for (let ty = s; ty < WORLD_H; ty += 1) {
        if (ty === WORLD_H - 1) {
          state.world[ty][tx] = BLOCK.BEDROCK;
        } else if (biome === 'volcano') {
          state.world[ty][tx] = ty >= deepStart - 4 ? BLOCK.BLACKSTONE : BLOCK.BLACKSTONE;
        } else if (ty >= deepStart) {
          state.world[ty][tx] = BLOCK.DEEPSTONE;
        } else if (biome === 'desert') {
          if (ty === s) state.world[ty][tx] = BLOCK.SAND;
          else if (ty < s + 3) state.world[ty][tx] = BLOCK.SAND;
          else if (ty < upperStart - 1) state.world[ty][tx] = BLOCK.SANDSTONE;
          else state.world[ty][tx] = BLOCK.STONE;
        } else if (biome === 'mountains' || biome === 'snowy_peaks') {
          state.world[ty][tx] = biome === 'snowy_peaks' && ty === s ? BLOCK.SNOW : BLOCK.STONE;
        } else if (ty === s) {
          state.world[ty][tx] = BLOCK.GRASS;
        } else if (ty < s + 4) {
          state.world[ty][tx] = BLOCK.DIRT;
        } else {
          state.world[ty][tx] = BLOCK.STONE;
        }
      }
    }
  }

  function countSolidNeighbors(state, tx, ty, radiusX, radiusY) {
    let solid = 0;
    let total = 0;
    for (let yy = ty - radiusY; yy <= ty + radiusY; yy += 1) {
      for (let xx = tx - radiusX; xx <= tx + radiusX; xx += 1) {
        total += 1;
        if (isRockLike(getBlock(state, xx, yy))) solid += 1;
      }
    }
    return { solid, total };
  }

  function canHostMineRoom(state, tx, topY) {
    if (!isUpperBand(topY + 2)) return false;
    const around = countSolidNeighbors(state, tx, topY + 2, 4, 3);
    return around.solid / around.total >= 0.7;
  }

  function carveMineCell(state, tx, topY, withSupport = false) {
    const ceilingY = topY;
    const floorY = topY + 5;
    for (let ty = ceilingY + 1; ty <= floorY - 1; ty += 1) setBlock(state, tx, ty, BLOCK.AIR);
    setBlock(state, tx, ceilingY, BLOCK.PLANK);
    setBlock(state, tx, floorY, BLOCK.PLANK);

    if (withSupport) {
      for (let ty = ceilingY + 1; ty <= floorY - 1; ty += 1) {
        setBlock(state, tx - 1, ty, BLOCK.PILLAR);
        setBlock(state, tx + 1, ty, BLOCK.PILLAR);
      }
    }

    if (Math.random() < 0.12) setBlock(state, tx, ceilingY + 1 + Math.floor(rand(0, 3)), BLOCK.COBWEB);
  }

  function carveVerticalMineEntrance(state, centerX, surfaceY, topY) {
    for (let ty = surfaceY - 1; ty <= topY + 4; ty += 1) {
      for (let tx = centerX - 1; tx <= centerX + 1; tx += 1) setBlock(state, tx, ty, BLOCK.AIR);
      setBlock(state, centerX, ty, BLOCK.LADDER);
      if ((ty - surfaceY) % 5 === 0) {
        setBlock(state, centerX - 2, ty, BLOCK.PILLAR);
        setBlock(state, centerX + 2, ty, BLOCK.PILLAR);
      }
    }
    for (let tx = centerX - 2; tx <= centerX + 2; tx += 1) carveMineCell(state, tx, topY, false);
  }

  function carveMineLadderShaft(state, centerX, minY, maxY) {
    for (let ty = minY; ty <= maxY; ty += 1) {
      for (let tx = centerX - 1; tx <= centerX + 1; tx += 1) setBlock(state, tx, ty, BLOCK.AIR);
      setBlock(state, centerX, ty, BLOCK.LADDER);
      setBlock(state, centerX - 1, ty, BLOCK.PLANK);
      setBlock(state, centerX + 1, ty, BLOCK.PLANK);
      if ((ty - minY) % 6 === 0) {
        setBlock(state, centerX - 2, ty, BLOCK.PILLAR);
        setBlock(state, centerX + 2, ty, BLOCK.PILLAR);
      }
    }
  }

  function carveMineConnector(state, tx, fromTopY, toTopY) {
    carveMineLadderShaft(state, tx, Math.min(fromTopY, toTopY) - 1, Math.max(fromTopY, toTopY) + 6);
  }

  function buildCurvedMineshaft(state, startX, topY, length, direction, depth = 0) {
    const { WORLD_W } = Game.constants;
    let x = startX;
    let y = topY;
    let carved = 0;
    let supportGap = 0;
    const maxLength = Math.min(length, 108);

    while (carved < maxLength) {
      if (x < 5 || x >= WORLD_W - 5 || y < upperStartAt(x) - 8 || y >= upperEndAt(x) - 8) break;
      const density = countSolidNeighbors(state, x, y + 2, 3, 2);
      if (density.solid / density.total < 0.62 && carved > 14) break;

      const support = supportGap >= 6;
      carveMineCell(state, x, y, support);
      supportGap = support ? 0 : supportGap + 1;

      if (carved > 6 && carved % 10 === 0 && Math.random() < 0.28) addSpider(state, x, y + 3);

      x += direction;
      if (Math.random() < 0.14) y += Math.random() < 0.5 ? -1 : 1;
      y = clamp(y, upperStartAt(x) - 6, upperEndAt(x) - 10);

      if (depth < 1 && carved > 16 && carved % 14 === 0 && Math.random() < 0.28) {
        const branchTopY = clamp(y + (Math.random() < 0.5 ? -5 : 5), upperStartAt(x) - 6, upperEndAt(x) - 12);
        const branchDensity = countSolidNeighbors(state, x, branchTopY + 2, 3, 2);
        if (branchDensity.solid / branchDensity.total >= 0.6) {
          carveMineConnector(state, x, y, branchTopY);
          buildCurvedMineshaft(state, x + direction, branchTopY, Math.floor(length * rand(0.45, 0.7)), Math.random() < 0.8 ? direction : -direction, depth + 1);
        }
      }

      carved += 1;
    }

    return carved;
  }

  function addSpider(state, tx, ty) {
    if (state._spawnQueue) {
      state._spawnQueue.push(()=> {
        const id=getBlock(state,tx,ty,1);
        if (!Game.world.blockSolid(id) && id!==BLOCK.LAVA && id!==BLOCK.WATER) addSpider(state,tx,ty);
      });
      return;
    }
    state.spiders.push({
      x: tx * TILE + 1,
      y: ty * TILE + 4,
      w: 14,
      h: 10,
      vx: 0,
      vy: 0,
      onGround: false,
      hp: 2,
      attackCd: 0,
      clickCd: 0,
      moveTimer: rand(0.4, 1.5),
      dir: Math.random() < 0.5 ? -1 : 1,
    });
  }

  function generateMineshafts(state) {
    const { WORLD_W } = Game.constants;
    const shaftCount = Math.floor(rand(3, 5));
    let built = 0;
    let attempts = 0;
    while (built < shaftCount && attempts < 220) {
      attempts += 1;
      const tx = Math.floor(rand(16, WORLD_W - 17));
      const biome = state.biomeAt[tx];
      if (biome === 'volcano') continue;
      const topY = clamp(Math.max(state.surfaceAt[tx] + 11, Math.floor(rand(upperStartAt(tx) - 2, upperEndAt(tx) - 12))), upperStartAt(tx) - 4, upperEndAt(tx) - 12);
      if (!canHostMineRoom(state, tx, topY)) continue;
      const carved = buildCurvedMineshaft(state, tx, topY, Math.floor(rand(64, 106)), Math.random() < 0.5 ? -1 : 1);
      if (carved < 18) continue;
      built += 1;
    }
  }

  function generateMineEntranceShafts(state, blockedColumns) {
    const { WORLD_W } = Game.constants;
    const target = Math.floor(rand(1, 3));
    let built = 0;
    let attempts = 0;
    while (built < target && attempts < 180) {
      attempts += 1;
      const tx = Math.floor(rand(18, WORLD_W - 19));
      const biome = state.biomeAt[tx];
      if (biome === 'volcano') continue;
      if (blockedColumns.has(tx) || blockedColumns.has(tx - 1) || blockedColumns.has(tx + 1)) continue;
      const surfaceY = state.surfaceAt[tx];
      const topY = clamp(surfaceY + Math.floor(rand(10, 18)), upperStartAt(tx) - 4, upperEndAt(tx) - 12);
      if (!canHostMineRoom(state, tx, topY)) continue;
      carveVerticalMineEntrance(state, tx, surfaceY, topY);
      buildCurvedMineshaft(state, tx + 2, topY, Math.floor(rand(54, 96)), 1);
      built += 1;
    }
  }

  function carveLadderShaft(state, centerX, minY, maxY) {
    for (let ty = minY; ty <= maxY; ty++) {
      setBlock(state, centerX, ty, BLOCK.LADDER);
      for (const x of [centerX-1, centerX+1]) {
        if (getBlock(state,x,ty) !== BLOCK.LADDER) setBlock(state,x,ty,BLOCK.PILLAR);
      }
    }
  }

  function carveUpperCaves(state) {
    const { WORLD_W } = Game.constants;
    const networkCount = Math.floor(rand(18, 28));
    for (let i = 0; i < networkCount; i += 1) {
      const tx = Math.floor(rand(8, WORLD_W - 9));
      const startY = clamp(Math.max(state.surfaceAt[tx] + Math.floor(rand(8, 16)), upperStartAt(tx)), upperStartAt(tx), upperEndAt(tx) - 8);
      carveTunnel(state, tx, startY, Math.floor(rand(16, 36)), Math.floor(rand(2, 4)), upperStartAt(tx), upperEndAt(tx));
    }

    for (let i = 0; i < 12; i += 1) {
      const tx = Math.floor(rand(10, WORLD_W - 11));
      const ty = Math.floor(rand(upperStartAt(tx) + 4, upperEndAt(tx) - 2));
      carveCircle(state, tx, ty, Math.floor(rand(2, 5)));
    }
  }

  function carveDwarfHall(state, cx, cy, halfW, halfH) {
    carveRect(state, cx - halfW, cy - halfH, cx + halfW, cy + halfH, BLOCK.AIR);
    for (let tx = cx - halfW; tx <= cx + halfW; tx += 1) {
      setBlock(state, tx, cy + halfH + 1, BLOCK.DEEPSTONE);
      setBlock(state, tx, cy - halfH - 1, BLOCK.DEEPSTONE);
    }
  }

  function placeTorchPair(state, tx, ty, chance = 1) {
    if (Math.random() > chance) return;
    if (getBlock(state, tx, ty) === BLOCK.AIR) setBlock(state, tx, ty, BLOCK.TORCH);
  }

  function addDwarfNode(state, settlementId, kind, x, y, meta = {}) {
    const node = {
      id: `dnode-${state.dwarfColony.nodes.length}`,
      settlementId,
      kind,
      x,
      y,
      ...meta,
    };
    state.dwarfColony.nodes.push(node);
    return node;
  }

  function addDwarfEdge(state, a, b, type = 'walk') {
    if (!a || !b || a.id === b.id) return;
    state.dwarfColony.edges.push({ from: a.id, to: b.id, type });
    state.dwarfColony.edges.push({ from: b.id, to: a.id, type });
  }

  function addHumanNode(state, settlementId, kind, x, y, meta = {}) {
    const node = {
      id: `hnode-${state.humanSettlements.nodes.length}`,
      settlementId,
      kind,
      x,
      y,
      ...meta,
    };
    state.humanSettlements.nodes.push(node);
    return node;
  }

  function addHumanEdge(state, a, b, type = 'walk') {
    if (!a || !b || a.id === b.id) return;
    state.humanSettlements.edges.push({ from: a.id, to: b.id, type });
    state.humanSettlements.edges.push({ from: b.id, to: a.id, type });
  }

  function getSettlementNodes(state, settlementId, kind = null) {
    return state.dwarfColony.nodes.filter((node) => node.settlementId === settlementId && (kind == null || node.kind === kind));
  }

  function findNearestSettlementNode(state, settlementId, x, y, kind = null) {
    const nodes = getSettlementNodes(state, settlementId, kind);
    let best = null;
    let bestDist = Infinity;
    for (const node of nodes) {
      const dist = Math.abs(node.x - x) + Math.abs(node.y - y);
      if (dist < bestDist) {
        best = node;
        bestDist = dist;
      }
    }
    return best;
  }

  function decorateDwarfHall(state, hall) {
    const floorY = hall.y + hall.halfH;
    for (let tx = hall.x - hall.halfW + 1; tx <= hall.x + hall.halfW - 1; tx += 1) {
      if ((tx - hall.x) % 4 === 0) setBlock(state, tx, floorY, BLOCK.PLANK);
    }
    setBlock(state, hall.x - hall.halfW, hall.y - hall.halfH, BLOCK.PILLAR);
    setBlock(state, hall.x + hall.halfW, hall.y - hall.halfH, BLOCK.PILLAR);
    setBlock(state, hall.x - hall.halfW, floorY, BLOCK.PILLAR);
    setBlock(state, hall.x + hall.halfW, floorY, BLOCK.PILLAR);
  }

  function carveDwarfBranchRoom(state, anchorX, anchorY, side, type, settlement) {
    const { WORLD_W } = Game.constants;
    const roomHalfW = type === 'storage' ? Math.floor(rand(4, 6)) : Math.floor(rand(3, 5));
    const roomHalfH = Math.floor(rand(2, 3));
    let centerX = anchorX;
    let centerY = anchorY;
    let connectorY = anchorY;
    const topAt = x => settlement.verticalRange ? settlement.verticalRange.top : dwarfStartAt(x);
    const bottomAt = x => settlement.verticalRange ? settlement.verticalRange.bottom - 6 : dwarfEndAt(x);

    if (!settlement.verticalRange) {
      // Two residential galleries around a shared shaft, storage on the main road.
      centerX += side.startsWith('left') ? -9 : 9;
      centerY += type === 'storage' ? 0 : side.endsWith('Upper') ? -8 : 8;
    } else if (side === 'below') {
      centerY = clamp(anchorY + Math.floor(rand(7, 11)), topAt(anchorX) + 5, bottomAt(anchorX) + 6);
      carveLadderShaft(state, anchorX, anchorY, centerY + roomHalfH);
    } else if (side === 'above') {
      centerY = clamp(anchorY - Math.floor(rand(7, 10)), topAt(anchorX) + 4, bottomAt(anchorX) - 6);
      carveLadderShaft(state, anchorX, centerY - roomHalfH, anchorY);
    } else {
      centerX = clamp(anchorX + (side === 'left' ? -Math.floor(rand(8, 13)) : Math.floor(rand(8, 13))), 10, WORLD_W - 11);
      centerY = clamp(anchorY + Math.floor(rand(-2, 3)), topAt(centerX) + 4, bottomAt(centerX) - 4);
      connectorY = clamp(anchorY + Math.floor(rand(-3, 4)), topAt(anchorX) + 4, bottomAt(anchorX) - 4);
      carveLadderShaft(state, anchorX, Math.min(anchorY, connectorY) - 1, Math.max(anchorY, connectorY) + 2);
      carveDwarfCorridor(state, anchorX, connectorY, centerX, centerY, settlement.verticalRange);
    }

    carveRect(state, centerX - roomHalfW, centerY - roomHalfH, centerX + roomHalfW, centerY + roomHalfH, BLOCK.AIR);
    for (let tx = centerX - roomHalfW; tx <= centerX + roomHalfW; tx += 1) {
      setBlock(state, tx, centerY + roomHalfH + 1, BLOCK.DEEPSTONE);
      setBlock(state, tx, centerY - roomHalfH - 1, BLOCK.DEEPSTONE);
    }

    placeTorchPair(state, centerX - roomHalfW + 1, centerY - roomHalfH + 1, 0.7);
    placeTorchPair(state, centerX + roomHalfW - 1, centerY - roomHalfH + 1, 0.7);
    setBlock(state, centerX - roomHalfW, centerY - roomHalfH, BLOCK.PILLAR);
    setBlock(state, centerX + roomHalfW, centerY - roomHalfH, BLOCK.PILLAR);
    const floorY = centerY + roomHalfH;
    const roomNode = addDwarfNode(state, settlement.id, type === 'storage' ? 'stock' : 'home', centerX, floorY - 1);
    const anchorNode = findNearestSettlementNode(state, settlement.id, anchorX, anchorY, 'shaft') || findNearestSettlementNode(state, settlement.id, anchorX, anchorY, 'hall');
    if (anchorNode) addDwarfEdge(state, anchorNode, roomNode, side === 'below' || side === 'above' ? 'ladder' : 'walk');

    if (type === 'storage') {
      setBlock(state, centerX - 1, floorY, BLOCK.PLANK);
      setBlock(state, centerX + 1, floorY, BLOCK.PLANK);
      setBlock(state, centerX - 2, floorY - 1, BLOCK.CHEST);
      setBlock(state, centerX, floorY - 1, BLOCK.CHEST);
      setBlock(state, centerX + 2, floorY - 1, BLOCK.CHEST);
      if (!state.chests) state.chests = {};
      for (const chestX of [centerX - 2, centerX, centerX + 2]) {
        const key = chestKey(chestX, floorY - 1);
        if (!state.chests[key]) {
          state.chests[key] = createChestState(settlement.id);
          fillChestLoot(state.chests[key]);
        }
      }
      state.dwarfColony.stockpiles.push({
        settlementId: settlement.id,
        x: centerX,
        y: centerY,
        halfW: roomHalfW,
        halfH: roomHalfH,
      });
    } else {
      setBlock(state, centerX - roomHalfW + 1, floorY, BLOCK.PLANK);
      setBlock(state, centerX + roomHalfW - 1, floorY, BLOCK.PLANK);
      if (roomHalfW >= 4) setBlock(state, centerX, floorY, BLOCK.PLANK);
      state.dwarfColony.homes.push({
        id: `${settlement.id}-home-${state.dwarfColony.homes.length}`,
        settlementId: settlement.id,
        x: centerX,
        y: centerY,
        halfW: roomHalfW,
        halfH: roomHalfH,
        spawnX: centerX,
        spawnY: floorY - 1,
        nodeId: roomNode.id,
        residentId: null,
        respawnTimer: 0,
      });
    }
  }

  function createDwarfWorksites(state, settlement, hall, anchorNode = null) {
    const leftTx = hall.x - hall.halfW - 3;
    const rightTx = hall.x + hall.halfW + 3;
    const workY = hall.y + hall.halfH - 1;
    const leftSite = {
      settlementId: settlement.id,
      x: hall.x - hall.halfW + 1,
      y: workY,
      targetTx: leftTx,
      targetTy: workY,
      originTx: leftTx,
      maxAdvance: 8,
      dir: -1,
    };
    const rightSite = {
      settlementId: settlement.id,
      x: hall.x + hall.halfW - 1,
      y: workY,
      targetTx: rightTx,
      targetTy: workY,
      originTx: rightTx,
      maxAdvance: 8,
      dir: 1,
    };
    state.dwarfColony.worksites.push(leftSite);
    state.dwarfColony.worksites.push(rightSite);
    const hallNode = anchorNode || findNearestSettlementNode(state, settlement.id, hall.x, hall.y, 'hall');
    const leftNode = addDwarfNode(state, settlement.id, 'worksite', leftSite.x, leftSite.y, { worksiteIndex: settlement.verticalRange ? 0 : state.dwarfColony.worksites.length - 2 });
    const rightNode = addDwarfNode(state, settlement.id, 'worksite', rightSite.x, rightSite.y, { worksiteIndex: settlement.verticalRange ? 1 : state.dwarfColony.worksites.length - 1 });
    if (hallNode) {
      addDwarfEdge(state, hallNode, leftNode, 'walk');
      addDwarfEdge(state, hallNode, rightNode, 'walk');
    }
  }

  function buildDwarfSettlement(state, hall, index, groupId) {
    const range = hall.verticalRange;
    const shaftX = hall.x;
    const shaftTop = clamp(hall.y - hall.halfH - Math.floor(rand(4, 7)), (range ? range.top : dwarfStartAt(shaftX)) + 3, hall.y - 1);
    const shaftBottom = clamp(hall.y + hall.halfH + Math.floor(rand(6, 10)), hall.y + 4, range ? range.bottom : dwarfEndAt(shaftX) + 8);
    carveLadderShaft(state, shaftX, shaftTop, shaftBottom);
    placeTorchPair(state, shaftX - 3, hall.y - 1, 0.7);
    placeTorchPair(state, shaftX + 3, hall.y - 1, 0.7);

    const settlement = {
      id: `dwarf-settlement-${index}`,
      groupId,
      ...(range ? { verticalRange: range } : {}),
      clothes: DWARF_COLORS[index % DWARF_COLORS.length],
      hallX: hall.x,
      hallY: hall.y,
      shaftX,
      shaftTop,
      shaftBottom,
      alertLevel: 0,
      alertTimer: 0,
      hostileToPlayer: false,
    };
    state.dwarfColony.settlements.push(settlement);
    state.dwarfColony.shafts.push({
      settlementId: settlement.id,
      x: shaftX,
      topY: shaftTop,
      bottomY: shaftBottom,
    });
    const hallMeta = {
      settlementId: settlement.id,
      x: hall.x,
      y: hall.y,
      halfW: hall.halfW,
      halfH: hall.halfH,
    };
    state.dwarfColony.halls.push(hallMeta);
    const hallNode = addDwarfNode(state, settlement.id, 'hall', hall.x, hall.y + hall.halfH - 1);
    let prevShaftNode = null;
    for (let ty = shaftTop; ty <= shaftBottom; ty += 4) {
      const shaftNode = addDwarfNode(state, settlement.id, 'shaft', shaftX, ty);
      if (prevShaftNode) addDwarfEdge(state, prevShaftNode, shaftNode, 'ladder');
      prevShaftNode = shaftNode;
      if (Math.abs(ty - hall.y) <= 3) addDwarfEdge(state, hallNode, shaftNode, 'walk');
    }

    const roomSides = range ? ['below', 'above'] : ['leftUpper','rightUpper','leftLower','rightLower'];
    const homeCount = roomSides.length;
    for (let i = 0; i < homeCount; i += 1) {
      const side = roomSides[i % roomSides.length];
      const anchorY = side === 'below' ? hall.y + hall.halfH : side === 'above' ? hall.y - hall.halfH : hall.y;
      carveDwarfBranchRoom(state, shaftX, anchorY, side, 'home', settlement);
    }

    if (range) {
      // Put storage above the gallery, beside the homes, so the through-road
      // cannot cut away chests or their floors.
      carveDwarfBranchRoom(state,shaftX+18,hall.y,'above','storage',settlement);
      const stockNode=getSettlementNodes(state,settlement.id,'stock')[0];
      state.dwarfColony.edges=state.dwarfColony.edges.filter(e=>e.from!==stockNode.id && e.to!==stockNode.id);
      const landing=addDwarfNode(state,settlement.id,'shaft',shaftX+18,hall.y+1);
      addDwarfEdge(state,hallNode,landing,'walk');
      addDwarfEdge(state,landing,stockNode,'ladder');
      // Miners work in the walls of the lower room, off the main gallery.
      const home=state.dwarfColony.homes.find(h=>h.settlementId===settlement.id);
      const homeNode=state.dwarfColony.nodes.find(n=>n.id===home.nodeId);
      createDwarfWorksites(state,settlement,home,homeNode);
      return settlement;
    }
    const storageSide = Math.random() < 0.5 ? 'left' : 'right';
    carveDwarfBranchRoom(state, shaftX, hall.y, storageSide, 'storage', settlement);
    createDwarfWorksites(state, settlement, hall);
    return settlement;
  }

  function carveDwarfCorridor(state, x0, y0, x1, y1, verticalRange = null) {
    let x = x0;
    let y = y0;
    let steps = 0;
    while (x !== x1) {
      carveRect(state, x - 2, y - 2, x + 2, y + 1, BLOCK.AIR);
      for (let fx = x - 2; fx <= x + 2; fx += 1) setBlock(state, fx, y + 2, BLOCK.DEEPSTONE);
      if (steps % 7 === 0) {
        placeTorchPair(state, x - 3, y - 1, 0.7);
        placeTorchPair(state, x + 3, y - 1, 0.7);
      }
      if (!verticalRange && steps > 0 && steps % 11 === 0 && Math.random() < 0.28) {
        y = clamp(y + (Math.random() < 0.5 ? -1 : 1), dwarfStartAt(x) + 4, dwarfEndAt(x) - 4);
      }
      x += Math.sign(x1 - x);
      steps += 1;
    }
    if (y !== y1) {
      carveLadderShaft(state, x, Math.min(y, y1) - 2, Math.max(y, y1) + 1);
      setBlock(state, x - 2, y + 2, BLOCK.PLANK);
      setBlock(state, x + 2, y + 2, BLOCK.PLANK);
      setBlock(state, x - 2, y1 + 2, BLOCK.PLANK);
      setBlock(state, x + 2, y1 + 2, BLOCK.PLANK);
      placeTorchPair(state, x - 3, Math.min(y, y1), 0.7);
      placeTorchPair(state, x + 3, Math.min(y, y1), 0.7);
      y = y1;
    }
    while (x !== x1 || y !== y1) {
      carveRect(state, x - 2, y - 2, x + 2, y + 1, BLOCK.AIR);
      for (let fx = x - 2; fx <= x + 2; fx += 1) setBlock(state, fx, y + 2, BLOCK.DEEPSTONE);
      x += Math.sign(x1 - x);
      y += Math.sign(y1 - y);
    }
  }

  function generateDwarfCaverns(state) {
    const { WORLD_W } = Game.constants;
    const clusterCount = Math.random() < 0.32 ? 4 : 3;
    const settlements = [];
    let settlementIndex = 0;
    const clusterSpan = Math.floor((WORLD_W - 120) / clusterCount);

    for (let cluster = 0; cluster < clusterCount; cluster += 1) {
      const sectorStart = 60 + cluster * clusterSpan;
      const sectorEnd = Math.min(WORLD_W - 60, sectorStart + clusterSpan - 18);
      const hallCount = Math.floor(rand(2, 4));
      const halls = [];
      let cursorX = clamp(Math.floor(rand(sectorStart + 8, sectorStart + Math.max(16, clusterSpan * 0.25))), sectorStart, sectorEnd);
      const y = 81 + Math.floor(rand(0,5));
      for (let i = 0; i < hallCount; i += 1) {
        const x = cursorX;
        const halfW = Math.floor(rand(5, 10));
        const halfH = Math.floor(rand(2, 3));
        carveDwarfHall(state, x, y, halfW, halfH);
        decorateDwarfHall(state, { x, y, halfW, halfH });
        placeTorchPair(state, x - halfW + 1, y - 1, 0.7);
        placeTorchPair(state, x + halfW - 1, y - 1, 0.7);
        halls.push({ x, y, halfW, halfH, cluster });
        cursorX += Math.floor(rand(35,44));
      }
      for (const hall of halls) settlements.push(buildDwarfSettlement(state, hall, settlementIndex++, cluster));
    }

    return settlements;
  }

  function carveVolcanoCore(state, segment) {
    const center = segment.center;
    const mouthWidth = Math.max(5, Math.floor((segment.end - segment.start) * 0.15));
    const topY = state.surfaceAt[center] + 1;
    const bottomY = clamp(topY + Math.floor(rand(26, 38)), topY + 20, WORLD_H - 12);
    for (let ty = topY; ty <= bottomY; ty += 1) {
      const progress = (ty - topY) / Math.max(1, bottomY - topY);
      const width = Math.round(mouthWidth + progress * 4 + Math.sin(progress * Math.PI) * 4);
      for (let tx = center - width; tx <= center + width; tx += 1) setBlock(state, tx, ty, BLOCK.AIR);
    }

    const lavaTop = Math.max(DEEP_START - 4, bottomY - Math.floor(rand(8, 14)));
    for (let ty = lavaTop; ty <= bottomY; ty += 1) {
      const progress = (ty - topY) / Math.max(1, bottomY - topY);
      const width = Math.round(mouthWidth + progress * 4 + Math.sin(progress * Math.PI) * 4) - 1;
      for (let tx = center - width; tx <= center + width; tx += 1) setBlock(state, tx, ty, BLOCK.LAVA);
    }
  }

  function generateDeepZones(state, volcanoSegments) {
    const { WORLD_W } = Game.constants;
    for (let ty = DEEP_START - 3; ty < WORLD_H - 1; ty += 1) {
      for (let tx = 1; tx < WORLD_W - 1; tx += 1) {
        const id = getBlock(state, tx, ty);
        const deepStart = deepStartAt(tx);
        if (ty < deepStart - 3) continue;
        if (id === BLOCK.STONE && Math.random() < (ty >= deepStart ? 0.75 : 0.28)) setBlock(state, tx, ty, BLOCK.DEEPSTONE);
        if (id === BLOCK.BLACKSTONE && Math.random() < 0.18) {
          setBlock(state, tx, ty, state.biomeAt[tx] === 'volcano' && Math.random() < (1 / 3) ? BLOCK.DIAMOND_ORE : BLOCK.DEEPSTONE);
        }
      }
    }

    const deepPocketCount = Math.floor(rand(4, 7));
    for (let i = 0; i < deepPocketCount; i += 1) {
      const cx = Math.floor(rand(12, WORLD_W - 13));
      const cy = Math.floor(rand(DEEP_START + 2, WORLD_H - 10));
      const radius = Math.floor(rand(4, 8));
      carveCircle(state, cx, cy, radius);
      carveCircle(state, cx, cy + Math.floor(radius * 0.6), Math.max(2, radius - 2), BLOCK.LAVA);
    }

    for (const segment of volcanoSegments) {
      const chamberY = clamp(Math.floor(rand(DEEP_START + 1, WORLD_H - 12)), DEEP_START + 1, WORLD_H - 12);
      const chamberRadius = Math.max(8, Math.floor((segment.end - segment.start) * 0.22));
      carveCircle(state, segment.center, chamberY, chamberRadius + 2);
      carveCircle(state, segment.center, chamberY + 2, chamberRadius, BLOCK.LAVA);
      for (let tx = segment.center - chamberRadius - 4; tx <= segment.center + chamberRadius + 4; tx += 1) {
        for (let ty = chamberY - chamberRadius - 2; ty <= chamberY + chamberRadius + 2; ty += 1) {
          if (getBlock(state, tx, ty) === BLOCK.STONE || getBlock(state, tx, ty) === BLOCK.DEEPSTONE) setBlock(state, tx, ty, BLOCK.BLACKSTONE);
        }
      }
    }
  }

  function generateFireCaves(state) {
    const { WORLD_W } = Game.constants;
    const centerX = Math.floor(rand(120, WORLD_W - 120));
    const centerY = Math.floor(rand(DEEP_START + 10, WORLD_H - 18));
    const radiusX = Math.floor(rand(34, 54));
    const radiusY = Math.floor(rand(10, 16));
    const region = {
      x0: centerX - radiusX - 2,
      x1: centerX + radiusX + 2,
      y0: centerY - radiusY - 4,
      y1: Math.min(WORLD_H - 6, centerY + radiusY + 6),
      centerX,
      centerY,
    };

    for (let ty = region.y0; ty <= region.y1; ty += 1) {
      for (let tx = region.x0; tx <= region.x1; tx += 1) {
        if (tx < 2 || tx >= WORLD_W - 2 || ty < DEEP_START - 2 || ty >= WORLD_H - 2) continue;
        const nx = (tx - centerX) / radiusX;
        const ny = (ty - centerY) / radiusY;
        const oval = nx * nx + ny * ny;
        if (oval <= 1.18) {
          const rim = oval > 0.84;
          setBlock(state, tx, ty, rim ? BLOCK.BASALT : BLOCK.AIR);
          if (!rim && ty > centerY + 2 && Math.random() < 0.58) setBlock(state, tx, ty, BLOCK.LAVA);
          if (!rim && ty <= centerY + 2 && Math.random() < 0.22) setBlock(state, tx, ty, BLOCK.BASALT);
        }
      }
    }

    for (let i = 0; i < 5; i += 1) {
      const lx = Math.floor(rand(region.x0 + 6, region.x1 - 6));
      const ly = Math.floor(rand(centerY, region.y1 - 3));
      carveCircle(state, lx, ly, Math.floor(rand(3, 6)), BLOCK.LAVA);
      carveCircle(state, lx, ly - 1, Math.floor(rand(3, 5)), BLOCK.AIR);
      for (let ty = ly - 3; ty <= ly + 4; ty += 1) {
        for (let tx = lx - 6; tx <= lx + 6; tx += 1) {
          if (getBlock(state, tx, ty) === BLOCK.DEEPSTONE || getBlock(state, tx, ty) === BLOCK.BLACKSTONE || getBlock(state, tx, ty) === BLOCK.STONE) {
            setBlock(state, tx, ty, BLOCK.BASALT);
          }
        }
      }
    }

    const domeRadiusX = 8;
    const domeRadiusY = 6;
    const shrineFloorY = centerY + domeRadiusY - 1;
    for (let ty = centerY - domeRadiusY - 1; ty <= centerY + domeRadiusY + 1; ty += 1) {
      for (let tx = centerX - domeRadiusX - 1; tx <= centerX + domeRadiusX + 1; tx += 1) {
        const nx = (tx - centerX) / domeRadiusX;
        const ny = (ty - centerY) / domeRadiusY;
        const oval = nx * nx + ny * ny;
        if (oval <= 1.1) {
          if (oval >= 0.72) setBlock(state, tx, ty, BLOCK.FIRE_SEAL);
          else setBlock(state, tx, ty, BLOCK.AIR);
        }
      }
    }
    for (let tx = centerX - domeRadiusX + 1; tx <= centerX + domeRadiusX - 1; tx += 1) setBlock(state, tx, shrineFloorY + 1, BLOCK.BASALT);
    setBlock(state, centerX - 2, shrineFloorY, BLOCK.BASALT);
    setBlock(state, centerX + 2, shrineFloorY, BLOCK.BASALT);
    placeTorchPair(state, centerX - 3, centerY - 2, 1);
    placeTorchPair(state, centerX + 3, centerY - 2, 1);

    const altarChestX = centerX;
    const altarChestY = shrineFloorY;
    setBlock(state, altarChestX, altarChestY, BLOCK.CHEST);
    const altarChest = ensureChestAt(state, altarChestX, altarChestY, null);
    clearChestSlots(altarChest);

    state.fireCaves.region = region;
    state.fireCaves.shrine = {
      altarChestX,
      altarChestY,
      rewardChestX: centerX + 4,
      rewardChestY: shrineFloorY,
      activated: false,
      rewardSpawned: false,
    };
  }

  function checkFireShrineActivation(state, tx, ty) {
    const shrine = state.fireCaves && state.fireCaves.shrine;
    if (!shrine || shrine.activated) return false;
    if (tx !== shrine.altarChestX || ty !== shrine.altarChestY) return false;
    const chest = state.chests && state.chests[chestKey(tx, ty)];
    if (!chest || !chestHasItem(chest, Game.items.ITEM.DEEP_DIAMOND, 1)) return false;

    removeItemFromChest(chest, Game.items.ITEM.DEEP_DIAMOND, 1);
    setBlock(state, shrine.rewardChestX, shrine.rewardChestY, BLOCK.CHEST);
    const rewardChest = ensureChestAt(state, shrine.rewardChestX, shrine.rewardChestY, null);
    clearChestSlots(rewardChest);
    rewardChest.slots[0] = { id: Game.items.ITEM.FIRE_CRYSTAL, count: 1, durability: null };
    shrine.activated = true;
    shrine.rewardSpawned = true;
    return true;
  }

  function generateWaterCaves(state) {
    const { WORLD_W } = Game.constants;
    const fireRegion = state.fireCaves && state.fireCaves.region;
    let region = null;
    const minCenterY = Math.max(DWARF_START + 14, UPPER_CAVE_END + 12);
    const maxCenterY = Math.min(DEEP_START - 4, WORLD_H - 32);
    for (let attempt = 0; attempt < 48 && !region; attempt += 1) {
      const centerX = Math.floor(rand(88, WORLD_W - 88));
      const centerY = Math.floor(rand(minCenterY, maxCenterY));
      const radiusX = Math.floor(rand(24, 34));
      const radiusY = Math.floor(rand(9, 14));
      const candidate = {
        x0: centerX - radiusX - 4,
        x1: centerX + radiusX + 4,
        y0: centerY - radiusY - 4,
        y1: centerY + radiusY + 4,
        centerX,
        centerY,
        radiusX,
        radiusY,
      };
      if (candidate.x0 < 10 || candidate.x1 > WORLD_W - 11 || candidate.y0 < 18 || candidate.y1 > WORLD_H - 14) continue;
      if (fireRegion && !(candidate.x1 < fireRegion.x0 - 18 || candidate.x0 > fireRegion.x1 + 18 || candidate.y1 < fireRegion.y0 - 12 || candidate.y0 > fireRegion.y1 + 12)) continue;
      const blocked = state.biomeAt.slice(candidate.x0, candidate.x1 + 1).some((biome) => biome === 'volcano' || biome === 'desert');
      if (blocked) continue;
      region = candidate;
    }

    if (!region) {
      state.waterCaves = null;
      return;
    }

    for (let ty = region.y0; ty <= region.y1; ty += 1) {
      for (let tx = region.x0; tx <= region.x1; tx += 1) {
        const nx = (tx - region.centerX) / region.radiusX;
        const ny = (ty - region.centerY) / region.radiusY;
        const oval = nx * nx + ny * ny;
        if (oval > 1.18) continue;
        if (oval > 0.92) setBlock(state, tx, ty, Math.random() < 0.42 ? BLOCK.DEEPSTONE : BLOCK.STONE);
        else setBlock(state, tx, ty, BLOCK.WATER);
      }
    }

    for (let i = 0; i < 4; i += 1) {
      const lx = Math.floor(rand(region.centerX - region.radiusX + 4, region.centerX + region.radiusX - 4));
      const ly = Math.floor(rand(region.centerY - 2, region.centerY + region.radiusY - 1));
      carveCircle(state, lx, ly, Math.floor(rand(3, 6)), BLOCK.WATER);
    }

    const entranceDir = Math.random() < 0.5 ? -1 : 1;
    const entranceX = region.centerX + entranceDir * (region.radiusX + 1);
    const corridorEndX = clamp(entranceX + entranceDir * Math.floor(rand(16, 26)), 6, WORLD_W - 7);
    const corridorY = region.centerY - Math.floor(region.radiusY * 0.45);
    for (let tx = Math.min(entranceX, corridorEndX); tx <= Math.max(entranceX, corridorEndX); tx += 1) {
      carveRect(state, tx - 1, corridorY - 2, tx + 1, corridorY + 2, BLOCK.AIR);
      setBlock(state, tx, corridorY + 3, BLOCK.STONE);
    }
    for (let tx = entranceX - 2; tx <= entranceX + 2; tx += 1) {
      for (let ty = corridorY - 2; ty <= corridorY + 2; ty += 1) {
        if (getBlock(state, tx, ty) !== BLOCK.AIR) setBlock(state, tx, ty, BLOCK.WATER);
      }
    }

    const frameX0 = region.centerX - 5;
    const frameX1 = region.centerX + 5;
    const frameY0 = region.centerY - 4;
    const frameY1 = region.centerY + 4;
    for (let tx = frameX0; tx <= frameX1; tx += 1) {
      setBlock(state, tx, frameY0, BLOCK.WATER_FRAME);
      setBlock(state, tx, frameY1, BLOCK.WATER_FRAME);
    }
    for (let ty = frameY0; ty <= frameY1; ty += 1) {
      setBlock(state, frameX0, ty, BLOCK.WATER_FRAME);
      setBlock(state, frameX1, ty, BLOCK.WATER_FRAME);
    }
    for (let ty = frameY0 + 1; ty < frameY1; ty += 1) {
      for (let tx = frameX0 + 1; tx < frameX1; tx += 1) setBlock(state, tx, ty, BLOCK.WATER);
    }
    setBlock(state, region.centerX, region.centerY, BLOCK.WATER_CRYSTAL);

    state.waterCaves = {
      region,
      frameX0,
      frameX1,
      frameY0,
      frameY1,
      crystalX: region.centerX,
      crystalY: region.centerY,
      crystalTaken: false,
      krakenSpawned: false,
      krakenDefeated: false,
      warningTimer: 0,
    };
  }

  function generateAirCaves(state) {
    const { WORLD_W } = Game.constants;
    const blockedRegion = state.waterCaves && state.waterCaves.region;
    let region = null;
    for (let attempt = 0; attempt < 48 && !region; attempt += 1) {
      const centerX = Math.floor(rand(96, WORLD_W - 96));
      const centerY = Math.floor(rand(DWARF_START + 4, Math.min(DWARF_END - 8, DEEP_START - 10)));
      const radiusX = Math.floor(rand(22, 32));
      const radiusY = Math.floor(rand(10, 15));
      const candidate = {
        x0: centerX - radiusX - 3,
        x1: centerX + radiusX + 3,
        y0: centerY - radiusY - 3,
        y1: centerY + radiusY + 5,
        centerX,
        centerY,
        radiusX,
        radiusY,
      };
      if (candidate.x0 < 10 || candidate.x1 > WORLD_W - 11 || candidate.y0 < UPPER_CAVE_START + 6 || candidate.y1 > DEEP_START - 4) continue;
      if (blockedRegion && !(candidate.x1 < blockedRegion.x0 - 20 || candidate.x0 > blockedRegion.x1 + 20 || candidate.y1 < blockedRegion.y0 - 8 || candidate.y0 > blockedRegion.y1 + 8)) continue;
      region = candidate;
    }
    if (!region) {
      state.airCaves = null;
      return;
    }

    for (let ty = region.y0; ty <= region.y1; ty += 1) {
      for (let tx = region.x0; tx <= region.x1; tx += 1) {
        const nx = (tx - region.centerX) / region.radiusX;
        const ny = (ty - region.centerY) / region.radiusY;
        const oval = nx * nx + ny * ny;
        if (oval > 1.18) continue;
        if (oval > 0.9) setBlock(state, tx, ty, Math.random() < 0.5 ? BLOCK.STONE : BLOCK.CLOUD);
        else setBlock(state, tx, ty, BLOCK.AIR);
      }
    }

    for (let i = 0; i < 7; i += 1) {
      const platformX = Math.floor(rand(region.x0 + 5, region.x1 - 5));
      const platformY = Math.floor(rand(region.y0 + 5, region.y1 - 4));
      const half = Math.floor(rand(2, 5));
      for (let tx = platformX - half; tx <= platformX + half; tx += 1) {
        const topY = platformY + Math.min(2, Math.abs(tx - platformX));
        setBlock(state, tx, topY, Math.random() < 0.45 ? BLOCK.CLOUD : BLOCK.STONE);
        if (Math.random() < 0.35) setBlock(state, tx, topY + 1, BLOCK.CLOUD);
      }
    }

    const crystalX = region.centerX;
    const crystalY = region.centerY - 3;
    setBlock(state, crystalX, crystalY + 3, BLOCK.CLOUD);
    setBlock(state, crystalX - 1, crystalY + 4, BLOCK.CLOUD);
    setBlock(state, crystalX + 1, crystalY + 4, BLOCK.CLOUD);
    setBlock(state, crystalX, crystalY, BLOCK.AIR_CRYSTAL);

    state.airCaves = {
      region,
      crystalX,
      crystalY,
      crystalTaken: false,
      cleared: false,
      warningTimer: 0,
      entrance: null,
    };
  }

  function stampAirEntrance(state, centerX, baseY) {
    const { WORLD_W } = Game.constants;
    const frame = BLOCK.AIR_ENTRANCE_FRAME;
    const x0 = centerX - 10;
    const x1 = centerX + 10;
    const y0 = baseY - 10;
    const y1 = baseY + 2;
    for (let tx = x0 - 2; tx <= x1 + 2; tx += 1) {
      for (let ty = y0 - 3; ty <= y1 + 3; ty += 1) {
        if (tx < 2 || tx >= WORLD_W - 2 || ty < 2 || ty >= WORLD_H - 2) continue;
        setBlock(state, tx, ty, BLOCK.AIR);
      }
    }
    for (let tx = x0; tx <= x1; tx += 1) {
      setBlock(state, tx, y1, frame);
      if (tx <= x0 + 2 || tx >= x1 - 2) setBlock(state, tx, y0, frame);
    }
    for (let ty = y0; ty <= y1; ty += 1) {
      setBlock(state, x0, ty, frame);
      setBlock(state, x1, ty, frame);
    }
    for (let tx = centerX - 4; tx <= centerX + 4; tx += 1) {
      setBlock(state, tx, y1, BLOCK.AIR);
      setBlock(state, tx, y1 - 1, BLOCK.AIR);
    }
    for (let ty = baseY - 1; ty <= baseY + 1; ty += 1) {
      setBlock(state, x0, ty, BLOCK.AIR);
      setBlock(state, x0 + 1, ty, BLOCK.AIR);
      setBlock(state, x1, ty, BLOCK.AIR);
      setBlock(state, x1 - 1, ty, BLOCK.AIR);
    }
    for (let tx = centerX - 3; tx <= centerX + 3; tx += 1) setBlock(state, tx, baseY - 3, frame);
    for (let ty = baseY - 3; ty <= baseY + 1; ty += 1) {
      setBlock(state, centerX - 3, ty, frame);
      setBlock(state, centerX + 3, ty, frame);
    }
    for (let tx = centerX - 1; tx <= centerX + 1; tx += 1) {
      setBlock(state, tx, baseY - 2, BLOCK.AIR);
      setBlock(state, tx, baseY - 1, BLOCK.AIR);
      setBlock(state, tx, baseY, BLOCK.AIR);
      setBlock(state, tx, baseY + 1, BLOCK.AIR);
    }
    for (let tx = centerX - 6; tx <= centerX + 6; tx += 1) setBlock(state, tx, y1 + 1, BLOCK.CLOUD);
  }

  function spawnAirEntrance(state) {
    const { WORLD_W } = Game.constants;
    if (!state.airCaves || state.activeDimension !== 'overworld') return false;
    if (state.airCaves.entrance && state.airCaves.entrance.spawned) return false;
    const centerX = Math.floor(rand(WORLD_W * 0.62, WORLD_W - 28));
    const baseY = 10;
    stampAirEntrance(state, centerX, baseY);
    if(state.worldMeta.interworld) Game.interworld.shrine(state,centerX,baseY,"sky");
    state.airCaves.entrance = {
      centerX,
      baseY,
      x0: centerX - 10,
      x1: centerX + 10,
      y0: baseY - 10,
      y1: baseY + 2,
      altarX: centerX,
      altarY: baseY - 1,
      discovered: false,
      revealed: false,
      spawned: true,
      guardianSpawned: false,
      guardianDefeated: false,
      crystalPlaced: false,
      portalX: centerX,
      portalY: baseY - 7,
    };
    return true;
  }

  function oreHostMatches(blockId) {
    return blockId === BLOCK.STONE || blockId === BLOCK.BLACKSTONE || blockId === BLOCK.DEEPSTONE;
  }

  function generateCoalOre(state) {
    const { WORLD_W } = Game.constants;
    const veinCount = Math.floor(rand(118, 170));
    for (let i = 0; i < veinCount; i += 1) {
      const tx = Math.floor(rand(8, WORLD_W - 9));
      const band = Math.random() < 0.58 ? 'upper' : Math.random() < 0.8 ? 'dwarf' : 'deep';
      const ty = band === 'upper'
        ? Math.floor(rand(UPPER_CAVE_START - 8, UPPER_CAVE_END + 4))
        : band === 'dwarf'
          ? Math.floor(rand(dwarfStartAt(tx), dwarfEndAt(tx)))
          : Math.floor(rand(deepStartAt(tx) - 1, WORLD_H - 8));
      if (!oreHostMatches(getBlock(state, tx, ty))) continue;
      const nearCave = getBlock(state, tx + 1, ty) === BLOCK.AIR || getBlock(state, tx - 1, ty) === BLOCK.AIR || getBlock(state, tx, ty + 1) === BLOCK.AIR || getBlock(state, tx, ty - 1) === BLOCK.AIR;
      if (!nearCave && Math.random() < 0.72) continue;
      const veinSize = band === 'deep' ? Math.floor(rand(4, 8)) : Math.floor(rand(4, 10));
      let x = tx;
      let y = ty;
      for (let j = 0; j < veinSize; j += 1) {
        if (oreHostMatches(getBlock(state, x, y))) setBlock(state, x, y, BLOCK.COAL_ORE);
        x = clamp(x + Math.floor(rand(-1, 2)), 4, WORLD_W - 5);
        y = clamp(y + Math.floor(rand(-1, 2)), 12, WORLD_H - 6);
      }
    }
  }

  function generateGoldOre(state) {
    const { WORLD_W } = Game.constants;
    const veinCount = Math.floor(rand(72, 112));
    for (let i = 0; i < veinCount; i += 1) {
      const tx = Math.floor(rand(8, WORLD_W - 9));
      const band = Math.random() < 0.16 ? 'upper' : Math.random() < 0.65 ? 'dwarf' : 'deep';
      const ty = band === 'upper'
        ? Math.floor(rand(UPPER_CAVE_START + 2, UPPER_CAVE_END + 2))
        : band === 'dwarf'
          ? Math.floor(rand(dwarfStartAt(tx), dwarfEndAt(tx)))
          : Math.floor(rand(deepStartAt(tx) - 1, WORLD_H - 6));
      if (!oreHostMatches(getBlock(state, tx, ty))) continue;
      const nearCave = getBlock(state, tx + 1, ty) === BLOCK.AIR || getBlock(state, tx - 1, ty) === BLOCK.AIR || getBlock(state, tx, ty + 1) === BLOCK.AIR || getBlock(state, tx, ty - 1) === BLOCK.AIR;
      if (!nearCave && Math.random() < 0.85) continue;
      const veinSize = band === 'deep' ? Math.floor(rand(3, 6)) : Math.floor(rand(3, 7));
      let x = tx;
      let y = ty;
      for (let j = 0; j < veinSize; j += 1) {
        if (oreHostMatches(getBlock(state, x, y))) setBlock(state, x, y, BLOCK.GOLD_ORE);
        x = clamp(x + Math.floor(rand(-1, 2)), 4, WORLD_W - 5);
        y = clamp(y + Math.floor(rand(-1, 2)), 12, WORLD_H - 6);
      }
    }
  }

  function generateIronOre(state) {
    const { WORLD_W } = Game.constants;
    const veinCount = Math.floor(rand(92, 138));
    for (let i = 0; i < veinCount; i += 1) {
      const tx = Math.floor(rand(8, WORLD_W - 9));
      const roll = Math.random();
      const band = roll < 0.34 ? 'upper' : roll < 0.76 ? 'dwarf' : 'deep';
      const ty = band === 'upper'
        ? Math.floor(rand(UPPER_CAVE_START - 2, UPPER_CAVE_END + 5))
        : band === 'dwarf'
          ? Math.floor(rand(dwarfStartAt(tx), dwarfEndAt(tx)))
          : Math.floor(rand(deepStartAt(tx) - 1, WORLD_H - 7));
      if (!oreHostMatches(getBlock(state, tx, ty))) continue;
      const nearCave = getBlock(state, tx + 1, ty) === BLOCK.AIR || getBlock(state, tx - 1, ty) === BLOCK.AIR || getBlock(state, tx, ty + 1) === BLOCK.AIR || getBlock(state, tx, ty - 1) === BLOCK.AIR;
      if (!nearCave && Math.random() < 0.79) continue;
      const veinSize = band === 'deep' ? Math.floor(rand(4, 7)) : Math.floor(rand(4, 9));
      let x = tx;
      let y = ty;
      for (let j = 0; j < veinSize; j += 1) {
        if (oreHostMatches(getBlock(state, x, y))) setBlock(state, x, y, BLOCK.IRON_ORE);
        x = clamp(x + Math.floor(rand(-1, 2)), 4, WORLD_W - 5);
        y = clamp(y + Math.floor(rand(-1, 2)), 12, WORLD_H - 6);
      }
    }
  }

  function countBlockInWorld(state, blockId) {
    const { WORLD_W } = Game.constants;
    let total = 0;
    for (let ty = 0; ty < WORLD_H; ty += 1) {
      for (let tx = 0; tx < WORLD_W; tx += 1) {
        if (state.world[ty][tx] === blockId) total += 1;
      }
    }
    return total;
  }

  function retrofitVolcanoDiamondOre(state, volcanoSegments) {
    for (const segment of volcanoSegments) {
      for (let tx = segment.start; tx <= segment.end; tx += 1) {
        for (let ty = 0; ty < WORLD_H - 1; ty += 1) {
          if (getBlock(state, tx, ty) === BLOCK.DEEPSTONE && Math.random() < (1 / 3)) setBlock(state, tx, ty, BLOCK.DIAMOND_ORE);
        }
      }
    }
  }

  function retrofitWorldFeatures(state) {
    const { WORLD_W } = Game.constants;
    retrofitVillageBackWalls(state);
    retrofitVillageWorkyards(state);
    // This world type is generated with current features from the start.
    // Legacy retrofits must never replace a seasonal player's terrain on reload.
    if (state.worldMeta && ['seasons', 'infinite_village', 'horror', 'christmas'].includes(state.worldMeta.worldType)) return;
    if (!('airCaves' in state)) state.airCaves = null;
    if (!('airGuardian' in state)) state.airGuardian = null;
    const worldType = state.worldMeta && state.worldMeta.worldType ? state.worldMeta.worldType : 'normal';
    if (!state.airCaves && state.activeDimension !== 'fire' && state.activeDimension !== 'water' && worldType !== 'flat') generateAirCaves(state);
    if (state.airCaves && !state.airCaves.crystalTaken && Number.isFinite(state.airCaves.crystalX) && Number.isFinite(state.airCaves.crystalY)) {
      const current = getBlock(state, state.airCaves.crystalX, state.airCaves.crystalY);
      if (current === BLOCK.AIR) setBlock(state, state.airCaves.crystalX, state.airCaves.crystalY, BLOCK.AIR_CRYSTAL);
    }
    const volcanoSegments = [];
    let x = 0;
    while (x < WORLD_W) {
      if (state.biomeAt[x] !== 'volcano') {
        x += 1;
        continue;
      }
      const start = x;
      while (x < WORLD_W && state.biomeAt[x] === 'volcano') x += 1;
      volcanoSegments.push({ start, end: x - 1 });
    }
    if (countBlockInWorld(state, BLOCK.IRON_ORE) === 0) generateIronOre(state);
    if (countBlockInWorld(state, BLOCK.GOLD_ORE) === 0) generateGoldOre(state);
    if (countBlockInWorld(state, BLOCK.DEEP_ORE) === 0) generateDeepOre(state);
    if (countBlockInWorld(state, BLOCK.DIAMOND_ORE) === 0 && volcanoSegments.length > 0) retrofitVolcanoDiamondOre(state, volcanoSegments);
  }

  function generateDeepOre(state) {
    const { WORLD_W } = Game.constants;
    const veinCount = Math.floor(rand(56, 84));
    for (let i = 0; i < veinCount; i += 1) {
      const tx = Math.floor(rand(8, WORLD_W - 9));
      const ty = Math.floor(rand(deepStartAt(tx) + 1, WORLD_H - 6));
      const host = getBlock(state, tx, ty);
      if (host !== BLOCK.DEEPSTONE && host !== BLOCK.BLACKSTONE) continue;
      const nearHeat =
        getBlock(state, tx + 1, ty) === BLOCK.LAVA ||
        getBlock(state, tx - 1, ty) === BLOCK.LAVA ||
        getBlock(state, tx, ty + 1) === BLOCK.LAVA ||
        getBlock(state, tx, ty - 1) === BLOCK.LAVA;
      const nearCave =
        getBlock(state, tx + 1, ty) === BLOCK.AIR ||
        getBlock(state, tx - 1, ty) === BLOCK.AIR ||
        getBlock(state, tx, ty + 1) === BLOCK.AIR ||
        getBlock(state, tx, ty - 1) === BLOCK.AIR;
      if (!nearHeat && !nearCave && Math.random() < 0.82) continue;
      let x = tx;
      let y = ty;
      const veinSize = Math.floor(rand(2, 5));
      for (let j = 0; j < veinSize; j += 1) {
        if (getBlock(state, x, y) === BLOCK.DEEPSTONE || getBlock(state, x, y) === BLOCK.BLACKSTONE) setBlock(state, x, y, BLOCK.DEEP_ORE);
        x = clamp(x + Math.floor(rand(-1, 2)), 4, WORLD_W - 5);
        y = clamp(y + Math.floor(rand(-1, 2)), DEEP_START - 2, WORLD_H - 6);
      }
    }
  }

  function planSurfaceBasins(state, blocked) {
    const { WORLD_W } = Game.constants;
    const centers = [];
    for (let x=12; x<WORLD_W-12; x++) {
      if (['plains','forest'].includes(state.biomeAt[x])) centers.push(x);
    }
    const basins = [];
    if (!centers.length) return basins;
    const modern = state.worldMeta.newGeneration;
    const waterCount = Math.floor(modern ? rand(8,12) : rand(10,16));
    const lavaCount = Math.floor(modern ? rand(2,4) : rand(3,6));
    // Alternate types so even a short stretch of suitable ground can host both.
    for (let i=0; i<waterCount; i++) {
      for (const fluid of i<lavaCount ? [BLOCK.WATER,BLOCK.LAVA] : [BLOCK.WATER]) {
        const water = fluid===BLOCK.WATER;
        for (let attempt=0; attempt<12; attempt++) {
          const center = centers[Math.floor(rand(0,centers.length))];
          const radius = Math.floor(water ? rand(5,11) : rand(4,8));
          const left = center-radius, right = center+radius;
          if (left<=WORLD_W/2+2 && right>=WORLD_W/2-3) continue;
          if (state.biomeAt.slice(left,right+1).some((b,k)=>
            !['plains','forest'].includes(b) || blocked.has(left+k))) continue;
          if (modern) {
            // Reserve room for the shore, and keep hazards away from spawn.
            if (Math.abs(center-WORLD_W/2) < radius+(water ? 14 : 60)) continue;
            if (state.biomeAt.slice(left-3,right+4).some(b=>b!=='plains' && b!=='forest')) continue;
            if (basins.some(b => {
              const gap = Math.max(left-b.right,b.left-right)+1;
              return gap < (b.fluid!==fluid ? 65 : water ? 100 : 360);
            })) continue;
          }
          const ground = state.surfaceAt.slice(left,right+1);
          if (Math.max(...ground)-Math.min(...ground)>3) continue;
          // Y increases downwards. Both banks must rise above the liquid.
          const top = Math.max(ground[0],ground[ground.length-1])+1;
          const depth = Math.floor(water ? rand(3,6) : rand(2,5));
          basins.push({left,right,center,radius,top,depth,fluid});
          const buffer = modern ? (water ? 3 : 5) : 1;
          for (let x=left-buffer;x<=right+buffer;x++) blocked.add(x);
          break;
        }
      }
    }
    return basins;
  }

  function fillSurfaceBasins(state, basins) {
    const natural = new Set([BLOCK.AIR,BLOCK.GRASS,BLOCK.DIRT,BLOCK.STONE,
      BLOCK.COAL_ORE,BLOCK.IRON_ORE,BLOCK.GOLD_ORE]);
    for (const {left,right,center,radius,top,depth,fluid} of basins) {
      // A village or its field may have claimed this site during construction.
      if (state.humanSettlements.villages.some(v =>
        left<=v.bounds.x1+30 && right>=v.bounds.x0-8)) continue;
      if ([state.waterWell,state.firePyramid].some(site =>
        site && left<=site.bounds.x1+5 && right>=site.bounds.x0-5)) continue;
      const bottom = top+depth;
      let clear = true;
      for (let x=left;x<=right && clear;x++) {
        for (let y=Math.min(top-1,state.surfaceAt[x]);y<=bottom+1;y++) {
          if (!natural.has(getBlock(state,x,y))) { clear=false; break; }
        }
      }
      if (!clear) continue;
      if (state.worldMeta.newGeneration && fluid===BLOCK.WATER) {
        // Form a walkable shore before vegetation and beach wildlife are added.
        for (const dir of [-1,1]) {
          const edge = dir<0 ? left : right;
          for (let i=0;i<3;i++) {
            const x=edge+i*dir, old=state.surfaceAt[x];
            const level = i===2 && old<top-1 ? top-2 : top-1;
            if (!natural.has(getBlock(state,x,old))) continue;
            for (let y=old;y<level;y++) setBlock(state,x,y,BLOCK.AIR);
            for (let y=level+1;y<=old;y++) setBlock(state,x,y,BLOCK.DIRT);
            setBlock(state,x,level,BLOCK.GRASS);
            state.surfaceAt[x]=level;
          }
        }
      }
      const bed = fluid===BLOCK.WATER ? BLOCK.DIRT : BLOCK.STONE;
      for (let x=left;x<=right;x++) {
        const bank = x===left || x===right;
        const old = state.surfaceAt[x];
        const curve = 1-((x-center)/radius)**2;
        const floor = bank ? old : top+Math.max(1,Math.round(depth*curve));
        // Seal the entire cross-section, including steps beside deeper columns.
        for (let y=Math.min(old,top);y<=bottom+1;y++) {
          const id = y>=floor ? (bank && y===floor ? BLOCK.GRASS : bed)
            : y>=top ? fluid : BLOCK.AIR;
          setBlock(state,x,y,id);
        }
        state.surfaceAt[x]=floor;
        if (!bank && fluid===BLOCK.WATER) state.biomeAt[x]='lake';
      }
    }
  }

  function reinforceSurfaceLayer(state, surfaceFluidColumns = null) {
    const { WORLD_W } = Game.constants;
    for (let tx = 0; tx < WORLD_W; tx += 1) {
      if (surfaceFluidColumns && (surfaceFluidColumns.has(tx) || surfaceFluidColumns.has(tx - 1) || surfaceFluidColumns.has(tx + 1))) continue;
      const s = state.surfaceAt[tx];
      const biome = state.biomeAt[tx];
      const surfaceBlock = getBlock(state, tx, s);
      if (surfaceBlock === BLOCK.WATER || surfaceBlock === BLOCK.LAVA) continue;
      if (biome === 'mountains') setBlock(state, tx, s, BLOCK.STONE);
      else if (biome === 'snow_plains' || biome === 'snowy_peaks') setBlock(state, tx, s, BLOCK.SNOW);
      else if (biome === 'desert') setBlock(state, tx, s, BLOCK.SAND);
      else if (biome === 'volcano') setBlock(state, tx, s, BLOCK.BLACKSTONE);
      else if (biome === 'sequoia_forest' && Math.random() < 0.34) setBlock(state, tx, s, BLOCK.MOSS);
      else setBlock(state, tx, s, BLOCK.GRASS);
      const filler = biome === 'volcano' ? BLOCK.BLACKSTONE : biome === 'mountains' ? BLOCK.STONE : biome === 'desert' ? BLOCK.SANDSTONE : BLOCK.DIRT;
      for (let ty = s + 1; ty <= Math.min(WORLD_H - 2, s + 2); ty += 1) {
        if (getBlock(state, tx, ty) === BLOCK.AIR) setBlock(state, tx, ty, filler);
      }
    }
  }

  function removeFloatingDebris(state) {
    const { WORLD_W } = Game.constants;
    for (let ty = 6; ty < WORLD_H - 2; ty += 1) {
      for (let tx = 2; tx < WORLD_W - 2; tx += 1) {
        const id = getBlock(state, tx, ty);
        if (!isRockLike(id)) continue;
        if (ty <= state.surfaceAt[tx] + 2) continue;
        const below = getBlock(state, tx, ty + 1);
        if (below !== BLOCK.AIR && below !== BLOCK.WATER && below !== BLOCK.LAVA) continue;
        const supportCount = [getBlock(state, tx - 1, ty), getBlock(state, tx + 1, ty), getBlock(state, tx, ty - 1)].filter(isRockLike).length;
        if (supportCount <= 1) setBlock(state, tx, ty, BLOCK.AIR);
      }
    }
  }

  function carveEntrance(state, centerX, surfaceY, width, depth) {
    const bottomY = Math.min(WORLD_H - 8, surfaceY + depth);
    for (let ty = surfaceY - 1; ty <= bottomY; ty += 1) {
      const progress = (ty - surfaceY + 1) / Math.max(1, depth + 1);
      const halfWidth = Math.max(1, Math.round(width / 2 + Math.sin(progress * Math.PI) * 1.5));
      for (let tx = centerX - halfWidth; tx <= centerX + halfWidth; tx += 1) setBlock(state, tx, ty, BLOCK.AIR);
    }
  }

  function carveCaveEntrances(state, blockedColumns, count) {
    const { WORLD_W } = Game.constants;
    let carved = 0;
    let attempts = 0;
    while (carved < count && attempts < 200) {
      attempts += 1;
      const tx = Math.floor(rand(8, WORLD_W - 9));
      const biome = state.biomeAt[tx];
      if (biome === 'volcano' || blockedColumns.has(tx) || blockedColumns.has(tx - 1) || blockedColumns.has(tx + 1)) continue;
      // A surface entrance must not cut away a permanent snowy summit.
      if (state.biomeAt.slice(tx - 4, tx + 5).includes('snowy_peaks')) continue;
      const surfaceY = state.surfaceAt[tx];
      let caveY = -1;
      for (let ty = surfaceY + 5; ty <= Math.min(UPPER_CAVE_END, surfaceY + 22); ty += 1) {
        if (getBlock(state, tx, ty) === BLOCK.AIR || getBlock(state, tx - 1, ty) === BLOCK.AIR || getBlock(state, tx + 1, ty) === BLOCK.AIR) {
          caveY = ty;
          break;
        }
      }
      if (caveY < 0) continue;
      carveEntrance(state, tx, surfaceY, biome === 'mountains' ? 3 : 2, caveY - surfaceY + 1);
      carved += 1;
    }
  }

  function plantSpruceTree(state, tx, s) {
    const height = Math.floor(rand(5, 8));
    for (let i = 1; i <= height; i += 1) setBlock(state, tx, s - i, BLOCK.SPRUCE_WOOD, 3);
    const topY = s - height;
    for (let yy = -4; yy <= 0; yy += 1) {
      const width = yy <= -3 ? 1 : yy === -2 ? 2 : 3;
      for (let xx = -width; xx <= width; xx += 1) {
        if (Math.abs(xx) === width && width > 1 && Math.random() < 0.2) continue;
        if (getBlock(state, tx + xx, topY + yy) === BLOCK.AIR) setBlock(state, tx + xx, topY + yy, BLOCK.SPRUCE_LEAF);
      }
    }
    if (getBlock(state, tx, topY - 1) === BLOCK.AIR) setBlock(state, tx, topY - 1, BLOCK.SPRUCE_LEAF);
  }

  function canPlantSequoiaAt(state, tx, radius, surfaceFluidColumns) {
    const { WORLD_W } = Game.constants;
    if (tx < radius + 5 || tx >= WORLD_W - radius - 5) return false;
    for (let xx = tx - radius - 2; xx <= tx + radius + 2; xx += 1) {
      if (surfaceFluidColumns.has(xx)) return false;
      if (state.biomeAt[xx] !== 'sequoia_forest') return false;
      if (Math.abs(state.surfaceAt[xx] - state.surfaceAt[tx]) > 2) return false;
      const surfaceBlock = getBlock(state, xx, state.surfaceAt[xx]);
      if (surfaceBlock !== BLOCK.GRASS && surfaceBlock !== BLOCK.MOSS) return false;
    }
    return true;
  }

  function placeSequoiaLeaf(state, tx, ty, chance = 1) {
    if (Math.random() > chance) return;
    if (getBlock(state, tx, ty) === BLOCK.AIR) setBlock(state, tx, ty, BLOCK.SEQUOIA_LEAF);
  }

  function plantSequoiaTree(state, tx, s, radius = 1) {
    const { WORLD_W } = Game.constants;
    const maxHeight = Math.max(16, s - 3);
    const targetHeight = radius >= 2 ? Math.floor(rand(28, 39)) : Math.floor(rand(22, 32));
    const height = clamp(targetHeight, 16, maxHeight);
    const topY = s - height;

    for (let ty = s - 1; ty >= topY; ty -= 1) {
      for (let xx = tx - radius; xx <= tx + radius; xx += 1) {
        setBlock(state, xx, ty, BLOCK.SEQUOIA_WOOD, 3);
      }
    }

    for (const dir of [-1, 1]) {
      const rootLen = Math.floor(rand(radius + 2, radius + 6));
      for (let step = 1; step <= rootLen; step += 1) {
        const rx = tx + dir * (radius + step);
        if (rx < 2 || rx >= WORLD_W - 2 || state.biomeAt[rx] !== 'sequoia_forest') break;
        const rs = state.surfaceAt[rx];
        if (Math.abs(rs - s) > 3) break;
        const ry = rs - 1;
        if (getBlock(state, rx, ry) === BLOCK.AIR || getBlock(state, rx, ry) === BLOCK.GRASS || getBlock(state, rx, ry) === BLOCK.MOSS) {
          setBlock(state, rx, ry, BLOCK.SEQUOIA_WOOD, 3);
        }
      }
    }

    const branchLevels = [
      topY + 2,
      topY + Math.floor(height * 0.28),
      topY + Math.floor(height * 0.46),
      topY + Math.floor(height * 0.64),
    ];
    for (const levelY of branchLevels) {
      const crownRadius = levelY <= topY + 3 ? radius + 5 : radius + 3;
      for (let yy = -2; yy <= 2; yy += 1) {
        const rowRadius = Math.max(1, crownRadius - Math.abs(yy));
        for (let xx = -rowRadius; xx <= rowRadius; xx += 1) {
          const edge = Math.abs(xx) >= rowRadius - 1;
          placeSequoiaLeaf(state, tx + xx, levelY + yy, edge ? 0.58 : 0.92);
        }
      }
      for (const dir of [-1, 1]) {
        const branchLen = Math.floor(rand(radius + 3, radius + 7));
        for (let step = radius + 1; step <= branchLen; step += 1) {
          setBlock(state, tx + dir * step, levelY, BLOCK.SEQUOIA_WOOD, 3);
          placeSequoiaLeaf(state, tx + dir * step, levelY - 1, 0.75);
          placeSequoiaLeaf(state, tx + dir * step, levelY + 1, 0.65);
        }
      }
    }

    for (let yy = -3; yy <= 2; yy += 1) {
      const capRadius = radius + 2 - Math.floor(Math.max(0, yy) / 2);
      for (let xx = -capRadius; xx <= capRadius; xx += 1) {
        if (Math.abs(xx) + Math.abs(yy) > capRadius + 3) continue;
        placeSequoiaLeaf(state, tx + xx, topY + yy, 0.9);
      }
    }
  }

  function placeFallenSequoia(state, tx, dir, length, surfaceFluidColumns) {
    const { WORLD_W } = Game.constants;
    for (let step = 0; step < length; step += 1) {
      const xx = tx + dir * step;
      if (xx < 3 || xx >= WORLD_W - 3 || state.biomeAt[xx] !== 'sequoia_forest' || surfaceFluidColumns.has(xx)) return;
      if (Math.abs(state.surfaceAt[xx] - state.surfaceAt[tx]) > 3) return;
    }
    for (let step = 0; step < length; step += 1) {
      const xx = tx + dir * step;
      const yy = state.surfaceAt[xx] - 1;
      if (getBlock(state, xx, yy) === BLOCK.AIR || getBlock(state, xx, yy) === BLOCK.SEQUOIA_LEAF) setBlock(state, xx, yy, BLOCK.SEQUOIA_WOOD, 3);
      if (step % 5 === 0 && getBlock(state, xx, yy - 1) === BLOCK.AIR) setBlock(state, xx, yy - 1, BLOCK.SEQUOIA_LEAF);
    }
  }

  function decorateSequoiaForest(state, surfaceFluidColumns) {
    const { WORLD_W } = Game.constants;
    let tx = 6;
    while (tx < WORLD_W - 6) {
      if (state.biomeAt[tx] !== 'sequoia_forest') {
        tx += 1;
        continue;
      }
      const start = tx;
      while (tx < WORLD_W - 6 && state.biomeAt[tx] === 'sequoia_forest') tx += 1;
      const end = tx - 1;
      const width = end - start + 1;
      let cursor = start + Math.floor(rand(8, 16));
      while (cursor <= end - 8) {
        const radius = Math.random() < 0.22 && width > 48 ? 2 : 1;
        const s = state.surfaceAt[cursor];
        if (canPlantSequoiaAt(state, cursor, radius, surfaceFluidColumns)) plantSequoiaTree(state, cursor, s, radius);
        cursor += Math.floor(rand(radius >= 2 ? 17 : 12, radius >= 2 ? 25 : 20));
      }
      if (width > 34 && Math.random() < 0.7) {
        const logX = Math.floor(rand(start + 6, end - 12));
        placeFallenSequoia(state, logX, Math.random() < 0.5 ? -1 : 1, Math.floor(rand(9, 18)), surfaceFluidColumns);
      }
    }
  }

  function plantTrees(state, surfaceFluidColumns) {
    const { WORLD_W } = Game.constants;
    function tryPlantOakTreeAt(tx) {
      if (tx < 4 || tx >= WORLD_W - 4 || surfaceFluidColumns.has(tx)) return false;
      const biome = state.biomeAt[tx];
      if (biome !== 'forest' && biome !== 'plains') return false;
      const s = state.surfaceAt[tx];
      const surfaceBlock = getBlock(state, tx, s);
      if (surfaceBlock !== BLOCK.GRASS || getBlock(state, tx, s - 1) !== BLOCK.AIR) return false;
      if (Math.abs(state.surfaceAt[tx - 1] - s) > 1 || Math.abs(state.surfaceAt[tx + 1] - s) > 1) return false;
      const height = Math.floor(rand(3, 6));
      for (let i = 1; i <= height; i += 1) setBlock(state, tx, s - i, BLOCK.WOOD, 3);
      const topY = s - height;
      for (let yy = -2; yy <= 1; yy += 1) {
        for (let xx = -2; xx <= 2; xx += 1) {
          if (Math.abs(xx) + Math.abs(yy) < 4 && getBlock(state, tx + xx, topY + yy) === BLOCK.AIR) setBlock(state, tx + xx, topY + yy, BLOCK.LEAF);
        }
      }
      return true;
    }

    for (let tx = 4; tx < WORLD_W - 4; tx += 1) {
      const biome = state.biomeAt[tx];
      if (Game.natureBiomes?.BIOMES.includes(biome) || biome === 'autumn_forest' || biome === 'cherry_forest' || state.worldMeta.worldType === 'seasons') continue;
      if (biome === 'lake' || biome === 'mountains' || biome === 'snowy_peaks' || biome === 'volcano' || biome === 'desert' || surfaceFluidColumns.has(tx)) continue;
      const vegetation = Game.biomeTransitions?.vegetation(state,tx) || biome;
      const treeChance = vegetation === 'forest' ? 0.22 : vegetation === 'snow_plains' ? 0.045 : 0.01;
      if (Math.random() >= treeChance) continue;
      const s = state.surfaceAt[tx];
      const surfaceBlock = getBlock(state, tx, s);
      const validSurface = biome === 'snow_plains' ? surfaceBlock === BLOCK.SNOW : surfaceBlock === BLOCK.GRASS;
      if (!validSurface || getBlock(state, tx, s - 1) !== BLOCK.AIR) continue;
      if (Math.abs(state.surfaceAt[tx - 1] - s) > (biome === 'snow_plains' ? 1 : 1) || Math.abs(state.surfaceAt[tx + 1] - s) > (biome === 'snow_plains' ? 1 : 1)) continue;
      if (biome === 'snow_plains') {
        plantSpruceTree(state, tx, s);
        continue;
      }
      if (!tryPlantOakTreeAt(tx)) continue;
      if (biome === 'forest') {
        for (const offset of [-3, -2, 2, 3]) {
          if (Math.random() < 0.42) tryPlantOakTreeAt(tx + offset);
        }
      }
    }
    decorateSequoiaForest(state, surfaceFluidColumns);
  }

  function plantDesertFlora(state, surfaceFluidColumns) {
    const { WORLD_W } = Game.constants;
    let cactusCount = 0;
    let bushCount = 0;
    const inFirePyramid = (tx) => !!(state.firePyramid && state.firePyramid.bounds && tx >= state.firePyramid.bounds.x0 - 1 && tx <= state.firePyramid.bounds.x1 + 1);
    function tryPlace(skipVillageBounds) {
      for (let tx = 4; tx < WORLD_W - 4; tx += 1) {
        if (state.biomeAt[tx] !== 'desert' || surfaceFluidColumns.has(tx)) continue;
        if (inFirePyramid(tx)) continue;
        if (!skipVillageBounds && (state.humanSettlements.villages || []).some((village) => tx >= village.bounds.x0 && tx <= village.bounds.x1)) continue;
        const s = state.surfaceAt[tx];
        if (getBlock(state, tx, s) !== BLOCK.SAND || getBlock(state, tx, s - 1) !== BLOCK.AIR) continue;
        if (Math.random() < 0.09 && getBlock(state, tx, s - 2) === BLOCK.AIR && getBlock(state, tx, s - 3) === BLOCK.AIR) {
          const height = Math.random() < 0.34 ? 3 : 2;
          for (let i = 1; i <= height; i += 1) setBlock(state, tx, s - i, BLOCK.CACTUS, 2);
          cactusCount += 1;
        } else if (Math.random() < 0.18) {
          setBlock(state, tx, s - 1, BLOCK.DRY_BUSH);
          bushCount += 1;
        }
      }
    }

    tryPlace(false);

    if (cactusCount === 0 || bushCount === 0) {
      for (const skipVillageBounds of [false, true]) {
        for (let tx = 6; tx < WORLD_W - 6; tx += 1) {
          if (state.biomeAt[tx] !== 'desert' || surfaceFluidColumns.has(tx)) continue;
          if (inFirePyramid(tx)) continue;
          if (!skipVillageBounds && (state.humanSettlements.villages || []).some((village) => tx >= village.bounds.x0 && tx <= village.bounds.x1)) continue;
          const s = state.surfaceAt[tx];
          if (getBlock(state, tx, s) !== BLOCK.SAND) continue;
          if (cactusCount === 0 && getBlock(state, tx, s - 1) === BLOCK.AIR && getBlock(state, tx, s - 2) === BLOCK.AIR) {
            setBlock(state, tx, s - 1, BLOCK.CACTUS, 2);
            setBlock(state, tx, s - 2, BLOCK.CACTUS, 2);
            cactusCount += 1;
          } else if (bushCount === 0 && getBlock(state, tx, s - 1) === BLOCK.AIR) {
            setBlock(state, tx, s - 1, BLOCK.DRY_BUSH);
            bushCount += 1;
          }
          if (cactusCount > 0 && bushCount > 0) return;
        }
      }
    }
  }

  function chooseVillageProfession(type, withFarm = true) {
    const pool = type === 'mountain_village'
      ? MOUNTAIN_PROFESSIONS
      : type === 'desert_village'
        ? DESERT_PROFESSIONS
        : type === 'winter_village'
          ? WINTER_PROFESSIONS
          : PLAINS_PROFESSIONS;
    const choices = withFarm ? pool : pool.filter(id => id !== 'farmer');
    return choices[Math.floor(rand(0, choices.length))];
  }

  function prepareVillageGround(state, x0, x1, baseY, type = 'plains_village') {
    const { WORLD_W } = Game.constants;
    const style = getVillageStyle(type);
    for (let tx = x0; tx <= x1; tx += 1) {
      if (tx < 3 || tx >= WORLD_W - 3) continue;
      state.surfaceAt[tx] = baseY;
      state.biomeAt[tx] = type === 'desert_village' ? 'desert' : type === 'winter_village' ? 'snow_plains' : state.biomeAt[tx];
      state.climateAt[tx] = climateForBiome(state.biomeAt[tx]);
      setBlock(state, tx, baseY, style.surface);
      setBlock(state, tx, baseY + 1, style.subsoil);
      setBlock(state, tx, baseY + 2, style.subsoil);
      setBlock(state, tx, baseY + 3, style.deepSubsoil);
      for (let ty = Math.max(1, baseY - 12); ty < baseY; ty += 1) {
        if (getBlock(state, tx, ty) !== BLOCK.BEDROCK) setBlock(state, tx, ty, BLOCK.AIR);
      }
    }
  }

  function placeVillageChest(state, tx, ty, ownerSettlementId) {
    setBlock(state, tx, ty, BLOCK.CHEST, 2);
    const key = chestKey(tx, ty);
    if (!state.chests[key]) {
      state.chests[key] = createChestState(ownerSettlementId);
      fillChestLoot(state.chests[key]);
    }
  }

  function canHostFirePyramid(state, centerX) {
    const { WORLD_W } = Game.constants;
    if (centerX < 10 || centerX > WORLD_W - 11) return false;
    if ((state.climateAt[centerX] || CLIMATE.TEMPERATE) !== CLIMATE.WARM) return false;
    const biome = state.biomeAt[centerX];
    if (biome !== 'desert') return false;
    const baseY = state.surfaceAt[centerX];
    for (let tx = centerX - 7; tx <= centerX + 7; tx += 1) {
      if ((state.climateAt[tx] || CLIMATE.TEMPERATE) !== CLIMATE.WARM) return false;
      if (state.biomeAt[tx] !== biome) return false;
      if (Math.abs(state.surfaceAt[tx] - baseY) > 3) return false;
      if ((state.humanSettlements.villages || []).some((village) => tx >= village.bounds.x0 - 6 && tx <= village.bounds.x1 + 6)) return false;
    }
    return true;
  }

  function stampFirePyramid(state, centerX) {
    const baseY = state.surfaceAt[centerX];
    const biome = state.biomeAt[centerX];
    const x0 = centerX - 7;
    const x1 = centerX + 7;
    const y0 = baseY - 10;
    const y1 = baseY;

    for (let tx = x0 - 1; tx <= x1 + 1; tx += 1) {
      state.surfaceAt[tx] = baseY;
      setBlock(state, tx, baseY, BLOCK.SAND);
      setBlock(state, tx, baseY + 1, BLOCK.SANDSTONE);
      setBlock(state, tx, baseY + 2, BLOCK.SANDSTONE);
      for (let ty = y0; ty < baseY; ty += 1) {
        if (getBlock(state, tx, ty) !== BLOCK.BEDROCK) setBlock(state, tx, ty, BLOCK.AIR);
      }
      state.biomeAt[tx] = 'desert';
      state.climateAt[tx] = CLIMATE.WARM;
    }

    const set = (dx, dy, block) => setBlock(state, centerX + dx, baseY + dy, block, block === BLOCK.CACTUS ? 2 : undefined);

    for (let dx = -4; dx <= 4; dx += 1) set(dx, 0, BLOCK.BLACKSTONE);
    for (let dx = -3; dx <= 3; dx += 1) set(dx, -1, BLOCK.BLACKSTONE);
    for (let dx = -2; dx <= 2; dx += 1) set(dx, -2, BLOCK.BLACKSTONE);
    set(0, -2, BLOCK.LAVA);

    for (let y = -1; y >= -8; y -= 1) {
      set(-6, y, BLOCK.CACTUS);
      set(6, y, BLOCK.CACTUS);
    }

    set(-5, -1, BLOCK.TORCH);
    set(5, -1, BLOCK.TORCH);

    for (let dx = -7; dx <= -5; dx += 1) set(dx, -5, BLOCK.BLACKSTONE);
    for (let dx = -6; dx <= -4; dx += 1) set(dx, -6, BLOCK.BLACKSTONE);
    for (let dx = -6; dx <= -5; dx += 1) set(dx, -7, BLOCK.BLACKSTONE);
    set(-5, -8, BLOCK.DRY_BUSH);

    for (let dx = 5; dx <= 7; dx += 1) set(dx, -5, BLOCK.BLACKSTONE);
    for (let dx = 4; dx <= 6; dx += 1) set(dx, -6, BLOCK.BLACKSTONE);
    for (let dx = 5; dx <= 6; dx += 1) set(dx, -7, BLOCK.BLACKSTONE);
    set(5, -8, BLOCK.DRY_BUSH);

    set(-1, -6, BLOCK.BLACKSTONE);
    set(0, -6, BLOCK.BLACKSTONE);
    set(1, -6, BLOCK.BLACKSTONE);
    set(0, -7, BLOCK.BLACKSTONE);
    set(0, -8, BLOCK.CACTUS);
    set(0, -9, BLOCK.CACTUS);
    set(0, -10, BLOCK.CACTUS);

    state.firePyramid = {
      centerX,
      baseY,
      bounds: { x0, x1, y0, y1 },
      climate: CLIMATE.WARM,
      biome,
      name: 'Пирамида огня',
      lavaX: centerX,
      lavaY: baseY - 2,
      ritual: {
        active: false,
        phase: 'idle',
        timer: 0,
        clearedToY: baseY - 2,
        noonTriggered: false,
        completed: false,
        bossSpawned: false,
        portalCreated: false,
      },
    };
  }

  function generateFirePyramid(state) {
    const { WORLD_W } = Game.constants;
    state.firePyramid = null;
    const candidates = [];
    for (let tx = 10; tx < WORLD_W - 10; tx += 1) {
      if (!canHostFirePyramid(state, tx)) continue;
      let score = 0;
      const baseY = state.surfaceAt[tx];
      for (let xx = tx - 7; xx <= tx + 7; xx += 1) score += Math.abs(state.surfaceAt[xx] - baseY);
      candidates.push({ tx, score });
    }
    if (candidates.length > 0) {
      candidates.sort((a, b) => a.score - b.score);
      const topPool = candidates.slice(0, Math.min(6, candidates.length));
      const chosen = topPool[Math.floor(rand(0, topPool.length))];
      stampFirePyramid(state, chosen.tx);
      return;
    }

    const desertSegments = findBiomeSegments(state, 'desert')
      .filter((segment) => segment.end - segment.start >= 18)
      .sort((a, b) => (b.end - b.start) - (a.end - a.start));
    if (desertSegments.length === 0) return;

    for (const segment of desertSegments) {
      const minX = Math.max(10, segment.start + 7);
      const maxX = Math.min(WORLD_W - 11, segment.end - 7);
      if (minX > maxX) continue;
      const fallback = [];
      for (let tx = minX; tx <= maxX; tx += 1) {
        if ((state.climateAt[tx] || CLIMATE.TEMPERATE) !== CLIMATE.WARM) continue;
        if ((state.humanSettlements.villages || []).some((village) => tx >= village.bounds.x0 - 10 && tx <= village.bounds.x1 + 10)) continue;
        let score = 0;
        const baseY = state.surfaceAt[tx];
        for (let xx = tx - 7; xx <= tx + 7; xx += 1) score += Math.abs(state.surfaceAt[xx] - baseY);
        fallback.push({ tx, score });
      }
      if (!fallback.length) continue;
      fallback.sort((a, b) => a.score - b.score);
      stampFirePyramid(state, fallback[0].tx);
      return;
    }

    stampFirePyramid(state, clamp(desertSegments[0].center, 10, WORLD_W - 11));
  }

  function canHostWaterWell(state, centerX) {
    const { WORLD_W } = Game.constants;
    if (centerX < 12 || centerX > WORLD_W - 13) return false;
    if (state.biomeAt[centerX] !== 'snow_plains') return false;
    const baseY = state.surfaceAt[centerX];
    for (let tx = centerX - 8; tx <= centerX + 8; tx += 1) {
      if (state.biomeAt[tx] !== 'snow_plains') return false;
      if (Math.abs(state.surfaceAt[tx] - baseY) > 2) return false;
      if ((state.humanSettlements.villages || []).some((village) => tx >= village.bounds.x0 - 8 && tx <= village.bounds.x1 + 8)) return false;
    }
    return true;
  }

  function stampWaterWell(state, centerX) {
    const baseY = state.surfaceAt[centerX];
    const x0 = centerX - 8;
    const x1 = centerX + 8;
    const y0 = baseY - 10;
    const y1 = baseY;
    for (let tx = x0 - 1; tx <= x1 + 1; tx += 1) {
      state.surfaceAt[tx] = baseY;
      setBlock(state, tx, baseY, BLOCK.SNOW);
      setBlock(state, tx, baseY + 1, BLOCK.DIRT);
      setBlock(state, tx, baseY + 2, BLOCK.STONE);
      for (let ty = y0; ty < baseY; ty += 1) {
        if (getBlock(state, tx, ty) !== BLOCK.BEDROCK) setBlock(state, tx, ty, BLOCK.AIR);
      }
      state.biomeAt[tx] = 'snow_plains';
      state.climateAt[tx] = CLIMATE.COLD;
    }

    const set = (dx, dy, block) => setBlock(state, centerX + dx, baseY + dy, block);
    const frame = BLOCK.WATER_FRAME;

    for (let dx = -5; dx <= 5; dx += 1) set(dx, -7, frame);
    for (let dy = -7; dy <= -5; dy += 1) {
      set(-5, dy, frame);
      set(5, dy, frame);
    }

    for (let dx = -7; dx <= -3; dx += 1) set(dx, -2, frame);
    for (let dx = 3; dx <= 7; dx += 1) set(dx, -2, frame);
    for (let dx = -4; dx <= 4; dx += 1) set(dx, 0, frame);
    for (let dy = -2; dy <= -1; dy += 1) {
      set(-4, dy, frame);
      set(4, dy, frame);
    }
    for (let dx = -3; dx <= 3; dx += 1) {
      for (let dy = -2; dy <= -1; dy += 1) set(dx, dy, BLOCK.WATER);
    }

    if(state.worldMeta.interworld) Game.interworld.shrine(state,centerX,baseY,"well");
    state.waterWell = {
      centerX,
      baseY,
      bounds: { x0, x1, y0, y1 },
      waterX0: centerX - 3,
      waterX1: centerX + 3,
      waterY0: baseY - 2,
      waterY1: baseY - 1,
      ritual: {
        active: false,
        phase: 'idle',
        timer: 0,
        completed: false,
        portalCreated: false,
      },
      portalX: centerX,
      portalY: baseY - 1,
      name: 'Водный колодец',
    };
  }

  function generateWaterWell(state) {
    const { WORLD_W } = Game.constants;
    state.waterWell = null;
    if (state.worldMeta?.worldType === 'infinite_village') return;
    const candidates = [];
    for (let tx = 12; tx < WORLD_W - 12; tx += 1) {
      if (!canHostWaterWell(state, tx)) continue;
      let score = 0;
      const baseY = state.surfaceAt[tx];
      for (let xx = tx - 8; xx <= tx + 8; xx += 1) score += Math.abs(state.surfaceAt[xx] - baseY);
      candidates.push({ tx, score });
    }
    if (candidates.length > 0) {
      candidates.sort((a, b) => a.score - b.score);
      const topPool = candidates.slice(0, Math.min(5, candidates.length));
      const chosen = topPool[Math.floor(rand(0, topPool.length))];
      stampWaterWell(state, chosen.tx);
      return;
    }

    const snowSegments = findBiomeSegments(state, 'snow_plains')
      .filter((segment) => segment.end - segment.start >= 18)
      .sort((a, b) => (b.end - b.start) - (a.end - a.start));
    if (snowSegments.length === 0) return;

    for (const segment of snowSegments) {
      const minX = Math.max(12, segment.start + 8);
      const maxX = Math.min(WORLD_W - 13, segment.end - 8);
      if (minX > maxX) continue;
      const fallbackX = Math.floor((minX + maxX) / 2);
      const baseY = state.surfaceAt[fallbackX];
      for (let tx = fallbackX - 8; tx <= fallbackX + 8; tx += 1) state.surfaceAt[tx] = baseY;
      stampWaterWell(state, fallbackX);
      return;
    }
  }

  function spawnVillageSheep(state, tx, groundY, dir = 1) {
    if (state._spawnQueue) {
      state._spawnQueue.push(()=>spawnVillageSheep(state,tx,groundY,dir));
      return;
    }
    const animal = {
      x: tx * TILE + 2,
      y: (groundY - 1) * TILE,
      w: 12,
      h: 10,
      vx: 0,
      vy: 0,
      onGround: false,
      hp: 3,
      dir,
      state: 'idle',
      stateTimer: 1.6,
      grazing: true,
      walkMin: 6,
      walkMax: 10,
      moveSpeed: 18,
      panicSpeed: 54,
      targetVx: 0,
      hopCd: 0,
      obstacleTimer: 0,
      clickCd: 0,
      edgeCooldown: 0,
      commitTimer: 0,
      stuckTimer: 0,
      turnLockTimer: 0,
      breath: 3.5,
      inWater: false,
      underwater: false,
      lavaDamageTimer: 0,
    };
    state.animals.push(animal);
  }

  // Reserve plots and navigation first. Build after vegetation and caves so
  // later terrain passes cannot put flowers in rooms or cut through a floor.
  function planTower(state, village, x, groundY, inward) {
    const baseNode = addHumanNode(state, village.id, 'tower_base', x, groundY - 1);
    const topNode = addHumanNode(state, village.id, 'tower_top', x, groundY - 11);
    addHumanEdge(state, baseNode, topNode, 'ladder');
    const guard = planHouse(state, village, x + inward * 4, groundY, 'guard', inward);
    guard.house.towerNodeId = topNode.id;
    guard.house.towerX = x;
    addHumanEdge(state, guard.houseNode, baseNode, 'walk');
    village.towers.push({ x, groundY, doorX: x + inward * 10, doorY: groundY - 1,
      doorXs: [guard.house.x0, guard.house.x1], baseNodeId: baseNode.id, topNodeId: topNode.id });
    return { baseNode, topNode };
  }

  function planHouse(state, village, x, groundY, profession, inward = 0) {
    const role = inward ? 'guard' : 'villager';
    const halfW = inward || profession === 'smith' ? 6 : profession === 'merchant' ? 5 : 4;
    const bedX = inward ? x + inward * 2 : x - 2;
    const houseNode = addHumanNode(state, village.id, 'house', bedX, groundY - 1, { profession, role });
    const workX = profession === 'smith' ? x + 3 : x + halfW - 1;
    const workNode = addHumanNode(state, village.id, 'work', workX, groundY - 1, { profession });
    addHumanEdge(state, houseNode, workNode, 'walk');
    const house = {
      id: `${village.id}-house-${village.houses.length}`, x, x0: x-halfW, x1: x+halfW, halfW,
      y: groundY-1, groundY, height: 5, spawnX: bedX, spawnY: groundY-1, bedX, bedY: groundY-1,
      nodeId: houseNode.id, workNodeId: workNode.id, residentId: null, respawnTimer: 0,
      profession, role, inward, leftDoorX: x-halfW, rightDoorX: x+halfW, doorY: groundY-1,
      backWallsVersion: 1, workyardLayersVersion: 1, workyardOreLayersVersion: 1,
    };
    village.houses.push(house);
    return { houseNode, workNode, house };
  }

  function constructHouse(state, village, house) {
    const { x, x0, x1, groundY: y, profession, inward, towerX, bedX } = house;
    const B = BLOCK;
    const style = getVillageStyle(village.type);
    const timber = village.type === 'winter_village' ? B.SPRUCE_WOOD : B.WOOD;
    const smith = profession === 'smith';
    const wall = inward ? style.tower : smith || profession === 'mason' ? B.STONE
      : profession === 'miner' ? B.DEEPSTONE : timber;
    const rear = inward || smith ? wall : village.type === 'desert_village' ? B.SANDSTONE : B.PLANK;
    const put = (tx, h, id, layer = 1) => setBlock(state, tx, y-h, id, layer);
    const line = (left, right, h, id) => {
      for (let tx=left; tx<=right; tx++) put(tx,h,id);
    };
    line(x0,x1,0,B.PLANK);
    for (const tx of [x0,x1]) {
      placeDoor(state, tx, y-1, { ownerSettlementId: village.id, tower: !!inward, open: true, height: 2 });
      for (let h=3; h<=4; h++) put(tx,h,wall);
    }
    put(bedX,1,B.PILLOW,2);
    if (inward) {
      // Mirror the same tower and attached room at the two ends of the road.
      const at = dx => towerX + inward * dx;
      for (let dx=2; dx<=10; dx++) put(at(dx),5,wall);
      for (const dx of [-2,2]) {
        for (let h=3; h<=11; h++) put(at(dx),h,wall);
        put(at(dx),12,B.TORCH);
      }
      for (let h=1; h<=10; h++) {
        put(towerX,h,B.LADDER);
        for (const dx of [-1,1]) put(at(dx),h,wall,h===10 ? 1 : 2);
      }
    } else {
      placeVillageChest(state,smith ? x-4 : x+2,y-1,village.id);
      if (smith) {
        line(x0-1,x+1,5,B.BLACKSTONE);
        line(x0,x,6,B.BLACKSTONE);
        line(x+1,x1,4,B.BLACKSTONE);
        for (let h=1; h<=3; h++) put(x+1,h,B.PILLAR,2);
        for (const tx of [x+3,x+4]) {
          put(tx,1,B.FURNACE,2);
          Game.furnaceSystem.ensureFurnaceAt(state,tx,y-1);
          for (let h=5; h<=7; h++) put(tx,h,B.BLACKSTONE);
        }
        put(x+5,3,B.TORCH);
      } else if (profession === 'farmer' || profession === 'lumber') {
        const roof = profession === 'farmer' ? B.HAY_BALE : timber;
        line(x0-1,x1+1,5,roof);
        for (let h=6; h<=9; h++) {
          const r = 10-h;
          for (let dx=-r; dx<=r; dx++) {
            const edge = Math.abs(dx)>=r-1 || h===9;
            if (profession !== 'farmer' || dx !== 1 || h !== 6) put(x+dx,h,edge ? roof : B.PLANK,edge ? 1 : 2);
          }
        }
        if (profession === 'farmer') {
          for (let h=1; h<=7; h++) {
            setBlock(state,x,y-h,B.AIR);
            put(x,h,B.LADDER);
          }
          placeVillageChest(state,x+1,y-6,village.id);
        } else {
          for (const dx of [0,1]) put(x+dx,1,timber,2);
        }
      } else if (profession === 'merchant') {
        for (let tx=x0-1; tx<=x1+1; tx++) put(tx,5,tx%2 ? B.HAY_BALE : B.SANDSTONE);
        line(x0,x1,6,timber);
        placeVillageChest(state,x+3,y-1,village.id);
        for (const dx of [-1,0,1]) put(x+dx,1,B.PLANK,2);
      } else if (profession === 'shepherd') {
        line(x0-1,x1+1,5,timber);
        line(x0+1,x1-1,6,B.HAY_BALE);
        spawnVillageSheep(state,x1+1,y,1);
        spawnVillageSheep(state,x1+2,y,-1);
      } else if (profession === 'miner') {
        line(x0,x1,5,B.DEEPSTONE);
        line(x0+1,x1-1,6,B.BLACKSTONE);
        line(x-1,x+1,7,B.DEEPSTONE);
        put(x,1,B.COAL_ORE,2);
        put(x+1,1,B.GOLD_ORE,2);
      } else {
        line(x0-1,x1+1,5,B.STONE);
        for (let tx=x0; tx<=x1; tx+=2) put(tx,6,B.STONE);
        put(x,1,B.STONE,2);
        put(x+1,1,B.DEEPSTONE,2);
      }
    }
    for (let tx=x0+1; tx<x1; tx++) {
      if (smith && tx>x) continue;
      for (let h=1; h<=4; h++) {
        if (getBlock(state,tx,y-h)===B.AIR) put(tx,h,rear,2);
      }
    }
    // Mount interior lights only after the rear wall is in place.
    const lights = inward ? [towerX + inward*3, towerX + inward*9] : [x0+1, smith ? x : x1-1];
    for (const tx of lights) put(tx,4,B.TORCH);
  }

  function constructVillages(state) {
    for (const village of state.humanSettlements.villages) {
      const {x0,x1} = village.bounds;
      const plots = [...village.houses].sort((a,b) => a.x0-b.x0);
      for (let i=1; i<plots.length; i++) {
        if (plots[i].x0 - plots[i-1].x1 < 3) throw new Error('Overlapping village plots');
      }
      const y = village.towers[0].groundY;
      prepareVillageGround(state,x0,x1,y,village.type);
      for (let tx=x0; tx<=x1; tx++) {
        if (Game.layers.at(state,tx,y)!==1) setBlock(state,tx,y,BLOCK.AIR);
        setBlock(state,tx,y,BLOCK.PATH,1);
      }
      for (const house of village.houses) {
        constructHouse(state,village,house);
        if (house.profession !== 'farmer') continue;
        const field = (village.fields || [village.field]).filter(Boolean)
          .sort((a,b) => Math.abs(a.x-house.x)-Math.abs(b.x-house.x))[0];
        if (!field) continue;
        // Work from the near bank, never route villagers across an irrigation channel.
        const side = field.x > house.x ? 1 : -1;
        const edge = side === 1 ? field.x : field.x+field.width-1;
        const work = state.humanSettlements.nodes.find(n => n.id === house.workNodeId);
        work.x = edge;
        house.fieldSide = side;
        for (let tx=side===1 ? x1+1 : x0-1; (edge-tx)*side>0; tx+=side) {
          setBlock(state,tx,y,BLOCK.PATH);
          setBlock(state,tx,y-1,BLOCK.AIR);
          setBlock(state,tx,y-2,BLOCK.AIR);
        }
      }
      for (const tx of village.entrances || []) {
        setBlock(state,tx,y-1,BLOCK.LADDER);
        for (let ty=y+1; ty<=53; ty++) setBlock(state,tx,ty,BLOCK.LADDER);
      }
      // A horizontal two-cell clearance is sufficient for every human route.
      for (let tx=x0; tx<=x1; tx++) {
        for (const ty of [y-1,y-2]) {
          const id = getBlock(state,tx,ty,1);
          if (id!==BLOCK.DOOR && Game.world.blockSolid(id)) setBlock(state,tx,ty,BLOCK.AIR);
        }
      }
    }
  }

  function retrofitVillageWorkyards(state) {
    const villages = state.humanSettlements?.villages || [];
    const nodes = new Map((state.humanSettlements?.nodes || []).map(node => [node.id, node]));
    const inBuilding = (x, y) => villages.some(village =>
      (village.houses || []).some(h => x >= h.x0 && x <= h.x1 && y >= h.groundY - h.height - 1 && y <= h.groundY)
      || (village.towers || []).some(t => x >= t.x - 2 && x <= t.x + 2 && y >= t.groundY - 10 && y <= t.groundY));
    state.blockLayers ||= {};
    for (const village of villages) for (const house of village.houses || []) {
      const fixOrePiles = house.profession === 'miner' && house.workyardOreLayersVersion !== 1;
      if (house.workyardLayersVersion === 1 && !fixOrePiles) continue;
      const node = nodes.get(house.workNodeId);
      if (!node || !Number.isFinite(house.x) || !Number.isFinite(house.groundY)) continue;
      const side = Math.sign(node.x - house.x);
      const x = side < 0 ? house.x0 - 5 : house.x1 + 5;
      const y = house.groundY - 1;
      const wood = village.type === 'winter_village' ? BLOCK.SPRUCE_WOOD : BLOCK.WOOD;
      let piles = [];
      if (house.profession === 'lumber') piles = [[-1, wood], [0, wood], [1, BLOCK.PLANK]];
      else if (house.profession === 'mason') piles = [[-1, BLOCK.STONE], [0, BLOCK.DEEPSTONE], [2, BLOCK.STONE]];
      else if (house.profession === 'miner') piles = [[1, BLOCK.COAL_ORE], [2, BLOCK.GOLD_ORE]];
      else if (house.profession === 'merchant') piles = [[0, village.type === 'desert_village' ? BLOCK.SANDSTONE : BLOCK.PLANK]];
      else if (!['farmer', 'shepherd'].includes(house.profession)) {
        if (village.type === 'desert_village') piles = [[-1, BLOCK.SANDSTONE], [0, BLOCK.CACTUS]];
        else if (village.type === 'winter_village') piles = [[-1, BLOCK.SPRUCE_WOOD], [0, BLOCK.PLANK]];
      }
      for (const [dx, id] of piles) {
        const tx = x + dx;
        // Ore piles are decoration even where their workyard overlaps a tower.
        // Limit the repair to the two recorded pile positions, not nearby ore.
        const inside = inBuilding(tx, y);
        const needsRepair = inside ? fixOrePiles : house.workyardLayersVersion !== 1;
        if (needsRepair && getBlock(state, tx, y, null) === id) state.blockLayers[`${tx},${y}`] = 2;
      }
      house.workyardLayersVersion = 1;
      if (house.profession === 'miner') house.workyardOreLayersVersion = 1;
    }
  }

  function retrofitVillageBackWalls(state) {
    const { WORLD_W } = Game.constants;
    for (const village of state.humanSettlements?.villages || []) {
      const material = village.type === 'desert_village' ? BLOCK.SANDSTONE : BLOCK.PLANK;
      for (const house of village.houses || []) {
        if (house.backWallsVersion === 1) continue;
        const { x0, x1, groundY, height } = house;
        if (![x0, x1, groundY, height].every(Number.isFinite)) continue;
        for (let ty = Math.max(0, groundY - height + 1); ty < Math.min(WORLD_H, groundY); ty++) {
          for (let tx = Math.max(0, x0 + 1); tx < Math.min(WORLD_W, x1); tx++) {
            // Layers 1–3 share a cell: keep furnishings and player-built blocks.
            if (getBlock(state, tx, ty, null) === BLOCK.AIR) setBlock(state, tx, ty, material, 2);
          }
        }
        house.backWallsVersion = 1;
      }
    }
  }

  function findBiomeSegments(state, biome) {
    const { WORLD_W } = Game.constants;
    const segments = [];
    let x = 0;
    while (x < WORLD_W) {
      if (state.biomeAt[x] !== biome) {
        x += 1;
        continue;
      }
      const start = x;
      while (x < WORLD_W && state.biomeAt[x] === biome) x += 1;
      segments.push({ start, end: x - 1, center: Math.floor((start + x - 1) / 2) });
    }
    return segments;
  }

  function generateHumanVillage(state, segment, type, index, plan) {
    const { WORLD_W } = Game.constants;
    const village = {
      id: `human-village-${index}`,
      type,
      centerX: segment.center,
      alertLevel: 0,
      alertTimer: 0,
      palette: VILLAGER_PALETTES[index % VILLAGER_PALETTES.length],
      houses: [],
      towers: [],
      bounds: { x0: segment.center, x1: segment.center, y0: 0, y1: 0 },
    };
    const segmentWidth = segment.end - segment.start + 1;
    const desiredCount = type === 'mountain_village' ? Math.floor(rand(6, 9)) : type === 'desert_village' ? Math.floor(rand(7, 10)) : type === 'winter_village' ? Math.floor(rand(7, 10)) : Math.floor(rand(8, 11));
    const spacing = type === 'mountain_village' ? 16 : type === 'desert_village' ? 16 : type === 'winter_village' ? 16 : 15;
    const minCount = type === 'mountain_village' ? 4 : type === 'desert_village' ? 5 : type === 'winter_village' ? 5 : 6;
    const maxCount = Math.max(minCount, Math.floor((segmentWidth - (type === 'mountain_village' ? 62 : 32)) / spacing) + 1);
    const houseCount = Math.max(minCount, Math.min(desiredCount, maxCount));
    const totalWidth = (houseCount - 1) * spacing;
    // Reserve the village and its field together, including at world edges.
    // Keep neighbouring villages out of that footprint before placing any blocks.
    const preferredStart = segment.center - Math.floor(totalWidth / 2);
    const candidates = [];
    for (let candidate = 23; candidate + totalWidth + 42 < WORLD_W - 2; candidate++) {
      const center = candidate + Math.floor(totalWidth / 2);
      if (center < segment.start || center > segment.end) continue;
      const x0 = candidate - 20, x1 = candidate + totalWidth + 42;
      if (type === 'mountain_village' && (x0 < segment.start || x1 > segment.end)) continue;
      if (state.humanSettlements.villages.some(v => x0 <= v.field.x + v.field.width + 1 && x1 >= v.bounds.x0)) continue;
      candidates.push(candidate);
    }
    if (!candidates.length) return;
    candidates.sort((a,b) => Math.abs(a-preferredStart)-Math.abs(b-preferredStart));
    if (plan) {
      plan.villages.push(() => {
        const start = candidates.find(x => plan.free(x-28,x+totalWidth+50));
        if (start==null) return;
        const y = state.surfaceAt[start+Math.floor(totalWidth/2)];
        const left = start-20, right = start+totalWidth+20;
        plan.reserve(left-8,right+30,()=>build(start));
        plan.approach(left,-1,y,8);
        plan.approach(right,1,y,2);
        // Beyond the far bank of the village field.
        plan.approach(right+21,1,y,8);
      });
      return;
    }
    const startX = candidates[0];
    const well = state.waterWell && state.waterWell.bounds;
    // The well owns its terrain first. Cancel the whole planned village,
    // including its reserved field, before placing houses or NPC metadata.
    if (well && startX - 20 <= well.x1 + 1 && startX + totalWidth + 42 >= well.x0 - 1) return;
    build(startX);

    function build(startX) {
      village.centerX = startX + Math.floor(totalWidth / 2);
      const groundY = state.surfaceAt[village.centerX];
      const centerNodes = [];
      const roadX0 = startX - 12;
      const roadX1 = startX + totalWidth + 12;

      prepareVillageGround(state, roadX0 - 8, roadX1 + 8, groundY, type);
      for (let i = 0; i < houseCount; i += 1) {
        const x = startX + i * spacing;
        const roadNode = addHumanNode(state, village.id, 'center', x, groundY - 1);
        centerNodes.push(roadNode);
        if (i > 0) addHumanEdge(state, centerNodes[i - 1], roadNode, 'walk');
      }

      const leftTower = planTower(state, village, roadX0 - 6, groundY, 1);
      const rightTower = planTower(state, village, roadX1 + 6, groundY, -1);
      addHumanEdge(state, leftTower.baseNode, centerNodes[0], 'walk');
      addHumanEdge(state, centerNodes[centerNodes.length - 1], rightTower.baseNode, 'walk');

      for (let i = 0; i < houseCount; i += 1) {
        const x = startX + i * spacing;
        const profession = i === houseCount-1 ? 'farmer' : i === 1 ? 'smith' : chooseVillageProfession(village.type);
        const { houseNode, workNode, house } = planHouse(state, village, x, groundY, profession);
        addHumanEdge(state, houseNode, centerNodes[i], 'walk');
        addHumanEdge(state, workNode, centerNodes[i], 'walk');
      }

      village.bounds = { x0: roadX0 - 8, x1: roadX1 + 8, y0: groundY - 12, y1: groundY + 3 };
      const fieldX = village.bounds.x1 + 3, fieldWidth = 18;
      prepareVillageGround(state, fieldX - 1, fieldX + fieldWidth, groundY, type);
      for (let x = fieldX - 1; x <= fieldX + fieldWidth; x++) {
        // This plot belongs to the new settlement, even if the old terrain was a lake.
        state.biomeAt[x] = type === 'mountain_village' ? 'mountains' : 'field';
        for (let y = 0; y < groundY; y++) setBlock(state,x,y,BLOCK.AIR);
      }
      const channel = type === 'winter_village' ? BLOCK.SNOW : type === 'desert_village' ? BLOCK.AIR : BLOCK.WATER;
      if (Game.farming.createField(state,fieldX,groundY,fieldWidth,channel)) {
        village.field = {x:fieldX,y:groundY,width:fieldWidth};
        if (type === 'mountain_village') for (let x=fieldX;x<fieldX+fieldWidth;x++) state.biomeAt[x]='mountains';
      }
      state.humanSettlements.villages.push(village);
    }
  }

  function generateVillages(state, plan) {
    state.humanSettlements = { villages: [], nodes: [], edges: [] };
    const plains = [...findBiomeSegments(state, 'plains'), ...findBiomeSegments(state, 'field')].filter((segment) => segment.end - segment.start >= 120);
    const snowPlains = findBiomeSegments(state, 'snow_plains').filter((segment) => segment.end - segment.start >= 96);
    const mountains = Game.mountains.valleys(state);
    const deserts = findBiomeSegments(state, 'desert').filter((segment) => segment.end - segment.start >= 72);
    let index = 0;
    plains.sort((a, b) => (b.end - b.start) - (a.end - a.start));
    if (plains[0]) generateHumanVillage(state, plains[0], 'plains_village', index++, plan);
    snowPlains.sort((a, b) => (b.end - b.start) - (a.end - a.start));
    if (snowPlains[0]) generateHumanVillage(state, snowPlains[0], 'winter_village', index++, plan);
    mountains.sort((a, b) => (b.end - b.start) - (a.end - a.start));
    if (mountains[0]) generateHumanVillage(state, mountains[0], 'mountain_village', index++, plan);
    deserts.sort((a, b) => (b.end - b.start) - (a.end - a.start));
    if (deserts[0]) generateHumanVillage(state, deserts[0], 'desert_village', index++, plan);
    if (plains[1]) generateHumanVillage(state, plains[1], 'plains_village', index++, plan);
  }

  function applySingleBiomeSurface(state, biome) {
    const { WORLD_W } = Game.constants;
    const climate = climateForBiome(biome);
    let prev = SURFACE_BASE;
    const mountainRidges = [];
    const volcanoCones = [];
    if (biome === 'mountains') {
      let cursor = Math.floor(rand(24, 42));
      while (cursor < WORLD_W - 24) {
        mountainRidges.push({
          center: cursor + Math.floor(rand(-8, 9)),
          width: Math.floor(rand(26, 58)),
          lift: rand(7, 15),
        });
        cursor += Math.floor(rand(36, 74));
      }
    }
    if (biome === 'volcano') {
      let cursor = Math.floor(rand(26, 48));
      while (cursor < WORLD_W - 26) {
        volcanoCones.push({
          center: cursor + Math.floor(rand(-6, 7)),
          width: Math.floor(rand(18, 34)),
          lift: rand(6, 11),
          crater: Math.random() < 0.58,
          lava: Math.random() < 0.45,
        });
        cursor += Math.floor(rand(40, 78));
      }
    }
    for (let x = 0; x < WORLD_W; x += 1) {
      let target = biome === 'field' || biome === 'plains' || biome === 'desert' || biome === 'snow_plains'
        ? SURFACE_BASE + rand(-0.6, 0.6)
        : SURFACE_BASE + rand(-1.2, 1.2);
      if (biome === 'mountains') {
        target = SURFACE_BASE + 4.6 + Math.sin(x / 23) * 1.1 + rand(-0.45, 0.45);
        for (const ridge of mountainRidges) {
          const dist = Math.abs(x - ridge.center) / Math.max(1, ridge.width);
          if (dist > 1) continue;
          const shape = Math.pow(1 - dist, 0.6);
          target -= ridge.lift * shape;
        }
      } else if (biome === 'forest') {
        target += Math.sin(x / 9) * 1.2 + rand(-0.4, 0.4);
      } else if (biome === 'sequoia_forest') {
        target += Math.sin(x / 13) * 1.5 + Math.sin(x / 5) * 0.5 + rand(-0.35, 0.35);
      } else if (biome === 'desert') {
        target += Math.sin(x / 14) * 0.9 + rand(-0.25, 0.25);
      } else if (biome === 'snow_plains') {
        target += Math.sin(x / 12) * 0.7 + rand(-0.2, 0.2);
      } else if (biome === 'volcano') {
        target = SURFACE_BASE + 4.8 + Math.sin(x / 17) * 0.55 + rand(-0.22, 0.22);
        for (const cone of volcanoCones) {
          const dist = Math.abs(x - cone.center) / Math.max(1, cone.width);
          if (dist > 1) continue;
          const shape = Math.pow(1 - dist * dist, 0.5);
          target -= cone.lift * shape;
          if (cone.crater && Math.abs(x - cone.center) <= Math.max(2, Math.floor(cone.width * 0.16))) target += 3.2;
        }
      } else if (x % Math.floor(rand(12, 22)) === 0) {
        target += rand(-0.4, 0.4);
      }
      const maxStep = biome === 'mountains' ? 2.1 : biome === 'forest' || biome === 'sequoia_forest' ? 1.1 : biome === 'desert' ? 0.6 : biome === 'snow_plains' ? 0.55 : biome === 'volcano' ? 1.35 : 0.4;
      const minY = biome === 'mountains' ? 8 : biome === 'volcano' ? 10 : 20;
      const maxY = biome === 'mountains' ? 30 : biome === 'volcano' ? 34 : 36;
      state.surfaceAt[x] = Math.round(clamp(prev + clamp(target - prev, -maxStep, maxStep), minY, maxY));
      state.biomeAt[x] = biome;
      state.climateAt[x] = climate;
      prev = state.surfaceAt[x];
    }
  }

  function collectSingleBiomeVolcanoSegments(state) {
    const { WORLD_W } = Game.constants;
    const segments = [];
    let x = 0;
    while (x < WORLD_W) {
      if (state.surfaceAt[x] > SURFACE_BASE + 1) {
        x += 1;
        continue;
      }
      const start = x;
      while (x < WORLD_W && state.surfaceAt[x] <= SURFACE_BASE + 1) x += 1;
      const end = x - 1;
      if (end - start + 1 >= 12) segments.push({ start, end, center: Math.floor((start + end) / 2) });
    }
    if (segments.length === 0) {
      for (let center = 42; center < WORLD_W - 42; center += 64) {
        segments.push({ start: center - 12, end: center + 12, center });
      }
    }
    return segments;
  }

  function generateSingleBiomeFireWorld(state, biome) {
    const { WORLD_W } = Game.constants;
    state.world = createGrid();
    state.biomeAt = Array(WORLD_W).fill(biome);
    state.climateAt = Array(WORLD_W).fill(CLIMATE.WARM);
    state.surfaceAt = Array(WORLD_W).fill(8);
    state.animals = [];
    state.zombies = [];
    state.spiders = [];
    state.fireGuards = [];
    state.waterfolk = [];
    state.humans = [];
    state.dwarves = [];
    state.humanSettlements = { villages: [], nodes: [], edges: [] };
    state.dwarfColony = { homes: [], stockpiles: [], halls: [], shafts: [], worksites: [], nodes: [], edges: [], settlements: [] };
    state.foods = [];
    state.chests = {};
    state.furnaces = {};
    state.doors = {};
    state.fireCaves = { region: null, shrine: null };
    state.firePyramid = null;
    state.fireBoss = null;
    state.fireKing = null;
    state.fireDungeon = null;
    state.friendlyFireKing = null;
    state.waterCaves = null;
    state.airCaves = null;
    state.waterWell = null;
    state.airGuardian = null;
    state.kraken = null;
    state.quake = null;
    state.fireWorldMeta = null;
    state.waterWorldMeta = null;

    const lavaLakeStart = Math.floor(WORLD_H * 0.62);
    const ceil = Array(WORLD_W).fill(8);
    const floor = Array(WORLD_W).fill(lavaLakeStart - 22);
    for (let tx = 0; tx < WORLD_W; tx += 1) {
      const ceiling = Math.round(8 + Math.sin(tx / 21) * 1.8 + Math.sin(tx / 9) * 1.1);
      let floorY = Math.round(42 + Math.sin(tx / 29) * 3.8 + Math.sin(tx / 14) * 2.1);
      if (biome === 'lava_lake') floorY += 4;
      ceil[tx] = clamp(ceiling, 6, 13);
      floor[tx] = clamp(floorY, 34, lavaLakeStart - 6);
      state.surfaceAt[tx] = ceil[tx];
      for (let ty = 0; ty < WORLD_H; ty += 1) {
        if (ty === WORLD_H - 1) {
          setBlock(state, tx, ty, BLOCK.BEDROCK);
          continue;
        }
        if (ty >= lavaLakeStart) {
          setBlock(state, tx, ty, BLOCK.LAVA);
          continue;
        }
        if (ty <= ceil[tx] || ty >= floor[tx]) {
          let shellBlock = BLOCK.BASALT;
          if (biome === 'red_land') shellBlock = BLOCK.RED_EARTH;
          else if (biome === 'ash_fields') shellBlock = ty >= floor[tx] && ty <= floor[tx] + 1 ? BLOCK.ASH : BLOCK.ASH_STONE;
          else if (biome === 'blazing_gardens') shellBlock = ty >= floor[tx] && ty <= floor[tx] + 2 ? BLOCK.RED_EARTH : BLOCK.BASALT;
          setBlock(state, tx, ty, shellBlock);
        } else {
          setBlock(state, tx, ty, BLOCK.AIR);
        }
      }
      if (biome === 'lava_lake') {
        const lavaTop = floor[tx] - Math.floor(rand(2, 5));
        for (let ty = lavaTop; ty < floor[tx]; ty += 1) setBlock(state, tx, ty, BLOCK.LAVA);
        for (let ty = lavaTop - 2; ty < lavaTop; ty += 1) if (getBlock(state, tx, ty) !== BLOCK.LAVA) setBlock(state, tx, ty, BLOCK.BASALT);
      }
    }

    for (let i = 0; i < 18; i += 1) {
      const sx = rand(8, WORLD_W - 9);
      const sy = rand(12, lavaLakeStart - 10);
      carveTunnel(state, sx, sy, Math.floor(rand(24, 64)), Math.floor(rand(3, 5)), 8, lavaLakeStart - 8);
    }

    if (biome === 'ash_fields') decorateAshFields(state, 0, WORLD_W - 1, floor);
    if (biome === 'blazing_gardens') decorateBlazingGardens(state, 0, WORLD_W - 1, floor);

    const spawnX = Math.floor(WORLD_W * 0.2);
    const spawnY = Math.floor((ceil[spawnX] + floor[spawnX]) / 2);
    carveRect(state, spawnX - 6, spawnY - 3, spawnX + 6, spawnY + 4, BLOCK.AIR);
    for (let tx = spawnX - 3; tx <= spawnX + 3; tx += 1) setBlock(state, tx, spawnY + 4, BLOCK.BASALT);
    state.player.x = spawnX * TILE;
    state.player.y = spawnY * TILE;
    state.fireWorldMeta = {
      lavaLakeStart,
      name: biome === 'lava_lake'
        ? 'Лавовое озеро'
        : biome === 'ash_fields'
          ? 'Пепельные поля'
          : biome === 'blazing_gardens'
            ? 'Пылающие сады'
            : 'Красные земли',
    };
  }

  function generateSingleBiomeWaterWorld(state, biome) {
    const { WORLD_W } = Game.constants;
    state.world = createGrid();
    state.biomeAt = Array(WORLD_W).fill(biome);
    state.climateAt = Array(WORLD_W).fill(CLIMATE.ANY);
    state.surfaceAt = Array(WORLD_W).fill(6);
    state.animals = [];
    state.zombies = [];
    state.spiders = [];
    state.fireGuards = [];
    state.waterfolk = [];
    state.humans = [];
    state.dwarves = [];
    state.humanSettlements = { villages: [], nodes: [], edges: [] };
    state.dwarfColony = { homes: [], stockpiles: [], halls: [], shafts: [], worksites: [], nodes: [], edges: [], settlements: [] };
    state.foods = [];
    state.chests = {};
    state.furnaces = {};
    state.doors = {};
    state.fireCaves = { region: null, shrine: null };
    state.firePyramid = null;
    state.fireBoss = null;
    state.fireKing = null;
    state.fireDungeon = null;
    state.friendlyFireKing = null;
    state.waterCaves = null;
    state.airCaves = null;
    state.waterWell = null;
    state.goldenFlowerGuardian = null;
    state.airGuardian = null;
    state.kraken = null;
    state.quake = null;
    state.fireWorldMeta = null;
    state.waterWorldMeta = null;

    if (biome === 'golden_garden') {
      const groundBase = SURFACE_BASE + 2;
      for (let tx = 0; tx < WORLD_W; tx += 1) {
        const top = Math.round(groundBase + Math.sin(tx / 17) * 1.1 + Math.sin(tx / 8) * 0.5);
        state.surfaceAt[tx] = top;
        for (let ty = 0; ty < WORLD_H; ty += 1) {
          if (ty === WORLD_H - 1) setBlock(state, tx, ty, BLOCK.BEDROCK);
          else if (ty < top) setBlock(state, tx, ty, BLOCK.AIR);
          else if (ty === top) setBlock(state, tx, ty, BLOCK.GRASS);
          else if (ty <= top + 2) setBlock(state, tx, ty, BLOCK.DIRT);
          else setBlock(state, tx, ty, BLOCK.STONE);
        }
        if (Math.random() < 0.18 && tx > 6 && tx < WORLD_W - 6) plantGoldenFlower(state, tx, top - 1);
      }
      state.waterWorldMeta = {
        name: 'Сад золотых цветков',
        goldenGarden: {
          x0: 0,
          x1: WORLD_W - 1,
          y0: 0,
          y1: WORLD_H - 2,
          centerX: Math.floor(WORLD_W / 2),
          groundY: state.surfaceAt[Math.floor(WORLD_W / 2)],
          flowerTaken: false,
          guardianSpawned: false,
          guardianDefeated: false,
        },
      };
      const spawnX = Math.floor(WORLD_W * 0.2);
      state.player.x = spawnX * TILE;
      state.player.y = (state.surfaceAt[spawnX] - 3) * TILE;
      return;
    }

    const floorStart = biome === 'water_floor' ? Math.floor(WORLD_H * 0.36) : Math.floor(WORLD_H * 0.54);
    for (let tx = 0; tx < WORLD_W; tx += 1) {
      const floorY = biome === 'water_floor'
        ? Math.round(floorStart + Math.sin(tx / 23) * 2.4 + Math.sin(tx / 11) * 1.2)
        : Math.round(floorStart + Math.sin(tx / 31) * 1.5 + Math.sin(tx / 15) * 0.8);
      state.surfaceAt[tx] = 5;
      for (let ty = 0; ty < WORLD_H; ty += 1) {
        if (ty === WORLD_H - 1) {
          setBlock(state, tx, ty, BLOCK.BEDROCK);
        } else if (ty >= floorY) {
          setBlock(state, tx, ty, ty < floorY + 3 ? BLOCK.SAND : BLOCK.STONE);
        } else {
          setBlock(state, tx, ty, BLOCK.WATER);
        }
      }
    }
    if (biome === 'water_floor') {
      for (let tx = 0; tx < WORLD_W; tx += 1) state.biomeAt[tx] = 'water_floor';
    } else if (biome === 'coral_gardens') {
      decorateCoralGardens(state, 0, WORLD_W - 1, floorStart);
    } else if (biome === 'glow_kelp_fields') {
      decorateGlowKelpFields(state, 0, WORLD_W - 1, floorStart);
    }
    state.waterWorldMeta = {
      name: biome === 'water_floor'
        ? 'Дно'
        : biome === 'coral_gardens'
          ? 'Коралловые сады'
          : biome === 'glow_kelp_fields'
            ? 'Поля светящихся водорослей'
            : 'Водная гладь',
      floorStart,
    };
    const spawnX = Math.floor(WORLD_W / 2);
    const spawnY = biome === 'water_floor' ? floorStart - 8 : 18;
    carveRect(state, spawnX - 5, spawnY - 3, spawnX + 5, spawnY + 4, BLOCK.WATER);
    state.player.x = spawnX * TILE;
    state.player.y = spawnY * TILE;
  }

  function generateSingleBiomeAirWorld(state, biome) {
    const { WORLD_W } = Game.constants;
    state.world = createGrid();
    state.biomeAt = Array(WORLD_W).fill(biome === 'air_isles' ? 'air_plains' : biome);
    state.climateAt = Array(WORLD_W).fill(CLIMATE.ANY);
    state.surfaceAt = Array(WORLD_W).fill(WORLD_H - 4);
    state.animals = [];
    state.zombies = [];
    state.spiders = [];
    state.fireGuards = [];
    state.waterfolk = [];
    state.windfolk = [];
    state.humans = [];
    state.dwarves = [];
    state.humanSettlements = { villages: [], nodes: [], edges: [] };
    state.dwarfColony = { homes: [], stockpiles: [], halls: [], shafts: [], worksites: [], nodes: [], edges: [], settlements: [] };
    state.foods = [];
    state.chests = {};
    state.furnaces = {};
    state.doors = {};
    state.fireCaves = { region: null, shrine: null };
    state.firePyramid = null;
    state.fireBoss = null;
    state.fireKing = null;
    state.fireDungeon = null;
    state.friendlyFireKing = null;
    state.waterCaves = null;
    state.airCaves = null;
    state.waterWell = null;
    state.goldenFlowerGuardian = null;
    state.airGuardian = null;
    state.airThief = null;
    state.kraken = null;
    state.quake = null;
    state.fireWorldMeta = null;
    state.waterWorldMeta = null;
    state.airWorldMeta = null;
    state.zombieSpawnTick = 0;
    state.zombieCaveSpawnTick = 0;
    state.spiderSpawnTick = 0;
    state.spiderCaveSpawnTick = 0;
    state.fluidTick = 0;

    const islands = [];
    const spawnCx = Math.floor(WORLD_W * 0.18);
    if (biome !== 'air_void') {
      islands.push(carveCloudIsland(state, spawnCx, 38, 34, 10, 9));
      const centers = [94, 162, 230, 298, 366, 434, 502, 570, 638, 706];
      for (let i = 0; i < centers.length; i += 1) {
        const cx = centers[i];
        const cy = 30 + (i % 4) * 8 + Math.floor(rand(0, 4));
        const rx = 22 + (i % 3) * 6;
        const ry = 6 + (i % 2) * 2;
        const thickness = 6 + (i % 3);
        islands.push(carveCloudIsland(state, cx, cy, rx, ry, thickness));
      }
    } else {
      islands.push(carveCloudIsland(state, spawnCx, 38, 18, 6, 6));
    }

    const spawnIsland = islands[0];
    state.player.x = spawnIsland.centerX * TILE;
    state.player.y = (spawnIsland.topY - 3) * TILE;
  }

  function resetUndergroundSingleBiomeState(state) {
    const { WORLD_W } = Game.constants;
    state.world = createGrid();
    state.biomeAt = Array(WORLD_W).fill('underground_plains');
    state.climateAt = Array(WORLD_W).fill(CLIMATE.ANY);
    state.surfaceAt = Array(WORLD_W).fill(10);
    state.animals = [];
    state.zombies = [];
    state.spiders = [];
    state.fireGuards = [];
    state.waterfolk = [];
    state.windfolk = [];
    state.humans = [];
    state.dwarves = [];
    state.humanSettlements = { villages: [], nodes: [], edges: [] };
    state.dwarfColony = { homes: [], stockpiles: [], halls: [], shafts: [], worksites: [], nodes: [], edges: [], settlements: [] };
    state.foods = [];
    state.chests = {};
    state.furnaces = {};
    state.doors = {};
    state.fireCaves = { region: null, shrine: null };
    state.firePyramid = null;
    state.fireBoss = null;
    state.fireKing = null;
    state.fireDungeon = null;
    state.friendlyFireKing = null;
    state.waterCaves = null;
    state.airCaves = null;
    state.waterWell = null;
    state.goldenFlowerGuardian = null;
    state.airGuardian = null;
    state.airThief = null;
    state.kraken = null;
    state.quake = null;
    state.fireWorldMeta = null;
    state.waterWorldMeta = null;
    state.airWorldMeta = null;
    state.undergroundWorldMeta = null;
    state.temporaryEarthBlocks = [];
    state.zombieSpawnTick = 0;
    state.zombieCaveSpawnTick = 0;
    state.spiderSpawnTick = 0;
    state.spiderCaveSpawnTick = 0;
    state.fluidTick = 0;
  }

  function generateSingleBiomeUndergroundWorld(state, biome) {
    const { WORLD_W } = Game.constants;
    resetUndergroundSingleBiomeState(state);
    const baseY = 48;
    const spawnX = Math.floor(WORLD_W * 0.18);
    for (let tx = 0; tx < WORLD_W; tx += 1) {
      const terrainTop = Math.round(
        baseY
        + Math.sin(tx / 27) * 2
        + Math.sin(tx / 9) * 0.8
        + (biome === 'underground_lakes' ? 2.2 + Math.sin(tx / 4.5) * 1.3 : 0)
        + (biome === 'lava_fissures' ? 1.4 + Math.cos(tx / 6) * 1.1 : 0)
        + (biome === 'great_roots' ? Math.sin(tx / 5.5) * 0.9 : 0)
        + (biome === 'crystal_vaults' ? Math.sin(tx / 12) * 0.4 : 0)
        + (biome === 'mushroom_halls' ? -1.3 + Math.sin(tx / 8) * 0.8 : 0)
      );
      state.surfaceAt[tx] = terrainTop;
      state.biomeAt[tx] = biome;

      if (biome !== 'great_tree_garden') {
        const vaultTop = Math.max(
          3,
          Math.round(
            8
            + Math.sin(tx / 21) * 2
            + Math.sin(tx / 7) * 1.5
            + (biome === 'crystal_vaults' ? -1 : 0)
            + (biome === 'mushroom_halls' ? -2 : 0)
            + (biome === 'underground_lakes' ? 1 : 0)
          )
        );
        for (let ty = 0; ty <= vaultTop; ty += 1) {
          const ceilingBlock = biome === 'lava_fissures'
            ? BLOCK.BASALT
            : biome === 'crystal_vaults' && ty >= vaultTop - 1
              ? BLOCK.BLACKSTONE
              : BLOCK.DEEPSTONE;
          setBlock(state, tx, ty, ceilingBlock);
        }
        if (biome === 'crystal_vaults') {
          const spikeLen = 2 + Math.abs(Math.round(Math.sin(tx / 4))) + (tx % 3 === 0 ? 1 : 0);
          for (let step = 1; step <= spikeLen; step += 1) {
            const ore = step === spikeLen || (step > 1 && tx % 2 === 0) ? BLOCK.DIAMOND_ORE : BLOCK.DEEP_ORE;
            setBlock(state, tx, vaultTop + step, ore);
          }
        }
        if (biome === 'lava_fissures') {
          const fissureDepth = 3 + Math.abs(Math.round(Math.sin(tx / 5) * 3));
          for (let step = 0; step <= fissureDepth; step += 1) {
            const yy = terrainTop - step;
            if (yy <= vaultTop + 2) break;
            setBlock(state, tx, yy, step >= fissureDepth - 1 ? BLOCK.LAVA : BLOCK.BASALT);
          }
          if (tx % 6 === 0) {
            for (let step = 1; step <= 3; step += 1) {
              const yy = vaultTop + step;
              if (yy >= terrainTop - 2) break;
              setBlock(state, tx, yy, BLOCK.BASALT);
            }
          }
        }
        if (biome === 'great_roots') {
          const rootStart = vaultTop + 1;
          const rootLen = 6 + Math.abs(Math.round(Math.sin(tx / 6) * 5));
          for (let step = 0; step < rootLen; step += 1) {
            setBlock(state, tx, rootStart + step, BLOCK.GREAT_TREE_WOOD, 3);
            if (step > 2 && step % 3 === 0) setBlock(state, tx + 1, rootStart + step, BLOCK.GREAT_TREE_WOOD, 3);
          }
        }
      }

      for (let ty = terrainTop; ty < WORLD_H; ty += 1) {
        if (ty === terrainTop) {
          setBlock(
            state,
            tx,
            ty,
            biome === 'great_tree_garden'
              ? BLOCK.GRASS
              : biome === 'mushroom_halls'
                ? BLOCK.MUSHROOM_SOIL
                : biome === 'lava_fissures'
                  ? BLOCK.BASALT
                  : BLOCK.BLACKSTONE
          );
        } else if (ty <= terrainTop + 2) {
          setBlock(
            state,
            tx,
            ty,
            biome === 'great_tree_garden'
              ? BLOCK.DIRT
              : biome === 'mushroom_halls'
                ? BLOCK.MUSHROOM_SOIL
                : biome === 'lava_fissures'
                  ? BLOCK.BASALT
                  : BLOCK.STONE
          );
        } else {
          setBlock(state, tx, ty, biome === 'lava_fissures' ? BLOCK.DEEPSTONE : BLOCK.STONE);
        }
      }

      if (biome === 'underground_lakes') {
        const lakeDepth = 3 + Math.abs(Math.round(Math.sin(tx / 7) * 2));
        for (let step = 0; step <= lakeDepth; step += 1) {
          const yy = terrainTop - step;
          if (yy <= 2) break;
          setBlock(state, tx, yy, step <= lakeDepth - 1 ? BLOCK.WATER : BLOCK.BLACKSTONE);
        }
        if (tx % 9 === 0) setBlock(state, tx, Math.max(1, terrainTop - lakeDepth - 1), BLOCK.TORCH);
      }

      if (biome === 'crystal_vaults') {
        const floorSpikeLen = 2 + Math.abs(Math.round(Math.cos(tx / 5) * 2));
        for (let step = 1; step <= floorSpikeLen; step += 1) {
          const yy = terrainTop - step;
          if (yy <= 2) break;
          setBlock(state, tx, yy, step === floorSpikeLen ? BLOCK.DIAMOND_ORE : BLOCK.DEEP_ORE);
        }
      }

      if (biome === 'mushroom_halls') {
        if (tx % 17 === 0) {
          buildRoundMushroom(state, tx, terrainTop, BLOCK.WHITE_MUSHROOM_STEM, BLOCK.WHITE_MUSHROOM_CAP, 5 + Math.abs(Math.round(Math.sin(tx / 10) * 2)), 4);
        } else if (tx % 19 === 0) {
          buildBellMushroom(state, tx, terrainTop, BLOCK.FLY_AGARIC_STEM, BLOCK.FLY_AGARIC_CAP, 6 + Math.abs(Math.round(Math.cos(tx / 8) * 2)), 4);
        } else if (tx % 23 === 0) {
          buildRoundMushroom(state, tx, terrainTop, BLOCK.GLOW_MUSHROOM_STEM, BLOCK.GLOW_MUSHROOM_CAP, 4 + Math.abs(Math.round(Math.sin(tx / 7) * 2)), 3);
        } else if (tx % 7 === 0) {
          buildMushroomCluster(state, tx, terrainTop);
        }
      }

      if (biome === 'great_tree_garden' && tx % 18 === 0) {
        const trunkTop = terrainTop - 8;
        for (let ty = trunkTop; ty < terrainTop; ty += 1) setBlock(state, tx, ty, BLOCK.WOOD, 3);
        for (let lx = tx - 2; lx <= tx + 2; lx += 1) {
          for (let ly = trunkTop - 3; ly <= trunkTop; ly += 1) {
            if (Math.abs(lx - tx) + Math.abs(ly - (trunkTop - 1)) <= 3) setBlock(state, lx, ly, BLOCK.LEAF);
          }
        }
      }
    }

    if (biome === 'great_tree_garden') {
      for (let tx = 2; tx < WORLD_W - 2; tx += 1) {
        if (Math.abs(tx - spawnX) > 18 && tx % 6 === 0) {
          const rootLen = 5 + Math.abs(Math.round(Math.sin(tx / 8) * 6));
          for (let step = 0; step < rootLen; step += 1) {
            const yy = state.surfaceAt[tx] + 2 + step;
            if (yy >= WORLD_H) break;
            setBlock(state, tx, yy, BLOCK.GREAT_TREE_WOOD, 3);
            if (step > 1 && step % 4 === 0) setBlock(state, tx + (tx % 12 === 0 ? 1 : -1), yy, BLOCK.GREAT_TREE_WOOD, 3);
          }
        }
      }
    }

    const spawnTop = state.surfaceAt[spawnX];
    for (let tx = spawnX - 4; tx <= spawnX + 4; tx += 1) {
      for (let ty = spawnTop - 4; ty <= spawnTop + 2; ty += 1) {
        if (ty < 0 || ty >= WORLD_H) continue;
        if (ty < spawnTop) setBlock(state, tx, ty, BLOCK.AIR);
      }
      setBlock(
        state,
        tx,
        spawnTop,
        biome === 'great_tree_garden'
          ? BLOCK.GRASS
          : biome === 'mushroom_halls'
            ? BLOCK.MUSHROOM_SOIL
            : biome === 'lava_fissures'
              ? BLOCK.BASALT
              : BLOCK.BLACKSTONE
      );
      if (biome === 'great_tree_garden') setBlock(state, tx, spawnTop + 1, BLOCK.DIRT);
    }
    state.player.x = spawnX * TILE;
    state.player.y = (spawnTop - 3) * TILE;
  }

  function planSurface(state, fluids, biome) {
    phase(4);
    const width = Game.constants.WORLD_W;
    const plots = [];
    const paths = [];
    if (state._oasisCenter != null) {
      plots.push({a:state._oasisCenter-25,b:state._oasisCenter+25,build() {}});
    }
    const plan = {
      villages: [],
      approach(edge,dir,y,length) {
        for (let i=1;i<=length;i++) {
          const x = edge+dir*i, old = state.surfaceAt[x];
          if (i>3) y += Math.sign(old-y);
          paths.push({x,y,old});
        }
      },
      free(a,b) { return a>=2 && b<width-2 && plots.every(p=>b<p.a-1 || a>p.b+1); },
      reserve(a,b,build) { plots.push({a,b,build}); }
    };
    const candidates = (test, preferred) => {
      const list = [];
      for (let x=15;x<width-15;x++) {
        if (fluids.has(x) || state.surfaceAt[x]<14) continue;
        const score = test(state,x) ? 0 : state.biomeAt[x]===preferred ? 1 : 2;
        list.push({x,score,tie:Math.random()});
      }
      return list.sort((a,b)=>a.score-b.score || a.tie-b.tie);
    };
    const normal = ['normal','seasons'].includes(state.worldMeta.worldType);
    const sites = [];
    if (normal || biome==='snow_plains') sites.push([candidates(canHostWaterWell,'snow_plains'),9,stampWaterWell]);
    if (normal || biome==='desert') sites.push([candidates(canHostFirePyramid,'desert'),8,stampFirePyramid]);
    generateVillages(state,plan);
    phase(5);
    for (const [choices,r,stamp] of sites) {
      const site = choices.find(({x})=>{
        if (!plan.free(x-r-4,x+r+4)) return false;
        for (let i=x-r-4;i<=x+r+4;i++) if (fluids.has(i)) return false;
        return true;
      });
      if (!site) continue;
      plan.reserve(site.x-r-4,site.x+r+4,()=>stamp(state,site.x));
      for (const dir of [-1,1]) plan.approach(site.x+dir*r,dir,state.surfaceAt[site.x],4);
    }
    for (const reserve of plan.villages) reserve();
    phase(6);
    for (const {a,b,build} of plots) {
      build();
      for (let x=a;x<=b;x++) fluids.add(x);
    }
    for (const {x,y,old} of paths) {
      for (let j=Math.max(1,Math.min(old,y-3));j<y;j++) {
        const id = getBlock(state,x,j,1);
        if (Game.world.blockSolid(id) || id===BLOCK.WATER || id===BLOCK.LAVA) setBlock(state,x,j,BLOCK.AIR);
      }
      for (let j=y;j<=Math.max(y,old);j++) {
        setBlock(state,x,j,BLOCK.AIR);
        setBlock(state,x,j,j===y?BLOCK.PATH:BLOCK.DIRT,1);
      }
      state.surfaceAt[x]=y;
    }
    state._treeExclusions = fluids;
  }

  function generateFlatWorld(state) {
    const { WORLD_W } = Game.constants;
    state.biomeAt = Array(WORLD_W).fill('plains');
    state.climateAt = Array(WORLD_W).fill(CLIMATE.TEMPERATE);
    state.surfaceAt = Array(WORLD_W).fill(Math.round(SURFACE_BASE + 4));
    fillTerrain(state);
    reinforceSurfaceLayer(state, new Set());
    if (state.worldMeta.newGeneration) planSurface(state,new Set(),null);
    else {
      plantTrees(state, new Set());
      reinforceSurfaceLayer(state, new Set());
      generateVillages(state);
      generateWaterWell(state);
    }
    state.firePyramid = null;
    for (let tx = 0; tx < WORLD_W; tx += 1) setBlock(state, tx, WORLD_H - 1, BLOCK.BEDROCK);
    const spawnX = chooseSpawnColumn(state, new Set());
    state.player.x = spawnX * TILE;
    state.player.y = (state.surfaceAt[spawnX] - 3) * TILE;
  }

  function generateSingleBiomeWorld(state, biome) {
    const { WORLD_W } = Game.constants;
    if (SINGLE_BIOME_CAVE_SET.has(biome)) {
      generateCavernWorld(state, biome);
      state.worldMeta.worldType = 'single_biome';
      return;
    }
    if (SINGLE_BIOME_UNDERGROUND_SET.has(biome)) {
      generateSingleBiomeUndergroundWorld(state, biome);
      return;
    }
    if (SINGLE_BIOME_FIRE_SET.has(biome)) {
      generateSingleBiomeFireWorld(state, biome);
      return;
    }
    if (SINGLE_BIOME_WATER_SET.has(biome)) {
      generateSingleBiomeWaterWorld(state, biome);
      return;
    }
    if (SINGLE_BIOME_AIR_SET.has(biome)) {
      generateSingleBiomeAirWorld(state, biome);
      return;
    }
    const surfaceFluidColumns = new Set();
    applySingleBiomeSurface(state, biome);
    Game.mountains.shape(state);
    smoothSurface(state, 1);
    if (biome === 'plains' || biome === 'desert' || biome === 'snow_plains') flattenPlains(state);
    if (biome === 'plains' || biome === 'desert' || biome === 'snow_plains') addPlainMicroRelief(state);

    const volcanoSegments = biome === 'volcano' ? collectSingleBiomeVolcanoSegments(state) : [];
    if (biome === 'volcano') shapeVolcanoes(state, volcanoSegments);

    if (biome === 'oasis' || biome === 'dry_oasis') {
      state._oasisSites = Game.oases.planOases(state, surfaceFluidColumns);
    }
    const beachPools = biome === 'beach' ? Game.oases.planBeach(state, surfaceFluidColumns) : null;
    const basins = biome==='plains' || biome==='forest'
      ? planSurfaceBasins(state,surfaceFluidColumns) : [];

    fillTerrain(state);
    carveUpperCaves(state);
    generateMineshafts(state);
    generateMineEntranceShafts(state, surfaceFluidColumns);
    Game.corridors.deepCaves(state);
    generateDwarfCaverns(state);
    generateDeepZones(state, volcanoSegments);
    generateFireCaves(state);
    generateWaterCaves(state);
    for (const segment of volcanoSegments) carveVolcanoCore(state, segment);
    generateCoalOre(state);
    generateIronOre(state);
    generateGoldOre(state);
    generateDeepOre(state);
    reinforceSurfaceLayer(state, surfaceFluidColumns);
    if (state.worldMeta.newGeneration) {
      removeFloatingDebris(state);
      reinforceSurfaceLayer(state,surfaceFluidColumns);
      carveCaveEntrances(state,surfaceFluidColumns,Math.floor(rand(6,10)));
      planSurface(state,surfaceFluidColumns,biome);
    } else {
      plantTrees(state, surfaceFluidColumns);
      removeFloatingDebris(state);
      reinforceSurfaceLayer(state, surfaceFluidColumns);
      carveCaveEntrances(state, surfaceFluidColumns, Math.floor(rand(6, 10)));
      generateVillages(state);
      if (biome === 'snow_plains') generateWaterWell(state);
      else state.waterWell = null;
      if (biome === 'desert') generateFirePyramid(state);
      else state.firePyramid = null;
      if (biome === 'desert') plantDesertFlora(state, surfaceFluidColumns);
    }

    for (let tx = 0; tx < WORLD_W; tx += 1) setBlock(state, tx, WORLD_H - 1, BLOCK.BEDROCK);

    if (beachPools || state._oasisSites) Game.oases.sandSurface(state);
    if (beachPools) Game.oases.fillBeach(state, beachPools);
    fillSurfaceBasins(state,basins);
    const spawnX = chooseSpawnColumn(state, surfaceFluidColumns);
    state.player.x = spawnX * TILE;
    state.player.y = (state.surfaceAt[spawnX] - 3) * TILE;
  }

  function floatingSurfaceBlock(topBiome) {
    if (topBiome === 'snow_plains') return BLOCK.SNOW;
    if (topBiome === 'desert') return BLOCK.SAND;
    return BLOCK.GRASS;
  }

  function stampFloatingIsland(state, cx, cy, rx, ry, topBiome = 'plains') {
    const { WORLD_W } = Game.constants;
    const topBlock = floatingSurfaceBlock(topBiome);
    for (let tx = Math.floor(cx - rx - 1); tx <= Math.ceil(cx + rx + 1); tx += 1) {
      if (tx < 2 || tx >= WORLD_W - 2) continue;
      const nx = Math.abs(tx - cx) / Math.max(1, rx);
      if (nx > 1.05) continue;
      const arch = Math.pow(Math.max(0, 1 - nx * nx), 0.55);
      const topY = Math.round(cy - 1.2 - arch * (ry * 0.42) + Math.sin((tx - cx) / 3.2) * 0.35);
      const thickness = Math.max(3, Math.round(ry * (0.9 + arch * 1.35)));
      const bottomY = topY + thickness;
      for (let ty = topY; ty <= bottomY; ty += 1) {
        if (ty < 2 || ty >= WORLD_H - 2) continue;
        const depth = ty - topY;
        let block = BLOCK.STONE;
        if (depth === 0) block = topBlock;
        else if (depth <= 2) block = topBiome === 'desert' ? BLOCK.SANDSTONE : BLOCK.DIRT;
        if (depth > thickness - 2 && Math.random() < 0.18) continue;
        setBlock(state, tx, ty, block);
      }
      state.surfaceAt[tx] = Math.min(state.surfaceAt[tx], topY);
      state.biomeAt[tx] = topBiome;
      state.climateAt[tx] = climateForBiome(topBiome);
    }
  }

  function generateFloatingIslandsWorld(state) {
    const { WORLD_W } = Game.constants;
    state.biomeAt = Array(WORLD_W).fill('void');
    state.climateAt = Array(WORLD_W).fill(CLIMATE.ANY);
    state.surfaceAt = Array(WORLD_W).fill(WORLD_H - 4);
    const starter = { cx: Math.floor(WORLD_W * 0.18), cy: 22, rx: 18, ry: 7, biome: 'plains' };
    stampFloatingIsland(state, starter.cx, starter.cy, starter.rx, starter.ry, starter.biome);
    const biomes = ['plains', 'forest', 'snow_plains'];
    let cx = starter.cx + Math.floor(rand(16, 22));
    while (cx < WORLD_W - 12) {
      const rx = Math.floor(rand(9, 16));
      const ry = Math.floor(rand(4, 7));
      const cy = Math.floor(rand(18, 30));
      const biome = biomes[Math.floor(rand(0, biomes.length))];
      stampFloatingIsland(state, cx, cy, rx, ry, biome);
      if (Math.random() < 0.6) {
        const sideCx = cx + Math.floor(rand(-6, 7));
        const sideCy = cy + Math.floor(rand(8, 16));
        stampFloatingIsland(state, sideCx, sideCy, Math.floor(rand(4, 8)), Math.floor(rand(2, 4)), biome);
      }
      if (Math.random() < 0.72) {
        const lowerCx = cx + Math.floor(rand(-5, 6));
        const lowerCy = cy + Math.floor(rand(18, 28));
        stampFloatingIsland(state, lowerCx, lowerCy, Math.floor(rand(7, 12)), Math.floor(rand(3, 5)), biomes[Math.floor(rand(0, biomes.length))]);
        if (Math.random() < 0.4) {
          const lowerSideCx = lowerCx + Math.floor(rand(-7, 8));
          const lowerSideCy = lowerCy + Math.floor(rand(7, 13));
          stampFloatingIsland(state, lowerSideCx, lowerSideCy, Math.floor(rand(4, 7)), Math.floor(rand(2, 4)), biome);
        }
      }
      cx += rx + Math.floor(rand(12, 20));
    }
    generateCoalOre(state);
    generateIronOre(state);
    generateGoldOre(state);
    plantTrees(state, new Set());
    reinforceSurfaceLayer(state, new Set());
    state.player.x = starter.cx * TILE;
    state.player.y = (state.surfaceAt[starter.cx] - 3) * TILE;
  }

  function applyCavernBiomeBands(state, cavernBiome) {
    const { WORLD_W } = Game.constants;
    if (cavernBiome && cavernBiome !== 'mix') {
      state.biomeAt = Array(WORLD_W).fill(cavernBiome);
      state.climateAt = Array(WORLD_W).fill(cavernBiome === 'fire_caves' ? CLIMATE.WARM : CLIMATE.ANY);
      return;
    }
    const caveBiomes = ['cave', 'dwarf_caves', 'deep', 'fire_caves', 'water_caves'];
    let x = 0;
    while (x < WORLD_W) {
      const biome = caveBiomes[Math.floor(rand(0, caveBiomes.length))];
      const segLen = Math.floor(rand(48, 112));
      const end = Math.min(WORLD_W, x + segLen);
      for (let tx = x; tx < end; tx += 1) {
        state.biomeAt[tx] = biome;
        state.climateAt[tx] = biome === 'fire_caves' ? CLIMATE.WARM : CLIMATE.ANY;
      }
      x = end;
    }
  }

  function cavernHostBlockForBiome(biome, ty) {
    if (biome === 'fire_caves') return ty > WORLD_H - 20 ? BLOCK.BASALT : Math.random() < 0.22 ? BLOCK.BLACKSTONE : BLOCK.BASALT;
    if (biome === 'water_caves') return ty > WORLD_H - 18 ? BLOCK.DEEPSTONE : Math.random() < 0.22 ? BLOCK.STONE : BLOCK.DEEPSTONE;
    if (biome === 'deep') return BLOCK.DEEPSTONE;
    if (biome === 'dwarf_caves') return Math.random() < 0.25 ? BLOCK.BLACKSTONE : BLOCK.STONE;
    return BLOCK.STONE;
  }

  function generateCavernWorld(state, cavernBiome) {
    const { WORLD_W } = Game.constants;
    state.surfaceAt = Array(WORLD_W).fill(5);
    applyCavernBiomeBands(state, cavernBiome);
    for (let tx = 0; tx < WORLD_W; tx += 1) {
      for (let ty = 0; ty < WORLD_H - 1; ty += 1) {
        setBlock(state, tx, ty, cavernHostBlockForBiome(state.biomeAt[tx], ty));
      }
    }
    for (let tx = 0; tx < WORLD_W; tx += 1) setBlock(state, tx, WORLD_H - 1, BLOCK.BEDROCK);

    for (let i = 0; i < 36; i += 1) {
      const sx = rand(8, WORLD_W - 9);
      const sy = rand(10, WORLD_H - 16);
      carveTunnel(state, sx, sy, Math.floor(rand(36, 92)), Math.floor(rand(3, 5)), 8, WORLD_H - 12);
    }
    for (let i = 0; i < 16; i += 1) {
      carveCircle(state, rand(8, WORLD_W - 9), rand(12, WORLD_H - 16), Math.floor(rand(4, 8)));
    }

    const spawnX = Math.floor(WORLD_W * 0.2);
    const spawnY = 18;
    carveRect(state, spawnX - 6, spawnY - 3, spawnX + 6, spawnY + 4, BLOCK.AIR);
    setBlock(state, spawnX - 3, spawnY + 4, BLOCK.STONE);
    setBlock(state, spawnX - 2, spawnY + 4, BLOCK.STONE);
    setBlock(state, spawnX - 1, spawnY + 4, BLOCK.STONE);
    setBlock(state, spawnX, spawnY + 4, BLOCK.STONE);
    setBlock(state, spawnX + 1, spawnY + 4, BLOCK.STONE);
    setBlock(state, spawnX + 2, spawnY + 4, BLOCK.STONE);
    setBlock(state, spawnX + 3, spawnY + 4, BLOCK.STONE);

    for (let tx = 2; tx < WORLD_W - 2; tx += 1) {
      if (state.biomeAt[tx] !== 'fire_caves') continue;
      for (let ty = WORLD_H - 24; ty < WORLD_H - 2; ty += 1) {
        if (Math.random() < 0.18 && getBlock(state, tx, ty) === BLOCK.AIR) setBlock(state, tx, ty, BLOCK.LAVA);
      }
    }

    const allowMix = cavernBiome === 'mix';
    if (allowMix || cavernBiome === 'cave') {
      carveUpperCaves(state);
      generateMineshafts(state);
    }

    if (allowMix || cavernBiome === 'dwarf_caves') {
      generateDwarfCaverns(state);
    }

    if (allowMix || cavernBiome === 'deep' || cavernBiome === 'fire_caves') {
      generateDeepZones(state, []);
    }

    if (allowMix || cavernBiome === 'fire_caves') {
      generateFireCaves(state);
    }

    if (allowMix || cavernBiome === 'water_caves') {
      generateWaterCaves(state);
    }
    if (allowMix || cavernBiome === 'air_caves') {
      generateAirCaves(state);
    }

    generateCoalOre(state);
    generateIronOre(state);
    generateGoldOre(state);
    generateDeepOre(state);
    state.player.x = spawnX * TILE;
    state.player.y = spawnY * TILE;
  }

  function chooseSpawnColumn(state, blockedColumns) {
    const { WORLD_W } = Game.constants;
    const singleBiome = state.worldMeta && state.worldMeta.worldType === 'single_biome' ? state.worldMeta.singleBiome : null;
    const worldType = state.worldMeta && state.worldMeta.worldType ? state.worldMeta.worldType : 'normal';
    if (worldType === 'floating_islands') {
      for (let tx = 8; tx < WORLD_W - 8; tx += 1) {
        const s = state.surfaceAt[tx];
        if (!Number.isFinite(s) || s >= WORLD_H - 6) continue;
        const surfaceBlock = getBlock(state, tx, s);
        if (surfaceBlock !== BLOCK.GRASS && surfaceBlock !== BLOCK.SNOW && surfaceBlock !== BLOCK.SAND && surfaceBlock !== BLOCK.MOSS) continue;
        if (getBlock(state, tx, s - 1) !== BLOCK.AIR) continue;
        return tx;
      }
    }
    for (let tx = 20; tx < WORLD_W - 5; tx += 1) {
      const biome = state.biomeAt[tx];
      if (blockedColumns.has(tx)) continue;
      if (biome === 'mountains' && singleBiome !== 'mountains') continue;
      if (biome === 'volcano' && singleBiome !== 'volcano') continue;
      if ((state.humanSettlements.villages || []).some((village) => tx >= village.bounds.x0 && tx <= village.bounds.x1)) continue;
      if (state.firePyramid && state.firePyramid.bounds && tx >= state.firePyramid.bounds.x0 && tx <= state.firePyramid.bounds.x1) continue;
      const surfaceBlock = getBlock(state, tx, state.surfaceAt[tx]);
      if (surfaceBlock !== BLOCK.GRASS && surfaceBlock !== BLOCK.SAND && surfaceBlock !== BLOCK.SNOW && surfaceBlock !== BLOCK.MOSS && surfaceBlock !== BLOCK.BLACKSTONE && surfaceBlock !== BLOCK.STONE) continue;
      if (Math.abs(state.surfaceAt[tx] - state.surfaceAt[tx - 1]) > 1) continue;
      if (Math.abs(state.surfaceAt[tx] - state.surfaceAt[tx + 1]) > 1) continue;
      return tx;
    }
    return 20;
  }

  function generateInfiniteDwarfComplex(state) {
    const { WORLD_W } = Game.constants;
    const levels = [
      { y: 52, top: 36, bottom: 65 },
      { y: 83, top: 69, bottom: 96 },
      { y: 112, top: 100, bottom: 123 },
    ];
    const rows = [];
    let index = 0;
    for (const level of levels) {
      const halls = [];
      for (let x = 44; x < WORLD_W - 30; x += 56) {
        const hall = { x, y: level.y, halfW: 10, halfH: 2, verticalRange: { top: level.top, bottom: level.bottom } };
        carveDwarfHall(state,x,hall.y,hall.halfW,hall.halfH);
        decorateDwarfHall(state,hall);
        const settlement = buildDwarfSettlement(state,hall,index++,0);
        halls.push({hall,settlement});
      }
      rows.push(halls);
    }
    // Continuous galleries are carved after rooms so no later room wall seals them.
    for (const row of rows) {
      for (let i = 1; i < row.length; i++) {
        const a=row[i-1].hall, b=row[i].hall;
        carveDwarfCorridor(state,a.x,a.y,b.x,b.y,a.verticalRange);
      }
      for (const {settlement} of row) {
        carveDwarfCorridor(state,settlement.hallX,settlement.hallY,settlement.shaftX+18,settlement.hallY,settlement.verticalRange);
        // Reopen the ladder itself through the gallery floor without blocking
        // the horizontal passage with the shaft's original side walls.
        const homes=state.dwarfColony.homes.filter(h=>h.settlementId===settlement.id);
        const top=Math.min(settlement.shaftTop,...homes.map(h=>h.spawnY));
        const bottom=Math.max(settlement.shaftBottom,...homes.map(h=>h.spawnY));
        settlement.shaftTop=top; settlement.shaftBottom=bottom;
        const shaft=state.dwarfColony.shafts.find(sh=>sh.settlementId===settlement.id);
        shaft.topY=top; shaft.bottomY=bottom;
        for(let y=top;y<=bottom;y++) setBlock(state,settlement.shaftX,y,BLOCK.LADDER);
        for(const room of state.dwarfColony.stockpiles.filter(r=>r.settlementId===settlement.id)) {
          for(let y=room.y+room.halfH;y<=settlement.hallY+2;y++) setBlock(state,room.x,y,BLOCK.LADDER);
        }
      }
    }
    // Shared shafts let players travel between all three cave layers.
    for(let x=72;x<WORLD_W-40;x+=168) {
      for(let y=levels[0].y-1;y<=levels[2].y+1;y++) setBlock(state,x,y,BLOCK.LADDER);
    }
  }

  function generateInfiniteVillageWorld(state, requestedBiome) {
    const { WORLD_W } = Game.constants;
    const biome = Game.world.getVillageBiomes().includes(requestedBiome) ? requestedBiome : 'plains';
    state.worldMeta.singleBiome = biome;
    const type = {plains:'plains_village',mountains:'mountain_village',snow_plains:'winter_village',desert:'desert_village'}[biome];
    const groundY = Math.round(SURFACE_BASE);
    state.biomeAt = Array(WORLD_W).fill(biome);
    state.climateAt = Array(WORLD_W).fill(climateForBiome(biome));
    state.surfaceAt = Array(WORLD_W).fill(groundY);
    fillTerrain(state);
    generateCoalOre(state);
    generateIronOre(state);
    generateGoldOre(state);
    generateDeepOre(state);
    generateInfiniteDwarfComplex(state);

    const [leftX,rightX] = landmarks(state,[[32,12],[WORLD_W-33,12]]);
    const village={id:'human-village-infinite',type,centerX:Math.floor(WORLD_W/2),
      alertLevel:0,alertTimer:0,palette:VILLAGER_PALETTES[0],houses:[],towers:[],
      bounds:{x0:leftX-4,x1:rightX+4,y0:groundY-12,y1:groundY+3}};
    state.humanSettlements.villages.push(village);
    prepareVillageGround(state,village.bounds.x0,village.bounds.x1,groundY,type);
    const towers=[planTower(state,village,leftX,groundY,1),planTower(state,village,rightX,groundY,-1)];
    let previous=towers[0].baseNode;
    for(let x=leftX+28;x<=rightX-28;x+=18) {
      const road=addHumanNode(state,village.id,'center',x,groundY-1);
      addHumanEdge(state,previous,road,'walk');
      const profession = x===leftX+28 || x+18>rightX-28 ? 'farmer'
        : village.houses.length%8===3 ? 'smith' : chooseVillageProfession(type,false);
      const house=planHouse(state,village,x,groundY,profession);
      addHumanEdge(state,road,house.houseNode,'walk');
      addHumanEdge(state,road,house.workNode,'walk');
      previous=road;
    }
    addHumanEdge(state,previous,towers[1].baseNode,'walk');
    const channel=biome==='snow_plains'?BLOCK.SNOW:biome==='desert'?BLOCK.AIR:BLOCK.WATER;
    village.fields=[];
    for(const x of [3,WORLD_W-22]) {
      const width=18;
      prepareVillageGround(state,x-1,x+width,groundY,type);
      if(Game.farming.createField(state,x,groundY,width,channel)) village.fields.push({x,y:groundY,width});
    }
    village.field=village.fields[1];
    village.entrances = [leftX+18,rightX-18];
    for(let x=0;x<WORLD_W;x++) setBlock(state,x,WORLD_H-1,BLOCK.BEDROCK);
    // Choose a clear two-block-high spawn inside the village, near its centre.
    let spawnX=village.centerX;
    for(let offset=0;offset<36;offset++) {
      const x=village.centerX+offset;
      if(!Game.world.blockSolid(getBlock(state,x,groundY-2)) && !Game.world.blockSolid(getBlock(state,x,groundY-3))) {spawnX=x;break;}
    }
    state.player.x=spawnX*TILE+2;
    state.player.y=(groundY-3)*TILE;
  }

  function generateWorld(state) {
    const { WORLD_W } = Game.constants;
    const worldType = state.worldMeta && state.worldMeta.worldType ? state.worldMeta.worldType : 'normal';
    const singleBiome = state.worldMeta && state.worldMeta.singleBiome ? state.worldMeta.singleBiome : 'forest';
    const cavernBiome = state.worldMeta && state.worldMeta.cavernBiome ? state.worldMeta.cavernBiome : 'mix';
    const surfaceFluidColumns = new Set();
    state.spiders.length = 0;
    state.humans.length = 0;
    state.dwarves.length = 0;
    state.doors = {};
    state.fireCaves = { region: null, shrine: null };
    state.firePyramid = null;
    state.fireBoss = null;
    state.waterWell = null;
    state.waterCaves = null;
    state.airCaves = null;
    state.airGuardian = null;
    state.kraken = null;
    state.quake = null;
    ensureClimateAt(state);
    state.humanSettlements = { villages: [], nodes: [], edges: [] };
    state.dwarfColony = {
      homes: [],
      stockpiles: [],
      halls: [],
      shafts: [],
      worksites: [],
      nodes: [],
      edges: [],
      settlements: [],
    };

    if (worldType === 'infinite_village') {
      generateInfiniteVillageWorld(state, singleBiome);
      return;
    }

    if (worldType === 'seasons') {
      generateSingleBiomeWorld(state, 'plains');
      generateAirCaves(state);
      return;
    }

    if (worldType === 'flat') {
      generateFlatWorld(state);
      return;
    }

    if (worldType === 'single_biome') {
      generateSingleBiomeWorld(state, singleBiome);
      return;
    }

    if (worldType === 'floating_islands') {
      generateFloatingIslandsWorld(state);
      return;
    }

    if (worldType === 'cavern') {
      generateCavernWorld(state, cavernBiome);
      return;
    }

    generateBiomeBands(state);
    ensureDesertSegment(state);
    ensureVolcanoSegment(state);
    ensureSequoiaSegment(state);
    if (state.worldMeta.newGeneration) {
      Game.mountains.reserveValley(state);
      Game.natureBiomes?.ensureBands(state);
      balanceSurfaceBands(state);
      Game.mountains.shape(state);
    } else {
      Game.mountains.shape(state, true);
      Game.natureBiomes?.ensureBands(state);
    }
    state.cavesMountains.baseBiomes = state.biomeAt.slice();
    smoothSurface(state, 1);
    flattenPlains(state);
    addPlainMicroRelief(state);
    Game.biomeTransitions?.smooth(state);

    const volcanoSegments = [];
    let x = 0;
    while (x < WORLD_W) {
      if (state.biomeAt[x] !== 'volcano') {
        x += 1;
        continue;
      }
      const start = x;
      while (x < WORLD_W && state.biomeAt[x] === 'volcano') x += 1;
      const end = x - 1;
      volcanoSegments.push({ start, end, center: Math.floor((start + end) / 2) });
    }
    shapeVolcanoes(state, volcanoSegments);
    if (state.worldMeta.newGeneration) gradeBiomeEdges(state);

    if (state.worldMeta.newGeneration && worldType === 'normal') {
      const desert = findBiomeSegments(state,'desert').sort((a,b)=>(b.end-b.start)-(a.end-a.start))[0];
      if (desert && desert.end-desert.start>=49) {
        const margin = Math.min(29, Math.floor((desert.end-desert.start)/2));
        const center = desert.center < WORLD_W/2 ? desert.start+margin : desert.end-margin;
        state._oasisCenter = center;
        for (let x=center-23; x<=center+23; x++) surfaceFluidColumns.add(x);
      }
    }
    const basins = planSurfaceBasins(state,surfaceFluidColumns);

    fillTerrain(state);
    carveUpperCaves(state);
    generateMineshafts(state);
    generateMineEntranceShafts(state, surfaceFluidColumns);
    Game.corridors.deepCaves(state);
    generateDwarfCaverns(state);
    generateDeepZones(state, volcanoSegments);
    generateFireCaves(state);
    generateWaterCaves(state);
    generateAirCaves(state);
    for (const segment of volcanoSegments) carveVolcanoCore(state, segment);
    generateCoalOre(state);
    generateIronOre(state);
    generateGoldOre(state);
    generateDeepOre(state);
    reinforceSurfaceLayer(state, surfaceFluidColumns);
    if (state.worldMeta.newGeneration) {
      removeFloatingDebris(state);
      reinforceSurfaceLayer(state,surfaceFluidColumns);
      carveCaveEntrances(state,surfaceFluidColumns,Math.floor(rand(6,10)));
      planSurface(state,surfaceFluidColumns,null);
    } else {
      plantTrees(state, surfaceFluidColumns);
      removeFloatingDebris(state);
      reinforceSurfaceLayer(state, surfaceFluidColumns);
      carveCaveEntrances(state, surfaceFluidColumns, Math.floor(rand(6, 10)));
      generateWaterWell(state);
      generateVillages(state);
      generateFirePyramid(state);
      plantDesertFlora(state, surfaceFluidColumns);
    }

    for (let tx = 0; tx < WORLD_W; tx += 1) setBlock(state, tx, WORLD_H - 1, BLOCK.BEDROCK);

    fillSurfaceBasins(state,basins);
    const spawnX = chooseSpawnColumn(state, surfaceFluidColumns);
    state.player.x = spawnX * TILE;
    state.player.y = (state.surfaceAt[spawnX] - 3) * TILE;
  }

  function carveFireArrivalChamber(state, centerX, portalY) {
    const { WORLD_W } = Game.constants;
    for (let tx = centerX - 10; tx <= centerX + 10; tx += 1) {
      if (tx < 0 || tx >= WORLD_W) continue;
      state.biomeAt[tx] = 'red_land';
    }
    for (let tx = centerX - 8; tx <= centerX + 8; tx += 1) {
      for (let ty = portalY - 7; ty <= portalY + 5; ty += 1) {
        if (tx <= 1 || tx >= WORLD_W - 2 || ty <= 1 || ty >= WORLD_H - 2) continue;
        const shell = tx === centerX - 8 || tx === centerX + 8 || ty === portalY - 7 || ty === portalY + 5;
        setBlock(state, tx, ty, shell ? BLOCK.BASALT : BLOCK.AIR);
      }
      setBlock(state, tx, portalY + 6, BLOCK.BASALT);
      if (tx >= centerX - 3 && tx <= centerX + 3) setBlock(state, tx, portalY + 4, BLOCK.BLACKSTONE);
    }
    setBlock(state, centerX, portalY, BLOCK.FIRE_PORTAL);
    setBlock(state, centerX - 4, portalY + 3, BLOCK.TORCH);
    setBlock(state, centerX + 4, portalY + 3, BLOCK.TORCH);
  }

  function spawnFireGuard(state, tx, walkFloor, dir = 1, role = 'guard') {
    state.fireGuards.push({
      x: tx * TILE + 1,
      y: (walkFloor - 2) * TILE,
      w: 14,
      h: 24,
      vx: 0,
      vy: 0,
      onGround: false,
      hp: 50,
      maxHp: 50,
      dir,
      attackCd: 0,
      jumpCd: 0,
      obstacleTimer: 0,
      patrolTimer: rand(1.2, 3.6),
      role,
      breakTimer: 0,
      miningSwing: 0,
    });
  }

  function carveFireCastleRoad(state, x0, x1, roadY) {
    for (let tx = x0; tx <= x1; tx += 1) {
      for (let ty = roadY - 1; ty <= roadY; ty += 1) setBlock(state, tx, ty, BLOCK.BLACKSTONE);
      if (tx % 8 === 0) {
        setBlock(state, tx, roadY - 2, BLOCK.PILLAR);
        setBlock(state, tx, roadY - 3, BLOCK.TORCH);
      }
      for (let ty = roadY - 8; ty < roadY - 1; ty += 1) {
        if (ty > 2) setBlock(state, tx, ty, BLOCK.AIR);
      }
    }
  }

  // Coordinates inside a palace are offsets from the throne and heights above the walking surface.
  function castleBuilder(state, centerX, floorY, radius, height, stone, trim, medium = BLOCK.AIR) {
    const x0 = centerX - radius;
    const x1 = centerX + radius;
    const castle = { x0, x1, centerX, baseY: floorY, floorY, topY: floorY - height,
      throneX: centerX, throneY: floorY - 1 };
    function put(x, h, id, layer = 1) {
      const tx = centerX + x;
      const ty = floorY - h;
      if (Game.layers.at(state, tx, ty) !== layer) setBlock(state, tx, ty, BLOCK.AIR);
      setBlock(state, tx, ty, id, layer);
    }
    function row(l, r, h, id, layer) {
      for (let x = l; x <= r; x++) put(x, h, id, layer);
    }
    function column(x, bottom, top, id, layer) {
      for (let h = bottom; h <= top; h++) put(x, h, id, layer);
    }
    // Clear both approaches too, including any plants or rock on the walking layer.
    for (let x = -radius - 7; x <= radius + 7; x++) {
      const d = Math.abs(x);
      column(x, 1, d <= radius ? height : 6, medium);
      column(x, -2, -1, stone);
      put(x, 0, d <= radius && d % 6 === 0 ? trim : stone);
    }
    function pier(x, h) {
      column(x, 1, h, stone, 2);
      for (const y of [1, h - 1]) row(x - 1, x + 1, y, trim, 2);
      put(x, 4, BLOCK.TORCH);
    }
    function throne(back, jewel) {
      row(-3, 3, 1, trim, 2);
      for (let x = -2; x <= 2; x++) {
        const h = 6 - Math.abs(x);
        column(x, 2, h, back, 2);
        put(x, h, trim, 3);
      }
      put(0, 5, jewel, 3);
      for (const side of [-1, 1]) {
        column(side * 2, 1, 2, trim, 3);
        put(side * 2, 3, BLOCK.TORCH);
      }
    }
    function gallery(side, inner, level, wall, accent) {
      for (let d = inner; d <= radius; d++) {
        put(side * d, level, d % 3 ? stone : trim);
        column(side * d, level + 1, level + 5, wall, 2);
        if (d === inner || d === radius) column(side * d, level + 1, level + 5, trim);
        if (d === inner + 2 || d === radius - 2) {
          column(side * d, level + 2, level + 4, medium);
          put(side * d, level + 2, BLOCK.TORCH);
        }
      }
      put(side * (inner + 1), level + 1, side < 0 ? BLOCK.PILLOW : accent, 2);
      put(side * (inner + 2), level + 1, side < 0 ? BLOCK.CHEST : BLOCK.PLANK, 2);
      const chestX = side * (radius - 1);
      put(chestX, level + 1, BLOCK.CHEST);
      const chest = ensureChestAt(state, centerX + chestX, floorY - level - 1);
      chest.slots[0] = createItemStack(side < 0 ? ITEM.BREAD : ITEM.COAL, 3);
      column(side * (radius - 3), 1, level + 1, medium === BLOCK.WATER ? medium : BLOCK.LADDER);
    }
    return { castle, put, column, pier, throne, gallery };
  }

  function buildFireKingCastle(state, centerX, roadY) {
    const floor = roadY - 1;
    const { castle, put, column, pier, throne, gallery } =
      castleBuilder(state, centerX, floor, 22, 23, BLOCK.BLACKSTONE, BLOCK.BASALT);
    for (let x = -14; x <= 14; x++) {
      const h = 14 + Math.floor((14 - Math.abs(x)) / 3);
      column(x, 1, h - 1, BLOCK.BASALT, 2);
      put(x, h, BLOCK.RED_EARTH);
      put(x, h + 1, BLOCK.ASH_STONE);
      if (Math.abs(x) % 4 === 0) put(x, h + 2, BLOCK.TORCH);
    }
    for (const s of [-1, 1]) {
      for (const d of [6, 11]) {
        column(s * d, 7, 13, BLOCK.RED_EARTH, 3);
        column(s * (d + 1), 8, 13, BLOCK.RED_EARTH, 3);
        put(s * d, 6, BLOCK.TORCH);
      }
      pier(s * 14, 7);
      pier(s * 22, 7);
      gallery(s, 14, 7, BLOCK.ASH_STONE, BLOCK.FURNACE);
      for (let d = 14; d <= 22; d++) {
        const x = s * d;
        column(x, 13, 14, BLOCK.BLACKSTONE);
        column(x, 15, 20, BLOCK.RED_EARTH, 2);
        if (d % 2 === 0) column(x, 21, 22, BLOCK.ASH_STONE);
        put(x, 20, BLOCK.ASH_STONE);
        if (d === 14 || d === 22) {
          column(x, 15, 21, BLOCK.ASH_STONE);
          put(x, 23, BLOCK.TORCH);
        }
        if (d === 16 || d === 20) column(x, 16, 18, BLOCK.AIR);
      }
      column(s * 19, 8, 15, BLOCK.LADDER);
      column(s * 22, 5, 6, BLOCK.ASH_STONE);
      put(s * 17, 16, BLOCK.TORCH);
    }
    throne(BLOCK.RED_EARTH, BLOCK.GOLD_ORE);
    return { ...castle, baseY: roadY, roofY: floor - 14, throneFloorY: floor,
      guardSpots: [-18, -10, 10, 18, -17, 17, -16, 16].map((dx, i) =>
        ({ tx: centerX + dx, ty: floor - (i < 4 ? 0 : i < 6 ? 7 : 14) })) };
  }

  function buildFireDungeon(state, centerX, baseY) {
    const width = 28;
    const x0 = centerX - Math.floor(width / 2);
    const x1 = x0 + width - 1;
    const roofY = baseY - 14;
    const cageX0 = centerX - 4;
    const cageX1 = centerX + 4;
    const cageY0 = baseY - 10;
    const cageY1 = baseY - 3;

    for (let tx = x0; tx <= x1; tx += 1) {
      for (let ty = roofY; ty <= baseY; ty += 1) setBlock(state, tx, ty, BLOCK.BLACKSTONE);
    }

    carveRect(state, x0 + 2, roofY + 2, x1 - 2, baseY - 2, BLOCK.AIR);
    for (let tx = x0; tx <= x1; tx += 2) setBlock(state, tx, roofY, BLOCK.BLACKSTONE);
    for (let tx = x0 + 2; tx <= x1 - 2; tx += 5) setBlock(state, tx, baseY - 4, BLOCK.TORCH);
    for (let tx = x0 + 3; tx <= x1 - 3; tx += 4) setBlock(state, tx, roofY + 4, BLOCK.BLACKSTONE);

    for (let ty = cageY0; ty <= cageY1; ty += 1) {
      setBlock(state, cageX0, ty, BLOCK.FIRE_SEAL);
      setBlock(state, cageX1, ty, BLOCK.FIRE_SEAL);
    }
    for (let tx = cageX0; tx <= cageX1; tx += 1) {
      setBlock(state, tx, cageY0, BLOCK.FIRE_SEAL);
      setBlock(state, tx, cageY1, BLOCK.FIRE_SEAL);
    }
    carveRect(state, cageX0 + 1, cageY0 + 1, cageX1 - 1, cageY1 - 1, BLOCK.AIR);
    setBlock(state, centerX, cageY1 - 1, BLOCK.FIRE_SEAL);

    return {
      x0,
      x1,
      y0: roofY,
      y1: baseY,
      centerX,
      centerY: Math.floor((roofY + baseY) / 2),
      cageX0,
      cageX1,
      cageY0,
      cageY1,
      sealX: centerX,
      sealY: cageY1 - 1,
    };
  }

  function carveFireDungeonAccess(state, dungeon, roadY) {
    const shaftX = dungeon.x0 + 3;
    const shaftTopY = roadY - 1;
    const shaftBottomY = dungeon.y0 + 3;
    for (let ty = shaftTopY; ty <= shaftBottomY; ty += 1) {
      setBlock(state, shaftX, ty, BLOCK.AIR);
      setBlock(state, shaftX + 1, ty, BLOCK.AIR);
      setBlock(state, shaftX - 1, ty, BLOCK.BLACKSTONE);
      setBlock(state, shaftX + 2, ty, BLOCK.BLACKSTONE);
      setBlock(state, shaftX, ty, BLOCK.LADDER);
    }
    for (let tx = shaftX; tx <= dungeon.x0 + 4; tx += 1) {
      setBlock(state, tx, shaftBottomY, BLOCK.AIR);
      setBlock(state, tx, shaftBottomY + 1, BLOCK.AIR);
      setBlock(state, tx, shaftBottomY + 2, BLOCK.BLACKSTONE);
    }
    setBlock(state, shaftX - 1, shaftTopY, BLOCK.TORCH);
    setBlock(state, dungeon.x0 + 4, shaftBottomY, BLOCK.TORCH);
    return { shaftX, shaftTopY, shaftBottomY };
  }

  function decorateAshFields(state, x0, x1, floorProfile) {
    for (let tx = x0; tx <= x1; tx += 1) {
      state.biomeAt[tx] = 'ash_fields';
      const floorY = floorProfile[tx];
      if (!Number.isFinite(floorY)) continue;
      setBlock(state, tx, floorY, BLOCK.ASH);
      if (getBlock(state, tx, floorY + 1) !== BLOCK.LAVA) setBlock(state, tx, floorY + 1, BLOCK.ASH);
      for (let depth = 2; depth <= 5; depth += 1) {
        const yy = floorY + depth;
        if (getBlock(state, tx, yy) === BLOCK.LAVA) break;
        if (getBlock(state, tx, yy) !== BLOCK.AIR) setBlock(state, tx, yy, BLOCK.ASH_STONE);
      }
      if (getBlock(state, tx, floorY - 1) === BLOCK.AIR) {
        const roll = Math.random();
        if (roll < 0.09) setBlock(state, tx, floorY - 1, BLOCK.EMBER_SHRUB);
        else if (roll < 0.16) setBlock(state, tx, floorY - 1, BLOCK.DRY_BUSH);
      }
    }
  }

  function decorateBlazingGardens(state, x0, x1, floorProfile) {
    for (let tx = x0; tx <= x1; tx += 1) {
      state.biomeAt[tx] = 'blazing_gardens';
      const floorY = floorProfile[tx];
      if (!Number.isFinite(floorY)) continue;
      setBlock(state, tx, floorY, BLOCK.RED_EARTH);
      if (getBlock(state, tx, floorY + 1) !== BLOCK.LAVA) setBlock(state, tx, floorY + 1, BLOCK.RED_EARTH);
      for (let depth = 2; depth <= 4; depth += 1) {
        const yy = floorY + depth;
        if (getBlock(state, tx, yy) === BLOCK.LAVA) break;
        if (getBlock(state, tx, yy) !== BLOCK.AIR) setBlock(state, tx, yy, depth === 2 ? BLOCK.ASH_STONE : BLOCK.BASALT);
      }
      if (getBlock(state, tx, floorY - 1) === BLOCK.AIR) {
        const roll = Math.random();
        if (roll < 0.18) setBlock(state, tx, floorY - 1, BLOCK.EMBER_FLOWER);
        else if (roll < 0.31) setBlock(state, tx, floorY - 1, BLOCK.EMBER_SHRUB);
      }
    }
  }

  function buildBurnedTower(state, centerX, floorY) {
    const {x0,x1,topY}=Game.ancientSites.tower(state,centerX,floorY);
    const chestPositions = [
      [centerX + 2, floorY - 2],
      [centerX - 1, floorY - 14],
      [centerX + 1, topY + 2],
    ];
    for (const [tx, ty] of chestPositions) {
      setBlock(state, tx, ty, BLOCK.AIR);
      setBlock(state, tx, ty, BLOCK.CHEST, 1);
      ensureChestAt(state, tx, ty, null);
      clearChestSlots(state.chests[chestKey(tx, ty)]);
    }

    const mapChest = state.chests[chestKey(centerX + 2, floorY - 2)];
    mapChest.slots[0] = createItemStack(ITEM.CHARRED_MAP, 1);
    mapChest.slots[1] = createItemStack(ITEM.BREAD, 3);
    mapChest.slots[2] = createItemStack(ITEM.COAL, 6);

    const midChest = state.chests[chestKey(centerX - 1, floorY - 14)];
    midChest.slots[0] = createItemStack(ITEM.RAW_IRON, 4);
    midChest.slots[1] = createItemStack(ITEM.RAW_GOLD, 2);
    midChest.slots[2] = createItemStack(ITEM.FIRE_CRYSTAL, 1);

    const topChest = state.chests[chestKey(centerX + 1, topY + 2)];
    topChest.slots[0] = createItemStack(ITEM.IRON_INGOT, 3);
    topChest.slots[1] = createItemStack(ITEM.COIN, 7);
    topChest.slots[2] = createItemStack(ITEM.COAL, 5);

    return { x0, x1, topY, floorY, centerX };
  }

  function buildAshCache(state, tx, floorY) {
    const ty = Math.min(WORLD_H - 5, floorY + 13);
    Game.ancientSites.vault(state,tx,ty);
    setBlock(state, tx, ty, BLOCK.CHEST);
    ensureChestAt(state, tx, ty, null);
    const chest = state.chests[chestKey(tx, ty)];
    clearChestSlots(chest);
    chest.slots[0] = createItemStack(ITEM.GOLD_INGOT, 8);
    chest.slots[1] = createItemStack(ITEM.BIG_DIAMOND, 1);
    chest.slots[2] = createItemStack(ITEM.FIRE_CRYSTAL, 3);
    chest.slots[3] = createItemStack(ITEM.COIN, 16);
    chest.slots[4] = createItemStack(ITEM.IRON_INGOT, 5);
    chest.slots[5] = createItemStack(ITEM.EMBER_CORE, 1);
    return { tx, ty, visited: false, guardianSpawned: false, guardianDefeated: false };
  }

  // Interpolate ridges and basins before placing dimension landmarks.
  function dimensionRelief(state, width) {
    phase(1);
    const markers = [];
    if (state.worldMeta.newGeneration) {
      for (let x=0;x<width;x+=24) {
        markers.push({start:x,end:Math.min(width-1,x+23),biome:Math.random()<0.5?'ridge':'basin'});
      }
    }
    phase(2);
    const regions = mergeMarkers(markers);
    phase(3);
    const heights = new Float32Array(width);
    for (const {start,end,biome} of regions) {
      const amplitude = rand(.55,1)*(biome==='ridge'?-1:1);
      const shift = rand(0,20);
      for (let x=start;x<=end;x++) {
        const edge = Math.min(1,(x-start)/10,(end-x)/10);
        heights[x] = edge*amplitude*(.75+.25*Math.sin((x+shift)/12))+.12*Math.sin(x/4);
      }
    }
    return heights;
  }

  // Reserve the entire approach to each landmark before stamping its blocks.
  function landmarks(s, proposals) {
    phase(4);
    const sites = proposals.map(([x,r])=>({x,r}));
    phase(5);
    if (s.worldMeta.newGeneration) {
      const placed = [];
      for (const site of sites) {
        const fits = x => x-site.r>0 && x+site.r<Game.constants.WORLD_W-1 &&
          placed.every(p=>Math.abs(p.x-x)>p.r+site.r+1);
        for (let offset=0;offset<Game.constants.WORLD_W;offset++) {
          const x = fits(site.x+offset) ? site.x+offset : fits(site.x-offset) ? site.x-offset : null;
          if (x==null) continue;
          site.x=x;
          placed.push(site);
          break;
        }
        if (!placed.includes(site)) throw new Error('Нет места для постройки');
      }
    }
    phase(6);
    return sites.map(site=>site.x);
  }

  function generateFireDimension(state) {
    const relief = dimensionRelief(state,Game.constants.WORLD_W);
    const { WORLD_W } = Game.constants;
    state.world = createGrid();
    state.biomeAt = Array(WORLD_W).fill('red_land');
    state.climateAt = Array(WORLD_W).fill(CLIMATE.WARM);
    state.surfaceAt = Array(WORLD_W).fill(8);
    state.animals = [];
    state.zombies = [];
    state.spiders = [];
    state.fireGuards = [];
    state.humans = [];
    state.dwarves = [];
    state.humanSettlements = { villages: [], nodes: [], edges: [] };
    state.dwarfColony = { homes: [], stockpiles: [], halls: [], shafts: [], worksites: [], nodes: [], edges: [], settlements: [] };
    state.foods = [];
    state.chests = {};
    state.furnaces = {};
    state.doors = {};
    state.fireCaves = { region: null, shrine: null };
    state.firePyramid = null;
    state.fireBoss = null;
    state.fireKing = null;
    state.fireDungeon = null;
    state.friendlyFireKing = null;
    state.waterCaves = null;
    state.waterWell = null;
    state.kraken = null;
    state.quake = null;
    state.zombieSpawnTick = 0;
    state.zombieCaveSpawnTick = 0;
    state.spiderSpawnTick = 0;
    state.spiderCaveSpawnTick = 0;
    state.fluidTick = 0;

    const lavaLakeStart = Math.floor(WORLD_H * 0.56);
    const modern = state.worldMeta.interworld;
    const origin = Math.floor(WORLD_W / 2);
    const ashX = modern ? origin - Math.floor(rand(240,275)) : 92;
    const gardenX = modern ? origin + Math.floor(rand(141,168)) : 518;
    const ashRange = { x0: ashX, x1: ashX + (modern ? Math.floor(rand(62,78)) : 60) };
    const gardenRange = { x0: gardenX, x1: gardenX + (modern ? Math.floor(rand(61,74)) : 68) };
    const offset = modern ? rand(0,500) : 0;
    const lavaSegments = [];
    let x = 20;
    while (x < WORLD_W - 24) {
      const warmGap = Math.floor(rand(52, 104));
      x += warmGap;
      if (x >= WORLD_W - 24) break;
      const len = Math.floor(rand(20, 42));
      lavaSegments.push({ x0: x, x1: Math.min(WORLD_W - 20, x + len) });
      x += len;
    }
    for (const segment of lavaSegments) {
      for (let tx = segment.x0; tx <= segment.x1; tx += 1) state.biomeAt[tx] = 'lava_lake';
    }

    const ceil = Array(WORLD_W).fill(8);
    const floor = Array(WORLD_W).fill(lavaLakeStart - 24);
    for (let tx = 0; tx < WORLD_W; tx += 1) {
      const ceiling = Math.round(8 + Math.sin((tx+offset) / 21) * 1.8 + Math.sin(tx / 9) * 1.1);
      let floorY = Math.round(40 + relief[tx]*8 + Math.sin((tx+offset) / 31) * 4 + Math.sin(tx / 14) * 2.3);
      if (state.biomeAt[tx] === 'lava_lake') floorY += 3;
      ceil[tx] = clamp(ceiling, 6, 13);
      floor[tx] = clamp(floorY, 32, lavaLakeStart - 6);
      state.surfaceAt[tx] = ceil[tx];
      for (let ty = 0; ty < WORLD_H; ty += 1) {
        if (ty === WORLD_H - 1) {
          setBlock(state, tx, ty, BLOCK.BEDROCK);
          continue;
        }
        if (ty >= lavaLakeStart) {
          setBlock(state, tx, ty, ty < WORLD_H - 1 ? BLOCK.LAVA : BLOCK.BEDROCK);
          continue;
        }
        if (ty <= ceil[tx] || ty >= floor[tx]) {
          const useRed = state.biomeAt[tx] === 'red_land' && (ty >= floor[tx] - 5 || (ty > ceil[tx] && Math.sin((tx + ty) / 8) > 0.35));
          setBlock(state, tx, ty, useRed ? BLOCK.RED_EARTH : BLOCK.BASALT);
        } else {
          setBlock(state, tx, ty, BLOCK.AIR);
        }
      }
      if (state.biomeAt[tx] === 'lava_lake') {
        const lavaTop = floor[tx] - Math.floor(rand(2, 5));
        for (let ty = lavaTop; ty < floor[tx]; ty += 1) setBlock(state, tx, ty, BLOCK.LAVA);
        for (let ty = lavaTop - 2; ty < lavaTop; ty += 1) if (getBlock(state, tx, ty) !== BLOCK.LAVA) setBlock(state, tx, ty, BLOCK.BASALT);
      }
    }

    for (let tx = 2; tx < WORLD_W - 2; tx += 1) {
      for (let ty = ceil[tx] + 1; ty < floor[tx] - 1; ty += 1) {
        const noise = Math.sin(tx / 19) + Math.sin(ty / 11) + Math.sin((tx + ty) / 17);
        if (state.biomeAt[tx] === 'red_land' && noise > 1.85 && ty > lavaLakeStart - 24) setBlock(state, tx, ty, BLOCK.RED_EARTH);
        if (state.biomeAt[tx] === 'lava_lake' && noise > 1.65 && ty < floor[tx] - 6) setBlock(state, tx, ty, BLOCK.BASALT);
      }
    }

    if (modern) Game.interworld.landscape(state, floor, ceil, ashRange, gardenRange);
    decorateAshFields(state, ashRange.x0, ashRange.x1, floor);
    decorateBlazingGardens(state, gardenRange.x0, gardenRange.x1, floor);

    const [portalX,castleCenterX,dungeonCenterX] = landmarks(state,[[origin,18],[WORLD_W-72,36],[origin-132,27]]);
    const portalY = modern ? 32 : Math.floor((ceil[portalX] + floor[portalX]) / 2);
    carveFireArrivalChamber(state, portalX, portalY);
    for (let tx = portalX - 18; tx <= portalX + 18; tx += 1) {
      if (tx < 2 || tx >= WORLD_W - 2) continue;
      for (let ty = portalY - 6; ty <= portalY + 4; ty += 1) {
        if (ty > 1 && ty < lavaLakeStart - 1 && getBlock(state, tx, ty) !== BLOCK.LAVA) setBlock(state, tx, ty, BLOCK.AIR);
      }
      if (getBlock(state, tx, portalY + 5) === BLOCK.AIR) setBlock(state, tx, portalY + 5, BLOCK.BASALT);
    }

    const roadY = modern ? 35 : Math.min(lavaLakeStart - 10, Math.max(portalY + 9, floor[Math.min(WORLD_W - 1, castleCenterX)] - 2));
    carveFireCastleRoad(state, portalX + 12, castleCenterX - 23, roadY);
    const castle = buildFireKingCastle(state, castleCenterX, roadY);
    const dungeonBaseY = modern ? 65 : Math.min(lavaLakeStart - 10, Math.max(roadY + 18, floor[dungeonCenterX] + 10));
    const fireDungeon = buildFireDungeon(state, dungeonCenterX, dungeonBaseY);
    const dungeonAccess = carveFireDungeonAccess(state, fireDungeon, roadY);
    const burnedTower = buildBurnedTower(state, ashX+32, floor[ashX+32]);
    const ashCache = buildAshCache(state, ashX+54, floor[ashX+54]);

    phase(7);
    if (state.worldMeta.newGeneration) {
      for (let x=10;x<ashRange.x0-10;x+=9) {
        if (state.biomeAt[x]==='red_land' && getBlock(state,x,floor[x]-1)===BLOCK.AIR)
          setBlock(state,x,floor[x]-1,BLOCK.DRY_BUSH,3);
      }
    }
    phase(8);
    for (const spot of castle.guardSpots) {
      spawnFireGuard(state, spot.tx, spot.ty, spot.tx < castleCenterX ? 1 : -1);
    }
    for (let tx = portalX + 24; tx < castle.x0 - 4; tx += 18) {
      const role = tx < portalX + 80 ? 'destroyer' : 'guard';
      spawnFireGuard(state, tx, roadY - 1, Math.random() < 0.5 ? -1 : 1, role);
    }

    let guardsPlaced = 0;
    for (let attempt = 0; attempt < 120 && guardsPlaced < 7; attempt += 1) {
      const tx = Math.floor(rand(12, WORLD_W - 12));
      const walkFloor = floor[tx] - 1;
      if (state.biomeAt[tx] !== 'red_land') continue;
      if (Math.abs(tx - portalX) < 26) continue;
      if (tx >= castle.x0 - 8 && tx <= castle.x1 + 8) continue;
      if (walkFloor >= lavaLakeStart - 1 || walkFloor <= ceil[tx] + 3) continue;
      if (getBlock(state, tx, walkFloor - 1) !== BLOCK.AIR) continue;
      if (getBlock(state, tx, walkFloor) === BLOCK.LAVA || getBlock(state, tx, walkFloor + 1) === BLOCK.LAVA) continue;
      spawnFireGuard(state, tx, walkFloor, Math.random() < 0.5 ? -1 : 1);
      guardsPlaced += 1;
    }

    state.fireWorldMeta = {
      portalX,
      portalY,
      lavaLakeStart,
      castle,
      fireDungeon: { ...fireDungeon, access: dungeonAccess },
      burnedTower,
      ashCache,
      road: { x0: portalX + 12, x1: castleCenterX - 23, y: roadY },
      name: 'Огненный мир',
    };
    state.fireDungeon = {
      ...fireDungeon,
      access: dungeonAccess,
      released: false,
      giftGiven: false,
    };
    state.friendlyFireKing = {
      x: fireDungeon.centerX * TILE - 16,
      y: (fireDungeon.sealY - 5) * TILE,
      w: 32,
      h: 56,
      freed: false,
      state: 'sealed',
      stateTimer: 0,
      name: 'Добрый огненный король',
    };
    state.fireKing = {
      x: castle.throneX * TILE - 40,
      y: (castle.floorY - 10) * TILE,
      w: 5 * TILE,
      h: 10 * TILE,
      vx: 0,
      vy: 0,
      onGround: false,
      hp: 100,
      maxHp: 100,
      attackCd: 0,
      phaseTimer: 0,
      phase: 'idle',
      dir: -1,
      awakened: false,
      summonStage: 0,
      castleCenterX: castle.throneX,
      castleBaseY: castle.baseY,
      isBoss: true,
      name: 'Огненный король',
    };
    state.player.x = portalX * TILE;
    state.player.y = (portalY - 2) * TILE;
  }

  function clearMobSpawns(state) {
    // Test the whole body against the finished foreground, including castle walls.
    for (const group of [state.waterfolk,state.windfolk,state.fireGuards,state.zombies,state.spiders,state.animals]) {
      for (const mob of group || []) {
        const fits = (x,y) => {
          for (let tx=Math.floor(x/TILE);tx<=Math.floor((x+mob.w-1)/TILE);tx++) {
            for (let ty=Math.floor(y/TILE);ty<=Math.floor((y+mob.h-1)/TILE);ty++) {
              const id=getBlock(state,tx,ty,mob.layer || 1);
              if (Game.world.blockSolid(id) || id===BLOCK.LAVA) return false;
            }
          }
          return true;
        };
        if (fits(mob.x,mob.y)) continue;
        search: for (let radius=1;radius<=12;radius++) {
          for (let dx=-radius;dx<=radius;dx++) {
            const dy=radius-Math.abs(dx);
            for (const offset of [-dy,dy]) {
              const x=mob.x+dx*TILE, y=mob.y+offset*TILE;
              if (!fits(x,y)) continue;
              mob.x=x;
              mob.y=y;
              if (Number.isFinite(mob.anchorX)) mob.anchorX=x;
              if (Number.isFinite(mob.anchorY)) mob.anchorY=y;
              break search;
            }
          }
        }
      }
    }
  }

  function dimensionBundle(meta,seed,name,generate) {
    // Preparing a portal destination must not resize the map still being played.
    const previousWidth = Game.constants.WORLD_W;
    try {
      const temp = createGameState({ ...meta, width: Game.constants.DIMENSION_WIDTH });
      temp._newLayerWorld = true;
      if (name!=='end' || temp.worldMeta.interworld) temp.activeDimension = name;
      withSeed(`${seed || ''}:${name}`, () => {
        generate(temp);
        if (temp.worldMeta.interworld) Game.interworld.finish(temp);
      });
      Game.layers.initialize(temp);
      if (temp.worldMeta.newGeneration) clearMobSpawns(temp);
      return captureDimensionState(temp);
    } finally {
      Game.constants.WORLD_W = previousWidth;
    }
  }

  function generateFireDimensionBundle(worldMeta, seed) {
    return dimensionBundle(worldMeta,seed,'fire',generateFireDimension);
  }

  function buildWaterHouse(state, centerX, baseY, width = 10, height = 6) {
    const x0 = centerX - Math.floor(width / 2);
    const x1 = x0 + width - 1;
    const y0 = baseY - height + 1;
    const y1 = baseY;
    for (let tx = x0; tx <= x1; tx += 1) {
      for (let ty = y0; ty <= y1; ty += 1) {
        const border = tx === x0 || tx === x1 || ty === y0 || ty === y1;
        setBlock(state, tx, ty, border ? BLOCK.WATER_FRAME : BLOCK.WATER);
      }
    }
    const doorX = centerX;
    for (let ty = y1 - 2; ty <= y1 - 1; ty += 1) setBlock(state, doorX, ty, BLOCK.WATER);
    for (let tx = x0 + 2; tx <= x1 - 2; tx += 3) {
      if (tx === doorX) continue;
      setBlock(state, tx, y0, BLOCK.WATER);
    }
    const bedX = x0 + 2;
    const bedY = y1 - 1;
    setBlock(state, bedX, bedY, BLOCK.PILLOW);
    return { x0, x1, y0, y1, centerX, baseY, bedX, bedY };
  }

  function buildWaterRoad(state, x0, x1, y) {
    for (let tx = x0; tx <= x1; tx += 1) {
      setBlock(state, tx, y, BLOCK.WATER_FRAME);
      if (tx % 7 === 0 && tx < x1 - 7) {
        setBlock(state, tx, y - 1, BLOCK.WATER_FRAME);
      } else {
        setBlock(state, tx, y - 1, BLOCK.WATER);
      }
    }
  }

  function buildWaterCastle(state, centerX, baseY) {
    const { castle, put, column, throne, gallery } =
      castleBuilder(state, centerX, baseY, 29, 24, BLOCK.WATER_FRAME, BLOCK.CORAL_STONE, BLOCK.WATER);
    const towers = [];
    const rooms = [];
    function dome(x, r, spring, rise) {
      for (let dx = -r; dx <= r; dx++) {
        const h = spring + Math.round(rise * Math.sqrt(1 - (dx / r) ** 2));
        const edge = Math.abs(dx) === r;
        column(x + dx, edge ? 6 : h - 1, edge ? h + 2 : h, BLOCK.WATER_FRAME);
        put(x + dx, h + 1, BLOCK.CORAL_STONE);
        if (dx % 3 === 0) put(x + dx, h - 2, BLOCK.GLOW_ALGAE);
      }
      put(x, spring + rise + 2, BLOCK.GOLD_CORAL);
    }
    dome(0, 9, 14, 8);
    for (const s of [-1, 1]) {
      for (const [d, r, h] of [[15, 6, 14], [25, 4, 17]]) {
        const x = s * d;
        dome(x, r, h, 5);
        towers.push({ centerX: centerX + x, x0: centerX + x - r, x1: centerX + x + r, topY: baseY - h - 7, baseY });
        rooms.push({ x0: centerX + x - r + 1, x1: centerX + x + r - 1, y0: baseY - h, y1: baseY - 1 });
        for (let i = -2; i <= 2; i++) {
          put(x + i, 1, BLOCK.CORAL_STONE, 2);
          put(x + i, 2, i % 2 ? BLOCK.PINK_CORAL : BLOCK.BLUE_CORAL, 2);
        }
      }
      gallery(s, 21, 7, BLOCK.CORAL_STONE, BLOCK.GOLD_CORAL);
      for (let d = 10; d <= 20; d++) {
        if (d !== 14 && d !== 15) put(s * d, 7, BLOCK.CORAL_STONE);
        if (d % 4 === 0) put(s * d, 8, BLOCK.GLOW_ALGAE);
      }
      for (let d = 1; d <= 4; d++) {
        put(s * d, 12 + d, BLOCK.CORAL_STONE, 2);
        put(s * d, 12 - d, BLOCK.CORAL_STONE, 2);
      }
      column(s * 6, 7, 15, BLOCK.WATER_FRAME, 2);
      put(s * 6, 6, BLOCK.GOLD_CORAL);
      put(s * 6, 5, BLOCK.TORCH);
    }
    column(0, 9, 15, BLOCK.WATER_FRAME, 2);
    put(0, 12, BLOCK.GOLD_CORAL, 3);
    throne(BLOCK.BLUE_CORAL, BLOCK.GOLD_CORAL);
    rooms.push({ x0: centerX - 8, x1: centerX + 8, y0: castle.topY + 2, y1: baseY - 1, throne: true });
    return { ...castle, roadX: castle.x0 + 1, towers, rooms, throneY: baseY - 2 };
  }

  function buildWaterArrivalDome(state, centerX, centerY) {
    const { WORLD_W } = Game.constants;
    const rx = 8;
    const ry = 5;
    const x0 = centerX - rx;
    const x1 = centerX + rx;
    const y0 = centerY - ry;
    const y1 = centerY + ry;
    for (let ty = y0; ty <= y1; ty += 1) {
      for (let tx = x0; tx <= x1; tx += 1) {
        if (tx < 2 || tx >= WORLD_W - 2 || ty < 2 || ty >= WORLD_H - 2) continue;
        const dx = (tx - centerX) / rx;
        const dy = (ty - centerY) / ry;
        const dist = dx * dx + dy * dy;
        if (dist > 1.08) continue;
        if (dist > 0.74) setBlock(state, tx, ty, BLOCK.WATER_FRAME);
        else setBlock(state, tx, ty, BLOCK.AIR);
      }
    }
    setBlock(state, centerX, centerY + 3, BLOCK.WATER_DIMENSION_PORTAL);
    return { cx: centerX, cy: centerY, rx, ry, x0, x1, y0, y1, active: true };
  }

  function plantGoldenFlower(state, tx, ty) {
    const { WORLD_W } = Game.constants;
    if (tx < 2 || tx >= WORLD_W - 2 || ty < 2 || ty >= WORLD_H - 2) return;
    setBlock(state, tx, ty, BLOCK.GOLDEN_FLOWER);
  }

  function carveWaterBiomeFloor(state, x0, x1, baseFloorY, biome) {
    for (let tx = x0; tx <= x1; tx += 1) {
      const local = tx - x0;
      const floorY = Math.round(baseFloorY + Math.sin(local / 9) * 2 + Math.sin(local / 19) * 1.4);
      state.biomeAt[tx] = biome;
      for (let ty = 0; ty < WORLD_H; ty += 1) {
        if (ty === WORLD_H - 1) {
          setBlock(state, tx, ty, BLOCK.BEDROCK);
        } else if (ty >= floorY) {
          const blockId = ty < floorY + 2 ? BLOCK.SAND : BLOCK.STONE;
          setBlock(state, tx, ty, blockId);
        } else {
          setBlock(state, tx, ty, BLOCK.WATER);
        }
      }
    }
  }

  function placeCoralCluster(state, tx, ty) {
    const coralChoices = [BLOCK.PINK_CORAL, BLOCK.BLUE_CORAL, BLOCK.GOLD_CORAL];
    const main = coralChoices[Math.floor(Math.random() * coralChoices.length)];
    setBlock(state, tx, ty, main);
    if (Math.random() < 0.7) setBlock(state, tx - 1, ty, coralChoices[Math.floor(Math.random() * coralChoices.length)]);
    if (Math.random() < 0.7) setBlock(state, tx + 1, ty, coralChoices[Math.floor(Math.random() * coralChoices.length)]);
    if (Math.random() < 0.45) setBlock(state, tx, ty - 1, coralChoices[Math.floor(Math.random() * coralChoices.length)]);
  }

  function decorateCoralGardens(state, x0, x1, baseFloorY) {
    carveWaterBiomeFloor(state, x0, x1, baseFloorY, 'coral_gardens');
    for (let tx = x0 + 2; tx <= x1 - 2; tx += 1) {
      let floorY = 0;
      for (let ty = 1; ty < WORLD_H - 1; ty += 1) {
        if (getBlock(state, tx, ty) !== BLOCK.WATER) {
          floorY = ty;
          break;
        }
      }
      if (!floorY) continue;
      if (Math.random() < 0.22) {
        setBlock(state, tx, floorY, BLOCK.CORAL_STONE);
        setBlock(state, tx, floorY - 1, BLOCK.CORAL_STONE);
        if (Math.random() < 0.4) setBlock(state, tx + (Math.random() < 0.5 ? -1 : 1), floorY, BLOCK.CORAL_STONE);
      }
      if (Math.random() < 0.30) {
        placeCoralCluster(state, tx, floorY - 1);
      }
    }
  }

  function decorateGlowKelpFields(state, x0, x1, baseFloorY) {
    carveWaterBiomeFloor(state, x0, x1, baseFloorY, 'glow_kelp_fields');
    for (let tx = x0 + 2; tx <= x1 - 2; tx += 1) {
      let floorY = 0;
      for (let ty = 1; ty < WORLD_H - 1; ty += 1) {
        if (getBlock(state, tx, ty) !== BLOCK.WATER) {
          floorY = ty;
          break;
        }
      }
      if (!floorY) continue;
      if (Math.random() < 0.25) setBlock(state, tx, floorY, BLOCK.CORAL_STONE);
      if (Math.random() < 0.42) {
        const height = 2 + Math.floor(Math.random() * 5);
        for (let step = 1; step <= height; step += 1) {
          const kelpBlock = step >= height - 1 ? BLOCK.TALL_GLOW_ALGAE : BLOCK.GLOW_ALGAE;
          setBlock(state, tx, floorY - step, kelpBlock);
        }
      }
    }
  }

  function buildShipwreck(state, centerX, floorY) {
    const x0 = centerX - 10;
    const x1 = centerX + 10;
    const deckY = floorY - 5;
    const keelY = floorY - 1;
    for (let tx = x0; tx <= x1; tx += 1) {
      const taper = Math.abs(tx - centerX);
      const topY = deckY + Math.max(0, Math.floor((taper - 3) / 3));
      const bottomY = keelY - Math.max(0, 2 - Math.floor(taper / 4));
      for (let ty = topY; ty <= bottomY; ty += 1) {
        const border = ty === topY || ty === bottomY || tx === x0 || tx === x1 || (taper > 8 && ty >= bottomY - 1);
        setBlock(state, tx, ty, border ? BLOCK.PLANK : BLOCK.WATER);
      }
    }
    for (let tx = centerX - 3; tx <= centerX + 3; tx += 1) {
      setBlock(state, tx, deckY - 1, BLOCK.PLANK);
    }
    for (let ty = deckY - 6; ty <= deckY - 1; ty += 1) {
      setBlock(state, centerX, ty, BLOCK.WOOD);
    }
    setBlock(state, centerX + 1, deckY - 5, BLOCK.PLANK);
    setBlock(state, centerX + 2, deckY - 4, BLOCK.PLANK);

    const chestPositions = [
      [centerX - 5, floorY - 3],
      [centerX + 1, floorY - 3],
      [centerX + 6, floorY - 2],
    ];
    for (const [tx, ty] of chestPositions) {
      setBlock(state, tx, ty, BLOCK.CHEST);
      ensureChestAt(state, tx, ty, null);
      clearChestSlots(state.chests[chestKey(tx, ty)]);
    }
    const mapChest = state.chests[chestKey(centerX - 5, floorY - 3)];
    mapChest.slots[0] = createItemStack(ITEM.TREASURE_MAP, 1);
    mapChest.slots[1] = createItemStack(ITEM.BREAD, 3);
    mapChest.slots[2] = createItemStack(ITEM.COAL, 5);

    const lootChestA = state.chests[chestKey(centerX + 1, floorY - 3)];
    lootChestA.slots[0] = createItemStack(ITEM.RAW_IRON, 5);
    lootChestA.slots[1] = createItemStack(ITEM.RAW_GOLD, 3);
    lootChestA.slots[2] = createItemStack(ITEM.BREAD, 2);
    lootChestA.slots[3] = createItemStack(ITEM.COAL, 6);

    const lootChestB = state.chests[chestKey(centerX + 6, floorY - 2)];
    lootChestB.slots[0] = createItemStack(ITEM.IRON_INGOT, 3);
    lootChestB.slots[1] = createItemStack(ITEM.COIN, 8);
    lootChestB.slots[2] = createItemStack(ITEM.COAL, 4);

    return { x0, x1, y0: deckY - 6, y1: floorY, centerX, floorY };
  }

  function buildPirateTreasure(state, tx, floorY) {
    const ty = WORLD_H - 3;
    for (let xx = tx - 2; xx <= tx + 2; xx += 1) {
      for (let yy = ty - 2; yy <= ty + 2; yy += 1) {
        if (xx === tx && yy === ty) continue;
        if (yy >= WORLD_H - 1) continue;
        setBlock(state, xx, yy, BLOCK.STONE);
      }
    }
    setBlock(state, tx, ty, BLOCK.CHEST);
    ensureChestAt(state, tx, ty, null);
    const chest = state.chests[chestKey(tx, ty)];
    clearChestSlots(chest);
    chest.slots[0] = createItemStack(ITEM.GOLD_INGOT, 10);
    chest.slots[1] = createItemStack(ITEM.BIG_DIAMOND, 2);
    chest.slots[2] = createItemStack(ITEM.DEEP_DIAMOND, 2);
    chest.slots[3] = createItemStack(ITEM.COIN, 20);
    chest.slots[4] = createItemStack(ITEM.IRON_INGOT, 8);
    return { tx, ty, visited: false };
  }

  function findOpenWaterMobSpawn(state, tx, ty) {
    const { WORLD_W } = Game.constants;
    const baseTx = Math.max(2, Math.min(WORLD_W - 3, tx));
    const baseTy = Math.max(4, Math.min(WORLD_H - 4, ty));
    for (let radius = 0; radius <= 6; radius += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        const testTx = Math.max(2, Math.min(WORLD_W - 3, baseTx + dx));
        for (let dy = -radius; dy <= radius; dy += 1) {
          const testTy = Math.max(4, Math.min(WORLD_H - 4, baseTy + dy));
          if (getBlock(state, testTx, testTy) !== BLOCK.WATER) continue;
          if (getBlock(state, testTx, testTy + 1) !== BLOCK.WATER) continue;
          if (getBlock(state, testTx, testTy - 1) !== BLOCK.WATER) continue;
          return { tx: testTx, ty: testTy };
        }
      }
    }
    return { tx: baseTx, ty: baseTy };
  }

  function createPirateZombieAt(tx, ty, dir = 1) {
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
      anchorX: tx * TILE,
      anchorY: ty * TILE,
    };
  }

  function buildGoldenGarden(state, centerX, floorStart) {
    const width = 42;
    const x0 = centerX - Math.floor(width / 2);
    const x1 = x0 + width - 1;
    const y0 = 2;
    const groundY = floorStart - 7;
    const y1 = groundY + 5;

    for (let tx = x0; tx <= x1; tx += 1) {
      for (let ty = y0; ty <= y1; ty += 1) {
        const border = tx === x0 || tx === x1 || ty === y0 || ty === y1;
        if (border) setBlock(state, tx, ty, BLOCK.GOLDEN_GARDEN_SHELL);
        else if (ty < groundY) setBlock(state, tx, ty, BLOCK.AIR);
        else if (ty === groundY) setBlock(state, tx, ty, BLOCK.GRASS);
        else if (ty <= groundY + 2) setBlock(state, tx, ty, BLOCK.DIRT);
        else setBlock(state, tx, ty, BLOCK.STONE);
      }
    }

    for (let tx = x0 + 4; tx <= x1 - 4; tx += 6) plantGoldenFlower(state, tx, groundY - 1);
    for (let tx = x0 + 7; tx <= x1 - 7; tx += 8) plantGoldenFlower(state, tx, groundY - 1);

    for (let tx = centerX - 2; tx <= centerX + 1; tx += 1) {
      setBlock(state, tx, groundY, BLOCK.WATER);
      setBlock(state, tx, groundY + 1, BLOCK.DIRT);
    }

    return {
      x0,
      x1,
      y0,
      y1,
      centerX,
      groundY,
      flowerTaken: false,
      guardianSpawned: false,
      guardianDefeated: false,
    };
  }

  function stampMainWell(state, centerX, floorY) {
    const frame = BLOCK.MAIN_WELL_FRAME;
    const x0 = centerX - 9;
    const x1 = centerX + 9;
    const y0 = floorY - 9;
    const y1 = floorY + 1;

    for (let tx = x0; tx <= x1; tx += 1) {
      for (let ty = y0; ty <= y1; ty += 1) {
        if (ty >= floorY) setBlock(state, tx, ty, BLOCK.STONE);
        else setBlock(state, tx, ty, BLOCK.WATER);
      }
    }

    for (let tx = x0; tx <= x1; tx += 1) {
      setBlock(state, tx, floorY, frame);
    }

    for (let ty = floorY - 6; ty <= floorY; ty += 1) {
      setBlock(state, x0, ty, frame);
      setBlock(state, x1, ty, frame);
    }

    for (let tx = centerX - 4; tx <= centerX + 4; tx += 1) {
      setBlock(state, tx, y0 + 2, frame);
    }
    for (let ty = y0 + 2; ty <= floorY - 3; ty += 1) {
      setBlock(state, centerX - 4, ty, frame);
      setBlock(state, centerX + 4, ty, frame);
    }

    for (let tx = centerX - 2; tx <= centerX + 2; tx += 1) {
      setBlock(state, tx, floorY - 1, BLOCK.WATER);
      setBlock(state, tx, floorY - 2, BLOCK.WATER);
      setBlock(state, tx, floorY - 3, BLOCK.WATER);
      setBlock(state, tx, floorY - 4, BLOCK.WATER);
    }

    for (let tx = centerX - 3; tx <= centerX + 3; tx += 1) {
      setBlock(state, tx, floorY - 5, frame);
    }
    for (let ty = floorY - 4; ty <= floorY - 1; ty += 1) {
      setBlock(state, centerX - 3, ty, frame);
      setBlock(state, centerX + 3, ty, frame);
    }

    for (let ty = floorY - 3; ty <= floorY - 1; ty += 1) {
      setBlock(state, x0, ty, BLOCK.WATER);
      setBlock(state, x0 + 1, ty, BLOCK.WATER);
      setBlock(state, x1, ty, BLOCK.WATER);
      setBlock(state, x1 - 1, ty, BLOCK.WATER);
    }
    if(state.worldMeta.interworld) Game.interworld.shrine(state,centerX,floorY,"main");
  }

  function generateWaterDimension(state) {
    const relief = dimensionRelief(state,Game.constants.WORLD_W);
    const { WORLD_W } = Game.constants;
    state.world = createGrid();
    state.biomeAt = Array(WORLD_W).fill('water_surface');
    state.climateAt = Array(WORLD_W).fill(CLIMATE.ANY);
    state.surfaceAt = Array(WORLD_W).fill(6);
    state.animals = [];
    state.zombies = [];
    state.spiders = [];
    state.fireGuards = [];
    state.waterfolk = [];
    state.humans = [];
    state.dwarves = [];
    state.humanSettlements = { villages: [], nodes: [], edges: [] };
    state.dwarfColony = { homes: [], stockpiles: [], halls: [], shafts: [], worksites: [], nodes: [], edges: [], settlements: [] };
    state.foods = [];
    state.chests = {};
    state.furnaces = {};
    state.doors = {};
    state.fireCaves = { region: null, shrine: null };
    state.firePyramid = null;
    state.fireBoss = null;
    state.fireKing = null;
    state.fireDungeon = null;
    state.friendlyFireKing = null;
    state.waterCaves = null;
    state.airCaves = null;
    state.waterWell = null;
    state.goldenFlowerGuardian = null;
    state.airGuardian = null;
    state.kraken = null;
    state.quake = null;
    state.fireWorldMeta = null;
    state.waterWorldMeta = null;
    state.zombieSpawnTick = 0;
    state.zombieCaveSpawnTick = 0;
    state.spiderSpawnTick = 0;
    state.spiderCaveSpawnTick = 0;
    state.fluidTick = 0;

    const floorStart = Math.floor(WORLD_H * 0.52);
    const seaBed = [];
    const mid = Math.floor(WORLD_W/2);
    for (let tx=0;tx<WORLD_W;tx++) {
      // Keep the quest bases level. The eastern road becomes a bridge above trenches.
      const west = clamp(Math.min(tx-210,mid-20-tx)/24,0,1);
      const east = clamp(Math.min(tx-mid-128,WORLD_W-205-tx)/30,0,1);
      const delta = state.worldMeta.newGeneration
        ? west*(relief[tx]*21+3*Math.sin(tx/11)) + east*(13+relief[tx]*12) : 0;
      const bottom = seaBed[tx] = floorStart+Math.round(delta);
      state.surfaceAt[tx] = 5;
      state.biomeAt[tx] = 'water_surface';
      for (let ty=0;ty<WORLD_H;ty++) {
        setBlock(state,tx,ty,ty===WORLD_H-1 ? BLOCK.BEDROCK : ty<bottom ? BLOCK.WATER :
          ty<bottom+3 ? BLOCK.SAND : BLOCK.STONE);
      }
    }
    const grottoes = [];
    if (state.worldMeta.newGeneration) {
      for (let x=254;x<mid-64;x+=Math.floor(rand(65,102))) {
        const y=seaBed[x]+12;
        carveCircle(state,x,y,7,BLOCK.WATER);
        for (let j=seaBed[x]-1;j<y;j++) carveCircle(state,x,j,2,BLOCK.WATER);
        grottoes.push(x);
      }
    }

    const coralRange = { x0: 96, x1: 158 };
    const glowRange = { x0: 166, x1: 206 };
    decorateCoralGardens(state, coralRange.x0, coralRange.x1, floorStart + 1);
    decorateGlowKelpFields(state, glowRange.x0, glowRange.x1, floorStart + 2);

    const [portalX,gardenX,palaceX,wreckX,treasureX] = landmarks(state,[
      [mid,14],[56,32],[WORLD_W-74,33],[132,20],[184,9]]);
    const portalY = 18;
    const arrivalDome = buildWaterArrivalDome(state, portalX, portalY);
    const goldenGarden = buildGoldenGarden(state, gardenX, floorStart);
    const castle = buildWaterCastle(state, palaceX, floorStart - 1);
    // Keep the entire 19-block well west of the two palace houses.
    const mainWellCenterX = state.worldMeta.interworld ? castle.x0 - 64
      : Math.round((goldenGarden.centerX + castle.centerX) / 2);
    const mainWell = {
      centerX: mainWellCenterX,
      baseY: floorStart - 1,
      waterX0: mainWellCenterX - 2,
      waterX1: mainWellCenterX + 2,
      waterY0: floorStart - 4,
      waterY1: floorStart - 1,
      revealed: false,
      completed: false,
    };
    const roadStartX = portalX + 14;
    const roadEndX = castle.x0 - 1;
    buildWaterRoad(state, roadStartX, roadEndX, floorStart - 1);
    const shipwreck = buildShipwreck(state, wreckX, floorStart + 1);
    const pirateTreasure = buildPirateTreasure(state, treasureX, floorStart + 2);
    const houses = [
      buildWaterHouse(state, roadStartX + 18, floorStart - 1, 10, 6),
      buildWaterHouse(state, roadStartX + 38, floorStart - 2, 12, 7),
      buildWaterHouse(state, roadStartX + 60, floorStart - 1, 10, 6),
      buildWaterHouse(state, roadStartX + 82, floorStart - 2, 12, 7),
      buildWaterHouse(state, roadStartX + 104, floorStart - 1, 10, 6),
      buildWaterHouse(state, castle.x0 - 18, floorStart - 2, 12, 7),
      buildWaterHouse(state, castle.x0 - 34, floorStart - 1, 10, 6),
    ];

    phase(7);
    if (state.worldMeta.newGeneration) {
      for (let x=220;x<mid-22;x+=Math.floor(rand(4,11))) {
        if (grottoes.some(c=>Math.abs(x-c)<5)) continue;
        if (seaBed[x]<floorStart-3) placeCoralCluster(state,x,seaBed[x]-1);
        else setBlock(state,x,seaBed[x]-1,BLOCK.GLOW_ALGAE);
      }
    }
    phase(8);
    const pirateZombies = [
      { x: shipwreck.centerX - 7, y: shipwreck.floorY - 4, dir: -1 },
      { x: shipwreck.centerX + 2, y: shipwreck.floorY - 5, dir: 1 },
      { x: shipwreck.centerX + 8, y: shipwreck.floorY - 3, dir: -1 },
      { x: shipwreck.x0 - 5, y: shipwreck.floorY - 2, dir: 1 },
      { x: shipwreck.x1 + 3, y: shipwreck.floorY - 2, dir: -1 },
      { x: shipwreck.centerX - 13, y: shipwreck.floorY - 6, dir: 1 },
      { x: shipwreck.centerX + 14, y: shipwreck.floorY - 5, dir: -1 },
    ];
    for (const pirate of pirateZombies) {
      const spawn = findOpenWaterMobSpawn(state, pirate.x, pirate.y);
      state.zombies.push(createPirateZombieAt(spawn.tx, spawn.ty, pirate.dir));
    }

    for (const house of houses) {
      state.waterfolk.push({
        x: house.centerX * TILE - 7,
        y: (house.y0 + 2) * TILE,
        w: 14,
        h: 20,
        dir: Math.random() < 0.5 ? -1 : 1,
        dirTimer: 1.5 + Math.random() * 2,
        timer: Math.random() * Math.PI * 2,
        anchorPhase: Math.random() * Math.PI * 2,
        anchorX: house.centerX * TILE - 7,
        anchorY: (house.y0 + 2) * TILE,
        chief: false,
        sleeping: false,
        sleepBlockX: house.bedX * TILE,
        sleepBlockY: house.bedY * TILE,
      });
      state.waterfolk.push({
        x: (house.centerX + 2) * TILE - 7,
        y: (house.y0 + 3) * TILE,
        w: 14,
        h: 20,
        dir: Math.random() < 0.5 ? -1 : 1,
        dirTimer: 1.5 + Math.random() * 2,
        timer: Math.random() * Math.PI * 2,
        anchorPhase: Math.random() * Math.PI * 2,
        anchorX: (house.centerX + 2) * TILE - 7,
        anchorY: (house.y0 + 3) * TILE,
        chief: false,
        sleeping: false,
        sleepBlockX: house.bedX * TILE,
        sleepBlockY: house.bedY * TILE,
      });
    }

    const castleSubjects = [
      [castle.centerX - 10, castle.baseY - 4],
      [castle.centerX + 10, castle.baseY - 4],
      [castle.centerX - 16, castle.baseY - 10],
      [castle.centerX + 16, castle.baseY - 10],
      [castle.centerX - 22, castle.baseY - 3],
      [castle.centerX + 22, castle.baseY - 3],
      [castle.centerX - 5, castle.topY + 7],
      [castle.centerX + 5, castle.topY + 7],
    ];
    for (const [tx, ty] of castleSubjects) {
      state.waterfolk.push({
        x: tx * TILE - 7,
        y: ty * TILE,
        w: 14,
        h: 20,
        dir: Math.random() < 0.5 ? -1 : 1,
        dirTimer: 1.5 + Math.random() * 2,
        timer: Math.random() * Math.PI * 2,
        anchorPhase: Math.random() * Math.PI * 2,
        anchorX: tx * TILE - 7,
        anchorY: ty * TILE,
        chief: false,
        sleeping: false,
        sleepBlockX: null,
        sleepBlockY: null,
      });
    }
    state.waterfolk.push({
      x: castle.centerX * TILE - 7,
      y: (castle.throneY - 2) * TILE,
      w: 14,
      h: 20,
      dir: -1,
      dirTimer: 2.2,
      timer: 0,
      anchorPhase: 0.7,
      anchorX: castle.centerX * TILE - 7,
      anchorY: (castle.throneY - 2) * TILE,
      chief: true,
      sleeping: false,
      sleepBlockX: null,
      sleepBlockY: null,
    });

    state.waterWorldMeta = {
      name: 'Водное измерение',
      portalX,
      portalY: portalY + 3,
      floorStart,
      arrivalDome,
      domeReleased: false,
      questGiven: false,
      medicinePromptShown: false,
      medicineDelivered: false,
      mainWellMapGiven: false,
      returnAfterWellShown: false,
      steamAmuletGiven: false,
      coralGardens: coralRange,
      glowKelpFields: glowRange,
      shipwreck,
      pirateTreasure,
      goldenGarden,
      mainWell,
      castle,
      houses,
      road: { x0: roadStartX, x1: roadEndX, y: floorStart - 1 },
    };
    state.player.x = portalX * TILE;
    state.player.y = (portalY + 1) * TILE;
  }

  function generateWaterDimensionBundle(worldMeta, seed) {
    return dimensionBundle(worldMeta,seed,'water',generateWaterDimension);
  }

  function carveCloudIsland(state, centerX, centerY, rx, ry, thickness = 4) {
    const { WORLD_W } = Game.constants;
    const x0 = centerX - rx - 2;
    const x1 = centerX + rx + 2;
    const y0 = centerY - ry - 2;
    const y1 = centerY + ry + thickness + 2;
    for (let ty = y0; ty <= y1; ty += 1) {
      for (let tx = x0; tx <= x1; tx += 1) {
        if (tx < 2 || tx >= WORLD_W - 2 || ty < 2 || ty >= WORLD_H - 2) continue;
        const nx = (tx - centerX) / rx;
        const ny = (ty - centerY) / ry;
        const oval = nx * nx + ny * ny;
        const lower = (tx - centerX) * (tx - centerX) / ((rx + 2) * (rx + 2)) + (ty - (centerY + thickness)) * (ty - (centerY + thickness)) / ((ry + thickness + 1) * (ry + thickness + 1));
        if (oval <= 1.05 || lower <= 1.12) setBlock(state, tx, ty, BLOCK.CLOUD);
      }
    }
    return { x0, x1, y0, y1, centerX, centerY, rx, ry, topY: centerY - ry };
  }

  function cutAirRoom(state, x0, x1, y0, y1) {
    const { WORLD_W } = Game.constants;
    for (let ty = y0; ty <= y1; ty += 1) {
      for (let tx = x0; tx <= x1; tx += 1) {
        if (tx < 1 || tx >= WORLD_W - 1 || ty < 1 || ty >= WORLD_H - 1) continue;
        setBlock(state, tx, ty, BLOCK.AIR);
      }
    }
  }

  function buildAirHouse(state, centerX, baseY, width = 10, height = 6, withSteamAmulet = false) {
    const x0 = centerX - Math.floor(width / 2);
    const x1 = x0 + width - 1;
    const y0 = baseY - height + 1;
    const y1 = baseY;
    for (let tx = x0; tx <= x1; tx += 1) {
      for (let ty = y0; ty <= y1; ty += 1) {
        const border = tx === x0 || tx === x1 || ty === y0 || ty === y1;
        setBlock(state, tx, ty, border ? BLOCK.CLOUD : BLOCK.AIR);
      }
    }
    const doorX = centerX;
    setBlock(state, doorX, y1, BLOCK.AIR);
    setBlock(state, doorX, y1 - 1, BLOCK.AIR);
    setBlock(state, x0 + 2, y0 + 2, BLOCK.AIR);
    setBlock(state, x1 - 2, y0 + 2, BLOCK.AIR);
    const boxY = y1 + 1;
    setBlock(state, x0 + 2, boxY, BLOCK.CLOUD);
    setBlock(state, x0 + 2, boxY - 1, BLOCK.GOLDEN_FLOWER);
    setBlock(state, x1 - 2, boxY, BLOCK.CLOUD);
    setBlock(state, x1 - 2, boxY - 1, BLOCK.GOLDEN_FLOWER);
    const bedX = x0 + 2;
    const bedY = y1 - 1;
    setBlock(state, bedX, bedY, BLOCK.PILLOW);
    const chestX = x1 - 2;
    const chestY = y1 - 1;
    setBlock(state, chestX, chestY, BLOCK.CHEST);
    const chest = ensureChestAt(state, chestX, chestY, null);
    if (withSteamAmulet) chest.slots[0] = createItemStack(ITEM.STEAM_AMULET, 1);
    return { x0, x1, y0, y1, centerX, baseY, bedX, bedY, chestX, chestY, chestKey: chestKey(chestX, chestY) };
  }

  function buildAirCastle(state, centerX, baseY) {
    const { castle, put, column, pier, throne, gallery } =
      castleBuilder(state, centerX, baseY, 26, 20, BLOCK.CLOUD, BLOCK.SANDSTONE);
    for (let x = -15; x <= 15; x++) {
      const h = 10 + Math.floor((15 - Math.abs(x)) / 2);
      column(x, h, h + 1, BLOCK.CLOUD);
      if (x % 4 === 0) put(x, h - 1, BLOCK.SANDSTONE);
    }
    for (const s of [-1, 1]) {
      pier(s * 10, 11);
      pier(s * 16, 6);
      pier(s * 26, 6);
      gallery(s, 16, 6, BLOCK.PLANK, BLOCK.PINK_FLOWERS);
      for (let d = 16; d <= 26; d++) {
        const h = 12 + 5 - Math.abs(21 - d);
        column(s * d, 12, h, BLOCK.CLOUD);
        put(s * d, h + 1, BLOCK.SANDSTONE);
      }
      put(s * 21, 19, BLOCK.PILLAR);
      put(s * 21, 20, BLOCK.TORCH);
      for (const d of [12, 13, 14]) {
        put(s * d, 6, BLOCK.MOSS);
        put(s * d, 7, d === 13 ? BLOCK.PINK_FLOWERS : BLOCK.FERN);
        column(s * d, d === 13 ? 3 : 5, 5, BLOCK.VINE, 2);
      }
      put(s * 5, 10, BLOCK.TORCH);
      column(s * 5, 11, 14, BLOCK.PILLAR, 2);
      // A clear landing for the home portal after the wind quest.
      put(s * 6, 0, BLOCK.CLOUD);
    }
    put(0, 19, BLOCK.PILLAR);
    put(0, 20, BLOCK.TORCH);
    throne(BLOCK.PLANK, BLOCK.CLOUD);
    return castle;
  }

  function buildUndergroundCastle(state, centerX, baseY) {
    const { castle, put, column, pier, throne, gallery } =
      castleBuilder(state, centerX, baseY, 23, 21, BLOCK.DEEPSTONE, BLOCK.ROOT_STONE);
    for (let x = -23; x <= 23; x++) {
      const d = Math.abs(x);
      const h = d > 13 ? 13 : 19 - 2 * Math.floor(d / 5);
      column(x, 1, h - 1, BLOCK.STONE, 2);
      column(x, h, h + 1, BLOCK.DEEPSTONE);
      put(x, h - 1, BLOCK.ROOT_STONE, 3);
      if (d % 5 === 0) put(x, h + 2, BLOCK.SMALL_GLOW_MUSHROOM);
    }
    for (const s of [-1, 1]) {
      for (const d of [7, 13, 23]) pier(s * d, d === 7 ? 16 : 7);
      gallery(s, 13, 7, BLOCK.SPRUCE_WOOD, BLOCK.FURNACE);
      for (const d of [15, 16, 17]) put(s * d, 1, s > 0 ? BLOCK.FURNACE : BLOCK.IRON_ORE, 2);
      for (const d of [4, 10, 18]) {
        column(s * d, 2, 3, BLOCK.MOSSY_STONE, 2);
        put(s * d, 4, BLOCK.SMALL_GLOW_MUSHROOM, 3);
      }
      put(s * 10, 6, BLOCK.TORCH);
    }
    // A suspended diamond-shaped lantern above the seat.
    column(0, 15, 17, BLOCK.PILLAR, 2);
    for (let x = -3; x <= 3; x++) {
      const r = 3 - Math.abs(x);
      column(x, 11 - r, 11 + r, BLOCK.GLOW_MUSHROOM_CAP, 2);
      put(x, 11 - r, BLOCK.ROOT_STONE, 3);
      put(x, 11 + r, BLOCK.ROOT_STONE, 3);
    }
    put(0, 11, BLOCK.TORCH);
    throne(BLOCK.SPRUCE_WOOD, BLOCK.GLOW_MUSHROOM_CAP);
    return castle;
  }

  function setMushroomCapBlock(state, tx, ty, blockId) {
    const { WORLD_W } = Game.constants;
    if (tx < 1 || tx >= WORLD_W - 1 || ty < 1 || ty >= WORLD_H - 1) return;
    setBlock(state, tx, ty, blockId);
  }

  function buildRoundMushroom(state, tx, terrainTop, stemBlock, capBlock, height, capRadius) {
    const stemTop = terrainTop - height;
    for (let yy = stemTop; yy < terrainTop; yy += 1) setBlock(state, tx, yy, stemBlock);
    for (let lx = tx - capRadius; lx <= tx + capRadius; lx += 1) {
      for (let ly = stemTop - Math.max(1, Math.floor(capRadius / 2)); ly <= stemTop + 1; ly += 1) {
        const nx = Math.abs(lx - tx) / Math.max(1, capRadius);
        const ny = Math.abs(ly - stemTop) / Math.max(1, Math.floor(capRadius / 2) + 1);
        if ((nx * nx) + (ny * ny) <= 1.28) setMushroomCapBlock(state, lx, ly, capBlock);
      }
    }
  }

  function buildBellMushroom(state, tx, terrainTop, stemBlock, capBlock, height, capRadius) {
    const stemTop = terrainTop - height;
    for (let yy = stemTop; yy < terrainTop; yy += 1) setBlock(state, tx, yy, stemBlock);
    for (let lx = tx - capRadius; lx <= tx + capRadius; lx += 1) {
      const dx = Math.abs(lx - tx);
      const topY = stemTop - 1 - Math.max(0, Math.floor((capRadius - dx) / 2));
      const bottomY = stemTop + 1 + Math.max(1, Math.floor(dx / 2));
      for (let ly = topY; ly <= bottomY; ly += 1) setMushroomCapBlock(state, lx, ly, capBlock);
    }
  }

  function buildMushroomCluster(state, tx, terrainTop) {
    const variants = [
      { dx: -2, block: BLOCK.SMALL_WHITE_MUSHROOM },
      { dx: 0, block: BLOCK.SMALL_FLY_AGARIC },
      { dx: 2, block: BLOCK.SMALL_GLOW_MUSHROOM },
    ];
    for (const variant of variants) {
      if (Math.random() < 0.72) setBlock(state, tx + variant.dx, terrainTop - 1, variant.block);
    }
  }

  function generateUndergroundDimension(state) {
    const relief = dimensionRelief(state,Game.constants.WORLD_W);
    const { WORLD_W } = Game.constants;
    state.world = createGrid();
    state.biomeAt = Array(WORLD_W).fill('underground_plains');
    state.climateAt = Array(WORLD_W).fill(CLIMATE.ANY);
    state.surfaceAt = Array(WORLD_W).fill(10);
    state.animals = [];
    state.zombies = [];
    state.spiders = [];
    state.fireGuards = [];
    state.waterfolk = [];
    state.windfolk = [];
    state.humans = [];
    state.dwarves = [];
    state.humanSettlements = { villages: [], nodes: [], edges: [] };
    state.dwarfColony = { homes: [], stockpiles: [], halls: [], shafts: [], worksites: [], nodes: [], edges: [], settlements: [] };
    state.foods = [];
    state.chests = {};
    state.furnaces = {};
    state.doors = {};
    state.fireCaves = { region: null, shrine: null };
    state.firePyramid = null;
    state.fireBoss = null;
    state.fireKing = null;
    state.fireDungeon = null;
    state.friendlyFireKing = null;
    state.waterCaves = null;
    state.airCaves = null;
    state.waterWell = null;
    state.goldenFlowerGuardian = null;
    state.airGuardian = null;
    state.airThief = null;
    state.kraken = null;
    state.quake = null;
    state.fireWorldMeta = null;
    state.waterWorldMeta = null;
    state.airWorldMeta = null;
    state.undergroundWorldMeta = null;
    state.temporaryEarthBlocks = [];
    state.zombieSpawnTick = 0;
    state.zombieCaveSpawnTick = 0;
    state.spiderSpawnTick = 0;
    state.spiderCaveSpawnTick = 0;
    state.fluidTick = 0;

    const baseY = 48;
    const lakeX0 = Math.floor(WORLD_W * 0.03);
    const lakeX1 = Math.floor(WORLD_W * 0.11);
    const lavaX0 = Math.floor(WORLD_W * 0.23);
    const lavaX1 = Math.floor(WORLD_W * 0.31);
    const crystalX0 = Math.floor(WORLD_W * 0.34);
    const crystalX1 = Math.floor(WORLD_W * 0.5);
    const rootsX0 = Math.floor(WORLD_W * 0.54);
    const rootsX1 = Math.floor(WORLD_W * 0.61);
    const gardenX0 = Math.floor(WORLD_W * 0.62);
    const gardenX1 = Math.floor(WORLD_W * 0.82);
    const mushroomX0 = Math.floor(WORLD_W * 0.84);
    const mushroomX1 = Math.floor(WORLD_W * 0.97);
    let gardenGroundY = baseY;
    for (let tx = 0; tx < WORLD_W; tx += 1) {
      const inLakes = tx >= lakeX0 && tx <= lakeX1;
      const inLava = tx >= lavaX0 && tx <= lavaX1;
      const inGarden = tx >= gardenX0 && tx <= gardenX1;
      const inCrystal = tx >= crystalX0 && tx <= crystalX1;
      const inRoots = !inGarden && tx >= rootsX0 && tx <= rootsX1;
      const inMushroom = tx >= mushroomX0 && tx <= mushroomX1;
      const terrainTop = Math.round(
        baseY + relief[tx]*5
        + Math.sin(tx / 27) * 2
        + Math.sin(tx / 9) * 0.8
        + (inLakes ? 2.2 + Math.sin(tx / 4.5) * 1.3 : 0)
        + (inLava ? 1.4 + Math.cos(tx / 6) * 1.1 : 0)
        + (inRoots ? Math.sin(tx / 5.5) * 0.9 : 0)
        + (inCrystal ? Math.sin(tx / 12) * 0.4 : 0)
        + (inMushroom ? -1.3 + Math.sin(tx / 8) * 0.8 : 0)
      );
      state.surfaceAt[tx] = terrainTop;
      state.biomeAt[tx] = inGarden
        ? 'great_tree_garden'
        : inLakes
          ? 'underground_lakes'
          : inLava
            ? 'lava_fissures'
            : inMushroom
              ? 'mushroom_halls'
        : inCrystal
          ? 'crystal_vaults'
          : inRoots
            ? 'great_roots'
            : 'underground_plains';
      if (inGarden) gardenGroundY = Math.min(gardenGroundY, terrainTop);
      if (!inGarden) {
        const vaultTop = Math.max(
          3,
          Math.round(
            8 - relief[tx]*4
            + Math.sin(tx / 21) * 2
            + Math.sin(tx / 7) * 1.5
            + (inCrystal ? -1 : 0)
            + (inMushroom ? -2 : 0)
            + (inLakes ? 1 : 0)
          )
        );
        for (let ty = 0; ty <= vaultTop; ty += 1) {
          const ceilingBlock = inLava
            ? BLOCK.BASALT
            : inCrystal && ty >= vaultTop - 1
              ? BLOCK.BLACKSTONE
              : BLOCK.DEEPSTONE;
          setBlock(state, tx, ty, ceilingBlock);
        }
        if (inCrystal) {
          const spikeLen = 2 + Math.abs(Math.round(Math.sin(tx / 4))) + (tx % 3 === 0 ? 1 : 0);
          for (let step = 1; step <= spikeLen; step += 1) {
            const ore = step === spikeLen || (step > 1 && tx % 2 === 0) ? BLOCK.DIAMOND_ORE : BLOCK.DEEP_ORE;
            setBlock(state, tx, vaultTop + step, ore);
          }
        }
        if (inLava) {
          const fissureDepth = 3 + Math.abs(Math.round(Math.sin(tx / 5) * 3));
          for (let step = 0; step <= fissureDepth; step += 1) {
            const yy = terrainTop - step;
            if (yy <= vaultTop + 2) break;
            setBlock(state, tx, yy, step >= fissureDepth - 1 ? BLOCK.LAVA : BLOCK.BASALT);
          }
          if (tx % 6 === 0) {
            for (let step = 1; step <= 3; step += 1) {
              const yy = vaultTop + step;
              if (yy >= terrainTop - 2) break;
              setBlock(state, tx, yy, BLOCK.BASALT);
            }
          }
        }
        if (inRoots) {
          const rootStart = vaultTop + 1;
          const rootLen = 6 + Math.abs(Math.round(Math.sin(tx / 6) * 5));
          for (let step = 0; step < rootLen; step += 1) {
            setBlock(state, tx, rootStart + step, BLOCK.GREAT_TREE_WOOD, 3);
            if (step > 2 && step % 3 === 0) {
              setBlock(state, tx + 1, rootStart + step, BLOCK.GREAT_TREE_WOOD, 3);
            }
          }
        }
      }
      for (let ty = terrainTop; ty < WORLD_H; ty += 1) {
        if (ty === terrainTop) setBlock(state, tx, ty, inGarden ? BLOCK.GRASS : inMushroom ? BLOCK.MUSHROOM_SOIL : inLava ? BLOCK.BASALT : BLOCK.BLACKSTONE);
        else if (ty <= terrainTop + 2) setBlock(state, tx, ty, inGarden ? BLOCK.DIRT : inMushroom ? BLOCK.MUSHROOM_SOIL : inLava ? BLOCK.BASALT : BLOCK.STONE);
        else setBlock(state, tx, ty, inLava ? BLOCK.DEEPSTONE : BLOCK.STONE);
      }
      if (inLakes) {
        const lakeDepth = 3 + Math.abs(Math.round(Math.sin(tx / 7) * 2));
        for (let step = 0; step <= lakeDepth; step += 1) {
          const yy = terrainTop - step;
          if (yy <= 2) break;
          setBlock(state, tx, yy, step <= lakeDepth - 1 ? BLOCK.WATER : BLOCK.BLACKSTONE);
        }
        if (tx % 9 === 0) {
          setBlock(state, tx, Math.max(1, terrainTop - lakeDepth - 1), BLOCK.TORCH);
        }
      }
      if (inCrystal) {
        const floorSpikeLen = 2 + Math.abs(Math.round(Math.cos(tx / 5) * 2));
        for (let step = 1; step <= floorSpikeLen; step += 1) {
          const yy = terrainTop - step;
          if (yy <= 2) break;
          setBlock(state, tx, yy, step === floorSpikeLen ? BLOCK.DIAMOND_ORE : BLOCK.DEEP_ORE);
        }
      }
      if (inMushroom) {
        if (tx % 17 === 0) {
          buildRoundMushroom(
            state,
            tx,
            terrainTop,
            BLOCK.WHITE_MUSHROOM_STEM,
            BLOCK.WHITE_MUSHROOM_CAP,
            5 + Math.abs(Math.round(Math.sin(tx / 10) * 2)),
            4
          );
        } else if (tx % 19 === 0) {
          buildBellMushroom(
            state,
            tx,
            terrainTop,
            BLOCK.FLY_AGARIC_STEM,
            BLOCK.FLY_AGARIC_CAP,
            6 + Math.abs(Math.round(Math.cos(tx / 8) * 2)),
            4
          );
        } else if (tx % 23 === 0) {
          buildRoundMushroom(
            state,
            tx,
            terrainTop,
            BLOCK.GLOW_MUSHROOM_STEM,
            BLOCK.GLOW_MUSHROOM_CAP,
            4 + Math.abs(Math.round(Math.sin(tx / 7) * 2)),
            3
          );
        } else if (tx % 7 === 0) {
          buildMushroomCluster(state, tx, terrainTop);
        }
      }
      if (tx >= gardenX0 - 8 && tx <= gardenX1 + 8 && tx % 6 === 0) {
        const rootLen = 5 + Math.abs(Math.round(Math.sin(tx / 8) * 6));
        for (let step = 0; step < rootLen; step += 1) {
          const yy = terrainTop + 2 + step;
          if (yy >= WORLD_H) break;
          setBlock(state, tx, yy, BLOCK.GREAT_TREE_WOOD, 3);
          if (step > 1 && step % 4 === 0) setBlock(state, tx + (tx % 12 === 0 ? 1 : -1), yy, BLOCK.GREAT_TREE_WOOD, 3);
        }
      }
      if (inGarden && tx % 18 === 0) {
        const trunkTop = terrainTop - 8;
        for (let ty = trunkTop; ty < terrainTop; ty += 1) setBlock(state, tx, ty, BLOCK.WOOD, 3);
        for (let lx = tx - 2; lx <= tx + 2; lx += 1) {
          for (let ly = trunkTop - 3; ly <= trunkTop; ly += 1) {
            if (Math.abs(lx - tx) + Math.abs(ly - (trunkTop - 1)) <= 3) setBlock(state, lx, ly, BLOCK.LEAF);
          }
        }
      }
    }

    const [castleX,templeX,shrineX] = landmarks(state,[
      [Math.floor(WORLD_W*.18),39],[Math.floor((crystalX0+crystalX1)/2),14],[Math.floor((rootsX0+gardenX0)/2),14]]);
    const castle = buildUndergroundCastle(state, castleX, baseY - 1);
    const echoTemple = Game.ancientSites.sanctum(state, templeX, Math.min(state.surfaceAt[templeX] + 1, baseY + 1));
    const echoShardDepth = { tx: crystalX0 + 9, ty: Math.max(10, state.surfaceAt[crystalX0 + 9] - 4), itemId: ITEM.DEPTH_CRYSTAL };
    const echoShardLake = { tx: Math.floor((lakeX0 + lakeX1) / 2), ty: Math.max(10, state.surfaceAt[Math.floor((lakeX0 + lakeX1) / 2)] - 4), itemId: ITEM.LAKE_CRYSTAL };
    const echoShardRift = { tx: Math.floor((lavaX0 + lavaX1) / 2), ty: Math.max(10, state.surfaceAt[Math.floor((lavaX0 + lavaX1) / 2)] - 5), itemId: ITEM.RIFT_CRYSTAL };
    for (const shard of [echoShardDepth, echoShardLake, echoShardRift]) {
      setBlock(state, shard.tx, shard.ty + 1, BLOCK.ECHO_SHARD_PEDESTAL);
      setBlock(state, shard.tx, shard.ty, BLOCK.ECHO_CORE);
    }
    const rootShrine = Game.ancientSites.sanctum(state, shrineX, Math.min(WORLD_H - 10, gardenGroundY + 24),true);
    phase(7);
    if (state.worldMeta.newGeneration) {
      for (let x=rootsX0;x<rootsX1;x+=8) {
        for (let y=2;y<20;y++) if (getBlock(state,x,y)===BLOCK.AIR) {
          for (let i=0;i<4;i++) if (getBlock(state,x,y+i)===BLOCK.AIR) setBlock(state,x,y+i,BLOCK.VINE,3);
          break;
        }
      }
    }
    phase(8);
    const keepers = [
      { x: Math.floor((lakeX0 + lakeX1) / 2) * TILE - 8, y: (state.surfaceAt[Math.floor((lakeX0 + lakeX1) / 2)] - 2) * TILE, w: 16, h: 24, dir: 1, kind: 'lake', anchorPhase: 0.15 },
      { x: Math.floor((crystalX0 + crystalX1) / 2) * TILE - 8, y: (Math.min(state.surfaceAt[Math.floor((crystalX0 + crystalX1) / 2)], baseY) - 2) * TILE, w: 16, h: 24, dir: 1, kind: 'crystal', anchorPhase: 0.4 },
      { x: (crystalX0 + 12) * TILE - 8, y: (state.surfaceAt[crystalX0 + 12] - 2) * TILE, w: 16, h: 24, dir: -1, kind: 'crystal', anchorPhase: 1.1 },
      { x: (rootsX0 + 8) * TILE - 8, y: (state.surfaceAt[rootsX0 + 8] - 2) * TILE, w: 16, h: 24, dir: 1, kind: 'roots', anchorPhase: 2.3 },
      { x: (rootsX1 - 6) * TILE - 8, y: (state.surfaceAt[rootsX1 - 6] - 2) * TILE, w: 16, h: 24, dir: -1, kind: 'roots', anchorPhase: 3.4 },
      { x: (mushroomX0 + 9) * TILE - 8, y: (state.surfaceAt[mushroomX0 + 9] - 2) * TILE, w: 16, h: 24, dir: 1, kind: 'mushroom', anchorPhase: 4.05 },
    ].map((keeper) => ({
      ...keeper,
      anchorX: keeper.x,
      anchorY: keeper.y,
      dirTimer: 1.4 + Math.random() * 1.8,
      timer: Math.random() * 2,
    }));
    state.undergroundWorldMeta = {
      name: 'Подземное измерение',
      castle,
      crystalVaults: {
        x0: crystalX0,
        x1: crystalX1,
        centerX: Math.floor((crystalX0 + crystalX1) / 2),
      },
      undergroundLakes: {
        x0: lakeX0,
        x1: lakeX1,
        centerX: Math.floor((lakeX0 + lakeX1) / 2),
      },
      lavaFissures: {
        x0: lavaX0,
        x1: lavaX1,
        centerX: Math.floor((lavaX0 + lavaX1) / 2),
      },
      rootGrove: {
        x0: rootsX0,
        x1: rootsX1,
        centerX: Math.floor((rootsX0 + rootsX1) / 2),
      },
      mushroomHalls: {
        x0: mushroomX0,
        x1: mushroomX1,
        centerX: Math.floor((mushroomX0 + mushroomX1) / 2),
      },
      echoTemple: {
        ...echoTemple,
        inserted: {
          [ITEM.DEPTH_CRYSTAL]: false,
          [ITEM.LAKE_CRYSTAL]: false,
          [ITEM.RIFT_CRYSTAL]: false,
        },
        rewardGiven: false,
      },
      echoShards: [
        { ...echoShardDepth, taken: false },
        { ...echoShardLake, taken: false },
        { ...echoShardRift, taken: false },
      ],
      rootShrine: {
        ...rootShrine,
        activated: [false, false, false],
        rewardGiven: false,
      },
      garden: {
        x0: gardenX0,
        x1: gardenX1,
        centerX: Math.floor((gardenX0 + gardenX1) / 2),
        groundY: gardenGroundY,
      },
      king: {
        x: castle.throneX * TILE - 8,
        y: (castle.throneY - 2) * TILE,
        w: 16,
        h: 24,
        dir: -1,
      },
      keepers,
      firstArrivalShown: false,
      kingIntroPending: false,
      kingIntroDelay: 0,
      saplingGiven: false,
      greatTreePlanted: false,
      finalAmuletDropped: false,
      spawnX: castle.throneX,
      spawnY: castle.throneY - 1,
    };
    state.player.x = castle.throneX * TILE - 6;
    state.player.y = (castle.throneY - 2) * TILE;
  }

  function planThiefApartments(islands, houses, refuge) {
    // The westernmost island overlaps the refuge. Its tunnel could erase the exit.
    const candidates = islands.filter(island => island.kind === 'wild' &&
      (island.x0 > refuge.x1 || island.x1 < refuge.x0));
    const empty = candidates.filter(island => !houses.some(house => house.centerX >= island.x0 && house.centerX <= island.x1));
    // Older worlds may have houses on every island. Rooms are below house level.
    const apartmentIslands = empty.length ? empty.slice(0, 4) : candidates.slice(0, 1);
    return apartmentIslands.map((island, index) => {
      const roomX0 = island.centerX - 5;
      const roomX1 = island.centerX + 5;
      const roomY0 = island.centerY - 1;
      const roomY1 = roomY0 + 6;
      const tunnelY = roomY1 - 1;
      const tunnelX0 = island.x0 + 2;
      const tunnelX1 = roomX0;
      return {
        centerX: island.centerX,
        islandX0: island.x0,
        islandX1: island.x1,
        roomX0,
        roomX1,
        roomY0,
        roomY1,
        tunnelX0,
        tunnelX1,
        tunnelY,
        withPortal: index === 0,
        portalX: index === 0 ? island.centerX : null,
        portalY: index === 0 ? roomY1 - 1 : null,
      };
    });
  }

  function buildAirThiefApartment(state, apartment) {
    const centerX = apartment.centerX;
    const roomX0 = apartment.roomX0;
    const roomX1 = apartment.roomX1;
    const roomY0 = apartment.roomY0;
    const roomY1 = apartment.roomY1;
    for (let tx = roomX0; tx <= roomX1; tx += 1) {
      for (let ty = roomY0; ty <= roomY1; ty += 1) {
        setBlock(state, tx, ty, BLOCK.AIR);
      }
    }
    const tunnelY = apartment.tunnelY;
    for (let tx = apartment.tunnelX0; tx <= apartment.tunnelX1; tx += 1) {
      setBlock(state, tx, tunnelY, BLOCK.AIR);
      setBlock(state, tx, tunnelY - 1, BLOCK.AIR);
    }
    setBlock(state, roomX0 + 1, roomY1 - 1, BLOCK.GOLDEN_FLOWER);
    setBlock(state, roomX1 - 1, roomY1 - 1, BLOCK.GOLDEN_FLOWER);
    if (apartment.withPortal) setBlock(state, apartment.portalX, apartment.portalY, BLOCK.AIR_THIEF_PORTAL);
    return apartment;
  }

  function clearAirThiefApartment(state, apartment) {
    for (let ty = apartment.roomY0; ty <= apartment.roomY1; ty += 1) {
      for (let tx = apartment.roomX0; tx <= apartment.roomX1; tx += 1) setBlock(state, tx, ty, BLOCK.CLOUD);
    }
    for (let tx = apartment.tunnelX0; tx <= apartment.tunnelX1; tx += 1) {
      setBlock(state, tx, apartment.tunnelY, BLOCK.CLOUD);
      setBlock(state, tx, apartment.tunnelY - 1, BLOCK.CLOUD);
    }
  }

  function buildAirThiefRefuge(state, centerX, baseY) {
    const width = 42;
    const height = 16;
    const x0 = centerX - Math.floor(width / 2);
    const x1 = x0 + width - 1;
    const y0 = baseY - height + 1;
    const y1 = baseY;
    for (let tx = x0; tx <= x1; tx += 1) {
      for (let ty = y0; ty <= y1; ty += 1) {
        const border = tx === x0 || tx === x1 || ty === y0 || ty === y1;
        setBlock(state, tx, ty, border ? BLOCK.CLOUD : BLOCK.AIR);
      }
    }
    for (let tx = x0 + 3; tx <= x1 - 3; tx += 1) setBlock(state, tx, y1 - 1, BLOCK.CLOUD);
    for (let tx = centerX - 5; tx <= centerX + 5; tx += 1) setBlock(state, tx, y1 - 5, BLOCK.CLOUD);
    for (let tx = centerX - 1; tx <= centerX + 1; tx += 1) setBlock(state, tx, y1 - 6, BLOCK.CLOUD);
    const portalX = x0 + 4;
    const portalY = y1 - 2;
    setBlock(state, portalX, portalY, BLOCK.AIR_THIEF_PORTAL);
    setBlock(state, portalX, portalY + 1, BLOCK.AIR);
    const thiefX = centerX;
    const thiefY = y1 - 7;
    const chestX = x1 - 5;
    const chestY = y1 - 2;
    return {
      centerX,
      baseY,
      x0,
      x1,
      y0,
      y1,
      portalX,
      portalY,
      thiefX,
      thiefY,
      chestX,
      chestY,
      cleared: false,
      chestSpawned: false,
    };
  }

  function revealAirThiefApartments(state) {
    const meta = state.airWorldMeta;
    if (!meta?.thiefPortalApartment) return;
    if (meta.hiddenApartmentsVisible) {
      const { portalX, portalY } = meta.thiefPortalApartment;
      if (getBlock(state, portalX, portalY) !== BLOCK.AIR_THIEF_PORTAL) {
        setBlock(state, portalX, portalY, BLOCK.AIR_THIEF_PORTAL);
      }
      return;
    }
    for (const apartment of meta.hiddenApartments) buildAirThiefApartment(state, apartment);
    meta.hiddenApartmentsVisible = true;
  }

  function hideAirThiefApartments(state) {
    const meta = state.airWorldMeta;
    if (!meta || !Array.isArray(meta.hiddenApartments) || !meta.hiddenApartmentsVisible) return;
    for (const apartment of meta.hiddenApartments) clearAirThiefApartment(state, apartment);
    meta.hiddenApartmentsVisible = false;
  }

  function retrofitAirThiefQuest(state) {
    const meta = state.airWorldMeta;
    if (!meta || !Array.isArray(meta.islands) || !Array.isArray(meta.houses)) return false;
    const refuge = meta.thiefRefuge ||= buildAirThiefRefuge(state, refugeX, 34);
    const apartments = meta.hiddenApartments;
    let entrance = apartments?.find?.(room => room?.withPortal);
    if (!entrance || !Number.isFinite(entrance.portalX) || !Number.isFinite(entrance.portalY) ||
        apartments.some(room => !Number.isFinite(room?.roomX0) ||
          (room.roomX1 >= refuge.x0 && room.tunnelX0 <= refuge.x1))) {
      if (Number.isFinite(entrance?.portalX) && Number.isFinite(entrance.portalY) && getBlock(state, entrance.portalX, entrance.portalY) === BLOCK.AIR_THIEF_PORTAL &&
          (entrance.portalX !== refuge.portalX || entrance.portalY !== refuge.portalY)) {
        setBlock(state, entrance.portalX, entrance.portalY, BLOCK.AIR);
      }
      meta.hiddenApartments = planThiefApartments(meta.islands, meta.houses, refuge);
      meta.hiddenApartmentsVisible = false;
      entrance = meta.hiddenApartments[0];
    }
    meta.thiefPortalApartment = entrance || null;
    if (getBlock(state, refuge.portalX, refuge.portalY) !== BLOCK.AIR_THIEF_PORTAL) {
      setBlock(state, refuge.portalX, refuge.portalY, BLOCK.AIR_THIEF_PORTAL);
    }
    if (typeof meta.thiefMagnetGiven !== 'boolean') meta.thiefMagnetGiven = false;
    if (typeof meta.thiefBossDefeated !== 'boolean') meta.thiefBossDefeated = false;
    if (typeof meta.lostWindsDelivered !== 'boolean') meta.lostWindsDelivered = false;
    if (typeof meta.invisibilityAmuletGiven !== 'boolean') meta.invisibilityAmuletGiven = false;
    if (typeof meta.invisibilityArmorCalled !== 'boolean') meta.invisibilityArmorCalled = false;
    if (typeof meta.homePortalSpawned !== 'boolean') meta.homePortalSpawned = false;
    if (typeof meta.castleLocked !== 'boolean') meta.castleLocked = false;
    return true;
  }

  function generateAirDimension(state) {
    const relief = dimensionRelief(state,Game.constants.WORLD_W);
    const { WORLD_W } = Game.constants;
    state.world = createGrid();
    state.biomeAt = Array(WORLD_W).fill('air_plains');
    state.climateAt = Array(WORLD_W).fill(CLIMATE.ANY);
    state.surfaceAt = Array(WORLD_W).fill(18);
    state.animals = [];
    state.zombies = [];
    state.spiders = [];
    state.fireGuards = [];
    state.waterfolk = [];
    state.windfolk = [];
    state.humans = [];
    state.dwarves = [];
    state.humanSettlements = { villages: [], nodes: [], edges: [] };
    state.dwarfColony = { homes: [], stockpiles: [], halls: [], shafts: [], worksites: [], nodes: [], edges: [], settlements: [] };
    state.foods = [];
    state.chests = {};
    state.furnaces = {};
    state.doors = {};
    state.fireCaves = { region: null, shrine: null };
    state.firePyramid = null;
    state.fireBoss = null;
    state.fireKing = null;
    state.fireDungeon = null;
    state.friendlyFireKing = null;
    state.waterCaves = null;
    state.airCaves = null;
    state.waterWell = null;
    state.goldenFlowerGuardian = null;
    state.airGuardian = null;
    state.airThief = null;
    state.kraken = null;
    state.quake = null;
    state.fireWorldMeta = null;
    state.waterWorldMeta = null;
    state.airWorldMeta = null;
    state.zombieSpawnTick = 0;
    state.zombieCaveSpawnTick = 0;
    state.spiderSpawnTick = 0;
    state.spiderCaveSpawnTick = 0;
    state.fluidTick = 0;

    const voidStart = Math.floor(WORLD_H * 0.58);

    const islands = [];
    const startIsland = carveCloudIsland(state, Math.floor(WORLD_W / 2), 36, 40, 11, 10);
    const castleIsland = carveCloudIsland(state, WORLD_W - 90, 36, 52, 13, 12);
    islands.push({ ...startIsland, kind: 'start' });
    islands.push({ ...castleIsland, kind: 'castle' });
    const randomCenters = [46, 118, 190, 262, 334, 406, 478, 550, 622, 694];
    if (state.worldMeta.newGeneration) {
      randomCenters.length=0;
      for (let x=120;x<WORLD_W-175;x+=Math.floor(rand(78,100))) randomCenters.push(x);
    }
    for (let i = 0; i < randomCenters.length; i += 1) {
      const cx = randomCenters[i];
      if (Math.abs(cx - startIsland.centerX) < 72 || Math.abs(cx - castleIsland.centerX) < 78) continue;
      const cy = 28 + (i % 4) * 7 + Math.floor(rand(0, 4)) + Math.round(7*relief[cx]);
      const rx = state.worldMeta.newGeneration ? Math.floor(rand(19,36)) : 22 + (i % 3) * 8;
      const ry = 7 + (i % 2) * 2;
      const thickness = 7 + (i % 3);
      islands.push({ ...carveCloudIsland(state, cx, cy, rx, ry, thickness), kind: 'wild' });
    }

    const [refugeX] = landmarks(state,[[58,18],[startIsland.centerX,40],[castleIsland.centerX,52]]);
    const reservedIsland = islands.find(island => island.kind === 'wild' && island.x0 > 78);
    const houses = [];
    for (const island of islands) {
      if (island === reservedIsland) continue;
      if (island.kind === 'castle') continue;
      if (Math.random() < 0.18 && island.kind !== 'start') continue;
      const largeIsland = island.rx >= 30;
      const houseCount = island.kind === 'start' ? 3 : largeIsland ? (island.rx >= 38 ? 3 : 2) : 1;
      const offsets = houseCount === 1
        ? [0]
        : houseCount === 2
          ? [-12, 12]
          : [-16, 0, 16];
      for (let i = 0; i < offsets.length; i += 1) {
        const withSteamAmulet = island.kind === 'start' ? i === 1 : Math.random() < 0.35;
        const house = buildAirHouse(
          state,
          island.centerX + offsets[i],
          island.topY - 1,
          island.kind === 'start' ? 11 : 9,
          island.kind === 'start' ? 7 : 6,
          withSteamAmulet
        );
        houses.push({ ...house, islandKind: island.kind });
      }
    }

    const castle = buildAirCastle(state, castleIsland.centerX, castleIsland.topY - 1);
    const thiefRefuge = buildAirThiefRefuge(state, 58, 34);
    const hiddenApartments = planThiefApartments(islands, houses, thiefRefuge);
    const portalX = startIsland.centerX;
    const portalY = startIsland.topY - 1;
    setBlock(state, portalX, portalY, BLOCK.AIR_DIMENSION_PORTAL);

    phase(7);
    if (state.worldMeta.newGeneration) {
      for (const island of islands.filter(i=>i.kind==='wild')) {
        const x=island.centerX+island.rx-6;
        for (let y=island.topY;y<=island.centerY;y++) if (getBlock(state,x,y)===BLOCK.CLOUD) {
          if (getBlock(state,x,y-1)===BLOCK.AIR) setBlock(state,x,y-1,BLOCK.PINK_FLOWERS,3);
          break;
        }
      }
    }
    phase(8);
    for (const house of houses) {
      state.windfolk.push({
        x: house.centerX * TILE - 7,
        y: (house.y0 + 2) * TILE,
        w: 14,
        h: 20,
        dir: Math.random() < 0.5 ? -1 : 1,
        dirTimer: 1.5 + Math.random() * 2,
        timer: Math.random() * Math.PI * 2,
        anchorPhase: Math.random() * Math.PI * 2,
        anchorX: house.centerX * TILE - 7,
        anchorY: (house.y0 + 2) * TILE,
        chief: false,
        steamForm: false,
        chestKey: house.chestKey,
        sleeping: false,
        sleepBlockX: house.bedX * TILE,
        sleepBlockY: house.bedY * TILE,
      });
    }

    state.windfolk.push({
      x: castle.throneX * TILE - 7,
      y: (castle.throneY - 2) * TILE,
      w: 14,
      h: 20,
      dir: -1,
      dirTimer: 2.2,
      timer: 0,
      anchorPhase: 0.4,
      anchorX: castle.throneX * TILE - 7,
      anchorY: (castle.throneY - 2) * TILE,
      chief: true,
      steamForm: false,
      chestKey: null,
      sleeping: false,
      sleepBlockX: null,
      sleepBlockY: null,
    });

    state.airWorldMeta = {
      name: 'Воздушное измерение',
      portalX,
      portalY,
      voidStart,
      startIsland: {
        x0: startIsland.x0,
        x1: startIsland.x1,
        y0: startIsland.y0,
        y1: startIsland.y1 + 8,
        unlocked: false,
        guideShown: false,
      },
      castle,
      islands,
      houses,
      questGiven: false,
      thiefMagnetGiven: false,
      hiddenApartments,
      hiddenApartmentsVisible: false,
      thiefRefuge,
      thiefPortalApartment: hiddenApartments.find((entry) => entry.withPortal) || null,
      thiefBossDefeated: false,
      lostWindsDelivered: false,
      invisibilityAmuletGiven: false,
      invisibilityArmorCalled: false,
      homePortalSpawned: false,
      castleLocked: false,
    };
    state.player.x = portalX * TILE;
    state.player.y = (startIsland.topY - 4) * TILE;
  }

  function generateAirDimensionBundle(worldMeta, seed) {
    return dimensionBundle(worldMeta,seed,'air',generateAirDimension);
  }

  function generateUndergroundDimensionBundle(worldMeta, seed) {
    return dimensionBundle(worldMeta,seed,'underground',generateUndergroundDimension);
  }

  function stampEndTrunk(state, centerX, topY, bottomY, halfWidth) {
    for (let ty = topY; ty <= bottomY; ty += 1) {
      const progress = (ty - topY) / Math.max(1, bottomY - topY);
      const swell = Math.round(Math.sin(progress * Math.PI) * 2.5 + Math.sin(progress * 4.4) * 0.9);
      const baseWidth = halfWidth + Math.max(0, swell) + (ty > bottomY - 26 ? 1 : 0);
      const curve = Math.round(Math.sin(ty / 23) * 0.9);
      for (let tx = centerX - baseWidth + curve; tx <= centerX + baseWidth + curve; tx += 1) {
        setBlock(state, tx, ty, BLOCK.GREAT_TREE_WOOD, 3);
      }
      if (ty % 26 === 9 || ty % 26 === 17) {
        const branchDir = ty % 44 < 22 ? -1 : 1;
        const branchStartX = centerX + curve + branchDir * (baseWidth - 2);
        const branchLen = 4 + Math.max(0, 2 - Math.floor(progress * 2.5));
        const branchRise = progress < 0.5 ? 1 : 0;
        for (let step = 1; step <= branchLen; step += 1) {
          const bx = branchStartX + step * branchDir;
          const by = ty - Math.floor(step / 3) * branchRise;
          setBlock(state, bx, by, BLOCK.GREAT_TREE_WOOD, 3);
          if (step >= branchLen - 2) {
            setBlock(state, bx, by - 1, BLOCK.GREAT_TREE_WOOD, 3);
          }
        }
      }
    }
  }

  function carveEndLedge(state, centerX, y, width, dir = 1) {
    const roomDepth = 4;
    const x0 = centerX + (dir < 0 ? -width - roomDepth : roomDepth);
    const x1 = centerX + (dir < 0 ? -roomDepth : width + roomDepth);
    const roomEdgeX = centerX + dir * 2;
    for (let tx = Math.min(x0, x1); tx <= Math.max(x0, x1); tx += 1) {
      for (let ty = y - 2; ty <= y + 2; ty += 1) {
        setBlock(state, tx, ty, BLOCK.AIR);
      }
      setBlock(state, tx, y + 3, BLOCK.GREAT_TREE_WOOD, 3);
    }
    for (let tx = roomEdgeX; tx !== roomEdgeX + dir * roomDepth; tx += dir) {
      for (let ty = y - 1; ty <= y + 1; ty += 1) setBlock(state, tx, ty, BLOCK.AIR);
    }
    for (let step = 1; step <= width - 2; step += 1) {
      const bx = roomEdgeX + dir * (roomDepth + step);
      const by = y - Math.floor(step / 4);
      setBlock(state, bx, by, BLOCK.GREAT_TREE_WOOD, 3);
      setBlock(state, bx, by + 1, BLOCK.GREAT_TREE_WOOD, 3);
    }
  }

  function stampMossCrown(state, centerX, crownY) {
    const { WORLD_W } = Game.constants;
    const rx = 26;
    const ry = 12;
    const thickness = 9;
    for (let dx = -rx - 2; dx <= rx + 2; dx += 1) {
      for (let dy = -ry - 2; dy <= ry + thickness + 2; dy += 1) {
        const tx = centerX + dx;
        const ty = crownY + dy;
        if (tx < 2 || tx >= WORLD_W - 2 || ty < 2 || ty >= WORLD_H - 2) continue;
        const nx = dx / rx;
        const ny = dy / ry;
        const oval = nx * nx + ny * ny;
        const lower = (dx * dx) / ((rx + 3) * (rx + 3)) + ((dy - thickness) * (dy - thickness)) / ((ry + thickness + 2) * (ry + thickness + 2));
        if (oval <= 1.03 || lower <= 1.08) setBlock(state, tx, ty, BLOCK.MOSS);
      }
    }
    for (let tx = centerX - 12; tx <= centerX + 12; tx += 1) {
      setBlock(state, tx, crownY - 4, BLOCK.MOSS);
      setBlock(state, tx, crownY - 3, BLOCK.MOSS);
    }
  }

  function carveEndSpawnRoom(state, centerX, floorY) {
    const x0 = centerX - 6;
    const x1 = centerX + 6;
    const y0 = floorY - 6;
    const y1 = floorY;
    for (let ty = y0; ty <= y1; ty += 1) {
      for (let tx = x0; tx <= x1; tx += 1) {
        setBlock(state, tx, ty, BLOCK.AIR);
      }
    }
    for (let tx = x0 - 1; tx <= x1 + 1; tx += 1) setBlock(state, tx, y1 + 1, BLOCK.GREAT_TREE_WOOD);
    setBlock(state, centerX, y1, BLOCK.AIR);
    setBlock(state, centerX, y1 - 1, BLOCK.AIR);
    return { x0, x1, y0, y1 };
  }

  function carveEndCrownApproach(state, centerX, crownY) {
    for (let ty = crownY + 10; ty >= crownY - 2; ty -= 1) {
      for (let tx = centerX - 3; tx <= centerX + 3; tx += 1) {
        setBlock(state, tx, ty, BLOCK.AIR);
      }
      setBlock(state, centerX - 4, ty + 1, BLOCK.GREAT_TREE_WOOD);
      setBlock(state, centerX + 4, ty + 1, BLOCK.GREAT_TREE_WOOD);
    }
    for (let tx = centerX - 8; tx <= centerX + 8; tx += 1) {
      setBlock(state, tx, crownY + 1, BLOCK.MOSS);
      setBlock(state, tx, crownY + 2, BLOCK.MOSS);
    }
  }

  function generateEndDimension(state) {
    const relief = dimensionRelief(state,Game.constants.WORLD_W);
    const { WORLD_W } = Game.constants;
    state.world = createGrid();
    state.biomeAt = Array(WORLD_W).fill('end_great_tree');
    state.climateAt = Array(WORLD_W).fill('any');
    state.surfaceAt = Array(WORLD_W).fill(0);
    state.animals = [];
    state.zombies = [];
    state.spiders = [];
    state.fireGuards = [];
    state.waterfolk = [];
    state.windfolk = [];
    state.humans = [];
    state.humanSettlements = { villages: [], nodes: [], edges: [] };
    state.dwarves = [];
    state.dwarfColony = { homes: [], stockpiles: [], halls: [], shafts: [], worksites: [], nodes: [], edges: [], settlements: [] };
    state.foods = [];
    state.chests = {};
    state.furnaces = {};
    state.doors = {};
    state.fireCaves = null;
    state.firePyramid = null;
    state.fireBoss = null;
    state.fireKing = null;
    state.fireDungeon = null;
    state.friendlyFireKing = null;
    state.waterCaves = null;
    state.airCaves = null;
    state.waterWell = null;
    state.goldenFlowerGuardian = null;
    state.airGuardian = null;
    state.airThief = null;
    state.kraken = null;
    state.quake = null;
    state.undergroundWorldMeta = null;
    state.airWorldMeta = null;
    state.fireWorldMeta = null;
    state.waterWorldMeta = null;

    const [centerX] = landmarks(state,[[Math.floor(WORLD_W * 0.5),42]]);
    const trunkTopY = 14;
    const trunkBottomY = WORLD_H - 12;
    const trunkHalfWidth = 4 + Math.round(relief[centerX]);
    stampEndTrunk(state, centerX, trunkTopY, trunkBottomY, trunkHalfWidth);
    for (let i = 0; i < 8; i += 1) {
      carveEndLedge(state, centerX, trunkBottomY - 12 - i * 18, 8 + (i % 3) * 2, i % 2 === 0 ? -1 : 1);
    }

    const summitY = trunkTopY + 8;
    phase(7);
    stampMossCrown(state, centerX, summitY);
    carveEndCrownApproach(state, centerX, summitY);
    const artifactChestX = centerX;
    const artifactChestY = summitY - 6;
    setBlock(state, artifactChestX, artifactChestY, BLOCK.CHEST);
    const artifactChest = ensureChestAt(state, artifactChestX, artifactChestY, null);
    artifactChest.slots[0] = createItemStack(ITEM.FOUR_ELEMENTS_ARTIFACT, 1);

    phase(8);
    const spawnRoom = carveEndSpawnRoom(state, centerX, trunkBottomY - 10);
    const spawnX = centerX;
    const spawnY = spawnRoom.y0 + 2;
    const bossY = trunkTopY + 42;
    const summitLockY = summitY + 8;
    state.evilTrunk = {
      x: centerX * TILE - 18,
      y: bossY * TILE - 24,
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
      arena: {
        x0: 2 * TILE,
        x1: (WORLD_W - 2) * TILE,
        y0: 2 * TILE,
        y1: (WORLD_H - 6) * TILE,
      },
    };
    state.endWorldMeta = {
      name: 'Энд',
      spawnX,
      spawnY,
      centerX,
      trunk: {
        x: centerX,
        topY: trunkTopY,
        bottomY: trunkBottomY,
        halfWidth: trunkHalfWidth,
      },
      spawnRoom,
      summit: {
        x: centerX,
        y: summitY,
        lockY: summitLockY,
      },
      artifactChest: {
        tx: artifactChestX,
        ty: artifactChestY,
      },
      artifactObtained: false,
      elementalPortalSpawned: false,
      elementalPortal: null,
      bossDefeated: false,
    };
    state.player.x = spawnX * TILE;
    state.player.y = spawnY * TILE;
  }

  function generateEndDimensionBundle(worldMeta, seed) {
    return dimensionBundle(worldMeta,seed,'end',generateEndDimension);
  }

  function placePlayerAtWorldCenter(state) {
    const { WORLD_W } = Game.constants;
    const player = state.player;
    const centerX = WORLD_W * TILE / 2;
    const left = Math.floor((centerX - player.w / 2) / TILE);
    const right = Math.floor((centerX + player.w / 2 - 0.01) / TILE);
    const meta = state.worldMeta;
    const specialBiome = meta.worldType === 'single_biome' && [SINGLE_BIOME_CAVE_SET, SINGLE_BIOME_UNDERGROUND_SET, SINGLE_BIOME_FIRE_SET, SINGLE_BIOME_WATER_SET, SINGLE_BIOME_AIR_SET].some(set => set.has(meta.singleBiome));
    const surfaceWorld = !specialBiome && !['cavern','floating_islands'].includes(meta.worldType);
    const surfaceFloor = Math.min(state.surfaceAt[left], state.surfaceAt[right]);
    const preferredFloor = clamp(surfaceWorld ? surfaceFloor : Math.ceil((player.y + player.h) / TILE), 3, WORLD_H - 2);
    const waterWorld = state.worldMeta.worldType === 'single_biome' && SINGLE_BIOME_WATER_SET.has(state.worldMeta.singleBiome);
    const clearBody = floor => {
      const top = Math.floor((floor * TILE - player.h) / TILE);
      for (let x = left; x <= right; x++) for (let y = top; y < floor; y++) {
        const id = getBlock(state,x,y,1);
        if (Game.world.blockSolid(id) || id === BLOCK.LAVA || (!waterWorld && id === BLOCK.WATER)) return false;
      }
      return true;
    };
    const hasSupport = floor => {
      let supported = false;
      for (let x = left; x <= right; x++) {
        const id = getBlock(state,x,floor,1);
        if (id === BLOCK.CACTUS) return false;
        if (Game.world.blockSolid(id) || (waterWorld && id === BLOCK.WATER)) supported = true;
      }
      return supported;
    };
    let floor = null;
    const candidates = [];
    const lastFloor = surfaceWorld ? Math.min(WORLD_H - 2, surfaceFloor + 1) : WORLD_H - 2;
    for (let y = 3; y <= lastFloor; y++) candidates.push(y);
    candidates.sort((a,b) => Math.abs(a-preferredFloor)-Math.abs(b-preferredFloor));
    for (const y of candidates) {
      if (clearBody(y) && hasSupport(y)) { floor = y; break; }
    }
    if (floor == null) {
      // A central void or solid cavern still needs a small safe landing.
      floor = preferredFloor;
      // In a surface lake/crater, keep the landing above the liquid rather
      // than creating an air pocket that would immediately flood again.
      if (surfaceWorld) {
        for (let x = left - 1; x <= right + 1; x++) for (let y = 3; y < floor; y++) {
          if (getBlock(state,x,y) === BLOCK.WATER || getBlock(state,x,y) === BLOCK.LAVA) { floor = y; break; }
        }
      }
      // Bridge above the surface instead of replacing crops or irrigation.
      if (surfaceWorld) floor = Math.max(3, floor - 1);
      const top = Math.floor((floor * TILE - player.h) / TILE);
      for (let x = left - 1; x <= right + 1; x++) {
        for (let y = top - 1; y < floor; y++) setBlock(state,x,y,BLOCK.AIR);
        setBlock(state,x,floor,BLOCK.STONE);
      }
    }
    player.x = centerX - player.w / 2;
    player.y = floor * TILE - player.h;
    player.vx = 0;
    player.vy = 0;
  }

  function buildWitchHuts(state) {
    if (!['normal', 'single_biome', 'seasons'].includes(state.worldMeta.worldType)) return;
    const B = BLOCK;
    const replaceable = new Set([B.AIR, B.REED, B.LILY, B.SMALL_WHITE_MUSHROOM, B.WATER,
      B.WILLOW_WOOD, B.WILLOW_LEAF, B.MANGROVE_WOOD, B.MANGROVE_LEAF]);
    const width = state.biomeAt.length;
    const huts = [];
    for (let x = 10; x < width - 10; x++) {
      if (state.biomeAt[x] !== 'swamp' || Math.abs(x - width / 2) < 18) continue;
      if (state.biomeAt.slice(x - 6, x + 7).some(b => b !== 'swamp')) continue;
      const ground = state.surfaceAt.slice(x - 6, x + 7);
      const floor = Math.min(...ground) - 1;
      if (floor < 10 || Math.max(...ground) > floor + 5) continue;
      // Leave existing buildings intact and keep the doorway above water.
      let clear = true;
      for (let i = x - 6; i <= x + 6 && clear; i++) {
        for (let y = floor - 9; y < state.surfaceAt[i]; y++) {
          const id = state.world[y][i];
          if (!replaceable.has(id) || (id === B.WATER && y <= floor)) { clear = false; break; }
        }
      }
      if (!clear) continue;
      const put = (dx, dy, id, layer = 1) => setBlock(state, x + dx, floor + dy, id, layer);
      for (let dx = -6; dx <= 6; dx++) {
        for (let y = floor - 9; y <= floor; y++) setBlock(state, x + dx, y, B.AIR);
        if (Math.abs(dx) < 6) put(dx, 0, B.PLANK);
        if (Math.abs(dx) === 5) {
          for (let y = floor + 1; y < state.surfaceAt[x + dx]; y++) setBlock(state, x + dx, y, B.MANGROVE_WOOD);
        }
        const rise = Math.floor((6 - Math.abs(dx)) / 2);
        const corner = rise > 0 && Math.abs(dx) % 2 === 0;
        for (let h = 1; h < 5 + rise - Number(corner); h++) {
          if (dx === 3 && h === 1) continue; // Chest occupies this cell.
          if (Math.abs(dx) === 5) put(dx, -h, B.WILLOW_WOOD);
          else if (Math.abs(dx) < 5 && !(h === 3 && Math.abs(dx) === 2)) put(dx, -h, B.PLANK, 2);
        }
        put(dx, -5 - rise, B.MOSSY_STONE);
        if (corner) put(dx, -4 - rise, B.MOSSY_STONE);
      }
      for (const side of [-1, 1]) {
        placeDoor(state, x + side * 5, floor - 1);
        for (let y = floor; y < state.surfaceAt[x + side * 6]; y++) {
          setBlock(state, x + side * 6, y, B.LADDER);
        }
      }
      put(3, -1, B.CHEST);
      put(-3, -2, B.TORCH);
      const chest = ensureChestAt(state, x + 3, floor - 1);
      chest.slots[0] = createItemStack(ITEM.NIGHT_VISION, 1);
      chest.slots[1] = createItemStack(ITEM.FIREFLY_JAR, 1);
      chest.slots[2] = rand(0, 1) < 0.25 ? createItemStack(ITEM.SMALL_DIAMOND, 1) : createItemStack(ITEM.GOLD_INGOT, 2);
      // Natural spirits were placed before the hut. Start them outside its walls.
      for (const spirit of state.wildlife || []) {
        if (spirit.kind !== 'spirit' || Math.abs(spirit.x / TILE - x) > 8) continue;
        spirit.homeX = spirit.x = (x + (spirit.x < x * TILE ? -9 : 9)) * TILE;
      }
      huts.push({ x, floor });
      if (state.worldMeta.mode !== 'peaceful') {
        const witch = Game.horrorMobs.create('witch', x * TILE, floor * TILE - 24);
        witch.hutFloor = floor * TILE;
        witch.homeLeft = (x - 5) * TILE;
        witch.homeRight = (x + 5) * TILE;
        state.horrorMobs.push(witch);
      }
      x += 159;
    }
    if (huts.length) {
      state.undergroundSites ||= { dungeons: [] };
      state.undergroundSites.witchHuts = huts;
    }
  }

  Game.generation = {
    generateBiomeBands, consolidateBands, planSurfaceBasins,
    generateWorld(state) {
      state._newLayerWorld = true;
      if (Game.christmas?.isWorld(state)) { Game.christmasWorld.generate(state); return; }
      if (Game.horror?.isWorld(state)) { Game.horrorWorld.generate(state); return; }
      const modern = state.worldMeta.newGeneration;
      if (modern) state._spawnQueue=[];
      phase(1);
      if (state.worldMeta.worldType !== 'normal' || !modern) { phase(2); phase(3); }
      generateWorld(state);
      if (state.worldMeta.interworld && ['normal','seasons'].includes(state.worldMeta.worldType)) {
        // Reserve fallback ground before fields and structures are finished.
        const reserve = start => {
          for (let x=start;x<Game.constants.WORLD_W-24;x+=23) {
            if (state._oasisCenter != null && Math.abs(x-state._oasisCenter)<40) continue;
            if (state.surfaceAt[x]<13 || state.surfaceAt[x]>WORLD_H-14) continue;
            if (state.humanSettlements.villages.some(v=>x>=v.bounds.x0-16&&x<=v.bounds.x1+16)) continue;
            if ([state.firePyramid,state.waterWell].some(v=>v&&Math.abs(v.centerX-x)<36)) continue;
            return x;
          }
          return start;
        };
        if(!state.firePyramid) stampFirePyramid(state,reserve(95));
        if(!state.waterWell) stampWaterWell(state,reserve(275));
      }
      Game.farming.generateFields(state);
      if (state.worldMeta.worldType === 'single_biome' && state.worldMeta.singleBiome === 'field') Game.farming.generateFieldBiome(state);
      Game.farming.refreshFieldGround(state);
      if (modern) {
        Game.biomeCaves.generate(state);
        constructVillages(state);
        phase(7);
        if (state._treeExclusions) {
          plantTrees(state,state._treeExclusions);
          plantDesertFlora(state,state._treeExclusions);
          delete state._treeExclusions;
        }
      }
      Game.seasons.decorate(state);
      Game.natureBiomes?.decorate(state);
      Game.biomeTransitions?.decorate(state);
      Game.ambientNature?.decorate(state);
      if (!modern) Game.biomeCaves.generate(state);
      if (!modern) Game.wildlife?.initialize(state);
      if (state.worldMeta.worldType === 'seasons') Game.seasons.initialize(state);
      if (!modern) constructVillages(state);
      Game.corridors.build(state);
      Game.layers.initialize(state);
      Game.winter?.trees(state);
      phase(8);
      if (modern) {
        const spawns = state._spawnQueue;
        delete state._spawnQueue;
        for (const spawn of spawns) spawn();
        Game.wildlife?.initialize(state);
        clearMobSpawns(state);
      }
      Game.oases?.generate(state);
      buildWitchHuts(state);
      placePlayerAtWorldCenter(state);
    },
    generateFireDimensionBundle,
    generateWaterDimensionBundle,
    generateAirDimensionBundle,
    generateUndergroundDimensionBundle,
    generateEndDimensionBundle,
    retrofitWorldFeatures,
    retrofitVillageBackWalls,
    retrofitVillageWorkyards,
    checkFireShrineActivation,
    stampMainWell,
    stampAirEntrance,
    spawnAirEntrance,
    revealAirThiefApartments,
    hideAirThiefApartments,
    retrofitAirThiefQuest,
  };
})();
