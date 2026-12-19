(() => {
  const G = window.MC2D;

  function reserveValley(s) {
    // Reserve enough room for both slopes, the settlement and its fields.
    const totals = {};
    for (const b of s.biomeAt) totals[b] = (totals[b] || 0) + 1;
    let best = null;
    for (let start = 24; start < G.constants.WORLD_W - 324; start += 4) {
      const counts = {};
      for (let x = start; x < start + 300; x++) counts[s.biomeAt[x]] = (counts[s.biomeAt[x]] || 0) + 1;
      if (counts.volcano || Object.entries(counts).some(([b,n]) => b !== 'mountains' && totals[b] - n < Math.min(40, totals[b]))) continue;
      const score = (counts.mountains || 0) + Math.random() * 8;
      if (!best || score > best.score) best = { start, score };
    }
    // Before nature bands are added there is ample ordinary terrain available.
    const start = best ? best.start : 40;
    for (let x = start; x < start + 300; x++) s.biomeAt[x] = 'mountains';
  }

  function shape(s, guarantee = false) {
    s.cavesMountains = { version: 1, valleys: [], structures: [], baseBiomes: [] };
    if (guarantee) reserveValley(s);
    for (let start = 0; start < G.constants.WORLD_W;) {
      let end = start;
      const b = s.biomeAt[start];
      while (end + 1 < G.constants.WORLD_W && s.biomeAt[end + 1] === b) end++;
      if (b === 'mountains') {
        for (let x = start; x <= end; x++) s.climateAt[x] = 'temperate';
        if (end - start >= 279) {
          const center = Math.floor((start + end) / 2);
          const a = center - 89, z = center + 90;
          const leftEdge = s.surfaceAt[a - 50], rightEdge = s.surfaceAt[z + 50];
          for (let x = a - 50; x <= z + 50; x++) {
            let y = 29;
            if (x < a) { const d = a - x; y = d <= 18 ? 29 - 19 * d / 18 : 10 + (leftEdge - 10) * (d - 18) / 32; }
            if (x > z) { const d = x - z; y = d <= 18 ? 29 - 19 * d / 18 : 10 + (rightEdge - 10) * (d - 18) / 32; }
            s.surfaceAt[x] = Math.round(y);
          }
          s.cavesMountains.valleys.push({ start: a, end: z, center });
        }
        for (let x = start; x <= end; x++) if (s.surfaceAt[x] <= 13) {
          s.biomeAt[x] = 'snowy_peaks'; s.climateAt[x] = 'cold';
        }
      }
      start = end + 1;
    }
    s.cavesMountains.baseBiomes = s.biomeAt.slice();
  }
  function valleys(s) { return s.cavesMountains?.valleys || []; }
  G.mountains = { shape, valleys, reserveValley };
})();
