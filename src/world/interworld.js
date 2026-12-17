(() => {
  const G=window.MC2D, B=G.blocks.BLOCK;
  const {setBlock,blockSolid}=G.world;
  // Generation only. Clear old layer metadata before changing a tile's depth.
  function brush(s,c=0,f=0){
    return (dx,h,id,l=1)=>{
      const x=c+dx,y=f-h;
      if(!s.world[y] || x<1 || x>=s.world[y].length-1)return;
      if(G.layers.at(s,x,y)!==l)setBlock(s,x,y,B.AIR);
      setBlock(s,x,y,id,l);
    };
  }
  function landscape(s,floor,ceil,ash,garden){
    const p=brush(s),rand=G.math.rand;
    const ranges=[ash,garden],width=s.world[0].length,center=Math.floor(width/2);
    for(let i=100;i<width-110;i+=Math.floor(rand(225,430))){
      if(i>center-430&&i<center+450)continue;
      ranges.push({x0:i,x1:i+Math.floor(rand(54,108)),garden:rand(0,1)<.5});
    }
    garden.garden=true;
    for(const r of ranges){
      for(let x=r.x0;x<=r.x1;x++){
        const d=Math.min(x-r.x0,r.x1-x),g=r.garden;
        s.biomeAt[x]=g?'blazing_gardens':'ash_fields';
        const y=floor[x]=Math.round(42+Math.min(1,d/9)*Math.sin(x/6)*(g?2:4));
        for(let j=ceil[x]+1;j<y+6;j++)p(x,-j,j<y?B.AIR:g?B.RED_EARTH:j<y+2?B.ASH:B.ASH_STONE);
      }
      for(let x=r.x0+4;x<r.x1-4;x+=Math.floor(rand(8,15))){
        if(r===ash&&Math.abs(x-r.x0-32)<11)continue;
        const g=r.garden,y=floor[x],h=Math.floor(rand(6,11));
        for(let j=1;j<=h;j++)p(x,j-y,g?B.RED_EARTH:B.BLACKSTONE,3);
        for(const a of [-1,1])for(let i=1;i<=3;i++)p(x+a*i,h-y-3+i,g?B.ASH_STONE:B.BLACKSTONE,3);
        if(g)for(let i=-4;i<=4;i++)for(let j=-2;j<=2;j++){
          if(i*i+j*j*3<=16)p(x+i,h-y+j,j===2?B.EMBER_FLOWER:j<0?B.RED_EARTH:B.EMBER_SHRUB,3);
        }
        for(let i=1;i<=4;i++)p(x+4,i-y,g?B.EMBER_FLOWER:B.DRY_BUSH,3);
      }
    }
    for(let x=4;x<width-10;x+=Math.floor(rand(6,18))){
      const n=Math.floor(rand(3,10));
      for(let j=0;j<n;j++)for(let i=-1;i<=1;i++)if(j<n-4*Math.abs(i))p(x+i,-ceil[x]-j,B.BASALT);
      if(s.biomeAt[x]==='blazing_gardens')for(let j=0;j<6;j++)p(x,-ceil[x]-n-j,B.VINE,3);
      if(s.biomeAt[x]==='lava_lake'){
        for(let k=ceil[x]+n;k<floor[x];k++)p(x,-k,B.LAVA,3);
      }
    }
  }

  function house(s,kind,c,y,r,v,bedX=c-r+2){
    const wet=kind==='water',sky=kind==='air',fire=kind==='fire';
    const [wall,trim,back,light]={
      water:[B.WATER_FRAME,B.CORAL_STONE,B.BLUE_CORAL,B.GLOW_ALGAE],
      air:[B.CLOUD,B.SANDSTONE,B.PLANK,B.GOLDEN_FLOWER],
      fire:[B.BLACKSTONE,B.BASALT,B.RED_EARTH,B.TORCH],
      underground:[B.DEEPSTONE,B.ROOT_STONE,B.PLANK,B.TORCH]
    }[kind];
    const p=brush(s,c,y),height=5+(v%2);
    for(let x=-r-1;x<=r+1;x++){
      const d=Math.abs(x),t=Math.max(0,1-d*d/(r*r));
      const roof=height+Math.round(wet||kind==='underground'?(2+v%3)*Math.sqrt(t):
        (r-d+1)*(v===2?.35:.64)+(v===3&&d===r?2:0));
      for(let h=1;h<=11;h++)p(x,h,wet?B.WATER:B.AIR);
      p(x,0,d===r?trim:wall);
      if(d>r){p(x,height,trim);continue;}
      for(let h=1;h<roof;h++){
        if(d===r&&h>=4)p(x,h,wall);
        else if(d===r-1||h===height-1||d===0)p(x,h,h%4?trim:wall,2);
        else if(!wet&&(h===1||h>=height))p(x,h,back,2);
      }
      p(x,roof,wall);
      if(d===0||d===r||v===1&&d===2)p(x,roof+1,wet?B.GOLD_CORAL:trim);
      if(d===r-2)p(x,4,light,2);
      if(d===r-1)p(x,1,wet?(v%2?B.PINK_CORAL:B.BLUE_CORAL):sky?B.PINK_FLOWERS:trim,2);
    }
    p(bedX-c,1,B.PILLOW);
    if(sky)p(r-2,1,B.CHEST);
    if(fire||kind==='underground')p(r-2,1,B.FURNACE,2);
  }

  function shrine(s,c,y,kind){
    const sky=kind==='sky',main=kind==='main',r=sky?10:main?9:7;
    const p=brush(s,c,y),stone=sky?B.AIR_ENTRANCE_FRAME:main?B.MAIN_WELL_FRAME:B.WATER_FRAME;
    const trim=sky?B.SANDSTONE:B.CORAL_STONE;
    for(let x=-r;x<=r;x++){
      const d=Math.abs(x),h=(sky?10:main?11:8)-Math.floor(d*d/(2*r));
      for(let j=1;j<=h+1;j++){
        if(!sky&&j<=(main?4:2)&&d<= (main?3:4))continue;
        p(x,j,main?B.WATER:B.AIR);
      }
      if(d===r-1||main&&d===5)for(let i=1;i<h;i++)p(x,i,i===1||i===h-1?trim:stone,2);
      p(x,h,stone);p(x,h+1,trim);
      if(d===r-2)p(x,h-2,sky?B.GOLDEN_FLOWER:B.GLOW_ALGAE,2);
      if(sky){
        p(x,0,d<2?stone:B.CLOUD);
        for(let i=1;i<5-Math.floor(d/2);i++)p(x,-i,B.CLOUD);
        if(d>=5)p(x,d-3,trim,2);
      }else if(d>=(main?4:5)){p(x,0,trim);p(x,1,main?B.GOLD_CORAL:stone,2);}
    }
  }
  function fire(s){
    const m=s.fireWorldMeta,d=s.fireDungeon,c=m.portalX,f=m.castle.floorY,a=d.access.shaftX;
    const p=brush(s,0,f);
    m.piers=[];m.houses=[];
    for(let x=a-6;x<m.castle.x0;x++){
      const u=x-c,span=20,offset=Math.abs(((u+400)%span)-10);
      const pier=offset<=1;
      for(let j=1;j<=9;j++)if(s.world[f-j][x]!==B.FIRE_PORTAL)p(x,j,B.AIR);
      p(x,0,u%5?B.BLACKSTONE:B.BASALT);p(x,-1,B.BLACKSTONE);
      for(let j=2;j<34;j++){
        if(j>2+Math.floor(offset*offset/20)&&!pier)break;
        const id=s.world[f+j][x];
        if(blockSolid(id)&&j>6)break;
        p(x,-j,j%6===0?B.ASH_STONE:B.BASALT);
      }
      if(offset===0){
        m.piers.push(x);
        for(let j=1;j<=6;j++)p(x,j,j===5?B.RED_EARTH:B.BASALT,2);
        p(x,7,B.TORCH);
      }else if(Math.abs(u)>12){
        p(x,1,B.BLACKSTONE,2);
        if(u%3===0)p(x,2,B.ASH_STONE,2);
        p(x,7-Math.floor(offset*(20-offset)/29),B.BASALT,2);
      }
    }
    // Clear the original shell before placing the portal arch.
    for(let x=-12;x<=12;x++){
      const b=Math.abs(x),h=15-Math.floor(b/2);
      for(let j=1;j<=17;j++)p(c+x,j,B.AIR);
      for(let j=1;j<h;j++)if(b>=7&&b<=9||b===4||j===h-1)p(c+x,j,b===8||j===h-1?B.RED_EARTH:B.BASALT,2);
      p(c+x,h,B.BLACKSTONE);p(c+x,h+1,B.ASH_STONE);
      if(b===9||b===4)p(c+x,h+2,B.TORCH);
    }
    p(c,f-m.portalY,B.FIRE_PORTAL);
    for(let i=0;i<4;i++){
      const x=c-30-24*i;
      house(s,'fire',x,f,6,i);m.houses.push({x,y:f});
      s.fireGuards.push({x:x*16,y:f*16-24,w:14,h:24,hp:30,vx:0,vy:0,dir:1,role:'guard',home:x});
    }
    const q=brush(s,d.centerX,d.y1-2);
    for(let x=-23;x<=23;x++){
      const b=Math.abs(x),h=17-Math.floor(b*b/70);
      for(let j=-2;j<=18;j++){
        const id=j<=0?(b>6&&b<13&&j<0?B.LAVA:B.BLACKSTONE):j>=h||b>=22?B.BLACKSTONE:B.AIR;
        q(x,j,id);
      }
      for(let j=1;j<h;j++){
        if([6,7,14,15,20].includes(b))q(x,j,j%6===1?B.RED_EARTH:B.BASALT,2);
        else if(j===h-1||j===1||b%3===1&&j>h-6)q(x,j,B.ASH_STONE,2);
      }
      if(b===11||b===18)q(x,5,B.TORCH);
    }
    d.x0=d.centerX-23;d.x1=d.centerX+23;d.y0=d.y1-20;
    d.cageY1=d.y1-3;d.cageY0=d.cageY1-8;
    for(let i=-4;i<=4;i++){
      q(i,1,B.FIRE_SEAL);q(i,9,B.FIRE_SEAL);
      q(-4,i+5,B.FIRE_SEAL);q(4,i+5,B.FIRE_SEAL);
    }
    q(0,2,B.FIRE_SEAL);
    for(let x=-2;x<=2;x++)for(let j=1;j<=6;j++)q(x,j+9,B.AIR);
    for(let y=f-1;y<d.y1-2;y++)for(let x=a-1;x<=a+2;x++)p(x,f-y,B.LADDER);
    for(const [i,g] of s.fireGuards.entries()){
      g.id='guard-'+i;g.profession=i%2?'cinder':'basalt';g.outfit=i%5;
      g.home??=Math.floor(g.x/16);
    }
    for(let x=a;x<=m.castle.throneX;x++)for(let j=1;j<=4;j++){
      const id=G.world.getBlock(s,x,f-j,1);
      if(blockSolid(id))p(x,j,id,2);
    }
    m.fireDungeon={...d};
  }
  function tree(s){
    const m=s.endWorldMeta,c=m.centerX,p=brush(s,c,0),wood=B.GREAT_TREE_WOOD;
    const random=G.random.createSeededRandom(s.worldMeta.seed+':end:branches');
    const bend=s.worldMeta.newGeneration?random()*6:0;
    for(let y=1;y<127;y++)for(let x=-42;x<=42;x++)p(x,-y,B.AIR);
    for(let y=17;y<=117;y++){
      const radius=4+Math.floor((y-10)/20),dx=Math.round(2*Math.sin(y/13+bend));
      for(let x=-radius;x<=radius;x++)p(x+dx,-y,wood,3);
    }
    for(const a of [-1,1]){
      for(let i=0;i<37;i++){
        const y=108+Math.floor(i*.38+2*Math.sin(i/5));
        for(let j=0;j<7-i/6;j++)p(i*a,-y-j,wood);
      }
    }
    for(let n=0;n<12;n++){
      const a=n%2?-1:1,y=107-n*8,len=s.worldMeta.newGeneration?12+Math.floor(random()*16):16+Math.round(6*Math.sin(n*2));
      for(let i=-3;i<=len;i++){
        const h=-y+Math.floor(Math.max(0,i)/5);
        p(i*a,h,wood);
        if(i<len-3)p(i*a,h-1,wood,3);
        if(i===len-2)for(let j=1;j<=5;j++)p(i*a,h-j,B.VINE);
      }
      for(let i=-4;i<=4;i++)for(let j=-2;j<=2;j++)if(i*i+4*j*j<=16)
        p((len+3+i)*a,-y+4+j,B.MOSS,3);
    }
    for(const [x,y,r] of [[-21,21,12],[23,18,13],[-9,12,16],[8,11,17],[0,8,14]]){
      for(let i=-r;i<=r;i++)for(let j=-6;j<=6;j++)
        if(i*i/r/r+j*j/36<=1)p(x+i,-y+j,B.MOSS,3);
    }
    for(let x=-7;x<=7;x++){p(x,-107,wood);p(x,-17,wood);}
    for(let x=-14;x<=14;x++)p(x,-63,wood);
    // Two continuous vine lanes with a clear landing beside each one.
    for(let y=16;y<107;y++){
      p(0,-y,B.VINE);p(1,-y,B.VINE);
    }
    for(let x=-4;x<5;x++)p(x,-107,wood);
    p(0,-16,B.CHEST);
    m.spawnY=104;s.player.y=m.spawnY*16;
  }
  function finish(s){
    const k=s.activeDimension,m=s[k+'WorldMeta'];
    if(k==='fire')fire(s);
    if(k==='end')tree(s);
    if(k==='water'||k==='air'){
      m.houses.forEach((h,i)=>house(s,k,h.centerX,h.baseY,Math.floor((h.x1-h.x0)/2),i%4,h.bedX));
      if(k==='air'){
        // Keep the landing solid and put the gateway above the floor of the central house.
        m.portalY-=2;
        brush(s,m.portalX,m.portalY)(0,0,B.AIR_DIMENSION_PORTAL);
      }
      (k==='water'?s.waterfolk:s.windfolk).forEach((e,i)=>e.outfit=i%5);
    }
    if(k==='underground'){
      m.residents=[];
      for(let i=0;i<4;i++){
        const x=m.castle.centerX-64+i*19+(i>1?63:0),y=m.castle.floorY;
        const p=brush(s,x,y);
        for(let j=-8;j<=8;j++)for(let h=-9;h<=10;h++)p(j,h,h>0?B.AIR:B.DEEPSTONE);
        house(s,k,x,y,6,i);
        m.residents.push({id:'deep-'+i,profession:'deep',x:x*16,y:y*16-20,w:14,h:20,home:x,outfit:i,dir:1});
      }
    }
  }
  G.interworld={finish,shrine,landscape};
})();
