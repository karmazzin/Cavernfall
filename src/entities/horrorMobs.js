(() => {
  const G=window.MC2D, {TILE:T,GRAVITY}=G.constants;
  const {getBlock,blockSolid}=G.world, {aabb}=G.math;
  function create(kind,x,y) {
    return {kind,x,y,w:kind==='bat'?12:12,h:kind==='bat'?7:24,vx:0,vy:0,
      hp:kind==='witch'?5:kind==='skeleton'?4:1,layer:1,attackCd:0,clickCd:0,jumpCd:0,onGround:false,
      anchorX:x,anchorY:y,phase:Math.random()*Math.PI*2};
  }
  const solid=(s,x,y)=>G.layers.withLayer(s,1,()=>G.world.isSolidAtPixel(s,x,y,{layer:1}));
  function clearLine(s,x0,y0,x1,y1) {
    const n=Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0)/4));
    for(let i=1;i<n;i++)if(solid(s,x0+(x1-x0)*i/n,y0+(y1-y0)*i/n))return false;
    return true;
  }
  const vulnerable=s=>!['creative','spectator','hardcore_spectator'].includes(s.worldMeta.mode)
    && !G.invisibilitySystem?.isPlayerUndetectable(s) && (s.player.layer||1)===1;
  // The spear and arrow already test every segment up to contact.
  function hit(s,m,damage,contact=false) {
    if(m.hp<=0||m.clickCd>0||(s._interactionLayer||1)!==(m.layer||1))return false;
    const p=s.player;
    if(!contact && (Math.hypot(p.x-m.x,p.y-m.y)>110 || !clearLine(s,p.x+p.w/2,p.y+p.h/2,m.x+m.w/2,m.y+m.h/2)))return false;
    m.hp-=damage;m.clickCd=.25;G.audio.playHit();
    if(m.hp<=0)s.foods.push({x:m.x,y:m.y,w:8,h:8,vx:0,vy:-70,onGround:false,itemId:m.kind==='witch'?G.items.ITEM.COAL:G.items.ITEM.STICK,amount:1,t:0,layer:m.layer||1});
    return true;
  }
  function spawn(s) {
    if(G.horrorWaves?.active(s))return G.horrorWaves.spawnNear(s,Math.random()<.4?'witch':'skeleton');
    if(!vulnerable(s) || s.horrorMobs.length>=14)return;
    const px=Math.floor(s.player.x/T),py=Math.floor((s.player.y+s.player.h)/T);
    for(let attempt=0;attempt<25;attempt++) {
      const tx=px+(Math.random()<.5?-1:1)*(12+Math.floor(Math.random()*9));
      if(tx<3||tx>G.constants.WORLD_W-4)continue;
      for(let floor=Math.max(4,py-7);floor<=Math.min(s.world.length-2,py+8);floor++) {
        if(!blockSolid(getBlock(s,tx,floor,1)) || getBlock(s,tx,floor-1,1)!==G.blocks.BLOCK.AIR || getBlock(s,tx,floor-2,1)!==G.blocks.BLOCK.AIR)continue;
        if(!G.horror.canSpawnAt(s,tx,floor-1))continue;
        const r=Math.random(),kind=r<.22?'bat':r<.52?'witch':'skeleton';
        s.horrorMobs.push(create(kind,tx*T,floor*T-(kind==='bat'?60:24)));return;
      }
    }
  }
  function shoot(s,m) {
    const x=m.x+m.w/2,y=m.y+8,p=s.player,dx=p.x+p.w/2-x,dy=p.y+p.h/2-y;
    const length=Math.max(1,Math.hypot(dx,dy)),speed=m.kind==='witch'?115:190;
    s.horrorShots.push({kind:m.kind==='witch'?'potion':'arrow',x,y,vx:dx/length*speed,vy:dy/length*speed,life:3,layer:1});
    m.attackCd=m.kind==='witch'?3.5:2.2;
  }
  function updateShots(s,dt) {
    s.horrorShots=s.horrorShots.filter(shot=>{
      shot.life-=dt;if(shot.life<=0)return false;
      // Swept steps prevent fast arrows crossing thin walls or the player between frames.
      const steps=Math.max(1,Math.ceil(Math.hypot(shot.vx,shot.vy)*dt/3));
      for(let i=0;i<steps;i++) {
        shot.x+=shot.vx*dt/steps;shot.y+=shot.vy*dt/steps;
        if(solid(s,shot.x,shot.y))return false;
        if(vulnerable(s)&&aabb(shot.x-2,shot.y-2,4,4,s.player.x,s.player.y,s.player.w,s.player.h)) {
          G.combat.applyPlayerDamage(s,shot.kind==='potion'?2:1,{flash:.25});return false;
        }
      }
      return true;
    });
  }
  function update(s,dt) {
    if(s.activeDimension!=='overworld')return;
    const dungeon=!G.horror.isWorld(s);
    if(dungeon){
      if(s.worldMeta.worldType==='normal' && vulnerable(s) && s.worldMeta.mode!=='peaceful' &&
          G.dayCycle.phaseInfo(s).phase==='night')G.past.witches(s,dt);
      if(!s.horrorMobs?.length&&!s.horrorShots?.length)return;
      s.undergroundSites ||= {dungeons:[]};
    }
    const h=dungeon?s.undergroundSites:s.horror;
    if(!h)return;
    if(dungeon) h.grace=0;
    h.time=(h.time||0)+dt;h.grace=Math.max(0,(h.grace||0)-dt);
    s.horrorMobs ||= [];s.horrorShots ||= [];
    if(!dungeon && h.grace<=0) {h.spawnTick=(h.spawnTick||0)+dt;if(h.spawnTick>=(G.horrorWaves?.active(s)?2:4)){h.spawnTick=0;spawn(s);}}
    for(const m of s.horrorMobs) {
      if(m.hp<=0 || (dungeon && Math.abs(m.x-s.player.x)>T*70))continue;
      m.attackCd=Math.max(0,(m.attackCd||0)-dt);m.clickCd=Math.max(0,(m.clickCd||0)-dt);m.jumpCd=Math.max(0,(m.jumpCd||0)-dt);
      if(m.kind==='bat') {
        m.x=m.anchorX+Math.sin(h.time*1.7+m.phase)*35;
        m.y=m.anchorY+Math.sin(h.time*2.8+m.phase)*12;continue;
      }
      const p=s.player,dx=p.x-m.x,dy=p.y-m.y,dist=Math.hypot(dx,dy),target=G.layers.same(p,m)&&vulnerable(s)&&h.grace<=0&&dist<360;
      const visible=target&&clearLine(s,m.x+m.w/2,m.y+8,p.x+p.w/2,p.y+p.h/2);
      if (target) m.dir = dx < 0 ? -1 : 1;
      else m.dir ??= 1;
      m.vx=target && (!visible||dist>150)?m.dir*42:0;
      const was=m.onGround,oldVy=m.vy;
      G.mobUtils.updateMobMediumState(s,m);
      if(m.inWater){m.vy=-160;m.vx=m.dir*50;}
      else {
        m.vy+=GRAVITY*dt;
        if(!m.horrorDigging&&m.onGround&&m.jumpCd<=0&&solid(s,m.x+(m.dir>0?m.w+2:-2),m.y+m.h-5)) {m.vy=-260;m.jumpCd=.8;}
      }
      if(target && !m.inWater && !m.horrorDigging) G.mobUtils.pursueAcrossLevels(s,m,42,dt);
      if(m.horrorDigging){m.vx=0;m.vy=Math.max(0,m.vy);}
      G.layers.withLayer(s,m.layer||1,()=>G.physics.moveEntity(s,m,dt));
      if(dungeon && Number.isFinite(m.homeLeft) && Number.isFinite(m.homeRight)) m.x=Math.max(m.homeLeft+T,Math.min(m.homeRight-m.w,m.x));
      if (Number.isFinite(m.hutFloor) && m.y > m.hutFloor + T * 2) {
        m.x = m.anchorX;
        m.y = m.anchorY;
        m.vx = m.vy = 0;
      }
      G.mobUtils.applyMobEnvironmentDamage(s,m,dt,was,oldVy);
      if(visible&&m.attackCd<=0&&m.hp>0)shoot(s,m);
    }
    updateShots(s,dt);
    s.horrorMobs=s.horrorMobs.filter(m=>m.hp>0&&(dungeon||Math.abs(m.x-s.player.x)<T*70));
  }
  G.horrorMobs={create,update,hit,clearLine};
})();
