(() => {
  const Game = window.MC2D;
  const { TILE, WORLD_H } = Game.constants;
  const { BLOCK } = Game.blocks;
  const { getBlock, setBlock, liquid, blockSolid } = Game.world;
  const BURNABLE = new Set([BLOCK.WOOD, BLOCK.SPRUCE_WOOD, BLOCK.LEAF, BLOCK.SPRUCE_LEAF, BLOCK.PLANK]);

  function igniteNeighbors(state, tx, ty) {
    const neighbors = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [dx, dy] of neighbors) {
      const nx = tx + dx;
      const ny = ty + dy;
      if (BURNABLE.has(getBlock(state, nx, ny))) setBlock(state, nx, ny, BLOCK.AIR);
    }
  }

  function hasNearbyFriendshipAmulet(state, tx, ty, radius = 6) {
    for (let yy = ty - radius; yy <= ty + radius; yy += 1) {
      for (let xx = tx - radius; xx <= tx + radius; xx += 1) {
        if (getBlock(state, xx, yy) !== BLOCK.FRIENDSHIP_AMULET) continue;
        if (Math.hypot(xx - tx, yy - ty) <= radius) return true;
      }
    }
    return false;
  }

  function createFriendshipOre(state, x0, y0, x1, y1) {
    setBlock(state, x0, y0, BLOCK.FRIENDSHIP_ORE);
    setBlock(state, x1, y1, BLOCK.FRIENDSHIP_ORE);
    if (Game.achievementsSystem) Game.achievementsSystem.recordEvent(state, 'create_friendship_ore');
  }

  function reactFluidsAt(state, tx, ty) {
    const id = getBlock(state, tx, ty);
    if (!liquid(id)) return;

    const neighbors = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [dx, dy] of neighbors) {
      const other = getBlock(state, tx + dx, ty + dy);
      if ((id === BLOCK.WATER && other === BLOCK.LAVA) || (id === BLOCK.LAVA && other === BLOCK.WATER)) {
        if (hasNearbyFriendshipAmulet(state, tx, ty) || hasNearbyFriendshipAmulet(state, tx + dx, ty + dy)) createFriendshipOre(state, tx, ty, tx + dx, ty + dy);
        else {
          setBlock(state, tx, ty, BLOCK.STONE);
          setBlock(state, tx + dx, ty + dy, BLOCK.STONE);
        }
        return;
      }
    }

    if (id === BLOCK.LAVA) igniteNeighbors(state, tx, ty);
  }

  // Only flowing tiles have metadata. Unmarked liquids (including old saves) are sources.
  const lavaPhase = new WeakMap();
  function updateFluids(state) {
    const flows = state.fluidFlows ||= {};
    const layer = state._interactionLayer || 1;
    const phase = lavaPhase.get(state.world) || {};
    phase[layer] = !phase[layer];
    lavaPhase.set(state.world, phase);
    const moves = new Map();
    const drying = [];
    const playerTx = Math.floor((state.player.x + state.player.w / 2) / TILE);
    const playerTy = Math.floor((state.player.y + state.player.h / 2) / TILE);
    const minX = Math.max(1, playerTx - 56);
    const maxX = Math.min(Game.constants.WORLD_W - 2, playerTx + 56);
    const minY = Math.max(1, playerTy - 42);
    const maxY = Math.min(WORLD_H - 2, playerTy + 42);

    function offer(x, y, id, distance, dx, dy) {
      const key = `${x},${y}`;
      if (x < 1 || x >= Game.constants.WORLD_W - 1 || y >= WORLD_H - 1) return;
      const target = state.world[y][x];
      if (target !== BLOCK.AIR && !(target === id && flows[key] && getBlock(state, x, y) === id)) return;
      if (!moves.has(key) || moves.get(key).distance > distance) {
        moves.set(key, { x, y, id, distance, dx, dy });
      }
    }

    // A receding stream may still be visible, but its tip must stop advancing.
    function hasSource(x, y, id, remaining) {
      while (remaining-- > 0 && getBlock(state, x, y) === id) {
        const flow = flows[`${x},${y}`];
        if (!flow) return true;
        x -= flow.dx;
        y -= flow.dy;
      }
      return false;
    }

    // Read one generation before writing the next. Distances can only increase
    // along a path, so disconnected streams cannot sustain each other.
    for (let y = maxY; y >= minY; y--) {
      for (let x = minX; x <= maxX; x++) {
        const id = state.world[y][x];
        if (!liquid(id) || getBlock(state, x, y) !== id) continue;
        reactFluidsAt(state, x, y);
        if (state.world[y][x] !== id || (id === BLOCK.LAVA && !phase[layer])) continue;
        const key = `${x},${y}`;
        const flow = flows[key];
        if (flow) {
          const px = x - flow.dx, py = y - flow.dy;
          // A parent just beyond the simulation boundary is frozen, not absent.
          if (px >= minX && px <= maxX && py >= minY && py <= maxY) drying.push({ x, y, id, key });
          if (getBlock(state, px, py) !== id || (flows[`${px},${py}`]?.distance || 0) >= flow.distance) continue;
        }
        const distance = (flow?.distance || 0) + 1;
        if (distance > (id === BLOCK.WATER ? 5 : 3)) continue;
        const below = getBlock(state, x, y + 1);
        if (below === BLOCK.AIR || (below === id && flows[`${x},${y+1}`]?.dy)) {
          offer(x, y + 1, id, distance, 0, 1);
        } else if (blockSolid(below) || liquid(below)) {
          offer(x - 1, y, id, distance, -1, 0);
          offer(x + 1, y, id, distance, 1, 0);
        }
      }
    }

    for (const { x, y, id, key } of drying) {
      if (!moves.has(key) && getBlock(state, x, y) === id) setBlock(state, x, y, BLOCK.AIR);
    }
    for (const [key, { x, y, id, distance, dx, dy }] of moves) {
      if (getBlock(state, x - dx, y - dy) !== id) continue;
      const fresh = state.world[y][x] === BLOCK.AIR;
      if (fresh) {
        if (!hasSource(x - dx, y - dy, id, distance)) continue;
        if (!setBlock(state, x, y, id)) continue;
      } else if (state.world[y][x] !== id || !flows[key]) continue;
      flows[key] = { distance, dx, dy };
      if (fresh) reactFluidsAt(state, x, y);
    }
  }

  Game.fluids = { reactFluidsAt, updateFluids };
})();
