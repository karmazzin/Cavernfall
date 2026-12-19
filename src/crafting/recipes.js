(() => {
  const Game = window.MC2D;
  const { BLOCK } = Game.blocks;
  const { ITEM } = Game.items;

  function masonry(B,I) {
    const square=id=>[[id,id],[id,id]];
    const surround=(a,b)=>[[a,a,a],[a,b,a],[a,a,a]];
    const row=Array(3).fill(B.ECHO_BRICK);
    return [
      [B.DARK_BRICK,4,square(B.BLACKSTONE)],
      ...[...new Set([B.WOOD,B.SPRUCE_WOOD,B.SEQUOIA_WOOD,...Game.blocks.SEASON_WOODS])].map(id=>[B.CHAR_LOG,8,surround(id,I.CHARCOAL)]),
      [B.CHAR_BOARD,4,[[B.CHAR_LOG]]],
      [B.ECHO_STONE,8,surround(B.DEEPSTONE,I.DEEP_CRYSTAL)],
      [B.ECHO_BRICK,4,square(B.ECHO_STONE)],
      [B.ECHO_CARVED,2,[[B.ECHO_BRICK],[B.ECHO_BRICK]]],
      [B.ECHO_COLUMN,6,[row,[null,I.DEEP_CRYSTAL,null],row]],
      [B.GREAT_ROOT,4,[[B.GREAT_TREE_WOOD,B.VINE],[B.VINE,B.GREAT_TREE_WOOD]]],
      [B.ROOT_BRICK,2,[[B.OLD_BRICK,B.GREAT_ROOT]]],
      [B.GLOW_VINE,2,[[B.VINE,B.SMALL_GLOW_MUSHROOM,B.VINE]]],
      [B.OLD_BRICK,4,square(B.STONE)],
      [B.WET_BRICK,1,[[B.OLD_BRICK,B.MOSS]]],
      [B.DUNE_BRICK,4,square(B.SANDSTONE)],
      [B.DUNE_CARVED,2,[[B.DUNE_BRICK],[B.DUNE_BRICK]]],
      [B.DUNE_GOLD,8,surround(B.DUNE_BRICK,I.GOLD_INGOT)]
    ].map(([id,count,pattern])=>({name:Game.blocks.NEW_BLOCK_LABELS[id],pattern,result:{id,count}}));
  }

  const RECIPES = [
    {name:'Доски из сухой пальмы',pattern:[[BLOCK.DRY_PALM]],result:{id:BLOCK.DRY_PALM_PLANK,count:4}},
    {name:'Пальмовые доски',pattern:[[BLOCK.PALM_LOG]],result:{id:BLOCK.PALM_PLANK,count:4}},
    {name:'Кокосовая мука',pattern:[[ITEM.COCONUT_HALF]],result:{id:ITEM.COCONUT_FLOUR,count:1}},
    {name:'Кокосовая мука',pattern:[[BLOCK.COCONUT]],result:{id:ITEM.COCONUT_FLOUR,count:1}},
    {name:'Нить',pattern:[[BLOCK.COBWEB]],result:{id:ITEM.THREAD,count:1}},
    {name:'Стрела',pattern:[[ITEM.TIP],[ITEM.STICK]],result:{id:ITEM.ARROW,count:1}},
    {name:'Копьё',pattern:[[ITEM.TIP],[ITEM.STICK],[ITEM.STICK]],result:{id:ITEM.SPEAR,count:1}},
    {name:'Лук',pattern:[[null,ITEM.STICK,ITEM.THREAD],[ITEM.STICK,null,ITEM.THREAD],[null,ITEM.STICK,ITEM.THREAD]],result:{id:ITEM.BOW,count:1}},
    ...masonry(BLOCK,ITEM),
    {name:'Бумага',pattern:[[BLOCK.PLANK]],result:{id:ITEM.PAPER,count:4}},
    {name:'Снежки',pattern:[[BLOCK.SNOW]],result:{id:ITEM.SNOWBALL,count:4}},
    {name:'Снег',pattern:[[ITEM.SNOWBALL,ITEM.SNOWBALL],[ITEM.SNOWBALL,ITEM.SNOWBALL]],result:{id:BLOCK.SNOW,count:1}},
    {name:'Голова снеговика',pattern:[[ITEM.COAL,BLOCK.SNOW,ITEM.COAL]],result:{id:BLOCK.SNOWMAN_HEAD,count:1}},
    {name:'Пряничный человечек (сырой)',pattern:[[null,ITEM.DOUGH,null],[ITEM.DOUGH,ITEM.BERRIES,ITEM.DOUGH],[ITEM.DOUGH,null,ITEM.DOUGH]],result:{id:ITEM.DOUGH_MAN,count:1}},
    {name:'Фейерверки',pattern:[[ITEM.PAPER,ITEM.FIREFLY_JAR,ITEM.PAPER]],result:{id:ITEM.FIREWORK,count:4}},
    {name:'Стол фейерверков',pattern:[[ITEM.PAPER,ITEM.GLASS_JAR,ITEM.PAPER],[BLOCK.PLANK,BLOCK.PLANK,BLOCK.PLANK],[BLOCK.PLANK,null,BLOCK.PLANK]],result:{id:BLOCK.SHOW_TABLE,count:1}},
    { name: 'Ведро', pattern: [[ITEM.IRON_INGOT, null, ITEM.IRON_INGOT], [null, ITEM.IRON_INGOT, null]], result: { id: ITEM.BUCKET, count: 1 } },
    { name: 'Вкусная палка', pattern: [[ITEM.STICK, ITEM.RAW_MUTTON]], result: { id: ITEM.TASTY_STICK, count: 1 } },
    { name: 'Тыквенные семена', pattern: [[ITEM.PUMPKIN_FRUIT]], result: { id: ITEM.PUMPKIN_SEEDS, count: 6 } },
    { name: 'Стеклянная банка', pattern: [[ITEM.GLASS, null, ITEM.GLASS], [null, ITEM.GLASS, null]], result: { id: ITEM.GLASS_JAR, count: 1 } },
    { name: 'Верстак для вырезания тыкв', pattern: [[BLOCK.PLANK, BLOCK.PLANK, BLOCK.PLANK], [BLOCK.PLANK, ITEM.IRON_INGOT, BLOCK.PLANK], [BLOCK.PLANK, BLOCK.PLANK, BLOCK.PLANK]], result: { id: BLOCK.CARVING_BENCH, count: 1 } },
    ...[['BERRY','BERRIES','Ягодный'],['MEAT','RAW_MUTTON','Мясной'],['PUMPKIN','PUMPKIN_FRUIT','Тыквенный'],['CARROT','CARROT','Морковный']].map(([type, filling, label]) => ({
      name: label + ' пирог (сырой)', pattern: [[ITEM.DOUGH, ITEM[filling]]], result: { id: ITEM['RAW_' + type + '_PIE'], count: 1 }
    })),
    { name: 'Семена пшеницы', pattern: [[ITEM.WHEAT]], result: { id: ITEM.WHEAT_SEEDS, count: 4 } },
    { name: 'Семена моркови', pattern: [[ITEM.CARROT]], result: { id: ITEM.CARROT_SEEDS, count: 4 } },
    ...[...Game.blocks.SEASON_WOODS].map(id => ({ name: 'Обычные доски', pattern: [[id]], result: { id: BLOCK.PLANK, count: 4 } })),
    {
      name: 'Обычные доски',
      pattern: [[BLOCK.WOOD]],
      result: { id: BLOCK.PLANK, count: 4 },
    },
    {
      name: 'Палки',
      pattern: [
        [BLOCK.PLANK],
        [BLOCK.PLANK],
      ],
      result: { id: ITEM.STICK, count: 4 },
    },
    {
      name: 'Деревянный меч',
      pattern: [
        [null, BLOCK.PLANK, null],
        [null, BLOCK.PLANK, null],
        [null, ITEM.STICK, null],
      ],
      result: { id: ITEM.WOODEN_SWORD, count: 1 },
    },
    {
      name: 'Лекарство',
      pattern: [
        [null, BLOCK.GOLDEN_FLOWER, null],
        [ITEM.BREAD, ITEM.CARROT, ITEM.BREAD],
        [null, BLOCK.GOLDEN_FLOWER, null],
      ],
      result: { id: ITEM.MEDICINE, count: 1 },
    },
    {
      name: 'Еловые доски',
      pattern: [[BLOCK.SPRUCE_WOOD]],
      result: { id: BLOCK.PLANK, count: 4 },
    },
    {
      name: 'Обычные доски',
      pattern: [[BLOCK.SEQUOIA_WOOD]],
      result: { id: BLOCK.PLANK, count: 4 },
    },
    {
      name: 'Палки',
      pattern: [
        [BLOCK.SEQUOIA_PLANK],
        [BLOCK.SEQUOIA_PLANK],
      ],
      result: { id: ITEM.STICK, count: 4 },
    },
    {
      name: 'Факел',
      pattern: [
        [null, ITEM.COAL, null],
        [null, ITEM.STICK, null],
      ],
      result: { id: BLOCK.TORCH, count: 4 },
    },
    {
      name: 'Факел',
      pattern: [
        [null, ITEM.CHARCOAL, null],
        [null, ITEM.STICK, null],
      ],
      result: { id: BLOCK.TORCH, count: 4 },
    },
    {
      name: 'Печка',
      pattern: [
        [BLOCK.STONE, BLOCK.STONE, BLOCK.STONE],
        [BLOCK.STONE, ITEM.COAL, BLOCK.STONE],
        [BLOCK.STONE, BLOCK.STONE, BLOCK.STONE],
      ],
      result: { id: BLOCK.FURNACE, count: 1 },
    },
    {
      name: 'Монеты',
      pattern: [[ITEM.GOLD_INGOT]],
      result: { id: ITEM.COIN, count: 4 },
    },
    {
      name: 'Подушка',
      pattern: [
        [BLOCK.LEAF, BLOCK.LEAF, BLOCK.LEAF],
        [BLOCK.PLANK, BLOCK.PLANK, BLOCK.PLANK],
      ],
      result: { id: BLOCK.PILLOW, count: 1 },
    },
    {
      name: 'Мука',
      pattern: [[ITEM.WHEAT, ITEM.WHEAT]],
      result: { id: ITEM.FLOUR, count: 6 },
    },
    {
      name: 'Деревянная кирка',
      pattern: [
        [BLOCK.PLANK, BLOCK.PLANK, BLOCK.PLANK],
        [null, ITEM.STICK, null],
        [null, ITEM.STICK, null],
      ],
      result: { id: ITEM.WOODEN_PICKAXE, count: 1 },
    },
    {
      name: 'Деревянный топор',
      pattern: [
        [BLOCK.PLANK, BLOCK.PLANK, null],
        [BLOCK.PLANK, ITEM.STICK, null],
        [null, ITEM.STICK, null],
      ],
      result: { id: ITEM.WOODEN_AXE, count: 1 },
    },
    {
      name: 'Деревянная лопата',
      pattern: [
        [null, BLOCK.PLANK, null],
        [null, ITEM.STICK, null],
        [null, ITEM.STICK, null],
      ],
      result: { id: ITEM.WOODEN_SHOVEL, count: 1 },
    },
    {
      name: 'Каменная кирка',
      pattern: [
        [BLOCK.STONE, BLOCK.STONE, BLOCK.STONE],
        [null, ITEM.STICK, null],
        [null, ITEM.STICK, null],
      ],
      result: { id: ITEM.STONE_PICKAXE, count: 1 },
    },
    {
      name: 'Каменный топор',
      pattern: [
        [BLOCK.STONE, BLOCK.STONE, null],
        [BLOCK.STONE, ITEM.STICK, null],
        [null, ITEM.STICK, null],
      ],
      result: { id: ITEM.STONE_AXE, count: 1 },
    },
    {
      name: 'Каменная лопата',
      pattern: [
        [null, BLOCK.STONE, null],
        [null, ITEM.STICK, null],
        [null, ITEM.STICK, null],
      ],
      result: { id: ITEM.STONE_SHOVEL, count: 1 },
    },
    {
      name: 'Каменный меч',
      pattern: [
        [null, BLOCK.STONE, null],
        [null, BLOCK.STONE, null],
        [null, ITEM.STICK, null],
      ],
      result: { id: ITEM.STONE_SWORD, count: 1 },
    },
    {
      name: 'Железная кирка',
      pattern: [
        [ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT],
        [null, ITEM.STICK, null],
        [null, ITEM.STICK, null],
      ],
      result: { id: ITEM.IRON_PICKAXE, count: 1 },
    },
    {
      name: 'Железный топор',
      pattern: [
        [ITEM.IRON_INGOT, ITEM.IRON_INGOT, null],
        [ITEM.IRON_INGOT, ITEM.STICK, null],
        [null, ITEM.STICK, null],
      ],
      result: { id: ITEM.IRON_AXE, count: 1 },
    },
    {
      name: 'Железная лопата',
      pattern: [
        [null, ITEM.IRON_INGOT, null],
        [null, ITEM.STICK, null],
        [null, ITEM.STICK, null],
      ],
      result: { id: ITEM.IRON_SHOVEL, count: 1 },
    },
    {
      name: 'Железный меч',
      pattern: [
        [null, ITEM.IRON_INGOT, null],
        [null, ITEM.IRON_INGOT, null],
        [null, ITEM.STICK, null],
      ],
      result: { id: ITEM.IRON_SWORD, count: 1 },
    },
    {
      name: 'Железный шлем',
      pattern: [
        [ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT],
        [ITEM.IRON_INGOT, null, ITEM.IRON_INGOT],
      ],
      result: { id: ITEM.IRON_HELMET, count: 1 },
    },
    {
      name: 'Железный нагрудник',
      pattern: [
        [ITEM.IRON_INGOT, null, ITEM.IRON_INGOT],
        [ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT],
        [ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT],
      ],
      result: { id: ITEM.IRON_CHESTPLATE, count: 1 },
    },
    {
      name: 'Железные поножи',
      pattern: [
        [ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT],
        [ITEM.IRON_INGOT, null, ITEM.IRON_INGOT],
        [ITEM.IRON_INGOT, null, ITEM.IRON_INGOT],
      ],
      result: { id: ITEM.IRON_LEGGINGS, count: 1 },
    },
    {
      name: 'Железные ботинки',
      pattern: [
        [ITEM.IRON_INGOT, null, ITEM.IRON_INGOT],
        [ITEM.IRON_INGOT, null, ITEM.IRON_INGOT],
      ],
      result: { id: ITEM.IRON_BOOTS, count: 1 },
    },
    {
      name: 'Шлем дружбы',
      pattern: [
        [ITEM.FRIENDSHIP_INGOT, ITEM.FRIENDSHIP_INGOT, ITEM.FRIENDSHIP_INGOT],
        [ITEM.FRIENDSHIP_INGOT, null, ITEM.FRIENDSHIP_INGOT],
      ],
      result: { id: ITEM.FRIENDSHIP_HELMET, count: 1 },
    },
    {
      name: 'Нагрудник дружбы',
      pattern: [
        [ITEM.FRIENDSHIP_INGOT, null, ITEM.FRIENDSHIP_INGOT],
        [ITEM.FRIENDSHIP_INGOT, ITEM.FRIENDSHIP_INGOT, ITEM.FRIENDSHIP_INGOT],
        [ITEM.FRIENDSHIP_INGOT, ITEM.FRIENDSHIP_INGOT, ITEM.FRIENDSHIP_INGOT],
      ],
      result: { id: ITEM.FRIENDSHIP_CHESTPLATE, count: 1 },
    },
    {
      name: 'Поножи дружбы',
      pattern: [
        [ITEM.FRIENDSHIP_INGOT, ITEM.FRIENDSHIP_INGOT, ITEM.FRIENDSHIP_INGOT],
        [ITEM.FRIENDSHIP_INGOT, null, ITEM.FRIENDSHIP_INGOT],
        [ITEM.FRIENDSHIP_INGOT, null, ITEM.FRIENDSHIP_INGOT],
      ],
      result: { id: ITEM.FRIENDSHIP_LEGGINGS, count: 1 },
    },
    {
      name: 'Ботинки дружбы',
      pattern: [
        [ITEM.FRIENDSHIP_INGOT, null, ITEM.FRIENDSHIP_INGOT],
        [ITEM.FRIENDSHIP_INGOT, null, ITEM.FRIENDSHIP_INGOT],
      ],
      result: { id: ITEM.FRIENDSHIP_BOOTS, count: 1 },
    },
    {
      name: 'Парный шлем',
      pattern: [
        [ITEM.STEAM_INGOT, ITEM.STEAM_INGOT, ITEM.STEAM_INGOT],
        [ITEM.STEAM_INGOT, null, ITEM.STEAM_INGOT],
      ],
      result: { id: ITEM.STEAM_HELMET, count: 1 },
    },
    {
      name: 'Парный нагрудник',
      pattern: [
        [ITEM.STEAM_INGOT, null, ITEM.STEAM_INGOT],
        [ITEM.STEAM_INGOT, ITEM.STEAM_INGOT, ITEM.STEAM_INGOT],
        [ITEM.STEAM_INGOT, ITEM.STEAM_INGOT, ITEM.STEAM_INGOT],
      ],
      result: { id: ITEM.STEAM_CHESTPLATE, count: 1 },
    },
    {
      name: 'Парные поножи',
      pattern: [
        [ITEM.STEAM_INGOT, ITEM.STEAM_INGOT, ITEM.STEAM_INGOT],
        [ITEM.STEAM_INGOT, null, ITEM.STEAM_INGOT],
        [ITEM.STEAM_INGOT, null, ITEM.STEAM_INGOT],
      ],
      result: { id: ITEM.STEAM_LEGGINGS, count: 1 },
    },
    {
      name: 'Парные ботинки',
      pattern: [
        [ITEM.STEAM_INGOT, null, ITEM.STEAM_INGOT],
        [ITEM.STEAM_INGOT, null, ITEM.STEAM_INGOT],
      ],
      result: { id: ITEM.STEAM_BOOTS, count: 1 },
    },
    {
      name: 'Шлем невидимости',
      pattern: [
        [BLOCK.INVISIBLE_ORE, BLOCK.INVISIBLE_ORE, BLOCK.INVISIBLE_ORE],
        [BLOCK.INVISIBLE_ORE, null, BLOCK.INVISIBLE_ORE],
      ],
      result: { id: ITEM.INVISIBLE_HELMET, count: 1 },
    },
    {
      name: 'Нагрудник невидимости',
      pattern: [
        [BLOCK.INVISIBLE_ORE, null, BLOCK.INVISIBLE_ORE],
        [BLOCK.INVISIBLE_ORE, BLOCK.INVISIBLE_ORE, BLOCK.INVISIBLE_ORE],
        [BLOCK.INVISIBLE_ORE, BLOCK.INVISIBLE_ORE, BLOCK.INVISIBLE_ORE],
      ],
      result: { id: ITEM.INVISIBLE_CHESTPLATE, count: 1 },
    },
    {
      name: 'Поножи невидимости',
      pattern: [
        [BLOCK.INVISIBLE_ORE, BLOCK.INVISIBLE_ORE, BLOCK.INVISIBLE_ORE],
        [BLOCK.INVISIBLE_ORE, null, BLOCK.INVISIBLE_ORE],
        [BLOCK.INVISIBLE_ORE, null, BLOCK.INVISIBLE_ORE],
      ],
      result: { id: ITEM.INVISIBLE_LEGGINGS, count: 1 },
    },
    {
      name: 'Ботинки невидимости',
      pattern: [
        [BLOCK.INVISIBLE_ORE, null, BLOCK.INVISIBLE_ORE],
        [BLOCK.INVISIBLE_ORE, null, BLOCK.INVISIBLE_ORE],
      ],
      result: { id: ITEM.INVISIBLE_BOOTS, count: 1 },
    },
    {
      name: 'Большой алмаз',
      pattern: [
        [ITEM.SMALL_DIAMOND, ITEM.SMALL_DIAMOND, ITEM.SMALL_DIAMOND],
        [ITEM.SMALL_DIAMOND, ITEM.SMALL_DIAMOND, ITEM.SMALL_DIAMOND],
        [ITEM.SMALL_DIAMOND, ITEM.SMALL_DIAMOND, ITEM.SMALL_DIAMOND],
      ],
      result: { id: ITEM.BIG_DIAMOND, count: 1 },
    },
    {
      name: 'Алмазная кирка',
      pattern: [
        [ITEM.BIG_DIAMOND, ITEM.BIG_DIAMOND, ITEM.BIG_DIAMOND],
        [null, ITEM.STICK, null],
        [null, ITEM.STICK, null],
      ],
      result: { id: ITEM.DIAMOND_PICKAXE, count: 1 },
    },
    {
      name: 'Алмазный топор',
      pattern: [
        [ITEM.BIG_DIAMOND, ITEM.BIG_DIAMOND, null],
        [ITEM.BIG_DIAMOND, ITEM.STICK, null],
        [null, ITEM.STICK, null],
      ],
      result: { id: ITEM.DIAMOND_AXE, count: 1 },
    },
    {
      name: 'Алмазная лопата',
      pattern: [
        [null, ITEM.BIG_DIAMOND, null],
        [null, ITEM.STICK, null],
        [null, ITEM.STICK, null],
      ],
      result: { id: ITEM.DIAMOND_SHOVEL, count: 1 },
    },
    {
      name: 'Алмазный меч',
      pattern: [
        [null, ITEM.BIG_DIAMOND, null],
        [null, ITEM.BIG_DIAMOND, null],
        [null, ITEM.STICK, null],
      ],
      result: { id: ITEM.DIAMOND_SWORD, count: 1 },
    },
    {
      name: 'Глубинный алмаз',
      pattern: [
        [null, ITEM.BIG_DIAMOND, null],
        [null, ITEM.DEEP_CRYSTAL, null],
      ],
      result: { id: ITEM.DEEP_DIAMOND, count: 1 },
    },
    {
      name: 'Кирка дружбы',
      pattern: [
        [ITEM.FRIENDSHIP_INGOT, ITEM.FRIENDSHIP_INGOT, ITEM.FRIENDSHIP_INGOT],
        [null, ITEM.STICK, null],
        [null, ITEM.STICK, null],
      ],
      result: { id: ITEM.FRIENDSHIP_PICKAXE, count: 1 },
    },
    {
      name: 'Топор дружбы',
      pattern: [
        [ITEM.FRIENDSHIP_INGOT, ITEM.FRIENDSHIP_INGOT, null],
        [ITEM.FRIENDSHIP_INGOT, ITEM.STICK, null],
        [null, ITEM.STICK, null],
      ],
      result: { id: ITEM.FRIENDSHIP_AXE, count: 1 },
    },
    {
      name: 'Лопата дружбы',
      pattern: [
        [null, ITEM.FRIENDSHIP_INGOT, null],
        [null, ITEM.STICK, null],
        [null, ITEM.STICK, null],
      ],
      result: { id: ITEM.FRIENDSHIP_SHOVEL, count: 1 },
    },
    {
      name: 'Меч дружбы',
      pattern: [
        [null, ITEM.FRIENDSHIP_INGOT, null],
        [null, ITEM.FRIENDSHIP_INGOT, null],
        [null, ITEM.STICK, null],
      ],
      result: { id: ITEM.FRIENDSHIP_SWORD, count: 1 },
    },
    {
      name: 'Парная кирка',
      pattern: [
        [ITEM.STEAM_INGOT, ITEM.STEAM_INGOT, ITEM.STEAM_INGOT],
        [null, ITEM.STICK, null],
        [null, ITEM.STICK, null],
      ],
      result: { id: ITEM.STEAM_PICKAXE, count: 1 },
    },
    {
      name: 'Парный топор',
      pattern: [
        [ITEM.STEAM_INGOT, ITEM.STEAM_INGOT, null],
        [ITEM.STEAM_INGOT, ITEM.STICK, null],
        [null, ITEM.STICK, null],
      ],
      result: { id: ITEM.STEAM_AXE, count: 1 },
    },
    {
      name: 'Парная лопата',
      pattern: [
        [null, ITEM.STEAM_INGOT, null],
        [null, ITEM.STICK, null],
        [null, ITEM.STICK, null],
      ],
      result: { id: ITEM.STEAM_SHOVEL, count: 1 },
    },
    {
      name: 'Парный меч',
      pattern: [
        [null, ITEM.STEAM_INGOT, null],
        [null, ITEM.STEAM_INGOT, null],
        [null, ITEM.STICK, null],
      ],
      result: { id: ITEM.STEAM_SWORD, count: 1 },
    },
  ];

  function trimPattern(pattern) {
    const rows = pattern
      .map((row) => row.slice())
      .filter((row) => row.some((cell) => cell !== null && cell !== undefined));

    if (rows.length === 0) return [];

    let minX = rows[0].length;
    let maxX = -1;
    for (const row of rows) {
      for (let x = 0; x < row.length; x += 1) {
        if (row[x] !== null && row[x] !== undefined) {
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
        }
      }
    }

    return rows.map((row) => row.slice(minX, maxX + 1));
  }

  function gridToPattern(gridSlots) {
    const rows = [];
    for (let y = 0; y < 3; y += 1) {
      const row = [];
      for (let x = 0; x < 3; x += 1) {
        const slot = gridSlots[y * 3 + x];
        row.push(slot && slot.count > 0 ? slot.id : null);
      }
      rows.push(row);
    }
    return trimPattern(rows);
  }

  function patternsEqual(a, b) {
    if (a.length !== b.length) return false;
    for (let y = 0; y < a.length; y += 1) {
      if (a[y].length !== b[y].length) return false;
      for (let x = 0; x < a[y].length; x += 1) {
        if (a[y][x] !== b[y][x]) return false;
      }
    }
    return true;
  }

  function findMatchingRecipe(gridSlots) {
    const occupied = gridSlots.filter(slot => slot && slot.count > 0 && slot.id != null);
    if (occupied.length === 9 && gridSlots.every((s,i)=>i===4 || s.id===ITEM.PAPER)) {
      const id = Game.winter?.wrap(gridSlots[4]);
      if (!id) return null;
      const result = {id,count:1};
      return {recipe:{name:Game.items.getItemDefinition(BLOCK.WRAPPED).label,result},result};
    }
    if (occupied.length === 2) {
      const carved = occupied.find(slot => Game.carving?.parseItemId(slot.id)?.lit === false);
      if (carved && occupied.some(slot => slot.id === BLOCK.TORCH)) {
        const result = { id: Game.carving.createItemId(Game.carving.parseItemId(carved.id).mask, true), count: 1 };
        return { recipe: { name: 'Тыква-фонарь', result }, result };
      }
    }
    const pattern = gridToPattern(gridSlots);
    if (pattern.length === 0) return null;

    for (const recipe of RECIPES) {
      if (patternsEqual(pattern, trimPattern(recipe.pattern))) {
        return { recipe, result: recipe.result };
      }
    }
    return null;
  }

  Game.craftingRecipes = { RECIPES, findMatchingRecipe };
})();
