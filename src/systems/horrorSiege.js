(() => {
  const G=window.MC2D, B=G.blocks.BLOCK, T=G.constants.TILE;
  const speeds={zombie:1,skeleton:1.4,witch:1.6,spider:2};
  function breakTime(id,kind) {
    const base=G.blocks.BREAK_TIME[id];
    if(!Number.isFinite(base))return Infinity;
    const seconds=[B.DIRT,B.GRASS,B.MUD,B.SAND,B.SNOW].includes(id)?1
      :id===B.STONE?6:id===B.PLANK||id===B.WOOD||G.blocks.SEASON_WOODS.has(id)?3
        :id===B.DOOR?4:id===B.CHEST?5:id===B.FURNACE?8:Math.max(2,base*2);
    return seconds*(speeds[kind]||1);
  }
  function obstruction(s,m) {
    const p=s.player,dx=p.x+p.w/2-m.x-m.w/2,dy=p.y+p.h/2-m.y-m.h/2;
    const cells=[];
    if(Math.abs(dx)>6) {
      const x=Math.floor((m.x+(dx>0?m.w+2:-2))/T);
      cells.push([x,Math.floor((m.y+m.h-3)/T)],[x,Math.floor((m.y+2)/T)]);
    }
    if(Math.abs(dx)<T*1.5&&Math.abs(dy)>m.h*.6) {
      const y=Math.floor((m.y+(dy>0?m.h+2:-2))/T);
      cells.unshift([Math.floor((m.x+m.w/2)/T),y]);
    }
    return cells.find(([x,y])=>G.world.isSolidAtPixel(s,x*T+T/2,y*T+T/2,{layer:1})||G.world.getBlock(s,x,y,1)===B.CHEST);
  }
  function destroy(s,tx,ty,id) {
    const drop=(item,count=1,durability=null)=>{
      if(item!=null&&count>0)s.foods.push({x:tx*T+3,y:ty*T+2,w:10,h:10,itemId:item,amount:count,durability,t:0,pickupDelay:.5,layer:1});
    };
    const contents=id===B.CHEST?G.chestSystem.removeChestAt(s,tx,ty)?.slots
      :id===B.FURNACE?(()=>{const f=G.furnaceSystem.removeFurnaceAt(s,tx,ty);return f?[f.input,f.fuel,f.output]:[];})():[];
    for(const slot of contents||[])drop(slot?.id,slot?.count,slot?.durability);
    for (const loot of G.interaction.getBlockDrops(id,s,tx,ty)) drop(loot.id,loot.count);
    if(id===B.DOOR)G.doorSystem.removeDoorAt(s,tx,ty);
    G.world.setBlock(s,tx,ty,B.AIR,1);
    G.audio.playHorrorDig?.();
  }
  function update(s,dt) {
    const groups=[['zombie',s.zombies],['spider',s.spiders],...['skeleton','witch'].map(kind=>[kind,(s.horrorMobs||[]).filter(m=>m.kind===kind)])];
    const enabled=G.horrorWaves.active(s)&&s.activeDimension==='overworld'&&!s.pause?.open&&!s.gameOver
      &&['survival','hardcore'].includes(s.worldMeta.mode)&&(s.horror?.grace||0)<=0&&!G.invisibilitySystem?.isPlayerUndetectable(s);
    for(const [kind,mobs] of groups)for(const m of mobs||[]) {
      m.horrorDigging=false;
      if(!enabled||m.hp<=0||!m.onGround||(m.layer||1)!==1||(s.player.layer||1)!==1||Math.hypot(m.x-s.player.x,m.y-s.player.y)>300) {delete m.horrorDig;continue;}
      const cell=G.layers.withLayer(s,1,()=>obstruction(s,m));
      if(!cell){delete m.horrorDig;continue;}
      const [tx,ty]=cell,id=G.world.getBlock(s,tx,ty,1),need=breakTime(id,kind);
      if(!Number.isFinite(need)){delete m.horrorDig;continue;}
      let digging=m.horrorDig;
      if(!digging||digging.tx!==tx||digging.ty!==ty||digging.blockId!==id)digging=m.horrorDig={tx,ty,blockId:id,elapsed:0,need};
      m.horrorDigging=true;digging.elapsed+=dt;
      if(digging.elapsed+1e-9>=need) {
        G.layers.withLayer(s,1,()=>destroy(s,tx,ty,id));
        delete m.horrorDig;m.horrorDigging=false;
      }
    }
  }
  G.horrorSiege={update,breakTime};
})();
