(() => {
  const G=window.MC2D,B=G.blocks.BLOCK,I=G.items.ITEM,T=16;
  const symbols=['Капля','Луна','Лист'];
  const rooms=s=>s.activeDimension==='overworld'?(s.cavesMountains?.structures||[]):[];
  const encounters=s=>[...rooms(s),...(s.wildlife||[]).filter(e=>e.kind==='mummy').map(boss=>({
    summoned:true,boss,coffin:{x:boss.homeX-16,y:boss.homeY+24,stage:'open'},
    x0:boss.homeX/T-12,x1:boss.homeX/T+12
  }))];
  const distance=(p,x,y)=>Math.hypot(p.x+p.w/2-x,p.y+p.h/2-y);
  const center=r=>(r.x0+r.x1)/2;
  function notice(s,text) {s.ui.noticeText=text;s.ui.noticeTimer=4;return true;}
  function locked(s,x,y,id) {
    if(s.worldMeta.mode==='creative')return false;
    if(rooms(s).some(r=>r.coffin&&x>=r.coffin.x/T&&x<r.coffin.x/T+4&&y>=r.coffin.y/T&&y<r.coffin.y/T+2))return true;
    if([B.RUNE,B.SEALED,B.ECHO_WIRE].includes(id))return true;
    if(id===B.LIVE_ROOT){
      const site=s.undergroundWorldMeta?.rootShrine;
      return !!(site && !site.rewardGiven && x>=site.x0 && x<=site.x1 && y>=site.y0 && y<=site.y1);
    }
    if(id===B.ALTAR)return rooms(s).some(r=>r.plates&&!r.open&&center(r)===x&&y===45);
    return false;
  }
  function puzzle(s,r){
    const p=s.player;
    const i=r.plates.findIndex(q=>distance(p,q.x*T+8,q.y*T+8)<30);
    if(i>=0&&r.progress<3){
      if(r.order[r.progress]!==i){
        r.progress=0;
        return notice(s,'Руны погасли. Посмотри на знаки над алтарём.');
      }
      r.progress++;
      return notice(s,r.progress===3?'Алтарь пробудился. Нажми E у него.':symbols[i]+' • '+r.progress+'/3');
    }
    if(distance(p,center(r)*T+8,45*T+8)>52)return false;
    if(r.progress<3)return notice(s,'Нажми E у плит в порядке '+r.order.map(n=>symbols[n]).join(' → '));
    for(let x=r.x1-4;x<=r.x1;x++)for(let y=45;y<=49;y++)
      if(G.world.getBlock(s,x,y)===B.SEALED)
        G.world.setBlock(s,x,y,x===r.x1-4&&y>45&&y<49?B.WATER:B.OLD_BRICK);
    const x=r.x1-2;
    G.world.setBlock(s,x,48,B.CHEST);
    const chest=G.chestSystem.ensureChestAt(s,x,48);
    chest.slots[0]=G.inventory.createItemStack(I.GOLD_INGOT,4);
    chest.slots[1]=G.inventory.createItemStack(I.SMALL_DIAMOND,3);
    G.audio.realmSound('chains');
    r.open=true;
    return notice(s,'Подводная сокровищница открыта справа от алтаря.');
  }
  function reward(s,r){
    if(!G.inventory.addToInventory(s,I.SAND_ARTIFACT,1))return notice(s,'Освободи ячейку и нажми E у саркофага за Артефактом песка.');
    r.coffin.stage='empty';
    return notice(s,'Тысяча лет покоя. Получен Артефакт песка.');
  }
  function use(s){
    const p=s.player;
    if(p.sandTime>0)return true;
    if(G.inventory.selectedItemId(s)===I.SAND_ARTIFACT){
      if(p.sandCooldown>0)return notice(s,'Песчаная форма через '+Math.ceil(p.sandCooldown)+' с');
      p.sandTime=8;p.sandCooldown=30;
      p.sandSafe={x:p.x,y:p.y,dimension:s.activeDimension};
      return notice(s,'Песчаная форма • 8 с • движение WASD');
    }
    if((p.layer||1)!==1)return false;
    for(const r of rooms(s)){
      if(r.plates&&!r.open&&puzzle(s,r))return true;
      const a=r.coffin;
      if(!a||distance(p,a.x+32,a.y+16)>70)continue;
      if(a.stage==='reward')return reward(s,r);
      if(a.stage==='empty'){
        G.chestSystem.ensureChestAt(s,a.x/T,a.y/T);
        G.crafting.openChest(s,a.x/T,a.y/T);
        return true;
      }
      if(s.worldMeta.mode==='peaceful')return notice(s,'В мирном режиме мумия спит.');
      if(a.stage!=='closed')return true;
      if(!(a.confirm>0)){
        a.confirm=5;
        return notice(s,'Разбудить мумию? E ещё раз — открыть саркофаг. Отойди для отмены.');
      }
      G.audio.realmSound('underground');
      a.stage='rising';a.timer=1.6;a.confirm=0;
      return notice(s,'Печать снята. Погребённый царь пробуждается!');
    }
    return false;
  }
  function hit(s,x,y,damage){
    for(const r of encounters(s)){
      const b=r.boss;
      if(!b||b.hp<=0||s.player.sandTime>0||s.worldMeta.mode==='peaceful'||(!r.summoned&&(s.player.layer||1)!==1)||
         x<b.x||x>b.x+b.w||y<b.y||y>b.y+b.h)continue;
      if(b.hitCd>0)return true;
      b.hp-=damage??G.tools.getAttackDamage(G.inventory.selectedToolId(s));
      b.hitCd=.26;
      const tool=G.inventory.selectedToolSlot(s);
      if(!damage&&tool&&s.worldMeta.mode!=='creative')G.inventory.damageSlotTool(tool);
      G.audio.playHit();
      if(b.hp<=0){
        if(r.summoned)return true;
        G.achievementsSystem.unlockAchievement(s,'defeat_mummy');
        G.audio.realmSound('crown');
        delete r.boss;
        r.coffin.stage='reward';
        reward(s,r);
      }
      return true;
    }
    return false;
  }
  function fight(s,r,dt){
    const p=s.player,a=r.coffin;
    const near=distance(p,a.x+32,a.y+16);
    a.confirm=near>70?0:Math.max(0,(a.confirm||0)-dt);
    if(s.worldMeta.mode==='peaceful'){
      if(r.summoned){r.boss.hp=0;return;}
      if(r.boss||a.stage==='rising'){delete r.boss;a.stage='closed';}
      return;
    }
    if(near>400||s.worldMeta.mode.includes('spectator')||(p.layer||1)!==(r.boss?.layer||1))return;
    if(a.stage==='rising'&&(a.timer-=dt)<=0){
      a.stage='open';
      r.boss={isBoss:true,name:'Погребённый царь',x:a.x+16,y:a.y-24,w:32,h:56,
        hp:48,maxHp:48,step:0,timer:2,hitCd:0};
    }
    const b=r.boss;
    if(!b)return;
    b.hitCd=Math.max(0,b.hitCd-dt);
    const fury=b.hp<=24,dx=p.x+p.w/2-b.x-16;
    b.timer-=dt;
    b.y=a.y-24-(fury?13+Math.sin(b.timer*4)*6:0);
    const clamp=x=>Math.max((r.x0+1)*T,Math.min((r.x1-2)*T,x));
    if(b.timer>.75){
      if(Math.abs(dx)>28)b.x=clamp(b.x+Math.sign(dx)*dt*(fury?84:52));
      b.targetX=p.x+p.w/2;
    }
    if(b.timer>0)return;
    const hurt=n=>G.combat.applyPlayerDamage(s,n,{attacker:b,flash:.2});
    const ground=p.y+p.h>a.y+2;
    switch(b.step){
      case 0: if(Math.abs(dx)<63&&ground){hurt(3);p.vy=-210;}break;
      case 1: b.wave={x:b.x+16,y:a.y+23,dir:Math.sign(dx)||1};break;
      case 2: if(Math.abs(p.x+p.w/2-b.targetX)<24)hurt(3);break;
      case 3: if(Math.abs(dx)<88&&!p.sandTime&&s.worldMeta.mode!=='creative')p.boundTime=.8;break;
      case 4: b.x=clamp(p.x+Math.sign(dx||1)*58);break;
    }
    b.step=(b.step+1)%5;
    b.timer=fury?1.35:2;
  }
  function update(s,dt){
    const p=s.player;
    p.boundTime=Math.max(0,(p.boundTime||0)-dt);
    p.sandCooldown=Math.max(0,(p.sandCooldown||0)-dt);
    if(p.sandTime>0){
      const safe=p.sandSafe;
      p.sandTime=Math.max(0,p.sandTime-dt);
      if(safe.dimension!==s.activeDimension||s.gameOver)p.sandTime=0;
      else {
        let inside=false;
        for(let x=Math.floor(p.x/T);x<=Math.floor((p.x+p.w-1)/T);x++)
          for(let y=Math.floor(p.y/T);y<=Math.floor((p.y+p.h-1)/T);y++)
            if(G.world.blockSolid(G.world.getBlock(s,x,y,p.layer||1)))inside=true;
        if(!inside){safe.x=p.x;safe.y=p.y;}
        else if(!p.sandTime){p.x=safe.x;p.y=safe.y;p.vx=p.vy=0;}
      }
    }
    p.coalCd=Math.max(0,(p.coalCd||0)-dt);
    if(!p.coalCd&&G.world.getBlock(s,Math.floor((p.x+p.w/2)/T),Math.floor((p.y+p.h-1)/T),p.layer||1)===B.COALS){
      G.combat.applyPlayerDamage(s,1);p.coalCd=1;
    }
    for(const r of encounters(s)){
      if(!r.coffin)continue;
      fight(s,r,dt);
      const b=r.boss,w=b?.wave;
      if(!w)continue;
      w.x+=w.dir*dt*160;
      if(distance(p,w.x,w.y)<22&&(p.layer||1)===(b.layer||1)){
        G.combat.applyPlayerDamage(s,2,{attacker:b});delete b.wave;
      }else if(w.x<r.x0*T||w.x>r.x1*T)delete b.wave;
    }
  }
  G.ancient={use,hit,locked,update,rooms,symbols};
})();
