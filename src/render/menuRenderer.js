(() => {
  const Game = window.MC2D;
  let villageReady = false;
  function prepareVillage() {
    if (villageReady) return;
    const canvas = document.createElement('canvas');
    const ctx=canvas.getContext("2d");
    const glyphs={
      C:['01111','11000','11000','11000','01111'],A:['01110','11011','11111','11011','11011'],
      V:['11011','11011','11011','01010','00100'],E:['11111','11000','11110','11000','11111'],
      R:['11110','11011','11110','11011','11011'],N:['11001','11101','11111','10111','10011'],
      F:['11111','11000','11110','11000','11000'],L:['11000','11000','11000','11000','11111']
    };
    canvas.width=35;canvas.height=12;
    for(const [word,left,top] of [['CAVERN',0,0],['FALL',6,6]]) {
      for(const depth of [1,0]) [...word].forEach((ch,i)=>glyphs[ch].forEach((row,j)=>{
        ctx.fillStyle=depth?'#713726':top?(j<2?'#ffc264':'#f38b38'):(j<2?'#fff4d7':'#ffdfa6');
        for(let k=0;k<5;k++)if(row[k]==='1')ctx.fillRect(left+i*6+k,top+j+depth,1,1);
      }));
    }
    document.documentElement.style.setProperty('--pixel-logo','url('+canvas.toDataURL()+')');
    villageReady = true;
  }

  Game.menuRenderer = { prepareVillage };
})();
