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

  function entrance(s,x,bottom) {
    const y=s.surfaceAt[x], beam=B.WET_BRICK;
    for(let i=-3;i<=3;i++) {
      for(let j=y-5;j<y;j++) put(s,x+i,j,B.AIR);
      put(s,x+i,y,beam);
      if(s.surfaceAt[x+i]>y) put(s,x+i,y+1,B.DIRT);
      put(s,x+i,y-4+(Math.abs(i)===3?1:0),beam);
      if(Math.abs(i)===2) for(let j=y-3;j<y;j++) put(s,x+i,j,B.PILLAR);
      if(i<0) for(let h=1;h<=-i;h++) put(s,x+i,y-h,B.DIRT);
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
    entrance(s,x,top+5);
    // Grow a winding spine downwards. Each floor meets the previous one
    // at its landing, leaving the rock between side galleries undisturbed.
    const rooms=new Set();
    let landing=start, lastLength=0;
    for(let row=0;row<rows;row++) {
      let length=2+roll(cols-2);
      if(length===lastLength) length=length===cols-1?2:length+1;
      lastLength=length;
      const lo=Math.max(0,Math.min(cols-length,landing-roll(length)));
      for(let col=lo;col<lo+length;col++) rooms.add(row*cols+col);
      landing=landing-lo<length/2?lo+length-1:lo;
    }
    for(const k of rooms) {
      const u=cx(k)-5,v=cy(k);
      for(let i=0;i<=width;i++) for(let j=0;j<=height;j++) {
        const edge=i===0 || j===0 || i===width || j===height;
        put(s,u+i,v+j,edge?wall():B.AIR);
      }
    }
    ladder(s,x,top,top+5);
    // Random spanning tree. Every vertical edge includes the climb back up.
    const seen=new Set([start]), stack=[start], links=Array(n).fill(0), distance=Array(n).fill(0);
    while(stack.length) {
      const k=stack.at(-1), options=[k-cols,k+cols];
      if(k%cols) options.push(k-1);
      if(k%cols<cols-1) options.push(k+1);
      const next=options.filter(v=>rooms.has(v) && !seen.has(v));
      if(!next.length) { stack.pop(); continue; }
      const v=next[roll(next.length)], a=Math.min(k,v);
      if(Math.abs(v-k)===1) {
        for(let h=2;h<=5;h++) put(s,cx(a)+6,cy(a)+h,B.AIR);
      } else ladder(s,cx(a),cy(a)+4,cy(a)+11);
      distance[v]=distance[k]+1;
      links[k]++;links[v]++;seen.add(v);stack.push(v);
    }
    const cells=[];
    for(const k of rooms) {
      const i=cx(k),j=cy(k);
      if(links[k]>=3 || (k%2===0 && links[k-1]!==3 && links[k+1]!==3)) put(s,i-3,j+3,B.TORCH);
      if(!roll(4)) put(s,i+4,j+1,B.COBWEB);
      if(!roll(3)) put(s,i-4,j+1,B.GLOW_VINE);
      cells.push({x:i,y:j+5,links:links[k],distance:distance[k]});
    }
    const site={x,top,left,right:left+cols*width,bottom:top+rows*height,cells};
    s.undergroundSites.dungeons.push(site);
    const far=cells.filter(c=>c.distance>0).sort((a,b)=>b.distance-a.distance);
    const lootRooms=far.filter(c=>c.links===1).concat(far.filter(c=>c.links!==1));
    for(const room of lootRooms.slice(0,3)) {
      const tx=room.x+(roll(2)?3:-3),ty=room.y;
      put(s,tx,ty,B.CHEST);
      G.chestSystem.fillChestLoot(G.chestSystem.ensureChestAt(s,tx,ty));
    }
    if(s.worldMeta.mode==='peaceful') return;
    for(const [index,kind] of ['bat','skeleton','bat','skeleton'].entries()) {
      const p=far[index];
      const mob=G.horrorMobs.create(kind,(p.x+1)*T,(p.y+1)*T-(kind==='bat'?52:24));
      mob.homeLeft=left*T; mob.homeRight=site.right*T;
      s.horrorMobs.push(mob);
    }
    s.zombies.push(G.zombiesEntity.createZombie(far[4].x+2,far[4].y-1));
    s.spiders.push(G.spidersEntity.createSpider(far[5].x+2,far[5].y));
  }

  function build(s) {
    const drops=s.foods.length;
    if(s.dwarfColony?.settlements?.length) connectColony(s);
    s.foods.length=drops;
    if(s.worldMeta.worldType!=='normal') return;
    const w=G.constants.WORLD_W;
    s.undergroundSites={dungeons:[]};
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
      for(let i=x-4;i<=x+4;i++) {
        if(s.biomeAt[i]==='snowy_peaks') continue outer;
        const ground=s.surfaceAt[i];
        if(Math.abs(ground-s.surfaceAt[x])>1 || !G.world.blockSolid(s.world[ground][i])) continue outer;
        for(let j=ground-5;j<=ground+2;j++) {
          const id=s.world[j]?.[i];
          if(G.blocks.SEASON_WOODS.has(id) || [B.WOOD,B.SPRUCE_WOOD,B.SEQUOIA_WOOD,B.LAVA,B.WATER,B.CHEST,B.DOOR,B.PLANK].includes(id)) continue outer;
        }
      }
      clean.add(x);
    }
    function locate(size,side) {
      const choices=[];
      for(const l of starts) {
        if((side!=null && (l<w/2)!==side) || !available.has(l)) continue;
        let high=0,i=l;
        for(;i<=l+size && available.has(i);i++) high=Math.max(high,s.surfaceAt[i]);
        if(i>l+size && high<=35) {
          const entries=[];
          for(let x=l+5;x<l+size-4;x+=11) {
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
    for(const side of [true,false]) {
      for(const cols of [7,6,5,4]) {
        const site=locate(cols*11,side) || locate(cols*11,null);
        if(site) { dungeon(s,...site,cols); break; }
      }
    }
    // Clearing ice formations during generation must not spawn falling loot.
    s.foods.length=drops;
  }
  function nearestDungeon(s) {
    if(s.activeDimension!=='overworld') return null;
    const px=s.player.x+s.player.w/2,py=s.player.y+s.player.h/2;
    let best=null;
    for(const site of s.undergroundSites?.dungeons||[]) {
      const x=(site.x+.5)*T,y=(s.surfaceAt[site.x]-.5)*T;
      const distance=Math.hypot(x-px,y-py);
      if(!best || distance<best.distance) best={label:'Ближайшее Подземелье',x,y,distance};
    }
    return best;
  }
  G.corridors={build,deepCaves,nearestDungeon};
})();
