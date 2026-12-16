(() => {
  const Game = window.MC2D;
  const { TILE } = Game.constants;

  function drawMountain(ctx, canvas, color, peaks, baseY) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, canvas.height);
    const step = canvas.width / (peaks.length - 1);
    for (let i = 0; i < peaks.length; i += 1) {
      ctx.lineTo(i * step, peaks[i]);
    }
    ctx.lineTo(canvas.width, canvas.height);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let i = 0; i < peaks.length - 1; i += 1) {
      const x = i * step;
      const y = peaks[i];
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + step * 0.5, y - 28);
      ctx.lineTo(x + step, peaks[i + 1]);
      ctx.lineTo(x + step, baseY);
      ctx.lineTo(x, baseY);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawMenuBackground(ctx, canvas, state) {
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, '#0f1d2a');
    gradient.addColorStop(0.5, '#204060');
    gradient.addColorStop(1, '#5e7f5a');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    drawMountain(ctx, canvas, '#1a2431', [canvas.height * 0.64, canvas.height * 0.38, canvas.height * 0.58, canvas.height * 0.32, canvas.height * 0.6, canvas.height * 0.44], canvas.height);
    drawMountain(ctx, canvas, '#253525', [canvas.height * 0.78, canvas.height * 0.56, canvas.height * 0.72, canvas.height * 0.5, canvas.height * 0.76, canvas.height * 0.62], canvas.height);

    const lavaGradient = ctx.createRadialGradient(canvas.width * 0.74, canvas.height * 0.76, 10, canvas.width * 0.74, canvas.height * 0.76, 180);
    lavaGradient.addColorStop(0, 'rgba(255,156,72,0.85)');
    lavaGradient.addColorStop(0.35, 'rgba(255,96,24,0.4)');
    lavaGradient.addColorStop(1, 'rgba(255,96,24,0)');
    ctx.fillStyle = lavaGradient;
    ctx.beginPath();
    ctx.arc(canvas.width * 0.74, canvas.height * 0.76, 180, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1f1c19';
    ctx.fillRect(0, canvas.height * 0.82, canvas.width, canvas.height * 0.18);

    for (let i = 0; i < 20; i += 1) {
      const x = 24 + i * 34;
      const y = canvas.height * 0.82 - ((i % 3) * 6);
      ctx.fillStyle = i % 5 === 0 ? '#3b7a3f' : i % 4 === 0 ? '#7f7f85' : '#8d5a35';
      ctx.fillRect(x, y, TILE * 1.3, TILE * 1.3);
    }

    ctx.fillStyle = 'rgba(0,0,0,0.36)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  // Same framing as village-call.png. The village is 75 tiles wide.
  let villageReady = false;
  function prepareVillage() {
    if (villageReady) return;
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 488;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const B = Game.blocks.BLOCK;
    const sky = ctx.createLinearGradient(0,0,0,232);
    sky.addColorStop(0,'#5da6cf');
    sky.addColorStop(1,'#ffdea2');
    ctx.fillStyle = sky;
    ctx.fillRect(0,0,1200,232);
    Game.graphics.sky(ctx,{width:1200,height:316},{x:0},'day',0);
    ctx.translate(-3,232);
    function row(id,x,y,n=1,shade=0) {
      for(let i=0;i<n;i++) Game.worldRenderer.drawBlock(ctx,id,(x+i)*16,y*16,0,0,(x+i+y)&3);
      if(shade) {
        ctx.fillStyle = 'rgba(17,21,46,'+shade+')';
        ctx.fillRect(x*16,y*16,n*16,16);
      }
    }
    row(B.PATH,0,0,76);
    row(B.DIRT,0,1,76,.14);
    row(B.DIRT,0,2,76,.28);
    row(B.STONE,0,3,76,.27);
    for(let y=4;y<17;y++) row(B.PACKED_ICE,0,y,76,.22+y*.023);
    for (const [x,y,n] of [[31,15,8],[58,9,5],[63,10,2],[69,11,4],[58,14,5],[63,15,2]]) row(B.PLANK,x,y,n);
    for(const x of [59,67]) for(let y=11;y<16;y++) row(B.WOOD,x,y);
    for(const [x,w,roof] of [[-6,9,B.DEEPSTONE],[8,8,B.BLACKSTONE],[26,9,B.WOOD],[41,11,B.HAY_BALE],[59,8,B.DEEPSTONE],[74,9,B.WOOD]]) {
      row(B.PLANK,x,0,w);
      for(let y=-4;y<0;y++) {
        row(roof===B.BLACKSTONE ? B.STONE : B.PLANK,x,y,w,.43);
        for(const col of [x,x+w-1]) row(B.WOOD,col,y);
      }
      row(roof,x-1,-5,w+2);
      if(roof===B.WOOD) {
        for(let i=0;i<4;i++) {
          row(B.PLANK,x+i,-6-i,w-2*i,.28);
          row(B.WOOD,x+i,-6-i);
          row(B.WOOD,x+w-1-i,-6-i);
        }
      } else row(roof===B.HAY_BALE ? B.WOOD : B.BLACKSTONE,x,-6,w);
      for(const col of [x+1,x+w-2]) {
        row(B.TORCH,col,-4);
        const glow=ctx.createRadialGradient(col*16+8,-59,1,col*16+8,-59,32);
        glow.addColorStop(0,'#ffc460a6');
        glow.addColorStop(1,'#ff9b3100');
        ctx.fillStyle=glow;
        ctx.fillRect(col*16-24,-91,64,64);
      }
      row(B.CHEST,x+2,-1);
      row(B.PILLOW,x+4,-1);
    }
    row(B.BLACKSTONE,16,-4,5);
    for(let y=-7;y<-4;y++) row(B.BLACKSTONE,17,y,2);
    row(B.FURNACE,17,-1,2);
    for (const [x,profession,dir] of [[27,'miner',1],[31,'smith',-1],[33,'miner',-1],[37,'',1],[43,'miner',1],[50,'merchant',-1],[62,'smith',1],[65,'miner',-1]]) {
      Game.entityRenderer.drawHuman(ctx,{x:x*16,y:-22,vx:0,dir,profession},{x:0,y:0},0);
    }
    document.documentElement.style.setProperty('--village','url('+canvas.toDataURL()+')');
    const glyphs={
      C:['01111','11000','11000','11000','01111'],A:['01110','11011','11111','11011','11011'],
      V:['11011','11011','11011','01010','00100'],E:['11111','11000','11110','11000','11111'],
      R:['11110','11011','11110','11011','11011'],N:['11001','11101','11111','10111','10011'],
      F:['11111','11000','11110','11000','11000'],L:['11000','11000','11000','11000','11111']
    };
    canvas.width=35;canvas.height=12;
    for(const [word,left,top] of [['CAVERN',0,0],['FALL',6,6]]) {
      for(const depth of [1,0]) [...word].forEach((ch,i)=>glyphs[ch].forEach((row,j)=>{
        ctx.fillStyle=depth?'#225465':top?(j<2?'#bcf487':'#7dc97a'):(j<2?'#f4fff7':'#9ae4ed');
        for(let k=0;k<5;k++)if(row[k]==='1')ctx.fillRect(left+i*6+k,top+j+depth,1,1);
      }));
    }
    document.documentElement.style.setProperty('--pixel-logo','url('+canvas.toDataURL()+')');
    villageReady = true;
  }

  Game.menuRenderer = { drawMenuBackground, prepareVillage };
})();
