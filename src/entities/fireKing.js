(() => {
  const Game = window.MC2D;
  const { TILE, GRAVITY } = Game.constants;
  const { aabb } = Game.math;
  const { moveEntity } = Game.physics;
  const { getBlock, setBlock } = Game.world;
  const { BLOCK } = Game.blocks;
  const { ITEM } = Game.items;
  const { applyPlayerDamage } = Game.combat;
  const { getAttackDamage } = Game.tools;
  const { selectedToolId } = Game.inventory;
  const { isPlayerUndetectable } = Game.invisibilitySystem || {};

  function spawnGuardNearKing(state, king, offsetTiles) {
    if (state.worldMeta?.mode === 'peaceful') return;
    const tx = Math.floor((king.x + king.w / 2) / TILE) + offsetTiles;
    const walkFloor = king.castleBaseY - 3;
    state.fireGuards.push({
      x: tx * TILE + 1,
      y: (walkFloor - 2) * TILE,
      w: 14,
      h: 24,
      vx: 0,
      vy: 0,
      onGround: false,
      hp: 50,
      maxHp: 50,
      dir: offsetTiles < 0 ? 1 : -1,
      attackCd: 0,
      jumpCd: 0,
      obstacleTimer: 0,
      patrolTimer: 2,
    });
  }

  function applyKingContactDamage(state, king, damage = 4) {
    if (king.contactCooldown > 0) return;
    if (!aabb(king.x, king.y, king.w, king.h, state.player.x, state.player.y, state.player.w, state.player.h)) return;
    king.contactCooldown = 0.6;
    applyPlayerDamage(state, damage, { flash: 0.32 });
  }

  function breakableByKing(id) {
    return id === BLOCK.BLACKSTONE || id === BLOCK.BASALT || id === BLOCK.RED_EARTH;
  }

  function blastAroundKing(state, king) {
    const cx = Math.floor((king.x + king.w / 2) / TILE);
    const cy = Math.floor((king.y + king.h / 2) / TILE);
    const floorTy = Math.floor((king.y + king.h) / TILE);
    for (let ty = cy - 5; ty <= cy + 4; ty += 1) {
      for (let tx = cx - 6; tx <= cx + 6; tx += 1) {
        if (ty >= floorTy) continue;
        const dx = tx - cx;
        const dy = ty - cy;
        if (dx * dx + dy * dy > 34) continue;
        const block = getBlock(state, tx, ty);
        if (breakableByKing(block)) setBlock(state, tx, ty, BLOCK.AIR);
      }
    }
    state.attackFlash = Math.max(state.attackFlash, 0.24);
  }

  function deliverDungeonKey(state) {
    const meta = state.fireWorldMeta;
    if (!meta || state.fireDungeon?.released || meta.keyPending === false) return;
    // Recover victories saved before key delivery was tracked.
    if (!meta.keyPending && !meta.defeated) return;
    const id = ITEM.FIRE_DUNGEON_KEY;
    if (!Game.inventory.countItem(state, id) && !Game.inventory.addToInventory(state, id, 1)) {
      if (!meta.keyPending || !(state.ui.noticeTimer > 0)) {
        state.ui.noticeText = 'Освободи ячейку для ключа от огненной темницы.';
        state.ui.noticeTimer = 4;
      }
      meta.keyPending = true;
      return;
    }
    state.foods = state.foods.filter(drop => drop.itemId !== id);
    meta.keyPending = false;
  }

  function updateFireKing(state, dt) {
    if (state.activeDimension !== 'fire') return;
    if (!state.fireKing) return deliverDungeonKey(state);
    if (isPlayerUndetectable && isPlayerUndetectable(state)) return;
    const king = state.fireKing;
    const playerCx = state.player.x + state.player.w / 2;
    const playerCy = state.player.y + state.player.h / 2;
    const kingCx = king.x + king.w / 2;
    const kingCy = king.y + king.h / 2;
    const dx = playerCx - kingCx;
    const dy = playerCy - kingCy;
    const dist = Math.hypot(dx, dy);

    if (!king.awakened && dist < 260) king.awakened = true;
    if (!king.awakened) return;
    if (Game.wildlife?.applyBossFright(state, king, dt)) return;

    king.contactCooldown = Math.max(0, (king.contactCooldown || 0) - dt);
    king.attackCd = Math.max(0, (king.attackCd || 0) - dt);
    king.phaseTimer = Math.max(0, (king.phaseTimer || 0) - dt);

    if (king.summonStage === 0 && king.hp <= 70) {
      spawnGuardNearKing(state, king, -8);
      spawnGuardNearKing(state, king, 8);
      king.summonStage = 1;
    } else if (king.summonStage === 1 && king.hp <= 35) {
      spawnGuardNearKing(state, king, -12);
      spawnGuardNearKing(state, king, 12);
      king.summonStage = 2;
    }

    if (king.phase === 'eruption') {
      king.vx = 0;
      if (!king.erupted) {
        blastAroundKing(state, king);
        if (Math.abs(dx) < 156 && Math.abs(dy) < 120) applyPlayerDamage(state, 7, { flash: 0.45 });
        king.erupted = true;
      }
      if (king.phaseTimer <= 0) {
        king.phase = 'dash';
        king.phaseTimer = 0.95;
        king.erupted = false;
      }
    } else if (king.phase === 'slam') {
      king.vx = 0;
      if (king.phaseTimer <= 0) {
        if (Math.abs(dx) < 128 && Math.abs(dy) < 96) applyPlayerDamage(state, 6, { flash: 0.38 });
        king.phase = 'idle';
        king.attackCd = 2.2;
        state.attackFlash = Math.max(state.attackFlash, 0.18);
      }
    } else if (king.phase === 'cast') {
      king.vx = 0;
      if (king.phaseTimer <= 0) {
        const inFront = king.dir > 0 ? dx > 0 : dx < 0;
        if (inFront && Math.abs(dx) < 220 && Math.abs(dy) < 100) applyPlayerDamage(state, 5, { flash: 0.34 });
        king.phase = 'idle';
        king.attackCd = 2.8;
      }
    } else if (king.phase === 'dash') {
      king.vx = king.dir * 170;
      applyKingContactDamage(state, king, 5);
      if (king.phaseTimer <= 0) {
        king.phase = 'idle';
        king.vx = 0;
        king.attackCd = 2.4;
      }
    } else {
      if (Math.abs(dx) > 10) king.dir = dx < 0 ? -1 : 1;

      if (king.attackCd <= 0) {
        if (dist < 180) {
          king.phase = 'eruption';
          king.phaseTimer = 0.45;
          king.vx = 0;
          king.erupted = false;
        } else if (dist < 110) {
          king.phase = 'slam';
          king.phaseTimer = 0.55;
          king.vx = 0;
        } else if (dist < 230 && Math.random() < 0.48) {
          king.phase = 'cast';
          king.phaseTimer = 0.7;
          king.vx = 0;
        } else {
          king.phase = 'dash';
          king.phaseTimer = 0.6;
        }
      } else {
        const desired = Math.abs(dx) > 78 ? king.dir * 34 : 0;
        king.vx = desired;
      }
    }

    king.vy += GRAVITY * dt;
    king.stepUpHeight = TILE;
    moveEntity(state, king, dt);
    king.stepUpHeight = 0;
    const centerTx = Math.floor((king.x + king.w / 2) / TILE);
    const feetTy = Math.floor((king.y + king.h - 2) / TILE);
    const feetBlock = getBlock(state, centerTx, feetTy);
    if (feetBlock === BLOCK.LAVA) king.vy = Math.min(king.vy, 80);

    if (king.phase !== 'dash' && king.attackCd > 0) applyKingContactDamage(state, king, 4);
    Game.wildlife?.confineToWorld(state, king);
    if (king.hp <= 0) {
      if (Game.achievementsSystem) Game.achievementsSystem.recordEvent(state, 'defeat_fire_king');
      if (state.worldMeta.interworld && state.fireWorldMeta) {
        state.fireWorldMeta.defeated=true;
        state.fireGuards.forEach((g,i)=>{
          g.id ||= 'veteran-'+i;
          g.profession ||= i%2?'cinder':'basalt';
          g.home ??= Math.floor(g.x/TILE);
          g.anger=0;
        });
      }
      state.fireKing = null;
      if (state.fireWorldMeta) state.fireWorldMeta.keyPending = true;
      deliverDungeonKey(state);
    }
  }

  function hitFireKing(state) {
    if (!state.fireKing) return false;
    state.fireKing.hp -= getAttackDamage(selectedToolId(state));
    state.fireKing.awakened = true;
    return true;
  }

  Game.fireKingEntity = { updateFireKing, hitFireKing };
})();
