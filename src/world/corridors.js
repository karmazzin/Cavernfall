(() => {
  const G = window.MC2D, B = G.blocks.BLOCK, T = G.constants.TILE;
  const roll = n => Math.floor(Math.random()*n);
  function put(s,x,y,id) {
    delete s.blockLayers[x+','+y];
    G.world.setBlock(s,x,y,id);
  }
  const rock = new Set([B.STONE,B.BLACKSTONE,B.DEEPSTONE]);

  // Overlapping elliptical galleries and inclined fissures, before ore and settlements.
  function deepCaves(s) {
    const w = G.constants.WORLD_W;
    function hollow(cx,cy,rx,ry) {
      for (let dx=-rx; dx<=rx; dx++) for (let dy=-ry; dy<=ry; dy++) {
        const x=cx+dx,y=cy+dy;
        if (x>1 && x<w-2 && y<126 && y>s.surfaceAt[x]+8 &&
            dx*dx/(rx*rx)+dy*dy/(ry*ry)<=1 && rock.has(s.world[y][x])) s.world[y][x]=B.AIR;
      }
    }
    for (let start=10; start<w-10; start+=78+roll(48)) {
      for (const level of [60,82,110]) {
        let y=level+roll(10)-5;
        const end=start+55+roll(48);
        for (let x=start;x<end;x+=2) {
          y=Math.max(level-9,Math.min(level+10,y+roll(3)-1));
          hollow(x,y,3,2+roll(2));
          if (!roll(14)) hollow(x,y,6+roll(7),4+roll(4));
        }
      }
      let x=start+roll(45);
      for (let y=56;y<116;y+=2) {
        x+=roll(5)-2;
        hollow(x,y,2,3);
      }
    }
  }

  function ladder(s,x,top,bottom) {
    for(let y=top;y<=bottom;y++) put(s,x,y,B.LADDER);
  }

  function connectColony(s) {
    const c=s.dwarfColony, last=new Map();
    for (const a of c.settlements) {
      if (a.verticalRange) continue;
      const x=a.shaftX, y=a.hallY+1;
      let top=y-10,bottom=y+8;
      function passage(to,row) {
        for(let i=Math.min(x,to);i<=Math.max(x,to);i++) {
          for(let j=row-2;j<=row;j++) {
            const id=s.world[j][i];
            if (id!==B.CHEST && id!==B.LADDER && id!==B.TORCH && id!==B.PILLAR) put(s,i,j,B.AIR);
          }
          if (![B.LADDER,B.CHEST].includes(s.world[row+1][i])) put(s,i,row+1,B.DEEPSTONE);
        }
        top=Math.min(top,row-2);
        bottom=Math.max(bottom,row);
      }
      for(const room of [...c.homes,...c.stockpiles,...c.halls,...c.worksites]) {
        if(room.settlementId===a.id) passage(room.x,room.y+(room.halfH||1)-1);
      }
      for(const room of [...c.homes,...c.stockpiles,...c.halls]) {
        if(room.settlementId!==a.id) continue;
        for(const i of [room.x-room.halfW,room.x+room.halfW]) {
          for(let j=room.y-room.halfH;j<room.y+room.halfH;j++) {
            if(s.world[j][i]===B.AIR) put(s,i,j,B.PILLAR);
          }
        }
      }
      const prev=last.get(a.groupId);
      if(prev) passage(prev.shaftX,prev.hallY+1);
      else {
        // Reach a real cave, without a sealed decoy or cutting through a quest room.
        let target=null;
        for(let j=66;j>=Math.max(s.surfaceAt[x]+8,40) && !target;j--) {
          for(let d=0;d<=16 && !target;d++) for(const i of [x-d,x+d]) {
            if(s.world[j][i]===B.AIR && s.world[j-1][i]===B.AIR && s.world[j-2][i]===B.AIR &&
               !G.biomeCaves.protectedAt(s,i,j)) { target={i,j}; break; }
          }
        }
        if(!target) {
          // A dry pocket at the end of a new inclined gallery is a fallback
          // when there is no natural cave above this group.
          target={i:x-12,j:65};
          for(let dx=-5;dx<=5;dx++) for(let h=-3;h<=1;h++) {
            const tx=target.i+dx,ty=target.j+h;
            if(rock.has(s.world[ty][tx])) put(s,tx,ty,B.AIR);
          }
        }
        passage(target.i,target.j);
        put(s,x+1,target.j-1,B.TORCH);
        a.entry={x:target.i,y:target.j};
      }
      last.set(a.groupId,a);
      a.access={top,bottom};
    }
    // Rooms and neighbouring galleries can cross shafts. Cut all openings last.
    for(const a of c.settlements) if(a.access) ladder(s,a.shaftX,a.access.top,a.access.bottom);
  }

  function entrance(s,x,bottom,dungeon) {
    const y=s.surfaceAt[x], beam=dungeon?B.WET_BRICK:B.PLANK;
    for(let i=-3;i<=3;i++) {
      for(let j=y-5;j<y;j++) put(s,x+i,j,B.AIR);
      put(s,x+i,y,beam);
      if(s.surfaceAt[x+i]>y) put(s,x+i,y+1,B.DIRT);
      put(s,x+i,y-4+(Math.abs(i)===3?1:0),beam);
      if(Math.abs(i)===2) for(let j=y-3;j<y;j++) put(s,x+i,j,B.PILLAR);
      if(dungeon && i<0) for(let h=1;h<=-i;h++) put(s,x+i,y-h,B.DIRT);
    }
    for(let j=y+1;j<bottom;j++) for(const dx of [-1,1]) put(s,x+dx,j,beam);
    ladder(s,x,y-1,bottom);
    put(s,x+1,y-2,B.TORCH);
  }

  function dungeon(s,left,top,x,cols) {
    const rows=4, width=11, height=6, n=cols*rows;
    const cx=k=>left+5+(k%cols)*width, cy=k=>top+Math.floor(k/cols)*height;
    const wall=()=>roll(5)?B.WET_BRICK:B.OLD_BRICK;
    const start=(x-left-5)/width;
    entrance(s,x,top+5,true);
    for(let i=left;i<=left+cols*width;i++) for(let j=top;j<=top+rows*height;j++) {
      put(s,i,j,(i-left)%width===0 || (j-top)%height===0 ? wall():B.AIR);
    }
    ladder(s,x,top,top+5);
    // Random spanning tree. Every vertical edge includes the climb back up.
    const seen=new Set([start]), stack=[start], links=Array(n).fill(0);
    while(stack.length) {
      const k=stack.at(-1), options=[k-cols,k+cols];
      if(k%cols) options.push(k-1);
      if(k%cols<cols-1) options.push(k+1);
      const next=options.filter(v=>v>=0 && v<n && !seen.has(v));
      if(!next.length) { stack.pop(); continue; }
      const v=next[roll(next.length)], a=Math.min(k,v);
      if(Math.abs(v-k)===1) {
        for(let h=2;h<=5;h++) put(s,cx(a)+6,cy(a)+h,B.AIR);
      } else ladder(s,cx(a),cy(a)+4,cy(a)+11);
      links[k]++;links[v]++;seen.add(v);stack.push(v);
    }
    const cells=[];
    for(let k=0;k<n;k++) {
      const i=cx(k),j=cy(k);
      if(links[k]>=3 || (k%2===0 && links[k-1]!==3 && links[k+1]!==3)) put(s,i-3,j+3,B.TORCH);
      if(!roll(4)) put(s,i+4,j+1,B.COBWEB);
      if(!roll(3)) put(s,i-4,j+1,B.GLOW_VINE);
      cells.push({x:i,y:j+5,links:links[k]});
    }
    const site={x,top,left,right:left+cols*width,bottom:top+rows*height,cells};
    s.undergroundSites.dungeons.push(site);
    if(s.worldMeta.mode==='peaceful') return;
    for(const [index,kind] of ['bat','skeleton','witch','bat','skeleton'].entries()) {
      const p=cells[n-2-index*3];
      const mob=G.horrorMobs.create(kind,(p.x+1)*T,(p.y+1)*T-(kind==='bat'?52:24));
      mob.homeLeft=left*T; mob.homeRight=site.right*T;
      s.horrorMobs.push(mob);
    }
    s.zombies.push(G.zombiesEntity.createZombie(cells[cols].x+2,cells[cols].y-1));
    s.spiders.push(G.spidersEntity.createSpider(cells[cols+2].x+2,cells[cols+2].y));
  }

  function mine(s,left,top,x,width) {
    const levels=[],bridges=[],carts=[];
    if(s.worldMeta.worldType==='cavern') {
      // The roof of a cavern world is solid. Descend from a natural gallery.
      let y=top-1;
      while(y>8 && !(s.world[y][x]===B.AIR && s.world[y-1][x]===B.AIR)) y--;
      ladder(s,x,y,top+4);
    } else entrance(s,x,top+4,false);
    for(let k=0;k<3;k++) {
      const y=top+k*9, lo=left+roll(12),hi=left+width-roll(12);
      const bridge=lo+14+roll(hi-lo-36);
      for(let i=lo;i<=hi;i++) {
        const span=i>=bridge && i<=bridge+12;
        put(s,i,y,B.PLANK);
        put(s,i,y+5,B.PLANK);
        for(let h=1;h<=4;h++) put(s,i,y+h,!span && (i-lo)%7===0?B.PILLAR:B.AIR);
        if(span && k<2) for(let h=6;h<=8;h++) put(s,i,y+h,B.AIR);
        if(!span && (i-lo)%19===4 && (i-lo)%7!==0) put(s,i,y+2,B.TORCH);
        if(!span && (i-lo)%23===2 && (i-lo)%7!==0) put(s,i,y+1,B.COBWEB);
      }
      if(k<2) bridges.push({x:bridge,y:y+5});
      carts.push({x:lo+9,y:y+4});
      levels.push({lo,hi,y:y+4});
      if(s.worldMeta.mode!=='peaceful') s.spiders.push(G.spidersEntity.createSpider(hi-5,y+4));
    }
    ladder(s,x,top,top+4);
    for(let k=1;k<levels.length;k++) {
      const a=levels[k-1],b=levels[k],i=k===1?Math.max(a.lo,b.lo)+5:Math.min(a.hi,b.hi)-5;
      ladder(s,i,a.y-1,b.y);
      b.ladder=i;
    }
    s.undergroundSites.mines.push({x,levels,bridges,carts});
  }

  function build(s) {
    const drops=s.foods.length;
    if(s.dwarfColony?.settlements?.length) connectColony(s);
    const normal=s.worldMeta.worldType==='normal';
    s.foods.length=drops;
    const cavern=s.worldMeta.worldType==='cavern' && ['mix','cave'].includes(s.worldMeta.cavernBiome);
    if(!normal && !cavern && !(['seasons','single_biome'].includes(s.worldMeta.worldType) &&
       s.dwarfColony?.settlements?.length)) return;
    const w=G.constants.WORLD_W;
    s.undergroundSites={dungeons:[],mines:[]};
    const occupied=[...s.humanSettlements.villages.map(v=>v.bounds),
      ...s.dwarfColony.settlements.map(a=>({x0:a.shaftX-18,x1:a.shaftX+18})),
      ...[s.waterWell?.bounds,s.firePyramid?.bounds,s.fireCaves?.region,s.airCaves?.region,s.waterCaves?.region].filter(Boolean),
      {x0:w/2-14,x1:w/2+14}];
    const starts=[];
    for(let x=6;x<w-6;x++) {
      if(occupied.some(r=>x>=r.x0-4 && x<=r.x1+4) || s.biomeAt[x]==='volcano') continue;
      let ok=true;
      for(let y=36;y<=66;y++) {
        const id=s.world[y]?.[x];
        if(id===B.CHEST || id===B.LAVA || id===B.WET_BRICK || id===B.DUNE_BRICK || id===B.LADDER) {ok=false;break;}
      }
      if(ok) starts.push(x);
    }
    const available=new Set(starts),clean=new Set();
    outer: for(const x of starts) {
      if(cavern) {
        for(let y=10;y<38;y++) {
          if(s.world[y][x]===B.AIR && s.world[y-1][x]===B.AIR) clean.add(x);
        }
        continue;
      }
      for(let i=x-4;i<=x+4;i++) {
        const ground=s.surfaceAt[i];
        if(Math.abs(ground-s.surfaceAt[x])>1 || !G.world.blockSolid(s.world[ground][i])) continue outer;
        for(let j=ground-5;j<=ground+2;j++) {
          const id=s.world[j]?.[i];
          if(G.blocks.SEASON_WOODS.has(id) || [B.WOOD,B.SPRUCE_WOOD,B.SEQUOIA_WOOD,B.LAVA,B.WATER,B.CHEST,B.DOOR,B.PLANK].includes(id)) continue outer;
        }
      }
      clean.add(x);
    }
    function locate(size,side,maze=false) {
      const choices=[];
      for(const l of starts) {
        if((side!=null && (l<w/2)!==side) || !available.has(l)) continue;
        let high=0,i=l;
        for(;i<=l+size && available.has(i);i++) high=Math.max(high,s.surfaceAt[i]);
        if(i>l+size && high<=35) {
          const entries=[];
          const step=maze ? 11 : 2;
          for(let x=l+(maze?5:12);x<l+size-4;x+=step) {
            if(x>l+size-12 && !maze) break;
            if(clean.has(x)) entries.push(x);
          }
          if(entries.length) choices.push([l,Math.max(38,high+7),entries]);
        }
      }
      if(!choices.length) return null;
      const [l,y,entries]=choices[roll(choices.length)];
      for(let i=l-5;i<=l+size+5;i++) available.delete(i);
      return [l,y,entries[roll(entries.length)]];
    }
    if(normal) for(const side of [true,false]) {
      for(const cols of [7,6,5,4]) {
        const site=locate(cols*11,side,true) || locate(cols*11,null,true);
        if(site) { dungeon(s,...site,cols); break; }
      }
    }
    for(const side of [true,false]) {
      for(const width of [176,160,144,128,110,96,80]) {
        const site=locate(width,side) || locate(width,null);
        if(site) { mine(s,...site,width); break; }
      }
    }
    // Clearing ice formations during generation must not spawn falling loot.
    s.foods.length=drops;
  }
  G.corridors={build,deepCaves};
})();
