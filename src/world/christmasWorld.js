(() => {
  const G = window.MC2D, B = G.blocks.BLOCK, I = G.items.ITEM;
  const { WORLD_H: H, TILE: T } = G.constants;
  const put = (s,x,y,id,layer=1) => G.world.setBlock(s,x,y,id,layer);
  function site(s,cx,width,kind,height=15) {
    const floor = s.surfaceAt[cx], x0 = cx-width, x1 = cx+width;
    for (let x=x0;x<=x1;x++) {
      for (let y=floor-height;y<floor;y++) put(s,x,y,B.AIR);
      for (let y=floor;y<=floor+4;y++) put(s,x,y,y===floor?B.SNOW:B.DIRT);
      s.surfaceAt[x]=floor;
    }
    const result={kind,x0,x1,floor};s.christmas.structures.push(result);return result;
  }
  function snowman(s,x,floor) {
    put(s,x,floor-1,B.SNOWMAN_BODY);put(s,x,floor-2,B.SNOWMAN_HEAD);
    s.christmas.structures.push({kind:'snowman',x0:x,x1:x,floor});
  }
  function tree(s,cx) {
    const a=site(s,cx,8,'christmas_tree');
    for(let k=1;k<=9;k++)put(s,cx,a.floor-k,B.SPRUCE_WOOD,3);
    for(let k=3;k<=9;k++) {
      const radius=Math.floor((10-k)/2);
      for(let dx=-radius;dx<=radius;dx++) if(dx || k===9)put(s,cx+dx,a.floor-k,
        (dx+k)%3===0?B.FESTIVE_LEAF:B.SPRUCE_LEAF,2);
    }
    put(s,cx,a.floor-10,B.TREE_STAR,2);
    put(s,cx-4,a.floor-1,B.GIFT);
    return a;
  }
  function house(s,cx,floor,width=6) {
    for(let x=cx-width;x<=cx+width;x++) {
      put(s,x,floor,B.PLANK);
      put(s,x,floor-6,B.SPRUCE_WOOD);
      put(s,x,floor-7,B.SNOW);
      for(let y=floor-5;y<floor;y++)put(s,x,y,B.PLANK,3);
    }
    for(let y=floor-5;y<floor-2;y++) {put(s,cx-width,y,B.SPRUCE_WOOD);put(s,cx+width,y,B.SPRUCE_WOOD);}
    put(s,cx-width+2,floor-1,B.TORCH,2);put(s,cx+width-2,floor-1,B.PILLOW);
    put(s,cx-2,floor-4,B.ICE,2);put(s,cx+2,floor-4,B.ICE,2);
  }
  function spawn(s,kind,x,floor) {
    const m=G.christmas.createMob(kind,x*T,0);m.y=floor*T-m.h;s.christmasMobs.push(m);return m;
  }
  function santaHouse(s,cx) {
    const a=site(s,cx,13,'santa_house');house(s,cx,a.floor,9);
    put(s,cx-5,a.floor-1,B.FURNACE);G.furnaceSystem.ensureFurnaceAt(s,cx-5,a.floor-1);
    put(s,cx-3,a.floor-1,B.CHEST);
    const chest=G.chestSystem.ensureChestAt(s,cx-3,a.floor-1);
    [[B.PLANK,12],[I.STICK,6],[I.BREAD,3],[I.FIREFLY_JAR,3],[I.GLASS_JAR,1],
      [I.DOUGH,10],[I.BERRIES,2],[I.PUMPKIN_FRUIT,2],[B.SCARECROW_HEAD,1],[I.COAL,4]].forEach(([id,count],i)=>chest.slots[i]=G.inventory.createItemStack(id,count));
    put(s,cx+3,a.floor-1,B.CARVING_BENCH);
    spawn(s,'santa',cx+12,a.floor);
    snowman(s,cx-12,a.floor);
  }
  function pen(s,cx) {
    const a=site(s,cx,14,'reindeer_pen');
    for(let x=a.x0;x<=a.x1;x++) {
      if(x%3===0)for(let y=a.floor-3;y<a.floor;y++)put(s,x,y,B.SPRUCE_WOOD,2);
      put(s,x,a.floor-2,B.PLANK,2);
      if(x<=cx) {put(s,x,a.floor-5,B.PLANK);put(s,x,a.floor-6,B.SNOW);}
    }
    for(const dx of [-8,-2,5])spawn(s,'reindeer',cx+dx,a.floor);
    for(let x=cx-8;x<cx-4;x++)put(s,x,a.floor-1,B.HAY_BALE,2);
    snowman(s,a.x1+1,s.surfaceAt[a.x1+1]);
  }
  function village(s,cx) {
    const a=site(s,cx,38,'winter_village');
    for(const dx of [-26,0,26]) {
      house(s,cx+dx,a.floor);
      s.humans.push({id:`christmas-villager-${cx+dx}`,x:(cx+dx+8)*T,y:a.floor*T-24,w:12,h:24,hp:5,vx:0,vy:0,onGround:false,
        role:'villager',profession:'farmer',palette:{body:'#497c83',accent:'#d34f54',hat:'#b94b51'},dir:1,state:'idle',layer:1});
      put(s,cx+dx+9,a.floor-1,B.BERRY_BUSH_RIPE);
    }
    snowman(s,cx-12,a.floor);snowman(s,cx+12,a.floor);
    spawn(s,'snowman',cx+15,a.floor);
  }
  function cave(s,cx) {
    const a=site(s,cx,20,'ice_cave',5),cy=a.floor+14;
    for(let x=cx-17;x<=cx+17;x++)for(let y=cy-7;y<=cy+7;y++) {
      const d=((x-cx)/17)**2+((y-cy)/7)**2;
      if(d<=1.12)put(s,x,y,d>.74?B.ICE:B.AIR);
    }
    // A ladder gives a safe route all the way from snow to the cave floor.
    for(let y=a.floor-1;y<cy+6;y++){put(s,cx-10,y,B.LADDER);put(s,cx-9,y,B.AIR);}
    for(const dx of [-7,0,8]) {
      put(s,cx+dx,cy+5,B.ICE);put(s,cx+dx,cy+4,B.ICE);put(s,cx+dx,cy-5,B.ICE);
      put(s,cx+dx+2,cy+4,B.TORCH,2);
    }
  }
  function generate(s) {
    s.world=G.world.createGrid();s.blockLayers={};s.wildlife=[];
    s.christmas={structures:[]};s.christmasMobs=[];s.christmasProgress=0;
    const center=Math.floor(G.constants.WORLD_W/2),phase=Math.random()*6;
    for(let x=0;x<G.constants.WORLD_W;x++) {
      const floor=30+Math.round(Math.sin(x/40+phase)*2+Math.sin(x/13)*.8);
      s.surfaceAt[x]=floor;s.biomeAt[x]='snow_plains';s.climateAt[x]='cold';
      for(let y=floor;y<H;y++) {
        let id=y===H-1?B.BEDROCK:y===floor?B.SNOW:y<floor+5?B.DIRT:B.STONE;
        if(y>floor+7&&y<H-2) {
          const r=Math.random();
          if(r<.035)id=B.COAL_ORE;else if(r<.058)id=B.IRON_ORE;
          else if(r<.062&&y>65)id=B.GOLD_ORE;else if(r<.067&&y>85)id=B.DIAMOND_ORE;
          if(Math.abs(y-(63+Math.sin(x/21+phase)*5))<2 || Math.abs(y-(102+Math.sin(x/32)*6))<2)id=B.AIR;
        }
        s.world[y][x]=id;
      }
    }
    santaHouse(s,center-20);tree(s,center+15);pen(s,center+70);village(s,center+160);cave(s,center-160);
    for(let x=60;x<G.constants.WORLD_W-40;x+=120+Math.floor(Math.random()*35)) {
      if(s.christmas.structures.some(a=>x>=a.x0-20&&x<=a.x1+20))continue;
      tree(s,x);
      if(Math.random()<.7)spawn(s,'snowman',x+6,s.surfaceAt[x+6]);
    }
    for(let x=12;x<G.constants.WORLD_W-12;x+=12+Math.floor(Math.random()*9)) {
      if(Math.abs(x-center)<6 || s.christmas.structures.some(a=>x>=a.x0-6&&x<=a.x1+6))continue;
      const floor=s.surfaceAt[x];
      for(let k=1;k<=7;k++)put(s,x,floor-k,B.SPRUCE_WOOD,3);
      for(let k=3;k<=7;k++)for(let dx=-Math.floor((8-k)/2);dx<=Math.floor((8-k)/2);dx++)
        if(dx||k===7)put(s,x+dx,floor-k,B.SPRUCE_LEAF,2);
      if(x%3===0)put(s,x+4,s.surfaceAt[x+4]-1,B.BERRY_BUSH_RIPE);
    }
    for(let x=50;x<G.constants.WORLD_W-30;x+=140) {
      const sheep=G.animalsEntity.createSheep(x,s.surfaceAt[x]-1);sheep.y=s.surfaceAt[x]*T-sheep.h;s.animals.push(sheep);
    }
    spawn(s,'snowman',center+5,s.surfaceAt[center+5]);
    s.zombies.push({x:(center+8)*T,y:s.surfaceAt[center+8]*T-24,w:12,h:24,vx:0,vy:0,hp:3,dir:1,onGround:false,layer:1});
    // Keep the central spawn outside structures, with natural snow underfoot.
    const floor=Math.min(s.surfaceAt[center-1],s.surfaceAt[center]);
    for(let x=center-1;x<=center;x++) {
      for(let y=floor-3;y<floor;y++)put(s,x,y,B.AIR);
      put(s,x,floor,B.SNOW);s.surfaceAt[x]=floor;
    }
    s.player.x=center*T-s.player.w/2;s.player.y=floor*T-s.player.h;s.player.vx=0;s.player.vy=0;
    s.ui.noticeText='С Новым годом! Здесь все дружат. Подарки ждут под ёлками.';s.ui.noticeTimer=7;
    const siteVillage=s.christmas.structures.find(a=>a.kind==='winter_village');
    const sites = s.christmas.structures.filter(a => a.kind === 'christmas_tree').map(a => ({
      x: (a.x0 + a.x1) / 2, floor: a.floor, offsets: [-2, 2, 4], santa: a,
    }));
    G.winter.trees(s,[{type:'winter_village',bounds:siteVillage}], sites);
    G.layers.initialize(s);
  }
  G.christmasWorld={generate};
})();
