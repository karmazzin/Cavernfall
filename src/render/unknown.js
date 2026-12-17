(() => {
  const G=window.MC2D, B=G.blocks.BLOCK, T=G.constants.TILE;
  const fadeDepth=10;
  // Count intervening walls, leaving the first exposed face fully lit.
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

  // Sample the shortest distance to open sky, including sideways at cliffs.
  // Nearby columns share samples, so a change of height cannot cast a stripe.
  function surfaceDistance(surface,x,y) {
    let best=fadeDepth*fadeDepth;
    for(let i=Math.max(0,x-fadeDepth);i<=Math.min(surface.length-1,x+fadeDepth);i++) {
      const dx=Math.abs(i-x),dy=Math.max(0,y-surface[i]-1);
      best=Math.min(best,dx*dx+dy*dy);
    }
    return Math.sqrt(best);
  }

  function dimming(surface,x,y,walls) {
    if(!walls || y<=surface[x]) return 0;
    return surfaceDistance(surface,x,y)/fadeDepth * Math.min(1,walls/3);
  }

  // Draw only a translucent shadow. Never replace the underlying terrain.
  let fadeCanvas;
  function draw(ctx,s,camera,view) {
    if(s.activeDimension!=='overworld') return;
    const p=s.player, px=Math.floor((p.x+p.w/2)/T), py=Math.floor((p.y+5)/T);
    const left=Math.floor(camera.x/T)-1,top=Math.floor(camera.y/T)-1;
    const w=Math.ceil(view.width/T)+3,h=Math.ceil(view.height/T)+3;
    const walls=new Uint8Array(w*h);
    const index=(x,y)=>(y-top)*w+x-left;
    const opaque=(x,y)=>walls[index(x,y)];
    for(let y=top;y<top+h;y++) for(let x=left;x<left+w;x++) {
      if(y<0) continue;
      const id=G.world.getBlock(s,x,y,1);
      walls[index(x,y)]=id===B.DOOR?!s.doors?.[x+','+y]?.open:G.world.blockSolid(id);
    }
    let fade;
    for(let y=top;y<top+h;y++) for(let x=left;x<left+w;x++) {
      if(!s.world[y] || x<0 || x>=s.world[y].length || y<=s.surfaceAt[x]) continue;
      const alpha=dimming(s.surfaceAt,x,y,trace(px,py,x,y,opaque));
      if(!alpha) continue;
      if(!fade) {
        fadeCanvas ||= document.createElement('canvas');
        if(fadeCanvas.width!==w) fadeCanvas.width=w;
        if(fadeCanvas.height!==h) fadeCanvas.height=h;
        fade=fadeCanvas.getContext('2d');
        fade.clearRect(0,0,w,h);
        fade.fillStyle='#000';
      }
      fade.globalAlpha=alpha;
      fade.fillRect(x-left,y-top,1,1);
    }
    if(fade) {
      ctx.save();
      ctx.imageSmoothingEnabled=true;
      ctx.drawImage(fadeCanvas,left*T-camera.x,top*T-camera.y,w*T,h*T);
      ctx.restore();
    }
  }
  // Rear masonry belongs to the structure, behind breakable foreground blocks.
  function masonry(ctx,s,camera,x0,y0,x1,y1) {
    for(const d of s.undergroundSites?.dungeons||[]) {
      if(d.right<x0 || d.left>x1 || d.top>y1 || d.bottom<y0) continue;
      for(const cell of d.cells) {
        if(cell.x+6<x0 || cell.x-5>x1 || cell.y+1<y0 || cell.y-5>y1) continue;
        for(let y=cell.y-5;y<=cell.y+1;y++) for(let x=cell.x-5;x<=cell.x+6;x++) {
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

  G.unknown={surfaceDistance,dimming,draw,trace,masonry};
})();
