(() => {
  const G = window.MC2D,
    B = G.blocks.BLOCK,
    I = G.items.ITEM,
    V = G.inventory;
  const { TILE: T } = G.constants;
  const giftBlocks = new Set([B.WRAPPED, B.BLUE_GIFT, B.GOLD_GIFT]);
  const excluded = new Set([B.AIR, B.BEDROCK, B.CHEST, B.FURNACE, B.GIFT, ...giftBlocks]);
  const known = new Set([...Object.values(B), ...Object.values(I)]);
  const unlock = (s, key) => G.achievementsSystem.unlockAchievement(s, 'winter_' + key);
  const isWinter = (d = new Date()) => [11, 0, 1].includes(d.getMonth());
  function say(s, text) {
    s.ui.noticeText = text;
    s.ui.noticeTimer = 3;
  }
  function valid(id, n, d) {
    if (typeof id !== 'string' && typeof id !== 'number') return false;
    if (excluded.has(id) || (!known.has(id) && !G.carving.parseItemId(id) && !G.shows?.parse(id)))
      return false;
    const def = G.items.getItemDefinition(id),
      max = G.items.getMaxDurability(id);
    return (
      def &&
      Number.isInteger(n) &&
      n > 0 &&
      n <= def.stackLimit &&
      (max ? Number.isInteger(d) && d > 0 && d <= max : d === null)
    );
  }
  function wrap({ id, count, durability }, color = 0, creative = false) {
    const d = durability ?? (G.items.getMaxDurability(id) || null);
    if (!valid(id, count, d)) return null;
    return 'parcel:' + JSON.stringify([id, count, d, color, creative]);
  }
  function unpack(key) {
    if (typeof key !== 'string' || !key.startsWith('parcel:') || key.length > 200) return null;
    try {
      const data = JSON.parse(key.slice(7));
      if (!Array.isArray(data) || data.length !== 5) return null;
      const [savedId, count, durability, color, creative] = data;
      // Gift codes issued before a block merge still carry the original ID.
      const id = G.items.retiredIds.get(savedId) ?? savedId;
      if (typeof creative !== 'boolean') return null;
      if (![0, 1, 2].includes(color) || !valid(id, count, durability)) return null;
      return { id, count, durability, color, creative };
    } catch {
      return null;
    }
  }
  function grant(s, items) {
    const slots = V.getStorageSlots(s),
      test = slots.map(V.cloneSlot);
    if (items.some((item) => V.addItemStackToSlots(test, item).count)) {
      say(s, 'Освободи место в инвентаре');
      return false;
    }
    slots.forEach((slot, i) => V.copySlot(slot, test[i]));
    return true;
  }
  function collect(s, x, y, open) {
    const key = s.parcels?.[x + ',' + y],
      content = unpack(key);
    if (!content || !grant(s, open ? [content, { id: I.PAPER, count: 8 }] : [{ id: key, count: 1 }]))
      return false;
    if (open) {
      G.world.setBlock(s, x, y, B.AIR);
      unlock(s, 'open');
      say(
        s,
        'В подарке — ' +
          G.items.getItemDefinition(content.id).label +
          ' × ' +
          content.count +
          ' и 8 листов бумаги',
      );
      G.winterUi?.sound('open');
    }
    return true;
  }

  // Deal from left to right, regardless of the order in which structures were built.
  function fillTreeGifts(s, sites) {
    const ordinary = [I.SNOWBALL, I.BERRIES, I.CARROT, I.BREAD, I.COAL, I.PAPER, I.WHEAT,
      I.GLASS_JAR, B.TORCH, I.STICK];
    const rare = [I.GINGER, I.BERRY_PIE, I.FIREWORK, I.IRON_INGOT];
    const used = new Set();
    let previous = [];
    let tool = Math.floor(Math.random() * 3);
    for (const { x, floor, offsets, santa } of sites.sort((a, b) => a.x - b.x)) {
      if (santa) {
        santa.toolIndex = tool;
        tool = (tool + 1 + Math.floor(Math.random() * 2)) % 3;
      }
      const blue = ordinary.filter(id => !previous.includes(id));
      const gold = rare.filter(id => !previous.includes(id));
      const order = [];
      while (blue.length || gold.length) {
        const pool = !blue.length || (gold.length && Math.random() < 0.14) ? gold : blue;
        order.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
      }
      // Try combinations in shuffled order. Changing just the order or quantity isn't a new set.
      function choose(start, ids) {
        if (ids.length === offsets.length) {
          const key = ids.slice().sort().join(',');
          if (used.has(key)) return null;
          used.add(key);
          return ids;
        }
        for (let i = start; i < order.length; i++) {
          const result = choose(i + 1, [...ids, order[i]]);
          if (result) return result;
        }
        return null;
      }
      previous = choose(0, []) || order.slice(0, offsets.length);
      offsets.forEach((dx, i) => {
        const id = previous[i], special = rare.includes(id);
        const key = (x + dx) + ',' + (floor - 1);
        delete s.blockLayers[key];
        G.world.setBlock(s, x + dx, floor - 1, special ? B.GOLD_GIFT : B.BLUE_GIFT, 1);
        (s.parcels ||= {})[key] = wrap({ id, count: special ? 1 : 1 + Math.floor(Math.random() * 3) },
          special ? 2 : 1);
      });
    }
  }

  // Decorations run only after the new village, its field and neighbouring sites exist.
  function trees(s, villages = s.humanSettlements.villages, sites = []) {
    for (const v of villages) {
      if (v.type !== 'winter_village' || v.newYearTree) continue;
      // Infinite villages have only six free columns between the west field and tower.
      const compact = v.fields?.some(
        (field) => field.x < v.bounds.x0 && field.x + field.width >= v.bounds.x0 - 14,
      );
      const half = compact ? 2 : 4;
      const right = compact ? v.bounds.x0 - 2 : Math.max(v.bounds.x0 - 6, 9),
        cx = right - half,
        left = cx - half;
      if (right >= v.bounds.x0) continue;
      if (
        left < 1 ||
        villages.some(
          (o) =>
            o !== v && o.bounds.x0 <= right && (o.field ? o.field.x + o.field.width : o.bounds.x1) >= left,
        )
      )
        continue;
      if ([s.waterWell?.bounds, s.firePyramid?.bounds].some((r) => r && r.x0 <= right && r.x1 >= left))
        continue;
      const floor = s.surfaceAt[cx];
      if (!Number.isInteger(floor) || floor < 12) continue;
      const put = (x, y, b, layer = 1) => {
        delete s.blockLayers[x + ',' + y];
        G.world.setBlock(s, x, y, b);
        if (layer !== 1) s.blockLayers[x + ',' + y] = layer;
      };
      for (let x = left; x <= right; x++) {
        const old = s.surfaceAt[x];
        for (let y = Math.max(0, Math.min(floor - 11, old - 8)); y < floor; y++) put(x, y, B.AIR);
        for (let y = floor; y <= Math.max(floor + 1, old); y++) put(x, y, y === floor ? B.SNOW : B.DIRT);
        s.surfaceAt[x] = floor;
      }
      for (let k = 1; k <= 9; k++) {
        put(cx, floor - k, B.SPRUCE_WOOD, 3);
        if (k < 3) continue;
        const radius = (compact ? [2, 2, 1, 2, 1, 1, 0] : [4, 3, 2, 3, 2, 1, 0])[k - 3];
        for (let d = -radius; d <= radius; d++)
          if (d || k > 3) put(cx + d, floor - k, (d + k) % 2 ? B.SPRUCE_LEAF : B.FESTIVE_LEAF, 2);
      }
      put(cx, floor - 10, B.TREE_STAR, 2);
      const n = 3 + Math.floor(Math.random() * 4);
      const offsets = (compact ? [-2, 1, -1, 2] : [-3, 2, -1, 4, -4, 1]).slice(0, n);
      sites.push({ x: cx, floor, offsets });
      v.newYearTree = { x: cx, floor };
      if (s.christmas?.structures)
        s.christmas.structures.push({ kind: 'christmas_tree', x0: left, x1: right, floor });
      s.christmasMobs.push({
        ...G.christmas.createMob('santa', cx * T + 1, floor * T - 28),
        villageSanta: true,
      });
    }
    if (sites.length) fillTreeGifts(s, sites);
  }

  function placed(s, x, y, b, held, layer) {
    if (b === B.WRAPPED) {
      const gift = unpack(held);
      if (!gift) return;
      if (gift.color) G.world.setBlock(s, x, y, gift.color === 1 ? B.BLUE_GIFT : B.GOLD_GIFT, layer);
      (s.parcels ||= {})[x + ',' + y] = held;
      return;
    }
    const type =
      b === B.SNOWMAN_HEAD
        ? 'snow'
        : b === B.SCARECROW_HEAD
          ? 'scare'
          : b === B.CARVED_PUMPKIN
            ? 'pumpkin'
            : null;
    if (!type) return;
    const height = type === 'snow' ? 3 : 2;
    for (let i = 1; i < height; i++) if (G.world.getBlock(s, x, y + i, layer) !== B.SNOW) return;
    for (let i = 0; i < height; i++) G.world.setBlock(s, x, y + i, B.AIR, layer);
    const h = height * T - 4;
    (s.christmasMobs ||= []).push({
      ...G.christmas.createMob('winter', x * T + 1, (y + height) * T - h),
      winterType: type,
      layer,
      h,
      stock: 0,
      elapsed: 0,
      mood: 0,
    });
    unlock(s, 'friend');
    const a = G.achievementsSystem.ensureAchievementsState(s);
    a.snowTypes = (a.snowTypes || 0) | { snow: 1, scare: 2, pumpkin: 4 }[type];
    if (a.snowTypes === 7) unlock(s, 'family');
  }
  const lines = [
    'С наступающим!',
    'А ты хорошо себя вёл?',
    'Какая красавица наша ёлочка!',
    'Мороз крепчает!',
    'С Новым годом!',
  ];
  function update(s, dt) {
    if (!s.christmasMobs?.length) return;
    const mobs = s.christmasMobs;
    const angryDwarves = new Set(
      (s.dwarfColony?.settlements || []).filter((v) => v.hostileToPlayer).map((v) => v.id),
    );
    const danger = mobs.some((m) => m.winterType === 'scare' || m.winterType === 'pumpkin')
      ? [
          ...(s.zombies || []),
          ...(s.spiders || []),
          ...(s.fireGuards || []),
          ...(s.horrorMobs || []),
          ...(s.wildlife || []).filter((m) => m.angry && !m.tamed),
          ...(s.dwarves || []).filter((m) => angryDwarves.has(m.settlementId)),
          ...[
            ...(s.humans || []),
            ...(s.dwarves || []),
            ...(s.windfolk || []),
            ...(s.waterfolk || []),
          ].filter((m) => m.hostileToPlayer),
        ]
      : [];
    const bosses = G.layers.singles
      .filter((k) => k !== 'friendlyFireKing')
      .map((k) => s[k])
      .filter(Boolean);
    for (const m of mobs) {
      const near = (o, n = 12) => o.hp > 0 && G.layers.same(o, m) && Math.hypot(o.x - m.x, o.y - m.y) < n * T;
      if (m.kind === 'santa') {
        if (m.villageSanta) m.x = Math.max(m.homeX - 5 * T, Math.min(m.homeX + 5 * T, m.x));
        if (Math.hypot(m.x - s.player.x, m.y - s.player.y) < T * 9) {
          unlock(s, 'santa');
          if (m.villageSanta && s.settings?.ambientNpcSpeech !== false && !(m.talk > 0)) {
            s.speechBubbles.push({
              text: lines[Math.floor(Math.random() * lines.length)],
              speakerRef: { listKey: 'christmasMobs', index: mobs.indexOf(m) },
              x: m.x + 7,
              y: m.y,
              timer: 3.4,
              maxTimer: 3.4,
              priority: 'ambient',
            });
            m.talk = 25;
          }
        }
        m.talk = (m.talk || 0) - dt;
      }
      if (!m.winterType) continue;
      const x = Math.floor((m.x + 7) / T),
        y = Math.floor((m.y + m.h - 1) / T);
      if (s.activeDimension === 'fire' || ['desert', 'volcano', 'fire_caves'].includes(s.biomeAt[x])) {
        m.hp -= dt;
        if (m.hp <= 0) {
          G.world.setBlock(s, x, y, B.WATER, m.layer);
          continue;
        }
      }
      if (m.winterType === 'snow') {
        m.elapsed += dt;
        if (m.elapsed >= 30) {
          m.stock = Math.min(8, m.stock + 1);
          m.elapsed %= 30;
        }
      } else if (m.winterType === 'pumpkin') {
        m.mood =
          danger.some((o) => near(o)) || bosses.some((o) => near(o))
            ? 2
            : [...(s.dwarves || []), ...(s.windfolk || []), ...(s.waterfolk || [])].some((o) => near(o))
              ? 1
              : 0;
      } else
        for (const o of danger)
          if (!o.isBoss && near(o, 8)) {
            o.fleeWinter = Math.sign(o.x - m.x) || 1;
          }
    }
    s.christmasMobs = mobs.filter((m) => m.hp > 0);
  }
  function click(s, input, { tx, ty, wx, wy }, dist) {
    const slot = s.player.hotbar[s.player.selectedSlot],
      right = input.mouse.button === 2;
    const b = G.world.getBlock(s, tx, ty),
      first = input.mouse.justPressed;
    if (first) s._winterUse = false;
    if (s._winterUse && right) return true;
    if (right && dist <= 110) {
      if (giftBlocks.has(b)) {
        if (first) {
          collect(s, tx, ty, true);
          s._winterUse = true;
        }
        return true;
      }
      if (b === B.SHOW_TABLE) {
        if (first) G.winterUi.table(s);
        return true;
      }
      const m = s.christmasMobs?.find(
        (o) =>
          o.winterType === 'snow' && wx >= o.x - 2 && wx <= o.x + o.w + 2 && wy >= o.y - 2 && wy <= o.y + o.h,
      );
      if (m) {
        if (first && !m.stock) say(s, 'Снежки ещё не готовы');
        else if (first && grant(s, [{ id: I.SNOWBALL, count: m.stock }])) {
          say(s, 'Снежки × ' + m.stock);
          m.stock = 0;
        }
        return true;
      }
    }
    if (!right && slot?.count && (slot.id === I.SNOWBALL || G.shows?.parse(slot.id))) {
      if (first) {
        G.shows.use(s, slot.id, wx, wy);
        if (!G.creativeInventory.isCreativeMode(s)) V.removeFromSlot(slot, 1);
      }
      return true;
    }
    return false;
  }
  function drawSnow(c, m, x, y) {
    const r = (a, b, w, h, col) => {
      c.fillStyle = col;
      c.fillRect(x + a, y + b, w, h);
    };
    r(0, 13, 14, m.h - 13, '#a5cbde');
    r(1, 13, 12, m.h - 15, '#edfbff');
    for (let i = 18; i < m.h - 2; i += 6) r(6, i, 2, 2, '#29415b');
    r(-4, 17, 5, 2, '#79472e');
    r(13, 17, 5, 2, '#79472e');
    r(0, 12, 14, 3, '#d93453');
    r(2, 15, 3, 6, '#a92142');
    if (m.winterType === 'scare') {
      G.worldRenderer.drawBlock(c, B.SCARECROW_HEAD, x - 1, y - 3, 0);
      return;
    }
    if (m.winterType === 'snow') {
      icon(c, B.SNOWMAN_HEAD, x - 1, y - 3, 16);
      if (m.stock) r(13, 15, 5, 5, '#fff');
      return;
    }
    r(0, 15, 14, 6, '#447e98');
    r(-4, 16, 5, 4, '#779749');
    r(13, 16, 5, 4, '#779749');
    r(5, -2, 4, 3, '#446631');
    r(0, 1, 14, 11, m.mood === 2 ? '#ce3236' : '#ed882b');
    r(2, 1, 2, 11, m.mood === 2 ? '#f75643' : '#ffb341');
    const ink = '#3b2225';
    for (const a of [2, 9]) r(a, 4, 3, m.mood === 1 ? 3 : 2, ink);
    if (m.mood === 2) {
      r(4, 5, 2, 2, ink);
      r(8, 5, 2, 2, ink);
    }
    r(4, 9, 6, 1, ink);
    if (m.mood !== 1) for (const a of [3, 10]) r(a, m.mood ? 10 : 8, 1, 1, ink);
  }
  const icons = new Set([
    ...giftBlocks,
    B.SNOWMAN_HEAD,
    B.SHOW_TABLE,
    I.PAPER,
    I.SNOWBALL,
    I.FIREWORK,
    I.DOUGH_MAN,
    I.GINGER,
  ]);
  function icon(c, id, x, y, size) {
    if (typeof id === 'number' && !icons.has(id)) return false;
    const parcel = unpack(id);
    if (parcel) id = [B.WRAPPED, B.BLUE_GIFT, B.GOLD_GIFT][parcel.color];
    if (typeof id === 'string' && id.startsWith('show:')) id = I.FIREWORK;
    if (!icons.has(id)) return false;
    const u = size / 16,
      r = (a, b, w, h, col) => {
        c.fillStyle = col;
        c.fillRect(x + a * u, y + b * u, w * u, h * u);
      };
    const white = '#f3fcff',
      dark = '#233957',
      gold = '#ffdc67';
    if (giftBlocks.has(id)) {
      const color = id === B.WRAPPED ? '#d33554' : id === B.BLUE_GIFT ? '#347bd8' : '#e89321';
      r(1, 4, 14, 12, dark);
      r(2, 4, 12, 11, color);
      r(0, 3, 16, 3, color);
      r(1, 6, 14, 1, '#48224270');
      const ribbon = id === B.GOLD_GIFT ? '#a21b46' : gold;
      r(7, 2, 2, 13, ribbon);
      r(3, 0, 4, 3, ribbon);
      r(9, 0, 4, 3, ribbon);
      r(4, 1, 2, 1, white);
      r(10, 1, 2, 1, white);
    } else if (id === B.SHOW_TABLE) {
      r(1, 5, 14, 11, '#623c39');
      r(3, 9, 10, 7, '#303354');
      r(0, 3, 16, 4, '#447aac');
      r(0, 3, 16, 1, '#a0eaff');
      r(7, 8, 2, 7, gold);
      r(5, 10, 6, 2, gold);
      r(2, 0, 2, 3, '#ff4964');
      r(12, 1, 2, 2, gold);
    } else if (id === I.PAPER) {
      r(2, 2, 12, 14, '#89b2ca');
      r(2, 1, 11, 13, white);
      r(10, 1, 3, 3, '#c7e9ef');
      for (const a of [6, 8, 10]) r(4, a, 7, 1, '#98c4da');
    } else if (id === I.FIREWORK) {
      r(7, 8, 2, 8, gold);
      r(5, 5, 6, 8, white);
      r(5, 8, 6, 3, '#d94c57');
      for (let i = 0; i < 5; i++) r(7 - i, 1 + i, 2 + i * 2, 1, '#fc4963');
    } else if (id === I.SNOWBALL || id === B.SNOWMAN_HEAD) {
      r(3, 2, 10, 12, '#8dc1da');
      r(2, 4, 12, 8, white);
      r(4, 2, 8, 11, white);
      if (id === B.SNOWMAN_HEAD) {
        r(0, 3, 16, 2, dark);
        r(3, 0, 10, 3, dark);
        r(4, 7, 2, 2, dark);
        r(10, 7, 2, 2, dark);
        r(7, 10, 6, 2, '#ff8b23');
      }
    } else {
      const cookie = id === I.GINGER ? '#c37837' : '#e4be84';
      r(5, 0, 6, 6, cookie);
      r(1, 6, 14, 3, cookie);
      r(5, 8, 6, 5, cookie);
      r(3, 12, 4, 4, cookie);
      r(9, 12, 4, 4, cookie);
      r(6, 2, 1, 1, dark);
      r(9, 2, 1, 1, dark);
      r(7, 4, 2, 1, white);
      r(7, 7, 2, 2, '#ef3451');
      r(7, 10, 2, 2, white);
    }
    return true;
  }
  G.winter = {
    wrap,
    unpack,
    giftBlocks,
    grant,
    collect,
    trees,
    placed,
    click,
    update,
    icon,
    drawSnow,
    isWinter,
    unlock,
    say,
  };
})();
