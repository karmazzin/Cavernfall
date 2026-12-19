(() => {
  const G=window.MC2D, B=G.blocks.BLOCK, I=G.items.ITEM, T=G.constants.TILE;
  const spikes=new Set([B.STALACTITE,B.STALAGMITE,B.ICICLE]);
  const loot=[
    [B.SAND,50,1],[I.COAL,15,2],[I.WHEAT,10,2],[I.CARROT,10,2],
    [I.IRON_INGOT,6,1],[I.GOLD_INGOT,3,1],[I.SMALL_DIAMOND,4,1],[I.BIG_DIAMOND,1,1],[I.COIN,1,1],
  ];
  const tables = new Map([
    ['beach',[[B.SAND,55,1],[I.COAL,20,2],[I.WHEAT,10,2],[I.CARROT,10,1],[I.IRON_INGOT,5,1]]],
    ['oasis',[[I.TIP,35,1],[B.SAND,20,1],[I.COAL,15,2],[I.IRON_INGOT,10,1],
      [I.GOLD_INGOT,7,1],[I.SMALL_DIAMOND,5,1],[I.ANCIENT_SEEDS,4,1],[I.BIG_DIAMOND,2,1],
      [I.ANCIENT_MASK,1,1],[I.SCARAB,1,1]]],
  ]);
  function rollLoot(random=Math.random, biome='') {
    let roll=random()*100;
    for(const [id,chance,max] of tables.get(biome === 'dry_oasis' ? 'oasis' : biome) ?? loot) {
      if(roll<chance)return {id,amount:max===1?1:1+Math.floor(random()*max)};
      roll-=chance;
    }
    return {id:I.COIN,amount:1};
  }
  function wash(s,food) {
    if(food.itemId!==B.SUSPICIOUS_SAND)return false;
    const x=Math.floor((food.x+food.w/2)/T),y=Math.floor((food.y+food.h/2)/T);
    if(G.world.getBlock(s,x,y,food.layer||1)!==B.WATER)return false;
    let biome=s.biomeAt[x];
    // In mixed worlds the beach ends exactly where the lake begins.
    if (biome==='lake' && s.biomeAt[Math.floor((s.player.x+s.player.w/2)/T)]==='beach') biome='beach';
    if(biome==='oasis' || biome==='dry_oasis')G.achievementsSystem.unlockAchievement(s,'past_wash');
    const results=new Map();
    for(let n=0;n<food.amount;n++) {
      const drop=rollLoot(Math.random,biome);results.set(drop.id,(results.get(drop.id)||0)+drop.amount);
    }
    const entries=[...results];
    if(!entries.length)return false;
    const template={...food,t:0,pickupDelay:.35,durability:null};
    const first=entries.shift();Object.assign(food,template,{itemId:first[0],amount:first[1]});
    for(const [itemId,amount]of entries)s.foods.push({...template,itemId,amount});
    return true;
  }
  // Two world states preserve direction and old saves; both use one inventory item.
  function placementId(s,x,y,id,layer=1) {
    if(!spikes.has(id))return id;
    const above=G.world.getBlock(s,x,y-1,layer),below=G.world.getBlock(s,x,y+1,layer);
    if(id===B.ICICLE)return G.world.blockSolid(above)||above===B.ICICLE?B.ICICLE:null;
    if(G.world.blockSolid(above)||above===B.STALACTITE)return B.STALACTITE;
    if(G.world.blockSolid(below)||below===B.STALAGMITE)return B.STALAGMITE;
    return null;
  }
  function canPlace(s,x,y,id,layer=1) {
    return placementId(s,x,y,id,layer)!=null;
  }
  function changed(s,x,y,previous,id,layer) {
    if(s._detachingSpikes||previous===B.AIR||G.world.blockSolid(id))return;
    s._detachingSpikes=true;
    try {
      for(const direction of [-1,1]) {
        const first=G.world.getBlock(s,x,y+direction,layer);
        if(direction===1 ? first!==B.STALACTITE&&first!==B.ICICLE : first!==B.STALAGMITE)continue;
        if(id===first)continue;
        for(let yy=y+direction;yy>0&&yy<G.constants.WORLD_H-1;yy+=direction) {
          if(G.world.getBlock(s,x,yy,layer)!==first)break;
          G.world.setBlock(s,x,yy,B.AIR,layer);
          s.foods.push({x:x*T+3,y:yy*T,w:10,h:14,itemId:first===B.STALAGMITE?B.STALACTITE:first,amount:1,t:0,layer,pickupDelay:.4,fallingSpike:direction===1,vy:0});
        }
      }
    } finally {s._detachingSpikes=false;}
  }
  function falling(s,food,dt) {
    if(!food.fallingSpike)return false;
    const layer=food.layer||1;
    food.vy=(food.vy||0)+G.constants.GRAVITY*dt;
    const distance=food.vy*dt,steps=Math.max(1,Math.ceil(distance/4));
    for(let n=0;n<steps;n++) {
      food.y+=distance/steps;
      const x=Math.floor((food.x+food.w/2)/T),y=Math.floor((food.y+food.h)/T);
      if(G.world.blockSolid(G.world.getBlock(s,x,y,layer))) {
        food.y=y*T-food.h;food.fallingSpike=false;food.vy=0;break;
      }
      const p=s.player;
      if((p.layer||1)===layer&&G.math.aabb(food.x,food.y,food.w,food.h,p.x,p.y,p.w,p.h)) {
        G.combat.applyPlayerDamage(s,2);food.fallingSpike=false;food.vy=0;break;
      }
      for(const key of ['animals','wildlife','zombies','spiders','humans','dwarves'])for(const e of s[key]||[]) {
        if(e.hp>0&&(e.layer||1)===layer&&G.math.aabb(food.x,food.y,food.w,food.h,e.x,e.y,e.w,e.h)) {
          e.hp=Math.max(0,e.hp-2);food.fallingSpike=false;food.vy=0;
          if(e.hp===0&&key==='animals') {
            s.animals.splice(s.animals.indexOf(e),1);
            s.foods.push({x:e.x,y:e.y,w:10,h:10,itemId:I.RAW_MUTTON,amount:1,t:0,layer});
          }
          food.pickupDelay=.25;
          return false;
        }
      }
      if(!food.fallingSpike)break;
    }
    food.pickupDelay=.25;
    return food.fallingSpike;
  }
  function landing(s,preMoveVy) {
    if(preMoveVy<150)return;
    const p=s.player,layer=p.layer||1;
    const y=Math.floor((p.y+p.h-1)/T);
    for(let x=Math.floor(p.x/T);x<=Math.floor((p.x+p.w-1)/T);x++) {
      if(G.world.getBlock(s,x,y,layer)!==B.STALAGMITE)continue;
      if((p.caveSpikeCooldown||0)<=0) {
        G.combat.applyPlayerDamage(s,Math.min(6,2+Math.floor(preMoveVy/300)));
        p.caveSpikeCooldown=.75;
      }
      break;
    }
  }
  G.caveFeatures={spikes,rollLoot,wash,placementId,canPlace,changed,falling,landing};
})();
