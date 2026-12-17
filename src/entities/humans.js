(() => {
  const Game = window.MC2D;
  const { TILE, GRAVITY } = Game.constants;
  const { rand, aabb } = Game.math;
  const { moveEntity } = Game.physics;
  const { BLOCK } = Game.blocks;
  const { getBlock } = Game.world;
  const { phaseInfo } = Game.dayCycle;
  const { ensureMobState, updateMobMediumState, getWaterEscapeDir, applyMobEnvironmentDamage } = Game.mobUtils;
  const { setDoorOpen } = Game.doorSystem;

  const HUMAN_ROLE = {
    VILLAGER: 'villager',
    GUARD: 'guard',
  };

  const HUMAN_STATE = {
    IDLE: 'idle',
    ROAM: 'roam',
    WORK: 'work',
    FLEE: 'flee',
    GUARD: 'guard',
    FIGHT: 'fight',
    SLEEP: 'sleep',
  };

  const MAX_HUMANS = 60;
  const populationLimit = state => state.worldMeta?.worldType === 'infinite_village' ? Math.ceil(64*Game.constants.WORLD_W/840) : MAX_HUMANS;

  // Nested lookups during a tick share its already-normalized settlement data.
  // Outside the tick (combat, trade, loading), validation remains independent.
  const normalizedUpdates = new WeakSet();

  function ensureSettlements(state) {
    if (normalizedUpdates.has(state)) return;
    if (!state.humanSettlements || typeof state.humanSettlements !== 'object') {
      state.humanSettlements = { villages: [], nodes: [], edges: [] };
    }
    if (!Array.isArray(state.humanSettlements.villages)) state.humanSettlements.villages = [];
    if (!Array.isArray(state.humanSettlements.nodes)) state.humanSettlements.nodes = [];
    if (!Array.isArray(state.humanSettlements.edges)) state.humanSettlements.edges = [];
    for (const village of state.humanSettlements.villages) {
      if (!Number.isFinite(village.alertLevel)) village.alertLevel = 0;
      if (!Number.isFinite(village.alertTimer)) village.alertTimer = 0;
      if (!Array.isArray(village.houses)) village.houses = [];
      if (!Array.isArray(village.towers)) village.towers = [];
      if (!village.palette) village.palette = { body: '#75624f', accent: '#5477a7', hat: '#8f6a3f' };
    }
    for (const village of state.humanSettlements.villages) {
      for (const house of village.houses || []) {
        if (!Number.isFinite(house.respawnTimer)) house.respawnTimer = 0;
        if (house.residentId == null) house.residentId = null;
      }
    }
  }

  function getVillage(state, id) {
    ensureSettlements(state);
    return state.humanSettlements.villages.find((village) => village.id === id) || null;
  }

  function getNodeById(state, nodeId) {
    return Game.mobUtils.navigation(state.humanSettlements).byId.get(nodeId) || null;
  }

  function getNearestNode(state, settlementId, x, y, allowedKinds = null) {
    let best = null;
    let bestDist = Infinity;
    for (const node of state.humanSettlements.nodes) {
      if (node.settlementId !== settlementId) continue;
      if (allowedKinds && !allowedKinds.includes(node.kind)) continue;
      const dist = Math.abs(node.x - x) + Math.abs(node.y - y);
      if (dist < bestDist) {
        best = node;
        bestDist = dist;
      }
    }
    return best;
  }

  function edgeTypeBetween(state, fromId, toId) {
    const edge = Game.mobUtils.navigation(state.humanSettlements).outgoing.get(fromId)?.find(entry => entry.to === toId);
    return edge ? edge.type : 'walk';
  }

  function createHuman(house, village) {
    const human = {
      id: `${house.id}-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e5).toString(36)}`,
      villageId: village.id,
      homeId: house.id,
      x: house.spawnX * TILE + 2,
      y: (house.spawnY - 1) * TILE,
      w: 12,
      h: 22,
      vx: 0,
      vy: 0,
      hp: 4,
      onGround: false,
      dir: Math.random() < 0.5 ? -1 : 1,
      role: house.role,
      profession: house.profession,
      palette: village.palette,
      state: house.role === HUMAN_ROLE.GUARD ? HUMAN_STATE.GUARD : HUMAN_STATE.IDLE,
      stateTimer: rand(1.2, 2.8),
      route: [],
      routeIndex: 0,
      routeTargetId: house.nodeId,
      attackCd: 0,
      clickCd: 0,
      homeNodeId: house.nodeId,
      workNodeId: house.workNodeId || null,
      towerNodeId: house.towerNodeId || null,
      sleepBlockX: Number.isFinite(house.bedX) ? house.bedX * TILE : null,
      sleepBlockY: Number.isFinite(house.bedY) ? house.bedY * TILE : null,
      sleeping: false,
    };
    ensureMobState(human);
    return human;
  }

  function spawnResident(state, house, village) {
    if (state.humans.length >= populationLimit(state) || house.residentId) return false;
    const human = createHuman(house, village);
    house.residentId = human.id;
    state.humans.push(human);
    if(state.wildlife && !state.wildlife.some(e=>e.kind==='cat'&&e.villageId===village.id))
      state.wildlife.push({...Game.past.create('cat',human.x,human.y+human.h),ownerId:human.id,villageId:village.id});
    return true;
  }

  function assignRoute(state, human, destinationNode, nextState) {
    if (!destinationNode) return;
    const startNode = getNearestNode(
      state,
      human.villageId,
      Math.floor((human.x + human.w / 2) / TILE),
      Math.floor((human.y + human.h) / TILE),
      ['center', 'house', 'tower_base', 'tower_top', 'work']
    );
    const path = Game.mobUtils.settlementPath(state.humanSettlements, human.villageId, startNode ? startNode.id : destinationNode.id, destinationNode.id);
    human.route = path.length ? path : [destinationNode.id];
    human.harvested = false;
    human.routeIndex = 0;
    human.routeTargetId = destinationNode.id;
    human.state = nextState;
    human.stateTimer = nextState === HUMAN_STATE.WORK ? rand(6, 10) : rand(2.5, 5.2);
  }

  function nearestThreat(state, human) {
    let best = null;
    let bestDist = 150;
    for (const zombie of state.zombies) {
      const dist = Math.hypot(zombie.x - human.x, zombie.y - human.y);
      if (dist < bestDist) {
        best = zombie;
        bestDist = dist;
      }
    }
    for (const spider of state.spiders) {
      const dist = Math.hypot(spider.x - human.x, spider.y - human.y);
      if (dist < bestDist) {
        best = spider;
        bestDist = dist;
      }
    }
    return best;
  }

  function setVillageAlert(state, villageId, level = 1) {
    const village = getVillage(state, villageId);
    if (!village) return;
    village.alertLevel = Math.max(village.alertLevel || 0, level);
    village.alertTimer = 18;
    for (const tower of village.towers || []) {
      for (const doorX of tower.doorXs || [tower.doorX]) setDoorOpen(state, doorX, tower.doorY, false);
    }
  }

  function clearVillageAlert(state, village) {
    village.alertLevel = 0;
    village.alertTimer = 0;
    for (const tower of village.towers || []) {
      for (const doorX of tower.doorXs || [tower.doorX]) setDoorOpen(state, doorX, tower.doorY, true);
    }
  }

  function getHumanHouse(state, human) {
    const village = getVillage(state, human.villageId);
    if (!village) return null;
    return (village.houses || []).find((house) => house.id === human.homeId) || null;
  }

  function setHouseDoors(state, house, open) {
    if (!house) return;
    if (Number.isFinite(house.leftDoorX)) setDoorOpen(state, house.leftDoorX, house.doorY, open);
    if (Number.isFinite(house.rightDoorX)) setDoorOpen(state, house.rightDoorX, house.doorY, open);
  }

  function isNightTime(state) {
    return phaseInfo(state).phase === 'night';
  }

  function moveAlongRoute(state, human, dt) {
    if (!human.route || !human.route.length) return;
    const currentNode = getNodeById(state, human.route[human.routeIndex]) || null;
    const nextNode = getNodeById(state, human.route[Math.min(human.routeIndex + 1, human.route.length - 1)]) || currentNode;
    const targetNode = nextNode || currentNode;
    if (!targetNode) return;
    const targetPx = targetNode.x * TILE + 2;
    const targetPy = (targetNode.y + 1) * TILE - human.h;
    const edgeType = currentNode && nextNode ? edgeTypeBetween(state, currentNode.id, nextNode.id) : 'walk';
    human.vx = 0;
    human.stepUpHeight = TILE;

    if (edgeType === 'ladder' || targetNode.kind === 'tower_top') {
      if (Math.abs(targetPx - human.x) > 2) {
        human.vx = Math.sign(targetPx - human.x) * 54;
        human.dir = human.vx < 0 ? -1 : 1;
        human.vy += GRAVITY * dt;
      } else {
        human.x = targetNode.x * TILE + 2;
        human.vx = 0;
        human.vy = Math.abs(targetPy - human.y) > 4 ? Math.sign(targetPy - human.y) * 126 : 0;
      }
    } else {
      const dx = targetPx - human.x;
      if (Math.abs(dx) > 3) {
        human.vx = Math.sign(dx) * (human.role === HUMAN_ROLE.GUARD ? 62 : 48);
        human.dir = human.vx < 0 ? -1 : 1;
      }
      human.vy += GRAVITY * dt;
    }

    if (Math.abs(human.x - targetPx) < 5 && Math.abs(human.y - targetPy) < 8 && human.routeIndex < human.route.length - 1) {
      human.routeIndex += 1;
    }
  }

  function chooseTask(state, human, village) {
    const homeNode = getNodeById(state, human.homeNodeId);
    const nearby = node => node.settlementId === human.villageId &&
      (!homeNode || Math.abs(node.x-homeNode.x) <= 64);
    const centerNodes = state.humanSettlements.nodes.filter(node => node.kind==='center' && nearby(node));
    const roll = Math.random();

    if (state.celebrating && centerNodes.length) {
      assignRoute(state,human,centerNodes[Math.floor(rand(0,centerNodes.length))],HUMAN_STATE.IDLE);
      return;
    }
    if (human.role === HUMAN_ROLE.GUARD) {
      const preferredTower = human.towerNodeId ? getNodeById(state, human.towerNodeId) : null;
      const target = preferredTower && roll < 0.35 ? preferredTower
        : roll < 0.60 ? homeNode : centerNodes[Math.floor(rand(0,centerNodes.length))] || homeNode;
      assignRoute(state, human, target, HUMAN_STATE.GUARD);
      return;
    }

    if (roll < 0.2 && homeNode) {
      assignRoute(state, human, homeNode, HUMAN_STATE.IDLE);
      return;
    }
    const workNode = getNodeById(state,human.workNodeId);
    if (roll < 0.72 && workNode) {
      assignRoute(state, human, workNode, HUMAN_STATE.WORK);
      return;
    }
    if (centerNodes.length) {
      assignRoute(state, human, centerNodes[Math.floor(rand(0, centerNodes.length))], HUMAN_STATE.ROAM);
      return;
    }
    if (homeNode) assignRoute(state, human, homeNode, HUMAN_STATE.ROAM);
  }

  function getNearestHumanTrader(state, maxDistance = 80, humanId = null) {
    ensureSettlements(state);
    let best = null;
    let bestDist = maxDistance;
    const locals=state.undergroundWorldMeta?.residents ||
      (state.fireWorldMeta?.defeated && state.friendlyFireKing?.freed ? state.fireGuards : []);
    for(const human of locals){
      if(!human.profession||human.anger||!Game.layers.same(state.player,human)||(humanId&&human.id!==humanId))continue;
      const distance=Math.hypot(state.player.x-human.x,state.player.y-human.y);
      if(distance<=bestDist){bestDist=distance;best={kind:'human',human};}
    }
    for (const human of state.humans) {
      if (human.role !== HUMAN_ROLE.VILLAGER || !Game.layers.same(state.player,human) ||
          (humanId && human.id!==humanId)) continue;
      const village = getVillage(state, human.villageId);
      // Christmas villagers are generated without settlement records.
      if (!village && !Game.christmas?.isWorld(state)) continue;
      if (village?.alertLevel > 0) continue;
      const dist = Math.hypot(state.player.x - human.x, state.player.y - human.y);
      if (dist <= bestDist) {
        best = { kind: 'human', human, village };
        bestDist = dist;
      }
    }
    return best;
  }

  function removeResident(state, index) {
    const house = getHumanHouse(state, state.humans[index]);
    if (house) {
      house.residentId = null;
      house.respawnTimer = rand(35, 60);
    }
    for(const cat of state.wildlife||[])if(cat.kind==='cat'&&cat.ownerId===state.humans[index].id){
      const other=state.humans.find(h=>h.villageId===cat.villageId&&h.id!==cat.ownerId);
      cat.ownerId=other?.id;cat.sitting=false;
    }
    state.humans.splice(index, 1);
  }

  function updateHumans(state, dt) {
    ensureSettlements(state);
    normalizedUpdates.add(state);
    try {
      updateHumansFrame(state, dt);
    } finally {
      normalizedUpdates.delete(state);
    }
  }

  function updateHumansFrame(state, dt) {
    ensureSettlements(state);

    for (const village of state.humanSettlements.villages) {
      village.alertTimer = Math.max(0, (village.alertTimer || 0) - dt);
      if (village.alertTimer <= 0 && (village.alertLevel || 0) > 0) clearVillageAlert(state, village);
    }

    for (const village of state.humanSettlements.villages) {
      for (const house of village.houses || []) {
        if (house.residentId) continue;
        house.respawnTimer = Math.max(0, (house.respawnTimer || 0) - dt);
        if (house.respawnTimer <= 0 && state.humans.length < populationLimit(state)) spawnResident(state, house, village);
      }
    }

    const trader = state.crafting?.open && Game.crafting.getActiveHumanTrader(state)?.human;
    const doorsInUse = new Set();
    const night = isNightTime(state) && !state.celebrating;
    for (let i = state.humans.length - 1; i >= 0; i -= 1) {
      const human = state.humans[i];
      ensureMobState(human);
      if (!Array.isArray(human.route)) human.route = [];
      const village = getVillage(state, human.villageId);
      human.atWork = false;
      if (human === trader) {
        Game.mobUtils.pauseTrader(state, human, dt);
        if (human.hp <= 0) removeResident(state, i);
        continue;
      }
      const threat = nearestThreat(state, human);

      human.attackCd = Math.max(0, (human.attackCd || 0) - dt);
      human.stateTimer -= dt;
      updateMobMediumState(state, human);

      if (village && threat) setVillageAlert(state, village.id, 1);

      if (!village) {
        human.attackCd = Math.max(0, (human.attackCd || 0) - dt);
        if (human.inWater) {
          human.dir = getWaterEscapeDir(state, human, human.dir);
          human.vx = human.dir * 72;
          human.vy = -220;
        } else if (threat && human.role === HUMAN_ROLE.GUARD) {
          human.state = HUMAN_STATE.FIGHT;
          const dx = threat.x - human.x;
          human.vx = Math.abs(dx) > 4 ? Math.sign(dx) * 74 : 0;
          if (human.vx !== 0) human.dir = human.vx < 0 ? -1 : 1;
          human.vy += GRAVITY * dt;
          if (aabb(human.x, human.y, human.w, human.h, threat.x, threat.y, threat.w, threat.h) && human.attackCd <= 0) {
            human.attackCd = 0.8;
            threat.hp -= 1;
          }
        } else {
          human.stateTimer -= dt;
          if (human.stateTimer <= 0) {
            human.stateTimer = rand(1.2, 2.8);
            human.dir = Math.random() < 0.5 ? -1 : 1;
          }
          human.vx = human.dir * (human.role === HUMAN_ROLE.GUARD ? 42 : 34);
          human.vy += GRAVITY * dt;
        }
        const wasOnGround = human.onGround;
        const preMoveVy = human.vy;
        human.stepUpHeight = TILE;
        moveEntity(state, human, dt);
        human.stepUpHeight = 0;
        applyMobEnvironmentDamage(state, human, dt, wasOnGround, preMoveVy);
        if (human.hp <= 0) state.humans.splice(i, 1);
        continue;
      }

      if (human.sleeping && (!night || threat)) {
        human.sleeping = false;
        human.state = human.role === HUMAN_ROLE.GUARD ? HUMAN_STATE.GUARD : HUMAN_STATE.IDLE;
        human.stateTimer = rand(1.2, 2.2);
      }

      if (human.inWater) {
        human.dir = getWaterEscapeDir(state, human, human.dir);
        human.vx = human.dir * 72;
        human.vy = -220;
      } else if (human.sleeping) {
        human.vx = 0;
        human.vy = 0;
        human.onGround = true;
        if (Number.isFinite(human.sleepBlockX)) human.x = human.sleepBlockX + 2;
        if (Number.isFinite(human.sleepBlockY)) human.y = human.sleepBlockY - human.h + 10;
      } else if (threat && human.role === HUMAN_ROLE.GUARD) {
        human.state = HUMAN_STATE.FIGHT;
        const dx = threat.x - human.x;
        human.vx = Math.abs(dx) > 4 ? Math.sign(dx) * 74 : 0;
        if (human.vx !== 0) human.dir = human.vx < 0 ? -1 : 1;
        human.vy += GRAVITY * dt;
        if (aabb(human.x, human.y, human.w, human.h, threat.x, threat.y, threat.w, threat.h) && human.attackCd <= 0) {
          human.attackCd = 0.8;
          threat.hp -= 1;
        }
      } else {
        const house = getHumanHouse(state, human);
        const homeNode = getNodeById(state, human.homeNodeId);
        const watch = night && !threat && house?.towerNodeId && Number.isFinite(house.towerX);
        if (watch) {
          if (human.routeTargetId !== house.towerNodeId || !human.route.length || human.state !== HUMAN_STATE.GUARD)
            assignRoute(state,human,getNodeById(state,house.towerNodeId),HUMAN_STATE.GUARD);
        } else if (night && !threat && house && Number.isFinite(house.bedX) && Number.isFinite(house.bedY)) {
          const bedPx = house.bedX * TILE + 2;
          const bedPy = house.bedY * TILE - human.h + 10;
          if (Math.abs(human.x - bedPx) < 8 && Math.abs(human.y - bedPy) < 12) {
            human.sleeping = true;
            human.state = HUMAN_STATE.SLEEP;
            human.route = [];
            human.vx = 0;
            human.vy = 0;
            human.sleepBlockX = house.bedX * TILE;
            human.sleepBlockY = house.bedY * TILE;
            setHouseDoors(state, house, false);
          } else if (homeNode && (human.routeTargetId !== homeNode.id || !human.route.length || human.state === HUMAN_STATE.FLEE)) {
            assignRoute(state, human, homeNode, HUMAN_STATE.IDLE);
          }
        }

        if (threat && human.role !== HUMAN_ROLE.GUARD) {
          if (homeNode && human.state !== HUMAN_STATE.FLEE) assignRoute(state, human, homeNode, HUMAN_STATE.FLEE);
        } else if (human.stateTimer <= 0 || !human.route.length) {
          if (!night && (!human.route.length || human.routeIndex >= human.route.length-1)) chooseTask(state, human, village);
        }

        if (!human.sleeping) moveAlongRoute(state, human, dt);

        const shouldAutoOpenDoors = !(threat && human.role !== HUMAN_ROLE.GUARD && human.state !== HUMAN_STATE.FLEE);
        if (shouldAutoOpenDoors && !human.sleeping) {
          const tx = Math.floor((human.x + human.w / 2) / TILE);
          const ty = Math.floor((human.y + human.h) / TILE);
          for (let yy = ty - 2; yy <= ty + 1; yy += 1) {
            for (let xx = tx - 1; xx <= tx + 1; xx += 1) {
              if (getBlock(state,xx,yy) !== BLOCK.DOOR) continue;
              const door = Game.doorSystem.getDoorAt(state,xx,yy);
              if (!door || door.upper) continue;
              doorsInUse.add(door);
              if (!door.open) setDoorOpen(state,xx,yy,true);
            }
          }
        }

        if (human.state === HUMAN_STATE.FLEE && homeNode) {
          const homePx = homeNode.x * TILE + 2;
          const homePy = (homeNode.y - 1) * TILE;
          if (Math.abs(human.x - homePx) < 8 && Math.abs(human.y - homePy) < 12) {
            human.vx = 0;
            setHouseDoors(state, house, false);
            human.state = HUMAN_STATE.IDLE;
            human.stateTimer = threat ? 1.25 : rand(1.5, 2.5);
          }
        }

        if (human.state === HUMAN_STATE.WORK && human.route.length) {
          const node = getNodeById(state, human.route[human.route.length - 1]);
          if (node && Math.abs(human.x - (node.x * TILE + 2)) < 8 && Math.abs(human.y - ((node.y - 1) * TILE)) < 12) {
            human.vx = 0;
            human.atWork = true;
            if (house?.fieldSide && !human.harvested) {
              human.harvested = true;
              const chest = Game.chestSystem.getChestAt(state,house.x+2,house.groundY-1);
              for (let offset=0; chest && offset<3; offset++) {
                const tx = node.x + offset*house.fieldSide, ty = node.y+1;
                const crop = state.farming?.plants?.[tx+','+ty];
                if (!crop || crop.elapsed<120 || ![BLOCK.WHEAT_FARMLAND,BLOCK.CARROT_FARMLAND].includes(crop.id)) continue;
                const item = crop.id===BLOCK.WHEAT_FARMLAND ? Game.items.ITEM.WHEAT : Game.items.ITEM.CARROT;
                if (!Game.inventory.addItemToSlots(chest.slots,item,1)) crop.elapsed=0;
              }
            }
          }
        }
      }

      const wasOnGround = human.onGround;
      const preMoveVy = human.vy;
      moveEntity(state, human, dt);
      human.stepUpHeight = 0;
      applyMobEnvironmentDamage(state, human, dt, wasOnGround, preMoveVy);

      if (human.hp <= 0) removeResident(state, i);
    }
    // Close only doors used by a passing resident, after everyone has cleared them.
    for (const door of usedDoors.get(state) || []) {
      if (doorsInUse.has(door)) continue;
      const {baseX,baseY} = door;
      if (Math.abs(state.player.x-baseX*TILE)<TILE*2 && Math.abs(state.player.y-baseY*TILE)<TILE*3) {
        doorsInUse.add(door);
      } else if (Game.doorSystem.getDoorAt(state,baseX,baseY)===door) {
        setDoorOpen(state,baseX,baseY,false);
      }
    }
    usedDoors.set(state,doorsInUse);
  }

  const usedDoors = new WeakMap();
  Game.humansEntity = { removeResident, updateHumans, getNearestHumanTrader, HUMAN_ROLE };
})();
