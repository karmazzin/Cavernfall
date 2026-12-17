(() => {
  const Game = window.MC2D;
  const { TILE } = Game.constants;
  const { BLOCK } = Game.blocks;
  const { getBlock } = Game.world;

  function ensureMobState(mob) {
    if (mob.breath == null) mob.breath = 3.5;
    if (mob.inWater == null) mob.inWater = false;
    if (mob.underwater == null) mob.underwater = false;
    if (mob.lavaDamageTimer == null) mob.lavaDamageTimer = 0;
  }

  function getMobBlocks(state, mob) {
    const centerTx = Math.floor((mob.x + mob.w / 2) / TILE);
    const centerTy = Math.floor((mob.y + mob.h / 2) / TILE);
    const headTy = Math.floor((mob.y + 2) / TILE);
    const feetTy = Math.floor((mob.y + mob.h - 2) / TILE);
    return {
      centerTx,
      centerTy,
      headTy,
      feetTy,
      blockCenter: getBlock(state, centerTx, centerTy),
      blockHead: getBlock(state, centerTx, headTy),
      blockFeet: getBlock(state, centerTx, feetTy),
    };
  }

  function updateMobMediumState(state, mob) {
    ensureMobState(mob);
    const info = getMobBlocks(state, mob);
    mob.inWater = info.blockCenter === BLOCK.WATER || info.blockHead === BLOCK.WATER || info.blockFeet === BLOCK.WATER;
    mob.underwater = info.blockCenter === BLOCK.WATER && info.blockHead === BLOCK.WATER;
    return info;
  }

  function getWaterEscapeDir(state, mob, fallbackDir = 1) {
    const centerTx = Math.floor((mob.x + mob.w / 2) / TILE);
    const headTy = Math.floor((mob.y + 2) / TILE);
    const bodyTy = Math.floor((mob.y + mob.h / 2) / TILE);

    for (let step = 1; step <= 4; step += 1) {
      const rightHead = getBlock(state, centerTx + step, headTy);
      const rightBody = getBlock(state, centerTx + step, bodyTy);
      if (rightHead !== BLOCK.WATER && rightBody !== BLOCK.WATER) return 1;

      const leftHead = getBlock(state, centerTx - step, headTy);
      const leftBody = getBlock(state, centerTx - step, bodyTy);
      if (leftHead !== BLOCK.WATER && leftBody !== BLOCK.WATER) return -1;
    }

    return fallbackDir || 1;
  }

  function applyMobEnvironmentDamage(state, mob, dt, wasOnGround, preMoveVy) {
    const info = updateMobMediumState(state, mob);

    if (!wasOnGround && mob.onGround && !mob.inWater && preMoveVy > 700) {
      const damage = Math.ceil((preMoveVy - 700) / 220);
      if (damage > 0) mob.hp -= damage;
    }

    if (info.blockFeet === BLOCK.LAVA || info.blockCenter === BLOCK.LAVA || info.blockHead === BLOCK.LAVA) {
      mob.hp -= dt * 2;
      mob.lavaDamageTimer = 0.35;
    } else if (mob.lavaDamageTimer > 0) {
      mob.lavaDamageTimer = Math.max(0, mob.lavaDamageTimer - dt);
    }

    if (mob.underwater && !mob.pirate) {
      mob.breath -= dt;
      if (mob.breath <= 0) mob.hp -= dt * 1.4;
    } else {
      mob.breath = 3.5;
    }
  }

  // Graphs are static between world generation and load. Keep the index
  // outside the save and rebuild when a graph or either array is replaced.
  const routes = new WeakMap();
  function navigation(graph) {
    const { nodes, edges } = graph;
    const cached = routes.get(graph);
    if (cached?.nodes === nodes && cached?.edges === edges &&
        cached.nodeCount === nodes.length && cached.edgeCount === edges.length) return cached;
    const byId = new Map(nodes.map(node => [node.id, node]));
    const settlements = new Map();
    for (const node of nodes) {
      if (!settlements.has(node.settlementId)) settlements.set(node.settlementId,[]);
      settlements.get(node.settlementId).push(node);
    }
    const outgoing = new Map();
    for (const edge of edges) {
      if (!outgoing.has(edge.from)) outgoing.set(edge.from, []);
      outgoing.get(edge.from).push(edge);
    }
    const index = { nodes, edges, nodeCount: nodes.length, edgeCount: edges.length, byId, outgoing, settlements };
    routes.set(graph, index);
    return index;
  }

  function settlementPath(graph, settlementId, fromId, toId) {
    if (!fromId || !toId) return [];
    if (fromId === toId) return [fromId];
    const { byId, outgoing } = navigation(graph);
    const queue = [fromId];
    const prev = new Map([[fromId,null]]);
    for (let i=0; i<queue.length; i++) {
      const current = queue[i];
      for (const {to} of outgoing.get(current) || []) {
        if (prev.has(to) || byId.get(to)?.settlementId !== settlementId) continue;
        prev.set(to,current);
        if (to === toId) {
          const path = [];
          for (let id=to; id; id=prev.get(id)) path.push(id);
          return path.reverse();
        }
        queue.push(to);
      }
    }
    return [];
  }

  // Pause the route, but keep environmental damage and death handling active.
  function pauseTrader(state, mob, dt) {
    mob.vx = 0;
    mob.vy = 0;
    applyMobEnvironmentDamage(state, mob, dt, mob.onGround, 0);
  }

  Game.mobUtils = {
    pauseTrader,
    navigation,
    settlementPath,
    ensureMobState,
    updateMobMediumState,
    getWaterEscapeDir,
    applyMobEnvironmentDamage,
  };
})();
