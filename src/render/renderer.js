(() => {
  const Game = window.MC2D;
  const { TILE, CYCLE, WORLD_H, VIEW_ZOOM } = Game.constants;
  const { BLOCK } = Game.blocks;
  const { clamp } = Game.math;
  const { getBlock, getLocationInfo } = Game.world;
  const { ITEM } = Game.items;
  const { countItem, selectedItemId, selectedPlaceableId } = Game.inventory;
  const { phaseInfo } = Game.dayCycle;
  const { getWeatherState, WEATHER } = Game.weatherSystem;
  const { drawBlock, drawDoor, drawDungeonSeal, drawSecondLayerBlock } = Game.worldRenderer;
  const { drawItem } = Game.itemRenderer;
  const { drawPlayer, drawZombie, drawSpider, drawSheep, drawHuman, drawDwarf, drawFireGuard, drawFireBoss, drawFireKing, drawFriendlyFireKing, drawKraken, drawWaterfolk, drawWindfolk, drawUndergroundKing, drawUndergroundKeeper, drawGoldenFlowerGuardian, drawAirGuardian, drawAirThief, drawEvilTrunk, drawBossHealthBar } = Game.entityRenderer;
  const { drawUI } = Game.uiRenderer;
  const { drawCraftingOverlay } = Game.craftingRenderer;
  const { drawSpeechBubbles } = Game.speechRenderer;
  const { drawPauseOverlay } = Game.pauseRenderer;
  const { getLightSourcesInView } = Game.furnaceSystem;
  const { getDoorAt } = Game.doorSystem;
  const { findUsablePortal } = Game.portalSystem;
  const { getDomeActionTarget } = Game.waterDimensionSystem;
  const { findUsablePillow, findUsableWaterCrystal, hasAllFriendshipTools, canPlaceBlock, resolvePointerTarget } = Game.interaction;

  let darknessMaskCanvas = null;
  let darknessMaskCtx = null;

  function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function weatherTint(type, intensity) {
    const a = clamp(intensity, 0, 1);
    if (type === WEATHER.RAIN) return `rgba(39,63,97,${0.39 * a})`;
    if (type === WEATHER.SNOW) return `rgba(220,235,255,${0.12 * a})`;
    if (type === WEATHER.SANDSTORM) return `rgba(210,170,96,${0.22 * a})`;
    if (type === WEATHER.FOG) return `rgba(210,220,230,${0.18 * a})`;
    if (type === WEATHER.ASHFALL) return `rgba(96,66,58,${0.22 * a})`;
    if (type === WEATHER.BLIZZARD) return `rgba(232,240,255,${0.18 * a})`;
    if (type === WEATHER.HEAT_HAZE) return `rgba(255,180,108,${0.12 * a})`;
    return null;
  }

  function weatherCelestialAlpha(type, intensity) {
    if (type === WEATHER.CLEAR) return 1;
    if (type === WEATHER.FOG) return 1 - intensity * 0.8;
    if (type === WEATHER.SANDSTORM || type === WEATHER.BLIZZARD) return 1 - intensity * 0.92;
    return 1 - intensity * 0.65;
  }

  function drawFog(ctx, canvas, time, intensity) {
    const layers = 6;
    ctx.save();
    ctx.fillStyle = `rgba(230,236,242,${0.05 + intensity * 0.08})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < layers; i += 1) {
      const y = canvas.height * (0.12 + i * 0.15) + Math.sin(time * 0.22 + i * 1.7) * 18;
      const h = 48 + intensity * 42 + i * 6;
      const grad = ctx.createLinearGradient(0, y, 0, y + h);
      grad.addColorStop(0, `rgba(232,238,246,0)`);
      grad.addColorStop(0.45, `rgba(232,238,246,${0.05 + intensity * 0.08})`);
      grad.addColorStop(1, `rgba(232,238,246,0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, y, canvas.width, h);
    }
    ctx.restore();
  }

  function drawHeatHaze(ctx, canvas, time, intensity) {
    const bands = 8;
    ctx.save();
    ctx.fillStyle = `rgba(255,186,118,${0.04 + intensity * 0.04})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < bands; i += 1) {
      const y = canvas.height * (i / bands) + Math.sin(time * 0.9 + i * 1.4) * 9;
      const h = 20 + intensity * 16;
      const x = Math.sin(time * 0.55 + i * 0.8) * 18;
      const grad = ctx.createLinearGradient(x, y, canvas.width + x, y + h);
      grad.addColorStop(0, `rgba(255,200,140,0)`);
      grad.addColorStop(0.5, `rgba(255,200,140,${0.04 + intensity * 0.05})`);
      grad.addColorStop(1, `rgba(255,200,140,0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(-24, y, canvas.width + 48, h);
    }
    ctx.restore();
  }

  function pseudoStar(seed) {
    const x = Math.sin(seed * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  }

  function drawNightStars(ctx, canvas, phase, weather, time) {
    const nightAmount = phase.phase === 'night'
      ? 1
      : phase.phase === 'sunset' || phase.phase === 'sunrise'
        ? 0.38
        : 0;
    if (nightAmount <= 0) return;
    const weatherFade = weatherCelestialAlpha(weather.type, weather.intensity);
    const alphaBase = nightAmount * weatherFade;
    if (alphaBase <= 0.03) return;
    const starCount = 130;
    ctx.save();
    for (let i = 0; i < starCount; i += 1) {
      const nx = pseudoStar(i * 17.17 + 1.4);
      const ny = pseudoStar(i * 29.73 + 8.2);
      const px = 16 + nx * (canvas.width - 32);
      const py = 14 + ny * Math.max(80, canvas.height * 0.42);
      const sizeRoll = pseudoStar(i * 7.91 + 3.6);
      const twinkle = 0.72 + 0.28 * Math.sin(time * 1.3 + i * 0.9);
      const alpha = (0.18 + pseudoStar(i * 23.11 + 5.7) * 0.68) * alphaBase * twinkle;
      const radius = sizeRoll > 0.9 ? 1.7 : sizeRoll > 0.62 ? 1.2 : 0.8;
      ctx.fillStyle = `rgba(245,248,255,${alpha})`;
      if (radius <= 0.85) {
        ctx.fillRect(Math.round(px), Math.round(py), 1, 1);
      } else {
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      if (sizeRoll > 0.94) {
        ctx.strokeStyle = `rgba(235,242,255,${alpha * 0.65})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px - 2.5, py);
        ctx.lineTo(px + 2.5, py);
        ctx.moveTo(px, py - 2.5);
        ctx.lineTo(px, py + 2.5);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function ensureDarknessMask(canvas) {
    if (!darknessMaskCanvas) {
      darknessMaskCanvas = document.createElement('canvas');
      darknessMaskCtx = darknessMaskCanvas.getContext('2d');
    }
    if (darknessMaskCanvas.width !== canvas.width || darknessMaskCanvas.height !== canvas.height) {
      darknessMaskCanvas.width = canvas.width;
      darknessMaskCanvas.height = canvas.height;
    }
    return darknessMaskCtx;
  }

  function applyLight(ctx, x, y, innerRadius, radius, strength = 1) {
    const safeStrength = clamp(strength, 0.35, 1.2);
    const light = ctx.createRadialGradient(x, y, innerRadius, x, y, radius);
    light.addColorStop(0, `rgba(0,0,0,${0.98 * safeStrength})`);
    light.addColorStop(0.35, `rgba(0,0,0,${0.68 * safeStrength})`);
    light.addColorStop(0.72, `rgba(0,0,0,${0.22 * safeStrength})`);
    light.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // The same three gradients light every torch, lava tile and furnace.
  const lampSprites = new Map();
  function drawLamp(mask, light) {
    const { radius, inner, strength, x, y } = light;
    let sprite = lampSprites.get(radius);
    if (!sprite) {
      sprite = document.createElement('canvas');
      sprite.width = sprite.height = radius;
      applyLight(sprite.getContext('2d'),radius/2,radius/2,inner/2,radius/2,strength);
      lampSprites.set(radius,sprite);
    }
    mask.drawImage(sprite,x-radius,y-radius,radius*2,radius*2);
  }

  function applyLightCone(ctx, x, y, angle, spread, innerRadius, radius, strength = 1) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, radius, angle - spread / 2, angle + spread / 2);
    ctx.closePath();
    ctx.clip();
    applyLight(ctx, x, y, innerRadius, radius, strength);
    ctx.restore();
  }

  function drawDarknessMask(ctx, canvas, state, camera, input, location, darkness) {
    // Light gradients are smooth. Rasterize at half resolution and round
    // dimensions once so fractional viewport sizes don't reset the canvas.
    const maskCtx = ensureDarknessMask({width:Math.ceil(canvas.width/2),height:Math.ceil(canvas.height/2)});
    maskCtx.save();
    maskCtx.scale(0.5,0.5);
    maskCtx.clearRect(0, 0, canvas.width, canvas.height);
    maskCtx.globalCompositeOperation = 'source-over';
    maskCtx.fillStyle = `rgba(0, 0, 0, ${darkness})`;
    maskCtx.fillRect(0, 0, canvas.width, canvas.height);

    const lightX = state.player.x - camera.x + state.player.w / 2;
    const lightY = state.player.y - camera.y + state.player.h / 2;
    const heldItem = state.player.hotbar[state.player.selectedSlot];
    const holdingTorch = heldItem && (heldItem.id === BLOCK.TORCH || heldItem.id === Game.items.ITEM.FIREFLY_JAR || Game.carving?.parseItemId(heldItem.id)?.lit);
    const baseRadius = location.inCave ? 205 : 255;
    const baseStrength = location.inCave ? 0.78 : 0.62;
    const nearRadius = location.inCave ? 58 : 68;
    const nearStrength = location.inCave ? 0.56 : 0.48;
    const heldTorchRadius = holdingTorch ? (location.inCave ? 310 : 350) : 0;
    const heldTorchStrength = location.inCave ? 1 : 0.92;
    const worldLights = getLightSourcesInView(state, camera, canvas);
    const touchMode = !!(state.ui && state.ui.controlMode === 'touch');
    const cursorX = input && input.mouse ? input.mouse.x / VIEW_ZOOM : lightX + state.player.dir * 32;
    const cursorY = input && input.mouse ? input.mouse.y / VIEW_ZOOM : lightY;
    const lookAngle = Math.atan2(cursorY - lightY, cursorX - lightX);
    const coneSpread = Math.PI * 0.4089;

    maskCtx.save();
    maskCtx.globalCompositeOperation = 'destination-out';
    applyLight(maskCtx, lightX, lightY, 22, nearRadius, nearStrength);
    if (holdingTorch || touchMode) applyLight(maskCtx, lightX, lightY, 28, baseRadius, baseStrength);
    else applyLightCone(maskCtx, lightX, lightY, lookAngle, coneSpread, 30, baseRadius, baseStrength);
    if (heldTorchRadius > 0) applyLight(maskCtx, lightX, lightY, 38, heldTorchRadius, heldTorchStrength);
    for(const e of state.wildlife || []) {
      if(e.hp>0 && (e.kind==='firefly'||e.kind==='spirit'&&phaseInfo(state).phase==='night')) applyLight(maskCtx,e.x-camera.x,e.y-camera.y,3,e.kind==='spirit'?35:23,.65);
    }
    for(const [key,id] of Object.entries(state.carvedPumpkins||{})) {
      if(!Game.carving?.parseItemId(id)?.lit)continue;
      const [x,y]=key.split(',').map(Number);
      if(Math.abs(x*TILE-camera.x)<canvas.width/VIEW_ZOOM+TILE && Math.abs(y*TILE-camera.y)<canvas.height/VIEW_ZOOM+TILE) applyLight(maskCtx,x*TILE-camera.x+8,y*TILE-camera.y+8,15,100,.9);
    }
    for (const light of worldLights) {
      drawLamp(maskCtx,light);
    }
    maskCtx.restore();

    maskCtx.restore();
    ctx.drawImage(darknessMaskCanvas,0,0,darknessMaskCanvas.width*2,darknessMaskCanvas.height*2);
  }

  function getHoveredChest(state, camera, input, canvas) {
    if (!input.mouse || state.pause.open || state.crafting.open || state.gameOver) return null;
    if (state.worldMeta && (state.worldMeta.mode === 'spectator' || state.worldMeta.mode === 'hardcore_spectator')) return null;
    if (state.ui && state.ui.controlMode === 'touch') return null;
    if (input.mouse.x < 0 || input.mouse.y < 0 || input.mouse.x > canvas.width || input.mouse.y > canvas.height) return null;
    const tx = Math.floor((input.mouse.x / VIEW_ZOOM + camera.x) / TILE);
    const ty = Math.floor((input.mouse.y / VIEW_ZOOM + camera.y) / TILE);
    if (tx < 0 || ty < 0 || tx >= Game.constants.WORLD_W || ty >= WORLD_H) return null;
    if (getBlock(state, tx, ty) !== BLOCK.CHEST) return null;
    const dist = Math.hypot(
      tx * TILE + TILE / 2 - (state.player.x + state.player.w / 2),
      ty * TILE + TILE / 2 - (state.player.y + state.player.h / 2)
    );
    if (dist > 110) return null;
    return { tx, ty, sx: tx * TILE - camera.x, sy: ty * TILE - camera.y };
  }

  function getHoveredHuman(state, camera, input, canvas) {
    if (!input.mouse || state.pause.open || state.crafting.open || state.gameOver) return null;
    if (state.worldMeta && (state.worldMeta.mode === 'spectator' || state.worldMeta.mode === 'hardcore_spectator')) return null;
    if (state.ui && state.ui.controlMode === 'touch') return null;
    const human = Game.interaction.humanAtPointer(state, resolvePointerTarget(state, input, camera));
    return human && Game.interaction.canTradeWithHuman(state, human) ? human : null;
  }

  function getHoveredPortal(state, camera, input, canvas) {
    if (!input.mouse || state.pause.open || state.crafting.open || state.gameOver) return null;
    if (state.worldMeta && (state.worldMeta.mode === 'spectator' || state.worldMeta.mode === 'hardcore_spectator')) return null;
    if (state.ui && state.ui.controlMode === 'touch') return null;
    if (input.mouse.x < 0 || input.mouse.y < 0 || input.mouse.x > canvas.width || input.mouse.y > canvas.height) return null;
    const target = findUsablePortal(state, input, camera);
    if (!target) return null;
    return { tx: target.tx, ty: target.ty, sx: target.tx * TILE - camera.x, sy: target.ty * TILE - camera.y };
  }

  function drawChestHint(ctx, chest) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 225, 150, 0.95)';
    ctx.lineWidth = 2;
    ctx.strokeRect(chest.sx + 1, chest.sy + 1, TILE - 2, TILE - 2);
    ctx.fillStyle = 'rgba(255, 215, 120, 0.14)';
    ctx.fillRect(chest.sx + 1, chest.sy + 1, TILE - 2, TILE - 2);

    const label = 'Открыть сундук';
    ctx.font = '12px Arial';
    const textW = ctx.measureText(label).width;
    const boxW = textW + 12;
    const boxH = 20;
    const boxX = chest.sx + TILE / 2 - boxW / 2;
    const boxY = chest.sy - 24;
    ctx.fillStyle = 'rgba(15, 12, 8, 0.9)';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = 'rgba(255, 220, 150, 0.65)';
    ctx.lineWidth = 1;
    ctx.strokeRect(boxX + 0.5, boxY + 0.5, boxW - 1, boxH - 1);
    ctx.fillStyle = '#fff2cf';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, chest.sx + TILE / 2, boxY + boxH / 2 + 0.5);
    ctx.restore();
  }

  function drawHumanHint(ctx, human, camera) {
    const labels = (Game.tradeSystem && Game.tradeSystem.HUMAN_PROFESSION_LABELS) || {};
    const label = `${labels[human.profession] || 'Житель'}: ПКМ — торговать`;
    const sx = human.x - camera.x + human.w / 2;
    const sy = human.y - camera.y - 24;
    ctx.save();
    ctx.font = '12px Arial';
    const textW = ctx.measureText(label).width;
    const boxW = textW + 12;
    const boxH = 20;
    ctx.fillStyle = 'rgba(15, 12, 8, 0.9)';
    ctx.fillRect(sx - boxW / 2, sy, boxW, boxH);
    ctx.strokeStyle = 'rgba(160, 220, 255, 0.65)';
    ctx.lineWidth = 1;
    ctx.strokeRect(sx - boxW / 2 + 0.5, sy + 0.5, boxW - 1, boxH - 1);
    ctx.fillStyle = '#e6f7ff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, sx, sy + boxH / 2 + 0.5);
    ctx.restore();
  }

  function drawPortalHint(ctx, portal) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 140, 80, 0.95)';
    ctx.lineWidth = 2;
    ctx.strokeRect(portal.sx + 1, portal.sy + 1, TILE - 2, TILE - 2);
    ctx.fillStyle = 'rgba(255, 120, 64, 0.16)';
    ctx.fillRect(portal.sx + 1, portal.sy + 1, TILE - 2, TILE - 2);

    const label = 'Войти в портал';
    ctx.font = '12px Arial';
    const textW = ctx.measureText(label).width;
    const boxW = textW + 12;
    const boxH = 20;
    const boxX = portal.sx + TILE / 2 - boxW / 2;
    const boxY = portal.sy - 24;
    ctx.fillStyle = 'rgba(20, 10, 8, 0.92)';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = 'rgba(255, 160, 96, 0.65)';
    ctx.lineWidth = 1;
    ctx.strokeRect(boxX + 0.5, boxY + 0.5, boxW - 1, boxH - 1);
    ctx.fillStyle = '#ffe2c8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, portal.sx + TILE / 2, boxY + boxH / 2 + 0.5);
    ctx.restore();
  }

  function drawEchoPulseOverlay(ctx, state, renderCamera, time) {
    const pulse = state.echoPulse;
    if (!pulse || pulse.timer <= 0) return;
    const pulsePhase = 0.5 + 0.5 * Math.sin(time * 7);
    ctx.save();
    for (const ore of pulse.ores || []) {
      const sx = ore.tx * TILE - renderCamera.x;
      const sy = ore.ty * TILE - renderCamera.y;
      ctx.strokeStyle = `rgba(120,255,245,${0.55 + pulsePhase * 0.3})`;
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
      ctx.fillStyle = `rgba(90,220,255,${0.12 + pulsePhase * 0.1})`;
      ctx.fillRect(sx + 2, sy + 2, TILE - 4, TILE - 4);
    }
    for (const wall of pulse.passages || []) {
      const sx = wall.tx * TILE - renderCamera.x;
      const sy = wall.ty * TILE - renderCamera.y;
      ctx.strokeStyle = `rgba(255,220,120,${0.45 + pulsePhase * 0.25})`;
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + 3, sy + 3, TILE - 6, TILE - 6);
    }
    ctx.restore();

    ctx.save();
    ctx.font = '10px monospace';
    ctx.textAlign = 'center';
    for (const target of pulse.structures || []) {
      const sx = target.tx * TILE - renderCamera.x + TILE / 2;
      const sy = target.ty * TILE - renderCamera.y + TILE / 2;
      const ring = 8 + pulsePhase * 5;
      ctx.strokeStyle = `rgba(175,255,210,${0.5 + pulsePhase * 0.25})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, ring, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#e6fff1';
      ctx.fillText(target.label, sx, sy - 12);
    }
    ctx.restore();
  }

  function drawEndingScene(ctx, canvas, state) {
    const ending = state.endingScene;
    if (!ending || !ending.active) return;
    const progress = Math.max(0, ending.timer || 0);
    const lineSeconds = Math.max(0.8, ending.lineSeconds || 2);
    const visibleLines = Math.min(ending.lines.length, Math.floor(progress / lineSeconds) + 1);
    const touchMode = !!(state.ui && state.ui.controlMode === 'touch');
    const maxVisible = Math.max(8, Math.floor((canvas.height * 0.62) / (touchMode ? 24 : 30)));
    const startIndex = Math.max(0, visibleLines - maxVisible);
    const lines = ending.lines.slice(startIndex, visibleLines);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.92)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#f3ecd4';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `${touchMode ? 18 : 24}px Georgia, serif`;
    const lineHeight = touchMode ? 24 : 30;
    const startY = Math.max(92, canvas.height * 0.18);
    for (let i = 0; i < lines.length; i += 1) {
      ctx.fillText(lines[i], canvas.width / 2, startY + i * lineHeight);
    }
    ctx.font = `${touchMode ? 14 : 16}px Arial`;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(touchMode ? 'Тап или E, чтобы пропустить' : 'Клик или E, чтобы пропустить', canvas.width / 2, canvas.height - 42);
    ctx.restore();
  }

  function getHoveredPillow(state, camera, input, canvas) {
    if (!input.mouse || state.pause.open || state.crafting.open || state.gameOver || state.player.sleeping) return null;
    if (state.worldMeta && (state.worldMeta.mode === 'spectator' || state.worldMeta.mode === 'hardcore_spectator')) return null;
    if (state.ui && state.ui.controlMode === 'touch') return null;
    const target = findUsablePillow(state, input, camera);
    if (!target) return null;
    return { tx: target.tx, ty: target.ty, sx: target.tx * TILE - camera.x, sy: target.ty * TILE - camera.y };
  }

  function drawPillowHint(ctx, pillow) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 210, 220, 0.95)';
    ctx.lineWidth = 2;
    ctx.strokeRect(pillow.sx + 1, pillow.sy + 1, TILE - 2, TILE - 2);
    ctx.fillStyle = 'rgba(255, 214, 224, 0.16)';
    ctx.fillRect(pillow.sx + 1, pillow.sy + 1, TILE - 2, TILE - 2);
    const label = 'E: спать';
    ctx.font = '12px Arial';
    const textW = ctx.measureText(label).width;
    const boxW = textW + 12;
    const boxH = 20;
    const boxX = pillow.sx + TILE / 2 - boxW / 2;
    const boxY = pillow.sy - 24;
    ctx.fillStyle = 'rgba(24, 16, 18, 0.92)';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = 'rgba(255, 210, 220, 0.65)';
    ctx.lineWidth = 1;
    ctx.strokeRect(boxX + 0.5, boxY + 0.5, boxW - 1, boxH - 1);
    ctx.fillStyle = '#fff1f4';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, pillow.sx + TILE / 2, boxY + boxH / 2 + 0.5);
    ctx.restore();
  }

  function getHoveredDungeonSeal(state, camera, input, canvas) {
    if (!input.mouse || state.pause.open || state.crafting.open || state.gameOver) return null;
    if (state.worldMeta && (state.worldMeta.mode === 'spectator' || state.worldMeta.mode === 'hardcore_spectator')) return null;
    if (state.ui && state.ui.controlMode === 'touch') return null;
    const dungeon = state.fireDungeon;
    if (state.activeDimension !== 'fire' || !dungeon || dungeon.released || !hasFireDungeonKey(state)) return null;
    const tx = Math.floor((input.mouse.x / VIEW_ZOOM + camera.x) / TILE);
    const ty = Math.floor((input.mouse.y / VIEW_ZOOM + camera.y) / TILE);
    if (tx !== dungeon.sealX || ty !== dungeon.sealY) return null;
    const dist = Math.hypot(
      tx * TILE + TILE / 2 - (state.player.x + state.player.w / 2),
      ty * TILE + TILE / 2 - (state.player.y + state.player.h / 2)
    );
    if (dist > 110) return null;
    return { tx, ty, sx: tx * TILE - camera.x, sy: ty * TILE - camera.y };
  }

  function drawDungeonSealHint(ctx, seal) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 130, 100, 0.95)';
    ctx.lineWidth = 2;
    ctx.strokeRect(seal.sx + 1, seal.sy + 1, TILE - 2, TILE - 2);
    ctx.fillStyle = 'rgba(255, 96, 64, 0.16)';
    ctx.fillRect(seal.sx + 1, seal.sy + 1, TILE - 2, TILE - 2);
    const label = 'E: снять печать';
    ctx.font = '12px Arial';
    const textW = ctx.measureText(label).width;
    const boxW = textW + 12;
    const boxH = 20;
    const boxX = seal.sx + TILE / 2 - boxW / 2;
    const boxY = seal.sy - 24;
    ctx.fillStyle = 'rgba(20, 10, 8, 0.92)';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = 'rgba(255, 160, 96, 0.65)';
    ctx.lineWidth = 1;
    ctx.strokeRect(boxX + 0.5, boxY + 0.5, boxW - 1, boxH - 1);
    ctx.fillStyle = '#ffe2c8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, seal.sx + TILE / 2, boxY + boxH / 2 + 0.5);
    ctx.restore();
  }

  function drawTouchTarget(ctx, state, camera, input, time) {
    if (!(state.ui && state.ui.controlMode === 'touch') || !input.touchTarget || !input.touchTarget.active) return;
    const target = resolvePointerTarget(state, input, camera);
    if (!target) return;
    const { tx, ty } = target;
    const sx = tx * TILE - camera.x;
    const sy = ty * TILE - camera.y;
    const blockId = getBlock(state, tx, ty);
    const creativeLike = !!(state.worldMeta && (state.worldMeta.mode === 'creative' || state.worldMeta.mode === 'infinite_inventory'));
    const selectedBlockId = creativeLike ? selectedItemId(state) : selectedPlaceableId(state);
    const canPreviewPlacement = selectedBlockId && canPlaceBlock(state, tx, ty, selectedBlockId);
    if (canPreviewPlacement) {
      ctx.save();
      ctx.globalAlpha = 0.42 + 0.08 * Math.sin(time * 6);
      drawBlock(ctx, selectedBlockId, sx, sy, time);
      ctx.restore();
    } else if (blockId !== BLOCK.AIR) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
      ctx.restore();
    }
    ctx.save();
    ctx.strokeStyle = canPreviewPlacement ? 'rgba(120,255,180,0.96)' : 'rgba(255,230,120,0.96)';
    ctx.lineWidth = 2;
    ctx.strokeRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
    ctx.fillStyle = 'rgba(18,14,10,0.86)';
    ctx.fillRect(sx - 6, sy - 18, 64, 14);
    ctx.fillStyle = '#fff2cf';
    ctx.font = '10px Arial';
    ctx.textAlign = 'left';
    const previewLabel = canPreviewPlacement ? 'Тап ещё раз' : 'Цель';
    ctx.fillText(previewLabel, sx - 2, sy - 7);
    ctx.restore();
  }

  function getHoveredWaterCrystal(state, camera, input, canvas) {
    if (!input.mouse || state.pause.open || state.crafting.open || state.gameOver) return null;
    if (state.worldMeta && (state.worldMeta.mode === 'spectator' || state.worldMeta.mode === 'hardcore_spectator')) return null;
    if (state.ui && state.ui.controlMode === 'touch') return null;
    const target = findUsableWaterCrystal(state, input, camera);
    if (!target) return null;
    return { tx: target.tx, ty: target.ty, sx: target.tx * TILE - camera.x, sy: target.ty * TILE - camera.y };
  }

  function drawWaterCrystalHint(ctx, crystal, canTake) {
    ctx.save();
    ctx.strokeStyle = 'rgba(122, 232, 255, 0.95)';
    ctx.lineWidth = 2;
    ctx.strokeRect(crystal.sx + 1, crystal.sy + 1, TILE - 2, TILE - 2);
    ctx.fillStyle = 'rgba(104, 215, 240, 0.16)';
    ctx.fillRect(crystal.sx + 1, crystal.sy + 1, TILE - 2, TILE - 2);
    const label = canTake ? 'E: взять Кристалл воды' : 'Нужны все инструменты дружбы';
    ctx.font = '12px Arial';
    const textW = ctx.measureText(label).width;
    const boxW = textW + 12;
    const boxH = 20;
    const boxX = crystal.sx + TILE / 2 - boxW / 2;
    const boxY = crystal.sy - 24;
    ctx.fillStyle = 'rgba(8, 16, 20, 0.92)';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = 'rgba(122, 232, 255, 0.65)';
    ctx.lineWidth = 1;
    ctx.strokeRect(boxX + 0.5, boxY + 0.5, boxW - 1, boxH - 1);
    ctx.fillStyle = '#e9fdff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, crystal.sx + TILE / 2, boxY + boxH / 2 + 0.5);
    ctx.restore();
  }

  function drawWaterDomeHint(ctx, dome, canOpen) {
    ctx.save();
    ctx.strokeStyle = 'rgba(132, 226, 255, 0.92)';
    ctx.lineWidth = 2;
    ctx.strokeRect(dome.sx - 1, dome.sy - 1, dome.sw + 2, dome.sh + 2);
    ctx.fillStyle = 'rgba(120, 220, 255, 0.10)';
    ctx.fillRect(dome.sx, dome.sy, dome.sw, dome.sh);
    const label = canOpen ? 'E: убрать купол' : 'Нужен полный сет Брони дружбы';
    ctx.font = '12px Arial';
    const textW = ctx.measureText(label).width;
    const boxW = textW + 12;
    const boxH = 20;
    const boxX = dome.sx + dome.sw / 2 - boxW / 2;
    const boxY = dome.sy - 24;
    ctx.fillStyle = 'rgba(8, 16, 20, 0.92)';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = 'rgba(122, 232, 255, 0.65)';
    ctx.lineWidth = 1;
    ctx.strokeRect(boxX + 0.5, boxY + 0.5, boxW - 1, boxH - 1);
    ctx.fillStyle = '#e9fdff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, dome.sx + dome.sw / 2, boxY + boxH / 2 + 0.5);
    ctx.restore();
  }

  function hasFireDungeonKey(state) {
    return state.fireDungeon?.released || countItem(state, ITEM.FIRE_DUNGEON_KEY) > 0;
  }

  function getVisibleBlockId(state, tx, ty, id) {
    const airEntrance = state.airCaves && state.airCaves.entrance;
    if (
      state.activeDimension === 'overworld' &&
      airEntrance &&
      airEntrance.spawned &&
      !airEntrance.revealed &&
      !state.player.steamForm &&
      tx >= airEntrance.x0 && tx <= airEntrance.x1 &&
      ty >= airEntrance.y0 && ty <= airEntrance.y1 &&
      (id === BLOCK.AIR_ENTRANCE_FRAME || id === BLOCK.AIR_DIMENSION_PORTAL)
    ) {
      return BLOCK.AIR;
    }
    if (state.activeDimension !== 'fire' || !state.fireDungeon || hasFireDungeonKey(state)) return id;
    const d = state.fireDungeon;
    if (tx < d.x0 || tx > d.x1 || ty < d.y0 || ty > d.y1) return id;
    return state.biomeAt[tx] === 'lava_lake' ? BLOCK.BASALT : BLOCK.RED_EARTH;
  }

  function drawControlHints(ctx, canvas, state, input, camera) {
    const hints = Game.interaction.controlHints(state, input, camera);
    if (!hints.length) return;
    ctx.save();
    ctx.font = 'bold 13px Arial';
    const width = Math.max(...hints.map(([, text]) => ctx.measureText(text).width)) + 74;
    const x = canvas.width - width - 12;
    ctx.fillStyle = 'rgba(20, 17, 15, .81)';
    ctx.fillRect(x, 12, width, hints.length * 26 + 12);
    hints.forEach(([key, text], i) => {
      const y = 18 + i * 26;
      ctx.fillStyle = '#58432f';
      ctx.fillRect(x + 7, y + 2, 46, 22);
      ctx.fillStyle = '#ffdb99';
      ctx.textAlign = 'center';
      ctx.fillText(key, x + 30, y + 18);
      ctx.fillStyle = '#fff8ec';
      ctx.textAlign = 'left';
      ctx.fillText(text, x + 61, y + 18);
    });
    ctx.restore();
  }

  function drawFireDungeonGuide(ctx, canvas, state) {
    if (state.activeDimension !== 'fire' || !state.fireDungeon || state.fireDungeon.released || !hasFireDungeonKey(state)) return;
    const d = state.fireDungeon;
    const dx = d.centerX * TILE + TILE / 2 - (state.player.x + state.player.w / 2);
    const dy = d.centerY * TILE + TILE / 2 - (state.player.y + state.player.h / 2);
    const angle = Math.atan2(dy, dx);
    const cx = canvas.width / 2;
    const cy = 36;
    const len = 26;
    ctx.save();
    ctx.translate(cx, cy);

    ctx.fillStyle = 'rgba(25,12,8,0.88)';
    ctx.fillRect(-32, -32, 64, 64);
    ctx.strokeStyle = 'rgba(255,145,90,0.55)';
    ctx.strokeRect(-31.5, -31.5, 63, 63);
    ctx.rotate(angle);
    ctx.fillStyle = '#ffb982';
    ctx.beginPath();
    ctx.moveTo(len, 0);
    ctx.lineTo(-10, -7);
    ctx.lineTo(-10, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-25, -2, 15, 4);
    ctx.restore();
    ctx.fillStyle = '#ffe3ca';
    ctx.font = '12px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('Ключ указывает на огненную темницу', cx, cy + 46);
    ctx.textAlign = 'left';
  }

  function drawAirEntranceGuide(ctx, canvas, state) {
    if (state.activeDimension !== 'overworld' || !state.player.steamForm || !state.airCaves || !state.airCaves.lightGuide) return;
    const guide = state.airCaves.lightGuide;
    const dx = guide.x - (state.player.x + state.player.w / 2);
    const dy = guide.y - (state.player.y + state.player.h / 2);
    const distanceSq = dx * dx + dy * dy;
    if (distanceSq < 56 * 56) return;
    const distance = Math.max(1, Math.sqrt(distanceSq));
    const nx = dx / distance;
    const ny = dy / distance;
    const angle = Math.atan2(dy, dx);
    const cx = canvas.width / 2 + nx * Math.min(canvas.width * 0.28, 240);
    const cy = canvas.height * 0.24 + ny * Math.min(canvas.height * 0.12, 88);
    ctx.save();

    const glow = ctx.createRadialGradient(cx, cy, 6, cx, cy, 72);
    glow.addColorStop(0, 'rgba(236,251,255,0.98)');
    glow.addColorStop(0.24, 'rgba(181,232,255,0.78)');
    glow.addColorStop(0.6, 'rgba(118,191,255,0.26)');
    glow.addColorStop(1, 'rgba(118,191,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 72, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(cx, cy);
    ctx.rotate(angle);
    const beam = ctx.createLinearGradient(-136, 0, 136, 0);
    beam.addColorStop(0, 'rgba(150,220,255,0)');
    beam.addColorStop(0.18, 'rgba(150,220,255,0.18)');
    beam.addColorStop(0.5, 'rgba(228,248,255,0.68)');
    beam.addColorStop(0.82, 'rgba(150,220,255,0.18)');
    beam.addColorStop(1, 'rgba(150,220,255,0)');
    ctx.fillStyle = beam;
    roundRect(ctx, -136, -10, 272, 20, 10);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = 'rgba(12,20,28,0.78)';
    roundRect(ctx, canvas.width / 2 - 168, 32, 336, 34, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(190,236,255,0.34)';
    ctx.strokeRect(canvas.width / 2 - 168, 32, 336, 34);
    ctx.fillStyle = '#eefbff';
    ctx.font = '12px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('Иди за светом и узнаешь новую тайну.', canvas.width / 2, 54);
    ctx.textAlign = 'left';
  }

  // Keep static masonry in bounded 16x16 chunks. Compare actual cells so
  // mining, layer changes and world loads are visible on the very next frame.
  const masonry = new Set([BLOCK.SILT, BLOCK.CRACKED_SOIL, BLOCK.STONE, BLOCK.DEEPSTONE, BLOCK.BLACKSTONE, BLOCK.DIRT,
    BLOCK.PLANK, BLOCK.SANDSTONE, BLOCK.SAND, BLOCK.PATH, BLOCK.BEDROCK, BLOCK.BASALT, BLOCK.ASH_STONE, BLOCK.RED_EARTH]);
  const masonryChunks = new Map();
  function drawMasonry(ctx,state,camera,startX,startY,endX,endY) {
    const size = 16;
    for (let y0=startY-startY%size; y0<=endY; y0+=size) {
      for (let x0=startX-startX%size; x0<=endX; x0+=size) {
        const key = (Game.graphics?.enabled ? Game.constants.WORLD_W*WORLD_H : 0) + y0*Game.constants.WORLD_W+x0;
        let chunk = masonryChunks.get(key);
        if (!chunk) {
          const image = document.createElement('canvas');
          image.width = image.height = size*TILE;
          chunk = {image, ctx:image.getContext('2d'), ids:new Uint16Array(size*size)};
        }
        masonryChunks.delete(key);
        masonryChunks.set(key,chunk);
        if (masonryChunks.size>64) masonryChunks.delete(masonryChunks.keys().next().value);
        for (let dy=0; dy<size && y0+dy<WORLD_H; dy++) {
          const row = state.world[y0+dy];
          for (let dx=0; dx<size && x0+dx<Game.constants.WORLD_W; dx++) {
            const id = row[x0+dx], i = dy*size+dx;
            const tile = masonry.has(id) && Game.layers.at(state,x0+dx,y0+dy)===1 ? id : 0;
            if (chunk.ids[i]===tile) continue;
            chunk.ids[i]=tile;
            chunk.ctx.clearRect(dx*TILE,dy*TILE,TILE,TILE);
            if (tile) drawBlock(chunk.ctx,tile,dx*TILE,dy*TILE,0,0,(dx & 3) + 4*(dy & 3));
          }
        }
        ctx.drawImage(chunk.image,x0*TILE-camera.x,y0*TILE-camera.y);
      }
    }
  }

  function drawFlow(ctx, flow, lava, x, y, time) {
    ctx.fillStyle = lava ? 'rgba(255,215,95,0.28)' : 'rgba(175,235,255,0.25)';
    ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = lava ? '#ffdf86' : '#b5efff';
    const offset = Math.floor(time * (lava ? 10 : 20)) % (TILE - 3);
    if (flow.dy) ctx.fillRect(x + 6, y + offset, 2, 4);
    else ctx.fillRect(x + (flow.dx > 0 ? offset : TILE - 4 - offset), y + 7, 4, 2);
  }

  function draw(ctx, canvas, state, camera, input) {
    const time = performance.now() / 1000;
    ctx.imageSmoothingEnabled = !Game.graphics?.enabled;
    const quake = state.quake;
    const quakeStrength = quake ? Math.max(0, quake.strength || 0) * Math.min(1, (quake.timer || 0) / 1.1) : 0;
    const renderCamera = quakeStrength > 0.01
      ? {
          ...camera,
          x: camera.x + Math.sin(time * 42) * quakeStrength,
          y: camera.y + Math.cos(time * 37) * quakeStrength * 0.7,
        }
      : camera;
    const view = { width: canvas.width / VIEW_ZOOM, height: canvas.height / VIEW_ZOOM };
    const phase = phaseInfo(state);
    const weather = getWeatherState(state);
    const playerTileX = Math.floor((state.player.x + state.player.w / 2) / TILE);
    const playerTileY = Math.floor((state.player.y + state.player.h / 2) / TILE);
    const location = getLocationInfo(state, playerTileX, playerTileY);
    const inFireDimension = state.activeDimension === 'fire';
    const caveDarkness = inFireDimension ? 0.42 : location.inCave ? 0.72 : 0;
    const darkness = Game.dayCycle.darknessForPlayer(state.player, phase, caveDarkness);
    const skyTop = inFireDimension
      ? '#070304'
      : phase.phase === 'night'
        ? '#08111f'
        : phase.phase === 'sunset'
          ? '#ce6370'
          : phase.phase === 'sunrise'
            ? '#ffbf75'
            : '#7ec8ff';
    const skyBottom = inFireDimension ? '#341017' : phase.phase === 'night' ? '#13243d' : phase.phase==='sunset'?'#ffdf92':'#cfefff';
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, skyTop);
    gradient.addColorStop(1, skyBottom);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if(state.activeDimension==='end'&&state.worldMeta.interworld){
      ctx.fillStyle=state.endWorldMeta.bossDefeated?'#183453':'#100f2b';
      ctx.fillRect(0,0,canvas.width,canvas.height);
      for(let i=0;i<280;i++){
        ctx.fillStyle=i%4?'#a698d6':'#fff7cd';
        ctx.fillRect((i*179.34)%canvas.width,(i*i*31+canvas.height-renderCamera.y*.08)%canvas.height,2,2);
      }
    }else if (!inFireDimension) drawNightStars(ctx, canvas, phase, weather, time);

    if (Game.graphics?.enabled && !inFireDimension && !location.inCave && state.activeDimension!=='end') Game.graphics.sky(ctx,canvas,renderCamera,phase.phase,time);
    const tint = weatherTint(weather.type, weather.intensity);
    if (tint) {
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    if (!inFireDimension && state.activeDimension!=='end') {
      const skyProgress = (state.cycleTime % CYCLE) / CYCLE;
      const daylight=phase.phase==='day'||phase.phase==='sunset';
      const arc=daylight?(state.cycleTime%CYCLE)/(Game.constants.DAY+Game.constants.SUNSET):skyProgress;
      const celestialX = canvas.width * (daylight?.12+.76*arc:arc);
      const celestialY = daylight?canvas.height*(.54-.45*Math.sin(arc*Math.PI)):80-Math.sin(arc*Math.PI)*140;
      ctx.save();
      ctx.globalAlpha = weatherCelestialAlpha(weather.type, weather.intensity);
      ctx.beginPath();
      ctx.fillStyle = phase.phase === 'night' ? '#e9edf5' : '#ffd84d';
      ctx.arc(celestialX, celestialY, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.scale(VIEW_ZOOM, VIEW_ZOOM);

    const startX = Math.max(0, Math.floor(renderCamera.x / TILE));
    const endX = Math.min(Game.constants.WORLD_W - 1, Math.ceil((renderCamera.x + view.width) / TILE));
    const startY = Math.max(0, Math.floor(renderCamera.y / TILE));
    const endY = Math.min(WORLD_H - 1, Math.ceil((renderCamera.y + view.height) / TILE) + 1);

    Game.backgroundRenderer.draw(ctx, state.backdrop, renderCamera, startX, startY, endX, endY);

    Game.unknown?.masonry(ctx,state,renderCamera,startX,startY,endX,endY);
    const sandyWorld = state.worldMeta.worldType === 'single_biome' &&
      ['beach', 'oasis', 'dry_oasis'].includes(state.worldMeta.singleBiome);
    const cachedTerrain = ((state.worldMeta.worldType === 'infinite_village' || sandyWorld) && state.activeDimension === 'overworld') ||
      (Game.graphics?.enabled && !Game.christmas?.isWorld(state) && !Game.horror?.isWorld(state));
    if (cachedTerrain) drawMasonry(ctx,state,renderCamera,startX,startY,endX,endY);
    const details = Game.graphics?.enabled;
    const christmasTerrain = Game.christmas?.isWorld(state);
    const mountedLights = [];
    const hiddenDungeon=inFireDimension&&state.fireDungeon&&!hasFireDungeonKey(state);
    const art=state.worldMeta.interworld&&Game.interworldArt;
    for (let y = startY; y <= endY; y += 1) {
      for (let x = startX; x <= endX; x += 1) {
        const raw=state.world[y][x];
        const id = hiddenDungeon || state.activeDimension==='overworld' ? getVisibleBlockId(state,x,y,raw) : raw;
        if (id === BLOCK.AIR) continue;
        const sx = x * TILE - renderCamera.x;
        const sy = y * TILE - renderCamera.y;
        const secondLayer = Game.layers.at(state, x, y) === 2;
        if (secondLayer && state.wallTorches?.[`${x},${y}`]) mountedLights.push({sx, sy, x, y});
        if (cachedTerrain && raw===id && masonry.has(id) && Game.layers.at(state,x,y)===1) continue;
        const flow = (id === BLOCK.WATER || id === BLOCK.LAVA) && state.fluidFlows?.[`${x},${y}`];
        if (!flow && !secondLayer && (id===BLOCK.WATER||id===BLOCK.LAVA) && id===raw && !hiddenDungeon) {
          // Reuse a four-column texture cycle. Leave flowing cells to drawFlow.
          let n=1;
          while(n<32&&x+n<=endX&&state.world[y][x+n]===id&&
            !state.fluidFlows?.[`${x+n},${y}`]&&Game.layers.at(state,x+n,y)===1)n++;
          const frame=details&&!Game.graphics.reduced?Math.floor(time*5)%8:0;
          const strip=Game.graphics.sprite('liquid:'+id+':'+details+':'+frame,36*TILE,TILE,c=>{
            for(let i=0;i<36;i++)drawBlock(c,id,i*TILE,0,frame/5,0,i%4);
          },false);
          ctx.drawImage(strip,(x%4)*TILE,0,n*TILE,TILE,sx,sy,n*TILE,TILE);
          x+=n-1;
          continue;
        }
        if (id===BLOCK.ECHO_WIRE && state.activeDimension==='underground') {
          const temple=state.undergroundWorldMeta?.echoTemple;
          if(temple?.ancient && Math.abs(x-temple.coreX)<=8 && y>=temple.y0 && y<=temple.y1){
            const dx=x-temple.coreX;
            const key=dx<0?Game.items.ITEM.DEPTH_CRYSTAL:dx>0?Game.items.ITEM.RIFT_CRYSTAL:Game.items.ITEM.LAKE_CRYSTAL;
            const power=temple.inserted[key]?(dx<0?'#d289ff':dx>0?'#ff9b66':'#7aeafa'):'#69608a';
            Game.ancientArt.tile(ctx,id,sx,sy,TILE,time,0,power);
            continue;
          }
        }
        if (!flow && christmasTerrain && Game.christmasRenderer.drawTerrainBlock(ctx, id, sx, sy, secondLayer)) continue;
        if (!flow && secondLayer && drawSecondLayerBlock(ctx, id, sx, sy)) continue;
        ctx.save();
        if (secondLayer) ctx.filter = 'brightness(0.65)';
        if (
          id === BLOCK.FIRE_SEAL &&
          state.activeDimension === 'fire' &&
          state.fireDungeon &&
          x === state.fireDungeon.sealX &&
          y === state.fireDungeon.sealY
        ) {
          drawDungeonSeal(ctx, sx, sy, time);
        } else if (id === BLOCK.DOOR) {
          const door = getDoorAt(state, x, y);
          drawDoor(ctx, sx, sy, !!(door && door.open), !!(door && door.upper));
        } else {
          if (!Game.caveRenderer.drawOre(ctx, state, id, x, y, sx, sy) &&
              !Game.caveRenderer.drawFormation(ctx, state, id, x, y, sx, sy))
            drawBlock(ctx, id, sx, sy, time, state.farming?.plants?.[`${x},${y}`]?.elapsed || 0, (x & 3) + 4*(y & 3));
          if (flow) drawFlow(ctx, flow, id === BLOCK.LAVA, sx, sy, time);
          if (details) Game.graphics.particles(ctx,id,sx,sy,x,y,time);
          if(state.carvedPumpkins?.[`${x},${y}`]) Game.carving?.drawFace(ctx,state.carvedPumpkins[`${x},${y}`],sx,sy,TILE);
        }
        ctx.restore();
      }
    }

    for (const {sx, sy, x, y} of mountedLights) {
      drawBlock(ctx, BLOCK.TORCH, sx, sy, time);
      if (details) Game.graphics.particles(ctx, BLOCK.TORCH, sx, sy, x, y, time);
    }

    const hoveredChest = getHoveredChest(state, renderCamera, input, canvas);
    const hoveredHuman = getHoveredHuman(state, renderCamera, input, canvas);
    const hoveredPortal = getHoveredPortal(state, renderCamera, input, canvas);
    const hoveredPillow = getHoveredPillow(state, renderCamera, input, canvas);
    const hoveredDungeonSeal = getHoveredDungeonSeal(state, renderCamera, input, canvas);
    const hoveredWaterCrystal = getHoveredWaterCrystal(state, renderCamera, input, canvas);
    const dome = getDomeActionTarget ? getDomeActionTarget(state) : null;
    if (hoveredChest) drawChestHint(ctx, hoveredChest);
    if (hoveredHuman) drawHumanHint(ctx, hoveredHuman, renderCamera);
    if (hoveredPortal) drawPortalHint(ctx, hoveredPortal);
    if (hoveredPillow) drawPillowHint(ctx, hoveredPillow);
    if (hoveredDungeonSeal) drawDungeonSealHint(ctx, hoveredDungeonSeal);
    if (hoveredWaterCrystal) drawWaterCrystalHint(ctx, hoveredWaterCrystal, hasAllFriendshipTools(state));
    if (dome) drawWaterDomeHint(ctx, {
      sx: dome.x0 * TILE - renderCamera.x,
      sy: dome.y0 * TILE - renderCamera.y,
      sw: (dome.x1 - dome.x0 + 1) * TILE,
      sh: (dome.y1 - dome.y0 + 1) * TILE,
    }, Game.combat.hasFullFriendshipArmor(state));
    drawEchoPulseOverlay(ctx, state, renderCamera, time);
    drawTouchTarget(ctx, state, renderCamera, input, time);

    if (state.breaking) {
      const px = state.breaking.tx * TILE - renderCamera.x;
      const py = state.breaking.ty * TILE - renderCamera.y;
      const ratio = clamp(state.breaking.progress / state.breaking.need, 0, 1);
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 1, py + 1, TILE - 2, TILE - 2);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(px + 2, py + TILE - 4, (TILE - 4) * ratio, 2);
    }

    for (const food of state.foods) {
      if(food.stuck){
        Game.pastArt.arrow(ctx,food.x+4-renderCamera.x,food.y+4-renderCamera.y,food.stuck.angle);
        continue;
      }
      if (food.itemId != null) drawItem(ctx, food.itemId, food.x - renderCamera.x, food.y - renderCamera.y, 14);
      else {
        ctx.fillStyle = '#d88b39';
        ctx.fillRect(food.x - renderCamera.x, food.y - renderCamera.y, food.w, food.h);
        ctx.fillStyle = '#7a3c0b';
        ctx.fillRect(food.x - renderCamera.x + 2, food.y - renderCamera.y + 2, 4, 4);
      }
    }
    if (state.undergroundWorldMeta && state.undergroundWorldMeta.finalAmuletFall) {
      const fall = state.undergroundWorldMeta.finalAmuletFall;
      drawItem(ctx, ITEM.FINAL_AMULET, fall.x - renderCamera.x, fall.y - renderCamera.y, 18);
    }

    const visible = npc => npc.x >= renderCamera.x-48 && npc.x <= renderCamera.x+view.width+48 &&
      npc.y >= renderCamera.y-48 && npc.y <= renderCamera.y+view.height+144;
    for (const animal of state.animals) if (visible(animal)) drawSheep(ctx, animal, renderCamera, time);
    if(art)art.atmosphere(ctx,state,renderCamera,time,view);
    for (const zombie of state.zombies) if(visible(zombie))drawZombie(ctx, zombie, renderCamera, time);
    for (const spider of state.spiders) if(visible(spider))drawSpider(ctx, spider, renderCamera, time);
    for(const [list,kind,paint] of [[state.fireGuards,'fire',drawFireGuard],[state.waterfolk,'water',drawWaterfolk],[state.windfolk,'air',drawWindfolk]]){
      for(const actor of list||[]){
        if(!visible(actor))continue;
        if(art&&actor.chief){art.king(ctx,state,actor,renderCamera,time,kind);continue;}
        if(actor.bowing){ctx.save();ctx.translate(0,(actor.y+actor.h-renderCamera.y)*.32);ctx.scale(1,.68);}
        paint(ctx,actor,renderCamera,time);
        if(art&&!actor.sleeping)art.resident(ctx,state,actor,renderCamera,time,kind);
        if(actor.bowing)ctx.restore();
      }
    }
    for (const human of state.humans || []) {
      if (!visible(human)) continue;
      if (human.profession === 'smith' && human.state === 'work' && human.atWork) {
        const sx = human.x - renderCamera.x + 14;
        const sy = human.y - renderCamera.y - 90;
        for (let i=0; i<5; i++) {
          const t = (time*0.42+i/5)%1;
          ctx.fillStyle = `rgba(126,120,117,${0.6*(1-t)})`;
          ctx.fillRect(Math.round(sx+12*t+4*Math.sin(time+t*6)),Math.round(sy-t*36),5+6*t,5+6*t);
        }
      }
      drawHuman(ctx, human, renderCamera, time);
    }
    for (const dwarf of state.dwarves || []) if (visible(dwarf)) drawDwarf(ctx, state, dwarf, renderCamera, time);
    if (state.activeDimension === 'underground' && state.undergroundWorldMeta && state.undergroundWorldMeta.king) {
      for (const keeper of state.undergroundWorldMeta.keepers || []) drawUndergroundKeeper(ctx, keeper, renderCamera, time);
      if(art){
        for(const actor of state.undergroundWorldMeta.residents||[])if(visible(actor))art.resident(ctx,state,actor,renderCamera,time,'underground');
        art.king(ctx,state,state.undergroundWorldMeta.king,renderCamera,time,'underground');
      }else drawUndergroundKing(ctx, state.undergroundWorldMeta.king, renderCamera, time);
    }
    if(art&&state.friendlyFireKing)art.king(ctx,state,state.friendlyFireKing,renderCamera,time,'fire');
    else if (state.friendlyFireKing) drawFriendlyFireKing(ctx, state.friendlyFireKing, renderCamera, time);
    if (state.fireBoss) drawFireBoss(ctx, state.fireBoss, renderCamera, time);
    if (state.fireBoss) drawBossHealthBar(ctx, state.fireBoss, renderCamera);
    if (state.fireKing) drawFireKing(ctx, state.fireKing, renderCamera, time);
    if (state.fireKing) drawBossHealthBar(ctx, state.fireKing, renderCamera);
    if (state.kraken) drawKraken(ctx, state.kraken, renderCamera, time);
    if (state.kraken) drawBossHealthBar(ctx, state.kraken, renderCamera);
    if (state.goldenFlowerGuardian) drawGoldenFlowerGuardian(ctx, state.goldenFlowerGuardian, renderCamera, time);
    if (state.goldenFlowerGuardian) drawBossHealthBar(ctx, state.goldenFlowerGuardian, renderCamera);
    if (state.airGuardian) drawAirGuardian(ctx, state.airGuardian, renderCamera, time);
    if (state.airGuardian) drawBossHealthBar(ctx, state.airGuardian, renderCamera);
    if (state.airThief) drawAirThief(ctx, state.airThief, renderCamera, time);
    if (state.airThief) drawBossHealthBar(ctx, state.airThief, renderCamera);
    if (state.evilTrunk) drawEvilTrunk(ctx, state.evilTrunk, renderCamera, time);
    if(art)art.bosses(ctx,state,renderCamera,time);
    if (state.evilTrunk) drawBossHealthBar(ctx, state.evilTrunk, renderCamera);

    Game.christmasRenderer?.draw(ctx,state,renderCamera,time);
    Game.horrorRenderer?.cracks(ctx,state,renderCamera);
    Game.horrorRenderer?.draw(ctx,state,renderCamera);
    Game.wildlife?.draw(ctx,state,renderCamera);
    Game.ancientArt?.actors(ctx,state,renderCamera,time);
    Game.pastArt?.effects(ctx,state,renderCamera,time);
    if (!state.player.sandTime) drawPlayer(ctx, state, renderCamera, time);
    Game.horrorRenderer?.mist(ctx,state,renderCamera,canvas.width / VIEW_ZOOM,canvas.height / VIEW_ZOOM);

    if (state.firePyramid && state.firePyramid.ritual && state.firePyramid.ritual.active) {
      const beamX = state.firePyramid.lavaX * TILE - renderCamera.x + TILE / 2;
      const beamBottom = state.firePyramid.lavaY * TILE - renderCamera.y + TILE / 2;
      let alpha = 0.85;
      if (state.firePyramid.ritual.phase === 'beam_rise') alpha = 0.55 + 0.3 * Math.min(1, state.firePyramid.ritual.timer / 1.6);
      if (state.firePyramid.ritual.phase === 'beam_fade') alpha = 0.85 * Math.max(0, 1 - state.firePyramid.ritual.timer / 0.9);
      const width = 18;
      const grad = ctx.createLinearGradient(beamX, 0, beamX, beamBottom);
      grad.addColorStop(0, `rgba(255,248,200,${alpha})`);
      grad.addColorStop(0.4, `rgba(255,168,64,${alpha})`);
      grad.addColorStop(1, `rgba(255,92,20,${alpha * 0.92})`);
      ctx.fillStyle = grad;
      ctx.fillRect(beamX - width / 2, 0, width, Math.max(0, beamBottom));
      ctx.fillStyle = `rgba(255,240,180,${alpha * 0.45})`;
      ctx.fillRect(beamX - 4, 0, 8, Math.max(0, beamBottom));
    }

    if (state.waterWell && state.waterWell.ritual && state.waterWell.ritual.active) {
      const beamX = state.waterWell.centerX * TILE - renderCamera.x + TILE / 2;
      const beamBottom = state.waterWell.waterY0 * TILE - renderCamera.y + TILE / 2;
      let alpha = 0.82;
      if (state.waterWell.ritual.phase === 'beam_rise') alpha = 0.48 + 0.32 * Math.min(1, state.waterWell.ritual.timer / 0.9);
      if (state.waterWell.ritual.phase === 'beam_fade') alpha = 0.82 * Math.max(0, 1 - state.waterWell.ritual.timer / 0.8);
      const width = 16;
      const grad = ctx.createLinearGradient(beamX, 0, beamX, beamBottom);
      grad.addColorStop(0, `rgba(236,252,255,${alpha})`);
      grad.addColorStop(0.4, `rgba(132,226,255,${alpha})`);
      grad.addColorStop(1, `rgba(74,158,255,${alpha * 0.92})`);
      ctx.fillStyle = grad;
      ctx.fillRect(beamX - width / 2, 0, width, Math.max(0, beamBottom));
      ctx.fillStyle = `rgba(235,252,255,${alpha * 0.46})`;
      ctx.fillRect(beamX - 3, 0, 6, Math.max(0, beamBottom));
    }
    drawAirEntranceGuide(ctx, canvas, state);

    if (state.worldMeta.unknown) Game.unknown.draw(ctx,state,renderCamera,view);
    if (darkness > 0) drawDarknessMask(ctx, view, state, renderCamera, input, location, darkness);
    Game.shows?.draw(ctx,state,renderCamera);
    if (state.relics) Game.drawRelics(ctx, state, renderCamera, view, time);

    ctx.restore();

    if (input?.hideHud) return;
    if (state.attackFlash > 0) {
      ctx.fillStyle = `rgba(255,0,0,${state.attackFlash * 0.5})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    if (weather.intensity > .02 && weather.type === WEATHER.FOG) drawFog(ctx, canvas, time, weather.intensity);
    if (weather.intensity > .02 && weather.type === WEATHER.HEAT_HAZE) drawHeatHaze(ctx, canvas, time, weather.intensity);
    Game.precipitation.draw(ctx, canvas, state, renderCamera, weather, time, location.inCave);
    Game.horrorRenderer?.storm(ctx,canvas,state,renderCamera);
    drawSpeechBubbles(ctx, canvas, state, renderCamera);

    drawUI(ctx, canvas, state, phase);
    drawControlHints(ctx, canvas, state, input, camera);
    drawFireDungeonGuide(ctx, canvas, state);
    drawCraftingOverlay(ctx, canvas, state, input);
    drawPauseOverlay(ctx, canvas, state);
    drawEndingScene(ctx, canvas, state);

    if (state.gameOver && state.hardcoreDeath) {
      const layout = getHardcoreDeathLayout(canvas, state);
      ctx.fillStyle = 'rgba(0,0,0,0.78)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      if (Game.horror?.defeated(state)) Game.entityRenderer.drawZombie(ctx, { x: canvas.width / 2 - 6, y: layout.panel.y + 14, vx: 0 }, {x:0,y:0}, 0);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      const touchMode = !!(state.ui && state.ui.controlMode === 'touch');
      ctx.font = `bold ${touchMode ? 28 : 38}px Arial`;
      ctx.fillText(Game.horror?.defeated(state) ? 'Ты превратился в зомби. Конец игры.' : 'Ты больше не можешь продолжать игру', canvas.width / 2, layout.panel.y + 64, canvas.width - 24);
      ctx.font = `${touchMode ? 16 : 20}px Arial`;
      ctx.fillText(Game.horror?.defeated(state) ? 'Пять смертей. Страшный мир проигран.' : 'Этот хардкорный мир нужно удалить или остаться в безвыходном спектаторе.', canvas.width / 2, layout.panel.y + 104, canvas.width - 24);
      for (const button of layout.buttons) {
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(button.x, button.y, button.w, button.h);
        ctx.strokeStyle = 'rgba(255,255,255,0.2)';
        ctx.strokeRect(button.x, button.y, button.w, button.h);
        if (details) Game.graphics.frame(ctx,button);
        ctx.fillStyle = '#fff';
        ctx.font = `bold ${touchMode ? 18 : 20}px Arial`;
        ctx.fillText(button.label, button.x + button.w / 2, button.y + button.h / 2 + 6);
      }
      ctx.textAlign = 'left';
    } else if (state.gameOver) {
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      const touchMode = !!(state.ui && state.ui.controlMode === 'touch');
      ctx.font = `bold ${touchMode ? 34 : 42}px Arial`;
      ctx.fillText('КОНЕЦ ИГРЫ', canvas.width / 2, canvas.height / 2 - 10);
      ctx.font = `${touchMode ? 18 : 20}px Arial`;
      ctx.fillText(touchMode ? 'Тап по экрану, чтобы начать заново' : 'Нажми R, чтобы начать заново', canvas.width / 2, canvas.height / 2 + 30);
      ctx.textAlign = 'left';
    }
  }

  function getHardcoreDeathLayout(canvas, state) {
    const mobile = canvas.width < 900;
    const panelW = Math.min(canvas.width - 24, mobile ? 360 : 560);
    const panelH = mobile ? 250 : 270;
    const x = Math.floor((canvas.width - panelW) / 2);
    const y = Math.floor((canvas.height - panelH) / 2);
    const buttonH = mobile ? 42 : 48;
    return {
      panel: { x, y, w: panelW, h: panelH },
      buttons: [
        { id: 'hardcore_delete', label: 'Удалить мир', x: x + 24, y: y + panelH - 98, w: panelW - 48, h: buttonH },
        { id: Game.horror?.defeated(state) ? 'horror_menu' : 'hardcore_spectator', label: Game.horror?.defeated(state) ? 'В главное меню' : 'Перейти в режим спектатора', x: x + 24, y: y + panelH - 44, w: panelW - 48, h: buttonH },
      ],
    };
  }

  Game.renderer = { draw, getHardcoreDeathLayout };
})();
