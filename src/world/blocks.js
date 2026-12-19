(() => {
  const Game = window.MC2D;

  const BLOCK = {
    AIR: 0,
    GRASS: 1,
    DIRT: 2,
    STONE: 3,
    WOOD: 4,
    LEAF: 5,
    WATER: 6,
    LAVA: 7,
    BEDROCK: 8,
    PLANK: 9,
    COBWEB: 10,
    COAL_ORE: 11,
    TORCH: 12,
    FURNACE: 13,
    BLACKSTONE: 14,
    GOLD_ORE: 15,
    PILLAR: 16,
    LADDER: 17,
    DEEPSTONE: 18,
    DEEP_ORE: 19,
    CHEST: 20,
    DOOR: 21,
    PATH: 22,
    SAND: 23,
    SANDSTONE: 24,
    CACTUS: 25,
    DRY_BUSH: 26,
    IRON_ORE: 27,
    DIAMOND_ORE: 28,
    BASALT: 29,
    FIRE_SEAL: 30,
    FIRE_PORTAL: 31,
    RED_EARTH: 32,
    FRIENDSHIP_ORE: 33,
    FRIENDSHIP_AMULET: 34,
    PILLOW: 35,
    SNOW: 36,
    SPRUCE_WOOD: 37,
    SPRUCE_LEAF: 38,
    WATER_FRAME: 39,
    WATER_CRYSTAL: 40,
    WATER_DIMENSION_PORTAL: 42,
    GOLDEN_FLOWER: 43,
    GOLDEN_GARDEN_SHELL: 44,
    STEAM_ORE: 45,
    MAIN_WELL_FRAME: 46,
    CLOUD: 47,
    STEAM_WATER: 48,
    AIR_CRYSTAL: 49,
    AIR_ENTRANCE_FRAME: 50,
    AIR_DIMENSION_PORTAL: 51,
    AIR_THIEF_PORTAL: 52,
    INVISIBLE_BLOCK: 53,
    INVISIBLE_ORE: 54,
    AIR_HOME_PORTAL: 55,
    GREAT_TREE_WOOD: 56,
    MOSS: 57,
    END_GATE: 58,
    ELEMENTAL_RETURN_PORTAL: 59,
    MUSHROOM_SOIL: 60,
    WHITE_MUSHROOM_STEM: 61,
    WHITE_MUSHROOM_CAP: 62,
    FLY_AGARIC_STEM: 63,
    FLY_AGARIC_CAP: 64,
    GLOW_MUSHROOM_STEM: 65,
    GLOW_MUSHROOM_CAP: 66,
    SMALL_WHITE_MUSHROOM: 67,
    SMALL_FLY_AGARIC: 68,
    SMALL_GLOW_MUSHROOM: 69,
    ECHO_CORE: 70,
    ECHO_SHARD_PEDESTAL: 71,
    ROOT_NODE: 72,
    ROOT_CORE: 73,
    ROOT_STONE: 74,
    ROOT_PLATFORM: 75,
    PINK_CORAL: 76,
    BLUE_CORAL: 77,
    GOLD_CORAL: 78,
    CORAL_STONE: 79,
    GLOW_ALGAE: 80,
    TALL_GLOW_ALGAE: 81,
    ASH: 82,
    ASH_STONE: 83,
    EMBER_FLOWER: 84,
    EMBER_SHRUB: 85,
    SEQUOIA_WOOD: 86,
    SEQUOIA_LEAF: 87,
    SEQUOIA_PLANK: 88,
    MAPLE_WOOD: 89,
    ROWAN_WOOD: 90,
    ASPEN_WOOD: 91,
    BIRCH_WOOD: 92,
    CHERRY_WOOD: 93,
    MAPLE_LEAF: 94,
    ROWAN_LEAF: 95,
    ASPEN_LEAF: 96,
    BIRCH_LEAF: 97,
    CHERRY_LEAF: 98,
    AUTUMN_LEAF: 99,
    AUTUMN_GRASS: 100,
    LEAF_LITTER: 101,
    PINK_FLOWERS: 102,
    CHANTERELLE: 103,
    WHEAT_FARMLAND: 104,
    CARROT_FARMLAND: 105,
    OAK_SAPLING: 106,
    SPRUCE_SAPLING: 107,
    SEQUOIA_SAPLING: 108,
    MAPLE_SAPLING: 109,
    ROWAN_SAPLING: 110,
    ASPEN_SAPLING: 111,
    BIRCH_SAPLING: 112,
    CHERRY_SAPLING: 113,
    SCARECROW_HEAD: 114,
    WILLOW_WOOD: 115,
    WILLOW_LEAF: 116,
    WILLOW_SAPLING: 117,
    MANGROVE_WOOD: 118,
    MANGROVE_LEAF: 119,
    MANGROVE_SAPLING: 120,
    JUNGLE_WOOD: 121,
    JUNGLE_LEAF: 122,
    JUNGLE_SAPLING: 123,
    PODZOL: 124,
    MUD: 125,
    REED: 126,
    LILY: 127,
    VINE: 128,
    FERN: 129,
    BERRY_BUSH: 130,
    BERRY_BUSH_RIPE: 131,
    PUMPKIN_FARMLAND: 132,
    PUMPKIN: 133,
    CARVING_BENCH: 134,
    CARVED_PUMPKIN: 135,
    JACK_O_LANTERN: 136,
    GIFT: 137,
    FESTIVE_LEAF: 138,
    TREE_STAR: 139,
    SNOWMAN_BODY: 140,
    SNOWMAN_HEAD: 141,
    ICE: 142,
    HAY_BALE: 143,
    LIMESTONE: 144,
    STALACTITE: 145,
    STALAGMITE: 146,
    ICICLE: 147,
    SUSPICIOUS_SAND: 148,
    ALTAR: 149,
    PACKED_ICE: 150,
    MOSSY_STONE: 151,
    SILTY_STONE: 152,
    DAISY: 153,
    POPPY: 154,
    CORNFLOWER: 155,
    WRAPPED: 156, SHOW_TABLE: 157, // 158 was the separate craftable snowman head.
    BLUE_GIFT: 159, GOLD_GIFT: 160,



  };

  const BLOCK_COLORS = {
    [BLOCK.GRASS]: '#4caf50',
    [BLOCK.DIRT]: '#8d5a35',
    [BLOCK.STONE]: '#888',
    [BLOCK.WOOD]: '#7b4f28',
    [BLOCK.LEAF]: '#2e8b57',
    [BLOCK.WATER]: '#3d7bff',
    [BLOCK.LAVA]: '#ff6b00',
    [BLOCK.BEDROCK]: '#222',
    [BLOCK.PLANK]: '#b8824d',
    [BLOCK.COBWEB]: '#d8dde5',
    [BLOCK.COAL_ORE]: '#727272',
    [BLOCK.TORCH]: '#7b4f28',
    [BLOCK.FURNACE]: '#666',
    [BLOCK.BLACKSTONE]: '#2f2f35',
    [BLOCK.GOLD_ORE]: '#9a8a60',
    [BLOCK.PILLAR]: '#9b6b3f',
    [BLOCK.LADDER]: '#c59a63',
    [BLOCK.DEEPSTONE]: '#4a505b',
    [BLOCK.DEEP_ORE]: '#6a4b86',
    [BLOCK.CHEST]: '#8b5a2b',
    [BLOCK.DOOR]: '#7a532b',
    [BLOCK.PATH]: '#8c6b43',
    [BLOCK.SAND]: '#d9c27a',
    [BLOCK.SANDSTONE]: '#c0a161',
    [BLOCK.CACTUS]: '#3a8f48',
    [BLOCK.DRY_BUSH]: '#8d7445',
    [BLOCK.IRON_ORE]: '#8c7668',
    [BLOCK.DIAMOND_ORE]: '#5c7f92',
    [BLOCK.BASALT]: '#4a4549',
    [BLOCK.FIRE_SEAL]: '#6e4038',
    [BLOCK.FIRE_PORTAL]: '#ff7a1a',
    [BLOCK.RED_EARTH]: '#874738',
    [BLOCK.FRIENDSHIP_ORE]: '#7f8f5b',
    [BLOCK.FRIENDSHIP_AMULET]: '#5dc2a7',
    [BLOCK.PILLOW]: '#f3d8d8',
    [BLOCK.SNOW]: '#edf5ff',
    [BLOCK.SPRUCE_WOOD]: '#5c4534',
    [BLOCK.SPRUCE_LEAF]: '#335346',
    [BLOCK.WATER_FRAME]: '#4f7d92',
    [BLOCK.WATER_CRYSTAL]: '#68d7f0',
    [BLOCK.WATER_DIMENSION_PORTAL]: '#5eb8ff',
    [BLOCK.GOLDEN_FLOWER]: '#e8c84c',
    [BLOCK.GOLDEN_GARDEN_SHELL]: '#8fd7d6',
    [BLOCK.STEAM_ORE]: '#9ba6ac',
    [BLOCK.MAIN_WELL_FRAME]: '#9cc6d6',
    [BLOCK.CLOUD]: '#edf6ff',
    [BLOCK.STEAM_WATER]: '#8fdcff',
    [BLOCK.AIR_CRYSTAL]: '#d8f7ff',
    [BLOCK.AIR_ENTRANCE_FRAME]: '#b9d9ea',
    [BLOCK.AIR_DIMENSION_PORTAL]: '#eefbff',
    [BLOCK.AIR_THIEF_PORTAL]: '#fff2bf',
    [BLOCK.INVISIBLE_BLOCK]: '#cfe1ef',
    [BLOCK.INVISIBLE_ORE]: '#a79be5',
    [BLOCK.AIR_HOME_PORTAL]: '#d9d0ff',
    [BLOCK.GREAT_TREE_WOOD]: '#5f3f27',
    [BLOCK.MOSS]: '#6d9e4f',
    [BLOCK.END_GATE]: '#d4f2c1',
    [BLOCK.ELEMENTAL_RETURN_PORTAL]: '#fff0b6',
    [BLOCK.MUSHROOM_SOIL]: '#6e604f',
    [BLOCK.WHITE_MUSHROOM_STEM]: '#d8ceb7',
    [BLOCK.WHITE_MUSHROOM_CAP]: '#8b6944',
    [BLOCK.FLY_AGARIC_STEM]: '#e8dfd5',
    [BLOCK.FLY_AGARIC_CAP]: '#c94a43',
    [BLOCK.GLOW_MUSHROOM_STEM]: '#d1dfc9',
    [BLOCK.GLOW_MUSHROOM_CAP]: '#97dcb6',
    [BLOCK.SMALL_WHITE_MUSHROOM]: '#b89c7a',
    [BLOCK.SMALL_FLY_AGARIC]: '#cf5c52',
    [BLOCK.SMALL_GLOW_MUSHROOM]: '#b3efd0',
    [BLOCK.ECHO_CORE]: '#9e95dd',
    [BLOCK.ECHO_SHARD_PEDESTAL]: '#6f78a8',
    [BLOCK.ROOT_NODE]: '#7b5b3a',
    [BLOCK.ROOT_CORE]: '#8f6d46',
    [BLOCK.ROOT_STONE]: '#5a5044',
    [BLOCK.ROOT_PLATFORM]: '#7a5a35',
    [BLOCK.PINK_CORAL]: '#f48fb7',
    [BLOCK.BLUE_CORAL]: '#66b6ff',
    [BLOCK.GOLD_CORAL]: '#e6c95d',
    [BLOCK.CORAL_STONE]: '#668d9c',
    [BLOCK.GLOW_ALGAE]: '#78e5c2',
    [BLOCK.TALL_GLOW_ALGAE]: '#62cfae',
    [BLOCK.ASH]: '#8f8782',
    [BLOCK.ASH_STONE]: '#5c5653',
    [BLOCK.EMBER_FLOWER]: '#ff8b4a',
    [BLOCK.EMBER_SHRUB]: '#b45831',
    [BLOCK.SEQUOIA_WOOD]: '#7b3328',
    [BLOCK.SEQUOIA_LEAF]: '#2f5f4b',
    [BLOCK.SEQUOIA_PLANK]: '#9a5743',
  };

  const BREAK_TIME = {
    [BLOCK.GRASS]: 1,
    [BLOCK.DIRT]: 1,
    [BLOCK.WOOD]: 2,
    [BLOCK.PLANK]: 1.6,
    [BLOCK.LEAF]: 1,
    [BLOCK.COBWEB]: 0.7,
    [BLOCK.STONE]: 4,
    [BLOCK.COAL_ORE]: 4,
    [BLOCK.BLACKSTONE]: 5,
    [BLOCK.GOLD_ORE]: 4.6,
    [BLOCK.DEEPSTONE]: 5.4,
    [BLOCK.DEEP_ORE]: 5.8,
    [BLOCK.CHEST]: 1.1,
    [BLOCK.DOOR]: 0.5,
    [BLOCK.PATH]: 0.8,
    [BLOCK.SAND]: 0.7,
    [BLOCK.SANDSTONE]: 3.4,
    [BLOCK.CACTUS]: 0.4,
    [BLOCK.DRY_BUSH]: 0.15,
    [BLOCK.IRON_ORE]: 4.2,
    [BLOCK.DIAMOND_ORE]: 6.4,
    [BLOCK.BASALT]: 5.6,
    [BLOCK.FIRE_SEAL]: 9.5,
    [BLOCK.FIRE_PORTAL]: Infinity,
    [BLOCK.RED_EARTH]: 1.2,
    [BLOCK.FRIENDSHIP_ORE]: 7.2,
    [BLOCK.FRIENDSHIP_AMULET]: 0.7,
    [BLOCK.PILLOW]: 0.35,
    [BLOCK.SNOW]: 0.3,
    [BLOCK.SPRUCE_WOOD]: 2.1,
    [BLOCK.SPRUCE_LEAF]: 1,
    [BLOCK.WATER_FRAME]: 10.5,
    [BLOCK.WATER_CRYSTAL]: Infinity,
    [BLOCK.WATER_DIMENSION_PORTAL]: Infinity,
    [BLOCK.GOLDEN_FLOWER]: 0.18,
    [BLOCK.GOLDEN_GARDEN_SHELL]: 7.4,
    [BLOCK.STEAM_ORE]: 5.2,
    [BLOCK.MAIN_WELL_FRAME]: 8.2,
    [BLOCK.CLOUD]: 0.05,
    [BLOCK.STEAM_WATER]: Infinity,
    [BLOCK.AIR_CRYSTAL]: Infinity,
    [BLOCK.AIR_ENTRANCE_FRAME]: 6.8,
    [BLOCK.AIR_DIMENSION_PORTAL]: Infinity,
    [BLOCK.AIR_THIEF_PORTAL]: Infinity,
    [BLOCK.INVISIBLE_BLOCK]: Infinity,
    [BLOCK.INVISIBLE_ORE]: 6.1,
    [BLOCK.AIR_HOME_PORTAL]: Infinity,
    [BLOCK.GREAT_TREE_WOOD]: 6.8,
    [BLOCK.MOSS]: 0.9,
    [BLOCK.END_GATE]: Infinity,
    [BLOCK.ELEMENTAL_RETURN_PORTAL]: Infinity,
    [BLOCK.MUSHROOM_SOIL]: 0.9,
    [BLOCK.WHITE_MUSHROOM_STEM]: 0.8,
    [BLOCK.WHITE_MUSHROOM_CAP]: 0.7,
    [BLOCK.FLY_AGARIC_STEM]: 0.8,
    [BLOCK.FLY_AGARIC_CAP]: 0.7,
    [BLOCK.GLOW_MUSHROOM_STEM]: 0.7,
    [BLOCK.GLOW_MUSHROOM_CAP]: 0.6,
    [BLOCK.SMALL_WHITE_MUSHROOM]: 0.15,
    [BLOCK.SMALL_FLY_AGARIC]: 0.15,
    [BLOCK.SMALL_GLOW_MUSHROOM]: 0.15,
    [BLOCK.ECHO_CORE]: Infinity,
    [BLOCK.ECHO_SHARD_PEDESTAL]: Infinity,
    [BLOCK.ROOT_NODE]: Infinity,
    [BLOCK.ROOT_CORE]: Infinity,
    [BLOCK.ROOT_STONE]: 5.9,
    [BLOCK.ROOT_PLATFORM]: Infinity,
    [BLOCK.PINK_CORAL]: 0.35,
    [BLOCK.BLUE_CORAL]: 0.35,
    [BLOCK.GOLD_CORAL]: 0.35,
    [BLOCK.CORAL_STONE]: 3.8,
    [BLOCK.GLOW_ALGAE]: 0.15,
    [BLOCK.TALL_GLOW_ALGAE]: 0.15,
    [BLOCK.ASH]: 0.8,
    [BLOCK.ASH_STONE]: 4.6,
    [BLOCK.EMBER_FLOWER]: 0.15,
    [BLOCK.EMBER_SHRUB]: 0.2,
    [BLOCK.SEQUOIA_WOOD]: 3.2,
    [BLOCK.SEQUOIA_LEAF]: 1.1,
    [BLOCK.SEQUOIA_PLANK]: 1.8,
    [BLOCK.PILLAR]: 1.2,
    [BLOCK.LADDER]: 0.4,
    [BLOCK.TORCH]: 0.2,
    [BLOCK.FURNACE]: 4.5,
    [BLOCK.BEDROCK]: Infinity,
    [BLOCK.WATER]: Infinity,
    [BLOCK.LAVA]: Infinity,
  };

  const PLACEABLE = new Set([
    BLOCK.GRASS,
    BLOCK.DIRT,
    BLOCK.STONE,
    BLOCK.WOOD,
    BLOCK.LEAF,
    BLOCK.PLANK,
    BLOCK.PILLAR,
    BLOCK.BLACKSTONE,
    BLOCK.DEEPSTONE,
    BLOCK.DEEP_ORE,
    BLOCK.CHEST,
    BLOCK.DOOR,
    BLOCK.LADDER,
    BLOCK.PATH,
    BLOCK.SAND,
    BLOCK.SANDSTONE,
    BLOCK.CACTUS,
    BLOCK.DRY_BUSH,
    BLOCK.IRON_ORE,
    BLOCK.DIAMOND_ORE,
    BLOCK.BASALT,
    BLOCK.FIRE_SEAL,
    BLOCK.RED_EARTH,
    BLOCK.FRIENDSHIP_AMULET,
    BLOCK.PILLOW,
    BLOCK.SNOW,
    BLOCK.SPRUCE_WOOD,
    BLOCK.SPRUCE_LEAF,
    BLOCK.GOLDEN_FLOWER,
    BLOCK.GREAT_TREE_WOOD,
    BLOCK.MOSS,
    BLOCK.MUSHROOM_SOIL,
    BLOCK.WHITE_MUSHROOM_STEM,
    BLOCK.WHITE_MUSHROOM_CAP,
    BLOCK.FLY_AGARIC_STEM,
    BLOCK.FLY_AGARIC_CAP,
    BLOCK.GLOW_MUSHROOM_STEM,
    BLOCK.GLOW_MUSHROOM_CAP,
    BLOCK.SMALL_WHITE_MUSHROOM,
    BLOCK.SMALL_FLY_AGARIC,
    BLOCK.SMALL_GLOW_MUSHROOM,
    BLOCK.PINK_CORAL,
    BLOCK.BLUE_CORAL,
    BLOCK.GOLD_CORAL,
    BLOCK.CORAL_STONE,
    BLOCK.GLOW_ALGAE,
    BLOCK.TALL_GLOW_ALGAE,
    BLOCK.ASH,
    BLOCK.ASH_STONE,
    BLOCK.EMBER_FLOWER,
    BLOCK.EMBER_SHRUB,
    BLOCK.SEQUOIA_WOOD,
    BLOCK.SEQUOIA_LEAF,
    BLOCK.SEQUOIA_PLANK,
    BLOCK.AIR_ENTRANCE_FRAME,
    BLOCK.INVISIBLE_ORE,
    BLOCK.TORCH,
    BLOCK.FURNACE,
  ]);

  const NEW_BLOCK_LABELS = {};
  BLOCK_COLORS[BLOCK.MAPLE_WOOD] = '#99734b';
  BREAK_TIME[BLOCK.MAPLE_WOOD] = 1.2;
  PLACEABLE.add(BLOCK.MAPLE_WOOD);
  NEW_BLOCK_LABELS[BLOCK.MAPLE_WOOD] = 'Кленовая древесина';
  BLOCK_COLORS[BLOCK.ROWAN_WOOD] = '#82604e';
  BREAK_TIME[BLOCK.ROWAN_WOOD] = 1.2;
  PLACEABLE.add(BLOCK.ROWAN_WOOD);
  NEW_BLOCK_LABELS[BLOCK.ROWAN_WOOD] = 'Рябиновая древесина';
  BLOCK_COLORS[BLOCK.ASPEN_WOOD] = '#b0b69a';
  BREAK_TIME[BLOCK.ASPEN_WOOD] = 1.2;
  PLACEABLE.add(BLOCK.ASPEN_WOOD);
  NEW_BLOCK_LABELS[BLOCK.ASPEN_WOOD] = 'Осиновая древесина';
  BLOCK_COLORS[BLOCK.BIRCH_WOOD] = '#e5dfcf';
  BREAK_TIME[BLOCK.BIRCH_WOOD] = 1.2;
  PLACEABLE.add(BLOCK.BIRCH_WOOD);
  NEW_BLOCK_LABELS[BLOCK.BIRCH_WOOD] = 'Берёзовая древесина';
  BLOCK_COLORS[BLOCK.CHERRY_WOOD] = '#a95e60';
  BREAK_TIME[BLOCK.CHERRY_WOOD] = 1.2;
  PLACEABLE.add(BLOCK.CHERRY_WOOD);
  NEW_BLOCK_LABELS[BLOCK.CHERRY_WOOD] = 'Вишнёвая древесина';
  BLOCK_COLORS[BLOCK.MAPLE_LEAF] = '#699746';
  BREAK_TIME[BLOCK.MAPLE_LEAF] = 0.3;
  PLACEABLE.add(BLOCK.MAPLE_LEAF);
  NEW_BLOCK_LABELS[BLOCK.MAPLE_LEAF] = 'Листва клёна';
  BLOCK_COLORS[BLOCK.ROWAN_LEAF] = '#629350';
  BREAK_TIME[BLOCK.ROWAN_LEAF] = 0.3;
  PLACEABLE.add(BLOCK.ROWAN_LEAF);
  NEW_BLOCK_LABELS[BLOCK.ROWAN_LEAF] = 'Листва рябины';
  BLOCK_COLORS[BLOCK.ASPEN_LEAF] = '#80a656';
  BREAK_TIME[BLOCK.ASPEN_LEAF] = 0.3;
  PLACEABLE.add(BLOCK.ASPEN_LEAF);
  NEW_BLOCK_LABELS[BLOCK.ASPEN_LEAF] = 'Листва осины';
  BLOCK_COLORS[BLOCK.BIRCH_LEAF] = '#91ad56';
  BREAK_TIME[BLOCK.BIRCH_LEAF] = 0.3;
  PLACEABLE.add(BLOCK.BIRCH_LEAF);
  NEW_BLOCK_LABELS[BLOCK.BIRCH_LEAF] = 'Листва берёзы';
  BLOCK_COLORS[BLOCK.CHERRY_LEAF] = '#efa8c5';
  BREAK_TIME[BLOCK.CHERRY_LEAF] = 0.3;
  PLACEABLE.add(BLOCK.CHERRY_LEAF);
  NEW_BLOCK_LABELS[BLOCK.CHERRY_LEAF] = 'Листва вишни';
  BLOCK_COLORS[BLOCK.AUTUMN_LEAF] = '#d77e2c';
  BREAK_TIME[BLOCK.AUTUMN_LEAF] = 0.3;
  PLACEABLE.add(BLOCK.AUTUMN_LEAF);
  NEW_BLOCK_LABELS[BLOCK.AUTUMN_LEAF] = 'Осенняя листва';
  BLOCK_COLORS[BLOCK.AUTUMN_GRASS] = '#8d5a35';
  BREAK_TIME[BLOCK.AUTUMN_GRASS] = 0.8;
  PLACEABLE.add(BLOCK.AUTUMN_GRASS);
  NEW_BLOCK_LABELS[BLOCK.AUTUMN_GRASS] = 'Осенняя трава';
  BLOCK_COLORS[BLOCK.LEAF_LITTER] = '#d58a35';
  BREAK_TIME[BLOCK.LEAF_LITTER] = 0.12;
  PLACEABLE.add(BLOCK.LEAF_LITTER);
  NEW_BLOCK_LABELS[BLOCK.LEAF_LITTER] = 'Опавшие листья';
  BLOCK_COLORS[BLOCK.PINK_FLOWERS] = '#f3abc9';
  BREAK_TIME[BLOCK.PINK_FLOWERS] = 0.12;
  PLACEABLE.add(BLOCK.PINK_FLOWERS);
  NEW_BLOCK_LABELS[BLOCK.PINK_FLOWERS] = 'Розовая цветочная подстилка';
  BLOCK_COLORS[BLOCK.CHANTERELLE] = '#eaae3c';
  BREAK_TIME[BLOCK.CHANTERELLE] = 0.15;
  PLACEABLE.add(BLOCK.CHANTERELLE);
  NEW_BLOCK_LABELS[BLOCK.CHANTERELLE] = 'Лисички';
  const SEASON_WOODS = new Set([BLOCK.MAPLE_WOOD,BLOCK.ROWAN_WOOD,BLOCK.ASPEN_WOOD,BLOCK.BIRCH_WOOD,BLOCK.CHERRY_WOOD]);
  const SEASON_LEAVES = new Set([BLOCK.MAPLE_LEAF,BLOCK.ROWAN_LEAF,BLOCK.ASPEN_LEAF,BLOCK.BIRCH_LEAF,BLOCK.CHERRY_LEAF,BLOCK.AUTUMN_LEAF]);
  const GROUND_COVER = new Set([BLOCK.LEAF_LITTER, BLOCK.PINK_FLOWERS, BLOCK.CHANTERELLE]);

  const SAPLINGS = new Set([BLOCK.OAK_SAPLING,BLOCK.SPRUCE_SAPLING,BLOCK.SEQUOIA_SAPLING,BLOCK.MAPLE_SAPLING,BLOCK.ROWAN_SAPLING,BLOCK.ASPEN_SAPLING,BLOCK.BIRCH_SAPLING,BLOCK.CHERRY_SAPLING]);
  NEW_BLOCK_LABELS[BLOCK.OAK_SAPLING] = 'Саженец дуба';
  NEW_BLOCK_LABELS[BLOCK.SPRUCE_SAPLING] = 'Саженец ели';
  NEW_BLOCK_LABELS[BLOCK.SEQUOIA_SAPLING] = 'Саженец секвойи';
  NEW_BLOCK_LABELS[BLOCK.MAPLE_SAPLING] = 'Саженец клёна';
  NEW_BLOCK_LABELS[BLOCK.ROWAN_SAPLING] = 'Саженец рябины';
  NEW_BLOCK_LABELS[BLOCK.ASPEN_SAPLING] = 'Саженец осины';
  NEW_BLOCK_LABELS[BLOCK.BIRCH_SAPLING] = 'Саженец берёзы';
  NEW_BLOCK_LABELS[BLOCK.CHERRY_SAPLING] = 'Саженец вишни';
  for (const id of SAPLINGS) { BLOCK_COLORS[id] = '#65a34c'; BREAK_TIME[id] = 0.2; PLACEABLE.add(id); }
  for (const [id, label] of [[BLOCK.WHEAT_FARMLAND, 'Пашня пшеницы'], [BLOCK.CARROT_FARMLAND, 'Пашня моркови']]) {
    BLOCK_COLORS[id] = '#735034'; BREAK_TIME[id] = 0.8; NEW_BLOCK_LABELS[id] = label;
  }

  BLOCK_COLORS[BLOCK.SCARECROW_HEAD] = '#c99b51';
  BREAK_TIME[BLOCK.SCARECROW_HEAD] = 0.6;
  PLACEABLE.add(BLOCK.SCARECROW_HEAD);
  NEW_BLOCK_LABELS[BLOCK.SCARECROW_HEAD] = 'Голова чучела';

  // New IDs are appended so existing saves retain their block meanings.
  for (const [name, label, color] of [
    ['WILLOW_WOOD','Ивовая древесина','#786646'], ['WILLOW_LEAF','Листва ивы','#779953'], ['WILLOW_SAPLING','Саженец ивы','#779953'],
    ['MANGROVE_WOOD','Мангровая древесина','#884c3b'], ['MANGROVE_LEAF','Листва мангра','#43754e'], ['MANGROVE_SAPLING','Саженец мангра','#43754e'],
    ['JUNGLE_WOOD','Тропическая древесина','#a47b45'], ['JUNGLE_LEAF','Тропическая листва','#278049'], ['JUNGLE_SAPLING','Тропический саженец','#278049'],
    ['PODZOL','Подзол','#725039'], ['MUD','Болотная грязь','#514e3b'], ['REED','Камыш','#81974a'], ['LILY','Кувшинка','#6baf64'],
    ['VINE','Лиана','#52974a'], ['FERN','Папоротник','#438b48'], ['BERRY_BUSH','Ягодный куст','#528347'], ['BERRY_BUSH_RIPE','Куст с ягодами','#b7394a'],
    ['PUMPKIN_FARMLAND','Тыквенная пашня','#735034'], ['PUMPKIN','Тыква','#e28e2b'], ['CARVING_BENCH','Резной верстак','#986640'],
    ['CARVED_PUMPKIN','Резная тыква','#e28e2b'], ['JACK_O_LANTERN','Тыквенный фонарь','#f2af43'],
  ]) {
    const id=BLOCK[name]; BLOCK_COLORS[id]=color; NEW_BLOCK_LABELS[id]=label;
    BREAK_TIME[id]=name.includes('WOOD') ? 1.2 : name.includes('LEAF') ? 0.3 : 0.6;
    if(name !== 'PUMPKIN_FARMLAND' && name !== 'BERRY_BUSH_RIPE') PLACEABLE.add(id);
    if(name.endsWith('_WOOD')) SEASON_WOODS.add(id);
    if(name.endsWith('_LEAF')) SEASON_LEAVES.add(id);
    if(name.endsWith('_SAPLING')) SAPLINGS.add(id);
  }
  for(const name of ['REED','LILY','VINE','FERN','BERRY_BUSH','BERRY_BUSH_RIPE']) GROUND_COVER.add(BLOCK[name]);

  for (const [id, label, color, time] of [
    [BLOCK.WRAPPED, 'Подарок в обёртке', '#cb344c', .45],
    [BLOCK.BLUE_GIFT, 'Деревенский подарок', '#3c88da', .45],
    [BLOCK.GOLD_GIFT, 'Редкий подарок', '#f4b734', .45],
    [BLOCK.SHOW_TABLE, 'Стол фейерверков', '#526796', 1],
    [BLOCK.GIFT, 'Подарок Деда Мороза', '#c93652', .45],
    [BLOCK.FESTIVE_LEAF, 'Нарядная еловая хвоя', '#285846', .3],
    [BLOCK.TREE_STAR, 'Новогодняя звезда', '#ffdd68', .3],
    [BLOCK.SNOWMAN_BODY, 'Снежный шар', '#e7f4ff', .5],
    [BLOCK.SNOWMAN_HEAD, 'Голова снеговика', '#edf8ff', .5],
    [BLOCK.ICE, 'Лёд', '#8ecedf', .7],
    [BLOCK.HAY_BALE, 'Сено', '#c9ae59', .5],
  ]) { BLOCK_COLORS[id]=color; NEW_BLOCK_LABELS[id]=label; BREAK_TIME[id]=time; PLACEABLE.add(id); }

  for (const [id,label,color,time] of [
    [BLOCK.PACKED_ICE,'Плотный лёд','#659fc5',1.4],
    [BLOCK.MOSSY_STONE,'Замшелый камень','#698353',2.2],
    [BLOCK.SILTY_STONE,'Илистый камень','#465951',2.2],
    [BLOCK.LIMESTONE,'Известняк','#b9b4a0',2.2],
    [BLOCK.STALACTITE,'Капельник','#a58b70',.6],
    [BLOCK.STALAGMITE,'Капельник','#a58b70',.6],
    [BLOCK.ICICLE,'Сосулька','#b8e9f3',.4],
    [BLOCK.SUSPICIOUS_SAND,'Подозрительный песок','#c9ac72',.8],
    [BLOCK.ALTAR,'Древний алтарь','#697c70',2.5],
  ]) { BLOCK_COLORS[id]=color; NEW_BLOCK_LABELS[id]=label; BREAK_TIME[id]=time; PLACEABLE.add(id); }
  for (const id of [BLOCK.STALACTITE,BLOCK.STALAGMITE,BLOCK.ICICLE]) GROUND_COVER.add(id);

  const FLOWERS = new Set([BLOCK.DAISY, BLOCK.POPPY, BLOCK.CORNFLOWER]);
  for (const [id,label,color] of [[BLOCK.DAISY,"Ромашка","#fff0ba"],[BLOCK.POPPY,"Мак","#ee534a"],[BLOCK.CORNFLOWER,"Василёк","#6f93ed"]]) {
    BLOCK_COLORS[id]=color; NEW_BLOCK_LABELS[id]=label; BREAK_TIME[id]=.12; PLACEABLE.add(id); GROUND_COVER.add(id);
  }

  for (const [id,key,label,color] of [
    [161, 'DARK_BRICK', 'Чернокаменные кирпичи', '#393341'],
    [162, 'CHAR_LOG', 'Обугленная древесина', '#342b30'],
    [163, 'CHAR_BOARD', 'Обугленные доски', '#4a3737'],
    [164, 'COALS', 'Тлеющие угли', '#902f21'],
    [165, 'ECHO_STONE', 'Эхокамень', '#453f78'],
    [166, 'ECHO_BRICK', 'Эхокаменные кирпичи', '#514888'],
    [167, 'ECHO_CARVED', 'Резной эхокамень', '#70579f'],
    [168, 'ECHO_COLUMN', 'Кристаллическая колонна', '#644599'],
    [169, 'ECHO_CLUSTER', 'Друза кристаллов эха', '#af84fa'],
    [170, 'ECHO_WIRE', 'Проводник эха', '#383964'],
    [171, 'GREAT_ROOT', 'Великий корень', '#70472d'],
    [172, 'LIVE_ROOT', 'Живой корень', '#506030'],
    [173, 'ROOT_BRICK', 'Оплетённые кирпичи', '#575940'],
    [174, 'GLOW_VINE', 'Светящаяся лиана', '#549359'],
    [175, 'OLD_BRICK', 'Древние каменные кирпичи', '#677974'],
    [176, 'WET_BRICK', 'Замшелые древние кирпичи', '#536c4d'],
    [177, 'RUNE', 'Рунная плита', '#29555b'],
    [178, 'SEALED', 'Запечатанный камень', '#345363'],
    [179, 'DUNE_BRICK', 'Песчаниковые кирпичи', '#c99058'],
    [180, 'DUNE_CARVED', 'Резной песчаник', '#bb7645'],
    [181, 'DUNE_GOLD', 'Позолоченный песчаник', '#e6a739'],
    [182, 'AMPHORA', 'Древняя амфора', '#ae5736'],
    [183, 'SILT', 'Ил', '#766052'],
    [184, 'PALM_LOG', 'Пальмовая древесина', '#a46b42'],
    [185, 'PALM_LEAF', 'Пальмовые листья', '#60973e'],
    [186, 'PALM_PLANK', 'Пальмовые доски', '#d99c62'],
    [187, 'DRY_PALM', 'Засохшая пальмовая древесина', '#946849'],
    [188, 'CRACKED_SOIL', 'Растрескавшаяся земля', '#bf8d59'],
    [189, 'PALM_SAPLING', 'Саженец пальмы', '#539633'],
    [190, 'COCONUT', 'Кокос', '#925030'],
    [191, 'RUIN_SAND', 'Подозрительный песок руин', '#eab763'],
    [192, 'BEACH_SAND', 'Подозрительный песок пляжа', '#f3d489'],
    [193, 'DUNE_FLOWER', 'Древний цветок', '#d54444'],
    [194, 'DRY_PALM_LEAF', 'Сухие пальмовые листья', '#b08b49'],
    [195, 'DRY_PALM_PLANK', 'Доски из сухой пальмы', '#987354'],
  ]) {
    BLOCK[key]=id;
    BLOCK_COLORS[id]=color;
    NEW_BLOCK_LABELS[id]=label;
    BREAK_TIME[id]=2;
    PLACEABLE.add(id);
  }
  for(const id of [BLOCK.PALM_SAPLING,BLOCK.COCONUT,BLOCK.DRY_BUSH,BLOCK.DUNE_FLOWER,BLOCK.GLOW_VINE,BLOCK.AMPHORA,BLOCK.ECHO_CLUSTER,BLOCK.COALS]) GROUND_COVER.add(id);

  SAPLINGS.add(BLOCK.PALM_SAPLING);
  Game.blocks = { FLOWERS, SAPLINGS, BLOCK, BLOCK_COLORS, BREAK_TIME, PLACEABLE, NEW_BLOCK_LABELS, SEASON_WOODS, SEASON_LEAVES, GROUND_COVER };
})();
