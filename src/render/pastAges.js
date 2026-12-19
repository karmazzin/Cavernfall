(() => {
  const G = window.MC2D,
    B = G.blocks.BLOCK,
    I = G.items.ITEM;
  const icons = new Map([
    [
      I.TIP,
      ['        +', '       +#', '     ++##', '   ++##-#', '  +###--#', '   ##--#', '  -#-##', ' -# -#', '-'],
    ],
    [I.ARROW, ['       ++', '      +##', '     ++##', '     /  #', '    /', '   /', '+ /', '++', '++']],
    [
      I.SPEAR,
      [
        '         ++',
        '        +##',
        '       +#-#',
        '       /-',
        '      /',
        '     /',
        '    /',
        '   /',
        '  /',
        ' /',
        '/',
      ],
    ],
    [
      I.BOW,
      [
        '    ///',
        '   /  */',
        '  /    *',
        '  /    *',
        ' /     *',
        ' /     *',
        ' /     *',
        '  /    *',
        '  /    *',
        '   /  */',
        '    ///',
      ],
    ],
    [I.THREAD, ['  +++++', ' +##  ++', '++  ++ #', '+ ++  ++', '++   ++', ' ++++ #', '   ##+', '  +', '   +++']],
    [I.CLAW, [' rr    r', ' rrr  rr', ' rRr rrR', ' rr rrR', '  rrrR', '  RrR', '  rR', ' rR']],
    [I.ANCIENT_MASK, [' $$$$$$$', '$#$$$$$#$', '$-#$$$#-$', ' $--$--$', ' $$$$$$$', '  $#-#$', '   $$$']],
    [I.SCARAB, ['$  ##  $', ' $gggg$', '$gg$ggg$', ' gg$ggg', '$gg$ggg$', ' $gggg$', '$  $$  $']],
    [I.ANCIENT_SEEDS, ['    $', '  g  $', ' ## g', ' $  ##', '  $  $', ' ##  g']],
    [I.COCONUT_HALF, ['  ++++++++', ' ++------++', '++--------++', '/++++++++++/', '-//////////-', ' -////////-', '  --////--', '    ----']],
    [I.COCONUT_MILK, ['  ++++++++', ' ++++++++++', '++########++', '/++++++++++/', '-//////////-', ' -////////-', '  --////--', '    ----']],
    [I.COCONUT_BUN, ['   $$$$', '  $+$$+$', ' $+$+$+$$', ' $$$$$$$$', ' ////////', '  ------']],
    [I.COCONUT_FLOUR, ['    +', '   +++', '  +++++', ' +++++++', ' +++++++', ' #######']],
    [I.COCONUT_DOUGH, ['   ****', '  **++**', ' **++****', ' ********', '  $$$$$$']],
  ]);
  const palette = {
    '+': '#fff4d8',
    '#': '#9ba7b5',
    '-': '#4e3a35',
    '/': '#ae6233',
    '*': '#f6d79e',
    r: '#f66231',
    R: '#962f24',
    $: '#f5b432',
    g: '#26ad95',
  };
  function tile(c, id, x, y, size) {
    const icon = icons.get(id);
    if (!icon && !(id >= B.SILT && id <= B.DRY_PALM_PLANK)) return false;
    c.save();
    c.translate(x, y);
    c.scale(size / 16, size / 16);
    const r = (color, a, b, w, h) => {
      c.fillStyle = color;
      c.fillRect(a, b, w, h);
    };
    if (icon) {
      const offset = Math.floor((16 - icon.length) / 2);
      icon.forEach((row, j) =>
        [...row].forEach((ch, i) => {
          if (ch !== ' ') r(palette[ch], offset + i, offset + j, 1, 1);
        }),
      );
    } else if (id === B.DRY_PALM_LEAF) {
      for (let i = 0; i < 8; i++) {
        const h = 3 + Math.floor(i*i/8);
        r('#745136', i*2, h, 2, 2);
        r('#d4aa60', i*2, h-1, 2, 1);
        if (i%2 === 0) r('#ac793e', i*2, h+2, 2, 6-i/2);
        else r('#c9964e', i*2, h-4, 2, 3);
      }
    } else if (id === B.COCONUT) {
      r('#573326', 3, 4, 10, 9);
      r('#73391f', 5, 2, 6, 12);
      r('#ab6135', 4, 4, 7, 7);
      r('#dc9450', 5, 4, 2, 4);
      for (const i of [6, 9]) r('#3e2620', i, 6, 2, 2);
    } else if ([B.PALM_LEAF, B.PALM_SAPLING, B.DUNE_FLOWER].includes(id)) {
      const flower = id === B.DUNE_FLOWER;
      r('#51652e', 7, 5, 2, 11);
      for (let j = 0; j < 4; j++)
        for (const d of [-1, 1]) {
          const h = id === B.PALM_LEAF ? j * 3 : 6 + j;
          r('#35673c', 6 + d * j * 2, h + j, 4, 3);
          r('#95b640', 6 + d * j * 2, h + j, 3, 1);
        }
      if (flower) {
        r('#963442', 3, 3, 10, 4);
        r('#ee6655', 5, 1, 6, 8);
        r('#ffd64d', 7, 4, 3, 3);
      }
    } else {
      r(G.blocks.BLOCK_COLORS[id], 0, 0, 16, 16);
      const log = id === B.PALM_LOG || id === B.DRY_PALM;
      for (let i = 0; i < 16; i++) {
        r(i % 2 ? '#49211738' : '#fff8c83d', (i * 7 + 3) % 15, (i * i + 3 * i) % 15, 2, 1);
        if (log) r('#58301a88', i, (Math.floor(Math.abs(8 - i) / 3) + 1) % 4, 1, 1);
      }
      if (log || id === B.PALM_PLANK || id === B.DRY_PALM_PLANK) {
        for (let j = 0; j < 16; j += 5) {
          r('#64381799', 0, j, 16, 1);
          r('#ffc87a77', 0, j + 1, 12, 1);
        }
        r('#49261550', 13, 0, 3, 16);
      }
      if (id === B.CRACKED_SOIL)
        for (let j = 0; j < 16; j++) r('#80442790', 6 + Math.floor(Math.sin(j * 0.6) * 2), j, 2, 1);
      if (id === B.RUIN_SAND || id === B.BEACH_SAND) {
        r('#ad7240', 4, 5, 5, 2);
        r('#fff2c7', 6, 5, 2, 1);
        r('#94512b', 10, 10, 3, 2);
        r('#bd7d49', 3, 12, 2, 1);
      }
    }
    c.restore();
    return true;
  }
  function animal(c, e, x, y) {
    const cam = { x: e.x - x, y: e.y - y };
    if (e.kind === 'mummy') {
      G.ancientArt.tomb(
        c,
        { coffin: { x: e.homeX, y: e.homeY, stage: 'open' }, boss: e, summoned: true },
        cam,
        e.age,
      );
      return true;
    }
    if (e.kind === 'keeper') {
      G.entityRenderer.drawUndergroundKeeper(c, { ...e, kind: e.variant }, cam, e.age);
      return true;
    }
    if (e.kind === 'underground_king') {
      G.entityRenderer.drawUndergroundKing(c, e, cam, e.age);
      return true;
    }
    if (e.kind === 'resident') {
      G.entityRenderer.drawHuman(
        c,
        { ...e, profession: 'deep', palette: { body: '#7960a3', accent: '#d79266', hat: '#dbbd82' } },
        cam,
        e.age,
      );
      return true;
    }
    const r = (color, i, j, w, h) => {
      c.fillStyle = color;
      c.fillRect(x + i, y + j, w, h);
    };
    if (e.kind === 'wolf' && e.find && Math.abs(e.find.x - e.x) < 6) {
      r('#cb9959', 5 + Math.round(Math.sin(e.age * 18) * 4), e.h, 4, 2);
    }
    if (e.kind === 'crab') {
      for (const i of [2, 5, 9, 12]) r('#8f3720', i, 5, 1, 3);
      for (const i of [0, 11]) r('#ed4b32', i, 1 + Math.round(Math.sin(e.age * 4)), 3, 4);
      r('#af3827', 3, 3, 8, 4);
      r('#fc793e', 3, 2, 8, 3);
      for (const i of [5, 8]) r('#25192b', i, 1, 1, 2);
      return true;
    }
    if (e.kind !== 'cat') return false;
    const fur = ['#de8544', '#35313c', '#ffead2', '#888492', '#ab6643'][e.tone || 0];
    const head = e.dir > 0 ? 9 : 0;
    for (const i of [3, 10]) r('#594537', i, e.sitting ? 9 : 8, 2, e.sitting ? 2 : 4);
    r(fur, 2, 5, 11, 5);
    r(fur, head, 2, 6, 6);
    for (const i of [0, 4]) {
      r(fur, head + i, 0, 2, 3);
      r('#a8d263', head + i + 1, 4, 1, 2);
    }
    r(fur, e.dir > 0 ? 0 : 13, 2, 2, 6);
    r('#ffdac0', head + 2, 6, 2, 2);
    if (e.tone === 4) {
      r('#27242c', 5, 5, 3, 3);
      r('#fff8d7', 7, 8, 3, 2);
    }
    return true;
  }
  // Repaint just the damaged sprite into a reusable alpha mask. Transparent
  // pixels around the head, feet and wings leave the scenery intact.
  let mask;
  const painters = {
    zombies: 'drawZombie',
    spiders: 'drawSpider',
    animals: 'drawSheep',
    humans: 'drawHuman',
    fireGuards: 'drawFireGuard',
    waterfolk: 'drawWaterfolk',
    windfolk: 'drawWindfolk',
    keepers: 'drawUndergroundKeeper',
    fireBoss: 'drawFireBoss',
    fireKing: 'drawFireKing',
    kraken: 'drawKraken',
    goldenFlowerGuardian: 'drawGoldenFlowerGuardian',
    airGuardian: 'drawAirGuardian',
    airThief: 'drawAirThief',
    evilTrunk: 'drawEvilTrunk',
  };
  function flash(c, s, cam, t, m, key) {
    const w = Math.ceil(m.w || 16) + 12,
      h = Math.ceil(m.h || 24) + 10;
    if (!mask) mask = document.createElement('canvas');
    mask.width = w;
    mask.height = h;
    const brush = mask.getContext('2d'),
      local = { x: m.x - 6, y: m.y - 5 };
    if (key === 'wildlife') G.wildlife.draw(brush, { ...s, wildlife: [m] }, local);
    else if (key === 'dwarves') G.entityRenderer.drawDwarf(brush, s, m, local, t);
    else if (key === 'horrorMobs') G.horrorRenderer.draw(brush, { ...s, horrorMobs: [m], horrorShots: [] }, local);
    else if (key === 'christmasMobs') G.christmasRenderer.draw(brush, { ...s, christmasMobs: [m] }, local, t);
    else if (key === 'residents') G.interworldArt.resident(brush, s, m, local, t, 'underground');
    else if (key === 'tomb')
      G.ancientArt.tomb(brush, { coffin: { x: m.x, y: m.y, stage: 'open' }, boss: m, summoned: true }, local, t);
    else if (painters[key]) G.entityRenderer[painters[key]](brush, m, local, t);
    brush.globalCompositeOperation = 'source-in';
    brush.fillStyle = 'rgba(255,32,28,.62)';
    brush.fillRect(0, 0, w, h);
    c.drawImage(mask, Math.round(local.x - cam.x), Math.round(local.y - cam.y));
  }
  function arrow(c, x, y, angle) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.fillStyle = '#774325';
    c.fillRect(-14, -1, 13, 2);
    c.fillStyle = '#f8eaca';
    c.fillRect(-14, -2, 3, 4);
    c.fillStyle = '#cad6df';
    c.fillRect(-3, -2, 4, 4);
    c.restore();
  }
  const health = new WeakMap();
  function effects(c, s, cam, t) {
    for (const { mob: m, ref } of G.past.actors(s)) {
      if (!Number.isFinite(m.hp)) continue;
      const prev = health.get(m);
      if (!prev || prev.hp !== m.hp) health.set(m, { hp: m.hp, until: prev && prev.hp > m.hp ? t + 0.16 : 0 });
      if (health.get(m).until > t) {
        flash(c, s, cam, t, m, ref.listKey || ref.singleKey);
      }
    }
    for (const a of s.arrows || []) {
      arrow(c, a.x - cam.x, a.y - cam.y, Math.atan2(a.vy, a.vx));
    }
    if (s.aim) {
      const a = s.aim,
        p = s.player;
      c.save();
      c.translate(p.x + p.w / 2 - cam.x, p.y + p.h / 2 - cam.y);
      c.rotate(Math.atan2(a.dy, a.dx));
      if (a.id === I.BOW) {
        c.strokeStyle = '#754228';
        c.lineWidth = 2;
        c.beginPath();
        c.arc(4, 0, 12, -1.3, 1.3);
        c.stroke();
        c.strokeStyle = '#ffedcd';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(7, -12);
        c.lineTo(7 - 10 * a.power, 0);
        c.lineTo(7, 12);
        c.stroke();
      } else {
        c.fillStyle = '#b78458';
        c.fillRect(0, -1, 46, 3);
        c.fillStyle = '#cad6df';
        c.fillRect(46, -2, 6, 5);
      }
      c.restore();
    }
  }
  G.pastArt = { tile, animal, effects, arrow };
})();
