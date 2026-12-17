(() => {
  const G=window.MC2D, B=G.blocks.BLOCK, T=G.constants.TILE;
  const masks=new WeakMap();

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

  // Preserve the actual sky (including weather tint) where an intervening
  // hill hides an outdoor sprite. Never copy the terrain or actors into it.
  let sky;
  function captureSky(canvas,s) {
    if(s.activeDimension!=='overworld') return;
    const px=Math.floor((s.player.x+s.player.w/2)/T);
    if(Math.floor((s.player.y+5)/T)>=s.surfaceAt[px]) return;
    sky ||= document.createElement('canvas');
    if(sky.width!==canvas.width || sky.height!==canvas.height) {
      sky.width=canvas.width; sky.height=canvas.height;
    }
    sky.getContext('2d').drawImage(canvas,0,0);
  }

  function draw(ctx,s,camera,view) {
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
    const outside=s.activeDimension==='overworld' && py<s.surfaceAt[px];
    const houses=[];
    for(const v of s.humanSettlements?.villages||[]) for(const house of v.houses||[]) {
      if(house.x1<left || house.x0>=left+w || house.groundY<top || house.groundY-10>=top+h) continue;
      if(outside && Math.abs(house.x-px)<30) houses.push(house);
    }
    for(let y=top;y<top+h;y++) for(let x=left;x<left+w;x++) {
      if(y<s.surfaceAt[x] && houses.some(h=>x>=h.x0-1 && x<=h.x1+1 && y>=h.groundY-10)) continue;

      const d=trace(px,py,x,y,opaque);
      if(!d || (x===px && y===py+1)) continue;
      shade[index(x,y)]=d;
      if(outside && y<s.surfaceAt[x] && sky) {
        const u=x*T-camera.x,v=y*T-camera.y,z=G.constants.VIEW_ZOOM;
        ctx.drawImage(sky,u*z,v*z,T*z,T*z,u,v,T,T);
        continue;
      }
      ctx.fillStyle=['','#303039','#191b27','#070913'][d];
      ctx.fillRect(x*T-camera.x-.25,y*T-camera.y-.25,T+.5,T+.5);
    }
    for(const house of houses) {
      const {x0,x1,groundY:g}=house;
      if(x1<left || x0>=left+w || g<top || g-5>=top+h) continue;
      if(px>x0 && px<x1 && py<g && py>=g-5) continue;
      for(let x=x0+1;x<x1;x++) for(let y=g-9;y<g;y++) {
        if(y<g-4 && ![B.CHEST,B.LADDER].includes(s.world[y]?.[x])) continue;
        if(s.world[g]?.[x]===B.AIR) continue;
        const i=index(x,y);
        if(x<left || x>=left+w || y<top || y>=top+h) continue;
        // A front window looks into the room from the street.
        if(Math.abs(x-house.x)===2 && y===g-3) {
          const u=x*T-camera.x,v=y*T-camera.y;
          ctx.fillStyle='#b9e8ef52';ctx.fillRect(u,v,T,T);
          ctx.fillStyle='#603e26';ctx.fillRect(u+7,v,2,T);ctx.fillRect(u,v+7,T,2);
          continue;
        }
        shade[i]=3;
        const u=x*T-camera.x,v=y*T-camera.y;
        G.worldRenderer.drawBlock(ctx,x===house.x?B.WOOD:B.PLANK,u,v);
        if(y===g-4 || y===g-1) {
          ctx.fillStyle='#291a195c';ctx.fillRect(u,v,T,T);
        }
      }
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
        if(s.world[c.y+1][c.x]!==B.PLANK || s.world[c.y][c.x]!==B.AIR) continue;
        const x=c.x*T-camera.x,y=c.y*T-camera.y;
        ctx.fillStyle='#282534';ctx.fillRect(x-4,y,25,11);
        ctx.fillStyle='#72808b';ctx.fillRect(x-2,y+2,21,8);
        ctx.fillStyle='#afbbc0';ctx.fillRect(x-5,y,27,2);
        for(const dx of [-1,12]) {
          ctx.fillStyle='#24232d';ctx.fillRect(x+dx,y+10,6,6);
          ctx.fillStyle='#afbbc0';ctx.fillRect(x+dx+2,y+12,2,2);
        }
      }
    }
  }
  G.unknown={draw,visible,trace,mineDetails,masonry,captureSky};
})();
