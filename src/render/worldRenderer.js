(() => {
  const Game = window.MC2D;
  const { TILE } = Game.constants;
  const { BLOCK, BLOCK_COLORS } = Game.blocks;

  function drawDoor(ctx, x, y, open = false, upper = false) {
    if (Game.graphics?.enabled) {
      const door = Game.graphics.sprite(`door:${open}:${upper}`,16,16,c=>{
        paintDoor(c,0,0,open,upper);
        c.fillStyle='#ffce80';
        if(open) c.fillRect(11,3,1,7);
        else if(upper) {
          c.fillStyle='#42788d';c.fillRect(4,3,8,7);
          c.fillStyle='#9ce1dc';c.fillRect(5,4,3,4);c.fillRect(9,4,2,2);
        } else {
          c.fillRect(4,2,1,9);c.fillRect(9,6,3,2);
          c.fillStyle='#553748';c.fillRect(3,12,10,2);
        }
      });
      ctx.drawImage(door,x,y);
      return;
    }
    paintDoor(ctx,x,y,open,upper);
  }

  function paintDoor(ctx,x,y,open,upper) {
    if (open) {
      ctx.fillStyle = '#6f4a27';
      ctx.fillRect(x + 11, y + 1, 3, TILE - 1);
      ctx.fillStyle = '#9a6a3b';
      ctx.fillRect(x + 12, y + 2, 2, TILE - 3);
      ctx.fillStyle = 'rgba(255,233,186,0.14)';
      ctx.fillRect(x + 12, y + (upper ? 4 : 2), 1, upper ? 5 : 3);
      if (!upper) {
        ctx.fillStyle = '#5a3818';
        ctx.fillRect(x + 11, y + 7, 1, 2);
      }
      return;
    }

    ctx.fillStyle = '#6f4926';
    ctx.fillRect(x + 2, y, 12, TILE);
    ctx.fillStyle = '#8c5d32';
    ctx.fillRect(x + 3, y + 1, 10, TILE - 2);
    ctx.fillStyle = '#a97341';
    ctx.fillRect(x + 4, y + 2, 8, TILE - 4);
    ctx.fillStyle = '#5f3d1f';
    ctx.fillRect(x + 3, y + 1, 1, TILE - 2);
    ctx.fillRect(x + 11, y + 1, 1, TILE - 2);
    if (!upper) {
      ctx.fillStyle = '#5a3818';
      ctx.fillRect(x + 9, y + 8, 1, 2);
      ctx.fillStyle = 'rgba(52,31,15,0.25)';
      ctx.fillRect(x + 4, y + 6, 8, 1);
      ctx.fillRect(x + 4, y + 11, 8, 1);
    } else {
      ctx.fillStyle = 'rgba(255,236,196,0.18)';
      ctx.fillRect(x + 5, y + 4, 5, 4);
      ctx.fillStyle = 'rgba(92,61,28,0.45)';
      ctx.fillRect(x + 10, y + 4, 1, 4);
      ctx.fillRect(x + 5, y + 8, 6, 1);
    }
    ctx.strokeStyle = 'rgba(45,24,11,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 2.5, y + 0.5, 11, TILE - 1);
  }

  function drawDungeonSeal(ctx, x, y, time = 0) {
    if (Game.graphics?.enabled) {
      const frame = Game.graphics.reduced ? 0 : Math.floor(time*6)%8;
      const seal = Game.graphics.sprite('seal:'+frame,16,16,c=>paintSeal(c,0,0,frame/6));
      ctx.drawImage(seal,x,y);
      return;
    }
    paintSeal(ctx,x,y,time);
  }

  function paintSeal(ctx,x,y,time) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 5 + x * 0.06);
    ctx.fillStyle = '#3a1412';
    ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = '#68251f';
    ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
    ctx.strokeStyle = `rgba(255,120,72,${0.65 + pulse * 0.2})`;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(x + 2, y + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = '#ffb36a';
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 3);
    ctx.lineTo(x + 12, y + 8);
    ctx.lineTo(x + 8, y + 13);
    ctx.lineTo(x + 4, y + 8);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 3, y + 8);
    ctx.lineTo(x + 13, y + 8);
    ctx.moveTo(x + 8, y + 3);
    ctx.lineTo(x + 8, y + 13);
    ctx.stroke();
    ctx.fillStyle = `rgba(255,220,120,${0.18 + pulse * 0.15})`;
    ctx.fillRect(x + 4, y + 4, 8, 8);
  }

  function drawPumpkin(ctx, x, y, lit = false) {
    ctx.fillStyle = '#855326'; ctx.fillRect(x+7,y,3,3);
    ctx.fillStyle = '#60823b'; ctx.fillRect(x+8,y,2,2);
    ctx.fillStyle = '#a4521e'; ctx.fillRect(x+1,y+4,14,10); ctx.fillRect(x+3,y+2,10,14);
    ctx.fillStyle = lit ? '#f4ae3f' : '#e38a25'; ctx.fillRect(x+2,y+4,12,10); ctx.fillRect(x+4,y+3,8,12);
    ctx.fillStyle = lit ? '#ffd16a' : '#f6ad39'; ctx.fillRect(x+4,y+4,2,9); ctx.fillRect(x+8,y+3,2,11);
    ctx.fillStyle = '#bc631d'; ctx.fillRect(x+6,y+4,1,10); ctx.fillRect(x+11,y+5,1,8);
  }

  function drawNatureBlock(ctx, id, x, y) {
    const wood = id === BLOCK.WILLOW_WOOD || id === BLOCK.MANGROVE_WOOD || id === BLOCK.JUNGLE_WOOD;
    const leaf = id === BLOCK.WILLOW_LEAF || id === BLOCK.MANGROVE_LEAF || id === BLOCK.JUNGLE_LEAF;
    if (wood) {
      ctx.fillStyle = BLOCK_COLORS[id]; ctx.fillRect(x,y,TILE,TILE);
      ctx.fillStyle = id === BLOCK.WILLOW_WOOD ? '#4c4831' : id === BLOCK.MANGROVE_WOOD ? '#5b302a' : '#725027';
      ctx.fillRect(x+3,y,2,TILE); ctx.fillRect(x+11,y,1,TILE); ctx.fillRect(x+7,y+6,2,4);
      ctx.fillStyle = id === BLOCK.WILLOW_WOOD ? '#a79968' : id === BLOCK.MANGROVE_WOOD ? '#b87557' : '#cba168';
      ctx.fillRect(x+5,y,1,9); ctx.fillRect(x+12,y+5,2,11); ctx.fillRect(x+7,y+5,3,1);
    } else if (leaf) {
      ctx.fillStyle = BLOCK_COLORS[id]; ctx.fillRect(x,y,TILE,TILE);
      const colors = id === BLOCK.WILLOW_LEAF ? ['#abc077','#526c3e','#8cab60'] : id === BLOCK.MANGROVE_LEAF ? ['#73915a','#2c503a','#568451'] : ['#63b05c','#175a37','#37984d'];
      for(let i=0;i<10;i++) {
        ctx.fillStyle=colors[i%3];
        ctx.fillRect(x+(i*7+1)%14,y+(i*5+1)%12,id===BLOCK.JUNGLE_LEAF?3:2,id===BLOCK.WILLOW_LEAF?4:2);
      }
    } else if (id === BLOCK.PODZOL || id === BLOCK.MUD) {
      const podzol=id===BLOCK.PODZOL;
      ctx.fillStyle=BLOCK_COLORS[id];ctx.fillRect(x,y,TILE,TILE);
      ctx.fillStyle=podzol?'#4a382b':'#373c31';ctx.fillRect(x,y,TILE,3);
      for(let i=0;i<7;i++)ctx.fillRect(x+(i*7)%13,y+(i*5+4)%15,3,1);
      ctx.fillStyle=podzol?'#ba8c4e':'#777553';
      for(let i=0;i<6;i++)ctx.fillRect(x+(i*5+1)%14,y+(i*3+1)%7,podzol?1:3,podzol?3:1);
      if(!podzol){ctx.fillStyle='#64796b';ctx.fillRect(x+3,y+9,5,1);ctx.fillRect(x+10,y+5,4,1);}
    } else if (id === BLOCK.REED) {
      for(let i=0;i<3;i++) {
        const xx=x+3+i*5,top=y+2+i%2*3;
        ctx.fillStyle='#66803c';ctx.fillRect(xx,top,1,y+16-top);ctx.fillRect(xx-2,top+7,2,1);ctx.fillRect(xx+1,top+5,2,1);
        ctx.fillStyle='#765033';ctx.fillRect(xx-1,top,3,5);ctx.fillStyle='#b39252';ctx.fillRect(xx,top,1,3);
      }
    } else if (id === BLOCK.LILY) {
      ctx.fillStyle='#39734b';ctx.fillRect(x+1,y+12,14,3);ctx.fillRect(x+3,y+11,10,5);
      ctx.fillStyle='#7db763';ctx.fillRect(x+3,y+12,9,2);ctx.fillStyle='#a3cd79';ctx.fillRect(x+7,y+13,1,2);
      ctx.fillStyle='#f2c6dc';ctx.fillRect(x+5,y+9,5,2);ctx.fillStyle='#ffe7a3';ctx.fillRect(x+7,y+8,1,3);
    } else if (id === BLOCK.VINE) {
      ctx.fillStyle='#366b38';ctx.fillRect(x+7,y,1,16);ctx.fillRect(x+8,y+5,1,8);
      for(let i=0;i<4;i++){ctx.fillStyle=i%2?'#599747':'#82ac50';ctx.fillRect(x+(i%2?8:4),y+i*4+1,4,2);ctx.fillRect(x+(i%2?10:4),y+i*4+3,2,1);}
    } else if (id === BLOCK.FERN) {
      ctx.fillStyle='#316936';ctx.fillRect(x+7,y+3,1,13);
      for(let i=0;i<4;i++) {
        ctx.fillStyle=i%2?'#70a551':'#49914c';const width=2+i;
        ctx.fillRect(x+7-width,y+4+i*3,width,2);ctx.fillRect(x+8,y+3+i*3,width,2);
      }
    } else if (id === BLOCK.BERRY_BUSH || id === BLOCK.BERRY_BUSH_RIPE) {
      ctx.fillStyle='#655036';ctx.fillRect(x+7,y+10,2,6);
      ctx.fillStyle='#35673d';ctx.fillRect(x+2,y+7,12,7);ctx.fillRect(x+4,y+4,8,10);
      ctx.fillStyle='#629d51';ctx.fillRect(x+4,y+5,4,3);ctx.fillRect(x+9,y+8,4,3);
      ctx.fillStyle='#8eb46a';ctx.fillRect(x+4,y+6,2,1);ctx.fillRect(x+10,y+9,2,1);
      if(id===BLOCK.BERRY_BUSH_RIPE)for(const [xx,yy] of [[4,10],[8,6],[11,12]]) {
        ctx.fillStyle='#a92748';ctx.fillRect(x+xx,y+yy,3,3);ctx.fillStyle='#e87682';ctx.fillRect(x+xx,y+yy,1,1);
      }
    } else if (id === BLOCK.PUMPKIN || id === BLOCK.CARVED_PUMPKIN || id === BLOCK.JACK_O_LANTERN) {
      drawPumpkin(ctx,x,y,id===BLOCK.JACK_O_LANTERN);
    } else if (id === BLOCK.CARVING_BENCH) {
      ctx.fillStyle='#513922';ctx.fillRect(x+2,y+6,3,10);ctx.fillRect(x+11,y+6,3,10);
      ctx.fillStyle='#9d6f43';ctx.fillRect(x,y+4,16,4);ctx.fillStyle='#ce9a5a';ctx.fillRect(x,y+4,16,1);
      ctx.fillStyle='#72462c';ctx.fillRect(x+4,y+10,8,2);
      ctx.fillStyle='#aebeb9';ctx.fillRect(x+4,y+1,5,2);ctx.fillRect(x+6,y,3,1);
      ctx.fillStyle='#704227';ctx.fillRect(x+2,y+2,3,2);ctx.fillRect(x+12,y+1,2,3);
      ctx.fillStyle='#d8d2b3';ctx.fillRect(x+11,y,4,2);
    } else return false;
    return true;
  }

  function drawBlock(ctx, id, x, y, time = 0, growth = 0, variant = 0) {
    if (Game.pastArt?.tile(ctx,id,x,y,16)) return;
    if (Game.ancientArt?.tile(ctx,id,x,y,16,time,variant)) return;
    if (Game.graphics?.enabled) return Game.graphics.block(ctx,id,x,y,time,growth,paintBlock,variant);
    paintBlock(ctx,id,x,y,time,growth);
  }

  function paintBlock(ctx, id, x, y, time, growth) {
    if (Game.caveRenderer?.drawBlock(ctx, id, x, y)) return;
    if (Game.christmasRenderer?.drawBlock(ctx, id, x, y, time)) return;
    if (id === BLOCK.SCARECROW_HEAD) {
      ctx.fillStyle = '#c99b51'; ctx.fillRect(x+3,y+4,10,11);
      ctx.fillStyle = '#e6c47c'; ctx.fillRect(x+4,y+5,8,7);
      ctx.fillStyle = '#513921'; ctx.fillRect(x+5,y+7,2,2); ctx.fillRect(x+10,y+7,2,2);
      ctx.fillRect(x+6,y+11,5,1); ctx.fillRect(x+7,y+10,1,3); ctx.fillRect(x+9,y+10,1,3);
      ctx.fillStyle = '#86612f'; ctx.fillRect(x+1,y+3,14,3); ctx.fillRect(x+4,y,8,4);
      return;
    }
    if (drawNatureBlock(ctx, id, x, y)) return;
    const stage = Math.max(0, Math.min(3, Math.floor(growth / 30)));
    if (Game.blocks.SAPLINGS.has(id)) {
      const species = Game.farming.SPECIES.find(s => s.id === id);
      const height = [6, 10, TILE, TILE * 2][stage];
      const top = y + TILE - height;
      const center = x + TILE / 2;
      ctx.fillStyle = BLOCK_COLORS[species.wood];
      ctx.fillRect(center - 1, top + 3, stage >= 2 ? 3 : 2, height - 3);
      ctx.fillStyle = BLOCK_COLORS[species.leaf];
      if (stage < 2) {
        ctx.fillRect(center - 5, top + 2, 5, 3);
        ctx.fillRect(center + 1, top, 4, 3);
        if (stage === 1) ctx.fillRect(center + 1, top + 5, 5, 2);
      } else if (species.name === 'SPRUCE' || species.name === 'SEQUOIA') {
        ctx.fillRect(center - 2, top, 4, 4);
        ctx.fillRect(center - 4, top + 3, 8, height * 0.25);
        ctx.fillRect(center - 6, top + height * 0.35, 12, height * 0.3);
      } else {
        ctx.fillRect(center - 4, top, 8, 3);
        ctx.fillRect(center - 6, top + 3, 12, Math.max(5, height * 0.45));
        ctx.fillStyle = species.name === 'CHERRY' ? '#ffe0ed' : '#a8c76a';
        ctx.fillRect(center - 4, top + 4, 3, 2);
        ctx.fillRect(center + 2, top + 7, 2, 2);
      }
      return;
    }
    if (id === BLOCK.WHEAT_FARMLAND || id === BLOCK.CARROT_FARMLAND || id === BLOCK.PUMPKIN_FARMLAND) {
      ctx.fillStyle = '#785036'; ctx.fillRect(x,y,TILE,TILE);
      ctx.fillStyle = '#432f25';
      for (let row = 2; row < TILE; row += 4) ctx.fillRect(x + 1,y + row,TILE - 2,1);
      if (id === BLOCK.PUMPKIN_FARMLAND) {
        ctx.fillStyle='#5b8e3d';ctx.fillRect(x+3,y-2-stage,10,2);
        ctx.fillRect(x+6,y-4-stage*2,2,5+stage*2);
        ctx.fillStyle='#84ae50';ctx.fillRect(x+3,y-4-stage*2,4,2);ctx.fillRect(x+8,y-3-stage*2,4,2);
        if(stage===1){ctx.fillStyle='#f2ca55';ctx.fillRect(x+10,y-5,3,3);}
        if(stage===2){ctx.fillStyle='#cda247';ctx.fillRect(x+8,y-7,6,6);ctx.fillStyle='#9d8236';ctx.fillRect(x+10,y-7,1,6);}
        if(stage===3)drawPumpkin(ctx,x,y-TILE);
        return;
      }
      const wheat = id === BLOCK.WHEAT_FARMLAND;
      const height = [3,6,10,14][stage];
      for (let i = 0; i < 3; i++) {
        const xx = x + 3 + i * 5;
        ctx.fillStyle = wheat && stage === 3 ? '#d5b84d' : '#689c3d';
        ctx.fillRect(xx,y-height,1,height+1);
        ctx.fillRect(xx-2,y-height+2,2,2); ctx.fillRect(xx+1,y-height+1,2,2);
        if(stage>=2) {
          ctx.fillStyle = wheat ? (growth>=120 ? '#f6da70' : '#a6ae48') : '#ed882c';
          ctx.fillRect(xx-1,wheat ? y-height : y-2,3,wheat ? 5 : 4);
        }
      }
      if (growth >= 120) { ctx.fillStyle = '#fff1bd'; ctx.fillRect(x+2,y-2,1,1); }
      return;
    }
    if (Game.blocks.SEASON_WOODS.has(id)) {
      ctx.fillStyle = BLOCK_COLORS[id];
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = id === BLOCK.BIRCH_WOOD ? '#494239' : id === BLOCK.CHERRY_WOOD ? '#753e4a' : '#645341';
      for (let i = 0; i < 4; i++) {
        const yy = (i * 5 + 2) % TILE;
        ctx.fillRect(x + (i % 2 ? 9 : 2), y + yy, id === BLOCK.BIRCH_WOOD ? 5 : 2, 2);
      }
      ctx.fillStyle = 'rgba(255,225,180,0.22)';
      ctx.fillRect(x + 5, y, 2, TILE);
      return;
    }
    if (Game.blocks.SEASON_LEAVES.has(id)) {
      ctx.fillStyle = BLOCK_COLORS[id];
      ctx.fillRect(x, y, TILE, TILE);
      const colors = id === BLOCK.AUTUMN_LEAF ? ['#f5ae43','#b74d28','#e88c2c'] : id === BLOCK.CHERRY_LEAF ? ['#ffdaea','#d77ca7','#f5bdd7'] : ['#a0bb63','#4c813d','#80a354'];
      for (let i = 0; i < 9; i++) {
        ctx.fillStyle = colors[i % 3];
        ctx.fillRect(x + (i * 7 + 1) % 14, y + (i * 5 + 2) % 14, 2, 2);
      }
      return;
    }
    if (Game.blocks.FLOWERS.has(id)) {
      ctx.fillStyle='#467a3b'; ctx.fillRect(x+7,y+7,1,9);
      ctx.fillStyle='#74a34c'; ctx.fillRect(x+4,y+10,3,2); ctx.fillRect(x+8,y+12,3,2);
      const poppy=id===BLOCK.POPPY, blue=id===BLOCK.CORNFLOWER;
      ctx.fillStyle=poppy?'#ec534c':blue?'#789af1':'#fff5d7';
      ctx.fillRect(x+4,y+4,7,3); ctx.fillRect(x+6,y+2,3,7);
      ctx.fillStyle=poppy?'#ff8570':blue?'#aabafa':'#ffffff';
      ctx.fillRect(x+4,y+4,2,2); ctx.fillRect(x+6,y+2,2,2);
      ctx.fillStyle=poppy?'#553b36':blue?'#5261aa':'#e6b941'; ctx.fillRect(x+6,y+4,3,3);
      return;
    }
    if (id === BLOCK.LEAF_LITTER || id === BLOCK.PINK_FLOWERS) {
      const colors = id === BLOCK.LEAF_LITTER ? ['#d8792b','#f4b343','#a95028'] : ['#ed95be','#ffd1e4','#d972a1'];
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = colors[i % 3];
        ctx.fillRect(x + i * 3, y + TILE - 2 - i % 3, 2, 2);
        if (id === BLOCK.PINK_FLOWERS) ctx.fillRect(x + i * 3 + 1, y + TILE - 3 - i % 3, 1, 1);
      }
      return;
    }
    if (id === BLOCK.CHANTERELLE) {
      ctx.fillStyle = '#c48a2e';
      ctx.fillRect(x + 5, y + 11, 2, 5);
      ctx.fillRect(x + 11, y + 12, 2, 4);
      ctx.fillStyle = '#f3b83e';
      ctx.fillRect(x + 2, y + 9, 8, 2);
      ctx.fillRect(x + 4, y + 11, 4, 2);
      ctx.fillRect(x + 9, y + 11, 6, 2);
      return;
    }
    if (id === BLOCK.AUTUMN_GRASS) {
      ctx.fillStyle = '#8d5a35';
      ctx.fillRect(x,y,TILE,TILE);
      ctx.fillStyle = '#d99738';
      ctx.fillRect(x,y,TILE,4);
      ctx.fillStyle = '#edb64b';
      for (let i=0;i<4;i++) ctx.fillRect(x+i*4,y+3,2,2);
      return;
    }
    if (
      id !== BLOCK.SMALL_WHITE_MUSHROOM &&
      id !== BLOCK.SMALL_FLY_AGARIC &&
      id !== BLOCK.SMALL_GLOW_MUSHROOM &&
      id !== BLOCK.TORCH &&
      id !== BLOCK.GOLDEN_FLOWER &&
      id !== BLOCK.CACTUS &&
      id !== BLOCK.DRY_BUSH &&
      id !== BLOCK.PINK_CORAL &&
      id !== BLOCK.BLUE_CORAL &&
      id !== BLOCK.GOLD_CORAL &&
      id !== BLOCK.GLOW_ALGAE &&
      id !== BLOCK.TALL_GLOW_ALGAE
    ) {
      ctx.fillStyle = BLOCK_COLORS[id] || '#000';
      ctx.fillRect(x, y, TILE, TILE);
    }

    if (id === BLOCK.GRASS) {
      ctx.fillStyle = '#6bd36b';
      ctx.fillRect(x, y, TILE, 4);
    } else if (id === BLOCK.SNOW) {
      ctx.fillStyle = '#f7fbff';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#dce8f7';
      ctx.fillRect(x, y + 11, TILE, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + 1, y + 2, TILE - 3, 3);
      ctx.fillStyle = '#c6d6ea';
      ctx.fillRect(x + 3, y + 8, 7, 1);
    } else if (id === BLOCK.WOOD) {
      ctx.fillStyle = '#5e3717';
      ctx.fillRect(x + 6, y, 4, TILE);
    } else if (id === BLOCK.GREAT_TREE_WOOD) {
      ctx.fillStyle = '#4d2e1d';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#755136';
      ctx.fillRect(x + 4, y, 3, TILE);
      ctx.fillRect(x + 9, y, 3, TILE);
      ctx.fillStyle = '#2c170d';
      ctx.fillRect(x + 7, y + 2, 2, TILE - 4);
    } else if (id === BLOCK.SPRUCE_WOOD) {
      ctx.fillStyle = '#533a2c';
      ctx.fillRect(x + 5, y, 6, TILE);
      ctx.fillStyle = '#775844';
      ctx.fillRect(x + 6, y, 1, TILE);
      ctx.fillRect(x + 9, y, 1, TILE);
    } else if (id === BLOCK.SEQUOIA_WOOD) {
      ctx.fillStyle = '#6f2d24';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#9a4a37';
      ctx.fillRect(x + 2, y, 3, TILE);
      ctx.fillRect(x + 10, y, 2, TILE);
      ctx.fillStyle = '#3f1a16';
      ctx.fillRect(x + 7, y + 1, 2, TILE - 2);
      ctx.fillStyle = 'rgba(255,187,132,0.18)';
      ctx.fillRect(x + 3, y + 2, 1, TILE - 4);
    } else if (id === BLOCK.SEQUOIA_LEAF) {
      ctx.fillStyle = '#2b5544';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#3e7358';
      ctx.fillRect(x + 1, y + 2, 6, 5);
      ctx.fillRect(x + 8, y + 5, 6, 5);
      ctx.fillStyle = '#1f3d33';
      ctx.fillRect(x + 3, y + 10, 8, 3);
    } else if (id === BLOCK.SEQUOIA_PLANK) {
      ctx.fillStyle = '#93513e';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#b46d54';
      ctx.fillRect(x, y + 3, TILE, 2);
      ctx.fillRect(x, y + 10, TILE, 2);
      ctx.fillStyle = '#5f2b22';
      ctx.fillRect(x + 5, y, 1, TILE);
      ctx.fillRect(x + 11, y, 1, TILE);
    } else if (id === BLOCK.WATER_FRAME) {
      ctx.fillStyle = '#3a5f71';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.strokeStyle = '#6fa7c2';
      ctx.strokeRect(x + 1.5, y + 1.5, TILE - 3, TILE - 3);
      ctx.fillStyle = '#95dfff';
      ctx.fillRect(x + 4, y + 4, TILE - 8, TILE - 8);
      ctx.fillStyle = '#2c4d5a';
      ctx.fillRect(x + 6, y + 6, TILE - 12, TILE - 12);
    } else if (id === BLOCK.WATER_CRYSTAL) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 5 + x * 0.04);
      ctx.fillStyle = '#123d4a';
      ctx.fillRect(x + 5, y + 6, 6, 7);
      ctx.fillStyle = '#6ce2ff';
      ctx.beginPath();
      ctx.moveTo(x + 8, y + 2);
      ctx.lineTo(x + 12, y + 7);
      ctx.lineTo(x + 8, y + 14);
      ctx.lineTo(x + 4, y + 7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = `rgba(220,255,255,${0.25 + pulse * 0.25})`;
      ctx.fillRect(x + 4, y + 4, 8, 7);
    } else if (id === BLOCK.WATER_DIMENSION_PORTAL) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 6 + x * 0.08);
      ctx.fillStyle = '#153a5a';
      ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
      ctx.fillStyle = '#2d78b8';
      ctx.fillRect(x + 3, y + 3, TILE - 6, TILE - 6);
      ctx.fillStyle = `rgba(210,245,255,${0.24 + pulse * 0.28})`;
      ctx.fillRect(x + 5, y + 4, TILE - 10, TILE - 8);
      ctx.strokeStyle = '#91dfff';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 2.5, y + 2.5, TILE - 5, TILE - 5);
    } else if (id === BLOCK.GOLDEN_FLOWER) {
      ctx.fillStyle = '#56763a';
      ctx.fillRect(x + 7, y + 8, 1, 8);
      ctx.fillStyle = '#a6a34c';
      ctx.fillRect(x + 4, y + 11, 3, 2);
      ctx.fillRect(x + 8, y + 13, 3, 2);
      ctx.fillStyle = '#ae741d';
      ctx.fillRect(x + 6, y + 1, 3, 9);
      ctx.fillRect(x + 3, y + 4, 9, 3);
      ctx.fillStyle = '#edb832';
      ctx.fillRect(x + 6, y + 1, 3, 3);
      ctx.fillRect(x + 3, y + 4, 3, 3);
      ctx.fillRect(x + 9, y + 4, 3, 3);
      ctx.fillRect(x + 6, y + 7, 3, 2);
      ctx.fillStyle = '#ffe383';
      ctx.fillRect(x + 6, y + 1, 2, 1);
      ctx.fillRect(x + 3, y + 4, 2, 1);
      ctx.fillRect(x + 10, y + 4, 1, 2);
      ctx.fillStyle = '#c58a24';
      ctx.fillRect(x + 6, y + 4, 3, 3);
      ctx.fillStyle = '#fff2ba';
      ctx.fillRect(x + 7, y + 5, 1, 1);
    } else if (id === BLOCK.GOLDEN_GARDEN_SHELL) {
      ctx.fillStyle = '#7fc3c6';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#dffeff';
      ctx.strokeRect(x + 1.5, y + 1.5, TILE - 3, TILE - 3);
      ctx.fillStyle = '#b2f1ed';
      ctx.fillRect(x + 3, y + 3, TILE - 6, TILE - 6);
      ctx.fillStyle = '#66aca9';
      ctx.fillRect(x + 5, y + 5, TILE - 10, TILE - 10);
      ctx.fillStyle = '#f8ffdf';
      ctx.fillRect(x + 7, y + 7, TILE - 14, TILE - 14);
    } else if (id === BLOCK.STEAM_ORE) {
      ctx.fillStyle = '#8b969e';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#b9c9d4';
      ctx.fillRect(x + 3, y + 3, 4, 4);
      ctx.fillRect(x + 9, y + 4, 3, 3);
      ctx.fillRect(x + 7, y + 10, 4, 3);
      ctx.fillStyle = 'rgba(235,248,255,0.28)';
      ctx.fillRect(x + 4, y + 4, 2, 1);
    } else if (id === BLOCK.MAIN_WELL_FRAME) {
      ctx.fillStyle = '#8fb8c7';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.strokeStyle = '#d8f7ff';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 1.5, y + 1.5, TILE - 3, TILE - 3);
      ctx.strokeRect(x + 4.5, y + 4.5, TILE - 9, TILE - 9);
      ctx.fillStyle = '#4f7483';
      ctx.fillRect(x + 6, y + 6, TILE - 12, TILE - 12);
      ctx.fillStyle = '#dff7ff';
      ctx.fillRect(x + 7, y + 7, TILE - 14, TILE - 14);
    } else if (id === BLOCK.CORAL_STONE) {
      ctx.fillStyle = '#5f7d88';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#7fa1ae';
      ctx.fillRect(x + 2, y + 3, 5, 4);
      ctx.fillRect(x + 8, y + 8, 4, 3);
      ctx.fillStyle = '#96beca';
      ctx.fillRect(x + 5, y + 11, 3, 2);
    } else if (id === BLOCK.PINK_CORAL) {
      ctx.fillStyle = 'rgba(0,0,0,0)';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#f48fb7';
      ctx.fillRect(x + 7, y + 6, 2, 8);
      ctx.fillRect(x + 4, y + 8, 2, 4);
      ctx.fillRect(x + 10, y + 7, 2, 5);
      ctx.fillRect(x + 6, y + 4, 4, 2);
      ctx.fillStyle = '#ffd0e2';
      ctx.fillRect(x + 5, y + 8, 1, 1);
      ctx.fillRect(x + 10, y + 7, 1, 1);
    } else if (id === BLOCK.BLUE_CORAL) {
      ctx.fillStyle = 'rgba(0,0,0,0)';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#66b6ff';
      ctx.fillRect(x + 7, y + 5, 2, 9);
      ctx.fillRect(x + 5, y + 7, 2, 3);
      ctx.fillRect(x + 9, y + 7, 2, 3);
      ctx.fillRect(x + 4, y + 9, 2, 2);
      ctx.fillRect(x + 10, y + 9, 2, 2);
      ctx.fillStyle = '#cfeaff';
      ctx.fillRect(x + 7, y + 5, 2, 1);
    } else if (id === BLOCK.GOLD_CORAL) {
      ctx.fillStyle = 'rgba(0,0,0,0)';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#e6c95d';
      ctx.fillRect(x + 7, y + 6, 2, 8);
      ctx.fillRect(x + 4, y + 6, 2, 2);
      ctx.fillRect(x + 10, y + 6, 2, 2);
      ctx.fillRect(x + 5, y + 9, 2, 3);
      ctx.fillRect(x + 9, y + 9, 2, 3);
      ctx.fillStyle = '#fff0a8';
      ctx.fillRect(x + 7, y + 6, 2, 1);
    } else if (id === BLOCK.GLOW_ALGAE || id === BLOCK.TALL_GLOW_ALGAE) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 3 + x * 0.08);
      ctx.fillStyle = 'rgba(0,0,0,0)';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = `rgba(120,229,194,${0.6 + pulse * 0.2})`;
      ctx.fillRect(x + 6, y + 3, 2, 11);
      ctx.fillRect(x + 9, y + 5, 2, 9);
      if (id === BLOCK.TALL_GLOW_ALGAE) {
        ctx.fillRect(x + 4, y + 1, 2, 13);
        ctx.fillRect(x + 11, y + 3, 1, 11);
      }
      ctx.fillStyle = `rgba(225,255,241,${0.22 + pulse * 0.18})`;
      ctx.fillRect(x + 6, y + 6, 4, 4);
    } else if (id === BLOCK.ASH) {
      ctx.fillStyle = '#857d79';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#9d9490';
      ctx.fillRect(x, y, TILE, 4);
      ctx.fillStyle = '#6d6764';
      ctx.fillRect(x + 2, y + 7, 4, 2);
      ctx.fillRect(x + 9, y + 10, 3, 2);
    } else if (id === BLOCK.ASH_STONE) {
      ctx.fillStyle = '#57514f';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#6b6461';
      ctx.fillRect(x + 2, y + 2, 5, 3);
      ctx.fillRect(x + 8, y + 8, 4, 3);
      ctx.fillStyle = '#474242';
      ctx.fillRect(x + 5, y + 11, 5, 2);
    } else if (id === BLOCK.EMBER_FLOWER) {
      ctx.fillStyle = 'rgba(0,0,0,0)';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#7f3d22';
      ctx.fillRect(x + 7, y + 8, 2, 6);
      ctx.fillStyle = '#ff8b4a';
      ctx.fillRect(x + 5, y + 5, 6, 3);
      ctx.fillRect(x + 6, y + 3, 4, 2);
      ctx.fillStyle = '#ffd0a3';
      ctx.fillRect(x + 7, y + 4, 2, 1);
    } else if (id === BLOCK.EMBER_SHRUB) {
      ctx.fillStyle = 'rgba(0,0,0,0)';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#7d3f24';
      ctx.fillRect(x + 6, y + 8, 4, 5);
      ctx.fillStyle = '#b45831';
      ctx.fillRect(x + 4, y + 6, 8, 4);
      ctx.fillRect(x + 5, y + 4, 6, 2);
      ctx.fillStyle = '#ff9d52';
      ctx.fillRect(x + 7, y + 5, 2, 1);
    } else if (id === BLOCK.CLOUD) {
      ctx.fillStyle = 'rgba(242,250,255,0.95)';
      ctx.beginPath();
      ctx.arc(x + 5, y + 10, 4, 0, Math.PI * 2);
      ctx.arc(x + 8, y + 7, 5, 0, Math.PI * 2);
      ctx.arc(x + 11, y + 10, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(198,225,240,0.65)';
      ctx.fillRect(x + 4, y + 10, 8, 3);
    } else if (id === BLOCK.MOSS) {
      ctx.fillStyle = '#5f8a45';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#79aa58';
      ctx.fillRect(x, y, TILE, 5);
      ctx.fillRect(x + 2, y + 6, 4, 3);
      ctx.fillRect(x + 9, y + 8, 3, 3);
      ctx.fillStyle = '#406031';
      ctx.fillRect(x + 5, y + 11, 6, 3);
    } else if (id === BLOCK.MUSHROOM_SOIL) {
      ctx.fillStyle = '#665747';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#7d6d58';
      ctx.fillRect(x, y, TILE, 4);
      ctx.fillStyle = '#56493c';
      ctx.fillRect(x + 2, y + 6, 5, 3);
      ctx.fillRect(x + 9, y + 10, 3, 2);
    } else if (id === BLOCK.WHITE_MUSHROOM_STEM) {
      ctx.fillStyle = '#d8ceb7';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#efe7d4';
      ctx.fillRect(x + 5, y, 6, TILE);
      ctx.fillStyle = '#b9af9c';
      ctx.fillRect(x + 6, y + 1, 1, TILE - 2);
      ctx.fillRect(x + 9, y + 1, 1, TILE - 2);
    } else if (id === BLOCK.WHITE_MUSHROOM_CAP) {
      ctx.fillStyle = '#6f5537';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#8c6a45';
      ctx.fillRect(x + 1, y + 2, TILE - 2, 8);
      ctx.fillStyle = '#a68458';
      ctx.fillRect(x + 3, y + 3, TILE - 6, 4);
      ctx.fillStyle = '#d7cfbd';
      ctx.fillRect(x + 2, y + 10, TILE - 4, 3);
    } else if (id === BLOCK.FLY_AGARIC_STEM) {
      ctx.fillStyle = '#e8dfd5';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#f3ece4';
      ctx.fillRect(x + 5, y, 6, TILE);
      ctx.fillStyle = '#c6beb5';
      ctx.fillRect(x + 7, y + 2, 1, 3);
      ctx.fillRect(x + 8, y + 8, 1, 2);
    } else if (id === BLOCK.FLY_AGARIC_CAP) {
      ctx.fillStyle = '#a53b35';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#cb4d44';
      ctx.fillRect(x + 1, y + 2, TILE - 2, 8);
      ctx.fillStyle = '#efebe1';
      ctx.fillRect(x + 4, y + 4, 2, 2);
      ctx.fillRect(x + 8, y + 3, 2, 2);
      ctx.fillRect(x + 10, y + 6, 2, 2);
      ctx.fillRect(x + 2, y + 7, 2, 2);
      ctx.fillStyle = '#f3e7d9';
      ctx.fillRect(x + 2, y + 10, TILE - 4, 3);
    } else if (id === BLOCK.GLOW_MUSHROOM_STEM) {
      ctx.fillStyle = '#cad9c5';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#ddebd6';
      ctx.fillRect(x + 5, y, 6, TILE);
      ctx.fillStyle = '#aac2a1';
      ctx.fillRect(x + 6, y + 1, 1, TILE - 2);
      ctx.fillRect(x + 9, y + 1, 1, TILE - 2);
    } else if (id === BLOCK.GLOW_MUSHROOM_CAP) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 4 + x * 0.05);
      ctx.fillStyle = '#6fb08d';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#97dcb6';
      ctx.fillRect(x + 1, y + 2, TILE - 2, 8);
      ctx.fillStyle = `rgba(231,255,239,${0.28 + pulse * 0.25})`;
      ctx.fillRect(x + 3, y + 4, TILE - 6, 4);
      ctx.fillStyle = '#d6f3dc';
      ctx.fillRect(x + 2, y + 10, TILE - 4, 3);
    } else if (id === BLOCK.SMALL_WHITE_MUSHROOM) {
      ctx.fillStyle = '#ddd4c6';
      ctx.fillRect(x + 7, y + 9, 2, 5);
      ctx.fillStyle = '#8d704f';
      ctx.fillRect(x + 4, y + 7, 8, 3);
    } else if (id === BLOCK.SMALL_FLY_AGARIC) {
      ctx.fillStyle = '#efe8de';
      ctx.fillRect(x + 7, y + 9, 2, 5);
      ctx.fillStyle = '#cb4d44';
      ctx.fillRect(x + 4, y + 7, 8, 3);
      ctx.fillStyle = '#f5f1ea';
      ctx.fillRect(x + 6, y + 8, 1, 1);
      ctx.fillRect(x + 9, y + 7, 1, 1);
    } else if (id === BLOCK.SMALL_GLOW_MUSHROOM) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 5 + x * 0.04);
      ctx.fillStyle = '#dfead8';
      ctx.fillRect(x + 7, y + 9, 2, 5);
      ctx.fillStyle = '#9de0bb';
      ctx.fillRect(x + 4, y + 7, 8, 3);
      ctx.fillStyle = `rgba(240,255,243,${0.25 + pulse * 0.25})`;
      ctx.fillRect(x + 5, y + 7, 6, 2);
    } else if (id === BLOCK.ECHO_CORE) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 4.8 + x * 0.06);
      ctx.fillStyle = '#514c7d';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#a79fe8';
      ctx.beginPath();
      ctx.moveTo(x + 8, y + 2);
      ctx.lineTo(x + 13, y + 8);
      ctx.lineTo(x + 8, y + 14);
      ctx.lineTo(x + 3, y + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = `rgba(241,239,255,${0.18 + pulse * 0.24})`;
      ctx.fillRect(x + 4, y + 4, 8, 8);
    } else if (id === BLOCK.ECHO_SHARD_PEDESTAL) {
      ctx.fillStyle = '#5c6386';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#858eba';
      ctx.fillRect(x + 4, y + 3, 8, 3);
      ctx.fillRect(x + 5, y + 6, 6, 6);
      ctx.fillStyle = '#d9defc';
      ctx.fillRect(x + 6, y + 1, 4, 2);
    } else if (id === BLOCK.ROOT_NODE) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 3.6 + x * 0.04);
      ctx.fillStyle = '#4e3424';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#7a5537';
      ctx.fillRect(x + 6, y + 1, 4, 14);
      ctx.fillRect(x + 3, y + 6, 10, 3);
      ctx.fillStyle = `rgba(154,210,102,${0.12 + pulse * 0.18})`;
      ctx.fillRect(x + 5, y + 5, 6, 4);
    } else if (id === BLOCK.ROOT_CORE) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 3.4 + x * 0.05);
      ctx.fillStyle = '#5d4028';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#8e6a43';
      ctx.beginPath();
      ctx.arc(x + 8, y + 8, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(179,235,122,${0.14 + pulse * 0.2})`;
      ctx.fillRect(x + 4, y + 4, 8, 8);
    } else if (id === BLOCK.ROOT_STONE) {
      ctx.fillStyle = '#544a3f';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#6d6154';
      ctx.fillRect(x + 2, y + 3, 5, 4);
      ctx.fillRect(x + 9, y + 5, 4, 3);
      ctx.fillStyle = '#3d352e';
      ctx.fillRect(x + 5, y + 10, 6, 3);
    } else if (id === BLOCK.ROOT_PLATFORM) {
      ctx.fillStyle = '#5f462b';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#7d5d39';
      ctx.fillRect(x + 1, y + 4, TILE - 2, 8);
      ctx.fillStyle = '#8f6d43';
      ctx.fillRect(x + 3, y + 2, 3, 12);
      ctx.fillRect(x + 8, y + 1, 2, 13);
      ctx.fillRect(x + 11, y + 5, 2, 7);
      ctx.fillStyle = '#3f2c1d';
      ctx.fillRect(x + 6, y + 3, 1, 10);
    } else if (id === BLOCK.STEAM_WATER) {
      ctx.fillStyle = 'rgba(178,238,255,0.72)';
      ctx.fillRect(x, y + 1, TILE, TILE - 1);
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      ctx.fillRect(x, y + 2, TILE, 2);
      ctx.fillStyle = 'rgba(220,248,255,0.24)';
      ctx.fillRect(x + 3, y + 6, TILE - 6, 5);
    } else if (id === BLOCK.AIR_CRYSTAL) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 6 + x * 0.03);
      ctx.fillStyle = '#bedff0';
      ctx.fillRect(x + 6, y + 7, 4, 7);
      ctx.fillStyle = '#ecfbff';
      ctx.beginPath();
      ctx.moveTo(x + 8, y + 2);
      ctx.lineTo(x + 12, y + 8);
      ctx.lineTo(x + 8, y + 14);
      ctx.lineTo(x + 4, y + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = `rgba(255,255,255,${0.22 + pulse * 0.28})`;
      ctx.fillRect(x + 4, y + 4, 8, 8);
    } else if (id === BLOCK.AIR_ENTRANCE_FRAME) {
      ctx.fillStyle = '#a6cada';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.strokeStyle = '#f3fdff';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 1.5, y + 1.5, TILE - 3, TILE - 3);
      ctx.fillStyle = '#d4edf8';
      ctx.fillRect(x + 3, y + 3, TILE - 6, TILE - 6);
      ctx.fillStyle = '#82a9bb';
      ctx.fillRect(x + 5, y + 5, TILE - 10, TILE - 10);
    } else if (id === BLOCK.AIR_DIMENSION_PORTAL) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 7 + x * 0.08);
      ctx.fillStyle = '#dff8ff';
      ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
      ctx.fillStyle = '#9ee5ff';
      ctx.fillRect(x + 3, y + 3, TILE - 6, TILE - 6);
      ctx.fillStyle = `rgba(255,255,255,${0.18 + pulse * 0.24})`;
      ctx.fillRect(x + 5, y + 4, TILE - 10, TILE - 8);
      ctx.strokeStyle = '#f6ffff';
      ctx.strokeRect(x + 2.5, y + 2.5, TILE - 5, TILE - 5);
    } else if (id === BLOCK.AIR_THIEF_PORTAL) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 6 + x * 0.07);
      ctx.fillStyle = '#fff2cf';
      ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
      ctx.fillStyle = '#ffd98a';
      ctx.fillRect(x + 3, y + 3, TILE - 6, TILE - 6);
      ctx.fillStyle = `rgba(255,255,255,${0.12 + pulse * 0.3})`;
      ctx.fillRect(x + 4, y + 4, TILE - 8, TILE - 8);
      ctx.strokeStyle = '#fff9e5';
      ctx.strokeRect(x + 2.5, y + 2.5, TILE - 5, TILE - 5);
    } else if (id === BLOCK.INVISIBLE_BLOCK) {
      ctx.fillStyle = 'rgba(214,234,248,0.28)';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.strokeStyle = 'rgba(244,252,255,0.55)';
      ctx.strokeRect(x + 1.5, y + 1.5, TILE - 3, TILE - 3);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(x + 3, y + 3, TILE - 6, TILE - 6);
    } else if (id === BLOCK.INVISIBLE_ORE) {
      ctx.fillStyle = '#6f678f';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#d2c9ff';
      ctx.fillRect(x + 3, y + 4, 4, 4);
      ctx.fillRect(x + 9, y + 3, 3, 3);
      ctx.fillRect(x + 6, y + 10, 5, 3);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(x + 4, y + 5, 2, 1);
    } else if (id === BLOCK.AIR_HOME_PORTAL) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 5.4 + x * 0.06);
      ctx.fillStyle = '#dfd6ff';
      ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
      ctx.fillStyle = '#b7a5ff';
      ctx.fillRect(x + 3, y + 3, TILE - 6, TILE - 6);
      ctx.fillStyle = `rgba(255,255,255,${0.16 + pulse * 0.28})`;
      ctx.fillRect(x + 5, y + 4, TILE - 10, TILE - 8);
      ctx.strokeStyle = '#f5efff';
      ctx.strokeRect(x + 2.5, y + 2.5, TILE - 5, TILE - 5);
    } else if (id === BLOCK.END_GATE) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 5.2 + x * 0.07);
      ctx.fillStyle = '#d7f1c5';
      ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
      ctx.fillStyle = '#8fcf73';
      ctx.fillRect(x + 3, y + 3, TILE - 6, TILE - 6);
      ctx.fillStyle = `rgba(255,255,255,${0.14 + pulse * 0.24})`;
      ctx.fillRect(x + 5, y + 4, TILE - 10, TILE - 8);
      ctx.strokeStyle = '#f2ffe9';
      ctx.strokeRect(x + 2.5, y + 2.5, TILE - 5, TILE - 5);
    } else if (id === BLOCK.ELEMENTAL_RETURN_PORTAL) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 5.8 + x * 0.05);
      ctx.fillStyle = '#fff4c4';
      ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
      ctx.fillStyle = '#e5c96f';
      ctx.fillRect(x + 3, y + 3, TILE - 6, TILE - 6);
      ctx.fillStyle = `rgba(255,255,255,${0.16 + pulse * 0.28})`;
      ctx.fillRect(x + 4, y + 4, TILE - 8, TILE - 8);
      ctx.strokeStyle = '#fffcec';
      ctx.strokeRect(x + 2.5, y + 2.5, TILE - 5, TILE - 5);
    } else if (id === BLOCK.STONE) {
      ctx.fillStyle = '#999';
      ctx.fillRect(x + 3, y + 3, 3, 3);
      ctx.fillRect(x + 10, y + 8, 2, 2);
    } else if (id === BLOCK.COAL_ORE) {
      ctx.fillStyle = '#8b8b8b';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#1e1e1e';
      ctx.fillRect(x + 3, y + 4, 3, 3);
      ctx.fillRect(x + 9, y + 3, 4, 4);
      ctx.fillRect(x + 7, y + 10, 3, 3);
    } else if (id === BLOCK.GOLD_ORE) {
      ctx.fillStyle = '#7f7b72';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#d1b54a';
      ctx.fillRect(x + 3, y + 3, 4, 4);
      ctx.fillRect(x + 9, y + 4, 3, 3);
      ctx.fillRect(x + 7, y + 10, 4, 3);
    } else if (id === BLOCK.IRON_ORE) {
      ctx.fillStyle = '#7f7b72';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#c98f5a';
      ctx.fillRect(x + 3, y + 3, 4, 4);
      ctx.fillRect(x + 9, y + 4, 3, 3);
      ctx.fillRect(x + 7, y + 10, 4, 3);
    } else if (id === BLOCK.DIAMOND_ORE) {
      ctx.fillStyle = '#4a505b';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#64d9ec';
      ctx.fillRect(x + 3, y + 3, 3, 4);
      ctx.fillRect(x + 9, y + 4, 4, 3);
      ctx.fillRect(x + 7, y + 10, 3, 3);
      ctx.fillStyle = 'rgba(230,255,255,0.24)';
      ctx.fillRect(x + 4, y + 4, 1, 2);
    } else if (id === BLOCK.BLACKSTONE) {
      ctx.fillStyle = '#2f2f35';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#3c3c46';
      ctx.fillRect(x + 2, y + 3, 5, 4);
      ctx.fillRect(x + 9, y + 2, 4, 3);
      ctx.fillStyle = '#1b1b20';
      ctx.fillRect(x + 5, y + 9, 6, 4);
    } else if (id === BLOCK.DEEPSTONE) {
      ctx.fillStyle = '#484f59';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#5d6570';
      ctx.fillRect(x + 2, y + 2, 4, 4);
      ctx.fillRect(x + 10, y + 4, 3, 3);
      ctx.fillStyle = '#2a3037';
      ctx.fillRect(x + 6, y + 9, 5, 4);
    } else if (id === BLOCK.DEEP_ORE) {
      ctx.fillStyle = '#4a505b';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#7a58b3';
      ctx.fillRect(x + 3, y + 3, 3, 4);
      ctx.fillRect(x + 9, y + 4, 4, 3);
      ctx.fillRect(x + 7, y + 10, 3, 3);
      ctx.fillStyle = 'rgba(245,236,255,0.18)';
      ctx.fillRect(x + 4, y + 4, 1, 2);
    } else if (id === BLOCK.BASALT) {
      ctx.fillStyle = '#474247';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#5a545a';
      ctx.fillRect(x + 2, y + 2, 5, 3);
      ctx.fillRect(x + 9, y + 6, 4, 3);
      ctx.fillStyle = '#2d292d';
      ctx.fillRect(x + 5, y + 10, 6, 3);
    } else if (id === BLOCK.FIRE_SEAL) {
      ctx.fillStyle = '#5f352f';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#7d4d43';
      ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
      ctx.strokeStyle = '#b86b4c';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 2.5, y + 2.5, TILE - 5, TILE - 5);
      ctx.beginPath();
      ctx.moveTo(x + 8, y + 4);
      ctx.lineTo(x + 11, y + 8);
      ctx.lineTo(x + 8, y + 12);
      ctx.lineTo(x + 5, y + 8);
      ctx.closePath();
      ctx.stroke();
    } else if (id === BLOCK.FIRE_PORTAL) {
      ctx.fillStyle = '#2b1014';
      ctx.fillRect(x + 2, y + 1, TILE - 4, TILE - 2);
      const pulse = 0.5 + 0.5 * Math.sin(time * 6 + x * 0.1);
      ctx.fillStyle = '#ff6f1d';
      ctx.fillRect(x + 4, y + 3, TILE - 8, TILE - 6);
      ctx.fillStyle = `rgba(255,208,92,${0.35 + pulse * 0.25})`;
      ctx.fillRect(x + 6, y + 4, TILE - 12, TILE - 8);
      ctx.strokeStyle = '#7a2518';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 2.5, y + 1.5, TILE - 5, TILE - 3);
    } else if (id === BLOCK.RED_EARTH) {
      ctx.fillStyle = '#6d1f2b';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#983446';
      ctx.fillRect(x + 2, y + 3, 5, 4);
      ctx.fillRect(x + 9, y + 5, 4, 3);
      ctx.fillStyle = '#45101b';
      ctx.fillRect(x + 5, y + 10, 6, 3);
    } else if (id === BLOCK.FRIENDSHIP_ORE) {
      ctx.fillStyle = '#5e7144';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#9af0c3';
      ctx.fillRect(x + 3, y + 3, 4, 4);
      ctx.fillRect(x + 9, y + 5, 3, 3);
      ctx.fillRect(x + 6, y + 10, 4, 3);
      ctx.fillStyle = 'rgba(240,255,246,0.25)';
      ctx.fillRect(x + 4, y + 4, 1, 2);
    } else if (id === BLOCK.FRIENDSHIP_AMULET) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 4 + x * 0.08);
      ctx.fillStyle = '#1d4137';
      ctx.fillRect(x + 5, y + 5, 6, 9);
      ctx.fillStyle = '#7be2af';
      ctx.beginPath();
      ctx.arc(x + 8, y + 8, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(218,255,232,${0.2 + pulse * 0.2})`;
      ctx.fillRect(x + 4, y + 4, 8, 8);
      ctx.fillStyle = '#ecfff5';
      ctx.fillRect(x + 7, y + 7, 2, 2);
    } else if (id === BLOCK.PILLOW) {
      ctx.fillStyle = '#7f5f42';
      ctx.fillRect(x, y + 11, TILE, 5);
      ctx.fillStyle = '#d5b292';
      ctx.fillRect(x + 1, y + 10, TILE - 2, 2);
      ctx.fillStyle = '#f0d9dc';
      ctx.fillRect(x + 1, y + 5, TILE - 2, 6);
      ctx.fillStyle = '#f7eaec';
      ctx.fillRect(x + 2, y + 6, TILE - 5, 2);
      ctx.fillStyle = '#d7b7bf';
      ctx.fillRect(x + 10, y + 6, 2, 4);
      ctx.strokeStyle = 'rgba(112,78,78,0.45)';
      ctx.strokeRect(x + 1.5, y + 5.5, TILE - 3, 5);
    } else if (id === BLOCK.TORCH) {
      const flicker = 0.5 + 0.5 * Math.sin(time * 9 + x * 0.17 + y * 0.11);
      const flameW = 3 + Math.round(flicker * 2);
      const flameX = x + 8 - Math.floor(flameW / 2);
      const flameY = y + 3 - Math.round(flicker);
      ctx.fillStyle = '#74451f';
      ctx.fillRect(x + 7, y + 6, 2, 8);
      ctx.fillStyle = '#986132';
      ctx.fillRect(x + 6, y + 11, 4, 2);
      ctx.fillStyle = '#ffb347';
      ctx.fillRect(flameX, flameY + 1, flameW, 4);
      ctx.fillStyle = '#ff7a21';
      ctx.fillRect(flameX + 1, flameY, Math.max(2, flameW - 2), 3);
      ctx.fillStyle = '#fff0b8';
      ctx.fillRect(x + 7, flameY + 1, 2, 2);
    } else if (id === BLOCK.WATER) {
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      ctx.fillRect(x, y + 2, TILE, 2);
    } else if (id === BLOCK.LAVA) {
      ctx.fillStyle = 'rgba(255,255,0,0.25)';
      ctx.fillRect(x + 2, y + 2, TILE - 4, 3);
    } else if (id === BLOCK.PLANK) {
      ctx.fillStyle = '#8d5d34';
      ctx.fillRect(x, y + 3, TILE, 2);
      ctx.fillRect(x, y + 8, TILE, 2);
      ctx.fillStyle = '#d0a06b';
      ctx.fillRect(x + 4, y, 1, TILE);
      ctx.fillRect(x + 10, y, 1, TILE);
    } else if (id === BLOCK.PILLAR) {
      ctx.fillStyle = '#7a4f2d';
      ctx.fillRect(x + 6, y, 4, TILE);
      ctx.fillStyle = '#c79a63';
      ctx.fillRect(x + 7, y, 1, TILE);
      ctx.fillRect(x + 9, y, 1, TILE);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(x + 5, y + 1, 6, 2);
    } else if (id === BLOCK.LADDER) {
      ctx.fillStyle = '#8a5a31';
      ctx.fillRect(x + 4, y, 2, TILE);
      ctx.fillRect(x + 10, y, 2, TILE);
      ctx.fillStyle = '#cf9b63';
      ctx.fillRect(x + 5, y + 3, 6, 2);
      ctx.fillRect(x + 5, y + 7, 6, 2);
      ctx.fillRect(x + 5, y + 11, 6, 2);
    } else if (id === BLOCK.CHEST) {
      ctx.fillStyle = '#8b5a2b';
      ctx.fillRect(x + 1, y + 4, TILE - 2, TILE - 5);
      ctx.fillStyle = '#b77a42';
      ctx.fillRect(x + 2, y + 5, TILE - 4, 4);
      ctx.fillStyle = '#5a3818';
      ctx.fillRect(x + 1, y + 9, TILE - 2, 1);
      ctx.fillRect(x + 7, y + 8, 2, 4);
    } else if (id === BLOCK.DOOR) {
      drawDoor(ctx, x, y, false, false);
    } else if (id === BLOCK.COBWEB) {
      ctx.strokeStyle = 'rgba(240,245,255,0.8)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 1, y + 1);
      ctx.lineTo(x + TILE - 1, y + TILE - 1);
      ctx.moveTo(x + TILE - 1, y + 1);
      ctx.lineTo(x + 1, y + TILE - 1);
      ctx.moveTo(x + TILE / 2, y + 1);
      ctx.lineTo(x + TILE / 2, y + TILE - 1);
      ctx.moveTo(x + 1, y + TILE / 2);
      ctx.lineTo(x + TILE - 1, y + TILE / 2);
      ctx.stroke();
    } else if (id === BLOCK.LEAF) {
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(x + 3, y + 3, 3, 3);
    } else if (id === BLOCK.SPRUCE_LEAF) {
      ctx.fillStyle = '#28463a';
      ctx.fillRect(x + 1, y + 1, 14, 14);
      ctx.fillStyle = '#3e6656';
      ctx.fillRect(x + 3, y + 3, 4, 3);
      ctx.fillRect(x + 8, y + 5, 4, 4);
      ctx.fillStyle = 'rgba(220,255,240,0.08)';
      ctx.fillRect(x + 5, y + 2, 3, 2);
    } else if (id === BLOCK.PATH) {
      ctx.fillStyle = '#8b7048';
      ctx.fillRect(x, y + 4, TILE, TILE - 4);
      ctx.fillStyle = '#a88b61';
      ctx.fillRect(x + 2, y + 6, 4, 2);
      ctx.fillRect(x + 9, y + 9, 4, 2);
      ctx.fillStyle = '#715736';
      ctx.fillRect(x, y + 12, TILE, 2);
    } else if (id === BLOCK.SAND) {
      ctx.fillStyle = '#dcc47d';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#ead696';
      ctx.fillRect(x + 2, y + 3, 4, 2);
      ctx.fillRect(x + 9, y + 6, 3, 2);
      ctx.fillStyle = '#c2aa63';
      ctx.fillRect(x + 4, y + 10, 6, 2);
    } else if (id === BLOCK.SANDSTONE) {
      ctx.fillStyle = '#c09f60';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#d8bb7d';
      ctx.fillRect(x + 1, y + 2, TILE - 2, 3);
      ctx.fillRect(x + 3, y + 8, TILE - 6, 2);
      ctx.fillStyle = '#9f834e';
      ctx.fillRect(x + 2, y + 12, TILE - 4, 2);
      ctx.strokeStyle = 'rgba(111,85,44,0.35)';
      ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
    } else if (id === BLOCK.CACTUS) {
      ctx.fillStyle = '#2f7d40';
      ctx.fillRect(x + 5, y, 6, TILE);
      ctx.fillStyle = '#4db05e';
      ctx.fillRect(x + 6, y + 1, 1, TILE - 2);
      ctx.fillRect(x + 9, y + 2, 1, TILE - 4);
      ctx.fillRect(x + 3, y + 6, 2, 4);
      ctx.fillRect(x + 11, y + 4, 2, 5);
      ctx.fillStyle = '#8fd08f';
      ctx.fillRect(x + 7, y + 3, 1, 1);
      ctx.fillRect(x + 7, y + 8, 1, 1);
      ctx.fillRect(x + 7, y + 12, 1, 1);
    } else if (id === BLOCK.DRY_BUSH) {
      ctx.strokeStyle = '#8a7146';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 8, y + 14);
      ctx.lineTo(x + 8, y + 9);
      ctx.lineTo(x + 5, y + 6);
      ctx.moveTo(x + 8, y + 10);
      ctx.lineTo(x + 11, y + 7);
      ctx.moveTo(x + 8, y + 11);
      ctx.lineTo(x + 4, y + 10);
      ctx.moveTo(x + 8, y + 12);
      ctx.lineTo(x + 12, y + 11);
      ctx.stroke();
    } else if (id === BLOCK.FURNACE) {
      ctx.fillStyle = '#5e5e5e';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#808080';
      ctx.fillRect(x + 2, y + 2, TILE - 4, 3);
      ctx.strokeStyle = '#2e2e2e';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 3, y + 7, TILE - 6, 6);
      ctx.fillStyle = '#2d2d2d';
      ctx.fillRect(x + 5, y + 9, TILE - 10, 2);
    }
  }

  // Only static, tile-sized materials belong here: doors, growing plants and
  // animated blocks must keep their state-dependent drawing path. Cache size is bounded
  // by this material list, independent of world size and number of houses.
  const secondLayerMaterials = new Set([BLOCK.ECHO_SHARD_PEDESTAL, BLOCK.PLANK, BLOCK.SANDSTONE, BLOCK.STONE, BLOCK.CACTUS,
    BLOCK.SPRUCE_LEAF, BLOCK.FESTIVE_LEAF, BLOCK.TREE_STAR, BLOCK.PILLOW, BLOCK.CHEST,
    BLOCK.FURNACE, BLOCK.PILLAR, BLOCK.DEEPSTONE, BLOCK.WOOD, BLOCK.SPRUCE_WOOD,
    BLOCK.COAL_ORE, BLOCK.GOLD_ORE, BLOCK.IRON_ORE, BLOCK.BLACKSTONE, BLOCK.BASALT,
    BLOCK.ROOT_STONE, BLOCK.ASH_STONE, BLOCK.CLOUD, BLOCK.RED_EARTH, BLOCK.CORAL_STONE,
    BLOCK.WATER_FRAME, BLOCK.MOSSY_STONE, BLOCK.GLOW_MUSHROOM_CAP,
    BLOCK.PALM_LOG, BLOCK.PALM_LEAF, BLOCK.PALM_PLANK, BLOCK.COCONUT, BLOCK.DRY_PALM, BLOCK.DRY_PALM_LEAF, BLOCK.DRY_PALM_PLANK, BLOCK.DRY_BUSH]);
  const secondLayerSprites = new Map();
  function drawSecondLayerBlock(ctx, id, x, y) {
    if (!secondLayerMaterials.has(id) && !(id>=BLOCK.DARK_BRICK && id<=BLOCK.AMPHORA)) return false;
    const key = Game.graphics?.enabled ? ~id : id;
    let sprite = secondLayerSprites.get(key);
    if (!sprite) {
      sprite = document.createElement('canvas');
      sprite.width = TILE;
      sprite.height = TILE;
      const tileCtx = sprite.getContext('2d');
      if (!tileCtx) return false;
      drawBlock(tileCtx, id, 0, 0);
      tileCtx.globalCompositeOperation = 'source-atop';
      tileCtx.fillStyle = 'rgba(0,0,0,0.35)';
      tileCtx.fillRect(0, 0, TILE, TILE);
      secondLayerSprites.set(key, sprite);
    }
    ctx.drawImage(sprite, x, y);
    return true;
  }

  Game.worldRenderer = { drawBlock, drawDoor, drawDungeonSeal, drawSecondLayerBlock };
})();
