(() => {
  const Game = window.MC2D;
  const { TILE, GRAVITY, PLAYER_SPEED, JUMP_SPEED, SWIM_SPEED } = Game.constants;
  const { BLOCK } = Game.blocks;
  const { clamp } = Game.math;
  const { getBlock, getLocationInfo } = Game.world;
  const { moveEntity } = Game.physics;
  const { applyPlayerDamage, hasFullFriendshipArmor, hasFriendshipAmuletAura } = Game.combat;
  const { countItem } = Game.inventory;
  const { ITEM } = Game.items;
  const audio = Game.audio;
  const LADDER_SPEED = 165;
  const WALK_FACTOR = 0.9;
  const SPRINT_FACTOR = 1.35;

  function isCreative(state) {
    return !!(state.worldMeta && state.worldMeta.mode === 'creative');
  }

  function isSpectator(state) {
    return !!(state.worldMeta && (state.worldMeta.mode === 'spectator' || state.worldMeta.mode === 'hardcore_spectator'));
  }

  function updatePlayer(state, input, dt) {
    const { player } = state;
    player.caveSpikeCooldown = Math.max(0, (player.caveSpikeCooldown || 0) - dt);
    player.cactusDamageCooldown = Math.max(0, (player.cactusDamageCooldown || 0) - dt);
    player.respawnInvuln = Math.max(0, (player.respawnInvuln || 0) - dt);
    if(player.sandTime>0){
      const key=k=>!state.crafting.open&&input.keys.has(k);
      player.vx=165*(key('KeyD')-key('KeyA'));
      player.vy=165*(key('KeyS')-(key('KeyW')||key('Space')));
      moveEntity(state,player,dt);
      return;
    }
    if (player.sleeping) {
      player.vx = 0;
      player.vy = 0;
      player.onGround = true;
      if (Number.isFinite(player.sleepBlockX)) player.x = player.sleepBlockX + 2;
      if (Number.isFinite(player.sleepBlockY)) player.y = player.sleepBlockY - player.h + 12;
      player.sleepTimer = Math.max(0, (player.sleepTimer || 0) - dt);
      if (player.sleepTimer <= 0) {
        player.sleeping = false;
        player.sleepBlockX = null;
        player.sleepBlockY = null;
      }
      return;
    }
    if (player.facing !== -1 && player.facing !== 1) player.facing = 1;
    const controlsLocked = player.boundTime>0 || state.carving?.open || (state.crafting && state.crafting.open) || (state.pause && state.pause.open);
    const touchMode = !!(state.ui && state.ui.controlMode === 'touch');
    const left = !controlsLocked && input.keys.has('KeyA');
    const right = !controlsLocked && input.keys.has('KeyD');
    const jump = !controlsLocked && (input.keys.has('KeyW') || input.keys.has('Space'));
    const sprintKey = !controlsLocked && (input.keys.has('ShiftLeft') || input.keys.has('ShiftRight'));
    const wasOnGround = player.onGround;
    const preMoveVy = player.vy;

    const centerTx = Math.floor((player.x + player.w / 2) / TILE);
    const centerTy = Math.floor((player.y + player.h / 2) / TILE);
    const headTy = Math.floor((player.y + 2) / TILE);
    const feetTy = Math.floor((player.y + player.h - 2) / TILE);
    const blockCenter = getBlock(state, centerTx, centerTy);
    const blockHead = getBlock(state, centerTx, headTy);
    const blockFeet = getBlock(state, centerTx, feetTy);
    const onMud = getBlock(state, Math.floor((player.x+player.w/2)/TILE), Math.floor((player.y+player.h+1)/TILE)) === BLOCK.MUD;
    const inCobweb = blockCenter === BLOCK.COBWEB || blockHead === BLOCK.COBWEB || blockFeet === BLOCK.COBWEB;
    const onLadder = [blockCenter,blockHead,blockFeet].some(id => id === BLOCK.LADDER || id === BLOCK.VINE || id === BLOCK.GLOW_VINE);
    const creative = isCreative(state);
    const spectator = isSpectator(state);
    const creativeFlight = creative && (touchMode || player.creativeFlight);
    const steamFlight = !!player.steamForm;
    const sprintMultiplier = sprintKey ? SPRINT_FACTOR : WALK_FACTOR;
    const moveSpeed = PLAYER_SPEED * sprintMultiplier * (onMud ? 0.6 : 1);
    const flightSpeed = SWIM_SPEED * sprintMultiplier;

    player.inWater =
      blockCenter === BLOCK.WATER || blockHead === BLOCK.WATER || blockFeet === BLOCK.WATER ||
      blockCenter === BLOCK.LAVA || blockHead === BLOCK.LAVA || blockFeet === BLOCK.LAVA;
    player.underwater =
      (blockHead === BLOCK.WATER && blockCenter === BLOCK.WATER) ||
      (blockHead === BLOCK.LAVA && blockCenter === BLOCK.LAVA);
    player.onLadder = onLadder;
    player.sprinting = !!(sprintKey && (left || right) && !player.inWater && !onLadder && !creativeFlight && !spectator);

    player.vx = 0;
    if (left) player.vx -= moveSpeed;
    if (right) player.vx += moveSpeed;
    if (player.vx < -1) player.facing = -1;
    else if (player.vx > 1) player.facing = 1;

    if (spectator) {
      const flyingDown = !controlsLocked && input.keys.has('KeyS');
      player.inWater = false;
      player.underwater = false;
      player.onLadder = false;
      player.onGround = false;
      player.vy = 0;
      if (jump) player.vy = -flightSpeed;
      else if (flyingDown) player.vy = flightSpeed;
      player.x += player.vx * dt;
      player.y += player.vy * dt;
      player.x = clamp(player.x, 0, Game.constants.WORLD_W * TILE - player.w);
      player.y = clamp(player.y, 0, state.world.length * TILE - player.h);
      player.stepUpHeight = 0;
      player.lavaSoundTimer = 0;
      return;
    }

    if (steamFlight) {
      const flyingDown = !controlsLocked && input.keys.has('KeyS');
      player.onLadder = false;
      player.vy = 0;
      if (jump) player.vy = -flightSpeed;
      else if (flyingDown) player.vy = flightSpeed;
    } else if (creativeFlight) {
      const flyingDown = !controlsLocked && input.keys.has('KeyS');
      player.inWater = false;
      player.underwater = false;
      player.onLadder = false;
      player.vy = 0;
      if (jump) player.vy = -flightSpeed;
      else if (flyingDown) player.vy = flightSpeed;
    } else if (creative) {
      const diving = !controlsLocked && input.keys.has('KeyS');
      if (player.inWater) {
        if (jump) player.vy = -SWIM_SPEED;
        else if (diving) player.vy = SWIM_SPEED;
        else player.vy *= 0.85;
      } else if (onLadder) {
        player.vy = 0;
        if (jump) player.vy = -LADDER_SPEED;
        else if (diving) player.vy = LADDER_SPEED;
        player.vx *= 0.8;
      } else {
        if (jump && player.onGround) {
          player.vy = -JUMP_SPEED;
          audio.playJump();
        }
        player.vy += GRAVITY * dt;
      }
    } else if (player.inWater) {
      const diving = !controlsLocked && input.keys.has('KeyS');
      if (jump) player.vy = -SWIM_SPEED;
      else if (diving) player.vy = SWIM_SPEED;
      else player.vy *= 0.85;
    } else if (onLadder) {
      const climbingDown = !controlsLocked && input.keys.has('KeyS');
      player.vy = 0;
      if (jump) player.vy = -LADDER_SPEED;
      else if (climbingDown) player.vy = LADDER_SPEED;
      player.vx *= 0.8;
    } else {
      if (jump && player.onGround) {
        player.vy = -JUMP_SPEED;
        audio.playJump();
      }
      player.vy += GRAVITY * dt;
    }

    if (inCobweb && !creativeFlight && !steamFlight) {
      player.vx *= 0.5;
      player.vy *= 0.5;
    }

    player.stepUpHeight = player.inWater ? TILE : 0;
    player.crossingLadder = onLadder && ((!controlsLocked && input.keys.has('KeyS')) ||
      [blockCenter,blockHead,blockFeet].includes(BLOCK.PATH) || jump);
    moveEntity(state, player, dt);
    player.crossingLadder = false;
    Game.caveFeatures?.landing(state, preMoveVy);
    player.stepUpHeight = 0;
    player.x = clamp(player.x, 0, Game.constants.WORLD_W * TILE - player.w);

    if (!creative && !wasOnGround && player.onGround && !player.inWater && preMoveVy > 700) {
      const footTx = Math.floor((player.x + player.w / 2) / TILE);
      const supportTy = Math.floor((player.y + player.h) / TILE);
      const cushioned = !!(Game.steamQuestSystem && Game.steamQuestSystem.softenFallWithSteam(state, footTx, supportTy));
      const damage = cushioned ? 0 : Math.ceil((preMoveVy - 700) / 180);
      if (damage > 0) applyPlayerDamage(state, damage, { flash: 0.18, allowInvisibleDamage: true, elementalKind: 'air' });
    }

    const footTx = Math.floor((player.x + player.w / 2) / TILE);
    const footTy = Math.floor((player.y + player.h) / TILE);
    const under = getBlock(state, footTx, footTy);
    const inBody = getBlock(state, footTx, Math.floor((player.y + player.h / 2) / TILE));

    if (['survival', 'peaceful', 'hardcore', 'infinite_inventory'].includes(state.worldMeta.mode) &&
        (player.layer || 1) === 1 && player.cactusDamageCooldown <= 0) {
      // Physics leaves a 0.01px gap against solid blocks; include that contact gap.
      const margin = 0.02;
      const leftTx = Math.floor((player.x - margin) / TILE);
      const rightTx = Math.floor((player.x + player.w + margin) / TILE);
      const topTy = Math.floor((player.y - margin) / TILE);
      const bottomTy = Math.floor((player.y + player.h + margin) / TILE);
      let touchingCactus = false;
      for (let ty = topTy; ty <= bottomTy && !touchingCactus; ty += 1) {
        for (let tx = leftTx; tx <= rightTx; tx += 1) {
          if (getBlock(state, tx, ty, 1) === BLOCK.CACTUS) {
            touchingCactus = true;
            break;
          }
        }
      }
      if (touchingCactus) {
        applyPlayerDamage(state, 1, { ignoreArmor: true, allowInvisibleDamage: true });
        player.cactusDamageCooldown = 1;
      }
    }

    const lavaImmune = hasFullFriendshipArmor(state) || hasFriendshipAmuletAura(state, true);
    if (!creative && !spectator && !player.steamForm && (under === BLOCK.LAVA || inBody === BLOCK.LAVA) && !lavaImmune) {
      applyPlayerDamage(state, dt * 2, { flash: 0.2, allowInvisibleDamage: true, elementalKind: 'fire' });
      player.lavaSoundTimer -= dt;
      if (player.lavaSoundTimer <= 0) {
        audio.playBurn();
        player.lavaSoundTimer = 0.45;
      }
    } else {
      player.lavaSoundTimer = 0;
    }

    if (!creative && !spectator && player.steamForm) {
      if (under === BLOCK.WATER || inBody === BLOCK.WATER) applyPlayerDamage(state, dt * 2.4, { flash: 0.12, ignoreArmor: true, allowSteamDamage: true, allowInvisibleDamage: true, elementalKind: 'water' });
      if (under === BLOCK.LAVA || inBody === BLOCK.LAVA) applyPlayerDamage(state, dt * 5.5, { flash: 0.24, ignoreArmor: true, allowSteamDamage: true, allowInvisibleDamage: true, elementalKind: 'fire' });
    }

    if (player.inWater) player.vx *= 0.7;

    const location = getLocationInfo(
      state,
      Math.floor((player.x + player.w / 2) / TILE),
      Math.floor((player.y + player.h / 2) / TILE)
    );
    const steamAmuletReady = !!(Game.steamQuestSystem && Game.steamQuestSystem.hasSteamAmulet && Game.steamQuestSystem.hasSteamAmulet(state));
    if (location.biome !== 'water_caves' || hasFullFriendshipArmor(state) || creative || spectator) {
      player.waterCaveSafeX = player.x;
      player.waterCaveSafeY = player.y;
    } else if (location.biome === 'water_caves') {
      if (Number.isFinite(player.waterCaveSafeX) && Number.isFinite(player.waterCaveSafeY)) {
        player.x = player.waterCaveSafeX;
        player.y = player.waterCaveSafeY;
      }
      player.vx = 0;
      player.vy = 0;
      if (state.waterCaves) {
        state.waterCaves.warningTimer = Math.max(0, (state.waterCaves.warningTimer || 0) - dt);
        if ((state.waterCaves.warningTimer || 0) <= 0) {
          state.ui.noticeText = 'Без полного сета брони дружбы Водные пещеры не пропускают.';
          state.ui.noticeTimer = 3.5;
          state.waterCaves.warningTimer = 2.6;
        }
      }
    }

    if (location.biome === 'air_caves' && (steamAmuletReady || creative || spectator)) {
      player.airCaveInside = true;
      player.airCaveSafeX = player.x;
      player.airCaveSafeY = player.y;
    } else if (location.biome === 'air_caves' && !steamAmuletReady && !creative && !spectator) {
      if (Number.isFinite(player.airCaveSafeX) && Number.isFinite(player.airCaveSafeY)) {
        player.x = player.airCaveSafeX;
        player.y = player.airCaveSafeY;
      }
      player.vx = 0;
      player.vy = 0;
      if (state.airCaves) {
        state.airCaves.warningTimer = Math.max(0, (state.airCaves.warningTimer || 0) - dt);
        if ((state.airCaves.warningTimer || 0) <= 0) {
          state.ui.noticeText = 'Без Амулета пара Воздушные пещеры не пропускают.';
          state.ui.noticeTimer = 3.5;
          state.airCaves.warningTimer = 2.6;
        }
      }
    } else if (player.airCaveInside && state.airCaves && !state.airCaves.crystalTaken && !creative && !spectator) {
      if (Number.isFinite(player.airCaveSafeX) && Number.isFinite(player.airCaveSafeY)) {
        player.x = player.airCaveSafeX;
        player.y = player.airCaveSafeY;
      }
      player.vx = 0;
      player.vy = 0;
      player.airCaveInside = false;
      state.ui.noticeText = 'Сначала возьми Воздушный кристалл.';
      state.ui.noticeTimer = 3.5;
    } else if (location.biome !== 'air_caves') {
      player.airCaveInside = false;
    }

    if (state.activeDimension === 'air' && state.airWorldMeta && state.airWorldMeta.startIsland) {
      const start = state.airWorldMeta.startIsland;
      const hasSteamAmulet = countItem(state, ITEM.STEAM_AMULET) > 0;
      const playerCx = player.x + player.w / 2;
      const playerCy = player.y + player.h / 2;
      const insideStart = playerCx >= start.x0 * TILE && playerCx <= (start.x1 + 1) * TILE && playerCy >= start.y0 * TILE && playerCy <= (start.y1 + 1) * TILE;
      if (hasSteamAmulet && !start.unlocked) {
        start.unlocked = true;
        state.ui.noticeText = 'Амулет пара рассеял барьер стартового облака.';
        state.ui.noticeTimer = 4;
      }
      if (insideStart || !Number.isFinite(player.airStartSafeX) || !Number.isFinite(player.airStartSafeY)) {
        player.airStartSafeX = player.x;
        player.airStartSafeY = player.y;
      }
      if (!start.unlocked && !insideStart && !creative && !spectator) {
        player.x = player.airStartSafeX;
        player.y = player.airStartSafeY;
        player.vx = 0;
        player.vy = 0;
        start.warningTimer = Math.max(0, (start.warningTimer || 0) - dt);
        if ((start.warningTimer || 0) <= 0) {
          state.ui.noticeText = 'Без Амулета пара невидимый барьер не выпускает со стартового облака.';
          state.ui.noticeTimer = 3.5;
          start.warningTimer = 2.6;
        }
      }
    }

    if (state.activeDimension === 'air' && state.airWorldMeta && state.airWorldMeta.castleLocked && state.airWorldMeta.castle) {
      const castle = state.airWorldMeta.castle;
      const playerCx = player.x + player.w / 2;
      const playerCy = player.y + player.h / 2;
      const insideCastle = playerCx >= (castle.x0 + 1) * TILE && playerCx <= castle.x1 * TILE && playerCy >= castle.topY * TILE && playerCy <= (castle.baseY + 1) * TILE;
      if (!insideCastle) {
        player.x = castle.throneX * TILE - player.w / 2;
        player.y = (castle.throneY - 2) * TILE;
        player.vx = 0;
        player.vy = 0;
        state.ui.noticeText = 'Путь из замка закрылся.';
        state.ui.noticeTimer = 2.6;
      }
    }

    const movingHorizontally = left || right;
    player.stepSoundTimer -= dt;
    player.swimSoundTimer -= dt;

    if (player.inWater && (movingHorizontally || Math.abs(player.vy) > 15)) {
      if (player.swimSoundTimer <= 0) {
        audio.playSwim();
        player.swimSoundTimer = 0.42;
      }
    } else if (!player.inWater && player.onGround && movingHorizontally && wasOnGround) {
      if (player.stepSoundTimer <= 0) {
        audio.playStep();
        player.stepSoundTimer = 0.32;
      }
    }
  }

  Game.playerEntity = { updatePlayer };
})();
