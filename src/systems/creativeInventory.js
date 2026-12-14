(() => {
  const Game = window.MC2D;
  const { BLOCK } = Game.blocks;
  const { ITEM, getItemDefinition, getMaxDurability } = Game.items;
  const { createItemStack } = Game.inventory;
  // Seasonal discoveries remain obtainable in-world, not through the shared
  // catalogue used by creative and infinite-inventory modes.
  const SEASONAL_BLOCKS = new Set([
    BLOCK.CARVING_BENCH, BLOCK.CARVED_PUMPKIN, BLOCK.JACK_O_LANTERN,
    BLOCK.WRAPPED, BLOCK.BLUE_GIFT, BLOCK.GOLD_GIFT,
    BLOCK.GIFT, BLOCK.FESTIVE_LEAF, BLOCK.TREE_STAR,
    BLOCK.SNOWMAN_BODY, BLOCK.SNOWMAN_HEAD, BLOCK.ICE, BLOCK.HAY_BALE,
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
      if (!def || def.kind === 'spawn_egg') continue;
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

  Game.creativeInventory = { isCreativeMode, getCreativeEntries, getSpawnEggCreativeEntries };
})();
