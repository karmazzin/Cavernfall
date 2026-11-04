(() => {
  const G=window.MC2D, B=G.blocks.BLOCK;
  const {WORLD_W,WORLD_H}=G.constants;
  const BIOMES=['swamp','jungle','mixed_forest','conifer_forest'];
  const climate=b=>b==='jungle'?'warm':b==='conifer_forest'?'cold':'temperate';
  function ensureBands(state) {
    for(const biome of BIOMES) {
      if(state.biomeAt.includes(biome)) continue;
      const totals={}; for(const b of state.biomeAt) totals[b]=(totals[b]||0)+1;
      let candidates=[];
      for(const width of [110,80,60]) {
        for(let start=12;start<WORLD_W-width-12;start+=4) {
          const counts={};let allowed=true;
          for(let x=start;x<start+width;x++) {
            const b=state.biomeAt[x];
            if(b==='volcano'||b==='mountains'||b==='snowy_peaks'||BIOMES.includes(b)){allowed=false;break;}
            counts[b]=(counts[b]||0)+1;
          }
          if(allowed && Object.entries(counts).every(([b,n])=>totals[b]-n>=Math.min(40,totals[b]))) candidates.push({start,width});
        }
        if(candidates.length)break;
      }
      if(!candidates.length)continue;
      const {start,width}=candidates[Math.floor(Math.random()*candidates.length)];
      for(let x=start;x<start+width;x++) {
        const edge=Math.min(1,(x-start+1)/8,(start+width-x)/8);
        const target=28+Math.round(Math.sin(x/15)*2);
        state.surfaceAt[x]=Math.round(state.surfaceAt[x]*(1-edge)+target*edge);
        state.biomeAt[x]=biome;state.climateAt[x]=climate(biome);
      }
    }
  }
  function isNatural(id) {return [B.GRASS,B.DIRT,B.PODZOL,B.MUD,B.MOSS,B.AUTUMN_GRASS,B.SNOW,B.AIR].includes(id);}
  function pond(state,center,width=6) {
    const y=state.surfaceAt[center], start=center-Math.floor(width/2),end=start+width;
    if(start<2||end>=WORLD_W-2)return false;
    for(let x=start-1;x<=end;x++) {
      if(Math.abs(state.surfaceAt[x]-y)>1)return false;
      for(let yy=y-2;yy<=y+2;yy++)if(!isNatural(state.world[yy]?.[x]))return false;
    }
    for(let x=start;x<end;x++) {
      for(let yy=Math.min(y,state.surfaceAt[x]);yy<y+2;yy++)G.world.setBlock(state,x,yy,B.WATER);
      G.world.setBlock(state,x,y+2,B.MUD);state.surfaceAt[x]=y+2;
      if(x%3===0&&state.world[y-1][x]===B.AIR)G.world.setBlock(state,x,y-1,B.LILY);
    }
    return true;
  }
  function decorate(state,minX=0) {
    if(state.activeDimension && state.activeDimension!=='overworld')return;
    const specs=G.farming.SPECIES;
    for(let start=minX;start<WORLD_W;) {
      const biome=state.biomeAt[start];let end=start+1;while(end<WORLD_W&&state.biomeAt[end]===biome)end++;
      if(!BIOMES.includes(biome)){start=end;continue;}
      if(biome==='swamp'||biome==='mixed_forest')for(let x=start+14;x<end-10;x+=biome==='swamp'?24:76)pond(state,x);
      for(let x=start;x<end;x++) {
        const y=state.surfaceAt[x],id=state.world[y]?.[x];
        if([B.GRASS,B.AUTUMN_GRASS,B.SNOW].includes(id))G.world.setBlock(state,x,y,biome==='conifer_forest'?B.PODZOL:biome==='swamp'&&x%5===0?B.MUD:B.GRASS);
      }
      let n=0;
      for(let x=start+6;x<end-6;) {
        const y=state.surfaceAt[x];
        const choices=biome==='swamp'?['WILLOW','MANGROVE']:biome==='jungle'?['JUNGLE']:biome==='conifer_forest'?['SPRUCE','SPRUCE','SEQUOIA','SPRUCE']:specs.map(s=>s.name);
        const name=choices[n%choices.length],spec=specs.find(s=>s.name===name);
        if(spec && isNatural(state.world[y]?.[x]) && state.world[y-1]?.[x]===B.AIR) {
          G.world.setBlock(state,x,y-1,spec.id);
          if(G.farming.growTree(state,x,y-1,spec.id)){n++;x+=name==='SEQUOIA'?14:name==='WILLOW'||name==='JUNGLE'?11:8;continue;}
          G.world.setBlock(state,x,y-1,B.AIR);
        }
        x+=2;
      }
      for(let x=start+2;x<end-2;x++) {
        const y=state.surfaceAt[x]-1;
        if(state.world[y]?.[x]!==B.AIR || !isNatural(state.world[y+1]?.[x]))continue;
        let id=B.AIR;
        if(biome==='conifer_forest') {if(x%17===0)id=B.PUMPKIN;else if(x%7===0)id=B.BERRY_BUSH_RIPE;}
        else if(biome==='swamp') {if(x%4===0)id=B.REED;else if(x%11===0)id=B.SMALL_WHITE_MUSHROOM;}
        else if(biome==='jungle'&&x%3===0)id=B.FERN;
        else if(biome==='mixed_forest') {if(x%13===0)id=B.BERRY_BUSH_RIPE;else if(x%17===0)id=B.CHANTERELLE;}
        if(id!==B.AIR)G.world.setBlock(state,x,y,id);
      }
      start=end;
    }
  }
  // Old coordinates are immutable; decorate only the newly appended overworld.
  function expandBundle(state,bundle,oldWidth,dimension) {
    if(dimension!=='overworld')return;
    const proxy={...state,...bundle,activeDimension:'overworld',farming:bundle.farming||{plants:{},covered:{}}};
    const width=WORLD_W-oldWidth;
    for(let x=oldWidth;x<WORLD_W;x++) {
      const biome=BIOMES[Math.min(3,Math.floor((x-oldWidth)/Math.max(1,width/4)))];
      proxy.biomeAt[x]=biome;proxy.climateAt[x]=climate(biome);
    }
    decorate(proxy,oldWidth+5);bundle.farming=proxy.farming;
    bundle.wildlife=null;
  }
  G.natureBiomes={BIOMES,ensureBands,decorate,expandBundle};
})();
