(() => {
  const G = window.MC2D;
  const { TILE: T, CYCLE, GRAVITY } = G.constants;
  const tiers = ['wood', 'stone', 'iron', 'diamond', 'friendship', 'steam'];
  const isWorld = s => s?.worldMeta?.worldType === 'christmas';
  function isAvailable(location = window.location, date = new Date()) {
    const host = (location?.hostname || '').toLowerCase();
    const parts = host.split('.').map(Number);
    const ipv4 = /^\d+\.\d+\.\d+\.\d+$/.test(host) && parts.every(n => n >= 0 && n <= 255);
    const local = location?.protocol === 'file:' || ['localhost', '[::1]', '::1'].includes(host)
      || ipv4 && (parts[0] === 127 || parts[0] === 10 || parts[0] === 192 && parts[1] === 168 || parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31);
    return local || date.getMonth() === 11 && date.getDate() >= 20 || date.getMonth() === 0 && date.getDate() <= 14;
  }
  function prepareOptions(options) {
    return options.worldType === 'christmas' ? { ...options, singleBiome: 'snow_plains' } : { ...options };
  }
  function observeItem(s, id) {
    if (!isWorld(s)) return;
    const B = G.blocks.BLOCK, I = G.items.ITEM;
    let tier = tiers.indexOf(G.items.getItemDefinition(id)?.tier);
    if ([B.STONE, B.DEEPSTONE].includes(id)) tier = 1;
    if ([I.RAW_IRON, I.IRON_INGOT, B.IRON_ORE].includes(id)) tier = 2;
    if ([I.SMALL_DIAMOND, I.BIG_DIAMOND, I.DEEP_DIAMOND, B.DIAMOND_ORE].includes(id)) tier = 3;
    if ([I.FRIENDSHIP_INGOT, B.FRIENDSHIP_ORE].includes(id)) tier = 4;
    if ([I.STEAM_INGOT, B.STEAM_ORE].includes(id)) tier = 5;
    s.christmasProgress = Math.max(s.christmasProgress || 0, tier);
  }
  function scanProgress(s) {
    if (!isWorld(s)) return;
    for (const slot of [...G.inventory.getStorageSlots(s), ...Object.values(s.player.armor || {}), ...(s.crafting?.grid || []), s.crafting?.cursor]) {
      if (slot?.count > 0) observeItem(s, slot.id);
    }
  }
  function deliver(s, id, x, y) {
    if (!G.inventory.addToInventory(s, id, 1)) s.foods.push({x, y, w:12, h:12, itemId:id, amount:1, t:0, pickupDelay:.5, christmasReward:true, layer:s.player.layer || 1});
  }
  function openGift(s, x, y) {
    scanProgress(s);
    const tier = tiers[Math.min(5, Math.max(0, s.christmasProgress || 0))];
    const prefix = tier === 'wood' ? 'WOODEN' : tier.toUpperCase();
    const tree = s.christmas?.structures?.find(a => a.kind === 'christmas_tree' &&
      a.x0 + 4 === Math.floor(x / T) && a.floor - 1 === Math.floor(y / T));
    const type = ['PICKAXE', 'AXE', 'SHOVEL'][tree?.toolIndex ?? Math.floor(Math.random() * 3)];
    if (tree) delete tree.toolIndex;
    const id = G.items.ITEM[`${prefix}_${type}`];
    deliver(s, id, x, y);
    s.ui.noticeText = `В подарке: ${G.items.getItemDefinition(id).label}`;
    s.ui.noticeTimer = 4;
    return id;
  }
  function createMob(kind, x, y) {
    return { kind, x, y, w:kind === 'reindeer' ? 26 : 14, h:kind === 'reindeer' ? 26 : 28,
      vx:0, vy:0, hp:8, onGround:false, dir:1, layer:1, homeX:x, festiveWalkTimer:0 };
  }
  function mobEntries(s) {
    const entries = [];
    for (const listKey of [...G.layers.arrays.filter(k => k !== 'foods'), 'horrorMobs', 'christmasMobs']) {
      (s[listKey] || []).forEach((mob, index) => { if (mob && mob.hp !== 0 && !(mob.hp < 0)) entries.push({mob, ref:{listKey, index, id:mob.id}}); });
    }
    for (const key of G.layers.singles) if (s[key] && !(s[key].hp <= 0)) entries.push({mob:s[key], ref:{singleKey:key}});
    return entries;
  }
  function canSee(s, from, target, range = T * 9) {
    if (!G.layers.same(from, target)) return false;
    const x0 = from.x + from.w / 2, y0 = from.y + from.h / 2;
    const dx = target.x + target.w / 2 - x0, dy = target.y + target.h / 2 - y0;
    if (Math.hypot(dx, dy) > range) return false;
    const steps = Math.ceil(Math.hypot(dx, dy) / 4);
    for (let i = 1; i < steps; i++) {
      const x = Math.floor((x0 + dx * i / steps) / T), y = Math.floor((y0 + dy * i / steps) / T);
      if (G.world.blockSolid(G.world.getBlock(s, x, y, from.layer || 1))) return false;
    }
    return true;
  }
  function giveGift(s, santa, recipient) {
    if (!isWorld(s) || !recipient || recipient === santa || recipient.hp <= 0 || !canSee(s, santa, recipient)) return false;
    if (recipient === s.player && ['spectator', 'hardcore_spectator'].includes(s.worldMeta.mode)) return false;
    const day = Math.floor(s.cycleTime / CYCLE);
    if (recipient.christmasGiftDay === day) return false;
    recipient.christmasGiftDay = day;
    recipient.christmasGifts = (recipient.christmasGifts || 0) + 1;
    if (recipient === s.player) {
      deliver(s, G.blocks.BLOCK.GIFT, recipient.x, recipient.y);
      s.ui.noticeText = 'Дед Мороз: С Новым годом! Этот подарок тебе.';
      s.ui.noticeTimer = 4;
    }
    return true;
  }
  function updateMobs(s, dt) {
    const festive=isWorld(s);
    scanProgress(s);
    const entries = festive ? mobEntries(s) : (s.christmasMobs||[]).map(mob=>({mob}));
    const trader = festive && s.crafting?.open && G.crafting.getActiveHumanTrader(s)?.human;
    for (const {mob:m} of entries) {
      G.layers.withLayer(s, m.layer || 1, () => {
        m.attackCd = 1; m.clickCd = 0; m.hostileToPlayer = false; m.target = null;
        if (m === trader) return G.mobUtils.pauseTrader(s, m, dt);
        m.homeX ??= m.x;
        m.festiveWalkTimer = (m.festiveWalkTimer || 0) - dt;
        if (m.festiveWalkTimer <= 0) {
          m.dir = Math.random() < .5 ? -1 : 1;
          m.festiveWalking = Math.random() < .65;
          m.festiveWalkTimer = 1.5 + Math.random() * 3;
        }
        if (Math.abs(m.x - m.homeX) > T * 6) m.dir = Math.sign(m.homeX - m.x);
        m.vx = m.festiveWalking ? (m.dir || 1) * (m.kind === 'reindeer' ? 24 : 16) : 0;
        const floating = ['bat','firefly','spirit'].includes(m.kind);
        if (floating) { m.x += m.vx * dt; return; }
        G.mobUtils.updateMobMediumState(s, m);
        const was = m.onGround, vy = m.vy || 0;
        const front = Math.floor((m.x + (m.dir > 0 ? m.w + 2 : -2)) / T);
        const feet = Math.floor((m.y + m.h) / T);
        if (m.onGround && !G.world.blockSolid(G.world.getBlock(s, front, feet))) { m.dir *= -1; m.vx = 0; }
        if (m.onGround && G.world.blockSolid(G.world.getBlock(s, front, feet - 1))) m.vy = -280;
        m.vy = m.inWater ? -90 : (m.vy || 0) + GRAVITY * dt;
        G.physics.moveEntity(s, m, dt);
        m.x = Math.max(0, Math.min(G.constants.WORLD_W * T - m.w, m.x));
        G.mobUtils.applyMobEnvironmentDamage(s, m, dt, was, vy);
      });
    }
    if (!festive) {
      if (entries.length) s.christmasMobs=s.christmasMobs.filter(m=>m.hp>0);
      return;
    }
    s.christmasGiftTick = (s.christmasGiftTick || 0) - dt;
    if (s.christmasGiftTick <= 0) {
      s.christmasGiftTick = .5;
      for (const {mob:santa} of entries) if (santa.kind === 'santa' && !santa.villageSanta) {
        giveGift(s, santa, s.player);
        for (const {mob} of entries) giveGift(s, santa, mob);
      }
    }
    // Keep the familiar night-time inhabitants, using the peaceful movement above.
    s.zombieSpawnTick += dt;
    if (s.worldMeta.mode !== 'peaceful' && s.zombieSpawnTick >= 4) {
      s.zombieSpawnTick = 0;
      if (G.dayCycle.phaseInfo(s).phase === 'night' && s.activeDimension === 'overworld') G.zombiesEntity.spawnZombieNearPlayer(s);
    }
    for (const key of [...G.layers.arrays.filter(k => k !== 'foods'), 'christmasMobs', 'horrorMobs'])
      if (Array.isArray(s[key])) s[key] = s[key].filter(m => !(m.hp <= 0));
  }
  function updateSpeech(s, dt) {
    if (s.settings?.ambientNpcSpeech === false || s.crafting?.open || s.pause?.open || s.gameOver) return;
    s.christmasSpeechTick = (s.christmasSpeechTick || 0) - dt;
    if (s.christmasSpeechTick > 0 || s.speechBubbles.length >= 2) return;
    const nearby = mobEntries(s).filter(({mob}) => canSee(s, mob, s.player, T * 22));
    if (!nearby.length) return;
    nearby.sort((a,b) => (a.mob.christmasSpokeAt ?? -1) - (b.mob.christmasSpokeAt ?? -1));
    const {mob, ref} = nearby[0];
    mob.christmasSpokeAt = s.speechSystem.clock;
    s.speechBubbles.push({text:'С Новым годом!',speakerRef:ref,x:mob.x+mob.w/2,y:mob.y,timer:3.4,maxTimer:3.4,priority:'ambient'});
    s.christmasSpeechTick = 4 + Math.random() * 3;
  }
  G.christmas = { isWorld, isAvailable, prepareOptions, observeItem, scanProgress, openGift, createMob, mobEntries, canSee, giveGift, updateMobs, updateSpeech };
})();
