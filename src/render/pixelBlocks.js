(() => {
  const G=window.MC2D, B=G.blocks.BLOCK;
  const ores=new Map([
    [B.COAL_ORE,['#262238','#4a4756']],[B.DEEP_ORE,['#80509e','#db9dff']],
    [B.IRON_ORE,['#b06a53','#ffc09a']],[B.GOLD_ORE,['#d89432','#ffe076']],
    [B.DIAMOND_ORE,['#22b1bf','#94ffeb']],[B.FRIENDSHIP_ORE,['#49ae78','#c8ff91']],
    [B.STEAM_ORE,['#7dbace','#e1ffff']],[B.INVISIBLE_ORE,['#b598f3','#ffe8ff']]
  ]);
  const names=new Map(Object.entries(B).map(([k,v])=>[v,k]));
  const cream='#ffe7a3',white='#efffff',green='#39734b',lime='#a3cd79',ink='#30334a';
  function paint(c,id,variant,frame,stage,mineral) {
    const name=names.get(id)||'';
    const r=(color,x,y,w=1,h=1)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
    const rand=i=>G.graphics.noise(i+id,variant+37);
    const spark=(x,y,color)=>{r(color,x-1,y,3);r(color,x,y-1,1,3);r(white,x,y);};
    const petals=(x,y,a,b)=>{r(a,x-2,y-1,5,3);r(a,x-1,y-2,3,5);r(b,x-1,y-2,2);r(cream,x,y);};
    if(id===B.LILY){
      r('#f2c6dc',4,8,2,2);r('#f2c6dc',9,8,2,2);
      r('#a3cd79',4,12,2);r('#39734b',11,13,2);return;
    }
    if(id===B.SEQUOIA_WOOD){
      r('#d37243',3,0,2,9);r('#522f30',10,5,3,11);r('#ee925b',6,10,1,5);
      r('#743433',5,5,4,3);r('#de7b4a',6,6,2);return;
    }
    if(ores.has(id)){
      mineral(c,id===B.DEEP_ORE?B.DEEPSTONE:B.STONE,variant);
      const [a,b]=ores.get(id);
      for(const [i,[u,v]] of [[2,2],[9,3],[6,9],[1,11],[12,10]].entries()){
        const x=u+Math.floor(rand(i)*2),y=v+Math.floor(rand(i+6)*2);
        r(ink,x,y,3,3);r(a,x-1,y,3,2);r(a,x,y-1,2,4);r(b,x,y-1,2);r(b,x-1,y);
      }
    } else if(name.endsWith('_PORTAL')||name.endsWith('_FRAME')||id===B.END_GATE||id===B.GOLDEN_GARDEN_SHELL){
      const base=G.blocks.BLOCK_COLORS[id]||'#86bad4';
      r(base,0,0,16,16);r('#282a5966',0,0,16,16);
      for(let i=0;i<4;i++){
        c.save();c.translate(8,8);c.rotate(i*Math.PI/2);c.translate(-8,-8);
        r(base,2,1,10,2);r(white,2,2,4);r(base,1,3,2,5);r(cream,3,4,2,2);
        c.restore();
      }
      if(name.endsWith('_PORTAL')||id===B.END_GATE){
        r(base,5,5,6,6);r(ink,7,5,2,6);spark(6+frame%4,7,white);
      }
    } else if(name.endsWith('_CRYSTAL')||name.endsWith('_CORE')||id===B.FRIENDSHIP_AMULET||id===B.ROOT_NODE){
      for(let i=0;i<5;i++){r('#29314f77',3+i,7-i,2,2);r('#29314f77',11-i,8+i,2,2);}
      spark(6,5+Math.floor(frame/4),cream);r(white,10,10,2);
    } else if([B.ASH,B.RED_EARTH,B.MOSS,B.MUD,B.PODZOL,B.ROOT_STONE,B.CORAL_STONE,B.MUSHROOM_SOIL,B.PATH,B.AUTUMN_GRASS,B.SUSPICIOUS_SAND].includes(id)){
      const a=G.blocks.BLOCK_COLORS[id]||'#d8b576';
      r(a,0,0,16,16);
      for(let i=0;i<14;i++){
        const x=Math.floor(rand(i)*13),y=Math.floor(rand(20+i)*14);
        r('#261e4044',x,y,3,2);r('#fff19b4d',x,y,2);
      }
      if(id===B.AUTUMN_GRASS||id===B.MOSS||id===B.PODZOL){
        for(let x=0;x<16;x+=2){
          r(id===B.MOSS?green:'#ae542b',x,0,2,3+Math.floor(rand(x)*3));
          r(id===B.MOSS?lime:'#efb049',x,0,2,1+x%3);
        }
      }
      if(id===B.SUSPICIOUS_SAND){r('#998054',5,5,4,3);r(cream,6,5,2);r('#866347',9,9,2,2);}
    } else if([B.SNOW,B.CLOUD,B.ICE,B.STEAM_WATER,B.INVISIBLE_BLOCK].includes(id)){
      const snow=id===B.SNOW||id===B.CLOUD;
      r(snow?'#e1f4ff':id===B.ICE?'#79bdd9':'#b0dfec',0,0,16,16);
      for(let i=0;i<8;i++){
        const x=Math.floor(rand(i)*13),y=Math.floor(rand(i+9)*14);
        r(i%2?white:'#78a5d252',x,y,3,2);r(white,x+1,y-1,2);
      }
      if(!snow)for(let i=0;i<6;i++)r(white,3+i,10-i,2);
      if(id===B.INVISIBLE_BLOCK)r('#c8b3f05c',0,0,16,16);
    } else if(name.includes('MUSHROOM')||name.includes('AGARIC')||id===B.CHANTERELLE){
      const small=name.startsWith('SMALL')||id===B.CHANTERELLE;
      if(small){r(cream,6,11,3,5);r(white,6,11,1,4);r(white,5,8,2);r(cream,9,9);}
      else if(name.endsWith('_CAP')){for(const [x,y] of [[2,3],[11,7],[6,12]]){r(white,x,y,3,2);r(cream,x+1,y-1);}}
      else {r('#392b493d',4,0,2,8);r(cream,8,6,2,7);r(white,9,6,1,3);}
    } else if(G.blocks.SAPLINGS.has(id)){
      const y=[11,7,2,-14,-14][stage];
      r('#955335',7,y+2,2,14-y);r('#ffcf7e',7,y+4,1,2);
      const species=G.farming.SPECIES.find(s=>s.id===id);
      const color=G.blocks.BLOCK_COLORS[B[species?.name+'_LEAF']]||green;
      r(color,3,y,5,3);r(color,8,y-2,5,4);r(lime,4,y,3);r(cream,9,y-2,2);
    } else if(name.endsWith('_FARMLAND')){
      for(let i=0;i<4;i++){r('#b27142',2+i%2*4,1+i*4,5);r('#543139',10,2+i*4,4,2);}
      if(stage>0)r(lime,5,-2,3);
    } else if(G.blocks.FLOWERS.has(id)||name.includes('FLOWER')&&id!==B.PINK_FLOWERS){
      r(green,7,7,2,9);r('#7db763',4,11,4,2);r(lime,9,9,3,2);
      petals(7,5,id===B.POPPY?'#f25961':id===B.CORNFLOWER?'#789afe':id===B.DAISY?white:'#ffb72b',white);
    } else if(id===B.CACTUS||id===B.REED||id===B.VINE||id===B.FERN||id===B.DRY_BUSH||name.includes('ALGAE')||name.includes('CORAL')||id===B.EMBER_SHRUB){
      const a=name.includes('CORAL')?cream:id===B.DRY_BUSH?'#dca366':lime;
      for(const [x,y] of [[5,8],[9,11],[6,13]]){r(a,x,y,2);r('#416561',x+1,y+1);}
    } else if(id===B.BERRY_BUSH||id===B.BERRY_BUSH_RIPE){
      for(const [x,y] of [[3,9],[6,5],[11,8]]){r(lime,x,y,2);r(id===B.BERRY_BUSH?green:'#ff8a78',x+1,y+1,2,2);}
    } else if(id===B.LEAF_LITTER||id===B.PINK_FLOWERS){
      r(id===B.LEAF_LITTER?'#eb8b38':'#ffb5d8',5,11,3,2);r(cream,6,10,2);
    } else if(id===B.CHEST||id===B.FURNACE||id===B.ALTAR||id===B.ECHO_SHARD_PEDESTAL){
      const chest=id===B.CHEST;
      r(chest?'#673745':ink,2,7,12,2);r(chest?'#e4a253':'#a9b5b7',2,3,9,2);
      r(chest?cream:'#83c7c9',6,7,4,4);r(ink,7,8,2,2);r(white,6,7,2);
      if(id===B.FURNACE){r(ink,3,8,10,6);r('#f5753c',5,11,6,2);r(cream,6,10,2,3);}
    } else if(id===B.LADDER||id===B.PILLAR||id===B.SEQUOIA_PLANK||id===B.ROOT_PLATFORM||id===B.HAY_BALE){
      for(let i=0;i<3;i++){r('#ffda8677',3,2+i*5,7);r('#40213c66',8,3+i*5,5);}
    } else if(id===B.TORCH){
      r('#ffcb54',6,4,4,3);r(white,7,3,2,3);r('#ff9748',frame%3+5,1);
    } else if(id===B.COBWEB){
      c.clearRect(0,0,16,16);
      for(let i=0;i<16;i++){r(white,i,i);r('#a1c8da',15-i,i);r('#a1c8da',7,i);r(white,i,7);}
      for(const x of [3,11]){r(white,x,4,1,7);r(white,4,x,7);}
    } else if(id===B.PILLOW){
      r('#dc89a9',3,10,9,2);r(white,4,7,6,2);r('#f7cbda',10,8,2,2);
    } else if(name.includes('PUMPKIN')||id===B.JACK_O_LANTERN||id===B.SCARECROW_HEAD){
      r('#7ca343',6,0,4,2);r(cream,3,4,2,4);r('#bc6728',12,9,2,4);
    } else if(name.includes('GIFT')||id===B.WRAPPED||id===B.SHOW_TABLE||id===B.CARVING_BENCH){
      r(cream,2,4,5);r(white,3,5,2);r('#72384966',11,9,3,4);
    } else if(id===B.FESTIVE_LEAF||id===B.TREE_STAR||id===B.FIRE_SEAL){
      spark(7,6,cream);r(white,11,10,2);
    } else if(name.includes('SNOWMAN')||id===B.WINTER_HEAD){
      r('#6ba4ca',3,11,2,2);r(white,5,10,3);r('#ff817a',10,11,2);
    }
  }
  G.pixelBlocks={paint};
})();
