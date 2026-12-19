(() => {
  const Game = window.MC2D;
  const { SURFACE_BASE, TILE, HOTBAR_SIZE, BREATH_TOTAL } = Game.constants;
  const { createGrid } = Game.world;
  const { createSlot } = Game.inventory;
  const { createArmorSlots } = Game.combat;
  const DIMENSION_KEYS = [
    'world',
    'blockLayers',
    'wallTorches',
    'fluidFlows',
    'backdrop',
    'layersVersion',
    'seasons',
    'farming',
    'biomeAt',
    'cavesMountains',
    'climateAt',
    'surfaceAt',
    'animals',
    'wildlife',
    'parcels',
    'carvedPumpkins',
    'horror',
    'christmas',
    'christmasMobs',
    'undergroundSites',
    'horrorMobs',
    'horrorShots',
    'zombies',
    'spiders',
    'fireGuards',
    'waterfolk',
    'windfolk',
    'humans',
    'dwarves',
    'humanSettlements',
    'dwarfColony',
    'foods',
    'chests',
    'furnaces',
    'doors',
    'fireCaves',
    'firePyramid',
    'fireBoss',
    'fireKing',
    'fireDungeon',
    'friendlyFireKing',
    'waterCaves',
    'airCaves',
    'waterWell',
    'goldenFlowerGuardian',
    'airGuardian',
    'airThief',
    'evilTrunk',
    'greatTrees',
    'kraken',
    'quake',
    'fireWorldMeta',
    'waterWorldMeta',
    'airWorldMeta',
    'undergroundWorldMeta',
    'endWorldMeta',
    'zombieSpawnTick',
    'zombieCaveSpawnTick',
    'spiderSpawnTick',
    'spiderCaveSpawnTick',
    'fluidTick',
    'weather',
    'invisibilityBlocks',
    'invisibilityGroupSeed',
    'temporaryEarthBlocks',
  ];

  function createPlayer() {
    return {
      x: 20 * TILE,
      y: 0,
      w: 12,
      h: 24,
      vx: 0,
      vy: 0,
      onGround: false,
      facing: 1,
      health: 10,
      satiety: 100,
      food: 0,
      selectedSlot: 0,
      inventory: Array.from({ length: 27 }, () => createSlot()),
      hotbar: Array.from({ length: HOTBAR_SIZE }, () => createSlot()),
      armor: createArmorSlots(),
      breath: BREATH_TOTAL,
      inWater: false,
      underwater: false,
      onLadder: false,
      creativeFlight: false,
      sprinting: false,
      portalCooldown: 0,
      stepSoundTimer: 0,
      swimSoundTimer: 0,
      lavaSoundTimer: 0,
      fallDistance: 0,
      respawnInvuln: 0,
      sleeping: false,
      sleepTimer: 0,
      sleepBlockX: null,
      sleepBlockY: null,
      spawnPoint: null,
      sleepRespawnHistory: [],
      steamCloudCooldown: 0,
      steamForm: false,
      invisibilityTimer: 0,
      nightVisionTimer: 0,
      rootHeartTimer: 0,
      rootHeartCooldown: 0,
      rootHeartRegenTick: 0,
    };
  }

  function createGameState(worldMeta = null) {
    Game.constants.WORLD_W = worldMeta?.width === Game.constants.DIMENSION_WIDTH
      ? Game.constants.DIMENSION_WIDTH : Game.constants.DEFAULT_WORLD_WIDTH;
    return {
      worldMeta: {
        width: Game.constants.WORLD_W,
        interworld: !!worldMeta?.interworld,
        newGeneration: !!worldMeta?.newGeneration,
        id: worldMeta && worldMeta.id ? worldMeta.id : null,
        name: worldMeta && worldMeta.name ? worldMeta.name : 'Новый мир',
        seed: worldMeta && worldMeta.seed ? worldMeta.seed : '',
        landscape3d: !!worldMeta?.landscape3d,
        unknown: !!worldMeta?.unknown,
        promoCode: worldMeta?.promoCode || null,
        horrorDeaths: Math.max(0, Math.min(5, Math.floor(Number(worldMeta?.horrorDeaths) || 0))),
        mode: worldMeta && worldMeta.mode ? worldMeta.mode : 'survival',
        worldType: worldMeta && worldMeta.worldType ? worldMeta.worldType : 'normal',
        singleBiome: worldMeta && worldMeta.singleBiome ? worldMeta.singleBiome : 'forest',
        cavernBiome: worldMeta && worldMeta.cavernBiome ? worldMeta.cavernBiome : 'mix',
        createdAt: worldMeta && worldMeta.createdAt ? worldMeta.createdAt : Date.now(),
        updatedAt: worldMeta && worldMeta.updatedAt ? worldMeta.updatedAt : Date.now(),
      },
      world: createGrid(),
      blockLayers: {},
      wallTorches: {},
      fluidFlows: {},
      backdrop: null,
      layersVersion: 0,
      cavesMountains: null,
      biomeAt: Array(Game.constants.WORLD_W).fill('plains'),
      climateAt: Array(Game.constants.WORLD_W).fill('temperate'),
      surfaceAt: Array(Game.constants.WORLD_W).fill(SURFACE_BASE),
      animals: [],
      wildlife: null,
      parcels: {},
      carvedPumpkins: {},
      christmas: null,
      christmasMobs: [],
      christmasProgress: 0,
      horror: null,
      horrorMobs: [],
      horrorShots: [],
      zombies: [],
      spiders: [],
      fireGuards: [],
      waterfolk: [],
      windfolk: [],
      humans: [],
      dwarves: [],
      humanSettlements: {
        villages: [],
        nodes: [],
        edges: [],
      },
      dwarfColony: {
        homes: [],
        stockpiles: [],
        halls: [],
        shafts: [],
        worksites: [],
        nodes: [],
        edges: [],
        settlements: [],
      },
      foods: [],
      chests: {},
      furnaces: {},
      doors: {},
      fireCaves: {
        region: null,
        shrine: null,
      },
      firePyramid: null,
      fireBoss: null,
      fireKing: null,
      fireDungeon: null,
      friendlyFireKing: null,
      waterCaves: null,
      airCaves: null,
      waterWell: null,
      goldenFlowerGuardian: null,
      airGuardian: null,
      airThief: null,
      evilTrunk: null,
      greatTrees: [],
      kraken: null,
      quake: null,
      fireWorldMeta: null,
      waterWorldMeta: null,
      airWorldMeta: null,
      undergroundWorldMeta: null,
      endWorldMeta: null,
      dimensions: {
        overworld: null,
        fire: null,
        water: null,
        air: null,
        underground: null,
        end: null,
      },
      activeDimension: 'overworld',
      portalLinks: {
        fireGate: null,
        waterGate: null,
        airGate: null,
        undergroundGate: null,
        undergroundGates: {},
        endGate: null,
      },
      player: createPlayer(),
      gameOver: false,
      hardcoreDeath: null,
      endingScene: null,
      cycleTime: 0,
      seasons: null,
      farming: null,
      satietyTick: 0,
      starvationTick: 0,
      regenTick: 0,
      zombieSpawnTick: 0,
      zombieCaveSpawnTick: 0,
      spiderSpawnTick: 0,
      spiderCaveSpawnTick: 0,
      attackFlash: 0,
      fluidTick: 0,
      weather: {
        type: 'clear',
        targetType: 'clear',
        intensity: 0,
        targetIntensity: 0,
        timer: 24,
        contextKey: '',
      },
      friendshipAmuletTick: 0,
      steamEffects: [],
      echoPulse: {
        timer: 0,
        cooldown: 0,
        ores: [],
        passages: [],
        structures: [],
      },
      invisibilityBlocks: [],
      invisibilityGroupSeed: 1,
      temporaryEarthBlocks: [],
      speechBubbles: [],
      speechSystem: {
        clock: 0,
        globalCooldown: 0,
        ambientMuteTimer: 0,
        ambientScanTimer: 0,
        lastPhase: null,
        recentLineIds: [],
        lineCooldowns: {},
        eventQueue: [],
        pendingReplies: [],
      },
      factionMemory: {
        humanVillages: {},
        humansGlobal: { reputation: 0, helped: false, harmed: false, tradedCount: 0 },
        dwarvesGlobal: { reputation: 0, helped: false, harmed: false, tradedCount: 0 },
        waterfolk: { reputation: 0, helped: false, harmed: false, tradedCount: 0 },
        windfolk: { reputation: 0, helped: false, harmed: false, tradedCount: 0 },
      },
      settings: {
        ambientNpcSpeech: true,
        controlHints: true,
      },
      autosaveTick: 0,
      breaking: null,
      crafting: {
        open: false,
        tab: 'craft',
        recipesPage: 0,
        grid: Array.from({ length: 9 }, () => createSlot()),
        cursor: createSlot(),
        result: null,
        chestOpenKey: null,
        tradeSettlementId: null,
        tradeHumanId: null,
        tradeStatus: '',
      },
      pause: {
        open: false,
        confirmRestart: false,
        showControls: false,
        showModePicker: false,
        showCompass: false,
        showAssistant: false,
        activeCompassTarget: null,
        compassPage: 0,
        statusText: '',
        fullscreenLabel: 'Полный экран',
      },
      ui: {
        controlMode: 'desktop',
        fps: 0,
        fpsFrames: 0,
        fpsAccum: 0,
        noticeText: '',
        noticeTimer: 0,
      },
      achievements: {
        unlocked: {},
        order: [],
        scanTick: 0,
      },
    };
  }

  function captureDimensionState(state) {
    const bundle = {};
    for (const key of DIMENSION_KEYS) bundle[key] = state[key];
    return bundle;
  }

  function enforcePeacefulMode(state) {
    if (state.worldMeta?.mode !== 'peaceful') return;
    for (const dimension of [state, ...Object.values(state.dimensions || {})]) {
      for (const key of ['zombies', 'spiders', 'fireGuards', 'horrorMobs']) {
        if (Array.isArray(dimension?.[key])) dimension[key].length = 0;
      }
    }
    state.player.satiety = 100;
    state.starvationTick = state.satietyTick = 0;
  }

  function applyDimensionState(state, bundle) {
    if (!bundle) return;
    Game.constants.WORLD_W = bundle.world[0].length;
    for (const key of DIMENSION_KEYS) state[key] = bundle[key];
    enforcePeacefulMode(state);
    if (Game.doorSystem) Game.doorSystem.restoreDoors(state, state.doors);
    state.parcels = bundle.parcels || {};
    state.christmasMobs = bundle.christmasMobs || [];
    state.wildlife = Array.isArray(bundle.wildlife) ? bundle.wildlife : null;
    state.carvedPumpkins = bundle.carvedPumpkins && typeof bundle.carvedPumpkins === 'object' ? bundle.carvedPumpkins : {};
    if (Game.generation) {
      Game.generation.retrofitVillageBackWalls(state);
      Game.generation.retrofitVillageWorkyards(state);
    }
  }

  function ensureDimensions(state) {
    if (!state.dimensions || typeof state.dimensions !== 'object') {
      state.dimensions = { overworld: null, fire: null, water: null, air: null, underground: null, end: null };
    }
    if (!state.dimensions.overworld) state.dimensions.overworld = captureDimensionState(state);
    if (!state.activeDimension) state.activeDimension = 'overworld';
    if (!state.portalLinks || typeof state.portalLinks !== 'object') state.portalLinks = { fireGate: null, waterGate: null, airGate: null, undergroundGate: null, undergroundGates: {}, endGate: null };
    if (!('fireGate' in state.portalLinks)) state.portalLinks.fireGate = null;
    if (!('waterGate' in state.portalLinks)) state.portalLinks.waterGate = null;
    if (!('airGate' in state.portalLinks)) state.portalLinks.airGate = null;
    if (!('undergroundGate' in state.portalLinks)) state.portalLinks.undergroundGate = null;
    if (!('undergroundGates' in state.portalLinks) || !state.portalLinks.undergroundGates || typeof state.portalLinks.undergroundGates !== 'object') state.portalLinks.undergroundGates = {};
    if (!('endGate' in state.portalLinks)) state.portalLinks.endGate = null;
  }

  function syncActiveDimension(state) {
    ensureDimensions(state);
    state.dimensions[state.activeDimension] = captureDimensionState(state);
  }

  function switchDimension(state, name) {
    ensureDimensions(state);
    if (!state.dimensions[name]) return false;
    state.dimensions[state.activeDimension] = captureDimensionState(state);
    state.activeDimension = name;
    applyDimensionState(state, state.dimensions[name]);
    if (Game.layers) Game.layers.initialize(state);
    state.breaking = null;
    if (state.crafting) {
      state.crafting.chestOpenKey = null;
      state.crafting.tradeSettlementId = null;
      state.crafting.tradeHumanId = null;
      state.crafting.tradeStatus = '';
    }
    return true;
  }

  Game.state = { createGameState, enforcePeacefulMode, captureDimensionState, applyDimensionState, ensureDimensions, syncActiveDimension, switchDimension, DIMENSION_KEYS };
})();
