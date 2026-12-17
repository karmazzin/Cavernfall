(() => {
  const G = window.MC2D;
  const { TILE: T, WORLD_H } = G.constants;
  const { EMBER_CORE, FOUR_ELEMENTS_ARTIFACT } = G.items.ITEM;
  const directions = ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'Space'];
  const colors = ['#d6924c', '#defaff', '#309aff', '#ff5327'];
  const center = m => ({ x: m.x + m.w / 2, y: m.y + m.h / 2 });

  function notice(s, text, duration = 1.5) {
    s.ui.noticeText = text;
    s.ui.noticeTimer = duration;
  }

  function hint(s) {
    const id = G.inventory.selectedItemId(s);
    const touch = s.ui.controlMode === 'touch';
    if (s.relics?.aim) return touch ? 'Отклони джойстик • Касание — отмена' : 'W A S D — направление • ЛКМ — отмена';
    const action = touch ? 'Касание' : 'ЛКМ';
    if (id === EMBER_CORE && !s.player.emberCooldown) return action + (touch ? ' → джойстик — рывок' : ' → W A S D — рывок');
    if (id === FOUR_ELEMENTS_ARTIFACT && !s.player.elementsCooldown) return action + ' по цели — четыре волны';
    return '';
  }

  function use(s, keys, targetX, targetY) {
    const p = s.player, id = G.inventory.selectedItemId(s);
    if (s.relics?.aim) {
      s.relics.aim = null;
      notice(s, 'Рывок отменён');
      return true;
    }
    if (id !== EMBER_CORE && id !== FOUR_ELEMENTS_ARTIFACT) return false;
    const core = id === EMBER_CORE;
    const cooldown = core ? p.emberCooldown : p.elementsCooldown;
    if (cooldown > 0) {
      notice(s, 'До готовности ' + Math.ceil(cooldown) + ' с');
      return true;
    }
    if (p.sleeping || s.relics?.dash) return true;
    const r = s.relics ||= { dimension: s.activeDimension };
    if (core) {
      r.aim = { left: 3, held: new Set(directions.filter(k => keys.has(k))), delay: 0 };
      notice(s, '', 0);
    } else {
      const origin = center(p);
      const dx = targetX - origin.x, dy = targetY - origin.y;
      const length = Math.hypot(dx, dy);
      if (length < 1) return true;
      p.elementsCooldown = 45;
      r.combo = {
        ...origin, length, angle: Math.atan2(dy, dx), colors, hit: new Set(),
        age: 0, duration: Math.max(0.25, length / (24*T)),
      };
      G.audio.playHit();
    }
    return true;
  }

  // Capture short taps even when both input events arrive between animation frames.
  function readDirection(s, keys) {
    const a = s.relics?.aim;
    if (!a || s.pause.open || s.crafting.open) return;
    for (const k of a.held) if (!keys.has(k)) a.held.delete(k);
    const pressed = k => keys.has(k) && !a.held.has(k);
    const x = pressed('KeyD') - pressed('KeyA');
    const y = pressed('KeyS') - (pressed('KeyW') || pressed('Space'));
    if (x || y) {
      if (!a.delay) a.delay = 0.065;
      a.x = x;
      a.y = y;
    }
  }

  function aimDash(s, r, keys, dt) {
    const a = r.aim;
    a.left -= dt;
    if (a.left <= 0 || s.crafting.open || G.inventory.selectedItemId(s) !== EMBER_CORE) {
      r.aim = null;
      return;
    }
    readDirection(s, keys);
    if (!a.delay || ((a.delay -= dt) > 0 && !(a.x && a.y))) return;
    const speed = 8 * T / 0.16 / Math.hypot(a.x, a.y);
    r.dash = { vx: speed * a.x, vy: speed * a.y, left: 0.16, hit: new Set() };
    r.trail = { points: [center(s.player)], left: 3, tick: 0.5, burning: new Set() };
    r.aim = null;
    s.player.emberCooldown = 10;
  }

  function dash(s, r, dt) {
    const p = s.player, d = r.dash;
    p.vx = d.vx;
    p.vy = d.vy;
    if (d.vx) p.facing = Math.sign(d.vx);
    p.stepUpHeight = 0;
    p.respawnInvuln = Math.max(p.respawnInvuln || 0, dt + 0.01);
    G.physics.moveEntity(s, p, Math.min(d.left, dt));
    p.x = Math.max(0, Math.min(p.x, G.constants.WORLD_W * T - p.w));
    p.y = Math.max(0, Math.min(p.y, WORLD_H * T - p.h));
    r.trail.points.push(center(p));
    d.left -= dt;
    if (d.left <= 0 || p.vx !== d.vx || p.vy !== d.vy) r.dash = null;
    p.vx = p.vy = 0;
  }

  function nearTrail(points, pos, radius) {
    for (let i = 1; i < points.length; i++) {
      const a = points[i-1], b = points[i], dx = b.x-a.x, dy = b.y-a.y;
      const t = Math.max(0, Math.min(1, ((pos.x-a.x)*dx + (pos.y-a.y)*dy) / (dx*dx + dy*dy || 1)));
      if (Math.hypot(pos.x-a.x-t*dx, pos.y-a.y-t*dy) <= radius) return true;
    }
    return false;
  }

  function targets(s) {
    const mobs = [...s.zombies, ...s.spiders, ...s.fireGuards,
      ...(s.horrorMobs || []).filter(m => m.kind !== 'bat'),
      ...(s.wildlife || []).filter(m => m.angry && !m.tamed)];
    for (const key of G.layers.singles) {
      if (key === 'friendlyFireKing' || (key === 'airGuardian' && !s.player.steamForm)) continue;
      if (s[key]) mobs.push(s[key]);
    }
    return mobs.filter(m => m.hp > 0 && G.layers.same(s.player, m));
  }

  // The four fronts travel together. Sweep the segment between frames, including the target.
  function advanceWaves(combo, mobs, dt) {
    const start = combo.length * combo.age / combo.duration;
    combo.age = Math.min(combo.duration, combo.age + dt);
    const end = combo.length * combo.age / combo.duration;
    const cos = Math.cos(combo.angle), sin = Math.sin(combo.angle);
    for (const mob of mobs) {
      if (combo.hit.has(mob) || mob.hp <= 0) continue;
      const pos = center(mob);
      const x = pos.x - combo.x, y = pos.y - combo.y;
      const along = x*cos + y*sin, across = y*cos - x*sin;
      const halfWidth = (Math.abs(cos)*mob.w + Math.abs(sin)*mob.h)/2;
      const halfHeight = (Math.abs(sin)*mob.w + Math.abs(cos)*mob.h)/2;
      if (along < start-halfWidth || along > end+halfWidth || Math.abs(across) > halfHeight+9) continue;
      combo.hit.add(mob);
      mob.hp -= 5 * combo.colors.length;
    }
  }

  function update(s, keys, elapsed) {
    const p = s.player;
    const r = s.relics;
    if (r && (r.dimension !== s.activeDimension || p.health <= 0 || s.worldMeta.mode.includes('spectator'))) s.relics = null;
    if (s.relics?.aim) aimDash(s, r, keys, elapsed);
    const dt = s.relics?.aim ? elapsed * 0.2 : elapsed;
    p.emberCooldown = Math.max(0, (p.emberCooldown || 0) - dt);
    p.elementsCooldown = Math.max(0, (p.elementsCooldown || 0) - dt);
    if (!s.relics) return dt;
    const d = r.dash;
    if (d) dash(s, r, dt);
    const mobs = G.christmas.isWorld(s) ? [] : targets(s);
    const f = r.trail;
    if (f) {
      f.tick -= dt;
      f.left -= dt;
      for (const m of mobs) {
        if (nearTrail(f.points, center(m), T*0.65 + Math.max(m.w,m.h)/2)) {
          f.burning.add(m);
          if (d && !d.hit.has(m)) {
            m.hp -= 5;
            d.hit.add(m);
          }
        }
        if (f.tick <= 0 && f.burning.has(m)) m.hp -= 1;
      }
      if (f.tick <= 0) f.tick += 0.5;
      if (f.left <= 0) r.trail = null;
    }
    if (r.combo) {
      advanceWaves(r.combo, mobs, dt);
      if (r.combo.age >= r.combo.duration) r.combo = null;
    }
    if (!r.aim && !r.dash && !r.trail && !r.combo) s.relics = null;
    return dt;
  }

  G.relics = { use, update, readDirection, hint };
})();
