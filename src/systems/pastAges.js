(() => {
  const G = window.MC2D,
    B = G.blocks.BLOCK,
    I = G.items.ITEM,
    T = G.constants.TILE,
    inv = G.inventory;
  const night = (s) => G.dayCycle.phaseInfo(s).phase === 'night';
  function create(kind, x, floor) {
    if (['bird', 'gull', 'butterfly'].includes(kind)) {
      const e = G.ambientNature.create(kind === 'gull' ? 'bird' : kind, x, floor - 7);
      return { ...e, kind, flowerX: Math.floor(x / T), flowerY: Math.floor(floor / T) - 1 };
    }
    const e = G.wildlife.create(kind, x, floor);
    const [w, h] = {
      cat: [15, 12],
      crab: [14, 8],
      mummy: [32, 56],
      keeper: [14, 24],
      resident: [14, 22],
      underground_king: [16, 26],
    }[kind];
    return { ...e, w, h, y: floor - h, homeY: floor - h, tone: Math.floor(Math.random() * 5) };
  }
  function summon(s, kind, x, y, height, layer) {
    const floor = (y + height) * T;
    if (['santa', 'snowman', 'reindeer', 'snow', 'pumpkin', 'scare'].includes(kind)) {
      const winter = ['snow', 'pumpkin', 'scare'].includes(kind);
      const e = G.christmas.createMob(winter ? 'winter' : kind, x * T, y * T);
      if (winter) Object.assign(e, { winterType: kind, stock: 0, elapsed: 0, mood: 0 });
      (s.christmasMobs ||= []).push({ ...e, layer, y: floor - e.h });
      return;
    }
    const e = create(kind.startsWith('keeper') ? 'keeper' : kind, x * T, floor);
    if (e.kind === 'keeper') e.variant = kind.split('_')[1] || 'roots';
    if (kind === 'mummy')
      Object.assign(e, { hp: 48, maxHp: 48, isBoss: true, name: 'Погребённый царь', step: 0, timer: 2, hitCd: 0 });
    if (kind === 'cat')
      e.ownerId = s.humans?.slice().sort((a, b) => Math.abs(a.x - e.x) - Math.abs(b.x - e.x))[0]?.id;
    (s.wildlife ||= []).push({ ...e, summoned: true, layer });
  }
  function witches(s, dt) {
    s.swampTimer = (s.swampTimer || 0) - dt;
    if (s.swampTimer > 0) return;
    s.swampTimer = 10;
    const mobs = (s.horrorMobs ||= []);
    if (mobs.filter((e) => e.swamp && e.hp > 0).length >= 3) return;
    const px = Math.floor(s.player.x / T);
    for (let i = 0; i < 24; i++) {
      const x = px + (Math.random() < 0.5 ? -1 : 1) * (8 + Math.floor(Math.random() * 12)),
        y = s.surfaceAt[x];
      if (s.biomeAt[x] !== 'swamp' || Math.abs(s.player.y - y * T) > 160) continue;
      if (
        !G.world.blockSolid(G.world.getBlock(s, x, y, 1)) ||
        [1, 2].some((j) => G.world.getBlock(s, x, y - j, 1) !== B.AIR)
      )
        continue;
      mobs.push({ ...G.horrorMobs.create('witch', x * T, y * T - 24), swamp: true });
      break;
    }
  }
  function sniff(s, e, dt) {
    e.sniffTime = (e.sniffTime || 0) - dt;
    if (e.sniffTime <= 0) {
      e.sniffTime = 0.5;
      e.find = null;
      const x = Math.floor(e.x / T),
        y = Math.floor(e.y / T);
      let best = 8;
      for (let i = x - 7; i <= x + 7; i++)
        for (let j = y - 3; j <= y + 6; j++) {
          const d = Math.hypot(i - x, j - y);
          if (
            d < best &&
            G.world.getBlock(s, i, j, e.layer || 1) === B.SUSPICIOUS_SAND
          ) {
            best = d;
            e.find = { x: i * T, y: j * T };
          }
        }
    }
    if (e.find && Math.abs(e.find.x - e.x) < 6) {
      G.achievementsSystem.unlockAchievement(s, 'past_sniff');
      s.ui.noticeText = 'Волк нашёл подозрительный песок!';
      s.ui.noticeTimer = 1;
    }
    return e.find;
  }
  function drop(s, m, itemId) {
    s.foods.push({
      x: m.x,
      y: m.y,
      w: 8,
      h: 8,
      vx: 0,
      vy: -45,
      t: 0,
      layer: m.layer || 1,
      amount: 1,
      itemId,
      pickupDelay: 0.3,
    });
  }
  function actors(s) {
    const all = G.christmas.mobEntries(s);
    if (s.activeDimension === 'underground') {
      for (const key of ['keepers', 'residents'])
        for (const mob of s.undergroundWorldMeta?.[key] || []) all.push({ mob, ref: { listKey: key } });
    }
    for (const r of G.ancient.rooms(s)) if (r.boss) all.push({ mob: r.boss, ref: { listKey: 'tomb' } });
    return all;
  }
  function protectedMob(s, m) {
    return m.chief || m.kind === 'santa' || m.kind === 'underground_king' || m === s.friendlyFireKing;
  }
  function hurt(s, { mob: m, ref }, power) {
    if (protectedMob(s, m) || m.hp <= 0) return false;
    const key = ref.listKey;
    if (m === s.airGuardian && !s.player.steamForm) return false;
    if (key === 'tomb' || m.kind === 'mummy') return G.ancient.hit(s, m.x + 1, m.y + 1, power);
    if (key === 'wildlife') return G.wildlife.hit(s, m, power);
    if (key === 'horrorMobs') return G.layers.withLayer(s, m.layer || 1, () => G.horrorMobs.hit(s, m, power, true));
    const list = s[key] || s.undergroundWorldMeta?.[key];
    if (key === 'dwarves') G.dwarvesEntity.hitDwarf(s, m, power);
    else m.hp = (m.hp ?? 6) - power;
    if (m.hp <= 0 && list) {
      const index = list.indexOf(m);
      if (index < 0) return false;
      if (key === 'humans') G.humansEntity.removeResident(s, index);
      else if (key === 'dwarves') G.dwarvesEntity.removeDwarf(s, index, true);
      else if (key === 'zombies') G.zombiesEntity.defeatZombie(s, index);
      else {
        if (key === 'animals') G.animalsEntity.spawnFood(s, m.x, m.y, I.RAW_MUTTON, 1);
        list.splice(index, 1);
      }
    }
    return true;
  }
  function target(s, x, y, layer, filter = () => true, pad = 0, entries = actors(s)) {
    return entries.find(
      ({ mob: m, ref }) =>
        filter(ref) &&
        (!layer || (m.layer || 1) === layer) &&
        !(m.kind === 'spirit' && !night(s)) &&
        x >= m.x - pad &&
        x <= m.x + (m.w || 14) + pad &&
        y >= m.y - pad &&
        y <= m.y + (m.h || 22) + pad,
    );
  }
  function wear(s) {
    const slot = inv.selectedToolSlot(s);
    if (slot && !G.creativeInventory.isCreativeMode(s)) inv.damageSlotTool(slot);
  }
  function input(s, mouse, p, dt) {
    const id = inv.selectedItemId(s),
      a = s.player,
      x = a.x + a.w / 2,
      y = a.y + a.h / 2;
    const dx = p.worldX - x,
      dy = p.worldY - y,
      d = Math.hypot(dx, dy) || 1;
    const touch = s.ui.controlMode === 'touch';
    const right = mouse.button === 2;
    if (s.aim && (s.aim.id !== id || s.gameOver || s.aim.dimension !== s.activeDimension)) delete s.aim;
    if (!G.christmas.isWorld(s) && (id === I.BOW || id === I.SPEAR)) {
      if (mouse.down && (right || (touch && (id === I.BOW || !mouse.justPressed)))) {
        const aim = (s.aim ||= { id, power: 0, dimension: s.activeDimension });
        Object.assign(aim, { dx: dx / d, dy: dy / d, power: Math.min(1, aim.power + dt) });
        if (id === I.SPEAR && Math.hypot(a.vx, a.vy) > 45 && a.vx * dx + a.vy * dy > 0)
          thrust(s, x, y, aim, 4 + Math.floor(Math.hypot(a.vx, a.vy) / 45));
        return true;
      }
      if (s.aim && !mouse.down) {
        const aim = s.aim;
        delete s.aim;
        if (id === I.BOW) {
          const free = G.creativeInventory.isCreativeMode(s);
          if (!free && !inv.countItem(s, I.ARROW)) {
            s.ui.noticeText = 'Нет стрел';
            s.ui.noticeTimer = 2;
            return true;
          }
          if (!free) inv.removeItem(s, I.ARROW, 1);
          const speed = 160 + aim.power * 350;
          (s.arrows ||= []).push({
            x,
            y,
            vx: aim.dx * speed,
            vy: aim.dy * speed,
            power: 2 + Math.round(aim.power * 5),
            layer: a.layer || 1,
            dimension: s.activeDimension,
            life: 5,
            free,
          });
          wear(s);
        }
        return true;
      }
      if (id === I.SPEAR && !right && mouse.justPressed && thrust(s, x, y, { dx: dx / d, dy: dy / d }, 4))
        return true;
    }
    if (!mouse.justPressed || d > 110) return false;
    const soils = [B.SAND, B.GRASS, B.DIRT, B.SILT];
    const plantingY = p.ty - (soils.includes(G.world.getBlock(s, p.tx, p.ty)) ? 1 : 0);
    if (
      !right &&
      id === I.ANCIENT_SEEDS &&
      G.world.getBlock(s, p.tx, plantingY) === B.AIR &&
      soils.includes(G.world.getBlock(s, p.tx, plantingY + 1))
    ) {
      G.world.setBlock(s, p.tx, plantingY, B.DUNE_FLOWER);
      if (!G.creativeInventory.isCreativeMode(s)) inv.removeItem(s, id, 1);
      return true;
    }
    if (right || G.christmas.isWorld(s)) return false;
    const hit = target(s, p.worldX, p.worldY, null, (r) =>
      ['humans', 'waterfolk', 'windfolk', 'keepers', 'residents', 'christmasMobs'].includes(r.listKey),
    );
    if (!hit || (touch && hit.ref.listKey === 'humans' && !inv.selectedToolId(s))) return false;
    if (hurt(s, hit, G.tools.getAttackDamage(inv.selectedToolId(s)))) {
      G.audio.playHit();
      wear(s);
    }
    return true;
  }
  function thrust(s, x, y, aim, power) {
    if (s.thrustCd > 0) return true;
    const entries = actors(s);
    for (let i = 8; i <= 144; i += 4) {
      const tx = x + aim.dx * i,
        ty = y + aim.dy * i;
      if (G.world.blockSolid(G.world.getBlock(s, Math.floor(tx / T), Math.floor(ty / T), s.player.layer || 1)))
        break;
      const hit = target(s, tx, ty, s.player.layer || 1, undefined, 2, entries);
      if (hit && hurt(s, hit, power)) {
        wear(s);
        G.audio.playHit();
        s.spearStrike = { dx: aim.dx, dy: aim.dy };
        s.thrustCd = 0.38;
        return true;
      }
    }
    return false;
  }
  function update(s, dt) {
    s.thrustCd = Math.max(0, (s.thrustCd || 0) - dt);
    if (s.arrows?.length)
      s.arrows = s.arrows.filter((a) => {
        if (a.dimension !== s.activeDimension || (a.life -= dt) < 0) return false;
        a.vy += 330 * dt;
        const entries = actors(s);
        const steps = Math.ceil((Math.hypot(a.vx, a.vy) * dt) / 3);
        for (let i = 0; i < steps; i++) {
          const x = a.x + (a.vx * dt) / steps,
            y = a.y + (a.vy * dt) / steps;
          if (G.world.blockSolid(G.world.getBlock(s, Math.floor(x / T), Math.floor(y / T), a.layer))) {
            if (!a.free)
              s.foods.push({
                x: a.x - 4,
                y: a.y - 4,
                w: 8,
                h: 8,
                vx: 0,
                vy: 0,
                t: 0,
                layer: a.layer,
                itemId: I.ARROW,
                amount: 1,
                pickupDelay: 0.3,
                stuck: { angle: Math.atan2(a.vy, a.vx) },
              });
            return false;
          }
          a.x = x;
          a.y = y;
          const hit = target(s, x, y, a.layer, undefined, 0, entries);
          if (hit) {
            if (hurt(s, hit, a.power)) G.achievementsSystem.unlockAchievement(s, 'past_arrow');
            return false;
          }
        }
        return true;
      });
  }
  G.past = { protectedMob, create, summon, witches, sniff, drop, input, update, actors };
})();
