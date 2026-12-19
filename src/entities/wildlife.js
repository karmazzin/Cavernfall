(() => {
  const Game = window.MC2D;
  const { TILE, GRAVITY } = Game.constants;
  const { BLOCK } = Game.blocks;
  const { ITEM } = Game.items;
  const threats = new WeakMap();
  const sameLayer = (a, b) => (a?.layer || 1) === (b?.layer || 1);
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const biome = (s, x) => s.biomeAt?.[Math.floor(x / TILE)];
  const isNight = s => Game.dayCycle.phaseInfo(s).phase === 'night';
  const bosses = s => [s.kraken, s.fireKing, s.airGuardian, s.evilTrunk, s.goldenFlowerGuardian, s.fireBoss, s.airThief].filter(Boolean);
  const isBoss = (s, e) => bosses(s).includes(e) || e?.isBoss;
  function create(kind, x, y) {
    return { kind, x, y, homeX: x, homeY: y, w: kind === 'firefly' ? 5 : kind === 'spirit' ? 12 : kind === 'tiger' ? 32 : kind === 'fox' ? 18 : 22, h: kind === 'firefly' ? 5 : kind === 'tiger' ? 20 : kind === 'fox' ? 12 : 14,
      vx: 0, vy: 0, maxHp: kind === 'tiger' ? 24 : kind === 'wolf' ? 16 : 6, hp: kind === 'tiger' ? 24 : kind === 'wolf' ? 16 : 6, dir: 1, onGround: false,
      tamed: false, sitting: false, angry: false, tameThreshold: kind === 'wolf' ? 7 + Math.floor(Math.random() * 9) : 1,
      fed: 0, giftTimer: 120 + Math.random() * 60, attackCd: 0, frightCd: 0, age: 0, breedTimer: 45 + Math.random() * 30 };
  }
  function initialize(state, reset = false) {
    if (Array.isArray(state.wildlife) && !reset) return;
    state.wildlife = [];
    if (state.activeDimension && state.activeDimension !== 'overworld') return;
    const width = state.surfaceAt.length;
    for (let start = 0; start < width;) {
      const b = state.biomeAt[start];
      let end = start + 1;
      while (end < width && state.biomeAt[end] === b) end++;
      const kind = b === 'jungle' ? 'tiger' : b === 'mixed_forest' ? 'wolf' : b === 'conifer_forest' ? 'fox' : b === 'swamp' ? 'firefly' : null;
      const length = end - start;
      const minimum = kind === 'tiger' ? 50 : kind === 'wolf' || kind === 'fox' ? 30 : 12;
      const spacing = kind === 'tiger' ? 160 : kind === 'wolf' ? 90 : kind === 'fox' ? 140 : 17;
      if (kind && length >= minimum) {
        const count = Math.max(1, Math.floor(length / spacing));
        for (let i = 0; i < count; i++) {
          const left = Math.max(2, Math.floor(start + length * i / count));
          const right = Math.min(width - 3, Math.floor(start + length * (i + 1) / count));
          const center = Math.floor((left + right) / 2);
          // Search this animal's own sparse section for a clear body footprint.
          for (let offset = 0; offset < right - left; offset++) {
            const tx = center + (offset % 2 ? -1 : 1) * Math.ceil(offset / 2);
            if (tx < left || tx >= right) continue;
            const animal = create(kind, tx * TILE, 0);
            animal.y = state.surfaceAt[tx] * TILE - animal.h - 1;
            animal.homeY = animal.y;
            animal.origin = 'natural';
            if (!clearBody(state,animal,1)) continue;
            state.wildlife.push(animal);
            if (kind === 'firefly') {
              const mate = create(kind,animal.x+12,animal.y-14);
              const spirit = create('spirit',animal.x-20,animal.y-12);
              mate.origin = spirit.origin = 'natural';
              if (clearBody(state,mate,1)) state.wildlife.push(mate);
              if (clearBody(state,spirit,1)) state.wildlife.push(spirit);
            }
            break;
          }
        }
      }
      start = end;
    }
  }
  function clearBody(state,e,layer) {
    for (let ty = Math.floor(e.y/TILE); ty <= Math.floor((e.y+e.h-1)/TILE); ty++) {
      for (let tx = Math.floor(e.x/TILE); tx <= Math.floor((e.x+e.w-1)/TILE); tx++) {
        const id = Game.world.getBlock(state,tx,ty,layer);
        if (Game.world.blockSolid(id)) return false;
        if (!['firefly','spirit'].includes(e.kind) && (id === BLOCK.WATER || id === BLOCK.LAVA)) return false;
      }
    }
    return true;
  }
  function normalizeHealth(e) {
    e.maxHp = e.kind === 'mummy' ? 48 : e.kind === 'tiger' ? 24 : e.kind === 'wolf' ? 16 : 6;
    if (!Number.isFinite(e.hp)) e.hp = e.maxHp;
    e.hp = Math.min(e.hp,e.maxHp);
  }

  function consume(state, slot) {
    if (!['creative', 'infinite_inventory'].includes(state.worldMeta?.mode)) Game.inventory.removeFromSlot(slot, 1);
  }
  function drop(state, e, itemId) {
    if (itemId != null) (state.foods ||= []).push({ x: e.x, y: e.y, w: 10, h: 10, itemId, amount: 1, t: 0 });
  }
  function interact(state, e) {
    if (!e || e.hp <= 0 || !sameLayer(e,state.player) || e.kind === 'spirit' && !isNight(state)) return false;
    const slot = state.player.hotbar[state.player.selectedSlot];
    if (e.kind === 'firefly' && slot?.id === ITEM.GLASS_JAR && slot.count > 0) {
      consume(state, slot); e.hp = 0; drop(state, state.player, ITEM.FIREFLY_JAR); return true;
    }
    if (!['wolf', 'tiger'].includes(e.kind)) return false;
    if (e.tamed) { e.sitting = !e.sitting; return true; }
    if (slot?.id !== (e.kind === 'tiger' ? ITEM.RAW_MUTTON : ITEM.TASTY_STICK) || !(slot.count > 0)) return false;
    consume(state, slot);
    e.fed = (e.fed || 0) + 1;
    if (e.fed >= e.tameThreshold) { e.tamed = true; e.angry = false; e.sitting = false; }
    return true;
  }
  function hit(state, e, damage) {
    if (!e || e.kind === 'spirit' && !isNight(state) || !Number.isFinite(damage) || damage <= 0) return false;
    e.hp -= damage;
    e.angry = !e.tamed && ['wolf', 'tiger'].includes(e.kind);
    return true;
  }
  function notifyPlayerHurt(state, attacker) {
    if (!attacker || attacker.tamed || !sameLayer(attacker,state.player) || isBoss(state, attacker)) return;
    threats.set(state, { attacker, dimension: state.activeDimension, settlementId: (state.dwarves || []).includes(attacker) ? attacker.settlementId : null, time: 20 });
  }
  function habitat(state, e) {
    let water = false, tree = false;
    const tx = Math.floor(e.x / TILE), ty = Math.floor(e.y / TILE);
    const trees = [BLOCK.WILLOW_WOOD, BLOCK.WILLOW_LEAF, BLOCK.MANGROVE_WOOD, BLOCK.MANGROVE_LEAF].filter(id => id != null);
    for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
      const id = Game.world.getBlock(state, tx + dx, ty + dy);
      water ||= id === BLOCK.WATER; tree ||= trees.includes(id);
    }
    return water && tree;
  }
  function releaseFirefly(state, tx, ty) {
    const slot = state.player.hotbar[state.player.selectedSlot];
    if (slot?.id !== ITEM.FIREFLY_JAR || slot.count <= 0 || Game.world.blockSolid(Game.world.getBlock(state, tx, ty))) return false;
    initialize(state); consume(state, slot); state.wildlife.push(create('firefly', tx * TILE, ty * TILE));
    drop(state, state.player, ITEM.GLASS_JAR); return true;
  }
  function localSapling(state, e) {
    const names = { jungle: 'JUNGLE', swamp: 'WILLOW', conifer_forest: 'SPRUCE', autumn_forest: 'MAPLE', birch_forest: 'BIRCH' };
    return BLOCK[(names[biome(state, e.x)] || 'OAK') + '_SAPLING'] || BLOCK.OAK_SAPLING;
  }
  function gift(state, e) {
    const roll = Math.random();
    drop(state, e, roll < .45 ? ITEM.STICK : roll < .65 ? BLOCK.STONE : roll < .80 ? ITEM.WHEAT_SEEDS : roll < .88 ? localSapling(state, e) : roll < .90 ? ITEM.COAL : null);
  }
  function hurtTarget(state, target, damage) {
    target.hp -= damage;
    if (target.hp > 0) return;
    for (const key of ['zombies','spiders','fireGuards','dwarves']) {
      const index = state[key]?.indexOf(target) ?? -1;
      if (index < 0) continue;
      if (key === 'zombies' && Game.zombiesEntity?.defeatZombie) Game.zombiesEntity.defeatZombie(state,index);
      else if (key === 'dwarves' && Game.dwarvesEntity?.removeDwarf) Game.dwarvesEntity.removeDwarf(state,index,false);
      else state[key].splice(index,1);
      break;
    }
  }
  function skirtHut(state, spirit, light, dt) {
    for (const hut of state.undergroundSites?.witchHuts || []) {
      const center = (hut.x + 0.5) * TILE;
      const roof = (hut.floor - 10) * TILE;
      const dx = spirit.x + spirit.w / 2 - center;
      if (Math.abs(dx) > 9 * TILE || spirit.y > (hut.floor + 6) * TILE) continue;
      const side = Math.sign(dx) || 1;
      const target = (light?.x ?? spirit.homeX) - center;
      const margin = 8 * TILE;
      if (Math.abs(dx) >= margin && target * side >= margin) continue;
      // Follow a light on the far side via the roof. Never descend into the hut.
      const crossing = Math.abs(target) >= margin && spirit.y <= roof;
      const edge = center + side * (margin + 5 * Math.sin(spirit.age)) - spirit.w / 2;
      const goalX = crossing ? center + Math.sign(target) * 9 * TILE : edge;
      const step = 24 * dt;
      spirit.x += Math.max(-step, Math.min(step, goalX - spirit.x));
      if (!crossing && target * side <= -margin) spirit.y = Math.max(roof, spirit.y - step);
      return true;
    }
    return false;
  }

  function update(state, dt) {
    initialize(state);
    Game.ambientNature?.prepare(state, dt);
    let threat = threats.get(state);
    if (threat && (threat.dimension !== state.activeDimension || threat.attacker.tamed || threat.attacker.hp <= 0 && threat.settlementId == null)) {
      threats.delete(state); threat = null;
    }
    if (threat && (state._interactionLayer || 1) === (threat.attacker.layer || 1) && (threat.time -= dt) <= 0) threats.delete(state);
    const danger = [...(state.zombies || []), ...(state.spiders || []), ...(state.fireGuards || [])];
    if (threat && threat.time > 0 && sameLayer(threat.attacker,state.player)) {
      if (threat.settlementId != null) danger.push(...(state.dwarves || []).filter(d => d.settlementId === threat.settlementId));
      else if ([...state.wildlife, ...(state.humans || []), ...danger].includes(threat.attacker)) danger.push(threat.attacker);
    }
    const births = [];
    const nearbyFireflies = state.wildlife.filter(e => e.kind === 'firefly' && e.hp > 0);
    for (const e of state.wildlife) {
      normalizeHealth(e);
      if (e.hp <= 0) continue;
      e.age = (e.age || 0) + dt; e.attackCd = Math.max(0, (e.attackCd || 0) - dt); e.frightCd = Math.max(0, (e.frightCd || 0) - dt);
      if(['mummy','keeper','resident','underground_king'].includes(e.kind))continue;
      if (Game.ambientNature?.updateEntity(state,e,dt)) continue;
      if (e.kind === 'firefly' || e.kind === 'spirit') {
        if (e.kind === 'spirit' && !isNight(state)) continue;
        const light = e.kind === 'spirit' && nearbyFireflies.find(f => distance(f,e) < 160);
        if (e.kind === 'spirit' && skirtHut(state, e, light, dt)) continue;
        if (light) {
          e.x += Math.sign(light.x - e.x) * Math.min(Math.abs(light.x - e.x), 12 * dt);
          e.y += Math.sign(light.y - e.y) * Math.min(Math.abs(light.y - e.y), 8 * dt);
        } else {
          e.homeX ??= e.x; e.homeY ??= e.y;
          e.x = e.homeX + Math.sin(e.age * 1.3 + e.homeX) * 8;
          e.y = e.homeY + Math.sin(e.age * 1.8 + e.homeX) * 5;
        }
        confineToWorld(state,e);
        if (e.kind === 'firefly') {
          e.breedTimer -= dt;
          if (e.breedTimer <= 0) {
            e.breedTimer = 45 + Math.random() * 30;
            const local = nearbyFireflies.filter(f => distance(f,e) < 120);
            if (local.length >= 2 && local.length < 8 && births.length < 2 && habitat(state,e)) births.push(create('firefly',e.x + 8,e.y));
          }
        }
        continue;
      }
      let target = null;
      const ownerPresent = sameLayer(e,state.player) && state.player.x >= 0 && state.player.y >= 0;
      if (e.tamed && !e.sitting && ownerPresent) target = danger.filter(d => d !== e && !d.tamed && sameLayer(e,d) && d.hp > 0 && !isBoss(state,d) && distance(d,state.player) < 160 && distance(d,e) < 160).sort((a,b) => distance(a,e)-distance(b,e))[0] || null;
      if (e.angry && !e.tamed && ownerPresent && !['peaceful','creative','spectator','hardcore_spectator'].includes(state.worldMeta?.mode)) target = state.player;
      if (target && distance(e,target) < 28 && e.attackCd <= 0) {
        e.attackCd = .8;
        if (target === state.player) Game.combat.applyPlayerDamage(state, 2, {attacker:e});
        else hurtTarget(state,target,e.kind === 'tiger' ? 3 : 2);
      }
      if (ownerPresent && e.tamed && e.kind === 'tiger' && !e.sitting && e.frightCd <= 0) {
        const boss = bosses(state).find(b => b.hp > 0 && distance(b,e) < 90);
        if (boss) { boss.frightTimer = .45; boss.frightFromX = e.x; e.frightCd = 24 + Math.random() * 12; }
      }
      if (ownerPresent && e.tamed && !e.sitting && !target && e.kind === 'wolf') {
        e.giftTimer -= dt;
        if (e.giftTimer <= 0) { gift(state,e); e.giftTimer = 120 + Math.random() * 60; }
      }
      const following = ownerPresent && e.tamed && !e.sitting;
      if (following && distance(e,state.player) > 320) {
        // Returning pets use a clear nearby tile so a wall cannot trap them.
        const px = Math.floor(state.player.x / TILE), py = Math.floor(state.player.y / TILE);
        let returned = false;
        for (const offset of [-2, 2, -1, 1, 0]) {
          if (returned) break;
          for (const dy of [0, -1, 1, -2]) {
            const tx = px + offset, ty = py + dy;
            let clear = true;
            for (let yy = ty; yy < ty + Math.ceil(e.h / TILE); yy++) for (let xx = tx; xx < tx + Math.ceil(e.w / TILE); xx++) {
              if (Game.world.blockSolid(Game.world.getBlock(state,xx,yy))) clear = false;
            }
            if (!clear) continue;
            e.x = tx * TILE; e.y = ty * TILE; e.vy = 0; returned = true; break;
          }
        }
      }
      const find = following && !target && e.kind==='wolf' && Game.past?.sniff(state,e,dt);
      const owner=e.kind==='cat' && state.humans?.find(h=>h.id===e.ownerId);
      if(owner && distance(owner,e)>230){e.x=owner.x;e.y=owner.y+owner.h-e.h;e.vy=0;}
      if(owner)e.sitting=Math.abs(owner.x-e.x)<18;
      const destination = target || find || owner || (following ? state.player : null);
      if (e.sitting || e.tamed && !ownerPresent) e.vx = 0;
      else if (destination) e.vx = Math.abs(destination.x-e.x) > (find ? 4 : target ? 12 : owner ? 18 : 32) ? Math.sign(destination.x-e.x) * (target ? 105 : 85) : 0;
      else e.vx = Math.sin(e.age * .3) > .35 ? e.dir * 16 : 0;
      if(e.kind==='crab'){
        e.vx=Math.sin(e.age*1.6)>.15?Math.sign(Math.cos(e.age*.6))*18:0;
        if(Math.abs(e.x-e.homeX)>30)e.vx=Math.sign(e.homeX-e.x)*16;
      }
      if (e.vx) e.dir = Math.sign(e.vx);
      const frontX = Math.floor((e.x + (e.dir > 0 ? e.w + 2 : -2))/TILE);
      if (e.onGround && e.vx && Game.world.blockSolid(Game.world.getBlock(state,frontX,Math.floor((e.y+e.h-2)/TILE)))) e.vy = -290;
      e.vy += GRAVITY * dt; e.stepUpHeight = TILE;
      Game.physics.moveEntity(state,e,dt); e.stepUpHeight = 0;
      confineToWorld(state,e);
    }
    for(const e of state.wildlife)if(e.hp<=0&&e.kind==='crab')Game.past.drop(state,e,ITEM.CLAW);
    state.wildlife = state.wildlife.filter(e => e.hp > 0); state.wildlife.push(...births);
  }
  function confineToWorld(state, e) {
    const width = state.world?.[0]?.length || Game.constants.WORLD_W;
    const height = state.world?.length;
    if (width) e.x = Math.max(0, Math.min(e.x, width * TILE - e.w));
    if (height) e.y = Math.max(0, Math.min(e.y, height * TILE - e.h));
  }
  function applyBossFright(state, boss, dt) {
    if (!boss || boss.hp <= 0 || !(boss.frightTimer > 0)) return false;
    const duration = Math.min(dt, boss.frightTimer);
    boss.frightTimer = Math.max(0, boss.frightTimer - dt);
    boss.x += Math.sign(boss.x - boss.frightFromX || 1) * 30 * duration;
    confineToWorld(state,boss);
    return true;
  }
  function draw(ctx, state, camera = state.camera || {x:0,y:0}) {
    for (const e of state.wildlife || []) {
      if (e.hp <= 0 || e.kind === 'spirit' && !isNight(state)) continue;
      const x = Math.round(e.x - (camera.x || 0)), y = Math.round(e.y - (camera.y || 0));
      if (Game.pastArt?.animal(ctx,e,x,y)) continue;
      if (Game.ambientNature?.drawEntity(ctx,state,e,camera)) continue;
      ctx.save();
      Game.graphics?.pose(ctx,e,camera,e.age || 0);
      if (e.kind === 'firefly') {
        ctx.globalAlpha = .7 + Math.sin(e.age * 5) * .25;
        ctx.fillStyle = '#eaff73'; ctx.shadowColor = '#d9ff65'; ctx.shadowBlur = 9;
        ctx.fillRect(x+1,y+2,3,3);
        ctx.shadowBlur = 0; ctx.fillStyle = '#d8eedc';
        const wing = Math.sin(e.age * 25) > 0 ? 0 : 1;
        ctx.fillRect(x-1,y+wing,2,2);ctx.fillRect(x+4,y+wing,2,2);
        if(Game.graphics?.enabled) Game.mobArt.details(ctx,e.kind,e,x,y,e.age);
        ctx.restore(); continue;
      }
      if (e.kind === 'spirit') {
        ctx.globalAlpha = .58; ctx.fillStyle = '#b8e8d4'; ctx.shadowColor = '#b8e8d4'; ctx.shadowBlur = 10;
        ctx.fillRect(x+3,y,6,2);ctx.fillRect(x+1,y+2,10,8);ctx.fillRect(x,y+5,12,5);
        ctx.fillRect(x+1,y+10,3,3);ctx.fillRect(x+5,y+10,3,4);ctx.fillRect(x+9,y+10,2,2);
        ctx.shadowBlur=0;ctx.fillStyle='#345f5c';ctx.fillRect(x+3,y+4,2,3);ctx.fillRect(x+8,y+4,2,3);
        ctx.fillStyle='#7aac7c';ctx.fillRect(x-2,y+7,3,2);ctx.fillRect(x+11,y+5,3,2);
        if(Game.graphics?.enabled) Game.mobArt.details(ctx,e.kind,e,x,y,e.age);
        ctx.restore(); continue;
      }
      normalizeHealth(e);
      if (['tiger','wolf'].includes(e.kind) && (e.tamed || e.hp < e.maxHp || distance(e,state.player) < 120)) {
        ctx.fillStyle='#25332c';ctx.fillRect(x-1,y-12,e.w+2,5);
        ctx.fillStyle='#72ca70';ctx.fillRect(x,y-11,Math.max(0,Math.round(e.w*e.hp/e.maxHp)),3);
      }
      // Canonical quadruped drawing scales with each species' actual hitbox.
      ctx.translate(x,y);ctx.scale(e.w/22,e.h/14);
      if(Game.graphics?.enabled) { Game.mobArt.beast(ctx,e); ctx.restore(); continue; }
      const h = e.sitting ? 10 : 14;
      const gait = !e.sitting && Math.abs(e.vx) > 1 ? Math.sin(e.age * 12) * 1.5 : 0;
      ctx.fillStyle = e.kind === 'tiger' ? '#eaa03f' : e.kind === 'fox' ? '#d97432' : '#929ba2';
      ctx.fillRect(0,14-h,22,h-3);ctx.fillRect(e.dir>0?17:-3,-3,9,9);
      ctx.fillRect(e.dir>0?18:-2,-6,3,4);ctx.fillRect(e.dir>0?-7:22,2,8,4);
      ctx.fillRect(3,10+gait,3,5);ctx.fillRect(16,10-gait,3,5);
      if(e.kind==='tiger'){ctx.fillStyle='#593b26';for(let i=3;i<18;i+=6)ctx.fillRect(i,2,2,6);}
      ctx.fillStyle='#f6eee1';ctx.fillRect(e.dir>0?22:-3,2,4,4);
      if(e.kind==='fox')ctx.fillRect(e.dir>0?-7:27,2,3,4);
      ctx.fillStyle='#18232a';ctx.fillRect(e.dir>0?22:0,-1,2,2);
      if(e.tamed){ctx.fillStyle='#d34b54';ctx.fillRect(e.dir>0?17:3,2,3,7);}
      ctx.restore();
    }
  }
  Game.wildlife = { create, initialize, update, draw, interact, hit, notifyPlayerHurt, releaseFirefly, habitat, applyBossFright, confineToWorld };
})();
