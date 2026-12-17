(() => {
  const G = window.MC2D,
    B = G.blocks.BLOCK,
    T = G.constants.TILE;
  function palm(s, x, y, dry = false, layer = 2) {
    const put = (dx, dy, id) => G.world.setBlock(s, x + dx, y + dy, id, layer);
    for (let i = 1; i <= 6; i++) put(0, -i, dry ? B.DRY_PALM : B.PALM_LOG);
    if (dry) {
      for (const d of [-1, 1]) put(d, -6, B.DRY_BUSH);
      put(0, -7, B.DRY_BUSH);
      return;
    }
    for (const dir of [-1, 1]) {
      for (let i = 1; i <= 3; i++) put(dir * i, i === 3 ? -6 : -7, B.PALM_LEAF);
      put(dir, -8, B.PALM_LEAF);
      put(dir, -6, B.COCONUT);
    }
    put(0, -7, B.PALM_LEAF);
  }

  function ruins(s, x, y) {
    // Six exposed courses and six buried courses share the same foundation.
    const put = (dx, dy, id, layer = 1) => {
      G.world.setBlock(s, x + dx, y + dy, B.AIR);
      G.world.setBlock(s, x + dx, y + dy, id, layer);
    };
    for (let i = -6; i <= 6; i++) {
      put(i, 5, B.DUNE_BRICK);
      for (let j = 0; j < 5; j++) put(i, j, Math.random() < 0.22 ? B.RUIN_SAND : B.SAND);
      if (Math.abs(i) < 5) put(i, 3, B.AIR);
    }
    for (const [i, h] of [
      [-6, 2],
      [-3, 5],
      [2, 5],
      [5, 3],
      [6, 1],
    ]) {
      for (let j = -h; j < 5; j++) put(i, j, j === -h || j === -1 ? B.DUNE_CARVED : B.DUNE_BRICK, 2);
      put(i, -h - 1, B.DUNE_GOLD, 2);
    }
    for (let i = -2; i < 2; i++) put(i, -6, i === -1 ? B.DUNE_GOLD : B.DUNE_BRICK, 2);
    for (const i of [-4, 3]) put(i, -6, B.DUNE_CARVED, 2);
    for (const i of [-6, -5, 3, 4, 5]) put(i, -1, B.DUNE_BRICK, 2);
    for (const i of [-2, 1]) put(i, -5, B.DUNE_CARVED, 2);
    for (const i of [-5, 0, 4]) put(i, 1, B.RUIN_SAND);
    put(-1, 4, B.AMPHORA);
  }

  function build(s, c, dry, buried) {
    const y = s.surfaceAt[c],
      radius = dry ? 3 : 6;
    for (let i = -18; i <= 18; i++) {
      const x = c + i,
        dist = Math.abs(i - 7),
        water = dist < radius;
      const floor = water ? y + Math.ceil((radius - dist) / 2) : y;
      const ground = dry ? B.CRACKED_SOIL : B.GRASS;
      const surface = water ? B.SILT : Math.abs(i) > 15 || (i < 0 && buried) ? B.SAND : ground;
      const old = s.surfaceAt[x];
      for (let j = Math.min(y, old) - 12; j <= Math.max(y, old) + 6; j++) {
        G.world.setBlock(s, x, j, B.AIR);
        if (j >= y)
          G.world.setBlock(
            s,
            x,
            j,
            j < floor ? B.WATER : j === floor ? surface : j < y + 4 ? B.SAND : B.SANDSTONE,
            1,
          );
      }
      s.surfaceAt[x] = floor;
      s.biomeAt[x] = dry ? 'dry_oasis' : 'oasis';
      if (!water && surface === ground && ![-15, 0, 14].includes(i) && Math.random() < 0.32)
        G.world.setBlock(s, x, y - 1, dry ? B.DRY_BUSH : B.CORNFLOWER, 1);
    }
    for (const i of [-15, 14]) palm(s, c + i, y, dry);
    if (buried) ruins(s, c - 7, y);
    else palm(s, c - 6, y, dry);
  }

  function generate(s) {
    if (s.worldMeta.worldType !== 'normal') return;
    const w = s.biomeAt.length,
      sites = [];
    const protectedAreas = [
      ...s.humanSettlements.villages.map((v) => v.bounds),
      s.firePyramid?.bounds,
      s.waterWell?.bounds,
      ...(s.cavesMountains?.structures || []).filter((r) => r.y0 < 40),
      ...(s.undergroundSites?.dungeons || []).map((d) => ({ x0: d.x - 5, x1: d.x + 5 })),
    ].filter(Boolean);
    const count = Math.random() < 0.5 ? 3 : 4;
    // Prefer intact desert. If the seed has too little space, reserve a sandy
    // stretch around the site before carving the pool.
    const candidates = [];
    for (let x = 25; x < w - 25; x++) {
      if (Math.abs(x - w / 2) < 34 || protectedAreas.some((r) => x >= r.x0 - 25 && x <= r.x1 + 25)) continue;
      const band = s.biomeAt.slice(x - 21, x + 22);
      if (band.some((b) => ['lake', 'volcano', 'field'].includes(b))) continue;
      if (
        s.surfaceAt
          .slice(x - 21, x + 22)
          .some((y, i) => Math.abs(y - s.surfaceAt[x]) > 5 || s.world[y - 1][x - 21 + i] === B.LAVA)
      )
        continue;
      candidates.push({ x, score: band.filter((b) => b === 'desert').length + Math.random() });
    }
    for (const { x } of candidates.sort((a, b) => b.score - a.score)) {
      if (sites.some((a) => Math.abs(a.x - x) < 45)) continue;
      const dry = Math.random() < 0.5;
      sites.push({ x, dry, ruins: Math.random() < (dry ? 0.7 : 0.2) });
      if (sites.length === count) break;
    }
    if (!sites.some((a) => a.ruins) && sites.length) (sites.find((a) => a.dry) || sites[0]).ruins = true;
    for (const site of sites) {
      for (const dir of [-1, 1])
        for (let i = 19; i <= 21; i++) {
          const x = site.x + dir * i;
          s.biomeAt[x] = 'desert';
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
          G.world.setBlock(s, bx, y, i === 2 ? B.BEACH_SAND : B.SAND);
          if (G.blocks.FLOWERS.has(s.world[y - 1][bx])) G.world.setBlock(s, bx, y - 1, B.AIR);
          if (s.world[y - 1][bx] === B.AIR) {
            const kind = i === 1 ? 'crab' : 'gull';
            if (i <= 2) s.wildlife.push(G.past.create(kind, bx * T, y * T));
          }
        }
      }
    }
  }
  G.oases = { generate, palm };
})();
