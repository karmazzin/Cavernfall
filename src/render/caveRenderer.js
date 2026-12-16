(() => {
  const G=window.MC2D,B=G.blocks.BLOCK;
  function spike(ctx,id,x,y,startWidth=12,endWidth=2) {
    if (G.graphics?.enabled) {
      const image=G.graphics.sprite(`spike:${id}:${startWidth}:${endWidth}`,16,16,
        c=>paintSpike(c,id,0,0,startWidth,endWidth));
      ctx.drawImage(image,x,y);
      return;
    }
    paintSpike(ctx,id,x,y,startWidth,endWidth);
  }
  function paintSpike(ctx,id,x,y,startWidth,endWidth) {
    const ice=id===B.ICICLE,up=id===B.STALAGMITE;
    for(let row=0;row<16;row++) {
      const t=row/15,w=Math.round(startWidth*(1-t)+endWidth*t),yy=y+(up?15-row:row),xx=x+Math.floor((16-w)/2);
      if(G.graphics?.enabled) {
        ctx.fillStyle=ice?'#427cad':'#745046';ctx.fillRect(xx,yy,w,1);
        ctx.fillStyle=ice?'#78cfe3':'#bc8660';ctx.fillRect(xx+1,yy,Math.max(1,w-3),1);
        ctx.fillStyle=ice?'#d4ffff':'#efd19a';ctx.fillRect(xx+1,yy,w>6?2:1,1);
        if(w>=6 && row%5<2) {ctx.fillStyle=ice?'#5396b6':'#98624b';ctx.fillRect(xx+3,yy,2,1);}
        continue;
      }
      ctx.fillStyle=ice?'#70afc7':'#79634f';ctx.fillRect(xx,yy,w,1);
      ctx.fillStyle=ice?'#b8e8f2':'#b69b7b';ctx.fillRect(xx+1,yy,Math.max(1,w-3),1);
      ctx.fillStyle=ice?'#effcff':'#d0b99a';if(w>4)ctx.fillRect(xx+2,yy,1,1);
    }
  }
  function drawFormation(ctx,s,id,tx,ty,x,y) {
    if(!G.caveFeatures.spikes.has(id))return false;
    const dir=id===B.STALAGMITE?-1:1,layer=G.layers.at(s,tx,ty);
    let ahead=0,behind=0;
    while(ahead<12&&G.world.getBlock(s,tx,ty+dir*(ahead+1),layer)===id)ahead++;
    while(behind<12&&G.world.getBlock(s,tx,ty-dir*(behind+1),layer)===id)behind++;
    const opposite=id===B.STALACTITE?B.STALAGMITE:id===B.STALAGMITE?B.STALACTITE:null;
    const joined=opposite!=null&&G.world.getBlock(s,tx,ty+dir*(ahead+1),layer)===opposite;
    if(joined)spike(ctx,id,x,y,10,10);
    else {
      const count=ahead+behind+1;
      spike(ctx,id,x,y,2+12*(ahead+1)/count,2+12*ahead/count);
    }
    return true;
  }
  function drawBlock(ctx,id,x,y) {
    if(G.caveFeatures.spikes.has(id)){spike(ctx,id,x,y);return true;}
    if(id===B.PACKED_ICE) {
      ctx.fillStyle='#659fc5';ctx.fillRect(x,y,16,16);
      ctx.fillStyle='#8ec7e1';ctx.fillRect(x+1,y+1,14,2);ctx.fillRect(x+1,y+3,2,11);
      ctx.fillStyle='#487da9';ctx.fillRect(x+5,y+7,9,2);ctx.fillRect(x+12,y+9,2,6);
      ctx.fillStyle='#c5eff7';ctx.fillRect(x+4,y+3,2,3);ctx.fillRect(x+6,y+6,3,1);ctx.fillRect(x+8,y+10,2,3);
    } else if(id===B.MOSSY_STONE) {
      ctx.fillStyle='#698353';ctx.fillRect(x,y,16,16);
      ctx.fillStyle='#455c43';ctx.fillRect(x+1,y+7,13,2);ctx.fillRect(x+6,y+8,2,7);
      ctx.fillStyle='#849b60';ctx.fillRect(x+1,y+1,7,4);ctx.fillRect(x+9,y+10,5,3);
      ctx.fillStyle='#a1b572';ctx.fillRect(x+2,y+1,4,2);ctx.fillRect(x+10,y+10,3,1);
    } else if(id===B.SILTY_STONE) {
      ctx.fillStyle='#465951';ctx.fillRect(x,y,16,16);
      ctx.fillStyle='#2c403d';ctx.fillRect(x,y+5,11,2);ctx.fillRect(x+5,y+12,11,2);
      ctx.fillStyle='#64776b';ctx.fillRect(x+1,y+1,9,2);ctx.fillRect(x+7,y+8,7,2);
      ctx.fillStyle='#8b9580';ctx.fillRect(x+2,y+2,2,1);ctx.fillRect(x+10,y+9,2,1);
    } else if(id===B.LIMESTONE) {
      ctx.fillStyle='#b9b4a0';ctx.fillRect(x,y,16,16);
      ctx.fillStyle='#d2cdb9';ctx.fillRect(x+1,y+1,12,3);ctx.fillRect(x+2,y+9,9,2);
      ctx.fillStyle='#969381';ctx.fillRect(x+9,y+6,6,1);ctx.fillRect(x+2,y+14,7,1);
    } else if(id===B.SUSPICIOUS_SAND) {
      ctx.fillStyle='#d4b77d';ctx.fillRect(x,y,16,16);
      ctx.fillStyle='#a38759';for(const [dx,dy,w]of [[2,3,3],[10,2,2],[6,7,4],[1,12,2],[11,11,3]])ctx.fillRect(x+dx,y+dy,w,2);
      ctx.fillStyle='#f0d7a1';ctx.fillRect(x+3,y+2,2,1);ctx.fillRect(x+8,y+12,2,2);
    } else if(id===B.ALTAR) {
      ctx.fillStyle='#45544f';ctx.fillRect(x,y,16,16);
      ctx.fillStyle='#88988b';ctx.fillRect(x,y,16,4);ctx.fillStyle='#64786b';ctx.fillRect(x+2,y+5,12,9);
      ctx.fillStyle='#b4bfa5';ctx.fillRect(x+7,y+6,2,6);ctx.fillRect(x+5,y+8,6,2);
      ctx.fillStyle='#344b40';ctx.fillRect(x+1,y+14,14,2);
    } else return false;
    return true;
  }
  function drawOre(ctx,s,id,tx,ty,x,y) {
    const color = {[B.COAL_ORE]:'#1e1e1e',[B.IRON_ORE]:'#c98f5a',[B.GOLD_ORE]:'#d1b54a',[B.DIAMOND_ORE]:'#64d9ec'}[id];
    if(!color || G.layers.at(s,tx,ty)!==1 || s.activeDimension!=='overworld')return false;
    const material=G.biomeCaves.materialAt(s,tx,ty);
    if(material===B.STONE)return false;
    G.worldRenderer.drawBlock(ctx,material,x,y);
    ctx.fillStyle=color;
    ctx.fillRect(x+3,y+3,3,3);ctx.fillRect(x+9,y+4,4,3);ctx.fillRect(x+7,y+10,3,3);
    if(G.graphics?.enabled) {
      ctx.fillStyle='#fffcbb88';
      ctx.fillRect(x+3,y+3,2,1);ctx.fillRect(x+9,y+4,3,1);ctx.fillRect(x+7,y+10,2,1);
    }
    return true;
  }
  G.caveRenderer={drawBlock,drawFormation,drawOre};
})();
