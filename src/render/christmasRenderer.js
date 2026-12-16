(() => {
  const G=window.MC2D, B=G.blocks.BLOCK;
  function gift(ctx,x,y,size=16) {
    ctx.fillStyle='#9b2540';ctx.fillRect(x+1,y+3,size-2,size-3);
    ctx.fillStyle='#d6465d';ctx.fillRect(x+2,y+4,size-4,size-5);
    ctx.fillStyle='#f8d878';ctx.fillRect(x+size*.43,y+2,size*.16,size-2);ctx.fillRect(x,y+3,size,3);
    ctx.fillStyle='#ffeaaa';ctx.fillRect(x+3,y,4,3);ctx.fillRect(x+9,y,4,3);
  }
  function snowman(ctx,x,y,w=14,h=28) {
    ctx.fillStyle='#b6dce9';ctx.fillRect(x,y+h*.5,w,h*.5);
    ctx.fillStyle='#eefaff';ctx.fillRect(x+1,y+h*.42,w-2,h*.55);ctx.fillRect(x+2,y+4,w-4,h*.4);
    ctx.fillStyle='#294754';ctx.fillRect(x+2,y+1,w-4,4);ctx.fillRect(x,y+4,w,2);
    ctx.fillRect(x+4,y+8,2,2);ctx.fillRect(x+w-5,y+8,2,2);
    ctx.fillRect(x+w/2,y+h*.68,2,2);ctx.fillRect(x+w/2,y+h*.83,2,2);
    ctx.fillStyle='#e79445';ctx.fillRect(x+w/2,y+11,w*.45,2);
    ctx.fillStyle='#c53c52';ctx.fillRect(x+1,y+h*.45,w-2,3);ctx.fillRect(x+3,y+h*.45,3,7);
    ctx.fillStyle='#705b45';ctx.fillRect(x-4,y+h*.6,5,2);ctx.fillRect(x+w-1,y+h*.6,5,2);
  }
  function drawBlock(ctx,id,x,y,time=0) {
    if (G.winter?.icon(ctx,id,x,y,16)) return true;
    if(id===B.GIFT)gift(ctx,x,y);
    else if(id===B.FESTIVE_LEAF) {
      ctx.fillStyle='#285844';ctx.fillRect(x,y,16,16);ctx.fillStyle='#39745b';ctx.fillRect(x+1,y+1,14,3);
      ctx.fillStyle='#d64858';ctx.fillRect(x+3,y+5,3,3);ctx.fillStyle='#f6d776';ctx.fillRect(x+10,y+10,3,3);
      ctx.fillStyle='#b3e6ef';ctx.fillRect(x+11,y+2,2,2);
    } else if(id===B.TREE_STAR) {
      ctx.fillStyle='#ffe28b';ctx.fillRect(x+6,y+1,4,14);ctx.fillRect(x+1,y+6,14,4);
      ctx.fillRect(x+4,y+4,8,8);ctx.fillStyle='#fff5cf';ctx.fillRect(x+6,y+5,3,4);
    } else if(id===B.SNOWMAN_BODY) {
      ctx.fillStyle='#bedfeb';ctx.fillRect(x+1,y+1,14,15);ctx.fillStyle='#eefaff';ctx.fillRect(x+2,y+1,12,13);
      ctx.fillStyle='#344c59';ctx.fillRect(x+7,y+4,2,2);ctx.fillRect(x+7,y+10,2,2);
      ctx.fillStyle='#c54054';ctx.fillRect(x+2,y,12,3);ctx.fillRect(x+3,y+2,3,6);
    } else if(id===B.SNOWMAN_HEAD) {
      ctx.fillStyle='#edfaff';ctx.fillRect(x+3,y+5,10,11);ctx.fillStyle='#304957';ctx.fillRect(x+3,y+1,10,4);ctx.fillRect(x+1,y+4,14,2);
      ctx.fillRect(x+5,y+8,2,2);ctx.fillRect(x+10,y+8,2,2);ctx.fillStyle='#e89648';ctx.fillRect(x+8,y+11,7,2);
    } else if(id===B.ICE) {
      ctx.fillStyle='#81bbd0';ctx.fillRect(x,y,16,16);ctx.fillStyle='#b6e5ed';ctx.fillRect(x+1,y+1,14,2);ctx.fillRect(x+1,y+2,2,13);
      ctx.fillStyle='#d5f6fa';ctx.fillRect(x+4,y+4,3,2);ctx.fillRect(x+7,y+6,3,2);ctx.fillRect(x+10,y+8,3,2);
    } else if(id===B.HAY_BALE) {
      ctx.fillStyle='#cdb360';ctx.fillRect(x,y,16,16);ctx.fillStyle='#e9ce80';for(let k=2;k<16;k+=4)ctx.fillRect(x,y+k,16,1);
      ctx.fillStyle='#93744a';ctx.fillRect(x+3,y,2,16);ctx.fillRect(x+11,y,2,16);
    } else return false;
    return true;
  }
  function draw(ctx,s,camera,time=0) {
    for(const m of s.christmasMobs || []) {
      if(m.hp<=0)continue;
      const x=Math.round(m.x-camera.x),y=Math.round(m.y-camera.y);
      if (G.graphics?.enabled) {
        ctx.save();
        G.graphics.pose(ctx,m,camera,time);
      }
      if(m.kind==='snowman')snowman(ctx,x,y,m.w,m.h);
      else if(m.winterType)G.winter.drawSnow(ctx,m,x,y);
      else if(m.kind==='santa') {
        ctx.fillStyle='#5b3940';ctx.fillRect(x+1,y+24,5,4);ctx.fillRect(x+9,y+24,5,4);
        ctx.fillStyle='#b82f45';ctx.fillRect(x,y+11,14,15);ctx.fillRect(x-2,y+12,3,10);ctx.fillRect(x+13,y+12,3,10);
        ctx.fillStyle='#f2dbc1';ctx.fillRect(x+3,y+4,9,8);
        ctx.fillStyle='#eff7f5';ctx.fillRect(x+2,y+10,11,5);ctx.fillRect(x+4,y+14,7,3);ctx.fillRect(x,y+24,14,3);ctx.fillRect(x+6,y+16,2,9);
        ctx.fillStyle='#d14554';ctx.fillRect(x+2,y,11,5);ctx.fillRect(x+9,y-2,4,4);
        ctx.fillStyle='#fff5e3';ctx.fillRect(x,y+3,15,3);ctx.fillRect(x+12,y-2,4,4);
        ctx.fillStyle='#384550';ctx.fillRect(x+4,y+7,2,2);ctx.fillRect(x+9,y+7,2,2);
        ctx.fillStyle='#87664d';ctx.fillRect(x+17,y+7,2,21);ctx.fillStyle='#e9d28a';ctx.fillRect(x+16,y+5,4,3);
      } else if(m.kind==='reindeer') {
        const step=Math.abs(m.vx)>1?Math.round(Math.sin(time*8)*2):0;
        ctx.fillStyle='#6c4936';for(const dx of [3,8,18,23])ctx.fillRect(x+dx,y+18,3,8+(dx%2?step:-step));
        ctx.fillStyle='#9d7050';ctx.fillRect(x+2,y+12,23,10);ctx.fillRect(x+19,y+6,7,12);
        ctx.fillStyle='#ceb08a';ctx.fillRect(x+21,y+6,9,6);ctx.fillStyle='#d84651';ctx.fillRect(x+28,y+9,3,3);
        ctx.fillStyle='#523d30';ctx.fillRect(x+20,y,2,7);ctx.fillRect(x+25,y-2,2,8);ctx.fillRect(x+17,y,5,2);ctx.fillRect(x+25,y,5,2);
        ctx.fillStyle='#243740';ctx.fillRect(x+24,y+7,2,2);ctx.fillStyle='#c4404e';ctx.fillRect(x+18,y+13,8,3);
      }
      if (G.graphics?.enabled) {
        G.mobArt.details(ctx,m.winterType?'winter':m.kind,m,x,y,time);
        ctx.restore();
      }
    }
    if(G.christmas.isWorld(s)) for(const {mob} of G.christmas.mobEntries(s)) {
      if(!mob.christmasGifts)continue;
      gift(ctx,Math.round(mob.x+mob.w-4-camera.x),Math.round(mob.y+mob.h-10-camera.y),10);
    }
  }
  // A bounded atlas of static tiles; doors, crops and animated blocks keep their
  // normal rendering path. Sprite darkness replaces per-tile canvas filters.
  const terrainMaterials = new Set([B.SNOW, B.DIRT, B.GRASS, B.STONE, B.BEDROCK,
    B.COAL_ORE, B.IRON_ORE, B.GOLD_ORE, B.DIAMOND_ORE, B.PLANK, B.SPRUCE_WOOD,
    B.SPRUCE_LEAF, B.FESTIVE_LEAF, B.TREE_STAR, B.GIFT, B.ICE, B.HAY_BALE,
    B.SNOWMAN_BODY, B.SNOWMAN_HEAD, B.BERRY_BUSH, B.BERRY_BUSH_RIPE]);
  const terrainSprites = new Map();
  function drawTerrainBlock(ctx, id, x, y, shaded) {
    if (!terrainMaterials.has(id)) return false;
    const key = (G.graphics?.enabled ? 100000 : 0) + id * 2 + (shaded ? 1 : 0);
    let sprite = terrainSprites.get(key);
    if (!sprite) {
      sprite = document.createElement('canvas');
      sprite.width = sprite.height = G.constants.TILE;
      const tileCtx = sprite.getContext('2d');
      if (!tileCtx) return false;
      G.worldRenderer.drawBlock(tileCtx, id, 0, 0);
      if (shaded) {
        tileCtx.globalCompositeOperation = 'source-atop';
        tileCtx.fillStyle = 'rgba(0,0,0,0.35)';
        tileCtx.fillRect(0, 0, G.constants.TILE, G.constants.TILE);
      }
      terrainSprites.set(key, sprite);
    }
    ctx.drawImage(sprite, x, y);
    return true;
  }
  G.christmasRenderer={drawBlock,draw,drawTerrainBlock};
})();
