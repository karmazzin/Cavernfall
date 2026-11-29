(() => {
  const G = window.MC2D, B = G.blocks.BLOCK;
  const natural = new Set([B.GRASS, B.AUTUMN_GRASS, B.SNOW, B.SAND, B.PODZOL, B.MUD, B.MOSS, B.STONE]);
  const supported = new Set(['plains','forest','autumn_forest','cherry_forest','mixed_forest','mixed_deciduous_forest','conifer_forest','sequoia_forest','swamp','jungle','desert','snow_plains','mountains','snowy_peaks']);
  const noise = x => { const v = Math.sin(x * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  // The search is bounded: short bands retain an unmixed center, and IDs never change.
  function sample(s, x) {
    const biome = s.biomeAt[x];
    let left = x, right = x;
    while (left > 0 && x - left < 48 && s.biomeAt[left - 1] === biome) left--;
    while (right + 1 < s.biomeAt.length && right - x < 48 && s.biomeAt[right + 1] === biome) right++;
    const width = Math.min(12, Math.floor((right - left + 1) / 4));
    const dl = x - left, dr = right - x;
    const neighbor = dl < dr ? s.biomeAt[left - 1] : s.biomeAt[right + 1];
    const distance = Math.min(dl, dr);
    const mix = width && distance < width && supported.has(biome) && supported.has(neighbor) ? .48 * (1 - distance / width) : 0;
    return { biome, neighbor, mix };
  }
  function vegetation(s, x) {
    const edge = sample(s, x);
    return noise(x + 71) < edge.mix ? edge.neighbor : edge.biome;
  }
  function ground(biome) {
    return biome === 'desert' ? B.SAND : ['snow_plains','snowy_peaks'].includes(biome) ? B.SNOW : biome === 'mountains' ? B.STONE : biome === 'conifer_forest' ? B.PODZOL : biome === 'swamp' ? B.MUD : biome === 'autumn_forest' ? B.AUTUMN_GRASS : B.GRASS;
  }
  function decorate(s, minX = 0) {
    if (s.activeDimension && s.activeDimension !== 'overworld') return;
    for (let x = minX; x < s.biomeAt.length; x++) {
      const edge = sample(s, x), y = s.surfaceAt[x];
      if (edge.biome === 'snowy_peaks' || !edge.mix || noise(x) >= edge.mix || !natural.has(s.world[y]?.[x])) continue;
      // Never touch water, buildings, paths, crops or any other occupied surface.
      if (G.world.liquid(G.world.getBlock(s,x,y-1))) continue;
      G.world.setBlock(s, x, y, ground(edge.neighbor));
    }
  }
  function smooth(s, minX = 0) {
    const original = s.surfaceAt.slice();
    for (let x = Math.max(1,minX); x < original.length - 1; x++) {
      if (!sample(s,x).mix) continue;
      let total=0, count=0;
      for(let dx=-4;dx<=4;dx++) if(original[x+dx] != null) {total+=original[x+dx];count++;}
      s.surfaceAt[x] = Math.round((original[x] + total/count)/2);
    }
  }
  G.biomeTransitions = { sample, vegetation, decorate, smooth };
})();
