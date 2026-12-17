(() => {
  const G = window.MC2D, B = G.blocks.BLOCK;
  const { WORLD_H } = G.constants;
  const offset = x => Math.round(Math.sin(x / 37) * 2 + Math.sin(x / 13) * 1.2);
  const top = (s,x) => s.surfaceAt[x] + 4;
  const bottom = x => 52 + offset(x);
  const forests = new Set(['forest','mixed_forest','mixed_deciduous_forest','conifer_forest','autumn_forest','cherry_forest','sequoia_forest']);
  const localZones = new Set(['lake','forest_clearing','field']);
  function surfaceBiome(s,x) {
    const biomes = s.cavesMountains?.baseBiomes?.length ? s.cavesMountains.baseBiomes : s.biomeAt;
    let b = biomes[x];
    // Legacy all-field worlds have no surrounding biome to search for.
    if (b === 'field' && s.worldMeta?.worldType === 'single_biome' && s.worldMeta.singleBiome === 'field') return 'plains';
    if (localZones.has(b)) for (let d = 1; d < G.constants.WORLD_W; d++) {
      const next = [biomes[x-d],biomes[x+d]].find(v => v && !localZones.has(v));
      if (next) { b = next; break; }
    }
    return b;
  }
  function at(s,x,y) {
    if (!s.cavesMountains || y > bottom(x)) return 'cave';
    const b = surfaceBiome(s,x);
    if (forests.has(b)) return 'lush_caves';
    if (b === 'swamp' || b === 'jungle') return 'wet_caves';
    if (b === 'mountains' || b === 'snowy_peaks') return 'karst_caves';
    if (b === 'snow_plains') return 'ice_caves';
    if (b === 'desert') return 'desert_caves';
    return 'cave';
  }
  function materialFor(style) {
    return {desert_caves:B.SANDSTONE,ice_caves:B.PACKED_ICE,karst_caves:B.LIMESTONE,
      lush_caves:B.MOSSY_STONE,wet_caves:B.SILTY_STONE}[style] || B.STONE;
  }
  function materialAt(s,x,y) {
    if (!s.cavesMountains?.materialVersion || y < top(s,x) || y > bottom(x) || protectedAt(s,x,y)) return B.STONE;
    return materialFor(at(s,x,y));
  }
  function protectedAt(s,x,y) {
    const regions = [s.fireCaves?.region,s.waterCaves?.region,s.airCaves?.region,s.waterWell?.bounds,s.firePyramid?.bounds];
    return regions.some(r => r && x >= r.x0-2 && x <= r.x1+2 && y >= r.y0-2 && y <= r.y1+2);
  }
  const natural = new Set([B.AIR,B.STONE,B.DIRT,B.GRASS,B.SNOW,B.SAND,B.SANDSTONE,B.MOSS,B.MUD,B.ICE,B.LIMESTONE,B.COAL_ORE,B.IRON_ORE,B.GOLD_ORE,B.WATER,B.VINE,B.FERN,B.PACKED_ICE,B.MOSSY_STONE,B.SILTY_STONE,B.REED,B.LILY]);
  function safeRect(s,x0,y0,x1,y1) {
    if (x0 < 2 || x1 >= G.constants.WORLD_W-2 || y0 < 2 || y1 >= WORLD_H-2) return false;
    for(let x=x0;x<=x1;x++) for(let y=y0;y<=y1;y++) {
      if (y < s.surfaceAt[x]+7 || y > bottom(x) || protectedAt(s,x,y) || !natural.has(s.world[y][x]) || G.layers.at(s,x,y)!==1) return false;
    }
    return true;
  }
  function stampRoom(s,cx,kind) {
    const x0=cx-10,x1=cx+10,y0=39,y1=49;
    if(!safeRect(s,x0-2,y0,x1+2,y1))return false;
    const style=kind==='shrine'?'wet_caves':'desert_caves';
    for(let x=x0-2;x<=x1+2;x++)if(at(s,x,44)!==style)return false;
    const put=(x,y,id)=>G.world.setBlock(s,x,y,id);
    for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++) {
      const shell=x===x0||x===x1||y===y0||y===y1;
      put(x,y,shell?(kind==='shrine'?B.MOSS:B.SANDSTONE):kind==='shrine'&&y>=45?B.WATER:B.AIR);
    }
    // Open the entrances above the waterline so the room remains half flooded.
    for(const side of [-1,1])for(let x=cx+side*10-1;x<=cx+side*10+1;x++)for(let y=42;y<=44;y++)put(x,y,B.AIR);
    if(kind==='shrine') {
      for(let x=cx-2;x<=cx+2;x++)put(x,48,B.LIMESTONE);
      for(let x=cx-1;x<=cx+1;x++)put(x,47,B.LIMESTONE);
      put(cx,46,B.ALTAR);
      for(const x of [x0+3,x1-3]) {put(x,40,B.VINE);put(x,41,B.VINE);}
    } else {
      for(let x=x0+1;x<x1;x++)put(x,48,x%3===0?B.SUSPICIOUS_SAND:B.SAND);
      for(const x of [x0+3,x1-3])for(let y=40;y<48;y++)put(x,y,B.SANDSTONE);
    }
    s.cavesMountains.structures.push({kind,x0,x1,y0,y1});
    return true;
  }
  const hostRock = new Set([B.STONE,B.DIRT,B.SANDSTONE,B.SAND,B.MOSS,B.MUD,B.PODZOL,B.ICE,B.LIMESTONE]);

  function carveChambers(s,put) {
    for(let cx=16;cx<G.constants.WORLD_W-16;cx+=23) {
      const style=at(s,cx,44);
      if(style==='cave'||!safeRect(s,cx-8,38,cx+8,50))continue;
      // Do not flood or widen a chamber across a neighbouring biome.
      if(!Array.from({length:17},(_,i)=>cx-8+i).every(x=>at(s,x,44)===style))continue;
      for(let x=cx-8;x<=cx+8;x++)for(let y=38;y<=49;y++) {
        const d=(x-cx)**2/64+(y-44)**2/25;
        if(d<1)put(x,y,B.AIR);
      }
      if(style==='wet_caves') {
        // A sealed shallow basin with dry shelves on both sides.
        for(let x=cx-6;x<=cx+6;x++) {
          put(x,49,B.MUD);
          for(let y=47;y<=48;y++)put(x,y,Math.abs(x-cx)===6?B.MUD:B.WATER);
        }
        put(cx-5,46,B.REED);put(cx+5,46,B.REED);
        put(cx,46,B.LILY);
      }
    }
    // Give existing wet caves pools too, rather than relying on extra chambers.
    for(let x=8;x<G.constants.WORLD_W-8;x+=17)for(let y=Math.max(36,top(s,x)+2);y<bottom(x)-1;y++) {
      if(at(s,x,y)!=='wet_caves')continue;
      let safe=true;
      for(let xx=x-4;xx<=x+4&&safe;xx++) {
        if(at(s,xx,y)!=='wet_caves'||protectedAt(s,xx,y)||protectedAt(s,xx,y+1)) {safe=false;break;}
        for(let yy=y-2;yy<=y+1;yy++)if(G.layers.at(s,xx,yy)!==1) {safe=false;break;}
        if(s.world[y-1][xx]!==B.AIR||s.world[y-2][xx]!==B.AIR||!hostRock.has(s.world[y][xx])||!hostRock.has(s.world[y+1][xx]))safe=false;
      }
      if(!safe)continue;
      for(let xx=x-3;xx<=x+3;xx++){put(xx,y,B.WATER);put(xx,y+1,B.MUD);}
      put(x-4,y,B.MUD);put(x+4,y,B.MUD);put(x-4,y-1,B.REED);put(x+4,y-1,B.REED);
      break;
    }
  }

  function fillHostRock(s,put) {
    for(let x=0;x<G.constants.WORLD_W;x++) {
      const material=materialFor(at(s,x,bottom(x)));
      if(material===B.STONE)continue;
      for(let y=top(s,x);y<=bottom(x);y++) {
        if(y<1||y>=WORLD_H-1||protectedAt(s,x,y)||G.layers.at(s,x,y)!==1)continue;
        const id=s.world[y][x];
        if(!hostRock.has(id))continue;
        // Mud touching pool water is a bank, not the underlying rock mass.
        if(id===B.MUD&&material===B.SILTY_STONE&&[[0,-1],[-1,0],[1,0]].some(([dx,dy])=>s.world[y+dy]?.[x+dx]===B.WATER))continue;
        put(x,y,material);
      }
    }
  }

  function decorate(s,put) {
    for(let x=2;x<G.constants.WORLD_W-2;x++)for(let y=top(s,x);y<=bottom(x);y++) {
      if(y<2||y>=WORLD_H-2||protectedAt(s,x,y)||G.layers.at(s,x,y)!==1)continue;
      const style=at(s,x,y),id=s.world[y][x],above=s.world[y-1][x];
      if(style==='desert_caves'&&id===B.SANDSTONE&&above===B.AIR)put(x,y,B.SAND);
      if(style==='ice_caves'&&id===B.PACKED_ICE&&above===B.AIR&&x%5===0)put(x,y,B.ICE);
      if(style==='lush_caves'&&id===B.MOSSY_STONE&&above===B.AIR&&x%3===0)put(x,y,B.MOSS);
      if(style==='wet_caves'&&id===B.SILTY_STONE&&[B.AIR,B.WATER].includes(above))put(x,y,B.MUD);
    }
    for(let x=2;x<G.constants.WORLD_W-2;x++)for(let y=Math.max(2,top(s,x));y<bottom(x);y++) {
      if(s.world[y][x]!==B.AIR||protectedAt(s,x,y)||G.layers.at(s,x,y)!==1)continue;
      const style=at(s,x,y),above=s.world[y-1][x],below=s.world[y+1][x];
      const wet=style==='wet_caves',lush=style==='lush_caves';
      const ceiling=wet?above===B.SILTY_STONE:[B.MOSSY_STONE,B.MOSS].includes(above);
      if((wet||lush)&&ceiling&&x%(wet?2:5)===0) {
        const length=wet?3+x%3:1+x%2;
        for(let d=0;d<length&&y+d<bottom(x)&&s.world[y+d][x]===B.AIR&&!protectedAt(s,x,y+d);d++)put(x,y+d,B.VINE);
      } else if(lush&&[B.MOSSY_STONE,B.MOSS].includes(below)&&x%3===0)put(x,y,B.FERN);
      else if(wet&&below===B.MUD&&x%2===0)put(x,y,B.REED);
      else if(wet&&below===B.WATER&&x%7===0)put(x,y,B.LILY);
      else if((style==='karst_caves'&&above===B.LIMESTONE&&x%5===0)||(style==='ice_caves'&&[B.ICE,B.PACKED_ICE].includes(above)&&x%4===0)) {
        let gap=0;
        while(y+gap<=bottom(x)&&s.world[y+gap][x]===B.AIR)gap++;
        const length=Math.min(gap-2,1+Math.floor(Math.random()*3)),id=style==='ice_caves'?B.ICICLE:B.STALACTITE;
        for(let d=0;d<length&&y+d<bottom(x)&&s.world[y+d][x]===B.AIR&&!protectedAt(s,x,y+d);d++)put(x,y+d,id);
      } else if(style==='karst_caves'&&below===B.LIMESTONE&&x%7===0) {
        let gap=0;
        while(y-gap>=top(s,x)&&s.world[y-gap][x]===B.AIR)gap++;
        const length=Math.min(gap-2,1+Math.floor(Math.random()*3));
        for(let d=0;d<length&&y-d>=top(s,x)&&s.world[y-d][x]===B.AIR&&!protectedAt(s,x,y-d);d++)put(x,y-d,B.STALAGMITE);
      }
    }
  }

  function generate(s) {
    if(s.activeDimension!=='overworld'||!s.cavesMountains||['flat','floating_islands','cavern','infinite_village'].includes(s.worldMeta.worldType))return;
    // Saved worlds are intentionally not regenerated over player builds.
    if(s.cavesMountains.decorated)return;
    s.cavesMountains.decorated=true;
    s.cavesMountains.materialVersion=1;
    const put=(x,y,id)=>G.world.setBlock(s,x,y,id);
    carveChambers(s,put);
    fillHostRock(s,put);
    // Stamp discoveries before plants and formations so those don't suppress rooms.
    let last=-100;
    for(let x=20;x<G.constants.WORLD_W-20;x+=5) {
      const b=surfaceBiome(s,x),kind=b==='desert'?'tomb':b==='swamp'||b==='jungle'?'shrine':null;
      if(!kind||x-last<100)continue;
      if(surfaceBiome(s,x-12)!==b||surfaceBiome(s,x+12)!==b)continue;
      if(stampRoom(s,x,kind))last=x;
    }
    decorate(s,put);
  }
  G.biomeCaves={at,top,bottom,materialFor,materialAt,generate,protectedAt};
})();
