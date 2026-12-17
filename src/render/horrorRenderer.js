(() => {
  const G=window.MC2D;
  function draw(ctx,s,camera) {
    for(const m of s.horrorMobs||[]) {
      const x=Math.round(m.x-camera.x),y=Math.round(m.y-camera.y);
      if(m.hp<=0||x < -80 || x > 2200 || y < -100 || y > 1600)continue;
      ctx.save();
      const time=s.horror?.time || s.undergroundSites?.time || 0;
      G.graphics?.pose(ctx,m,camera,time);
      ctx.translate(x+(m.dir<0?12:0),y);
      if(m.dir<0)ctx.scale(-1,1);
      const r=(c,u,v,w=1,h=1)=>{ctx.fillStyle=c;ctx.fillRect(u,v,w,h);};
      const ink='#282235',bone='#ece4c9',shade='#a69d90';
      if(m.kind==='bat') {
        const flap=Math.round(Math.sin(time*17+m.phase)*4);
        for(const d of [-1,1]) {
          for(let i=0;i<5;i++) {
            const u=5+d*(3+2*i),v=2-i+Math.round(flap*i/4);
            r(ink,u,v,2,6-i%2-i*.5);r('#8f5c50',u,v+1,2,3-i%2);
            r('#c49368',u,v,2);
          }
        }
        r('#492d31',3,-2,2,5);r('#492d31',8,-2,2,5);
        r('#764536',3,1,7,5);r('#c98c5d',5,4,4,3);
        r('#ffe0a2',4,2);r('#ffe0a2',8,2);
      } else if(m.kind==='skeleton') {
        r(ink,1,0,11,8);r(shade,2,0,10,7);r(bone,3,0,9,6);r('#fff5df',4,0,7);
        r(ink,5,2,2,2);r(ink,10,2,2,2);r(ink,8,4);
        for(let i=5;i<12;i+=2)r(bone,i,6,1,2);
        r(shade,5,8,2,11);
        for(let i=0;i<3;i++){r(bone,2,9+i*3,9);r(shade,2,10+i*3,2);r(shade,9,10+i*3,2);}
        r(bone,3,17,7,2);
        for(const u of [3,8]){r(shade,u,19,2,5);r(bone,u,19,1,4);r(bone,u,23,3);}
        r(shade,0,9,2,7);r(bone,1,9,1,6);r(bone,10,10,6,2);
        for(let i=-6;i<=6;i++){r('#e6c690',14,12+i);r('#a66336',18-Math.round(i*i/9),12+i,2);}
        r('#f7d99a',11,12,10);r(shade,20,11,2,3);
      } else {
        r(ink,0,8,12,15);r('#583771',1,9,10,13);r('#85539a',2,9,3,12);
        r('#362d55',-2,20,16,4);r('#dbac59',-1,21,14);
        r('#b682b5',6,10,2,10);r('#473248',0,14,12,2);r('#efbd5a',5,14,3,2);
        r('#789972',2,0,10,9);r('#a7be84',4,1,8,6);
        r(ink,5,3,2);r(ink,10,3,2);r('#ac9466',8,4,6,3);r('#766848',9,7,4);
        r('#34233f',-3,-2,19,3);r('#623d76',0,-6,12,4);r('#583469',2,-10,8,4);
        r('#392843',3,-13,5,4);r('#392843',-1,-12,5,2);r('#292239',1,-5,10,2);
        r('#ffbc4c',5,-6,3,3);r('#794993',6,-5);
        r('#9660a3',9,10,5,5);r('#9bb77a',12,13,3,2);
        r('#d4faff',14,10,3,4);r('#b9daef',13,13,5,5);r('#46aaa1',14,14,3,3);
        r('#f3e7ae',14,10,3);r('#fff',14,14);
      }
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
