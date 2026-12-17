(() => {
  const Game = window.MC2D;
  const { getCraftingLayout } = Game.crafting;
  const { drawItem, drawDurabilityBar } = Game.itemRenderer;
  const { getItemDefinition } = Game.items;
  const { getNearestFurnace } = Game.furnaceSystem;
  const { ARMOR_SLOT_ORDER, ensureArmorSlots } = Game.combat;
  const { isCreativeMode, getCatalogue } = Game.creativeInventory;
  const { getTraderOffers, getTraderTitle, canAfford } = Game.tradeSystem;
  const { getGroupedAchievements, isUnlocked: isAchievementUnlocked, isEnabled: areAchievementsEnabled } = Game.achievementsSystem;
  const tooltipEl = document.getElementById('itemTooltip');

  function drawSlot(ctx, rect, slot, highlighted = false) {
    ctx.fillStyle = highlighted ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.45)';
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.strokeStyle = highlighted ? '#ffffff' : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = highlighted ? 3 : 2;
    ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
    if (Game.graphics?.enabled) Game.graphics.frame(ctx, rect, highlighted);

    if (!slot || slot.id == null || slot.count <= 0) return;
    const itemSize = Math.max(18, rect.w - 20);
    drawItem(ctx, slot.id, rect.x + Math.floor((rect.w - itemSize) / 2), rect.y + Math.floor((rect.h - itemSize) / 2) - 2, itemSize);
    if (slot.count > 1) {
      ctx.fillStyle = '#fff';
      ctx.font = '12px Arial';
      ctx.fillText(String(slot.count), rect.x + rect.w - 18, rect.y + rect.h - 10);
    }
    drawDurabilityBar(ctx, slot, rect.x, rect.y + rect.h, rect.w);
  }

  function showTooltip(canvas, anchorRect, title, subtitle) {
    if (!tooltipEl) return;
    const canvasRect = canvas.getBoundingClientRect();
    const width = Math.min(260, Math.max(140, Math.max(title.length * 8, subtitle ? subtitle.length * 7 : 0) + 24));
    const x = canvasRect.left + anchorRect.x + anchorRect.w + 12;
    const y = canvasRect.top + anchorRect.y + anchorRect.h / 2 - 12;
    tooltipEl.classList.remove('is-hidden');
    tooltipEl.style.left = `${Math.max(8, Math.min(x, window.innerWidth - width - 8))}px`;
    tooltipEl.style.top = `${Math.max(8, Math.min(y, window.innerHeight - 64))}px`;
    tooltipEl.style.width = `${width}px`;
    tooltipEl.innerHTML = `<div class="item-tooltip-title">${title}</div>${subtitle ? `<div class="item-tooltip-subtitle">${subtitle}</div>` : ''}`;
  }

  function hideTooltip() {
    if (!tooltipEl || tooltipEl.classList.contains('is-hidden')) return;
    tooltipEl.classList.add('is-hidden');
  }

  function slotTooltipText(slot) {
    if (!slot || slot.id == null || slot.count <= 0) return null;
    const def = getItemDefinition(slot.id);
    if (!def) return null;
    return {
      title: def.label,
      subtitle: `${slot.count} шт.`,
    };
  }

  function drawSectionTitle(ctx, text, x, y, mobile = false) {
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${mobile ? 14 : 16}px Arial`;
    ctx.fillText(text, x, y);
  }

  function drawRecipeBook(ctx, canvas, state, input, layout) {
    const area = layout.recipeBook.area;
    const entries = Game.crafting.getRecipeBookEntries();
    const { cols, gap, cardW, cardH, pageSize, pageCount } = Game.crafting.getRecipePagination(layout, entries.length);
    const page = Math.max(0, Math.min(state.crafting.recipesPage || 0, pageCount - 1));
    state.crafting.recipesPage = page;
    let tooltipVisible = false;
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 18px Arial';
    ctx.fillText('Книга рецептов', area.x + 12, area.y + 22);
    ctx.font = '12px Arial';
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText('Наведи на предмет, чтобы узнать название.', area.x + 12, area.y + 42, area.w - 24);

    function recipeSlot(rect, slot, result = false) {
      drawSlot(ctx, rect, slot, result);
      if (slot && input.mouse.x >= rect.x && input.mouse.x <= rect.x + rect.w && input.mouse.y >= rect.y && input.mouse.y <= rect.y + rect.h) {
        const tip = slotTooltipText(slot);
        if (tip) { showTooltip(canvas, rect, tip.title, tip.subtitle); tooltipVisible = true; }
      }
    }

    entries.slice(page * pageSize, (page + 1) * pageSize).forEach((recipe, index) => {
      const x = area.x + 12 + (index % cols) * (cardW + gap);
      const y = area.y + 54 + Math.floor(index / cols) * (cardH + gap);
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(x, y, cardW, cardH);
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, cardW, cardH);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 13px Arial';
      ctx.fillText(recipe.name, x + 10, y + 18, cardW - 20);
      if (recipe.smelting) {
        recipeSlot({ x: x + 10, y: y + 48, w: 34, h: 34 }, { id: recipe.pattern[0][0], count: 1 });
        ctx.fillStyle = '#ffd36e';
        ctx.font = '12px Arial';
        ctx.fillText('Печь + топливо', x + 10, y + 107);
      } else {
        for (let row = 0; row < 3; row += 1) {
          for (let col = 0; col < 3; col += 1) {
            const id = recipe.pattern[row]?.[col];
            recipeSlot({ x: x + 10 + col * 28, y: y + 30 + row * 28, w: 24, h: 24 }, id == null ? null : { id, count: 1 });
          }
        }
      }
      ctx.fillStyle = '#ffd36e';
      ctx.font = '24px Arial';
      ctx.fillText('→', x + 102, y + 76);
      recipeSlot({ x: x + 146, y: y + 48, w: 42, h: 42 }, recipe.result, true);
    });

    const nav = layout.recipeBookNav;
    for (const [rect, label, enabled] of [[nav.prev, '‹', page > 0], [nav.next, '›', page < pageCount - 1]]) {
      ctx.fillStyle = enabled ? 'rgba(227,155,86,0.25)' : 'rgba(255,255,255,0.03)';
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      if (enabled && Game.graphics?.enabled) Game.graphics.frame(ctx,rect);
      ctx.fillStyle = enabled ? '#fff' : '#777';
      ctx.font = '22px Arial';
      ctx.fillText(label, rect.x + 12, rect.y + 21);
    }
    ctx.fillStyle = '#fff';
    ctx.font = '14px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(`Страница ${page + 1} / ${pageCount}`, nav.label.x + nav.label.w / 2, nav.label.y + 19);
    ctx.textAlign = 'left';
    if (!tooltipVisible) hideTooltip();
  }

  function drawFurnacePanel(ctx, layout, activeFurnace) {
    const panel = layout.furnace.panel;
    const furnace = activeFurnace.furnace;

    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.fillRect(panel.x, panel.y, panel.w, panel.h);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    ctx.strokeRect(panel.x, panel.y, panel.w, panel.h);

    ctx.fillStyle = '#fff';
    ctx.font = `bold ${layout.mobile ? 15 : 18}px Arial`;
    ctx.fillText('Печка', panel.x + 16, panel.y + 26);
    ctx.font = `${layout.mobile ? 10 : 12}px Arial`;
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    if (!layout.mobile) ctx.fillText('Доступна рядом с установленной печкой', panel.x + 16, panel.y + 44);

    drawSlot(ctx, layout.furnace.input, furnace.input);
    drawSlot(ctx, layout.furnace.fuel, furnace.fuel);
    drawSlot(ctx, layout.furnace.output, furnace.output);

    ctx.fillStyle = '#fff';
    ctx.font = '12px Arial';
    ctx.fillText('Вход', layout.furnace.input.x, layout.furnace.input.y - 6);
    ctx.fillText('Топл.', layout.furnace.fuel.x, layout.furnace.fuel.y - 6);
    ctx.fillText('Выход', layout.furnace.output.x, layout.furnace.output.y - 6);

    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(panel.x + (layout.mobile ? 56 : 98), panel.y + (layout.mobile ? 95 : 164));
    ctx.lineTo(panel.x + (layout.mobile ? 86 : 144), panel.y + (layout.mobile ? 95 : 164));
    ctx.lineTo(panel.x + (layout.mobile ? 80 : 136), panel.y + (layout.mobile ? 87 : 156));
    ctx.moveTo(panel.x + (layout.mobile ? 86 : 144), panel.y + (layout.mobile ? 95 : 164));
    ctx.lineTo(panel.x + (layout.mobile ? 80 : 136), panel.y + (layout.mobile ? 103 : 172));
    ctx.stroke();

    const burnRatio = furnace.burnTotal > 0 ? Math.max(0, Math.min(1, furnace.burnTime / furnace.burnTotal)) : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(panel.x + (layout.mobile ? 22 : 48), panel.y + (layout.mobile ? 104 : 176), 12, layout.mobile ? 28 : 40);
    if (burnRatio > 0) {
      ctx.fillStyle = '#ffb347';
      const burnHeight = layout.mobile ? 26 : 38;
      const burnX = panel.x + (layout.mobile ? 23 : 49);
      const burnY = panel.y + (layout.mobile ? 105 : 177);
      ctx.fillRect(burnX, burnY + (burnHeight * (1 - burnRatio)), 10, burnHeight * burnRatio);
    }

    const recipe = furnace.input && furnace.input.id != null ? Game.furnaceSystem.getSmeltRecipe(furnace.input.id) : null;
    const progressRatio = recipe ? Math.max(0, Math.min(1, furnace.progress / recipe.time)) : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    const progressX = panel.x + (layout.mobile ? 72 : 112);
    const progressY = panel.y + (layout.mobile ? 88 : 156);
    const progressW = layout.mobile ? 42 : 58;
    const progressH = layout.mobile ? 12 : 16;
    ctx.fillRect(progressX, progressY, progressW, progressH);
    if (progressRatio > 0) {
      ctx.fillStyle = '#ffd36e';
      ctx.fillRect(progressX + 1, progressY + 1, (progressW - 2) * progressRatio, progressH - 2);
    }
  }

  function getChestSlotRects(layout) {
    const rects = [];
    const panel = layout.chest.panel;
    const slot = layout.mobile ? 28 : 38;
    const gap = layout.mobile ? 4 : 6;
    const startX = panel.x + 14;
    const startY = panel.y + 36;
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 4; col += 1) rects.push({ x: startX + col * (slot + gap), y: startY + row * (slot + gap), w: slot, h: slot });
    }
    return rects;
  }

  function drawChestPanel(ctx, layout, state, activeChest) {
    const panel = layout.chest.panel;
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.fillRect(panel.x, panel.y, panel.w, panel.h);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    ctx.strokeRect(panel.x, panel.y, panel.w, panel.h);
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${layout.mobile ? 14 : 18}px Arial`;
    const shrine = state.fireCaves && state.fireCaves.shrine;
    const title = shrine && activeChest.tx === shrine.altarChestX && activeChest.ty === shrine.altarChestY
      ? 'Алтарный сундук'
      : shrine && activeChest.tx === shrine.rewardChestX && activeChest.ty === shrine.rewardChestY
        ? 'Наградный сундук'
        : 'Сундук';
    ctx.fillText(title, panel.x + 12, panel.y + 22);
    const slots = getChestSlotRects(layout);
    for (let i = 0; i < slots.length; i += 1) drawSlot(ctx, slots[i], activeChest.chest.slots[i]);
  }

  function armorSlotLabel(slotId) {
    if (slotId === 'head') return 'Шлем';
    if (slotId === 'chest') return 'Тело';
    if (slotId === 'legs') return 'Ноги';
    return 'Ступни';
  }

  function drawArmorSlots(ctx, layout, state) {
    const armor = ensureArmorSlots(state.player);
    const entries = Game.crafting.getArmorSlotRects(layout);
    const titleX = layout.mobile ? layout.panel.x + 14 : layout.panel.x + 332;
    const titleY = layout.mobile ? entries[0].rect.y - 10 : layout.panel.y + 82;
    drawSectionTitle(ctx, 'Броня', titleX, titleY, layout.mobile);
    ctx.font = `${layout.mobile ? 10 : 11}px Arial`;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';

    for (const entry of entries) {
      drawSlot(ctx, entry.rect, armor[entry.slotId]);
      if (layout.mobile) continue;
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillText(armorSlotLabel(entry.slotId), entry.rect.x + 60, entry.rect.y + 28);
    }
  }

  function drawTradePanel(ctx, layout, state, trader) {
    const panel = layout.trade.panel;
    const offers = getTraderOffers(trader);
    const rows = Game.crafting.tradeRows(layout, offers);
    const coins = Game.inventory.countItem(state,Game.items.ITEM.COIN);
    const small = panel.w < 200;
    ctx.save();
    ctx.fillStyle = '#211e19';
    ctx.fillRect(panel.x,panel.y,panel.w,panel.h);
    ctx.strokeStyle = '#796342';
    ctx.strokeRect(panel.x,panel.y,panel.w,panel.h);
    if (Game.graphics?.enabled) Game.graphics.frame(ctx,panel,false,true);
    ctx.textAlign = 'left';
    ctx.font = 'bold ' + (small ? 12 : 16) + 'px Arial';
    ctx.fillStyle = '#fff2d6';
    ctx.fillText(getTraderTitle(trader),panel.x+10,panel.y+19,panel.w-20);
    ctx.font = (small ? 11 : 13) + 'px Arial';
    ctx.fillStyle = '#ffd36e';
    ctx.fillText('Монет у вас: ' + coins,panel.x+10,panel.y+36);
    offers.forEach((offer,i) => {
      const r = rows[i], sale = offer.rewardId === Game.items.ITEM.COIN;
      const enabled = canAfford(state,offer);
      ctx.fillStyle = !enabled ? '#312e29' : sale ? '#554226' : '#30483d';
      ctx.fillRect(r.x,r.y,r.w,r.h);
      if (enabled && Game.graphics?.enabled) Game.graphics.frame(ctx,r,sale);
      const size = Math.min(20,r.h-4);
      const icon = sale ? offer.costId : offer.rewardId;
      if (icon) drawItem(ctx,icon,r.x+4,r.y+(r.h-size)/2,size);
      ctx.fillStyle = enabled ? '#fffaed' : '#bcb6ac';
      const text = (sale ? 'Продать ' : '') + offer.label;
      const price = (sale ? '+' + offer.rewardCount : '−' + offer.cost) + (small ? ' м.' : ' мон.');
      const labelWidth = r.w - size - 21 - ctx.measureText(price).width;
      ctx.fillText(text,r.x+size+9,r.y+r.h/2+4,Math.max(1,labelWidth));
      ctx.textAlign = 'right';
      ctx.fillStyle = sale ? '#ffe19a' : '#e4d7b8';
      ctx.fillText(price,r.x+r.w-6,r.y+r.h/2+4);
      ctx.textAlign = 'left';
    });
    ctx.fillStyle = '#ffd36e';
    ctx.fillText(state.crafting.tradeStatus || 'Выберите сделку',panel.x+9,panel.y+panel.h-5,panel.w-18);
    ctx.restore();
  }

  function drawAchievementIcon(ctx, achievement, x, y, size, unlocked) {
    ctx.save();
    ctx.globalAlpha = unlocked ? 1 : 0.35;
    drawItem(ctx, achievement.iconId, x, y, size);
    ctx.restore();
  }

  function drawAchievementsPanel(ctx, canvas, state, layout) {
    const area = layout.achievements.area;
    const groups = getGroupedAchievements();
    const entries = groups.flatMap((group) => group.items.map((achievement) => ({ group: group.title, achievement })));
    const pagination = Game.crafting.getAchievementPagination(layout, entries.length);
    const pageCount = pagination.pageCount;
    state.crafting.achievementsPage = Math.max(0, Math.min(state.crafting.achievementsPage || 0, pageCount - 1));

    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.fillRect(area.x, area.y, area.w, area.h);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.strokeRect(area.x, area.y, area.w, area.h);

    ctx.fillStyle = '#fff';
    ctx.font = `bold ${layout.mobile ? 16 : 18}px Arial`;
    ctx.fillText('Достижения', area.x + 12, area.y + 26);
    ctx.font = `${layout.mobile ? 10 : 12}px Arial`;
    ctx.fillStyle = areAchievementsEnabled(state) ? 'rgba(255,255,255,0.8)' : '#ffb36e';
    ctx.fillText(
      areAchievementsEnabled(state) ? 'Работают только в режиме выживания.' : 'В этом режиме достижения не засчитываются.',
      area.x + 12,
      area.y + 42
    );

    const pageStart = state.crafting.achievementsPage * pagination.pageSize;
    const pageEnd = Math.min(entries.length, pageStart + pagination.pageSize);
    const rowX = area.x + 12;
    const rowW = area.w - 24;
    const iconSize = layout.mobile ? 26 : 32;
    let previousGroup = null;

    for (let i = pageStart; i < pageEnd; i += 1) {
      const localIndex = i - pageStart;
      const rowY = area.y + 52 + localIndex * pagination.rowHeight;
      const entry = entries[i];
      const unlocked = isAchievementUnlocked(state, entry.achievement.id);
      if (entry.group !== previousGroup) {
        ctx.fillStyle = '#ffd36e';
        ctx.font = `bold ${layout.mobile ? 11 : 13}px Arial`;
        ctx.fillText(entry.group, rowX, rowY + 11);
        previousGroup = entry.group;
      }

      const cardY = rowY + 14;
      const cardH = pagination.rowHeight - 12;
      ctx.fillStyle = unlocked ? 'rgba(94,144,98,0.18)' : 'rgba(255,255,255,0.05)';
      ctx.fillRect(rowX, cardY, rowW, cardH);
      ctx.strokeStyle = unlocked ? 'rgba(170,230,176,0.5)' : 'rgba(255,255,255,0.14)';
      ctx.strokeRect(rowX, cardY, rowW, cardH);

      drawAchievementIcon(ctx, entry.achievement, rowX + 8, cardY + Math.floor((cardH - iconSize) / 2), iconSize, unlocked);

      ctx.fillStyle = unlocked ? '#fff' : 'rgba(255,255,255,0.65)';
      ctx.font = `bold ${layout.mobile ? 12 : 14}px Arial`;
      ctx.fillText(entry.achievement.title, rowX + iconSize + 18, cardY + 17);
      ctx.font = `${layout.mobile ? 10 : 12}px Arial`;
      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      ctx.fillText(entry.achievement.desc, rowX + iconSize + 18, cardY + 33);
      ctx.textAlign = 'right';
      ctx.fillStyle = unlocked ? '#9cff9c' : 'rgba(255,255,255,0.45)';
      ctx.fillText(unlocked ? 'Открыто' : 'Не открыто', rowX + rowW - 10, cardY + 22);
      ctx.textAlign = 'left';
    }

    const prev = layout.achievementsNav.prev;
    const next = layout.achievementsNav.next;
    ctx.fillStyle = state.crafting.achievementsPage > 0 ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)';
    ctx.fillRect(prev.x, prev.y, prev.w, prev.h);
    ctx.fillStyle = state.crafting.achievementsPage < pageCount - 1 ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)';
    ctx.fillRect(next.x, next.y, next.w, next.h);
    if (Game.graphics?.enabled) for (const button of [prev,next]) Game.graphics.frame(ctx,button);
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.strokeRect(prev.x, prev.y, prev.w, prev.h);
    ctx.strokeRect(next.x, next.y, next.w, next.h);
    ctx.fillStyle = '#fff';
    ctx.font = `${layout.mobile ? 14 : 16}px Arial`;
    ctx.fillText('<', prev.x + 12, prev.y + 19);
    ctx.fillText('>', next.x + 12, next.y + 19);
    ctx.textAlign = 'center';
    ctx.fillText(
      `Страница ${state.crafting.achievementsPage + 1} / ${pageCount}`,
      layout.achievementsNav.label.x + layout.achievementsNav.label.w / 2,
      layout.achievementsNav.label.y + 15
    );
    ctx.textAlign = 'left';
  }

  const search = document.getElementById('catalogueSearch');

  function drawFilters(ctx, canvas, layout, crafting, mouse) {
    const { filters, area, header } = layout.creative;
    const active = filters.find(f => f.id === crafting.category);
    for (const f of filters) {
      const hover = mouse && mouse.x >= f.x && mouse.x < f.x + f.w && mouse.y >= f.y && mouse.y < f.y + f.h;
      ctx.fillStyle = f === active ? '#70482b' : hover ? '#49392c' : '#2c251f';
      ctx.fillRect(f.x, f.y, f.w, f.h);
      ctx.strokeStyle = f === active ? '#efb876' : '#685543';
      ctx.strokeRect(f.x, f.y, f.w, f.h);
      const size = Math.min(f.w - 6, f.h - 10);
      const x = Math.round(f.x + (layout.mobile ? (f.w - size) / 2 : 12));
      const y = f.y + 5;
      if (f.icon != null) drawItem(ctx, f.icon, x, y, size);
      else {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(size / 20, size / 20);
        ctx.fillStyle = '#edd7aa';
        for (const [a,b,w,h] of [[4,1,8,3],[1,4,3,8],[12,4,3,8],[4,12,8,3],[12,12,4,4],[15,15,4,4]])
          ctx.fillRect(a,b,w,h);
        ctx.restore();
      }
      if (!layout.mobile) {
        ctx.font = 'bold 16px Arial';
        ctx.fillStyle = f === active ? '#ffe0a6' : '#fff';
        ctx.fillText(f.label, x + 50, f.y + 28);
      }
    }
    if (active?.id === 'search' && search) {
      const bounds = canvas.getBoundingClientRect();
      const sx = bounds.width / canvas.width, sy = bounds.height / canvas.height;
      search.style.left = (bounds.left + (area.x + 10) * sx) + 'px';
      search.style.top = (bounds.top + (area.y + header - 36) * sy) + 'px';
      search.style.width = (area.w - 20) * sx + 'px';
      search.style.height = 31 * sy + 'px';
      if (search.hidden) {
        search.value = crafting.query || '';
        search.hidden = false;
        search.focus({ preventScroll: true });
      }
    } else {
      ctx.fillStyle = '#ffe0a6';
      ctx.font = 'bold 16px Arial';
      ctx.fillText(active?.label || 'Все предметы', area.x + 12, area.y + header - 14);
    }
  }

  function drawDiscard(ctx, canvas, state, rect, mouse) {
    if (!rect) return false;
    const { x, y, w, h } = rect;
    const hover = mouse && mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
    drawSlot(ctx, rect, null, hover);
    ctx.fillStyle = hover ? '#ff756a' : '#dc9989';
    const unit = Math.floor(w / 9);
    for (let i = -2; i <= 2; i++) {
      for (const sign of [-1, 1]) {
        ctx.fillRect(x + w / 2 + i * unit - unit / 2, y + h / 2 + sign * i * unit - unit / 2, unit, unit);
      }
    }
    if (hover) {
      const tip = slotTooltipText(Game.crafting.discardTarget(state));
      const action = tip ? 'Удалить стопку: ' + tip.title + ' · ' + tip.subtitle : 'Стопка не выбрана';
      showTooltip(canvas, rect, action, 'Shift + ЛКМ — очистить весь инвентарь, включая броню');
    }
    return !!hover;
  }

  function drawCraftingOverlay(ctx, canvas, state, input) {
    if (search && !(state.crafting?.open && state.crafting.tab === 'creative' &&
        state.crafting.category === 'search' && isCreativeMode(state))) search.hidden = true;
    if (!state.crafting?.open) {
      hideTooltip();
      return;
    }

    const layout = getCraftingLayout(canvas, state);
    const activeChest = Game.crafting.getActiveChest(state);
    const trader = Game.crafting.getActiveTrader(state) || Game.crafting.getActiveHumanTrader(state);
    const activeFurnace = layout.mobile && (activeChest || trader) ? null : getNearestFurnace(state, 5);
    const creative = isCreativeMode(state);
    let tooltipVisible = false;
    ctx.fillStyle = 'rgba(0,0,0,0.62)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = 'rgba(22,18,14,0.96)';
    ctx.fillRect(layout.panel.x, layout.panel.y, layout.panel.w, layout.panel.h);
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 2;
    ctx.strokeRect(layout.panel.x, layout.panel.y, layout.panel.w, layout.panel.h);
    if (Game.graphics?.enabled) Game.graphics.frame(ctx, layout.panel, false, true);

    ctx.fillStyle = '#fff';
    ctx.font = `bold ${layout.mobile ? 16 : 24}px Arial`;
    ctx.fillText(layout.mobile ? 'Инвентарь' : 'Крафт и инвентарь', layout.panel.x + (layout.mobile ? 16 : 32), layout.panel.y + 26, layout.mobile && layout.discard ? layout.discard.x - layout.panel.x - 20 : 320);

    const activeTab = state.crafting.tab || 'craft';
    for (const [tabId, rect] of Object.entries(layout.tabs)) {
      if (tabId === 'creative' && !creative) continue;
      ctx.fillStyle = activeTab === tabId ? 'rgba(227,155,86,0.25)' : 'rgba(255,255,255,0.05)';
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      ctx.strokeStyle = activeTab === tabId ? 'rgba(227,155,86,0.8)' : 'rgba(255,255,255,0.18)';
      ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
      ctx.fillStyle = '#fff';
      ctx.font = `${layout.mobile ? 12 : 14}px Arial`;
      if (Game.graphics?.enabled) Game.graphics.frame(ctx,rect,activeTab === tabId);
      const label = tabId === 'creative' ? 'Все' : tabId === 'achievements' ? 'Достижения' : tabId === 'recipes' ? 'Книга рецептов' : 'Крафт';
      ctx.fillText(label, rect.x + 6, rect.y + 18, rect.w - 12);
    }

    if (activeTab === 'recipes') {
      drawRecipeBook(ctx, canvas, state, input, layout);
      if (state.crafting.cursor && state.crafting.cursor.id != null && state.crafting.cursor.count > 0) {
        drawSlot(ctx, { x: input.mouse.x - 20, y: input.mouse.y - 20, w: 40, h: 40 }, state.crafting.cursor, true);
      }
      return;
    }

    if (activeTab === 'achievements') {
      drawAchievementsPanel(ctx, canvas, state, layout);
      if (!tooltipVisible) hideTooltip();
      if (state.crafting.cursor && state.crafting.cursor.id != null && state.crafting.cursor.count > 0) {
        const cursorRect = { x: input.mouse.x - 20, y: input.mouse.y - 20, w: 40, h: 40 };
        drawSlot(ctx, cursorRect, state.crafting.cursor, true);
      }
      return;
    }

    const overDiscard = drawDiscard(ctx, canvas, state, layout.discard, input.mouse);
    tooltipVisible = overDiscard;

    if (creative && activeTab === 'creative') {
      const area = layout.creative.area;
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.fillRect(area.x, area.y, area.w, area.h);
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.strokeRect(area.x, area.y, area.w, area.h);
      drawFilters(ctx, canvas, layout, state.crafting, input.mouse);
      const entries = getCatalogue(state);
      if (!entries.length) {
        ctx.fillStyle = '#efcfaa';
        ctx.font = '16px Arial';
        ctx.fillText('Ничего не найдено', area.x + 12, area.y + layout.creative.header + 24);
      }
      const pagination = Game.crafting.getCreativePagination(layout, entries.length);
      const { cols, cell, gap, pageSize, pageCount } = pagination;
      state.crafting.creativePage = Math.max(0, Math.min(state.crafting.creativePage || 0, pageCount - 1));
      const startX = area.x + 12;
      const startY = area.y + layout.creative.header;
      const pageStart = state.crafting.creativePage * pageSize;
      const pageEnd = Math.min(entries.length, pageStart + pageSize);
      for (let i = pageStart; i < pageEnd; i += 1) {
        const localIndex = i - pageStart;
        const col = localIndex % cols;
        const row = Math.floor(localIndex / cols);
        const rect = { x: startX + col * (cell + gap), y: startY + row * (cell + gap), w: cell, h: cell };
        drawSlot(ctx, rect, entries[i]);
        if (input.mouse && input.mouse.x >= rect.x && input.mouse.x <= rect.x + rect.w && input.mouse.y >= rect.y && input.mouse.y <= rect.y + rect.h) {
          const tip = slotTooltipText(entries[i]);
          if (tip) {
            showTooltip(canvas, rect, tip.title, tip.subtitle);
            tooltipVisible = true;
          }
        }
      }

      if (!tooltipVisible) hideTooltip();
      const prev = layout.creativeNav.prev;
      const next = layout.creativeNav.next;
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(prev.x, prev.y, prev.w, prev.h);
      ctx.fillRect(next.x, next.y, next.w, next.h);
      if (Game.graphics?.enabled) for (const button of [prev,next]) Game.graphics.frame(ctx,button);
      ctx.strokeStyle = 'rgba(255,255,255,0.2)';
      ctx.strokeRect(prev.x, prev.y, prev.w, prev.h);
      ctx.strokeRect(next.x, next.y, next.w, next.h);
      ctx.fillStyle = '#fff';
      ctx.font = `${layout.mobile ? 14 : 16}px Arial`;
      ctx.fillText('<', prev.x + 12, prev.y + 19);
      ctx.fillText('>', next.x + 12, next.y + 19);
      ctx.textAlign = 'center';
      ctx.fillText(`Страница ${state.crafting.creativePage + 1} / ${pageCount}`, layout.creativeNav.label.x + layout.creativeNav.label.w / 2, layout.creativeNav.label.y + 15);
      ctx.textAlign = 'left';

      if (!overDiscard && state.crafting.cursor && state.crafting.cursor.id != null && state.crafting.cursor.count > 0) {
        const cursorRect = { x: input.mouse.x - 20, y: input.mouse.y - 20, w: 40, h: 40 };
        drawSlot(ctx, cursorRect, state.crafting.cursor, true);
      }
      return;
    }

    const showGrid = !(layout.mobile && !layout.side && trader);
    const resultSlot = showGrid && state.crafting.result ? state.crafting.result.result : null;
    if (showGrid) {
      for (let i = 0; i < layout.grid.length; i += 1) drawSlot(ctx, layout.grid[i], state.crafting.grid[i]);
      if (!layout.mobile) {
        drawSectionTitle(ctx, 'Сетка крафта', layout.panel.x + 32, layout.grid[0].y - 12, false);
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(layout.panel.x + 212, layout.panel.y + 158);
        ctx.lineTo(layout.panel.x + 240, layout.panel.y + 158);
        ctx.lineTo(layout.panel.x + 232, layout.panel.y + 148);
        ctx.moveTo(layout.panel.x + 240, layout.panel.y + 158);
        ctx.lineTo(layout.panel.x + 232, layout.panel.y + 168);
        ctx.stroke();
      }
      drawSlot(ctx, layout.result, resultSlot, !!resultSlot);
      drawSectionTitle(ctx, layout.mobile ? 'Итог' : 'Результат', layout.result.x, layout.result.y - 10, layout.mobile);
    }

    drawSectionTitle(ctx, 'Инвентарь', layout.panel.x + (layout.mobile ? 14 : 32), layout.inventory[0].y - 12, layout.mobile);
    drawArmorSlots(ctx, layout, state);
    for (let i = 0; i < layout.inventory.length; i += 1) {
      drawSlot(ctx, layout.inventory[i], state.player.inventory[i]);
      if (input.mouse && input.mouse.x >= layout.inventory[i].x && input.mouse.x <= layout.inventory[i].x + layout.inventory[i].w && input.mouse.y >= layout.inventory[i].y && input.mouse.y <= layout.inventory[i].y + layout.inventory[i].h) {
        const tip = slotTooltipText(state.player.inventory[i]);
        if (tip) {
          showTooltip(canvas, layout.inventory[i], tip.title, tip.subtitle);
          tooltipVisible = true;
        }
      }
    }

    if (!layout.mobile) drawSectionTitle(ctx, 'Хотбар', layout.panel.x + (layout.mobile ? 14 : 32), layout.hotbar[0].y - 10, layout.mobile);
    for (let i = 0; i < layout.hotbar.length; i += 1) {
      drawSlot(ctx, layout.hotbar[i], state.player.hotbar[i], i === state.player.selectedSlot);
      if (input.mouse && input.mouse.x >= layout.hotbar[i].x && input.mouse.x <= layout.hotbar[i].x + layout.hotbar[i].w && input.mouse.y >= layout.hotbar[i].y && input.mouse.y <= layout.hotbar[i].y + layout.hotbar[i].h) {
        const tip = slotTooltipText(state.player.hotbar[i]);
        if (tip) {
          showTooltip(canvas, layout.hotbar[i], tip.title, tip.subtitle);
          tooltipVisible = true;
        }
      }
    }

    if (resultSlot && !layout.mobile) {
      const def = getItemDefinition(resultSlot.id);
      ctx.font = `${layout.mobile ? 11 : 13}px Arial`;
      ctx.fillStyle = '#fff';
      ctx.fillText(def ? def.label : 'Результат', layout.result.x - 6, layout.result.y + layout.result.h + 18);
    }

    if (activeFurnace) drawFurnacePanel(ctx, layout, activeFurnace);
    if (activeChest) drawChestPanel(ctx, layout, state, activeChest);
    if (trader) drawTradePanel(ctx, layout, state, trader);

    if (!overDiscard && state.crafting.cursor && state.crafting.cursor.id != null && state.crafting.cursor.count > 0) {
      const cursorRect = { x: input.mouse.x - 20, y: input.mouse.y - 20, w: 40, h: 40 };
      drawSlot(ctx, cursorRect, state.crafting.cursor, true);
    }

    if (input.mouse) {
      const armor = ensureArmorSlots(state.player);
      for (const entry of Game.crafting.getArmorSlotRects(layout)) {
        if (input.mouse.x >= entry.rect.x && input.mouse.x <= entry.rect.x + entry.rect.w && input.mouse.y >= entry.rect.y && input.mouse.y <= entry.rect.y + entry.rect.h) {
          const tip = slotTooltipText(armor[entry.slotId]);
          if (tip) {
            showTooltip(canvas, entry.rect, tip.title, tip.subtitle);
            tooltipVisible = true;
          }
        }
      }
    }

    if (!tooltipVisible) hideTooltip();
  }

  Game.craftingRenderer = { drawCraftingOverlay };
})();
