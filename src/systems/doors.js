(() => {
  const Game = window.MC2D;
  const { BLOCK } = Game.blocks;
  const { getBlock, setBlock } = Game.world;

  function doorKey(tx, ty) {
    return `${tx},${ty}`;
  }

  function ensureDoorMap(state) {
    if (!state.doors || typeof state.doors !== 'object') state.doors = {};
    return state.doors;
  }

  function ensureDoorAt(state, tx, ty, ownerSettlementId = null, tower = false) {
    const doors = ensureDoorMap(state);
    const key = doorKey(tx, ty);
    if (!doors[key]) doors[key] = { open: false, ownerSettlementId, tower: !!tower, baseX: tx, baseY: ty, upper: false, height: 1 };
    if (ownerSettlementId && !doors[key].ownerSettlementId) doors[key].ownerSettlementId = ownerSettlementId;
    if (tower) doors[key].tower = true;
    return doors[key];
  }

  function resolveDoorBase(state, tx, ty) {
    const doors = ensureDoorMap(state);
    const direct = doors[doorKey(tx, ty)];
    if (direct) return { tx: direct.baseX ?? tx, ty: direct.baseY ?? ty };
    const below = doors[doorKey(tx, ty + 1)];
    if (below && below.upper) return { tx: below.baseX ?? tx, ty: below.baseY ?? ty + 1 };
    const above = doors[doorKey(tx, ty - 1)];
    if (above && !above.upper && above.height === 2) return { tx: above.baseX ?? tx, ty: above.baseY ?? ty - 1 };
    return null;
  }

  function getDoorAt(state, tx, ty) {
    const doors = ensureDoorMap(state);
    return doors[doorKey(tx, ty)] || null;
  }

  function canPlaceDoor(state, tx, baseY, layer = 1) {
    const { WORLD_W, WORLD_H, TILE } = Game.constants;
    if (tx < 0 || tx >= WORLD_W || baseY < 1 || baseY + 1 >= WORLD_H) return false;
    for (const ty of [baseY, baseY - 1]) {
      // All layers share a cell: never overwrite a block on another layer.
      const id = state.world[ty][tx];
      if (id !== BLOCK.AIR && id !== BLOCK.WATER && id !== BLOCK.LAVA) return false;
      if (id !== BLOCK.AIR && Game.layers.at(state, tx, ty) !== layer) return false;
    }
    const support = getBlock(state, tx, baseY + 1, layer);
    if (!Game.world.blockSolid(support) || support === BLOCK.DOOR) return false;
    return layer !== (state.player.layer || 1) || !Game.math.aabb(
      tx * TILE, (baseY - 1) * TILE, TILE, TILE * 2,
      state.player.x, state.player.y, state.player.w, state.player.h
    );
  }

  function placeDoor(state, tx, baseY, options = {}) {
    const { ownerSettlementId = null, tower = false, open = false, height = 2, layer = state._interactionLayer || 1 } = options;
    const doors = ensureDoorMap(state);
    const parts = Math.max(1, height | 0);
    for (let i = 0; i < parts; i += 1) {
      const ty = baseY - i;
      setBlock(state, tx, ty, BLOCK.DOOR, layer);
      doors[doorKey(tx, ty)] = {
        open: !!open,
        ownerSettlementId,
        tower: !!tower,
        baseX: tx,
        baseY,
        upper: i > 0,
        height: parts,
      };
    }
    return doors[doorKey(tx, baseY)];
  }

  function setDoorOpen(state, tx, ty, open) {
    const base = resolveDoorBase(state, tx, ty);
    if (!base) return false;
    const doors = ensureDoorMap(state);
    const root = doors[doorKey(base.tx, base.ty)];
    if (!root) return false;
    for (let i = 0; i < (root.height || 1); i += 1) {
      const part = doors[doorKey(base.tx, base.ty - i)];
      if (part) part.open = !!open;
    }
    return true;
  }

  function toggleDoor(state, tx, ty) {
    const door = getDoorAt(state, tx, ty);
    return setDoorOpen(state, tx, ty, !(door && door.open));
  }

  function removeDoorAt(state, tx, ty) {
    const doors = ensureDoorMap(state);
    const base = resolveDoorBase(state, tx, ty);
    if (!base) return null;
    const root = doors[doorKey(base.tx, base.ty)] || null;
    if (!root) return null;
    // Clear metadata before blocks to keep block-change callbacks from detaching twice.
    const layer = Game.layers.at(state, base.tx, base.ty);
    for (let i = 0; i < (root.height || 1); i += 1) {
      delete doors[doorKey(base.tx, base.ty - i)];
    }
    for (let i = 0; i < (root.height || 1); i += 1) {
      if (getBlock(state, base.tx, base.ty - i, layer) === BLOCK.DOOR) setBlock(state, base.tx, base.ty - i, BLOCK.AIR, layer);
    }
    return root;
  }

  function onBlockChanged(state, tx, ty, previous, id, layer) {
    if (previous === id) return;
    const door = getDoorAt(state, tx, ty - 1);
    if (!door || door.upper || Game.layers.at(state, tx, ty - 1) !== layer) return;
    if (Game.world.blockSolid(id) && id !== BLOCK.DOOR) return;
    if (!removeDoorAt(state, tx, ty - 1)) return;
    const { TILE } = Game.constants;
    state.foods.push({ x: tx * TILE + 3, y: (ty - 1) * TILE, w: 10, h: 10,
      itemId: BLOCK.DOOR, amount: 1, t: 0, layer, pickupDelay: 0.4 });
  }

  function restoreDoors(state, saved) {
    const doors = {};
    state.doors = doors;
    // Recover pre-fix saves too, including player-placed doors without metadata.
    for (let y = state.world.length - 1; y >= 0; y -= 1) {
      for (let x = 0; x < state.world[y].length; x += 1) {
        if (state.world[y][x] !== BLOCK.DOOR || doors[doorKey(x, y)]) continue;
        const data = saved?.[doorKey(x, y)] || {};
        const upperData = saved?.[doorKey(x, y - 1)];
        const paired = state.world[y - 1]?.[x] === BLOCK.DOOR
          && Game.layers.at(state, x, y) === Game.layers.at(state, x, y - 1)
          && data.height !== 1 && (!upperData || upperData.upper !== false || !upperData.height);
        for (let i = 0; i < (paired ? 2 : 1); i += 1) {
          doors[doorKey(x, y - i)] = { open: !!data.open,
            ownerSettlementId: data.ownerSettlementId || null, tower: !!data.tower,
            baseX: x, baseY: y, upper: i > 0, height: paired ? 2 : 1 };
        }
      }
    }
    return doors;
  }

  Game.doorSystem = {
    doorKey,
    ensureDoorMap,
    ensureDoorAt,
    resolveDoorBase,
    getDoorAt,
    canPlaceDoor,
    placeDoor,
    setDoorOpen,
    toggleDoor,
    removeDoorAt,
    onBlockChanged,
    restoreDoors,
  };
})();
