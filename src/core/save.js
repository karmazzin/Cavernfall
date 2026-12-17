(() => {
  const Game = window.MC2D;
  const INDEX_KEY = 'cavernfall-world-index-v2';
  const WORLD_PREFIX = 'cavernfall-world-';
  const LEGACY_SAVE_KEY = 'mc2d-save-v1';
  const MOD_INDEX_KEY = 'cavernfall-mod-index-v1';
  const MOD_PREFIX = 'cavernfall-mod-';
  const { HOTBAR_SIZE } = Game.constants;
  const { createGameState, ensureDimensions, syncActiveDimension } = Game.state;
  const { createSlot, normalizeSlot } = Game.inventory;
  const { ARMOR_SLOT_ORDER, createArmorSlots } = Game.combat;

  function normalizeSlotArray(slots, size) {
    return Array.from({ length: size }, (_, index) => {
      const raw = slots && slots[index] ? slots[index] : createSlot();
      return normalizeSlot({
        id: raw.id ?? null,
        count: raw.count ?? 0,
        durability: raw.durability ?? null,
      });
    });
  }

  function normalizeFurnaces(furnaces) {
    const result = {};
    if (!furnaces || typeof furnaces !== 'object') return result;
    for (const [key, furnace] of Object.entries(furnaces)) {
      result[key] = {
        input: normalizeSlotArray([furnace.input], 1)[0],
        fuel: normalizeSlotArray([furnace.fuel], 1)[0],
        output: normalizeSlotArray([furnace.output], 1)[0],
        progress: Number.isFinite(furnace.progress) ? furnace.progress : 0,
        burnTime: Number.isFinite(furnace.burnTime) ? furnace.burnTime : 0,
        burnTotal: Number.isFinite(furnace.burnTotal) ? furnace.burnTotal : 0,
      };
    }
    return result;
  }

  function normalizeArmorSlots(armor) {
    const result = createArmorSlots();
    for (const slotId of ARMOR_SLOT_ORDER) {
      const raw = armor && armor[slotId] ? armor[slotId] : createSlot();
      result[slotId] = normalizeSlot({
        id: raw.id ?? null,
        count: raw.count ?? 0,
        durability: raw.durability ?? null,
      });
    }
    return result;
  }

  function normalizeChests(chests) {
    const result = {};
    if (!chests || typeof chests !== 'object') return result;
    for (const [key, chest] of Object.entries(chests)) {
      result[key] = {
        slots: normalizeSlotArray(chest.slots, 12),
        ownerSettlementId: chest.ownerSettlementId || null,
      };
    }
    return result;
  }

  function snapshotState(state) {
    Game.christmas?.scanProgress(state);
    const snapshot = {
      worldMeta: state.worldMeta,
      world: state.world,
      seasons: state.seasons,
      farming: state.farming,
      biomeAt: state.biomeAt,
      cavesMountains: state.cavesMountains,
      climateAt: state.climateAt,
      surfaceAt: state.surfaceAt,
      animals: state.animals,
      zombies: state.zombies,
      spiders: state.spiders,
      fireGuards: state.fireGuards,
      waterfolk: state.waterfolk,
      windfolk: state.windfolk,
      humans: state.humans,
      humanSettlements: state.humanSettlements,
      dwarves: state.dwarves,
      dwarfColony: state.dwarfColony,
      foods: state.foods,
      chests: state.chests,
      furnaces: state.furnaces,
      doors: state.doors,
      fireCaves: state.fireCaves,
      firePyramid: state.firePyramid,
      fireBoss: state.fireBoss,
      fireKing: state.fireKing,
      fireDungeon: state.fireDungeon,
      friendlyFireKing: state.friendlyFireKing,
      waterCaves: state.waterCaves,
      airCaves: state.airCaves,
      waterWell: state.waterWell,
      goldenFlowerGuardian: state.goldenFlowerGuardian,
      airGuardian: state.airGuardian,
      airThief: state.airThief,
      evilTrunk: state.evilTrunk,
      kraken: state.kraken,
      quake: state.quake,
      fireWorldMeta: state.fireWorldMeta,
      waterWorldMeta: state.waterWorldMeta,
      airWorldMeta: state.airWorldMeta,
      undergroundWorldMeta: state.undergroundWorldMeta,
      endWorldMeta: state.endWorldMeta,
      dimensions: state.dimensions,
      activeDimension: state.activeDimension,
      portalLinks: state.portalLinks,
      player: state.player,
      gameOver: state.gameOver,
      hardcoreDeath: state.hardcoreDeath,
      endingScene: state.endingScene,
      cycleTime: state.cycleTime,
      christmasProgress: state.christmasProgress,
      satietyTick: state.satietyTick,
      starvationTick: state.starvationTick,
      regenTick: state.regenTick,
      zombieSpawnTick: state.zombieSpawnTick,
      zombieCaveSpawnTick: state.zombieCaveSpawnTick,
      spiderSpawnTick: state.spiderSpawnTick,
      spiderCaveSpawnTick: state.spiderCaveSpawnTick,
      attackFlash: state.attackFlash,
      fluidTick: state.fluidTick,
      weather: state.weather,
      friendshipAmuletTick: state.friendshipAmuletTick,
      steamEffects: state.steamEffects,
      echoPulse: state.echoPulse,
      invisibilityBlocks: state.invisibilityBlocks,
      invisibilityGroupSeed: state.invisibilityGroupSeed,
      temporaryEarthBlocks: state.temporaryEarthBlocks,
      factionMemory: state.factionMemory,
      settings: state.settings,
      achievements: state.achievements,
    };
    Object.assign(snapshot, Game.state.captureDimensionState(state));
    // Active dimension already lives at the root; do not write its entire grid twice.
    snapshot.dimensions = { ...state.dimensions, [state.activeDimension]: null };
    return snapshot;
  }

  function encodeSnapshot(snapshot) {
    const raw = JSON.stringify(snapshot, (key, value) => {
      if (key === 'background' || key === 'backdrop') return undefined;
      if (['biomeAt', 'climateAt', 'surfaceAt', 'baseBiomes'].includes(key) && Array.isArray(value)) {
        const runs = [];
        for (let i = 0; i < value.length;) {
          let end = i + 1;
          while (end < value.length && value[end] === value[i]) end++;
          runs.push(value[i], end - i); i = end;
        }
        return { columnRle: runs };
      }
      if (key === 'world' && Array.isArray(value)) {
        return { gridRle: value.map(row => {
          const runs = [];
          for (let i = 0; i < row.length;) {
            const id = row[i]; let end = i + 1;
            while (end < row.length && row[end] === id) end++;
            runs.push(id, end - i); i = end;
          }
          return runs;
        }) };
      }
      return value;
    });
    // Repeated records (empty inventory slots, settlement nodes, seasonal cells)
    // share field names instead of writing the same object keys thousands of times.
    const schemas = [], schemaIds = new Map(), strings = [], stringIds = new Map(), counts = new Map();
    const source = JSON.parse(raw);
    function countStrings(value) {
      if (typeof value === 'string' && value.length > 12) counts.set(value, (counts.get(value) || 0) + 1);
      else if (value && typeof value === 'object') for (const item of Object.values(value)) countStrings(item);
    }
    countStrings(source);
    for (const [value, count] of counts) if (count > 2) { stringIds.set(value, strings.length); strings.push(value); }
    const recordIds = new Map(), records = [];
    function pack(value, allowReference = true) {
      if (typeof value === 'string' && stringIds.has(value)) return { s: stringIds.get(value) };
      if (Array.isArray(value)) return value.map(item => pack(item));
      if (!value || typeof value !== 'object') return value;
      const keys = Object.keys(value);
      // Tiny repeated records include thousands of empty slots and seasonal cells.
      if (allowReference && keys.length >= 2 && keys.length <= 8) {
        const signature = JSON.stringify(value);
        if (signature.length >= 25 && signature.length <= 300) {
          let index = recordIds.get(signature);
          if (index === undefined) { index = records.length; recordIds.set(signature, index); records.push(null); records[index] = pack(value, false); }
          return { r: index };
        }
      }
      if (!keys.length) return {};
      const signature = JSON.stringify(keys);
      let schema = schemaIds.get(signature);
      if (schema === undefined) { schema = schemas.length; schemaIds.set(signature, schema); schemas.push(keys); }
      return { $: [schema, ...keys.map(key => pack(value[key]))] };
    }
    const packed = pack(source);
    const compact = JSON.stringify({ objectSchemas: schemas, strings, records, snapshot: packed });
    return compact.length < raw.length ? compact : raw;
  }

  function decodeSnapshot(raw) {
    const document = JSON.parse(raw);
    function unpack(value) {
      if (Array.isArray(value)) return value.map(unpack);
      if (!value || typeof value !== 'object') return value;
      if (Number.isInteger(value.r) && Object.keys(value).length === 1 && document.records) return unpack(document.records[value.r]);
      if (Number.isInteger(value.s) && Object.keys(value).length === 1 && document.strings) return document.strings[value.s];
      if (Array.isArray(value.$) && Object.keys(value).length === 1) {
        const [schema, ...values] = value.$;
        const keys = document.objectSchemas[schema];
        if (!Array.isArray(keys) || keys.length !== values.length) throw new Error('Invalid saved object');
        return Object.fromEntries(keys.map((key, index) => [key, unpack(values[index])]));
      }
      return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, unpack(item)]));
    }
    const expanded = Array.isArray(document.objectSchemas) ? JSON.stringify(unpack(document.snapshot)) : raw;
    // Migrate only item and block references, never coordinates, counts or entity IDs.
    const retired = Game.items.retiredIds;
    const parcelPrefixes = Array.from(retired, ([id, replacement]) =>
      ['parcel:[' + JSON.stringify(id) + ',', 'parcel:[' + replacement + ',']);
    return JSON.parse(expanded, function (key, value) {
      if (retired.has(value) && (key === 'itemId' || key === 'originalId' ||
          (key === 'id' && typeof this.count === 'number'))) return retired.get(value);
      if (typeof value === 'string' && value.startsWith('parcel:[') &&
          (key === 'id' || key === 'itemId' || /^\d+,\d+$/.test(key))) {
        for (const [prefix, replacement] of parcelPrefixes) {
          if (value.startsWith(prefix)) return value.replace(prefix, replacement);
        }
      }
      if (key === 'world' && Array.isArray(value)) {
        for (const row of value) {
          for (let x = 0; x < row.length; x++) if (retired.has(row[x])) row[x] = retired.get(row[x]);
        }
      }
      if (key === 'background') return undefined;
      if (value && Array.isArray(value.columnRle)) {
        const row = [];
        for (let i = 0; i < value.columnRle.length; i += 2) {
          const count = value.columnRle[i + 1];
          if (!Number.isInteger(count) || count < 1 || row.length + count > Game.constants.MAX_SAVED_WIDTH) throw new Error('Invalid saved columns');
          for (let n = 0; n < count; n++) row.push(value.columnRle[i]);
        }
        return row;
      }
      if (value && Array.isArray(value.gridRle)) return value.gridRle.map(runs => {
        const row = [];
        for (let i = 0; i < runs.length; i += 2) {
          if (!Number.isInteger(runs[i + 1]) || runs[i + 1] < 1 || row.length + runs[i + 1] > Game.constants.MAX_SAVED_WIDTH) throw new Error('Invalid saved grid');
          const id = retired.get(runs[i]) ?? runs[i];
          for (let n = 0; n < runs[i + 1]; n++) row.push(id);
        }
        return row;
      });
      return value;
    });
  }

  function savedWidth(bundle) {
    const { DIMENSION_WIDTH, MAX_SAVED_WIDTH } = Game.constants;
    let width = DIMENSION_WIDTH;
    for (const row of bundle?.world || []) width = Math.max(width, row.length);
    if (width > MAX_SAVED_WIDTH) throw new Error('Saved world is wider than supported');
    return width > DIMENSION_WIDTH ? MAX_SAVED_WIDTH : DIMENSION_WIDTH;
  }

  // Extend old saves only to the right; never regenerate the explored portion.
  function expandSavedDimension(state, bundle, dimensionName) {
    if (!bundle || !Array.isArray(bundle.world) || !bundle.world.length) return;
    const { SURFACE_BASE, DEEP_START } = Game.constants;
    const WORLD_W = savedWidth(bundle);
    const B = Game.blocks.BLOCK;
    const oldWidth = Math.max(...bundle.world.map(row => row.length));
    bundle.wildlife = Array.isArray(bundle.wildlife) ? bundle.wildlife : null;
    bundle.carvedPumpkins = bundle.carvedPumpkins && typeof bundle.carvedPumpkins === 'object' ? bundle.carvedPumpkins : {};
    const defaults = { biomeAt: 'plains', climateAt: 'temperate', surfaceAt: SURFACE_BASE };
    for (const [key, fallback] of Object.entries(defaults)) {
      if (!Array.isArray(bundle[key])) bundle[key] = [];
      const last = bundle[key][oldWidth - 1] ?? fallback;
      while (bundle[key].length < WORLD_W) bundle[key].push(last);
    }
    if (oldWidth === WORLD_W) return;
    const biome = bundle.biomeAt[oldWidth];
    const surface = bundle.surfaceAt[oldWidth];
    const stone = dimensionName === 'fire' ? B.BASALT : dimensionName === 'water' ? B.CORAL_STONE : B.STONE;
    for (let y = 0; y < bundle.world.length; y++) {
      const row = bundle.world[y];
      const id = biome === 'void' || y < surface ? B.AIR
        : y === surface ? (biome === 'desert' ? B.SAND : biome === 'snow_plains' ? B.SNOW : dimensionName === 'overworld' ? B.GRASS : stone)
        : y < surface + 5 ? (biome === 'desert' ? B.SAND : dimensionName === 'overworld' ? B.DIRT : stone)
        : dimensionName === 'overworld' && y >= DEEP_START ? B.DEEPSTONE : stone;
      while (row.length < WORLD_W) row.push(id);
    }
    const previousWidth = Game.constants.WORLD_W;
    try {
      Game.constants.WORLD_W = WORLD_W;
      Game.natureBiomes?.expandBundle?.(state, bundle, oldWidth, dimensionName);
    } finally {
      Game.constants.WORLD_W = previousWidth;
    }
    bundle.backdrop = null;
  }

  function worldStorageKey(id) {
    return `${WORLD_PREFIX}${id}`;
  }

  function readIndex() {
    try {
      const raw = localStorage.getItem(INDEX_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      return [];
    }
  }

  function writeIndex(index) {
    localStorage.setItem(INDEX_KEY, JSON.stringify(index));
  }

  function generateWorldId() {
    return `world-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e8).toString(36)}`;
  }

  function createWorldMeta(data) {
    const now = Date.now();
    return {
      id: generateWorldId(), interworld: true, newGeneration: data.newGeneration !== false,
      name: data.name || 'Новый мир',
      seed: data.seed || '',
      mode: data.mode || 'survival',
      worldType: data.worldType || 'normal',
      singleBiome: data.singleBiome || 'forest',
      cavernBiome: data.cavernBiome || 'mix',
      landscape3d: !!data.landscape3d,
      unknown: !!data.unknown,
      createdAt: now,
      updatedAt: now,
      preview: data.preview || null,
      promoCode: data.promoCode || null,
    };
  }

  function upsertIndexMeta(meta) {
    const index = readIndex().filter((entry) => entry && entry.id !== meta.id);
    index.unshift({
      id: meta.id,
      name: meta.name,
      seed: meta.seed,
      mode: meta.mode,
      worldType: meta.worldType || 'normal',
      singleBiome: meta.singleBiome || 'forest',
      cavernBiome: meta.cavernBiome || 'mix',
      createdAt: meta.createdAt,
      updatedAt: meta.updatedAt,
      preview: meta.preview || null,
      promoCode: meta.promoCode || null,
    });
    writeIndex(index);
  }

  // Accounting must not interpret a failed index read as an empty account.
  function listPromoRedemptions() {
    const raw = localStorage.getItem(INDEX_KEY);
    const index = raw === null ? [] : JSON.parse(raw);
    if (!Array.isArray(index) || index.some(meta => !meta || typeof meta !== 'object')) throw new Error('Повреждён список сохранённых миров.');
    return [...index, ...Game.worldStorage.list()].map(meta => meta.promoCode).filter(promo => promo?.singleUse);
  }

  function listWorlds() {
    const worlds = new Map(readIndex().map(meta => [meta.id, meta]));
    for (const meta of Game.worldStorage.list()) worlds.set(meta.id, meta);
    return [...worlds.values()].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }

  function savingFailed(state, error) {
    state.saveError = error?.name === 'QuotaExceededError'
      ? 'Недостаточно места для сохранения в браузере.'
      : `Ошибка сохранения: ${error?.message || error?.name || 'хранилище недоступно'}`;
    return false;
  }

  function saveWorld(state, preview = null) {
    if (!state.worldMeta || !state.worldMeta.id) return false;
    const storage = Game.worldStorage;
    if (!storage.initialized) return storage.ready.then(() => saveWorld(state, preview));
    try {
      ensureDimensions(state);
      syncActiveDimension(state);
      const nextMeta = {
        ...state.worldMeta,
        updatedAt: Date.now(),
        preview: preview ?? state.worldMeta.preview ?? null,
      };
      state.worldMeta = nextMeta;
      const raw = encodeSnapshot(snapshotState(state));
      const writeDatabase = () => storage.write({ id: nextMeta.id, meta: nextMeta, raw })
        .then(() => { Game.promoCodes?.remember(nextMeta.promoCode); state.saveError = null; return true; })
        .catch(error => savingFailed(state, error));
      // Once a world moves to IndexedDB, keep writing to that authoritative copy.
      if (storage.get(nextMeta.id)) return writeDatabase();
      try {
        localStorage.setItem(worldStorageKey(nextMeta.id), raw);
        upsertIndexMeta(nextMeta);
        Game.promoCodes?.remember(nextMeta.promoCode);
        state.saveError = null;
        return true;
      } catch (error) {
        if (storage.available) return writeDatabase();
        return savingFailed(state, error);
      }
    } catch (error) { return savingFailed(state, error); }
  }

  function loadWorld(worldId) {
    const storage = Game.worldStorage;
    if (!storage.initialized) return storage.ready.then(() => loadWorld(worldId));
    const previousWidth = Game.constants.WORLD_W;
    try {
      const raw = storage.get(worldId)?.raw || localStorage.getItem(worldStorageKey(worldId));
      if (!raw) return null;
      const data = decodeSnapshot(raw);
      // The active grid is stored at the root. Other maps have independent bounds.
      const activeWidth = savedWidth(data);
      const width = data.activeDimension && data.activeDimension !== 'overworld'
        ? savedWidth(data.dimensions?.overworld) : activeWidth;
      const state = createGameState({ ...data.worldMeta, width: activeWidth });

      state.worldMeta = {
        ...state.worldMeta,
        ...(data.worldMeta || {}),
        width,
        id: worldId,
      };
      if (state.worldMeta.mode === 'mobile') state.worldMeta.mode = 'survival';
      delete state.worldMeta.modId;
      delete state.worldMeta.modName;
      delete state.worldMeta.modSummary;
      state.blockLayers = data.blockLayers || {};
      state.wallTorches = data.wallTorches || {};
      state.fluidFlows = data.fluidFlows || {};
      state.backdrop = data.backdrop || null;
      state.layersVersion = data.layersVersion || 0;
      state.greatTrees = data.greatTrees || [];
      state.farming = data.farming && typeof data.farming === 'object' ? data.farming : null;
      state.seasons = data.seasons && typeof data.seasons === 'object' ? data.seasons : null;
      state.world = Array.isArray(data.world) ? data.world : state.world;
      state.biomeAt = Array.isArray(data.biomeAt) ? data.biomeAt : state.biomeAt;
      state.climateAt = Array.isArray(data.climateAt) ? data.climateAt : state.climateAt;
      state.surfaceAt = Array.isArray(data.surfaceAt) ? data.surfaceAt : state.surfaceAt;
      state.cavesMountains = data.cavesMountains && data.cavesMountains.version === 1 ? data.cavesMountains : null;
      state.wildlife = Array.isArray(data.wildlife) ? data.wildlife : null;
      state.parcels = data.parcels || {};
      state.carvedPumpkins = data.carvedPumpkins && typeof data.carvedPumpkins === 'object' ? data.carvedPumpkins : {};
      state.christmas = data.christmas || null;
      state.christmasMobs = Array.isArray(data.christmasMobs) ? data.christmasMobs : [];
      state.christmasProgress = Math.max(0, Math.min(5, Number(data.christmasProgress) || 0));
      state.horror = data.horror && typeof data.horror === 'object' ? data.horror : null;
      state.undergroundSites = data.undergroundSites || null;
      state.horrorMobs = Array.isArray(data.horrorMobs) ? data.horrorMobs : [];
      state.horrorShots = Array.isArray(data.horrorShots) ? data.horrorShots : [];
      state.animals = Array.isArray(data.animals) ? data.animals : state.animals;
      state.zombies = Array.isArray(data.zombies) ? data.zombies : state.zombies;
      state.spiders = Array.isArray(data.spiders) ? data.spiders : state.spiders;
      state.fireGuards = Array.isArray(data.fireGuards) ? data.fireGuards : state.fireGuards;
      state.waterfolk = Array.isArray(data.waterfolk) ? data.waterfolk : state.waterfolk;
      state.windfolk = Array.isArray(data.windfolk) ? data.windfolk : state.windfolk;
      state.humans = Array.isArray(data.humans) ? data.humans : state.humans;
      state.humanSettlements = data.humanSettlements && typeof data.humanSettlements === 'object'
        ? {
            villages: Array.isArray(data.humanSettlements.villages) ? data.humanSettlements.villages : [],
            nodes: Array.isArray(data.humanSettlements.nodes) ? data.humanSettlements.nodes : [],
            edges: Array.isArray(data.humanSettlements.edges) ? data.humanSettlements.edges : [],
          }
        : state.humanSettlements;
      state.dwarves = Array.isArray(data.dwarves) ? data.dwarves : state.dwarves;
      state.dwarfColony = data.dwarfColony && typeof data.dwarfColony === 'object'
        ? {
            homes: Array.isArray(data.dwarfColony.homes) ? data.dwarfColony.homes : [],
            stockpiles: Array.isArray(data.dwarfColony.stockpiles) ? data.dwarfColony.stockpiles : [],
            halls: Array.isArray(data.dwarfColony.halls) ? data.dwarfColony.halls : [],
            shafts: Array.isArray(data.dwarfColony.shafts) ? data.dwarfColony.shafts : [],
            worksites: Array.isArray(data.dwarfColony.worksites) ? data.dwarfColony.worksites : [],
            nodes: Array.isArray(data.dwarfColony.nodes) ? data.dwarfColony.nodes : [],
            edges: Array.isArray(data.dwarfColony.edges) ? data.dwarfColony.edges : [],
            settlements: Array.isArray(data.dwarfColony.settlements) ? data.dwarfColony.settlements : [],
          }
        : state.dwarfColony;
      state.foods = Array.isArray(data.foods) ? data.foods : state.foods;
      state.chests = normalizeChests(data.chests);
      state.furnaces = normalizeFurnaces(data.furnaces);
      state.doors = Game.doorSystem.restoreDoors(state, data.doors);
      state.fireCaves = data.fireCaves && typeof data.fireCaves === 'object'
        ? {
            region: data.fireCaves.region || null,
            shrine: data.fireCaves.shrine || null,
          }
        : state.fireCaves;
      state.firePyramid = data.firePyramid && typeof data.firePyramid === 'object'
        ? data.firePyramid
        : state.firePyramid;
      state.fireBoss = data.fireBoss && typeof data.fireBoss === 'object'
        ? data.fireBoss
        : state.fireBoss;
      state.fireKing = data.fireKing && typeof data.fireKing === 'object'
        ? data.fireKing
        : state.fireKing;
      state.fireDungeon = data.fireDungeon && typeof data.fireDungeon === 'object'
        ? data.fireDungeon
        : state.fireDungeon;
      state.friendlyFireKing = data.friendlyFireKing && typeof data.friendlyFireKing === 'object'
        ? data.friendlyFireKing
        : state.friendlyFireKing;
      state.waterCaves = data.waterCaves && typeof data.waterCaves === 'object'
        ? data.waterCaves
        : state.waterCaves;
      state.airCaves = data.airCaves && typeof data.airCaves === 'object'
        ? data.airCaves
        : state.airCaves;
      state.waterWell = data.waterWell && typeof data.waterWell === 'object'
        ? data.waterWell
        : state.waterWell;
      state.goldenFlowerGuardian = data.goldenFlowerGuardian && typeof data.goldenFlowerGuardian === 'object'
        ? data.goldenFlowerGuardian
        : state.goldenFlowerGuardian;
      state.airGuardian = data.airGuardian && typeof data.airGuardian === 'object'
        ? data.airGuardian
        : state.airGuardian;
      state.airThief = data.airThief && typeof data.airThief === 'object'
        ? data.airThief
        : state.airThief;
      state.evilTrunk = data.evilTrunk && typeof data.evilTrunk === 'object'
        ? data.evilTrunk
        : state.evilTrunk;
      state.kraken = data.kraken && typeof data.kraken === 'object'
        ? data.kraken
        : state.kraken;
      state.quake = data.quake && typeof data.quake === 'object'
        ? data.quake
        : state.quake;
      state.fireWorldMeta = data.fireWorldMeta && typeof data.fireWorldMeta === 'object'
        ? data.fireWorldMeta
        : state.fireWorldMeta;
      state.waterWorldMeta = data.waterWorldMeta && typeof data.waterWorldMeta === 'object'
        ? data.waterWorldMeta
        : state.waterWorldMeta;
      state.airWorldMeta = data.airWorldMeta && typeof data.airWorldMeta === 'object'
        ? data.airWorldMeta
        : state.airWorldMeta;
      state.undergroundWorldMeta = data.undergroundWorldMeta && typeof data.undergroundWorldMeta === 'object'
        ? data.undergroundWorldMeta
        : state.undergroundWorldMeta;
      state.endWorldMeta = data.endWorldMeta && typeof data.endWorldMeta === 'object'
        ? data.endWorldMeta
        : state.endWorldMeta;
      state.dimensions = data.dimensions && typeof data.dimensions === 'object'
        ? {
            overworld: data.dimensions.overworld || null,
            fire: data.dimensions.fire || null,
            water: data.dimensions.water || null,
            air: data.dimensions.air || null,
            underground: data.dimensions.underground || null,
            end: data.dimensions.end || null,
          }
        : state.dimensions;
      state.activeDimension = typeof data.activeDimension === 'string' ? data.activeDimension : 'overworld';
      state.portalLinks = data.portalLinks && typeof data.portalLinks === 'object'
        ? {
            fireGate: data.portalLinks.fireGate || null,
            waterGate: data.portalLinks.waterGate || null,
            airGate: data.portalLinks.airGate || null,
            undergroundGate: data.portalLinks.undergroundGate || null,
            undergroundGates: data.portalLinks.undergroundGates && typeof data.portalLinks.undergroundGates === 'object' ? data.portalLinks.undergroundGates : {},
            endGate: data.portalLinks.endGate || null,
          }
        : { fireGate: null, waterGate: null, airGate: null, undergroundGate: null, undergroundGates: {}, endGate: null };
      state.gameOver = !!data.gameOver;
      state.hardcoreDeath = data.hardcoreDeath && typeof data.hardcoreDeath === 'object' ? data.hardcoreDeath : null;
      state.endingScene = data.endingScene && typeof data.endingScene === 'object' ? data.endingScene : null;
      state.cycleTime = Number.isFinite(data.cycleTime) ? data.cycleTime : state.cycleTime;
      state.satietyTick = Number.isFinite(data.satietyTick) ? data.satietyTick : state.satietyTick;
      state.starvationTick = Number.isFinite(data.starvationTick) ? data.starvationTick : state.starvationTick;
      state.regenTick = Number.isFinite(data.regenTick) ? data.regenTick : state.regenTick;
      state.zombieSpawnTick = Number.isFinite(data.zombieSpawnTick) ? data.zombieSpawnTick : 0;
      state.zombieCaveSpawnTick = Number.isFinite(data.zombieCaveSpawnTick) ? data.zombieCaveSpawnTick : 0;
      state.spiderSpawnTick = Number.isFinite(data.spiderSpawnTick) ? data.spiderSpawnTick : 0;
      state.spiderCaveSpawnTick = Number.isFinite(data.spiderCaveSpawnTick) ? data.spiderCaveSpawnTick : 0;
      state.attackFlash = Number.isFinite(data.attackFlash) ? data.attackFlash : 0;
      state.fluidTick = Number.isFinite(data.fluidTick) ? data.fluidTick : 0;
      state.weather = data.weather && typeof data.weather === 'object'
        ? {
            type: data.weather.type || 'clear',
            targetType: data.weather.targetType || data.weather.type || 'clear',
            intensity: Number.isFinite(data.weather.intensity) ? data.weather.intensity : 0,
            targetIntensity: Number.isFinite(data.weather.targetIntensity) ? data.weather.targetIntensity : 0,
            timer: Number.isFinite(data.weather.timer) ? data.weather.timer : 24,
            contextKey: typeof data.weather.contextKey === 'string' ? data.weather.contextKey : '',
          }
        : state.weather;
      state.friendshipAmuletTick = Number.isFinite(data.friendshipAmuletTick) ? data.friendshipAmuletTick : 0;
      state.steamEffects = Array.isArray(data.steamEffects) ? data.steamEffects : [];
      state.echoPulse = data.echoPulse && typeof data.echoPulse === 'object'
        ? {
            timer: Number.isFinite(data.echoPulse.timer) ? data.echoPulse.timer : 0,
            cooldown: Number.isFinite(data.echoPulse.cooldown) ? data.echoPulse.cooldown : 0,
            ores: Array.isArray(data.echoPulse.ores) ? data.echoPulse.ores : [],
            passages: Array.isArray(data.echoPulse.passages) ? data.echoPulse.passages : [],
            structures: Array.isArray(data.echoPulse.structures) ? data.echoPulse.structures : [],
          }
        : state.echoPulse;
      state.invisibilityBlocks = Array.isArray(data.invisibilityBlocks) ? data.invisibilityBlocks : state.invisibilityBlocks;
      state.invisibilityGroupSeed = Number.isFinite(data.invisibilityGroupSeed) ? data.invisibilityGroupSeed : state.invisibilityGroupSeed;
      state.temporaryEarthBlocks = Array.isArray(data.temporaryEarthBlocks) ? data.temporaryEarthBlocks : state.temporaryEarthBlocks;
      state.factionMemory = data.factionMemory && typeof data.factionMemory === 'object' ? data.factionMemory : state.factionMemory;
      state.settings = data.settings && typeof data.settings === 'object'
        ? {
            ...state.settings,
            ...data.settings,
            ambientNpcSpeech: data.settings.ambientNpcSpeech !== false,
            controlHints: data.settings.controlHints !== false,
          }
        : state.settings;
      state.achievements = data.achievements && typeof data.achievements === 'object'
        ? {
            unlocked: data.achievements.unlocked && typeof data.achievements.unlocked === 'object' ? data.achievements.unlocked : {},
            order: Array.isArray(data.achievements.order) ? data.achievements.order : [],
            snowTypes: (data.achievements.snowTypes || 0) & 7,
            scanTick: Number.isFinite(data.achievements.scanTick) ? data.achievements.scanTick : 0,
          }
        : state.achievements;

      if (data.player) {
        Object.assign(state.player, data.player);
        state.player.hotbar = normalizeSlotArray(data.player.hotbar, HOTBAR_SIZE);
        state.player.inventory = normalizeSlotArray(data.player.inventory, 27);
        state.player.armor = normalizeArmorSlots(data.player.armor);
        if (!state.player.spawnPoint || typeof state.player.spawnPoint !== 'object') {
          state.player.spawnPoint = { dimension: 'overworld', x: state.player.x, y: state.player.y };
        }
        if (!Array.isArray(state.player.sleepRespawnHistory)) state.player.sleepRespawnHistory = [];
      }

      state.crafting.open = false;
      state.crafting.tab = 'craft';
      state.crafting.grid = Array.from({ length: 9 }, () => createSlot());
      state.crafting.cursor = createSlot();
      state.crafting.result = null;
      state.crafting.chestOpenKey = null;
      state.crafting.tradeHumanId = null;
      state.pause.open = false;
      state.pause.confirmRestart = false;
      state.pause.showModePicker = false;
      state.pause.showAssistant = false;
      state.pause.statusText = '';
      state.autosaveTick = 0;
      expandSavedDimension(state, state, state.activeDimension);
      for (const [name, bundle] of Object.entries(state.dimensions)) {
        expandSavedDimension(state, bundle, name);
      }
      ensureDimensions(state);
      if (!data.dimensions || !state.dimensions[state.activeDimension]) syncActiveDimension(state);
      else if (state.dimensions[state.activeDimension]) Game.state.applyDimensionState(state, state.dimensions[state.activeDimension]);
      Game.generation.retrofitVillageBackWalls(state);
      Game.generation.retrofitVillageWorkyards(state);
      Game.layers.initialize(state);
      syncActiveDimension(state);
      return state;
    } catch (error) {
      Game.constants.WORLD_W = previousWidth;
      return null;
    }
  }

  function deleteWorld(worldId) {
    const storage = Game.worldStorage;
    if (!storage.initialized) return storage.ready.then(() => deleteWorld(worldId));
    // Preserve one-time redemption even when the rewarded world is deleted.
    try {
      const raw = storage.get(worldId)?.raw || localStorage.getItem(worldStorageKey(worldId));
      const promo = raw ? decodeSnapshot(raw).worldMeta?.promoCode : null;
      if (Game.promoCodes && !Game.promoCodes.remember(promo)) return false;
    } catch (error) { return false; }
    try {
      localStorage.removeItem(worldStorageKey(worldId));
      const nextIndex = readIndex().filter((entry) => entry && entry.id !== worldId);
      writeIndex(nextIndex);
    } catch (error) {
      // A full local index does not prevent deleting a database-only world.
      if (!storage.get(worldId)) return false;
    }
    if (storage.get(worldId)) return storage.remove(worldId).catch(() => false);
    return true;
  }

  function migrateLegacySave() {
    try {
      if (readIndex().length > 0) return;
      const raw = localStorage.getItem(LEGACY_SAVE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      const meta = createWorldMeta({ name: 'Старый мир', newGeneration: false, seed: '', mode: 'survival', preview: null });
      data.worldMeta = { ...meta, ...(data.worldMeta || {}), interworld: false, id: meta.id };
      localStorage.setItem(worldStorageKey(meta.id), JSON.stringify(data));
      upsertIndexMeta(data.worldMeta);
      localStorage.removeItem(LEGACY_SAVE_KEY);
    } catch (error) {
      // ignore migration failures
    }
  }

  function purgeMods() {
    try {
      const index = readIndex();
      for (const entry of index) {
        if (!entry || !entry.id) continue;
        delete entry.modId;
        delete entry.modName;
        delete entry.modSummary;
        const raw = localStorage.getItem(worldStorageKey(entry.id));
        if (!raw) continue;
        try {
          const snapshot = JSON.parse(raw);
          if (snapshot && snapshot.worldMeta && typeof snapshot.worldMeta === 'object') {
            delete snapshot.worldMeta.modId;
            delete snapshot.worldMeta.modName;
            delete snapshot.worldMeta.modSummary;
          }
          localStorage.setItem(worldStorageKey(entry.id), JSON.stringify(snapshot));
        } catch (error) {
          // ignore single world cleanup failures
        }
      }
      writeIndex(index);
      const modIndexRaw = localStorage.getItem(MOD_INDEX_KEY);
      if (modIndexRaw) {
        const modIndex = JSON.parse(modIndexRaw);
        if (Array.isArray(modIndex)) {
          for (const entry of modIndex) {
            if (entry && entry.id) localStorage.removeItem(`${MOD_PREFIX}${entry.id}`);
          }
        }
      }
      localStorage.removeItem(MOD_INDEX_KEY);
    } catch (error) {
      // ignore purge failures
    }
  }

  Game.saveSystem = { saveWorld, loadWorld, listWorlds, listPromoRedemptions, deleteWorld, createWorldMeta, migrateLegacySave, purgeMods };
})();
