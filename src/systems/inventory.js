(() => {
  const Game = window.MC2D;
  const { clamp } = Game.math;
  const { getItemDefinition, isPlaceableItem, getPlacedBlockId, isTool, getMaxDurability, getFoodRestore } = Game.items;

  function createSlot(id = null, count = 0, durability = null) {
    if (id === Game.blocks.BLOCK.STALAGMITE) id = Game.blocks.BLOCK.STALACTITE;
    return { id, count, durability };
  }

  function isSlotEmpty(slot) {
    return !slot || slot.id == null || slot.count <= 0;
  }

  function normalizeSlot(slot) {
    if (!slot) return createSlot();
    if (slot.id === Game.blocks.BLOCK.STALAGMITE) slot.id = Game.blocks.BLOCK.STALACTITE;
    if (slot.id == null || slot.count <= 0) {
      slot.id = null;
      slot.count = 0;
      slot.durability = null;
      return slot;
    }

    const maxDurability = getMaxDurability(slot.id);
    if (maxDurability > 0) {
      slot.count = 1;
      slot.durability = slot.durability == null ? maxDurability : clamp(slot.durability, 0, maxDurability);
      if (slot.durability <= 0) {
        slot.id = null;
        slot.count = 0;
        slot.durability = null;
      }
    } else {
      slot.durability = null;
    }

    return slot;
  }

  function cloneSlot(slot) {
    if (!slot) return createSlot();
    return createSlot(slot.id ?? null, slot.count ?? 0, slot.durability ?? null);
  }

  function copySlot(target, source) {
    if (!target) return;
    if (!source || source.id == null || source.count <= 0) {
      target.id = null;
      target.count = 0;
      target.durability = null;
      return;
    }
    target.id = source.id;
    target.count = source.count;
    target.durability = source.durability ?? null;
    normalizeSlot(target);
  }

  function getItemStackLimit(itemId) {
    const def = getItemDefinition(itemId);
    return def ? def.stackLimit : Game.constants.STACK_LIMIT;
  }

  function sameStackableItem(slot, itemId, durability = null) {
    return (
      !isSlotEmpty(slot) &&
      slot.id === itemId &&
      getItemStackLimit(itemId) > 1 &&
      (slot.durability ?? null) === (durability ?? null)
    );
  }

  function createItemStack(itemId, count = 1, durability = null) {
    const maxDurability = getMaxDurability(itemId);
    return normalizeSlot(createSlot(itemId, count, maxDurability > 0 ? (durability ?? maxDurability) : null));
  }

  function getStorageSlots(state) {
    return [...state.player.hotbar, ...state.player.inventory];
  }

  function dropOnDeath(state) {
    if (state.worldMeta.mode !== 'survival' || Game.horror.isWorld(state)) return;
    const p = state.player;
    const slots = [...getStorageSlots(state), ...Object.values(p.armor), ...state.crafting.grid, state.crafting.cursor];
    for (const slot of slots) {
      if (isSlotEmpty(slot)) continue;
      state.foods.push({
        x: p.x + p.w / 2 - 5, y: p.y + p.h - 10, w: 10, h: 10, t: 0,
        itemId: slot.id, amount: slot.count, durability: slot.durability,
        deathDrop: true, pickupDelay: 1.5,
      });
      removeFromSlot(slot, slot.count);
    }
    state.crafting.result = null;
  }

  function countItem(state, itemId) {
    let total = 0;
    for (const slot of getStorageSlots(state)) {
      if (!isSlotEmpty(slot) && slot.id === itemId) total += slot.count;
    }
    return total;
  }

  function findConsumableSlot(state) {
    const selected = state.player.hotbar[state.player.selectedSlot];
    if (!isSlotEmpty(selected) && (selected.id === Game.items.ITEM.NIGHT_VISION || selected.id === Game.items.ITEM.COCONUT_MILK || getFoodRestore(selected.id) > 0)) return selected;

    for (const slot of state.player.hotbar) {
      if (!isSlotEmpty(slot) && getFoodRestore(slot.id) > 0) return slot;
    }
    for (const slot of state.player.inventory) {
      if (!isSlotEmpty(slot) && getFoodRestore(slot.id) > 0) return slot;
    }
    return null;
  }

  function eatFood(state) {
    const slot = findConsumableSlot(state);
    if (!slot) return false;
    if (slot.id === Game.items.ITEM.NIGHT_VISION) {
      removeFromSlot(slot, 1);
      state.player.nightVisionTimer = 300;
      return true;
    }
    if (slot.id === Game.items.ITEM.COCONUT_MILK) {
      const max = Game.combat.getMaxHealth(state);
      if (state.player.health >= max) return false;
      state.player.health = max;
      const half = Game.items.ITEM.COCONUT_HALF;
      if (slot.count === 1) slot.id = half;
      else {
        removeFromSlot(slot, 1);
        if (!addItem(state, half)) Game.animalsEntity.spawnFood(state, state.player.x, state.player.y, half);
      }
      return true;
    }
    const restore = getFoodRestore(slot.id);
    const peaceful = state.worldMeta?.mode === 'peaceful';
    if (peaceful && state.player.health >= Game.combat.getMaxHealth(state)) return false;
    if (slot.id===Game.items.ITEM.GINGER) Game.winter?.unlock(state,'cookie');
    if(slot.id===Game.items.ITEM.COCONUT_BUN)Game.achievementsSystem.unlockAchievement(state,'past_bun');
    const returnsStick = slot.id === Game.items.ITEM.TASTY_STICK;
    removeFromSlot(slot, 1);
    if (returnsStick && !addItem(state, Game.items.ITEM.STICK, 1)) {
      state.foods.push({ x: state.player.x, y: state.player.y, w: 12, h: 12, vx: 0, vy: 0, t: 0,
        itemId: Game.items.ITEM.STICK, amount: 1, durability: null, pickupDelay: 0.5 });
    }
    if (peaceful) {
      const healing = Math.max(1, Math.round(restore / 10));
      state.player.health = Math.min(Game.combat.getMaxHealth(state), state.player.health + healing);
    } else {
      state.player.satiety = clamp(state.player.satiety + restore, 0, 100);
    }
    return true;
  }

  function addItemStackToSlots(slots, stack) {
    const incoming = createItemStack(stack.id, stack.count, stack.durability);
    if (isSlotEmpty(incoming)) return createSlot();

    let left = incoming.count;
    const limit = getItemStackLimit(incoming.id);
    const maxDurability = getMaxDurability(incoming.id);

    if (limit > 1) {
      for (const slot of slots) {
        if (sameStackableItem(slot, incoming.id, incoming.durability) && slot.count < limit) {
          const canAdd = Math.min(limit - slot.count, left);
          slot.count += canAdd;
          left -= canAdd;
          if (left <= 0) return createSlot();
        }
      }
    }

    for (const slot of slots) {
      if (isSlotEmpty(slot)) {
        const canAdd = Math.min(limit, left);
        slot.id = incoming.id;
        slot.count = canAdd;
        slot.durability = maxDurability > 0 ? incoming.durability : null;
        normalizeSlot(slot);
        left -= canAdd;
        if (left <= 0) return createSlot();
      }
    }

    return createItemStack(incoming.id, left, incoming.durability);
  }

  function addItemToSlots(slots, itemId, amount = 1, durability = null) {
    return addItemStackToSlots(slots, createItemStack(itemId, amount, durability)).count;
  }

  function addItem(state, itemId, amount = 1, slots = getStorageSlots(state), durability = null) {
    const remainder = addItemStackToSlots(slots, createItemStack(itemId, amount, durability));
    if (remainder.count < amount) Game.christmas?.observeItem(state, itemId);
    return isSlotEmpty(remainder);
  }

  function addToInventory(state, itemId, amount = 1, durability = null) {
    return addItem(state, itemId, amount, getStorageSlots(state), durability);
  }

  function removeItem(state, itemId, amount = 1) {
    let left = amount;
    for (const slot of getStorageSlots(state)) {
      if (isSlotEmpty(slot) || slot.id !== itemId) continue;
      const take = Math.min(left, slot.count);
      slot.count -= take;
      normalizeSlot(slot);
      left -= take;
      if (left <= 0) return true;
    }
    return false;
  }

  function removeFromSlot(slot, amount = 1) {
    if (isSlotEmpty(slot)) return null;
    const removedId = slot.id;
    slot.count -= amount;
    normalizeSlot(slot);
    return removedId;
  }

  function consumeSelectedPlaceable(state) {
    const slot = state.player.hotbar[state.player.selectedSlot];
    if (isSlotEmpty(slot) || !isPlaceableItem(slot.id)) return null;

    const itemId = removeFromSlot(slot, 1);
    return getPlacedBlockId(itemId);
  }

  function selectedPlaceableId(state) {
    const slot = state.player.hotbar[state.player.selectedSlot];
    return !isSlotEmpty(slot) && isPlaceableItem(slot.id) ? getPlacedBlockId(slot.id) : null;
  }

  function selectedItemId(state) {
    const slot = state.player.hotbar[state.player.selectedSlot];
    return !isSlotEmpty(slot) ? slot.id : null;
  }

  function selectedToolId(state) {
    const slot = state.player.hotbar[state.player.selectedSlot];
    return !isSlotEmpty(slot) && isTool(slot.id) ? slot.id : null;
  }

  function selectedToolSlot(state) {
    const slot = state.player.hotbar[state.player.selectedSlot];
    return !isSlotEmpty(slot) && isTool(slot.id) ? slot : null;
  }

  function damageSlotTool(slot, amount = 1) {
    if (isSlotEmpty(slot)) return false;
    const maxDurability = getMaxDurability(slot.id);
    if (maxDurability <= 0) return false;
    slot.durability = (slot.durability ?? maxDurability) - amount;
    normalizeSlot(slot);
    return true;
  }

  Game.inventory = {
    createSlot,
    createItemStack,
    cloneSlot,
    copySlot,
    isSlotEmpty,
    normalizeSlot,
    getItemStackLimit,
    getStorageSlots, dropOnDeath,
    countItem,
    addItemStackToSlots,
    addItemToSlots,
    addItem,
    eatFood,
    addToInventory,
    removeItem,
    removeFromSlot,
    consumeSelectedPlaceable,
    selectedPlaceableId,
    selectedItemId,
    selectedToolId,
    selectedToolSlot,
    damageSlotTool,
  };
})();
