(() => {
  const Game = window.MC2D;
  const { BLOCK: B, BLOCK_COLORS: colors } = Game.blocks;
  const key = 'cavernfall-new-graphics';
  const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let enabled = false;
  try { enabled = localStorage.getItem(key) === '1'; } catch { /* Private browsing */ }

  function apply(value) {
    enabled = value;
    document.documentElement?.classList.toggle('renewed', enabled);
  }

  function set(value) {
    apply(value);
    try { localStorage.setItem(key, enabled ? '1' : '0'); } catch { /* Session only */ }
    if (enabled && document.documentElement) Game.menuRenderer?.prepareVillage();
  }

  // Integer hash, independent of the world generator and the current camera.
  function noise(x, y) {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  const sprites = new Map();
  function sprite(key, width, height, paint, snap=true) {
    if (sprites.has(key)) return sprites.get(key);
    const image = document.createElement('canvas');
    image.width = width;
    image.height = height;
    const ctx = image.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    paint(ctx);
    if (snap) snapAlpha(ctx,width,height);
    // Custom parcels and fireworks may have unique item IDs.
    if (sprites.size >= 1536) sprites.delete(sprites.keys().next().value);
    sprites.set(key, image);
    return image;
  }

  // Snap contours of legacy paths and fractional strokes to the same grid as LILY.
  function snapAlpha(ctx,width,height) {
    const pixels=ctx.getImageData(0,0,width,height);
    for(let i=3;i<pixels.data.length;i+=4) pixels.data[i]=pixels.data[i]>=96?255:0;
    ctx.putImageData(pixels,0,0);
  }

  // Five solid colours per mineral, ordered from fissure to bright facet.
  const rock = new Map([
    [B.STONE,     ['#535563','#696c78','#7e8189','#93979a','#b2b6b0']],
    [B.DEEPSTONE, ['#252a41','#363d55','#464c63','#595f76','#73788a']],
    [B.BLACKSTONE,['#151424','#242333','#312e40','#413d50','#5d5364']],
    [B.BASALT,    ['#27232d','#38333c','#4c454c','#615660','#897475']],
    [B.BEDROCK,   ['#101421','#202430','#323440','#444755','#626471']],
    [B.SANDSTONE, ['#946338','#b17d49','#ca995c','#deb578','#efd297']],
    [B.LIMESTONE, ['#817464','#a3947f','#c4b397','#dacbad','#f6e8cd']],
    [B.SILTY_STONE,['#283b3c','#364d4d','#475e59','#59726a','#7f9580']],
    [B.MOSSY_STONE,['#314333','#465740','#5a694e','#7c8b60','#aabe77']],
    [B.ASH_STONE, ['#393038','#473f43','#5e5355','#736867','#968882']],
    [B.PACKED_ICE,['#356490','#477faf','#629ec5','#8bc5df','#c4f2f6']],
  ]);

  function mineral(ctx,id,variant) {
    const palette=rock.get(id);
    const sand=id===B.SANDSTONE || id===B.SILTY_STONE;
    const seed=id*47;
    for(let y=0;y<16;y++) for(let x=0;x<16;x++) {
      const u=x+16*(variant%4), v=y+16*(variant>>2);
      const grain=noise(u+seed,v);
      // Stagger the facets in both axes so veins can cross a block boundary.
      let a=u+Math.round(2*Math.sin(v*Math.PI/16));
      let b=v+Math.round(2*Math.sin(u*Math.PI/32));
      if (sand) a=Math.floor(u/3);
      if (id===B.BASALT) b=Math.floor(v/3);
      if (id===B.DEEPSTONE || id===B.PACKED_ICE) b+=u;
      const scale=id===B.BEDROCK ? 2 : 4;
      const coarse=noise(Math.floor(a/scale)+seed,Math.floor(b/scale));
      const fine=noise(Math.floor(u/2),Math.floor(v/2)+seed);
      let tone=Math.floor(1+3*(coarse*.67+fine*.33));
      if(grain<.023) tone--;
      if(grain>.978) tone++;
      if(id===B.PACKED_ICE && (u+v)%16<2 && fine>.32) tone=4;
      if(id===B.MOSSY_STONE && y<1+Math.floor(coarse*5)) tone=3+(fine>.54);
      ctx.fillStyle=palette[Math.min(4,Math.max(0,tone))];
      ctx.fillRect(x,y,1,1);
    }
  }

  const leaves = new Set([B.LEAF,B.SPRUCE_LEAF,B.SEQUOIA_LEAF,...Game.blocks.SEASON_LEAVES]);
  const logs = new Set([B.WOOD,B.SPRUCE_WOOD,B.GREAT_TREE_WOOD,...Game.blocks.SEASON_WOODS]);
  const animated = new Set([B.WATER,B.LAVA,B.TORCH,B.GLOW_ALGAE,B.TALL_GLOW_ALGAE,
    B.GLOW_MUSHROOM_CAP,B.SMALL_GLOW_MUSHROOM,B.ECHO_CORE,B.ROOT_NODE,B.ROOT_CORE,
    B.AIR_CRYSTAL,B.WATER_CRYSTAL,B.END_GATE,B.FRIENDSHIP_AMULET,
    ...Object.keys(B).filter(k=>k.includes('PORTAL')).map(k=>B[k])]);

  function material(ctx, id, variant, frame) {
    const rect = (color,x,y,w,h) => {
      ctx.fillStyle = color;
      ctx.fillRect(x,y,w,h);
    };
    const rand = i => noise(i+17,variant+id*9);
    const light = '#fff6b833', shade = '#20132f38';
    if (id === B.GRASS || id === B.DIRT || id === B.SAND) {
      rect(id === B.SAND ? '#e5c380' : '#985f40',0,0,16,16);
      for (let i=0;i<24;i++) {
        const x = Math.floor(rand(i)*14), y = Math.floor(rand(i+24)*15);
        rect(i%3 ? shade : light,x,y,id===B.SAND ? 1 : 3,1);
        if (i%4===0) rect(light,x+1,y+1,2,1);
      }
      if (id === B.GRASS) for (let x=0;x<16;x+=2) {
        const h = 3+Math.floor(rand(x)*4);
        rect('#574335',x,0,2,h+1);
        rect('#387348',x,0,2,h);
        rect('#70ad4f',x,0,2,h-2);
        rect('#adcf60',x,0,2,1+(x%4===0));
      }
    } else if (rock.has(id)) {
      mineral(ctx,id,variant);
    } else if (leaves.has(id)) {
      rect(colors[id],0,0,16,16);
      rect('#1029384d',0,0,16,16);
      for (let i=0;i<26;i++) {
        const x=Math.floor(rand(i)*14), y=Math.floor(rand(i+32)*14);
        rect(colors[id],x,y,3,3);
        rect(i%2 ? '#f5fa884d' : light,x,y,2,1);
        rect(shade,x+1,y+2,2,1);
      }
    } else if (logs.has(id) || id===B.PLANK) {
      for (let i=0;i<15;i++) {
        const x=Math.floor(rand(i)*12), y=Math.floor(rand(i+20)*12);
        rect(i%2 ? light : shade,x,y,id===B.PLANK ? 5 : 1,id===B.PLANK ? 1 : 5);
      }
      rect(shade,4,8,4,2);
      rect(light,5,10,3,1);
    } else if (id===B.WATER || id===B.LAVA) {
      const water = id===B.WATER;
      rect(water ? '#247fac' : '#de4930',0,0,16,16);
      for (let i=0;i<6;i++) {
        const x=(i*7+frame*2+variant*3)%16;
        const color=i%2 ? shade : water ? '#79dce4' : '#ffbd47';
        for(const start of [x,x-16]) rect(color,start,2+i*2,3+i%3,1);
      }
    }
  }

  function block(ctx,id,x,y,time,growth,paint,variant) {
    if (id===B.AIR) return;
    if (!rock.has(id)) variant = (variant + (variant>>2)*3) & 3;
    const frame = animated.has(id) && !motion?.matches ? Math.floor(time*5)%8 : 0;
    const stage = Math.min(4,Math.max(0,Math.floor(growth/30)));
    const image = sprite(`b:${id}:${stage}:${frame}:${variant}`,16,32,c=>{
      c.translate(0,16);
      paint(c,id,0,0,frame/5,stage*30);
      material(c,id,variant,frame);
      Game.pixelBlocks.paint(c,id,variant,frame,stage,mineral);
    }, !rock.has(id));
    if (!motion?.matches && (Game.blocks.FLOWERS.has(id) || id===B.FERN || id===B.REED)) {
      const sway = Math.round(Math.sin(time*1.6+variant)*.9);
      ctx.drawImage(image,0,16,16,8,x+sway,y,16,8);
      ctx.drawImage(image,0,24,16,8,x,y+8,16,8);
    } else ctx.drawImage(image,x,y-16);
  }

  function frame(ctx,{x,y,w,h},active=false,panel=false) {
    ctx.fillStyle = panel ? '#102830f5' : active ? '#366758' : '#1c4045';
    ctx.fillRect(x,y,w,h);
    ctx.strokeStyle = active ? '#bafa85' : panel ? '#85d8bc' : '#599493';
    ctx.lineWidth = 2;
    ctx.strokeRect(x+1,y+1,w-2,h-2);
    ctx.fillStyle = '#d8ffbc30';
    ctx.fillRect(x+2,y+2,w-4,2);
    ctx.fillStyle = '#05162188';
    ctx.fillRect(x+2,y+h-5,w-4,3);
  }

  // Keep the feet planted while shoulders rise and fall. No simulation state changes.
  function pose(ctx,actor,camera,time) {
    if (!enabled || motion?.matches) return;
    const floor = (actor.sleeping ? actor.sleepBlockY : actor.y) - camera.y + (actor.sleeping ? 10 : actor.h || 22);
    if (!Number.isFinite(floor)) return;
    const phase = time * (actor.sleeping ? 1.6 : actor.atWork ? 4 : 2.5) + actor.x*.13;
    const lift = Math.round(Math.sin(phase)*.72)/(actor.h || 22);
    ctx.translate(0,-floor*lift);
    ctx.scale(1,1+lift);
  }

  function particles(ctx,id,x,y,tx,ty,time) {
    if (motion?.matches || Game.winterUi?.settings?.low) return;
    if (id!==B.TORCH && !leaves.has(id)) return;
    const ember = id===B.TORCH;
    const seed = noise(tx,ty);
    if (!ember && seed>.14) return;
    const t = (time*(ember ? .72 : .23) + seed*5)%1;
    ctx.fillStyle = ember ? '#ffdb71' : id===B.CHERRY_LEAF ? '#ffc3d5' : '#c4ce65';
    ctx.fillRect(Math.floor(x+8+Math.sin(t*7+seed)*(ember ? 2 : 7)),
      Math.floor(y+(ember ? 4-t*12 : 12+t*34)),ember ? 1 : 2,1);
  }

  function sky(ctx,canvas,camera,phase,time) {
    const {width:w,height:h} = canvas;
    const dx = motion?.matches ? 0 : camera.x;
    const drift = motion?.matches ? 0 : time*1.6;
    const night = phase==='night';
    ctx.save();
    ctx.fillStyle = night ? '#afcaee20' : '#fffbe892';
    const offset = Math.floor(dx*.055+drift);
    for(let i=Math.floor(offset/300)-1;i<=(offset+w)/300;i++) {
      const x=i*300-offset, y=Math.floor(h*(.08+noise(i,5)*.24));
      ctx.fillRect(x,y,118,8);
      ctx.fillRect(x+16,y-8,78,8);
      ctx.fillRect(x+30,y-16,38,8);
      ctx.fillRect(x+98,y+12,36,4);
    }
    for (const layer of [0,1]) {
      const shift = Math.floor(dx*(layer ? .095 : .03));
      ctx.fillStyle = night ? ['#182947','#10203b'][layer] : ['#7aa6ba70','#44798773'][layer];
      for(let x=-(shift%8);x<w;x+=8) {
        const u=(x+shift)/8;
        const ridge = Math.sin(u*.081+layer*7)*.078+Math.sin(u*.19)*.023;
        const top = 6*Math.round(h*(.49+layer*.114+ridge)/6);
        ctx.fillRect(x,top,8,h-top);
        if(layer && u%3===0) {
          const height=12+Math.floor(noise(u,9)*6)*4;
          ctx.fillRect(x,top-height,8,height);
          ctx.fillRect(x-4,top-height+8,4,height-8);
          ctx.fillRect(x+8,top-height+8,4,height-8);
        }
      }
    }
    ctx.restore();
  }

  Game.graphics = { get enabled(){return enabled;}, get reduced(){return !!motion?.matches;},
    apply,set,sky,particles,pose,noise,sprite,block,frame };
})();
