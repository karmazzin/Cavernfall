(() => {
  const G = window.MC2D,
    B = G.blocks.BLOCK,
    T = G.constants.TILE;
  function palm(s, x, y, dry = false, layer = 2) {
    const put = (dx, dy, id) => G.world.setBlock(s, x + dx, (dry && s.worldMeta.newGeneration ? s.surfaceAt[x + dx] : y) + dy, id, layer);
    if (dry) {
      for (let i = 0; i < 6; i++) put(i, -1, B.DRY_PALM);
      for (const i of [5, 6, 7]) put(i, -2, B.DRY_PALM_LEAF);
      for (const i of [6, 7, 8]) put(i, -1, B.DRY_PALM_LEAF);
      return;
    }
    for (let i = 1; i <= 6; i++) put(0, -i, B.PALM_LOG);
    for (const dir of [-1, 1]) {
      for (let i = 1; i <= 3; i++) put(dir * i, i === 3 ? -6 : -7, B.PALM_LEAF);
      put(dir, -8, B.PALM_LEAF);
      put(dir, -6, B.COCONUT);
    }
    put(0, -7, B.PALM_LEAF);
  }

  // Each pair describes an above-ground chamber and the vault directly below.
  // Heights run from left to right. Lower-case roofs have a collapsed centre.
  const layouts = [
    ['Разбитые ворота', [[0, 5, 6, 'arch'], [8, 13, 4, 'broken']]],
    ['Ступенчатое святилище', [[0, 14, 7, 'steps']]],
    ['Сторожевая башня', [[0, 4, 8, 'tower'], [5, 11, 3, 'broken']]],
    ['Колоннада', [[0, 4, 5, 'flat'], [4, 8, 5, 'flat'], [8, 12, 5, 'broken']]],
    ['Двойная арка', [[0, 7, 6, 'arch'], [7, 14, 6, 'arch']]],
    ['Погребённый двор', [[0, 4, 4, 'broken'], [9, 14, 5, 'flat']]],
    ['Купольная гробница', [[1, 13, 6, 'arch']]],
    ['Обвалившаяся галерея', [[0, 4, 6, 'flat'], [4, 9, 4, 'broken'], [9, 14, 2, 'flat']]],
    ['Крепость', [[0, 4, 7, 'tower'], [4, 10, 4, 'arch'], [10, 14, 7, 'tower']]],
    ['Храмовый комплекс', [[0, 4, 4, 'arch'], [4, 10, 7, 'steps'], [10, 14, 3, 'broken']]],
  ];

  function ruins(s, left, y, variant = Math.floor(Math.random() * layouts.length)) {
    const put = (x, h, id) => G.world.setBlock(s, left + x, y - h, id, 1);
    for (const [a, b, height, shape] of layouts[variant][1]) {
      const depth = Math.max(5, height);
      const middle = Math.floor((a + b) / 2);
      for (let x = a; x <= b; x++) {
        const edge = Math.min(x - a, b - x);
        const rise = shape === 'steps' ? Math.min(4, Math.floor((b-a)/2)) : shape === 'arch' ? 2 : 0;
        const roof = height - Math.max(0, rise - edge);
        const broken = shape === 'broken' && Math.abs(x - middle) <= 1;
        for (let h = -depth; h <= roof; h++) {
          let id = B.AIR;
          if (!edge || h === -depth || h === -1) id = B.DUNE_BRICK;
          else if (h <= 0) id = h < -2 && Math.random() < 0.3 ? B.SUSPICIOUS_SAND : B.SAND;
          if (h === roof && !broken) id = x === middle ? B.DUNE_GOLD : B.DUNE_CARVED;
          if (h === roof-1 && !edge) id = B.DUNE_CARVED;
          if (h === -depth+1 && edge) id = x === middle ? B.AMPHORA : B.SUSPICIOUS_SAND;
          if (h === -depth+2 && x === middle) id = B.SUSPICIOUS_SAND;
          if (shape === 'tower' && h === 4) id = B.DUNE_CARVED;
          if (id !== B.AIR) put(x, h, id);
        }
        if (shape === 'tower' && (x-a)%2 === 0) put(x, roof+1, B.DUNE_BRICK);
        if (edge < rise) put(x, roof+1, B.DUNE_BRICK);
      }
    }
  }

  function build(s, c, dry, buried) {
    const y = s.surfaceAt[c],
      radius = dry && !s.worldMeta.newGeneration ? 0 : 8;
    for (let i = -18; i <= 18; i++) {
      const x = c + i,
        dist = Math.abs(i - 8),
        basin = dist < radius;
      const floor = basin ? y + Math.ceil((radius - dist) * 0.625) : y;
      const ground = dry ? B.CRACKED_SOIL : B.GRASS;
      const surface = basin ? B.SILT : Math.abs(i) > 15 || (i < 0 && buried) ? B.SAND : ground;
      const old = s.surfaceAt[x];
      for (let j = Math.min(y, old) - 12; j <= Math.max(y, old) + 9; j++) {
        G.world.setBlock(s, x, j, B.AIR);
        if (j >= (dry ? floor : y))
          G.world.setBlock(
            s,
            x,
            j,
            j < floor ? B.WATER : j === floor ? surface : j < y + 4 ? B.SAND : B.SANDSTONE,
            1,
          );
      }
      s.surfaceAt[x] = floor;
      // Layers were initialized before the basin was carved.
      const column = s.backdrop?.columns[x];
      if (column && s.worldMeta.newGeneration) {
        column[0] = s.worldMeta.landscape3d && !basin ? floor-1 : G.constants.WORLD_H;
        column[1] = floor + 5;
        column[2] = floor + 1;
      }
      s.biomeAt[x] = dry ? 'dry_oasis' : 'oasis';
      if (!basin && surface === ground && i !== 0 && (dry ? (i > 12 || i < -12) : ![-15, -6, 16].includes(i)) && Math.random() < 0.32)
        G.world.setBlock(s, x, y - 1, dry ? B.DRY_BUSH : B.CORNFLOWER, 1);
    }
    if (dry) palm(s, c + 4, y, true);
    else palm(s, c + 16, y);
    if (buried) ruins(s, c - 17, y);
    else if (dry) palm(s, c - 12, y, true);
    else for (const i of [-15, -6]) palm(s, c + i, y);
  }

  // Reserve the pools before mine and cave entrances choose their columns.
  // Leave the two central columns dry even when the player straddles them.
  function planBeach(s, blocked) {
    const width = s.biomeAt.length;
    const middle = Math.floor(width / 2);
    const pools = [];
    for (const dir of [-1, 1]) {
      let start = dir < 0 ? 10 : 6;
      while (start < middle - 24) {
        const length = 16 + Math.floor(Math.random() * 18);
        const first = middle + dir * start;
        const last = first + dir * (length - 1);
        const left = Math.min(first, last), right = Math.max(first, last);
        if (left < 3 || right >= width - 3) break;
        const top = Math.max(s.surfaceAt[left - 1], s.surfaceAt[right + 1]);
        const depth = 3 + Math.floor(Math.random() * 4);
        pools.push({ left, right, top, depth });
        for (let x = left - 3; x <= right + 3; x++) blocked.add(x);
        start += length + 15 + Math.floor(Math.random() * 22);
      }
    }
    for (let x = middle - 4; x <= middle + 4; x++) blocked.add(x);
    return pools;
  }

  function planOases(s, blocked) {
    const width = s.biomeAt.length;
    const middle = Math.floor(width / 2);
    const sites = [middle];
    for (const dir of [-1, 1]) {
      let x = middle;
      while (true) {
        x += dir * (49 + Math.floor(Math.random() * 18));
        if (x < 19 || x >= width - 19) break;
        sites.push(x);
      }
    }
    for (const c of sites) {
      for (let x = c - 19; x <= c + 19; x++) blocked.add(x);
    }
    return sites;
  }

  function sandSurface(s) {
    for (let x = 0; x < s.surfaceAt.length; x++) {
      const y = s.surfaceAt[x];
      for (let i = 0; i < 6; i++) {
        const id = s.world[y+i][x];
        if (id === B.GRASS || id === B.DIRT) G.world.setBlock(s, x, y+i, i < 3 ? B.SAND : B.SANDSTONE);
      }
    }
  }

  function fillBeach(s, pools) {
    const put = (x, y, id) => G.world.setBlock(s, x, y, id);
    for (const { left, right, top, depth } of pools) {
      for (let x = left - 1; x <= right + 1; x++) {
        const distance = Math.min(x - left, right - x);
        const floor = distance < 0 ? s.surfaceAt[x] : top + Math.min(depth, 1 + Math.floor(distance / 2));
        for (let y = Math.min(top, s.surfaceAt[x]); y <= top + depth + 2; y++) {
          const bed = y < floor + 2 ? B.SAND : B.SANDSTONE;
          put(x, y, y >= floor ? bed : y >= top ? B.WATER : B.AIR);
        }
        s.surfaceAt[x] = floor;
      }
      for (const x of [left - 2, right + 2]) put(x, s.surfaceAt[x], B.SUSPICIOUS_SAND);
    }
  }

  function populateBeach(s) {
    for (let x = 2; x < s.biomeAt.length - 2; x++) {
      const y = s.surfaceAt[x];
      if (s.world[y][x] !== B.SUSPICIOUS_SAND) continue;
      // Keep the starting shore populated without simulating a pair on every bank.
      if (Math.abs(x - s.biomeAt.length / 2) > 10 && Math.random() > 0.25) continue;
      const dir = s.world[s.surfaceAt[x+2]-1][x+2] === B.WATER ? 1 : -1;
      const bank = x + dir;
      s.wildlife.push(G.past.create('crab', bank*T, s.surfaceAt[bank]*T));
      s.wildlife.push(G.past.create('gull', (x-dir)*T, s.surfaceAt[x-dir]*T));
    }
  }

  function generate(s) {
    if (s._oasisSites) {
      const dry = s.worldMeta.singleBiome === 'dry_oasis';
      // Build after layer initialization so palms and pillars go on the back layer.
      for (const [i, c] of s._oasisSites.entries()) {
        const buried = i === 0 ? dry : (!dry && i === 1) || Math.random() < (dry ? 0.7 : 0.2);
        build(s, c, dry, buried);
      }
      delete s._oasisSites;
      return;
    }
    if (s.worldMeta.worldType === 'single_biome' && s.worldMeta.singleBiome === 'beach') return populateBeach(s);
    if (s.worldMeta.worldType !== 'normal') return;
    const w = s.biomeAt.length,
      sites = [];
    const modern = s.worldMeta.newGeneration;
    const protectedAreas = [
      ...s.humanSettlements.villages.map((v) => v.bounds),
      s.firePyramid?.bounds,
      s.waterWell?.bounds,
      ...(s.cavesMountains?.structures || []).filter(r=>modern || r.y0<40),
      ...(s.undergroundSites?.dungeons || []).map((d) => ({ x0: d.x - 5, x1: d.x + 5 })),
    ].filter(Boolean);
    const count = (modern ? 1 : 3) + (Math.random()<0.5 ? 0 : 1);
    const reserved = s._oasisCenter;
    delete s._oasisCenter;
    const candidates = [];
    const margin = modern ? 24 : 21;
    for (let x = margin+4; x < w-margin-4; x++) {
      const band = s.biomeAt.slice(x-margin,x+margin+1);
      if (modern ? band.some(b=>b!=='desert') : band.some(b=>['lake','volcano','field'].includes(b))) continue;
      if (x !== reserved) {
        if (Math.abs(x-w/2)<34 || protectedAreas.some(r=>x>=r.x0-25 && x<=r.x1+25)) continue;
        if (s.surfaceAt.slice(x-21,x+22).some((y,i)=>Math.abs(y-s.surfaceAt[x])>5 || s.world[y-1][x-21+i]===B.LAVA)) continue;
      }
      candidates.push({x,score:x===reserved ? Infinity : band.filter(b=>b==='desert').length+Math.random()});
    }
    for (const {x} of candidates.sort((a,b)=>b.score-a.score)) {
      if (sites.some(site=>Math.abs(site.x-x)<(modern ? 55 : 45))) continue;
      const dry = Math.random() < 0.5;
      sites.push({ x, dry, ruins: Math.random() < (dry ? 0.7 : 0.2) });
      if (sites.length === count) break;
    }
    if (!sites.some((a) => a.ruins) && sites.length) (sites.find((a) => a.dry) || sites[0]).ruins = true;
    for (const site of sites) {
      for (const dir of [-1, 1])
        for (let i = 19; i <= 21; i++) {
          const x = site.x + dir * i;
          if (!modern) s.biomeAt[x] = 'desert';
          G.world.setBlock(s, x, s.surfaceAt[x], B.SAND);
        }
      build(s, site.x, site.dry, site.ruins);
    }
    beaches(s);
  }

  function beaches(s) {
    for (let x = 3; x < s.biomeAt.length - 3; x++) {
      if (s.biomeAt[x] !== 'lake') continue;
      for (const d of [-1, 1]) {
        if (s.biomeAt[x + d] === 'lake') continue;
        for (let i = 1; i <= 3; i++) {
          const bx = x + d * i,
            y = s.surfaceAt[bx];
          if (!['plains', 'forest'].includes(s.biomeAt[bx]) || s.world[y][bx] !== B.GRASS) break;
          s.biomeAt[bx] = 'beach';
          G.world.setBlock(s, bx, y, i === 2 ? B.SUSPICIOUS_SAND : B.SAND);
          if (G.blocks.FLOWERS.has(s.world[y - 1][bx])) G.world.setBlock(s, bx, y - 1, B.AIR);
          if (s.world[y - 1][bx] === B.AIR) {
            const kind = i === 1 ? 'crab' : 'gull';
            if (i <= 2) s.wildlife.push(G.past.create(kind, bx * T, y * T));
          }
        }
      }
    }
  }
  G.oases = { layouts, ruins, generate, palm, planBeach, fillBeach, planOases, sandSurface };
})();
