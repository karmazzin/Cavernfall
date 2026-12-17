(() => {
  const G=window.MC2D, B=G.blocks.BLOCK, T=G.constants.TILE;
  const masks=new WeakMap();

  const soil=new Set([B.DIRT,B.GRASS,B.AUTUMN_GRASS,B.SNOW,B.STONE,B.SAND,
    B.SANDSTONE,B.MUD,B.MOSS,B.PODZOL,B.PACKED_ICE,B.LIMESTONE,B.MOSSY_STONE,B.SILTY_STONE]);
  const fadeDepth=10;
  // Keep the landscape continuous without revealing buried ore, rooms or mobs.
  function cover(s,x,y,depth) {
    const id=s.world[y][x];
    if(soil.has(id) || (depth===0 && [B.PATH,B.PLANK,B.WATER,B.ICE].includes(id))) return id;
    if(depth>=4) return G.biomeCaves.materialAt(s,x,y);
    return s.biomeAt[x]==='desert'?B.SAND:B.DIRT;
  }

  // Trace to tile centres. Only the exposed face is visible. Shade the next
  // layers with a neutral colour so buried ore never shows through the soil.
  function trace(x0,y0,x,y,opaque) {
    const n=Math.max(Math.abs(x-x0),Math.abs(y-y0));
    let depth=0;
    for(let i=1;i<n;i++) {
      const tx=Math.round(x0+(x-x0)*i/n),ty=Math.round(y0+(y-y0)*i/n);
      if(opaque(tx,ty)) {
        if(++depth===3) return 3;
      } else if(depth) return 3;
    }
    return depth && !opaque(x,y)?3:depth;
  }

  function draw(ctx,s,camera,view) {
    if(s.activeDimension!=='overworld') {
      masks.delete(s);
      return;
    }
    const p=s.player, px=Math.floor((p.x+p.w/2)/T), py=Math.floor((p.y+5)/T);
    const left=Math.floor(camera.x/T)-1,top=Math.floor(camera.y/T)-1;
    const w=Math.ceil(view.width/T)+3,h=Math.ceil(view.height/T)+3;
    const walls=new Uint8Array(w*h),shade=new Uint8Array(w*h);
    const index=(x,y)=>(y-top)*w+x-left;
    const opaque=(x,y)=>walls[index(x,y)];
    for(let y=top;y<top+h;y++) for(let x=left;x<left+w;x++) {
      if(y<0) continue;
      const id=G.world.getBlock(s,x,y,1);
      walls[index(x,y)]=id===B.DOOR?!s.doors?.[x+','+y]?.open:G.world.blockSolid(id);
    }
    const fades=new Map();
    for(let y=top;y<top+h;y++) for(let x=left;x<left+w;x++) {
      if(!s.world[y] || x<0 || x>=s.world[y].length || y<=s.surfaceAt[x]) continue;
      const d=trace(px,py,x,y,opaque);
      if(!d || (x===px && y===py+1)) continue;
      shade[index(x,y)]=d;
      const surface=s.surfaceAt[x],depth=y-surface;
      const u=x*T-camera.x,v=y*T-camera.y;
      // Use the local ground level, independent of horizontal distance to the player.
      // Snap mask edges to physical pixels to avoid seams at fractional zoom.
      const z=G.constants.VIEW_ZOOM;
      const x0=Math.round(u*z),y0=Math.round(v*z);
      const x1=Math.round((u+T)*z),y1=Math.round((v+T)*z);
      if(depth<fadeDepth) {
        ctx.save();
        ctx.setTransform(1,0,0,1,x0,y0);
        ctx.scale((x1-x0)/T,(y1-y0)/T);
        G.worldRenderer.drawBlock(ctx,cover(s,x,y,depth),0,0);
        ctx.restore();
        if(!fades.has(surface)) {
          const start=surface*T-camera.y;
          const fade=ctx.createLinearGradient(0,(start+T)*z,0,(start+fadeDepth*T)*z);
          fade.addColorStop(0,'rgba(7,9,19,0)');
          fade.addColorStop(.5,'rgba(7,9,19,.58)');
          fade.addColorStop(1,'#070913');
          fades.set(surface,fade);
        }
        ctx.fillStyle=fades.get(surface);
      } else {
        ctx.fillStyle=['','#303039','#191b27','#070913'][d];
      }
      ctx.save();
      ctx.resetTransform();
      ctx.fillRect(x0,y0,x1-x0,y1-y0);
      ctx.restore();
    }
    masks.set(s,{left,top,w,h,shade});
  }
  function visible(s,x,y) {
    const a=masks.get(s);
    if(!s.worldMeta.unknown || !a) return true;
    const i=Math.floor(x/T)-a.left,j=Math.floor(y/T)-a.top;
    return i>=0 && j>=0 && i<a.w && j<a.h && !a.shade[j*a.w+i];
  }
  // Rear masonry belongs to the structure, behind breakable foreground blocks.
  function masonry(ctx,s,camera,x0,y0,x1,y1) {
    for(const d of s.undergroundSites?.dungeons||[]) {
      if(d.right<x0 || d.left>x1 || d.top>y1 || d.bottom<y0) continue;
      for(let y=Math.max(y0,d.top);y<=Math.min(y1,d.bottom);y++) {
        for(let x=Math.max(x0,d.left);x<=Math.min(x1,d.right);x++) {
          const u=x*T-camera.x,v=y*T-camera.y;
          ctx.fillStyle='#283638';ctx.fillRect(u,v,T,T);
          for(let row=0;row<2;row++) {
            const z=v+row*8;
            for(let col=0;col<(row?2:1);col++) {
              const t=u+col*8,w=row?7:15;
              const k=(x*17+y*31+col*17+row*13)%5;
              ctx.fillStyle=['#455050','#394947','#414d48','#404c4d','#39494a'][k];
              ctx.fillRect(t,z,w,7);
              ctx.fillStyle='#65735d77';ctx.fillRect(t,z,w,1);
              if(!k) {
                ctx.fillStyle='#58663f';ctx.fillRect(t,z,5,2);ctx.fillRect(t+1,z+2,2,2);
              }
            }
          }
        }
      }
      for(const cell of d.cells) {
        const x=cell.x-3,y=cell.y-2;
        if(s.world[y][x]!==B.TORCH) continue;
        const u=(x+.5)*T-camera.x,v=(y+.4)*T-camera.y;
        const light=ctx.createRadialGradient(u,v,1,u,v,76);
        light.addColorStop(0,'#ffb74fa1');light.addColorStop(.4,'#ffac4544');light.addColorStop(1,'#ffad4500');
        ctx.fillStyle=light;ctx.fillRect(u-76,v-76,152,152);
      }
    }
  }

  function mineDetails(ctx,s,camera) {
    for(const m of s.undergroundSites?.mines||[]) {
      for(const b of m.bridges) {
        const x=b.x*T-camera.x,y=b.y*T-camera.y;
        ctx.fillStyle='#b48b55';
        for(let i=0;i<13;i++) {
          if(s.world[b.y][b.x+i]!==B.PLANK) continue;
          const h=21+Math.round(15*((i-6)/6)**2);
          ctx.fillRect(x+i*T+6,y-h,3,h);
          for(let j=0;j<T;j++) ctx.fillRect(x+i*T+j,y-21-Math.round(15*((i+j/T-6.5)/6.5)**2),1,3);
        }
      }
      for(const c of m.carts) {
        if(s.world[c.y+1][c.x]!==B.PLANK || ![B.AIR,B.PILLAR].includes(s.world[c.y][c.x])) continue;
        const x=Math.round(c.x*T-camera.x),y=Math.round(c.y*T-camera.y);
        if(x < -40 || x > ctx.canvas.width+40 || y < -40 || y > ctx.canvas.height+40) continue;
        const r=(color,u,v,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x+u,y+v,w,h);};
        r('#261e24',-10,13,36,3);
        for(const u of [-5,11]) {
          r('#1a1b24',u,7,9,9);r('#949da2',u+1,8,7,7);
          r('#353e49',u+2,9,5,5);r('#e0b26e',u+3,10,3,3);
        }
        r('#242635',-7,-6,30,15);
        r('#536373',-5,-4,26,10);
        r('#8496a0',-4,-3,24,5);
        for(const u of [-4,6,17]) {
          r('#384354',u,-4,3,11);r('#ffcd75',u+1,-2,1,2);
        }
        for(const [u,v] of [[-5,-10],[2,-13],[10,-10],[15,-9]]) {
          r('#232633',u,v,7,6);r('#535664',u+1,v,4,2);
        }
        r('#2a2932',-9,-7,34,4);r('#ced8dd',-8,-7,32,2);
      }
    }
  }
  G.unknown={cover,draw,visible,trace,mineDetails,masonry};
})();
