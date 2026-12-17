(() => {
  const G=window.MC2D, B=G.blocks.BLOCK;
  // Local coordinates run up from the floor. Rear masonry never obstructs the route.
  function brush(s,c,f) {
    return (x,h,id,layer=1)=>{
      x+=c;
      const y=f-h;
      if(G.layers.at(s,x,y)!==layer) G.world.setBlock(s,x,y,B.AIR);
      G.world.setBlock(s,x,y,id,layer);
    };
  }

  function tower(s,c,f) {
    const p=brush(s,c,f), side=Math.random()<.5?1:-1;
    const breach=12+Math.floor(Math.random()*5);
    for(let x=-11;x<=11;x++){
      const d=Math.abs(x);
      for(let h=1;h<=35;h++)p(x,h,B.AIR);
      for(let h=-4;h<=0;h++)p(x,h,B.ASH_STONE);
      if(d>9){p(x,1,d===10?B.DARK_BRICK:B.COALS);continue;}
      for(let h=1;h<=32;h++){
        const w=h<8?9:h<20?8:7;
        if(d>w || (x*side>2 && (Math.abs(h-breach)<d-3||h>33-d)))continue;
        if(d===w && h>4)p(x,h,B.DARK_BRICK);
        else if(d===w-1 || d===3)p(x,h,B.CHAR_LOG,2);
        else if(h%6===2 || (d<3&&h%6===0))p(x,h,B.CHAR_BOARD,2);
      }
      if(d<=7 && x*side<4 && d%3!==1)p(x,33,B.DARK_BRICK);
      if(d<=7)p(x,1,B.DARK_BRICK);
    }
    for(let i=0;i<5;i++){
      const h=1+i*6,w=9-Math.floor(i/2);
      for(let x=-w;x<=w;x++)if(i!==2||Math.abs(x)>1)p(x,h,i===0||i===4?B.DARK_BRICK:B.CHAR_BOARD);
      const ladder=i%2?5:-5;
      p(-ladder,h+2,B.TORCH);
      p(3*side,h+1,B.COALS);
    }
    for(let i=0;i<4;i++)for(let y=2+i*6;y<=7+i*6;y++)p(i%2?5:-5,y,B.LADDER);
    p(1,8,B.PILLOW);p(-2,8,B.PILLOW);
    for(let x=-2;x<=2;x++)p(x,20,B.CHAR_LOG,2);
    for(let x=-4;x<=4;x++)p(x,30,B.DARK_BRICK);
    for(let h=26;h<=30;h++)p(-3,h,B.LADDER);
    return {x0:c-11,x1:c+11,topY:f-34};
  }

  function vault(s,c,y) {
    const p=brush(s,c,y+2);
    for(let x=-13;x<=13;x++){
      const d=Math.abs(x),roof=12-Math.floor(d/4);
      for(let h=0;h<=roof;h++){
        if(!h||h===roof||d===13)p(x,h,B.DARK_BRICK);
        else if(d===5||d===10)p(x,h,h===1||h===roof-1?B.ASH_STONE:B.BASALT,2);
        else p(x,h,B.AIR);
      }
      if(d<3)p(x,1,B.ASH_STONE);
      if(d===4)p(x,1,B.COALS);
      if(d===8)p(x,2,B.TORCH);
    }
    for(const a of [-1,1]){
      for(let h=1;h<=4;h++)p(a*7,h,B.BLACKSTONE,2);
      p(a*7,5,B.COALS);p(a*6,3,B.CHAR_LOG,2);
    }
    for(let h=1;h<=15;h++)p(-11,h,B.LADDER);
    p(-11,16,B.ASH);
  }

  function sanctum(s,c,f,roots) {
    const p=brush(s,c,f),w=22;
    const room={x0:c-w,x1:c+w,y0:f-25,y1:f,centerX:c,coreX:c,coreY:f-3,ancient:true};
    for(let x=-w;x<=w;x++){
      const d=Math.abs(x),roof=25-Math.floor(d*.38+d*d*.012);
      for(let h=0;h<=roof+1;h++){
        const rim=h===0||h>=roof||(d===w&&h>5);
        p(x,h,rim?(roots?B.ROOT_BRICK:h===roof?B.ECHO_CARVED:B.ECHO_BRICK):B.AIR);
      }
      if(d<=6)p(x,1,roots?B.ROOT_STONE:B.ECHO_BRICK);
      if(d<=3)p(x,2,roots?B.GREAT_ROOT:B.ECHO_CARVED);
      if(d===w)for(let h=1;h<=5;h++)for(let j=1;j<=3;j++)p(x+Math.sign(x)*j,h,B.AIR);
      if(roots)continue;
      // Stepped galleries and buttresses are actual mineable masonry.
      if(d>=9){
        const spring=12-Math.min(Math.abs(d-13),Math.abs(d-19));
        for(let h=spring;h<roof;h++)p(x,h,h===spring?B.ECHO_BRICK:B.DEEPSTONE,2);
        if(d===10||d===16||d===21){
          for(let h=1;h<roof;h++)p(x,h,h%6===1?B.ECHO_CARVED:B.ECHO_COLUMN,2);
          for(const j of [-1,1])for(const h of [1,2,9,10])p(x+j,h,B.ECHO_BRICK,2);
        }
      }
      if(d<=9){
        const arch=21-Math.floor(d*.8);
        p(x,arch,B.ECHO_BRICK,2);
        p(x,arch+1,d%3===0?B.ECHO_CARVED:B.ECHO_STONE,2);
        if(d===8)for(let h=1;h<arch;h++)p(x,h,B.ECHO_COLUMN,2);
      }
      if([4,5,11,12,14,17,18,19].includes(d))p(x,d<=5?2:1,B.ECHO_CLUSTER);
      if(d<7)p(x,0,B.ECHO_WIRE);
    }
    if(!roots){
      for(const a of [-1,1]){
        for(const x of [13,19]){
          const h=x===13?5:3;
          for(let j=1;j<=h;j++)p(a*x,j,B.ECHO_STONE,2);
          p(a*x,h+1,B.ECHO_CLUSTER);
          p(a*x,9,B.TORCH);
        }
        for(let h=1;h<=5;h++)p(6*a,h,B.ECHO_WIRE,2);
        p(a*6,6,B.ECHO_SHARD_PEDESTAL,2);
        p(a*6,7,B.ECHO_CLUSTER);
        for(let j=1;j<=3;j++)p(a*(6+j),4+j,B.ECHO_BRICK,2);
        p(a*9,8,B.TORCH);
      }
      // A hanging geode with a hollow centre. No scenery painted over the grid.
      for(let h=4;h<=8;h++)p(0,h,B.ECHO_WIRE,2);
      for(let h=9;h<=19;h++){
        const span=Math.floor((5-Math.abs(14-h))*.8);
        for(let x=-span;x<=span;x++){
          const edge=Math.abs(x)===span;
          p(x,h,edge?B.ECHO_CARVED:!x?B.ECHO_COLUMN:B.ECHO_STONE,2);
        }
      }
      p(0,12,B.ECHO_SHARD_PEDESTAL,2);
      p(0,13,B.ECHO_CLUSTER);
      for(const a of [-1,1])p(a*5,14,B.TORCH);
      p(0,3,B.ECHO_CORE);
    }else{
      room.nodes=[];
      for(const a of [-1,1]){
        for(let h=1;h<=19;h++){
          const x=a*Math.round(15+2*Math.sin(h*.46)-Math.max(0,h-13));
          for(let j=-1;j<=1;j++)p(x+j,h,j?B.GREAT_ROOT:B.LIVE_ROOT,2);
        }
        for(let j=1;j<=13;j++)p(a*j,3+Math.floor(j/3),B.LIVE_ROOT,2);
        for(let x=8;x<=12;x++)p(a*x,6,B.ROOT_BRICK);
        for(let h=1;h<=6;h++)p(a*8,h,B.GLOW_VINE);
        for(let h=12;h<=18;h++)p(a*12,h,B.GLOW_VINE);
        p(a*11,7,B.ROOT_NODE);
        room.nodes.push({tx:c+a*11,ty:f-7});
        p(a*5,2,B.SMALL_GLOW_MUSHROOM);
      }
      for(let h=4;h<=23;h++)p(0,h,B.LIVE_ROOT,2);
      for(let h=1;h<=16;h++)p(3,h,B.GLOW_VINE);
      for(let x=-3;x<=2;x++)p(x,16,B.GREAT_ROOT);
      p(0,17,B.ROOT_NODE);room.nodes.push({tx:c,ty:f-17});
      p(0,3,B.ROOT_CORE);
      for(let h=1;h<=30;h++)p(-19,h,B.GLOW_VINE);
    }
    return room;
  }

  function cave(s,c,w,kind){
    const p=brush(s,c,49), wet=kind==='shrine';
    const r={kind,x0:c-w,x1:c+w,y0:39,y1:49,ancient:true};
    for(let x=-w;x<=w;x++){
      const d=Math.abs(x);
      for(let h=0;h<=10;h++){
        const wall=h===0||h===10||d===w||h>=9&&d>=w-3;
        const stone=wet?(h===10?B.MOSS:B.WET_BRICK):(h===9?B.DUNE_GOLD:B.DUNE_BRICK);
        p(x,h,wall?stone:wet&&h<=4?B.WATER:B.AIR);
      }
      if(d===w)for(let h=wet?5:3;h<=7;h++)for(let j=0;j<=1;j++)p(x+Math.sign(x)*j,h,B.AIR);
      if(d===w-4||d===4)for(let h=wet?5:1;h<=8;h++)p(x,h,wet?B.OLD_BRICK:h%3?B.DUNE_CARVED:B.DUNE_GOLD,2);
      if(wet){
        if(d===w-2)for(let h=7;h<=8;h++)p(x,h,B.VINE);
      }else{
        const height=Math.max(1,4-(w-d));
        if(d<w)for(let h=1;h<=height;h++)p(x,h,h===1&&d%3===0?B.SUSPICIOUS_SAND:B.SAND);
        if(d<3)p(x,1,B.DUNE_GOLD);
        if(d===5||d===w-3)p(x,2,B.AMPHORA);
        if(d===3)p(x,3,B.TORCH);
        if(d<4)p(x,9,d%2?B.DUNE_CARVED:B.DUNE_GOLD);
      }
    }
    if(wet){
      r.order=[0,1,2];r.progress=0;r.open=false;
      for(let i=2;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));
        [r.order[i],r.order[j]]=[r.order[j],r.order[i]];
      }
      r.plates=[{x:c-w+2,y:47},{x:c-3,y:48},{x:c+4,y:47}];
      for(const {x,y} of r.plates)p(x-c,49-y,B.RUNE);
      for(let x=-1;x<=1;x++)p(x,3,B.OLD_BRICK);
      p(0,4,B.ALTAR);
      for(let x=w-4;x<=w;x++)for(let h=0;h<=4;h++)
        if(x===w-4||x===w||h===0||h===4)p(x,h,B.SEALED);
    }else r.coffin={x:(c-2)*16,y:45*16,w:64,h:32,stage:'closed'};
    s.cavesMountains.structures.push(r);
    return true;
  }
  G.ancientSites={tower,vault,sanctum,cave};
})();
