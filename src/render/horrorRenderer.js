(() => {
  const G=window.MC2D;
  function draw(ctx,s,camera) {
    for(const m of s.horrorMobs||[]) {
      const x=Math.round(m.x-camera.x),y=Math.round(m.y-camera.y);
      if(m.hp<=0||x < -80 || x > 2200 || y < -100 || y > 1600)continue;
      ctx.save();
      G.graphics?.pose(ctx,m,camera,s.horror?.time || 0);
      if(m.kind==='bat') {
        const wing=Math.sin((s.horror?.time||0)*20+m.phase)*5;
        ctx.fillStyle='#241d32';ctx.fillRect(x+4,y+2,5,5);
        ctx.beginPath();ctx.moveTo(x+5,y+3);ctx.lineTo(x-7,y-3+wing);ctx.lineTo(x-4,y+6);ctx.lineTo(x+5,y+5);ctx.fill();
        ctx.beginPath();ctx.moveTo(x+8,y+3);ctx.lineTo(x+19,y-3+wing);ctx.lineTo(x+16,y+6);ctx.lineTo(x+8,y+5);ctx.fill();
        ctx.fillStyle='#de9c59';ctx.fillRect(x+5,y+3,1,1);ctx.fillRect(x+8,y+3,1,1);
      } else if(m.kind==='skeleton') {
        ctx.fillStyle='#d9d8c3';ctx.fillRect(x+2,y,9,8);ctx.fillRect(x+5,y+8,3,10);
        for(let k=0;k<3;k++)ctx.fillRect(x+2,y+9+k*3,9,1);
        ctx.fillRect(x+2,y+18,3,6);ctx.fillRect(x+8,y+18,3,6);
        ctx.fillRect(x-1,y+10,3,8);ctx.fillRect(x+11,y+10,2,7);
        ctx.fillStyle='#202b32';ctx.fillRect(x+3,y+2,2,3);ctx.fillRect(x+8,y+2,2,3);ctx.fillRect(x+5,y+6,3,1);
        ctx.strokeStyle='#a57a45';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x+(m.dir>0?15:-3),y+12,7,-1.4,1.4);ctx.stroke();
      } else {
        ctx.fillStyle='#523266';ctx.fillRect(x+1,y+8,11,14);ctx.fillRect(x-2,y+20,16,3);
        ctx.fillStyle='#91a278';ctx.fillRect(x+2,y,9,9);ctx.fillRect(x+(m.dir>0?10:-2),y+5,4,3);
        ctx.fillStyle='#181223';ctx.fillRect(x-2,y-2,17,3);
        ctx.beginPath();ctx.moveTo(x+1,y-2);ctx.lineTo(x+6,y-13);ctx.lineTo(x+11,y-2);ctx.fill();
        ctx.fillStyle='#c58432';ctx.fillRect(x+1,y-4,10,2);
        ctx.fillStyle='#daee92';ctx.fillRect(x+4,y+3,2,2);ctx.fillRect(x+8,y+3,2,2);
        ctx.fillStyle='#ad64d5';ctx.fillRect(x+(m.dir>0?13:-5),y+13,4,5);
      }
      if(G.graphics?.enabled) G.mobArt.details(ctx,m.kind,m,x,y,s.horror?.time);
      ctx.restore();
    }
    for(const shot of s.horrorShots||[]) {
      ctx.save();ctx.translate(shot.x-camera.x,shot.y-camera.y);
      if(shot.kind==='potion') {ctx.fillStyle='#ca79ef';ctx.fillRect(-3,-3,6,7);ctx.fillStyle='#e9d9ba';ctx.fillRect(-1,-5,2,2);}
      else {ctx.rotate(Math.atan2(shot.vy,shot.vx));ctx.fillStyle='#bba980';ctx.fillRect(-6,-1,11,2);ctx.fillStyle='#e6e5de';ctx.fillRect(3,-2,3,4);}
      ctx.restore();
    }
  }
  function mist(ctx,s,camera,width,height) {
    if(!G.horror.isWorld(s)||s.activeDimension!=='overworld')return;
    ctx.save();
    const t=s.horror?.time||0;
    ctx.fillStyle='rgba(96,126,121,0.055)';
    for(let i=0;i<6;i++) {
      const y=540+i*18-camera.y+Math.sin(t*.24+i)*8;
      ctx.fillRect(0,y,width,10);
    }
    ctx.restore();
  }
  function storm(ctx,canvas,s,camera) {
    const storm=s.horror?.storm;
    if(!G.horror.isWorld(s)||s.activeDimension!=='overworld'||!storm||storm.flash<=0)return;
    const T=G.constants.TILE;
    if(G.world.getLocationInfo(s,Math.floor(s.player.x/T),Math.floor(s.player.y/T)).inCave)return;
    const alpha=Math.min(1,storm.flash/.25),zoom=G.constants.VIEW_ZOOM;
    ctx.save();ctx.fillStyle=`rgba(184,199,239,${alpha*.18})`;ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.globalAlpha=alpha;ctx.strokeStyle='#dfd7ff';ctx.lineWidth=2*zoom;ctx.shadowBlur=14;ctx.shadowColor='#ad9aff';ctx.beginPath();
    for(const [i,point] of (storm.bolt||[]).entries()) {
      const x=(point[0]-camera.x)*zoom,y=(point[1]-camera.y)*zoom;
      if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    }
    ctx.stroke();ctx.restore();
  }
  function cracks(ctx,s,camera) {
    const T=G.constants.TILE;
    ctx.save();ctx.strokeStyle='rgba(20,12,20,.85)';ctx.lineWidth=1;
    for(const m of [...s.zombies,...s.spiders,...s.horrorMobs||[]]) {
      const d=m.horrorDig;if(!d)continue;
      const x=d.tx*T-camera.x,y=d.ty*T-camera.y,r=Math.min(1,d.elapsed/d.need);
      ctx.beginPath();ctx.moveTo(x+8,y);ctx.lineTo(x+5,y+T*r*.5);ctx.lineTo(x+11,y+T*r);ctx.stroke();
      if(r>.5){ctx.beginPath();ctx.moveTo(x+6,y+7);ctx.lineTo(x+T*r,y+4);ctx.stroke();}
    }
    ctx.restore();
  }
  G.horrorRenderer={draw,mist,storm,cracks};
})();
