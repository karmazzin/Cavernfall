(() => {
  const G = window.MC2D, {TILE:T} = G.constants, B = G.blocks.BLOCK;
  const runtime = new WeakMap();
  const isAmbient = e => e.kind === 'gull' || e.kind === 'bird' || e.kind === 'butterfly';
  const enabled = s => (!s.activeDimension || s.activeDimension === 'overworld') && !G.horror?.isWorld(s) && !G.christmas?.isWorld(s);
  const flowerAt = (s,x,y) => G.blocks.FLOWERS.has(G.world.getBlock(s,x,y,1));
  const night = s => G.dayCycle.phaseInfo(s).phase === 'night';
  function create(kind,x,y) {
    return {kind,x,y,homeX:x,homeY:y,w:kind==='bird'?10:6,h:kind==='bird'?7:5,hp:6,maxHp:6,vx:0,vy:0,dir:1,age:0,layer:1,origin:'natural',behavior:kind==='bird'?'perched':'flying',timer:3+Math.random()*5,tone:Math.floor(Math.random()*3)};
  }
  function decorate(s,minX=0) {
    if(!enabled(s))return;
    for(let x=Math.max(2,minX);x<s.biomeAt.length-2;x++) {
      if(s.biomeAt[x]!=='plains')continue;
      // Flower patches have gaps between them; individual flowers remain sparse.
      const patch=Math.sin(x*.047)+Math.sin(x*.113);
      if(patch<.25 || x%3!==0)continue;
      const y=s.surfaceAt[x]-1;
      if(G.world.getBlock(s,x,y)!==B.AIR || G.world.getBlock(s,x,y+1)!==B.GRASS)continue;
      const flowers=[B.DAISY,B.POPPY,B.CORNFLOWER];
      G.world.setBlock(s,x,y,flowers[Math.floor(x/3)%3]);
    }
  }
  function clear(s,e,x,y) {
    if(x<0||y<0||x+e.w>s.world[0].length*T||y+e.h>s.world.length*T)return false;
    for(let tx=Math.floor(x/T);tx<=Math.floor((x+e.w-1)/T);tx++)for(let ty=Math.floor(y/T);ty<=Math.floor((y+e.h-1)/T);ty++) {
      const id=G.world.getBlock(s,tx,ty,1);
      if(G.world.blockSolid(id)||G.world.liquid(id))return false;
    }
    return true;
  }
  function perch(s,x) {
    if(s.biomeAt[x]!=='forest')return null;
    for(let y=Math.max(1,s.surfaceAt[x]-24);y<s.surfaceAt[x]-2;y++) {
      if(G.world.getBlock(s,x,y,1)!==B.LEAF)continue;
      const spot={x:x*T+3,y:y*T-7,w:10,h:7};
      if(clear(s,spot,spot.x,spot.y))return spot;
    }
    return null;
  }
  function flowersNear(s,x,y,radius=6) {
    const out=[],tx=Math.floor(x/T),ty=Math.floor(y/T);
    for(let xx=Math.max(0,tx-radius);xx<=Math.min(s.biomeAt.length-1,tx+radius);xx++)for(let yy=Math.max(0,ty-radius);yy<=Math.min(s.world.length-1,ty+radius);yy++)
      if(flowerAt(s,xx,yy))out.push({tx:xx,ty:yy});
    return out;
  }
  function addButterfly(s,tx,ty) {
    if(!flowerAt(s,tx,ty)||s.wildlife.filter(e=>e.hp>0&&isAmbient(e)).length>=140)return;
    if(s.wildlife.some(e=>e.hp>0&&e.kind==='butterfly'&&Math.hypot(e.x-tx*T,e.y-ty*T)<80))return;
    const e=create('butterfly',tx*T+5,ty*T-8);e.flowerX=tx;e.flowerY=ty;
    if(clear(s,e,e.x,e.y))s.wildlife.push(e);
  }
  function prepare(s,dt=0) {
    if(!enabled(s)||(s._interactionLayer||1)!==1||s.player.x<0||s.player.y<0)return;
    s.wildlife ||= [];
    let data=runtime.get(s.world);
    if(!data) {data={timer:0};runtime.set(s.world,data);}
    data.timer-=dt;
    if(data.timer>0)return;
    data.timer=4;
    // Stream ambient life around the player rather than spending a global cap
    // on the western end of a large world. Pets and other wildlife are untouched.
    for(const e of s.wildlife)if(isAmbient(e)&&e.kind!=='gull'&&!e.summoned&&Math.abs(e.x-s.player.x)>T*75)e.hp=0;
    for(const f of flowersNear(s,s.player.x,s.player.y,22))addButterfly(s,f.tx,f.ty);
    const center=Math.floor(s.player.x/T);
    for(let x=Math.max(2,center-45);x<Math.min(s.biomeAt.length-2,center+45);x++) {
      const spot=perch(s,x);
      if(!spot || s.wildlife.some(e=>e.hp>0&&e.kind==='bird'&&Math.hypot(e.x-spot.x,e.y-spot.y)<T*20))continue;
      s.wildlife.push(create('bird',spot.x,spot.y));
    }
  }
  function move(s,e,tx,ty,dt,speed) {
    const dx=tx-e.x,dy=ty-e.y,d=Math.hypot(dx,dy);
    const travel=Math.min(d,speed*Math.min(dt,1));
    e.vx=d?dx/d*speed:0;e.vy=d?dy/d*speed:0;
    if(dx)e.dir=Math.sign(dx);
    const steps=Math.max(1,Math.ceil(travel/3));
    for(let i=0;i<steps;i++) {
      const x=e.x+(d?dx/d*travel/steps:0),y=e.y+(d?dy/d*travel/steps:0);
      if(clear(s,e,x,y)){e.x=x;e.y=y;}
      else if(clear(s,e,e.x,e.y-3)){e.y-=3;}
      else {e.vx=e.vy=0;break;}
    }
  }
  function updateEntity(s,e,dt) {
    if(!isAmbient(e))return false;
    e.timer-=dt;
    const visible=(s.player.layer||1)===(e.layer||1);
    const afraid=visible&&Math.hypot(s.player.x-e.x,s.player.y-e.y)<65;
    if(e.kind==='butterfly') {
      if(!flowerAt(s,e.flowerX,e.flowerY)) {
        const replacement=flowersNear(s,e.x,e.y)[0];
        if(!replacement){if(e.summoned){e.y=e.homeY+Math.sin(e.age*3)*4;return true;}e.hp=0;return true;}
        e.flowerX=replacement.tx;e.flowerY=replacement.ty;
      }
      if(e.timer<=0) {
        const flowers=flowersNear(s,e.x,e.y);
        if(flowers.length){const f=flowers[Math.floor(Math.random()*flowers.length)];e.flowerX=f.tx;e.flowerY=f.ty;}
        e.timer=3+Math.random()*4;
      }
      const resting=night(s)||(!afraid&&e.timer<1.5);
      e.behavior=resting?'resting':'flying';
      const tx=e.flowerX*T+5+(resting?0:Math.sin(e.age*1.7+e.tone)*13);
      const ty=e.flowerY*T+(resting?0:-12+Math.sin(e.age*2.3)*7)-(afraid?16:0);
      move(s,e,tx,ty,dt,resting?18:30);
      return true;
    }
    const supported=G.world.getBlock(s,Math.floor((e.x+e.w/2)/T),Math.floor((e.y+e.h)/T),1)===(e.kind==='gull'?B.SAND:B.LEAF);
    if(e.behavior==='perched'&&(!supported||afraid||(!night(s)&&e.timer<=0))) {
      e.behavior='flying';e.timer=2+Math.random()*2;
      const dir=afraid?(e.x>=s.player.x?1:-1):(Math.random()<.5?-1:1);
      e.targetX=Math.max(0,Math.min((s.world[0].length-1)*T,e.x+dir*T*7));
      e.targetY=Math.max(1,e.y-T*2);
    }
    if(e.behavior==='perched'){e.vx=e.vy=0;return true;}
    if(e.timer<=0) {
      let best=null,bestDistance=Infinity;
      for(let dx=-18;dx<=18;dx++) {
        const spot=e.kind==="gull"?null:perch(s,Math.floor(e.x/T)+dx);if(!spot)continue;
        if(visible&&Math.hypot(spot.x-s.player.x,spot.y-s.player.y)<90)continue;
        const d=Math.hypot(spot.x-e.x,spot.y-e.y);
        if(d<bestDistance){best=spot;bestDistance=d;}
      }
      if(best){e.targetX=best.x;e.targetY=best.y;e.landing=true;}
      else {e.targetX=e.homeX;e.targetY=e.homeY;e.landing=true;}
      e.timer=2;
    }
    move(s,e,e.targetX??e.homeX,e.targetY??e.homeY,dt,75);
    if(e.landing&&Math.hypot(e.x-e.targetX,e.y-e.targetY)<2) {
      const at=G.world.getBlock(s,Math.floor((e.targetX+e.w/2)/T),Math.floor((e.targetY+e.h)/T),1);
      if(at===(e.kind==="gull"?B.SAND:B.LEAF)&&!afraid){e.x=e.targetX;e.y=e.targetY;e.behavior='perched';e.timer=5+Math.random()*9;e.landing=false;}
    }
    return true;
  }
  function drawEntity(ctx,s,e,camera) {
    if(!isAmbient(e))return false;
    const x=Math.round(e.x-(camera.x||0)),y=Math.round(e.y-(camera.y||0));
    if(x< -20||y< -20||x>(ctx.canvas?.width||2400)+20||y>(ctx.canvas?.height||1600)+20)return true;
    if(e.kind==='butterfly') {
      const wing=e.behavior==='resting'?1:Math.sin(e.age*18)>0?4:2;
      ctx.fillStyle=['#ecc86b','#91b8ed','#ed9ba8'][e.tone||0];
      ctx.fillRect(x+2-wing,y,wing,4);ctx.fillRect(x+3,y,wing,4);
      ctx.fillStyle='#fff0c4';ctx.fillRect(x+2-wing,y,1,2);ctx.fillRect(x+wing+2,y,1,2);
      ctx.fillStyle='#655343';ctx.fillRect(x+2,y,1,5);
    } else {
      const head=e.dir>0?7:0;
      ctx.fillStyle=e.kind==='gull'?'#f8faff':['#638cab','#aa8058','#6f9270'][e.tone||0];ctx.fillRect(x+2,y+2,6,4);ctx.fillRect(x+head,y,4,4);
      ctx.fillStyle=e.kind==='gull'?'#dde5ef':'#dac49b';ctx.fillRect(x+2,y+5,6,2);
      ctx.fillStyle=e.kind==='gull'?'#8998aa':'#405b69';ctx.fillRect(x+(e.dir>0?0:8),y+3,3,2);
      const flap=e.behavior==='flying'?(Math.sin(e.age*22)>0?-3:3):2;ctx.fillRect(x+3,y+flap,4,3);
      ctx.fillStyle='#e6b05d';ctx.fillRect(x+(e.dir>0?11:-2),y+2,2,1);
      ctx.fillStyle='#1b292c';ctx.fillRect(x+head+(e.dir>0?2:1),y+1,1,1);
    }
    if(G.graphics?.enabled) G.mobArt.details(ctx,e.kind,e,x,y,e.age);
    return true;
  }
  G.ambientNature={create,decorate,prepare,updateEntity,drawEntity};
})();
