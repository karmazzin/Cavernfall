(() => {
  const Game = window.MC2D;
  const {
    createSlot,
    createItemStack,
    cloneSlot,
    copySlot,
    isSlotEmpty,
    normalizeSlot,
    getItemStackLimit,
    getStorageSlots,
    addItemStackToSlots,
  } = Game.inventory;
  const { ARMOR_SLOT_ORDER, ensureArmorSlots } = Game.combat;
  const { isArmor, getArmorSlot } = Game.items;
  const { findMatchingRecipe } = Game.craftingRecipes;
  const { getNearestFurnace } = Game.furnaceSystem;
  const { getNearestChest, getChestAt } = Game.chestSystem;
  const { isCreativeMode, getCreativeEntries, getSpawnEggCreativeEntries } = Game.creativeInventory;
  const { getTraderOffers, performTrade } = Game.tradeSystem;
  const { onChestLootTaken, getNearestTrader } = Game.dwarvesEntity;
  const { getNearestHumanTrader } = Game.humansEntity;
  const { checkFireShrineActivation } = Game.generation;

  function ensureCraftingState(state) {
    if (state.crafting) return state.crafting;
    state.crafting = {
      open: false,
      tab: 'craft',
      creativePage: 0,
      spawnEggPage: 0,
      achievementsPage: 0,
      recipesPage: 0,
      grid: Array.from({ length: 9 }, () => createSlot()),
      cursor: createSlot(),
      result: null,
        chestOpenKey: null,
        tradeSettlementId: null,
        tradeHumanId: null,
        tradeStatus: '',
    };
    return state.crafting;
  }

  function isSpectatorMode(state) {
    return !!(state.worldMeta && (state.worldMeta.mode === 'spectator' || state.worldMeta.mode === 'hardcore_spectator'));
  }


  function clearSlot(slot) {
    copySlot(slot, null);
  }

  function updateCraftingResult(state) {
    const crafting = ensureCraftingState(state);
    crafting.result = findMatchingRecipe(crafting.grid);
  }

  function returnSlotToStorage(state, slot) {
    if (isSlotEmpty(slot)) return;
    const leftover = addItemStackToSlots(getStorageSlots(state), cloneSlot(slot));
    copySlot(slot, leftover);
  }

  function openCrafting(state) {
    if (isSpectatorMode(state)) return;
    const crafting = ensureCraftingState(state);
    crafting.open = true;
    updateCraftingResult(state);
  }

  function closeCrafting(state) {
    const crafting = ensureCraftingState(state);
    for (const slot of crafting.grid) returnSlotToStorage(state, slot);
    returnSlotToStorage(state, crafting.cursor);
    if (!isSlotEmpty(crafting.cursor) || crafting.grid.some((slot) => !isSlotEmpty(slot))) return;
    crafting.open = false;
    crafting.chestOpenKey = null;
    crafting.tradeSettlementId = null;
    crafting.tradeHumanId = null;
    crafting.tradeStatus = '';
    updateCraftingResult(state);
  }

  function openChest(state, tx, ty) {
    if (isSpectatorMode(state)) return;
    const crafting = ensureCraftingState(state);
    crafting.tab = 'craft';
    crafting.chestOpenKey = `${tx},${ty}`;
    crafting.tradeSettlementId = null;
    crafting.tradeHumanId = null;
    crafting.tradeStatus = '';
    openCrafting(state);
  }

  function openTrade(state, settlementId, dwarfId = null) {
    if (isSpectatorMode(state)) return;
    const crafting = ensureCraftingState(state);
    crafting.tab = 'craft';
    crafting.tradeSettlementId = settlementId;
    crafting.tradeDwarfId = dwarfId;
    crafting.tradeHumanId = null;
    crafting.chestOpenKey = null;
    crafting.tradeStatus = '';
    openCrafting(state);
  }

  function openHumanTrade(state, humanId) {
    if (isSpectatorMode(state)) return;
    const crafting = ensureCraftingState(state);
    crafting.tab = 'craft';
    crafting.tradeHumanId = humanId;
    crafting.tradeSettlementId = null;
    crafting.chestOpenKey = null;
    crafting.tradeStatus = '';
    openCrafting(state);
  }

  function getActiveChest(state) {
    const crafting = ensureCraftingState(state);
    if (!crafting.chestOpenKey) return null;
    const [tx, ty] = crafting.chestOpenKey.split(',').map(Number);
    if (!Number.isFinite(tx) || !Number.isFinite(ty)) return null;
    const chest = getChestAt(state, tx, ty);
    if (!chest) return null;
    const playerCx = state.player.x + state.player.w / 2;
    const playerCy = state.player.y + state.player.h / 2;
    const chestCx = tx * Game.constants.TILE + Game.constants.TILE / 2;
    const chestCy = ty * Game.constants.TILE + Game.constants.TILE / 2;
    if (Math.hypot(chestCx - playerCx, chestCy - playerCy) > 5 * Game.constants.TILE) return null;
    return { key: crafting.chestOpenKey, tx, ty, chest };
  }

  function getActiveTrader(state) {
    const crafting = ensureCraftingState(state);
    if (!crafting.tradeSettlementId) return null;
    const trader = getNearestTrader(state, 86, crafting.tradeDwarfId, crafting.tradeSettlementId);
    if (!trader || trader.settlement.id !== crafting.tradeSettlementId) return null;
    return trader;
  }

  function getActiveHumanTrader(state) {
    const crafting = ensureCraftingState(state);
    if (!crafting.tradeHumanId) return null;
    const trader = getNearestHumanTrader(state, 86, crafting.tradeHumanId);
    if (!trader || trader.human.id !== crafting.tradeHumanId) return null;
    return trader;
  }

  function toggleCrafting(state) {
    if (isSpectatorMode(state)) return;
    if (state.gameOver || (state.pause && state.pause.open)) return;
    if (ensureCraftingState(state).open) closeCrafting(state);
    else openCrafting(state);
  }

  function slotRect(x, y, size, height = size) {
    return { x, y, w: size, h: height };
  }

  function contains(rect, px, py) {
    return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
  }

  function getCraftingLayout(canvas, state) {
    const mobile = canvas.width < 1152 || !!(Game.uiRenderer && Game.uiRenderer.isMobileUi && Game.uiRenderer.isMobileUi(canvas, state));
    const compact = mobile && canvas.height < 540;
    const slot = mobile ? (compact ? 26 : canvas.width < 420 ? 30 : 34) : 48;
    const gap = mobile ? 4 : 8;
    const panel = mobile
      ? {
          w: Math.min(canvas.width - 16, slot * 9 + gap * 8 + 28),
          h: Math.min(canvas.height - 20, compact ? 390 : 530),
          x: Math.floor((canvas.width - Math.min(canvas.width - 16, slot * 9 + gap * 8 + 28)) / 2),
          y: 10,
        }
      : {
          w: 1120,
          h: 560,
          x: Math.floor((canvas.width - 1120) / 2),
          y: Math.floor((canvas.height - 560) / 2),
        };

    // Keep storage and the workstation in separate columns on short screens.
    const side = mobile && canvas.width >= panel.w + 184;
    if (side) panel.x -= 78;
    const stationX = side ? panel.x + panel.w + 6 : panel.x + panel.w - 158;
    const tabs = {
      craft: { x: panel.x + 16, y: panel.y + 36, w: mobile ? 82 : 100, h: 28 },
      creative: { x: panel.x + (mobile ? 102 : 124), y: panel.y + 36, w: mobile ? 96 : 118, h: 28 },
      spawn_eggs: { x: panel.x + (mobile ? 204 : 248), y: panel.y + 36, w: mobile ? 108 : 128, h: 28 },
      achievements: { x: panel.x + (mobile ? 318 : 384), y: panel.y + 36, w: mobile ? 122 : 146, h: 28 },
    };

    tabs.recipes = { x: panel.x + panel.w - (mobile ? 140 : 180), y: panel.y + 4, w: mobile ? 126 : 164, h: 28 };
    if (mobile) {
      const ids = isCreativeMode(state) ? ['craft', 'creative', 'spawn_eggs', 'achievements'] : ['craft', 'achievements'];
      const width = (panel.w - 28 - (ids.length - 1) * 4) / ids.length;
      ids.forEach((id, index) => { tabs[id] = { x: panel.x + 14 + index * (width + 4), y: panel.y + 36, w: width, h: 28 }; });
    }

    const grid = [];
    const gridStartX = panel.x + (mobile ? 16 : 32);
    const renewed = !mobile && Game.graphics?.enabled;
    const gridStartY = panel.y + (mobile ? 70 : renewed ? 98 : 76);
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 3; col += 1) {
        grid.push(slotRect(gridStartX + col * (slot + gap), gridStartY + row * (slot + gap), slot));
      }
    }

    const inventory = [];
    const inventoryStartX = panel.x + (mobile ? 14 : 32);
    const inventoryStartY = panel.y + (mobile ? (compact ? 245 : 316) : renewed ? 310 : 272);
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 9; col += 1) {
        inventory.push(slotRect(inventoryStartX + col * (slot + gap), inventoryStartY + row * (slot + gap), slot));
      }
    }

    const hotbar = [];
    const hotbarY = panel.y + (mobile ? (compact ? 343 : 450) : renewed ? 502 : 438);
    for (let col = 0; col < 9; col += 1) {
      hotbar.push(slotRect(inventoryStartX + col * (slot + gap), hotbarY, slot));
    }

    return {
      panel,
      mobile,
      side,
      compact,
      slot,
      tabs,
      creativeNav: mobile
        ? {
            prev: slotRect(panel.x + 14, panel.y + panel.h - 46, 34, 28),
            next: slotRect(panel.x + panel.w - 48, panel.y + panel.h - 46, 34, 28),
            label: { x: panel.x + 56, y: panel.y + panel.h - 42, w: panel.w - 112, h: 24 },
          }
        : {
            prev: slotRect(panel.x + 560, panel.y + 34, 36, 28),
            next: slotRect(panel.x + 1052, panel.y + 34, 36, 28),
            label: { x: panel.x + 606, y: panel.y + 38, w: 436, h: 20 },
          },
      grid,
      result: mobile
        ? slotRect(panel.x + 3 * (slot + gap) + 22, panel.y + 104, slot + 8)
        : slotRect(panel.x + 250, panel.y + 130, 60),
      inventory,
      hotbar,
      recipeBook: { area: { x: panel.x + 14, y: panel.y + 76, w: panel.w - 28, h: panel.h - 132 } },
      recipeBookNav: {
        prev: { x: panel.x + 14, y: panel.y + panel.h - 42, w: 34, h: 28 },
        next: { x: panel.x + panel.w - 48, y: panel.y + panel.h - 42, w: 34, h: 28 },
        label: { x: panel.x + 56, y: panel.y + panel.h - 42, w: panel.w - 112, h: 28 },
      },
      furnace: {
        panel: mobile
          ? slotRect(stationX, panel.y + 70, 144, 154)
          : slotRect(panel.x + 828, panel.y + 76, 260, 236),
        input: mobile
          ? slotRect(stationX + 16, panel.y + 106, slot)
          : slotRect(panel.x + 852, panel.y + 136, 48),
        fuel: mobile
          ? slotRect(stationX + 16, panel.y + 152, slot)
          : slotRect(panel.x + 852, panel.y + 212, 48),
        output: mobile
          ? slotRect(stationX + 88, panel.y + 128, slot + 6)
          : slotRect(panel.x + 1008, panel.y + 174, 56),
      },
      chest: {
        panel: mobile
          ? slotRect(stationX, panel.y + 70, 144, 154)
          : slotRect(panel.x + 828, panel.y + 326, 260, 180),
      },
      trade: {
        panel: mobile
          ? slotRect(side ? stationX : panel.x + 12, panel.y + 70, side ? 160 : panel.w - 24, side ? Math.min(244, panel.h-76) : compact ? 164 : 222)
          : slotRect(panel.x + 828, panel.y + 314, 260, 244),
      },
      creative: {
        area: mobile
          ? { x: panel.x + 14, y: panel.y + 70, w: panel.w - 28, h: panel.h - 126 }
          : { x: panel.x + 560, y: panel.y + 76, w: 528, h: 452 },
      },
      spawnEggs: {
        area: mobile
          ? { x: panel.x + 14, y: panel.y + 70, w: panel.w - 28, h: panel.h - 126 }
          : { x: panel.x + 560, y: panel.y + 76, w: 528, h: 452 },
      },
      achievements: {
        area: mobile
          ? { x: panel.x + 14, y: panel.y + 70, w: panel.w - 28, h: panel.h - 126 }
          : { x: panel.x + 560, y: panel.y + 76, w: 528, h: 452 },
      },
      achievementsNav: mobile
        ? {
            prev: slotRect(panel.x + 14, panel.y + panel.h - 46, 34, 28),
            next: slotRect(panel.x + panel.w - 48, panel.y + panel.h - 46, 34, 28),
            label: { x: panel.x + 56, y: panel.y + panel.h - 42, w: panel.w - 112, h: 24 },
          }
        : {
            prev: slotRect(panel.x + 560, panel.y + 34, 36, 28),
            next: slotRect(panel.x + 1052, panel.y + 34, 36, 28),
            label: { x: panel.x + 606, y: panel.y + 38, w: 436, h: 20 },
          },
    };
  }

  function getChestSlotRects(layout) {
    const rects = [];
    const panel = layout.chest.panel;
    const slot = layout.mobile ? 28 : 38;
    const gap = layout.mobile ? 4 : 6;
    const startX = panel.x + 14;
    const startY = panel.y + 36;
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 4; col += 1) {
        rects.push(slotRect(startX + col * (slot + gap), startY + row * (slot + gap), slot));
      }
    }
    return rects;
  }

  function getArmorSlotRects(layout) {
    if (layout.mobile) {
      const startX = layout.panel.x + 14;
      const y = layout.inventory[0].y - layout.slot - 26;
      return ARMOR_SLOT_ORDER.map((slotId, index) => ({
        slotId,
        rect: slotRect(startX + index * (layout.slot + 6), y, layout.slot, layout.slot),
      }));
    }

    const x = layout.panel.x + 332;
    const startY = layout.panel.y + 96;
    return ARMOR_SLOT_ORDER.map((slotId, index) => ({
      slotId,
      rect: slotRect(x, startY + index * (Game.graphics?.enabled ? 52 : 58), 48, 48),
    }));
  }

  function canMergeInto(slot, stack) {
    if (isSlotEmpty(slot) || isSlotEmpty(stack)) return false;
    return (
      slot.id === stack.id &&
      getItemStackLimit(slot.id) > 1 &&
      (slot.durability ?? null) === (stack.durability ?? null) &&
      slot.count < getItemStackLimit(slot.id)
    );
  }

  function takeHalf(slot, cursor) {
    const taken = Math.ceil(slot.count / 2);
    copySlot(cursor, createItemStack(slot.id, taken, slot.durability));
    slot.count -= taken;
    normalizeSlot(slot);
  }

  function placeOne(cursor, slot) {
    if (isSlotEmpty(cursor)) return;
    if (isSlotEmpty(slot)) {
      copySlot(slot, createItemStack(cursor.id, 1, cursor.durability));
      cursor.count -= 1;
      normalizeSlot(cursor);
      return;
    }

    if (canMergeInto(slot, cursor)) {
      slot.count += 1;
      cursor.count -= 1;
      normalizeSlot(slot);
      normalizeSlot(cursor);
    }
  }

  function handleLeftClick(cursor, slot) {
    if (isSlotEmpty(cursor)) {
      if (!isSlotEmpty(slot)) {
        copySlot(cursor, slot);
        clearSlot(slot);
      }
      return;
    }

    if (isSlotEmpty(slot)) {
      copySlot(slot, cursor);
      clearSlot(cursor);
      return;
    }

    if (canMergeInto(slot, cursor)) {
      const limit = getItemStackLimit(slot.id);
      const moved = Math.min(limit - slot.count, cursor.count);
      slot.count += moved;
      cursor.count -= moved;
      normalizeSlot(slot);
      normalizeSlot(cursor);
      return;
    }

    const temp = cloneSlot(slot);
    copySlot(slot, cursor);
    copySlot(cursor, temp);
  }

  function handleRightClick(cursor, slot) {
    if (isSlotEmpty(cursor)) {
      if (!isSlotEmpty(slot)) takeHalf(slot, cursor);
      return;
    }
    placeOne(cursor, slot);
  }

  function handleSlotClick(crafting, slot, button) {
    if (button === 2) handleRightClick(crafting.cursor, slot);
    else handleLeftClick(crafting.cursor, slot);
  }

  function canPlaceArmor(cursor, armorSlotId) {
    return isSlotEmpty(cursor) || (isArmor(cursor.id) && getArmorSlot(cursor.id) === armorSlotId);
  }

  function handleArmorSlotClick(crafting, slot, button, armorSlotId) {
    if (!canPlaceArmor(crafting.cursor, armorSlotId)) return;
    handleSlotClick(crafting, slot, button);
  }

  function consumeCraftIngredients(crafting) {
    for (const slot of crafting.grid) {
      if (!isSlotEmpty(slot)) {
        slot.count -= 1;
        normalizeSlot(slot);
      }
    }
  }

  function canCursorTakeResult(cursor, stack) {
    if (isSlotEmpty(cursor)) return true;
    return canMergeInto(cursor, stack) && cursor.count + stack.count <= getItemStackLimit(cursor.id);
  }

  function handleResultClick(state) {
    const crafting = ensureCraftingState(state);
    if (!crafting.result) return;

    const resultStack = createItemStack(
      crafting.result.result.id,
      crafting.result.result.count,
      crafting.result.result.durability
    );

    if (Game.winter?.unpack(resultStack.id) && isCreativeMode(state)) {
      resultStack.id=Game.winter.wrap(crafting.grid[4],0,true);
    }
    if (!canCursorTakeResult(crafting.cursor, resultStack)) return;

    if (isSlotEmpty(crafting.cursor)) copySlot(crafting.cursor, resultStack);
    else crafting.cursor.count += resultStack.count;

    normalizeSlot(crafting.cursor);
    if (Game.winter?.unpack(resultStack.id)) {
      clearSlot(crafting.grid[4]);
      Game.winter.unlock(state,'wrap');
    }
    if (resultStack.id === Game.items.ITEM.FIREWORK) {
      const jar=Game.items.ITEM.GLASS_JAR, p=state.player;
      if (!Game.inventory.addToInventory(state,jar,1))
        state.foods.push({x:p.x,y:p.y,w:10,h:10,itemId:jar,amount:1,t:0,layer:p.layer||1});
      Game.wildlife.initialize(state);
      state.wildlife.push({...Game.wildlife.create('firefly',p.x,p.y-4),layer:p.layer||1});
    }
    consumeCraftIngredients(crafting);
    if (Game.achievementsSystem) Game.achievementsSystem.recordCraft(state, resultStack.id);
    updateCraftingResult(state);
  }

  function handleOutputOnlyClick(crafting, slot, button) {
    const cursor = crafting.cursor;
    if (button === 2) {
      if (isSlotEmpty(cursor) && !isSlotEmpty(slot)) takeHalf(slot, cursor);
      return;
    }

    if (isSlotEmpty(cursor)) {
      if (!isSlotEmpty(slot)) {
        copySlot(cursor, slot);
        clearSlot(slot);
      }
      return;
    }

    if (canMergeInto(cursor, slot) && cursor.count + slot.count <= getItemStackLimit(cursor.id)) {
      cursor.count += slot.count;
      clearSlot(slot);
      normalizeSlot(cursor);
    }
  }

  function getCreativeTargetSlots(state) {
    const selected = state.player.hotbar[state.player.selectedSlot];
    const rest = getStorageSlots(state).filter((slot) => slot !== selected);
    return [selected, ...rest];
  }

  function giveCreativeEntry(state, entry, button) {
    const crafting = ensureCraftingState(state);
    if (button === 2) {
      copySlot(crafting.cursor, entry);
      return;
    }

    const leftover = addItemStackToSlots(getCreativeTargetSlots(state), cloneSlot(entry));
    if (!isSlotEmpty(leftover)) copySlot(crafting.cursor, leftover);
  }

  function getCreativePagination(layout, totalEntries) {
    const cols = layout.mobile ? 6 : 8;
    const cell = layout.mobile ? 34 : 44;
    const gap = layout.mobile ? 6 : 8;
    const rows = Math.max(1, Math.floor((layout.creative.area.h - 56) / (cell + gap)));
    const pageSize = cols * rows;
    const pageCount = Math.max(1, Math.ceil(totalEntries / pageSize));
    return { cols, cell, gap, rows, pageSize, pageCount };
  }

  function getSpawnEggPagination(layout, totalEntries) {
    const cols = layout.mobile ? 6 : 8;
    const cell = layout.mobile ? 34 : 44;
    const gap = layout.mobile ? 6 : 8;
    const rows = Math.max(1, Math.floor((layout.spawnEggs.area.h - 56) / (cell + gap)));
    const pageSize = cols * rows;
    const pageCount = Math.max(1, Math.ceil(totalEntries / pageSize));
    return { cols, cell, gap, rows, pageSize, pageCount };
  }

  function getAchievementPagination(layout, totalEntries) {
    const rowHeight = layout.mobile ? 54 : 62;
    const pageSize = Math.max(1, Math.floor((layout.achievements.area.h - 54) / rowHeight));
    const pageCount = Math.max(1, Math.ceil(totalEntries / pageSize));
    return { rowHeight, pageSize, pageCount };
  }

  function getRecipeBookEntries() {
    const smelting = Game.furnaceSystem.getSmeltRecipes().map(([input, result]) => {
      const id = /^\d+$/.test(input) ? Number(input) : input;
      return { name: Game.items.getItemDefinition(result.id).label, pattern: [[id]], result, smelting: true };
    });
    const lantern = Game.carving ? [{
      name: 'Тыква-фонарь (любой рисунок)',
      pattern: [[Game.carving.createItemId(Game.carving.presets.smile), Game.blocks.BLOCK.TORCH]],
      result: { id: Game.carving.createItemId(Game.carving.presets.smile, true), count: 1 },
    }] : [];
    const paper = Game.items.ITEM.PAPER;
    const gift = {name:'Подарок (стопка в центре)',pattern:[[paper,paper,paper],[paper,Game.items.ITEM.COAL,paper],[paper,paper,paper]],result:{id:Game.blocks.BLOCK.WRAPPED,count:1}};
    return [...Game.craftingRecipes.RECIPES, gift, ...lantern, ...smelting];
  }

  function getRecipePagination(layout, totalEntries) {
    const area = layout.recipeBook.area;
    const gap = 10;
    const cols = Math.max(1, Math.floor((area.w - 24 + gap) / 250));
    const cardW = (area.w - 24 - (cols - 1) * gap) / cols;
    const cardH = 120;
    const rows = Math.max(1, Math.floor((area.h - 54 + gap) / (cardH + gap)));
    const pageSize = cols * rows;
    return { cols, gap, cardW, cardH, pageSize, pageCount: Math.max(1, Math.ceil(totalEntries / pageSize)) };
  }

  function tradeRows(layout, offers) {
    const p = layout.trade.panel;
    const step = Math.min(40, Math.floor((p.h-62)/offers.length));
    return offers.map((_,i) => slotRect(p.x+8,p.y+46+i*step,p.w-16,step-(step<28 ? 2 : 4)));
  }

  function handleCraftingPointer(state, input, canvas) {
    const crafting = ensureCraftingState(state);
    const armor = ensureArmorSlots(state.player);
    if (!crafting.open || !input.mouse.justPressed) return false;

    const layout = getCraftingLayout(canvas, state);
    const { x, y, button } = input.mouse;
    const activeChest = getActiveChest(state);
    const trader = getActiveTrader(state) || getActiveHumanTrader(state);
    const activeFurnace = layout.mobile && (activeChest || trader) ? null : getNearestFurnace(state, 5);
    const showGrid = !(layout.mobile && !layout.side && trader);
    const creative = isCreativeMode(state);

    if (contains(layout.tabs.craft, x, y)) {
      crafting.tab = 'craft';
      input.mouse.justPressed = false;
      return true;
    }

    if (creative && contains(layout.tabs.creative, x, y)) {
      crafting.tab = 'creative';
      crafting.creativePage = 0;
      input.mouse.justPressed = false;
      return true;
    }

    if (creative && contains(layout.tabs.spawn_eggs, x, y)) {
      crafting.tab = 'spawn_eggs';
      crafting.spawnEggPage = 0;
      input.mouse.justPressed = false;
      return true;
    }

    if (contains(layout.tabs.recipes, x, y)) {
      crafting.tab = 'recipes';
      crafting.recipesPage = 0;
      input.mouse.justPressed = false;
      return true;
    }

    if (contains(layout.tabs.achievements, x, y)) {
      crafting.tab = 'achievements';
      crafting.achievementsPage = 0;
      input.mouse.justPressed = false;
      return true;
    }

    if (creative && crafting.tab === 'creative') {
      const entries = getCreativeEntries();
      const pagination = getCreativePagination(layout, entries.length);
      const { cols, cell, gap, pageSize, pageCount } = pagination;
      crafting.creativePage = Math.max(0, Math.min(crafting.creativePage || 0, pageCount - 1));
      if (contains(layout.creativeNav.prev, x, y)) {
        crafting.creativePage = (crafting.creativePage - 1 + pageCount) % pageCount;
        input.mouse.justPressed = false;
        return true;
      }
      if (contains(layout.creativeNav.next, x, y)) {
        crafting.creativePage = (crafting.creativePage + 1) % pageCount;
        input.mouse.justPressed = false;
        return true;
      }
      const startX = layout.creative.area.x + 12;
      const startY = layout.creative.area.y + 48;
      const pageStart = crafting.creativePage * pageSize;
      const pageEnd = Math.min(entries.length, pageStart + pageSize);
      for (let i = pageStart; i < pageEnd; i += 1) {
        const localIndex = i - pageStart;
        const col = localIndex % cols;
        const row = Math.floor(localIndex / cols);
        const rect = slotRect(startX + col * (cell + gap), startY + row * (cell + gap), cell);
        if (!contains(rect, x, y)) continue;
        giveCreativeEntry(state, entries[i], button);
        input.mouse.justPressed = false;
        return true;
      }
    }

    if (creative && crafting.tab === 'spawn_eggs') {
      const entries = getSpawnEggCreativeEntries(state);
      const pagination = getSpawnEggPagination(layout, entries.length);
      const { cols, cell, gap, pageSize, pageCount } = pagination;
      crafting.spawnEggPage = Math.max(0, Math.min(crafting.spawnEggPage || 0, pageCount - 1));
      if (contains(layout.creativeNav.prev, x, y)) {
        crafting.spawnEggPage = (crafting.spawnEggPage - 1 + pageCount) % pageCount;
        input.mouse.justPressed = false;
        return true;
      }
      if (contains(layout.creativeNav.next, x, y)) {
        crafting.spawnEggPage = (crafting.spawnEggPage + 1) % pageCount;
        input.mouse.justPressed = false;
        return true;
      }
      const startX = layout.spawnEggs.area.x + 12;
      const startY = layout.spawnEggs.area.y + 48;
      const pageStart = crafting.spawnEggPage * pageSize;
      const pageEnd = Math.min(entries.length, pageStart + pageSize);
      for (let i = pageStart; i < pageEnd; i += 1) {
        const localIndex = i - pageStart;
        const col = localIndex % cols;
        const row = Math.floor(localIndex / cols);
        const rect = slotRect(startX + col * (cell + gap), startY + row * (cell + gap), cell);
        if (!contains(rect, x, y)) continue;
        giveCreativeEntry(state, entries[i], button);
        input.mouse.justPressed = false;
        return true;
      }
    }

    if (crafting.tab === 'achievements') {
      const groups = Game.achievementsSystem ? Game.achievementsSystem.getGroupedAchievements() : [];
      const entries = groups.flatMap((group) => group.items.map((achievement) => ({ group: group.title, achievement })));
      const pagination = getAchievementPagination(layout, entries.length);
      crafting.achievementsPage = Math.max(0, Math.min(crafting.achievementsPage || 0, pagination.pageCount - 1));
      if (contains(layout.achievementsNav.prev, x, y) && crafting.achievementsPage > 0) {
        crafting.achievementsPage -= 1;
        input.mouse.justPressed = false;
        return true;
      }
      if (contains(layout.achievementsNav.next, x, y) && crafting.achievementsPage < pagination.pageCount - 1) {
        crafting.achievementsPage += 1;
        input.mouse.justPressed = false;
        return true;
      }
    }

    if (crafting.tab === 'recipes') {
      const { pageCount } = getRecipePagination(layout, getRecipeBookEntries().length);
      crafting.recipesPage = Math.max(0, Math.min(crafting.recipesPage || 0, pageCount - 1));
      if (contains(layout.recipeBookNav.prev, x, y) && crafting.recipesPage > 0) crafting.recipesPage -= 1;
      if (contains(layout.recipeBookNav.next, x, y) && crafting.recipesPage < pageCount - 1) crafting.recipesPage += 1;
    }

    if (crafting.tab !== 'craft') {
      if (layout.mobile && !contains(layout.panel, x, y)) {
        closeCrafting(state);
        input.mouse.justPressed = false;
        return true;
      }
      input.mouse.justPressed = false;
      return true;
    }

    for (let i = 0; showGrid && i < layout.grid.length; i += 1) {
      if (contains(layout.grid[i], x, y)) {
        handleSlotClick(crafting, crafting.grid[i], button);
        updateCraftingResult(state);
        input.mouse.justPressed = false;
        return true;
      }
    }

    for (let i = 0; i < layout.inventory.length; i += 1) {
      if (contains(layout.inventory[i], x, y)) {
        handleSlotClick(crafting, state.player.inventory[i], button);
        updateCraftingResult(state);
        input.mouse.justPressed = false;
        return true;
      }
    }

    for (let i = 0; i < layout.hotbar.length; i += 1) {
      if (contains(layout.hotbar[i], x, y)) {
        handleSlotClick(crafting, state.player.hotbar[i], button);
        updateCraftingResult(state);
        input.mouse.justPressed = false;
        return true;
      }
    }

    const armorRects = getArmorSlotRects(layout);
    for (const entry of armorRects) {
      if (!contains(entry.rect, x, y)) continue;
      handleArmorSlotClick(crafting, armor[entry.slotId], button, entry.slotId);
      updateCraftingResult(state);
      input.mouse.justPressed = false;
      return true;
    }

    if (showGrid && contains(layout.result, x, y)) {
      handleResultClick(state);
      input.mouse.justPressed = false;
      return true;
    }

    if (activeFurnace) {
      const furnace = activeFurnace.furnace;
      if (contains(layout.furnace.input, x, y)) {
        handleSlotClick(crafting, furnace.input, button);
        input.mouse.justPressed = false;
        return true;
      }
      if (contains(layout.furnace.fuel, x, y)) {
        handleSlotClick(crafting, furnace.fuel, button);
        input.mouse.justPressed = false;
        return true;
      }
      if (contains(layout.furnace.output, x, y)) {
        handleOutputOnlyClick(crafting, furnace.output, button);
        input.mouse.justPressed = false;
        return true;
      }
    }

    if (activeChest) {
      const chestRects = getChestSlotRects(layout);
      const beforeCount = activeChest.chest.slots.reduce((sum, slot) => sum + (slot && slot.count ? slot.count : 0), 0);
      for (let i = 0; i < chestRects.length; i += 1) {
        if (!contains(chestRects[i], x, y)) continue;
        handleSlotClick(crafting, activeChest.chest.slots[i], button);
        const afterCount = activeChest.chest.slots.reduce((sum, slot) => sum + (slot && slot.count ? slot.count : 0), 0);
        if (afterCount < beforeCount) onChestLootTaken(state, activeChest.chest.ownerSettlementId);
        checkFireShrineActivation(state, activeChest.tx, activeChest.ty);
        input.mouse.justPressed = false;
        return true;
      }
    }

    if (trader) {
      const offers = getTraderOffers(trader);
      const rows = tradeRows(layout,offers);
      for (let i = 0; i < offers.length; i += 1) {
        if (!contains(rows[i], x, y)) continue;
        const offer = offers[i];
        const sale = offer.rewardId === Game.items.ITEM.COIN;
        const affordable = Game.tradeSystem.canAfford(state, offer);
        const traded = performTrade(state, trader, offer.id);
        crafting.tradeStatus = traded ? (sale ? 'Получена 1 монета' : 'Получено: ' + offer.label)
          : !affordable ? (sale ? 'Не хватает товара' : 'Недостаточно монет')
          : offer.sheepCount ? 'Нет места для овец' : 'Нет места в инвентаре';
        if (traded && Game.speechSystem && Game.speechSystem.recordTrade) Game.speechSystem.recordTrade(state, trader);
        input.mouse.justPressed = false;
        return true;
      }
    }

    if (layout.mobile && !contains(layout.panel, x, y)) {
      closeCrafting(state);
      input.mouse.justPressed = false;
      return true;
    }

    input.mouse.justPressed = false;
    return true;
  }

  Game.crafting = {
    ensureCraftingState,
    updateCraftingResult,
    openCrafting,
    openChest,
    openTrade,
    closeCrafting,
    toggleCrafting,
    getCraftingLayout,
    tradeRows,
    getActiveChest,
    getActiveTrader,
    getActiveHumanTrader,
    openHumanTrade,
    handleCraftingPointer,
    getArmorSlotRects,
    getCreativePagination,
    getSpawnEggPagination,
    getAchievementPagination,
    getRecipePagination,
    getRecipeBookEntries,
  };
})();
