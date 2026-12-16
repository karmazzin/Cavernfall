(() => {
  const Game = window.MC2D;
  const { BLOCK } = Game.blocks;
  const { ITEM, getItemDefinition, getMaxDurability } = Game.items;
  const { createItemStack } = Game.inventory;
  // Seasonal discoveries remain obtainable in-world, not through the shared
  // catalogue used by creative and infinite-inventory modes.
  const SEASONAL_BLOCKS = new Set([
    BLOCK.CARVED_PUMPKIN, BLOCK.JACK_O_LANTERN,
    BLOCK.WRAPPED, BLOCK.BLUE_GIFT, BLOCK.GOLD_GIFT,
    BLOCK.GIFT, BLOCK.FESTIVE_LEAF, BLOCK.TREE_STAR,
    BLOCK.SNOWMAN_BODY, BLOCK.ICE, BLOCK.HAY_BALE,
  ]);

  function isCreativeMode(state) {
    return !!(state.worldMeta && (state.worldMeta.mode === 'creative' || state.worldMeta.mode === 'infinite_inventory'));
  }

  function getCreativeEntries() {
    const entries = [];
    for (const blockId of Object.values(BLOCK)) {
      if (blockId === BLOCK.STALAGMITE || blockId === BLOCK.AIR || blockId === BLOCK.BEDROCK || SEASONAL_BLOCKS.has(blockId)) continue;
      const def = getItemDefinition(blockId);
      if (!def) continue;
      entries.push(createItemStack(blockId, def.stackLimit > 1 ? def.stackLimit : 1));
    }

    for (const itemId of Object.values(ITEM)) {
      const def = getItemDefinition(itemId);
      if (!def || def.kind === 'block' || def.kind === 'spawn_egg') continue;
      const durability = getMaxDurability(itemId) || null;
      entries.push(createItemStack(itemId, def.stackLimit > 1 ? def.stackLimit : 1, durability));
    }

    if (Game.winter) entries.push(createItemStack(Game.winter.wrap({id:ITEM.GINGER,count:1},0,true),1));
    return entries;
  }

  function getSpawnEggCreativeEntries(state) {
    return Game.spawnEggSystem && Game.spawnEggSystem.getSpawnEggEntries
      ? Game.spawnEggSystem.getSpawnEggEntries(state)
      : [];
  }

  const categories = [
    ['search', 'Поиск', null],
    ['building', 'Строительство', BLOCK.PLANK],
    ['nature', 'Природа', BLOCK.OAK_SAPLING],
    ['decor', 'Декорации', BLOCK.PILLOW],
    ['equipment', 'Броня и оружие', ITEM.IRON_SWORD],
    ['tools', 'Инструменты', ITEM.IRON_PICKAXE],
    ['food', 'Еда', ITEM.BREAD],
    ['resources', 'Ресурсы', ITEM.GOLD_INGOT],
    ['portals', 'Порталы', BLOCK.FIRE_PORTAL],
    ['eggs', 'Яйца призыва', ITEM.SPAWN_EGG_TIGER],
  ];
  const blockNames = new Map(Object.entries(BLOCK).map(([key, id]) => [id, key]));
  const decor = new Set([BLOCK.PILLOW, BLOCK.TORCH, BLOCK.CHEST, BLOCK.FURNACE, BLOCK.SHOW_TABLE,
    BLOCK.CARVING_BENCH, BLOCK.SCARECROW_HEAD, BLOCK.SNOWMAN_HEAD, BLOCK.WRAPPED, BLOCK.ALTAR, BLOCK.COBWEB]);

  function categoryOf(id) {
    const def = getItemDefinition(id);
    if (def.kind === 'spawn_egg') return 'eggs';
    if (def.kind === 'armor' || def.toolType === 'sword') return 'equipment';
    if (def.kind === 'tool' || def.kind === 'bucket' || id === ITEM.GLASS_JAR) return 'tools';
    if (def.kind === 'food' || def.foodRestore > 0) return 'food';
    if (String(id).endsWith('_seeds') || id === ITEM.GREAT_TREE_SAPLING) return 'nature';
    if (def.kind !== 'block') return 'resources';
    if (decor.has(def.blockId)) return 'decor';
    const name = blockNames.get(def.blockId);
    if (name?.endsWith('_ORE')) return 'resources';
    if (name?.endsWith('_PORTAL') || name?.endsWith('_FRAME') || id === BLOCK.END_GATE) return 'portals';
    if (/STONE$|PLANK$|PLATFORM$|^(DOOR|PATH|PILLAR|LADDER|BASALT|INVISIBLE_BLOCK)$/.test(name)) return 'building';
    return 'nature';
  }

  const normalize = text => text.trim().toLowerCase().replaceAll('ё', 'е');
  const latin = "qwertyuiop[]asdfghjkl;'zxcvbnm,.";
  const russian = 'йцукенгшщзхъфывапролджэячсмитьбю';

  // Drawing and picking share the same list. Giving an item copies its stack.
  let lastCatalogue;
  function getCatalogue(state) {
    const { category, query } = state.crafting;
    const workshop = Game.scaryWorkshop?.isWorld(state);
    if (lastCatalogue?.crafting !== state.crafting || lastCatalogue.category !== category ||
        lastCatalogue.query !== query || lastCatalogue.workshop !== workshop) {
      lastCatalogue = { crafting: state.crafting, category, query, workshop, entries: filterCatalogue(state) };
    }
    return lastCatalogue.entries;
  }

  function filterCatalogue(state) {
    const { category, query = '' } = state.crafting;
    const eggs = getSpawnEggCreativeEntries(state);
    if (category === 'eggs') return eggs;
    const entries = getCreativeEntries();
    if (!category || category === 'all') return entries.concat(eggs);
    if (category !== 'search') return entries.filter(entry => categoryOf(entry.id) === category);
    const term = normalize(query);
    const translated = Array.from(term, c => russian[latin.indexOf(c)] ?? c).join('');
    return entries.concat(eggs).filter(entry => {
      const label = normalize(getItemDefinition(entry.id).label);
      return label.includes(term) || label.includes(translated);
    });
  }

  Game.creativeInventory = { isCreativeMode, getCreativeEntries, getSpawnEggCreativeEntries, categories, getCatalogue };
})();
