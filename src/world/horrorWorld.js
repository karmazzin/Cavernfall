(() => {
  const G = window.MC2D, B = G.blocks.BLOCK, I = G.items.ITEM;
  const { WORLD_H: H, TILE: T } = G.constants;
  const roll = (a,b) => a + Math.floor(Math.random() * (b-a+1));
  const put = (s,x,y,id,layer) => G.world.setBlock(s,x,y,id,layer);
  function lantern(s,x,y) {
    put(s,x,y,B.JACK_O_LANTERN);
    s.carvedPumpkins[`${x},${y}`] = G.carving.createItemId(G.carving.presets.evil,true);
  }
  function chest(s,x,y,loot) {
    put(s,x,y,B.CHEST);
    const c = G.chestSystem.ensureChestAt(s,x,y);
    loot.forEach(([id,count],i) => { c.slots[i] = G.inventory.createItemStack(id,count); });
  }
  function clearSite(s,x0,x1,floor) {
    for(let x=x0;x<=x1;x++) {
      for(let y=floor-14;y<floor;y++) put(s,x,y,B.AIR);
      for(let y=floor;y<=floor+4;y++) put(s,x,y,B.DIRT);
      s.surfaceAt[x]=floor;
    }
  }
  function hut(s,cx,kind) {
    const floor=s.surfaceAt[cx],x0=cx-7,x1=cx+7,roof=floor-6;
    clearSite(s,x0-2,x1+2,floor);
    for(let x=x0;x<=x1;x++) {
      put(s,x,floor,B.PLANK);
      if(x!==cx+2)put(s,x,roof,B.PLANK);
    }
    for(let y=roof+1;y<floor;y++) {
      if(y!==floor-4)put(s,x0,y,B.PLANK);
      if(y<floor-2)put(s,x1,y,B.PLANK);
    }
    // A two-block doorway is always passable; the broken roof and window are intentional.
    put(s,x0+1,roof+1,B.COBWEB);
    put(s,x1-1,roof+1,B.COBWEB);
    put(s,x0+2,floor-1,B.CARVING_BENCH);
    chest(s,x1-2,floor-1,kind==='start'
      ? [[I.STICK,2],[B.DIRT,3],[I.PUMPKIN_FRUIT,1]]
      : [[I.COAL,2],[I.WHEAT_SEEDS,3],[I.PUMPKIN_FRUIT,2]]);
    lantern(s,x0-1,floor-1);
    return {kind,x0,x1,floor,roof};
  }
  function structure(s,cx,kind) {
    if(kind==='witch_hut')return hut(s,cx,kind);
    const floor=s.surfaceAt[cx],x0=cx-9,x1=cx+9;
    clearSite(s,x0,x1,floor);
    if(kind==='graveyard') {
      for(let x=x0+2;x<x1;x+=5) {
        put(s,x,floor-1,B.STONE);put(s,x,floor-2,B.STONE);
        if(x%2)put(s,x+1,floor-2,B.STONE);
        put(s,x+1,floor,B.MUD);
      }
      chest(s,cx,floor+1,[[I.COAL,3],[I.RAW_IRON,2]]);
    } else {
      for(let y=floor-1;y>=floor-9;y--) {
        put(s,cx-3,y,B.PLANK);if(y<floor-3)put(s,cx+3,y,B.PLANK);
        if(y%3===0)put(s,cx,y,B.LADDER);
      }
      for(let x=cx-3;x<=cx+3;x++)put(s,x,floor-9,B.PLANK);
      for(let k=-5;k<=4;k++) {
        if(k!==2)put(s,cx+k,floor-8,B.WOOD,2);
        if(k<3)put(s,cx,floor-8+k,B.WOOD,2);
      }
      put(s,cx-2,floor-7,B.COBWEB);
      chest(s,cx+1,floor-1,[[I.WHEAT,3],[B.PLANK,4],[I.COAL,1]]);
    }
    lantern(s,x0+1,floor-1);
    return {kind,x0,x1,floor};
  }
  function deadOak(s,x,y) {
    const height=roll(5,9),bend=Math.random()<.5?-1:1;
    for(let k=1;k<=height;k++)put(s,x+(k>height-2?bend:0),y-k,B.WOOD,3);
    for(const side of [-1,1]) {
      const branch=y-roll(3,5);
      for(let k=1;k<=roll(2,4);k++)put(s,x+side*k,branch-Math.floor(k/2),B.WOOD,3);
    }
  }
  function generate(s) {
    s.world = G.world.createGrid();s.blockLayers={};s.carvedPumpkins={};s.chests={};
    s.horrorMobs=[];s.horrorShots=[];s.wildlife=[];s.animals=[];
    const center=Math.floor(G.constants.WORLD_W/2),phase=Math.random()*Math.PI*2;
    for(let x=0;x<G.constants.WORLD_W;x++) {
      const floor=36+Math.round(Math.sin(x/33+phase)*2+Math.sin(x/11)*1.5);
      s.surfaceAt[x]=floor;s.biomeAt[x]='horror';s.climateAt[x]='temperate';
      for(let y=floor;y<H;y++) {
        let id=y===H-1?B.BEDROCK:y===floor?(x%4===0?B.MUD:B.GRASS):y<floor+5?B.DIRT:B.STONE;
        if(y>floor+6&&y<H-2) {
          const r=Math.random();
          if(r<.035)id=B.COAL_ORE;else if(r<.055)id=B.IRON_ORE;else if(r<.058&&y>65)id=B.GOLD_ORE;
          else if(r<.06&&y>95)id=B.DIAMOND_ORE;
          const tunnel=58+Math.sin(x/18+phase)*5;
          if(Math.abs(y-tunnel)<2 || y>85&&Math.abs(y-(99+Math.sin(x/29)*7))<3)id=B.AIR;
        }
        s.world[y][x]=id;
      }
    }
    for(let cx=24;cx<G.constants.WORLD_W-20;cx+=roll(35,58)) {
      if(Math.abs(cx-center)<24)continue;
      const waterY=s.surfaceAt[cx];
      for(let x=cx-4;x<=cx+4;x++) {
        for(let y=waterY-2;y<waterY+2;y++)put(s,x,y,y<waterY?B.AIR:B.WATER);
        put(s,x,waterY+2,B.MUD);s.surfaceAt[x]=waterY+2;
        if(x%4===0)put(s,x,waterY-1,B.LILY);
      }
    }
    for(let x=10;x<G.constants.WORLD_W-9;x+=roll(9,15)) {
      if(Math.abs(x-center)<20)continue;
      const y=s.surfaceAt[x];if(s.world[y-1][x]!==B.AIR)continue;
      deadOak(s,x,y);
      if(Math.random()<.7 && s.world[s.surfaceAt[x+4]-1][x+4]===B.AIR)lantern(s,x+4,s.surfaceAt[x+4]-1);
    }
    for(let x=5;x<G.constants.WORLD_W-5;x+=7) {
      const y=s.surfaceAt[x]-1;if(s.world[y][x]!==B.AIR)continue;
      if(x%5===0)put(s,x,y,B.PUMPKIN);
      else if(x%3===0)put(s,x,y,B.BERRY_BUSH_RIPE);
      else put(s,x,y,B.DRY_BUSH);
    }
    // Narrow mine entrances give access to coal/iron without granting a starting tool.
    for(let x=70;x<G.constants.WORLD_W-30;x+=190) {
      if(Math.abs(x-center)<25)continue;
      for(let y=s.surfaceAt[x]-1;y<=65;y++) {put(s,x,y,B.LADDER);put(s,x+1,y,B.AIR);}
    }
    const structures=[];
    for(let x=100,n=0;x<G.constants.WORLD_W-80;x+=180,n++) {
      if(Math.abs(x-center)<60)continue;
      structures.push(structure(s,x,['graveyard','mill','witch_hut'][n%3]));
    }
    const home=hut(s,center,'start');
    s.horror={hut:home,structures,grace:18,spawnTick:0,time:0};
    s.player.x=center*T-s.player.w/2;s.player.y=home.floor*T-s.player.h;
    s.player.vx=0;s.player.vy=0;
    s.cycleTime=G.constants.DAY+G.constants.SUNSET+1;
    s.ui.noticeText='Заброшенная хижина. Здесь рассвет не наступит…';s.ui.noticeTimer=7;
    G.layers.initialize(s);
  }
  G.horrorWorld={generate};
})();
