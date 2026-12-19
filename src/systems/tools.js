(() => {
  const Game = window.MC2D;
  const { BLOCK, BREAK_TIME } = Game.blocks;
  const { getItemDefinition, isTool } = Game.items;
  const TIER_ORDER = { wood: 0, stone: 1, iron: 2, diamond: 3, friendship: 4, steam: 5 };

  function preferredToolForBlock(blockId) {
    if ([BLOCK.PALM_LOG,BLOCK.DRY_PALM,BLOCK.DRY_PALM_PLANK,BLOCK.PALM_PLANK,BLOCK.CHAR_LOG,BLOCK.CHAR_BOARD,BLOCK.LIVE_ROOT,BLOCK.GREAT_ROOT].includes(blockId)) return 'axe';
    if ([BLOCK.RUIN_SAND,BLOCK.BEACH_SAND,BLOCK.SILT,BLOCK.CRACKED_SOIL].includes(blockId))return 'shovel';
    if (blockId>=BLOCK.DARK_BRICK && blockId<=BLOCK.AMPHORA) return 'pickaxe';
    if ([BLOCK.PACKED_ICE, BLOCK.MOSSY_STONE, BLOCK.SILTY_STONE, BLOCK.LIMESTONE].includes(blockId)) return 'pickaxe';
    if (blockId === BLOCK.STONE || blockId === BLOCK.COAL_ORE || blockId === BLOCK.IRON_ORE || blockId === BLOCK.GOLD_ORE || blockId === BLOCK.DIAMOND_ORE || blockId === BLOCK.BLACKSTONE || blockId === BLOCK.DEEPSTONE || blockId === BLOCK.DEEP_ORE || blockId === BLOCK.FURNACE || blockId === BLOCK.SANDSTONE || blockId === BLOCK.BASALT || blockId === BLOCK.FIRE_SEAL || blockId === BLOCK.FRIENDSHIP_ORE || blockId === BLOCK.WATER_FRAME || blockId === BLOCK.STEAM_ORE || blockId === BLOCK.MAIN_WELL_FRAME) return 'pickaxe';
    if (Game.blocks.SEASON_WOODS.has(blockId)) return 'axe';
    if (blockId === BLOCK.AUTUMN_GRASS || blockId === BLOCK.WHEAT_FARMLAND || blockId === BLOCK.CARROT_FARMLAND) return 'shovel';
    if (blockId === BLOCK.WOOD || blockId === BLOCK.SPRUCE_WOOD || blockId === BLOCK.PLANK) return 'axe';
    if (blockId === BLOCK.DIRT || blockId === BLOCK.GRASS || blockId === BLOCK.SAND || blockId === BLOCK.RED_EARTH || blockId === BLOCK.SNOW) return 'shovel';
    if (blockId === BLOCK.COBWEB) return 'sword';
    return null;
  }

  function requiredHarvestTier(blockId) {
    if (blockId === BLOCK.COALS) return 'iron';
    if (blockId === BLOCK.ECHO_CLUSTER) return 'diamond';
    if (blockId === BLOCK.DIAMOND_ORE) return 'iron';
    if (blockId === BLOCK.FIRE_SEAL) return 'diamond';
    if (blockId === BLOCK.WATER_FRAME) return 'friendship';
    if (blockId === BLOCK.STEAM_ORE) return 'friendship';
    return null;
  }

  function getBreakTime(blockId, toolId) {
    const base = BREAK_TIME[blockId] ?? Infinity;
    if (!Number.isFinite(base)) return base;
    const preferred = preferredToolForBlock(blockId);
    const requiredTier = requiredHarvestTier(blockId);
    if (!isTool(toolId)) return requiredTier ? Infinity : base;

    const tool = getItemDefinition(toolId);
    if (!preferred || tool.toolType !== preferred) return requiredTier ? Infinity : base;
    if (requiredTier && (TIER_ORDER[tool.tier] ?? -1) < TIER_ORDER[requiredTier]) return Infinity;

    if (tool.toolType === 'sword') {
      if (tool.tier === 'steam') return base * 0.03;
      if (tool.tier === 'friendship') return base * 0.04;
      if (tool.tier === 'diamond') return base * 0.0625;
      if (tool.tier === 'iron') return base * 0.125;
      return tool.tier === 'stone' ? base * 0.25 : base * 0.5;
    }
    if (tool.tier === 'steam') return base * 0.03;
    if (tool.tier === 'friendship') return base * 0.04;
    if (tool.tier === 'diamond') return base * 0.0625;
    if (tool.tier === 'iron') return base * 0.125;
    if (tool.tier === 'stone') return base * 0.25;
    if (tool.tier === 'wood') return base * 0.5;
    return base;
  }

  function getAttackDamage(toolId) {
    if (!isTool(toolId)) return 1;
    return getItemDefinition(toolId).attackDamage || 1;
  }

  Game.tools = { getBreakTime, getAttackDamage };
})();
