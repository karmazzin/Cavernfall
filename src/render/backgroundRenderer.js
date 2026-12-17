(() => {
  const Game = window.MC2D;
  const { TILE, WORLD_H, VIEW_ZOOM } = Game.constants;
  const { BLOCK: B } = Game.blocks;
  const CHUNK_TILES = 16;
  const MAX_CHUNKS = 32; // At most 8 MiB of picture pixels, regardless of world size.
  let newStyle = false;
  const chunks = new Map();
  let activeBackdrop = null;

  function materialAt(backdrop, x, y) {
    if (!backdrop || x < 0 || y < 0 || x >= Game.constants.WORLD_W || y >= WORLD_H) return B.AIR;
    const c = backdrop.columns[x];
    if (!c) return B.AIR;
    if(c.length>=11 && y>=c[8] && y<=c[9]) {
      const protectedRegion=backdrop.regions.some(r=>x>=r.x0&&x<=r.x1&&y>=r.y0&&y<=r.y1);
      if(!protectedRegion)return c[10];
    }
    // A sandy surface continues below beaches and dunes in older profiles too.
    if (c[4] === B.SAND && y >= Math.min(c[0],c[2]) && y < c[1]) return B.SAND;
    if (y >= c[0] && y < c[1]) return y === c[0] ? c[4] : y < c[0] + 5 ? c[5] : c[6];
    if (y < c[2]) return B.AIR;
    if (y < c[1]) return c[5];
    for (const r of backdrop.regions) {
      if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) return B.STONE;
    }
    return y >= c[3] ? B.DEEPSTONE : c[7];
  }

  // Paint sediment in world pixels. A stratum continues across tile and chunk edges.
  function paintStrata(ctx, id, x, y, wx, wy) {
    const grass = id === B.GRASS || id === B.AUTUMN_GRASS;
    const base = grass ? B.DIRT : id;
    ctx.fillStyle = newStyle && base===B.STONE ? '#706e80' : Game.blocks.BLOCK_COLORS[base] || '#736959';
    ctx.fillRect(x,y,TILE,TILE);
    const sand = base===B.SAND;
    const noise = Game.graphics.noise;
    for(let i=0;i<TILE;i+=2) {
      const u=wx+i;
      const wave=Math.round(3*Math.sin(u/21)+2*Math.sin(u/9));
      const spacing=sand ? 7 : 11;
      for(let j=0;j<TILE;j++) {
        const v=wy+j+wave;
        if(v%spacing===0) {
          ctx.fillStyle = newStyle ? '#21153524' : '#241c2614';
          ctx.fillRect(x+i,y+j,2,1);
        } else if(noise(u,v) < (sand ? .08 : .035)) {
          ctx.fillStyle = newStyle ? '#fff1be38' : '#fff6db20';
          ctx.fillRect(x+i,y+j,sand ? 1 : 2,1);
        }
      }
      if(grass) {
        ctx.fillStyle=Game.blocks.BLOCK_COLORS[id];
        ctx.fillRect(x+i,y,2,3+Math.floor(noise(u,wy)*3));
      }
    }
    ctx.fillStyle = newStyle ? '#131a385c' : '#00000040';
    ctx.fillRect(x,y,TILE,TILE);
  }

  function chunkImage(backdrop, cx, cy) {
    const key = `${cx},${cy}`;
    if (chunks.has(key)) {
      const image = chunks.get(key);
      chunks.delete(key);
      chunks.set(key, image);
      return image;
    }
    const image = document.createElement('canvas');
    image.width = image.height = CHUNK_TILES * TILE;
    const ctx = image.getContext('2d');
    for (let dy = 0; dy < CHUNK_TILES; dy++) for (let dx = 0; dx < CHUNK_TILES; dx++) {
      const id = materialAt(backdrop, cx * CHUNK_TILES + dx, cy * CHUNK_TILES + dy);
      if (id !== B.AIR) paintStrata(ctx,id,dx*TILE,dy*TILE,
        (cx*CHUNK_TILES+dx)*TILE,(cy*CHUNK_TILES+dy)*TILE);
    }
    if (chunks.size >= MAX_CHUNKS) chunks.delete(chunks.keys().next().value);
    chunks.set(key, image);
    return image;
  }

  function draw(ctx, backdrop, camera, x0, y0, x1, y1) {
    if (!backdrop) return;
    if (activeBackdrop !== backdrop || newStyle !== Game.graphics.enabled) {
      newStyle = Game.graphics.enabled;
      chunks.clear();
      activeBackdrop = backdrop;
    }
    const firstX = Math.max(0, Math.floor(x0 / CHUNK_TILES));
    const firstY = Math.max(0, Math.floor(y0 / CHUNK_TILES));
    const lastX = Math.floor(Math.min(Game.constants.WORLD_W - 1, x1) / CHUNK_TILES);
    const lastY = Math.floor(Math.min(WORLD_H - 1, y1) / CHUNK_TILES);
    // Adjacent chunks share a device-pixel edge even with fractional camera coordinates.
    const edge = (index, offset) => Math.round((index * CHUNK_TILES * TILE - offset) * VIEW_ZOOM) / VIEW_ZOOM;
    for (let cy = firstY; cy <= lastY; cy++) for (let cx = firstX; cx <= lastX; cx++) {
      const left = edge(cx, camera.x);
      const top = edge(cy, camera.y);
      ctx.drawImage(chunkImage(backdrop, cx, cy), left, top,
        edge(cx + 1, camera.x) - left, edge(cy + 1, camera.y) - top);
    }
  }

  Game.backgroundRenderer = { draw, materialAt };
})();
