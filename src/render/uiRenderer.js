(() => {
  const Game = window.MC2D;
  const { TILE, HOTBAR_SIZE, BREATH_MAX, BREATH_CELL_SECONDS } = Game.constants;
  const { getLocationInfo } = Game.world;
  const { drawItem, drawDurabilityBar } = Game.itemRenderer;
  const { getArmorValue, getMaxHealth } = Game.combat;

  function isMobileUi(canvas, state) {
    return !!(state.ui && state.ui.controlMode === 'touch') || canvas.width < 900;
  }

  function getHotbarLayout(canvas, state) {
    const mobile = isMobileUi(canvas, state);
    const box = mobile ? Math.min(36, Math.floor((canvas.width - 40) / HOTBAR_SIZE)) : 44;
    const gap = mobile ? 4 : 6;
    const total = HOTBAR_SIZE * box + (HOTBAR_SIZE - 1) * gap;
    const startX = Math.floor((canvas.width - total) / 2);
    const y = canvas.height - (mobile ? 54 : 62);
    const slots = [];
    for (let i = 0; i < HOTBAR_SIZE; i += 1) slots.push({ x: startX + i * (box + gap), y, w: box, h: box });
    return { mobile, box, gap, startX, y, slots };
  }

  function drawHotbar(ctx, canvas, state) {
    const layout = getHotbarLayout(canvas, state);

    for (let i = 0; i < HOTBAR_SIZE; i += 1) {
      const rect = layout.slots[i];
      const slot = state.player.hotbar[i];
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      ctx.lineWidth = i === state.player.selectedSlot ? 3 : 2;
      ctx.strokeStyle = i === state.player.selectedSlot ? '#ffffff' : 'rgba(255,255,255,0.35)';
      ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
    if (Game.graphics?.enabled) Game.graphics.frame(ctx, rect, i === state.player.selectedSlot);
      ctx.fillStyle = '#fff';
      ctx.font = `${layout.mobile ? 10 : 12}px Arial`;
      ctx.fillText(String(i + 1), rect.x + 4, rect.y + (layout.mobile ? 11 : 13));

      if (slot.id && slot.count > 0) {
        const itemSize = layout.mobile ? 20 : 24;
        drawItem(ctx, slot.id, rect.x + (rect.w - itemSize) / 2, rect.y + 8, itemSize);
        if (slot.count > 1) {
          ctx.fillStyle = '#fff';
          ctx.font = `${layout.mobile ? 10 : 12}px Arial`;
          ctx.fillText(String(slot.count), rect.x + rect.w - (layout.mobile ? 14 : 18), rect.y + rect.h - 7);
        }
        drawDurabilityBar(ctx, slot, rect.x, rect.y + rect.h, rect.w);
      }
    }
  }

  function drawBreath(ctx, canvas, state, top) {
    if (!state.player.inWater) return;
    const mobile = isMobileUi(canvas, state);
    const fullCells = Math.ceil(state.player.breath / BREATH_CELL_SECONDS);
    const x0 = 24;
    const y = top ?? (mobile ? 118 : 180);
    const cellSize = mobile ? 10 : 12;
    const step = mobile ? 14 : 16;

    for (let i = 0; i < BREATH_MAX; i += 1) {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.strokeRect(x0 + i * step, y, cellSize, cellSize);
      if (i < fullCells) {
        ctx.fillStyle = '#8fe8ff';
        ctx.fillRect(x0 + i * step + 1, y + 1, cellSize - 2, cellSize - 2);
      }
    }

    ctx.fillStyle = '#fff';
    ctx.font = `${mobile ? 12 : 14}px Arial`;
    ctx.fillText('Дыхание', x0, y - 8);
  }

  const biomeLabel = biome => Game.world.biomeLabel(biome);

  function getTrackedCompassTarget(state, key) {
    if (key === 'dungeon') return Game.corridors.nearestDungeon(state);
    if (key === 'fire_pyramid') {
      const pyramid = state.firePyramid;
      if (!pyramid) return null;
      return {
        label: 'Пирамида огня',
        x: pyramid.centerX * TILE,
        y: pyramid.baseY * TILE,
      };
    }
    if (key === 'fire_caves') {
      const region = state.fireCaves && state.fireCaves.region;
      if (!region) return null;
      return {
        label: 'Огненные пещеры',
        x: ((region.x0 + region.x1) / 2) * TILE,
        y: ((region.y0 + region.y1) / 2) * TILE,
      };
    }
    if (key === 'water_caves') {
      const region = state.waterCaves && state.waterCaves.region;
      if (!region) return null;
      return {
        label: 'Водные пещеры',
        x: ((region.x0 + region.x1) / 2) * TILE,
        y: ((region.y0 + region.y1) / 2) * TILE,
      };
    }
    if (key === 'air_caves') {
      const region = state.airCaves && state.airCaves.region;
      if (!region) return null;
      return {
        label: 'Воздушные пещеры',
        x: ((region.x0 + region.x1) / 2) * TILE,
        y: ((region.y0 + region.y1) / 2) * TILE,
      };
    }
    if (key === 'fire_castle') {
      const castle = state.fireWorldMeta && state.fireWorldMeta.castle;
      if (!castle) return null;
      return {
        label: 'Замок огненного короля',
        x: castle.throneX * TILE,
        y: castle.baseY * TILE,
      };
    }
    if (key === 'fire_dungeon') {
      const dungeon = state.fireDungeon || (state.fireWorldMeta && state.fireWorldMeta.fireDungeon);
      if (!dungeon) return null;
      return {
        label: 'Огненная темница',
        x: dungeon.centerX * TILE,
        y: dungeon.centerY * TILE,
      };
    }
    if (key === 'ash_cache') {
      const cache = state.fireWorldMeta && state.fireWorldMeta.ashCache;
      if (!cache) return null;
      return {
        label: 'Пепельный клад',
        x: cache.tx * TILE,
        y: cache.ty * TILE,
      };
    }
    if (key === 'water_well') {
      const well = state.waterWell;
      if (!well) return null;
      return {
        label: 'Водный колодец',
        x: well.centerX * TILE,
        y: well.baseY * TILE,
      };
    }
    if (key === 'water_castle') {
      const castle = state.waterWorldMeta && state.waterWorldMeta.castle;
      if (!castle) return null;
      return {
        label: 'Замок водяного',
        x: castle.centerX * TILE,
        y: castle.baseY * TILE,
      };
    }
    if (key === 'golden_garden') {
      const garden = state.waterWorldMeta && state.waterWorldMeta.goldenGarden;
      if (!garden) return null;
      return {
        label: 'Сад золотых цветков',
        x: garden.centerX * TILE,
        y: garden.groundY * TILE,
      };
    }
    if (key === 'main_well') {
      const mainWell = state.waterWorldMeta && state.waterWorldMeta.mainWell;
      if (!mainWell || !mainWell.revealed) return null;
      return {
        label: 'Главный колодец',
        x: mainWell.centerX * TILE,
        y: mainWell.baseY * TILE,
      };
    }
    if (key === 'pirate_treasure') {
      const treasure = state.waterWorldMeta && state.waterWorldMeta.pirateTreasure;
      if (!treasure) return null;
      return {
        label: 'Пиратский клад',
        x: treasure.tx * TILE,
        y: treasure.ty * TILE,
      };
    }
    if (key === 'air_entrance') {
      const entrance = state.airCaves && state.airCaves.entrance;
      if (!entrance || !entrance.spawned) return null;
      return {
        label: 'Вход в воздушное измерение',
        x: entrance.centerX * TILE,
        y: entrance.baseY * TILE,
      };
    }
    if (key === 'air_castle') {
      const castle = state.airWorldMeta && state.airWorldMeta.castle;
      if (!castle) return null;
      return {
        label: 'Замок воздушного короля',
        x: castle.centerX * TILE,
        y: castle.baseY * TILE,
      };
    }
    if (key === 'great_tree_garden') {
      const garden = state.undergroundWorldMeta && state.undergroundWorldMeta.garden;
      if (!garden) return null;
      return {
        label: 'Сад великих древ',
        x: garden.centerX * TILE,
        y: garden.groundY * TILE,
      };
    }
    if (key === 'underground_castle') {
      const castle = state.undergroundWorldMeta && state.undergroundWorldMeta.castle;
      if (!castle) return null;
      return {
        label: 'Замок подземного короля',
        x: castle.centerX * TILE,
        y: castle.baseY * TILE,
      };
    }
    return null;
  }

  function drawCompassArrow(ctx, x, y, dx, dy, scale = 1) {
    const len = 24 * scale;
    const angle = Math.atan2(dy, dx);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.strokeStyle = 'rgba(255,210,150,0.96)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-len * 0.5, 0);
    ctx.lineTo(len * 0.28, 0);
    ctx.stroke();
    ctx.fillStyle = '#ffd48a';
    ctx.beginPath();
    ctx.moveTo(len * 0.5, 0);
    ctx.lineTo(len * 0.16, -7 * scale);
    ctx.lineTo(len * 0.16, 7 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawTrackedCompass(ctx, canvas, state) {
    const targetKey = state.pause && state.pause.activeCompassTarget;
    const meta = state.airWorldMeta;
    const entrance = state.activeDimension === 'air' && meta?.hiddenApartmentsVisible &&
      Game.inventory.selectedItemId(state) === Game.items.ITEM.AIR_THIEF_MAGNET && meta.thiefPortalApartment;
    const target = entrance
      ? { label: 'Портал в укрытие вора', x: (entrance.portalX + 0.5)*TILE, y: (entrance.portalY + 0.5)*TILE }
      : targetKey && getTrackedCompassTarget(state, targetKey);
    if (!target) return;
    const mobile = isMobileUi(canvas, state);
    const layout = getHotbarLayout(canvas, state);
    const px = state.player.x + state.player.w / 2;
    const py = state.player.y + state.player.h / 2;
    const dx = target.x - px;
    const dy = target.y - py;
    const dist = Math.round(Math.hypot(dx, dy) / TILE);
    const boxW = mobile ? 208 : 250;
    const boxH = mobile ? 34 : 40;
    const boxX = Math.floor((canvas.width - boxW) / 2);
    const boxY = layout.y - (mobile ? 40 : 48);
    ctx.fillStyle = 'rgba(18,14,10,0.9)';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = 'rgba(255,196,128,0.45)';
    ctx.strokeRect(boxX + 0.5, boxY + 0.5, boxW - 1, boxH - 1);
    drawCompassArrow(ctx, boxX + 24, boxY + boxH / 2, dx, dy, mobile ? 0.85 : 1);
    ctx.fillStyle = '#ffe8d0';
    ctx.font = `${mobile ? 11 : 13}px Arial`;
    ctx.fillText(target.label, boxX + 44, boxY + (mobile ? 14 : 16));
    ctx.fillStyle = 'rgba(255,210,150,0.95)';
    ctx.fillText(`${dist} блоков`, boxX + 44, boxY + (mobile ? 28 : 32));
  }

  function phaseLabel(phase) {
    return phase === 'day' ? 'День' : phase === 'night' ? 'Ночь' : phase === 'sunset' ? 'Закат' : 'Рассвет';
  }

  function drawUI(ctx, canvas, state, phase) {
    const mobile = isMobileUi(canvas, state);
    const creative = !!(state.worldMeta && state.worldMeta.mode === 'creative');
    const spectator = !!(state.worldMeta && (state.worldMeta.mode === 'spectator' || state.worldMeta.mode === 'hardcore_spectator'));
    if (spectator) return;
    const panelX = 12;
    const panelY = 12;
    const padding = 12;
    const fontSize = mobile ? 12 : 14;
    const lineHeight = mobile ? 19 : 22;
    const maxHealth = getMaxHealth(state);
    const tx = Math.floor((state.player.x + state.player.w / 2) / TILE);
    const ty = Math.floor((state.player.y + state.player.h / 2) / TILE);
    const biome = biomeLabel(getLocationInfo(state, tx, ty).biome);
    const peaceful = state.worldMeta.mode === 'peaceful';
    const rows = [];
    if (creative) {
      const flight = (mobile || state.player.creativeFlight) ? 'вкл' : 'выкл';
      rows.push({ text: `Творческий • Полет: ${flight}` });
    } else {
      rows.push({ text: `Жизни: ${Math.ceil(state.player.health)}/${maxHealth}`, color: '#ffb3ac' });
      if (!peaceful) rows.push({ text: `Сытость: ${Math.ceil(state.player.satiety)}/100`, color: '#ffda80' });
    }
    if (state.player.nightVisionTimer > 0) {
      const seconds = Math.ceil(state.player.nightVisionTimer);
      rows.push({ text: `Ночное зрение ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`, color: '#91ffe0' });
    }
    if (state.player.emberCooldown > 0) rows.push({ text: `Рывок: ${Math.ceil(state.player.emberCooldown)} с`, color: '#ffc083' });
    if (state.player.elementsCooldown > 0) rows.push({ text: `Стихии: ${Math.ceil(state.player.elementsCooldown)} с`, color: '#8eeaff' });
    if (state.worldMeta.worldType !== 'seasons') rows.push({ text: `Биом: ${biome}` });
    rows.push({ text: `Фаза: ${phaseLabel(phase.phase)}` });
    if (!creative) {
      rows.push({ text: `Броня: ${getArmorValue(state)} • В воде: ${state.player.inWater ? 'Да' : 'Нет'}` });
    }
    if (!creative) {
      if ((state.player.invisibilityTimer || 0) > 0) {
        rows.push({ text: `Невидимость: ${Math.ceil(state.player.invisibilityTimer)}с`, color: '#dff6ff' });
      }
      if ((state.player.rootHeartTimer || 0) > 0) {
        rows.push({ text: `Сила корней: ${Math.ceil(state.player.rootHeartTimer)}с`, color: '#d8ffd7' });
      } else if ((state.player.rootHeartCooldown || 0) > 0) {
        rows.push({ text: `Сердце корней: ${Math.ceil(state.player.rootHeartCooldown)}с`, color: '#c7e7b6' });
      }
    }

    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `${fontSize}px Arial`;
    const contentWidth = Math.max(200, ...rows.map(row => ctx.measureText(row.text).width));
    const panelW = Math.min(canvas.width - panelX * 2, contentWidth + padding * 2);
    const barSpace = creative ? 0 : peaceful ? 15 : 30;
    const panelH = padding * 2 + (rows.length + 1) * lineHeight + barSpace;
    ctx.fillStyle = 'rgba(12,18,24,0.78)';
    ctx.fillRect(panelX, panelY, panelW, panelH);
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 1;
    ctx.strokeRect(panelX + 0.5, panelY + 0.5, panelW - 1, panelH - 1);
    if (Game.graphics?.enabled) Game.graphics.frame(ctx,{x:panelX,y:panelY,w:panelW,h:panelH},false,true);
    const textX = panelX + padding;
    const availableWidth = panelW - padding * 2;
    let rowY = panelY + padding + fontSize;
    for (const row of rows) {
      ctx.fillStyle = row.color || '#f3f6fa';
      ctx.fillText(row.text, textX, rowY, availableWidth);
      rowY += lineHeight;
    }
    if (!creative) {
      const bars = [[state.player.health / maxHealth, '#e85b55']];
      if (!peaceful) bars.push([state.player.satiety / 100, '#eebc50']);
      for (const [value, color] of bars) {
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(textX, rowY - fontSize + 2, availableWidth, 8);
        ctx.fillStyle = color;
        ctx.fillRect(textX, rowY - fontSize + 2, availableWidth * Math.max(0, Math.min(1, value)), 8);
        if (Game.graphics?.enabled) {
          ctx.fillStyle = '#fff6cc66';
          ctx.fillRect(textX,rowY-fontSize+2,availableWidth*Math.max(0,Math.min(1,value)),2);
          ctx.fillStyle = '#102830';
          for (let i=1;i<10;i++) ctx.fillRect(textX+Math.floor(i*availableWidth/10),rowY-fontSize+2,2,8);
        }
        rowY += 15;
      }
    }
    ctx.font = `${mobile ? 10 : 11}px Arial`;
    ctx.fillStyle = '#aebbc8';
    ctx.fillText(`FPS ${Math.round(state.ui.fps || 0)}`, textX, rowY, availableWidth);
    ctx.restore();

    if (!creative) drawBreath(ctx, canvas, state, panelY + panelH + 30);
    drawHotbar(ctx, canvas, state);
    drawTrackedCompass(ctx, canvas, state);

    const hint = Game.relics?.hint(state);
    const text = state.relics?.aim ? hint : state.ui?.noticeText || hint;
    if (text) {
      ctx.font = `${mobile ? 13 : 16}px Arial`;
      const centerSpace = canvas.width - 2 * (panelX + panelW + 12);
      const belowPanels = centerSpace < 300;
      const limit = Math.max(100, (belowPanels ? canvas.width - 24 : centerSpace) - 22);
      const lines = [];
      let line = '';
      for (const word of text.split(/\s+/)) {
        const next = line ? line + ' ' + word : word;
        if (line && ctx.measureText(next).width > limit) {
          lines.push(line);
          line = word;
        } else line = next;
      }
      lines.push(line);
      const spacing = mobile ? 16 : 20;
      const boxW = Math.min(limit, Math.max(...lines.map(value => ctx.measureText(value).width))) + 22;
      const boxH = spacing * lines.length + 12;
      const boxX = Math.floor((canvas.width - boxW) / 2);
      const boxY = belowPanels ? panelY + panelH + 10 : 90;
      ctx.fillStyle = 'rgba(18,14,10,0.9)';
      ctx.fillRect(boxX, boxY, boxW, boxH);
      ctx.strokeStyle = 'rgba(255,196,128,0.5)';
      ctx.strokeRect(boxX + 0.5, boxY + 0.5, boxW - 1, boxH - 1);
      ctx.fillStyle = '#ffe8d0';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      lines.forEach((value, i) => ctx.fillText(value, canvas.width / 2,
        boxY + 7 + (i + 0.5) * spacing, limit));
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
    }
  }

  Game.uiRenderer = { drawHotbar, drawBreath, drawUI, getHotbarLayout, isMobileUi };
})();
