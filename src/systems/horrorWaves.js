(() => {
  const G=window.MC2D, {TILE:T}=G.constants;
  const PERIOD=180, DURATION=30;
  const active=s=>G.horror.isWorld(s)&&s.activeDimension==='overworld'&&(s.horror?.waveRemaining||0)>0;
  function spawnNear(s,kind) {
    if(!active(s)||!['survival','hardcore'].includes(s.worldMeta.mode)||(s.horror.grace||0)>0)return false;
    const list=kind==='zombie'?s.zombies:kind==='spider'?s.spiders:s.horrorMobs;
    const limit=kind==='zombie'?G.constants.MAX_ZOMBIES*4:kind==='spider'?56:28;
    if(!list||list.length>=limit)return false;
    const px=Math.floor(s.player.x/T),feet=Math.ceil((s.player.y+s.player.h)/T),height=kind==='spider'?10:24;
    const occupied=[s.player,...s.zombies,...s.spiders,...s.horrorMobs];
    const candidates=[];
    for(let dx=-7;dx<=7;dx++)if(Math.abs(dx)>=3)for(let dy=-3;dy<=3;dy++)candidates.push([px+dx,feet+dy]);
    for(let i=candidates.length-1;i>0;i--) {
      const j=Math.floor(Math.random()*(i+1));[candidates[i],candidates[j]]=[candidates[j],candidates[i]];
    }
    for(const [tx,floor] of candidates) {
      if(tx<2||tx>=G.constants.WORLD_W-2||floor<3||floor>=s.world.length-1)continue;
      const x=tx*T+1,y=floor*T-height;
      if(!G.world.blockSolid(G.world.getBlock(s,tx,floor,1)))continue;
      let clear=true;
      for(let ty=Math.floor(y/T);ty<floor;ty++) {
        const block=G.world.getBlock(s,tx,ty,1);
        if(G.world.blockSolid(block)||block===G.blocks.BLOCK.WATER||block===G.blocks.BLOCK.LAVA){clear=false;break;}
      }
      if(!clear||occupied.some(m=>m.hp!==0&&(m.layer||1)===1&&G.math.aabb(x-2,y-2,18,height+4,m.x,m.y,m.w,m.h)))continue;
      // Same nearby room, rather than spawning through its walls on another floor.
      if(!G.horrorMobs.clearLine(s,x+6,y+height/2,s.player.x+s.player.w/2,s.player.y+s.player.h/2))continue;
      const mob=kind==='zombie'?G.zombiesEntity.createZombie(tx,floor-2)
        :kind==='spider'?G.spidersEntity.createSpider(tx,floor-1):G.horrorMobs.create(kind,x,y);
      mob.x=x;mob.y=y;mob.layer=1;list.push(mob);return true;
    }
    return false;
  }
  function update(s,dt) {
    if(!G.horror.isWorld(s)||s.activeDimension!=='overworld'||!s.horror)return;
    const h=s.horror;
    h.waveRemaining=Math.max(0,(h.waveRemaining||0)-dt);
    h.waveCountdown=(h.waveCountdown??PERIOD)-dt;
    if(h.waveCountdown>0)return;
    const overdue=-h.waveCountdown;
    h.waveNumber=(h.waveNumber||0)+Math.floor(overdue/PERIOD)+1;
    h.waveCountdown=PERIOD-overdue%PERIOD;
    h.waveRemaining=Math.max(0,DURATION-overdue%PERIOD);
    if(!active(s))return;
    s.ui.noticeText='Большая волна! Вдвое больше врагов — свет не спасёт!';s.ui.noticeTimer=8;
    for(const kind of ['zombie','spider','skeleton','witch'])spawnNear(s,kind);
  }
  G.horrorWaves={active,spawnNear,update};
})();
