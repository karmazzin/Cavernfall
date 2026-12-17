(() => {
  const G=window.MC2D, {TILE:T}=G.constants;
  function strikeSite(s,origin) {
    const occupied=[s.player,...s.zombies,...s.spiders,...s.horrorMobs||[]];
    for(let n=0;n<19;n++) {
      const tx=origin+(n%2?1:-1)*Math.ceil(n/2);
      if(tx<2||tx>G.constants.WORLD_W-3)continue;
      let floor=2;
      while(floor<s.world.length-1&&!G.world.isSolidAtPixel(s,tx*T+8,floor*T+8,{layer:1}))floor++;
      const x=tx*T+2,y=floor*T-24;
      if(floor<3)continue;
      const clear=[floor-1,floor-2].every(ty=>{
        const id=G.world.getBlock(s,tx,ty,1);
        return !G.world.blockSolid(id)&&!G.world.liquid(id);
      });
      if(!clear||occupied.some(m=>(m.layer||1)===1&&G.math.aabb(x,y,12,24,m.x,m.y,m.w,m.h)))continue;
      return {tx,floor};
    }
    return null;
  }
  function summon(s,tx,floor) {
    if(!['survival','hardcore'].includes(s.worldMeta.mode))return;
    const kind=['zombie','spider','skeleton','witch'][Math.floor(Math.random()*4)];
    const mob=kind==='zombie'?G.zombiesEntity.createZombie(tx,floor-2)
      :kind==='spider'?G.spidersEntity.createSpider(tx,floor-1):G.horrorMobs.create(kind,tx*T+2,floor*T-24);
    mob.x=tx*T+2;mob.y=floor*T-mob.h;mob.layer=1;
    (kind==='zombie'?s.zombies:kind==='spider'?s.spiders:s.horrorMobs).push(mob);
  }
  function update(s,dt) {
    if(!G.horror.isWorld(s)||s.activeDimension!=='overworld'||!s.horror)return;
    const storm=s.horror.storm ||= {nextFlash:6+Math.random()*6,flash:0,thunderDelay:null,bolt:[]};
    storm.flash=Math.max(0,storm.flash-dt);
    if(storm.thunderDelay!=null) {
      storm.thunderDelay-=dt;
      if(storm.thunderDelay<=0) {
        storm.thunderDelay=null;
        const tx=Math.floor(s.player.x/T),ty=Math.floor(s.player.y/T);
        G.audio.playHorrorThunder?.(G.world.getLocationInfo(s,tx,ty).inCave?.35:1);
      }
    }
    storm.nextFlash-=dt;
    if(storm.nextFlash>0)return;
    if((s.horror.grace||0)>0){storm.nextFlash=s.horror.grace;return;}
    storm.nextFlash=10+Math.random()*10;
    const tx=Math.max(2,Math.min(G.constants.WORLD_W-3,Math.floor(s.player.x/T)+(Math.random()<.5?-1:1)*(8+Math.floor(Math.random()*10))));
    const site=strikeSite(s,tx);if(!site)return;
    storm.flash=.35;storm.thunderDelay=.35+Math.random()*.7;storm.bolt=[];
    for(let i=0;i<=8;i++)storm.bolt.push([(site.tx+.5+(i===8?0:(Math.random()-.5)*4))*T,(site.floor-28+i*3.5)*T]);
    summon(s,site.tx,site.floor);
  }
  G.horrorStorm={update};
})();
