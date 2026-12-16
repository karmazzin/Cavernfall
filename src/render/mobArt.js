(() => {
  const G=window.MC2D;
  const ink='#222036', bone='#fff0ce', gold='#ffbd52', ember='#f46232';
  // Draw on a local integer grid. Each character represents one world pixel.
  function pen(ctx,x,y) {
    return (color,u,v,w=1,h=1)=>{
      ctx.fillStyle=color;
      ctx.fillRect(x+u,y+v,w,h);
    };
  }
  function stamp(r,x,y,palette,rows) {
    rows.forEach((row,j)=>{
      for(let i=0;i<row.length;) {
        const c=row[i], start=i++;
        while(row[i]===c)i++;
        if(c!=='.')r(palette[c],x+start,y+j,i-start);
      }
    });
  }
  const clock=t=>G.graphics.reduced ? 0 : t;
  function zombie(ctx,e,x,y,time) {
    const r=pen(ctx,x,y), ash=e.ashGuardian;
    const t=clock(time)*8+e.x*.02;
    const step=Math.round(Math.sin(t)*Math.min(2,Math.abs(e.vx||0)/30));
    const skin=ash ? '#88716b' : '#83aa64', shadow=ash ? '#554246' : '#466452';
    for(const [u,lift] of [[1,Math.max(0,step)],[7,Math.max(0,-step)]]) {
      r(ink,u,16,4,8-lift);
      r(e.pirate?'#ae6340':'#485477',u,17,3,5-lift);
      r(shadow,u,20-lift,2);
      r('#573d43',u,22-lift,4);
    }
    stamp(r,0,8,{k:ink,s:ash?'#6c4a4b':e.pirate?'#923e43':'#27525b',
      a:ash?ember:e.pirate?'#df8750':'#468988',b:ash?gold:skin},[
      '..kkkkkkkk..','.kaabbbaask.','kaaskbssaask','kasssksasssk',
      '.ksaasasssk.','..ksasassk..','..kssskssk..','..kskskssk..','..k.k..kkk..'
    ]);
    stamp(r,1,0,{k:ink,m:shadow,g:skin,h:ash?'#c1987a':'#b7d77f',e:ash?gold:'#eafa88',w:bone},[
      '.kkkkkkkk.','kmmggghggk','kmghggggmk','kgggggghgk','kmgkkggkkk',
      'kmgkeggekk','kmmgggmggk','kmggkkkkmk','.kmmwkmwk.','..kkkkkk..'
    ]);
    const left=(e.dir||Math.sign(e.vx))<0;
    const armY=11+Math.round(Math.sin(t*.5));
    r(ink,left?-4:7,armY,9,4);
    r(shadow,left?-3:8,armY+1,7,2);
    r(skin,left?-4:12,armY+1,4,2);
    r(skin,left?10:0,12,2,5);
    if(e.pirate) {
      r(ink,0,-1,12,3);r('#c44844',1,1,10,2);r(gold,5,0,2,2);
      r(ink,3,4,3,3);r('#bd4243',-2,2,3,2);
    }
    if(ash) {
      r('#332539',0,0,13,2);
      r(ember,3,-2,2,4);r(gold,8,-1,2,3);
      r(ember,4,15,3,2);r(gold,5,14,1,2);
    }
  }

  function spider(ctx,e,x,y,time) {
    const r=pen(ctx,x,y), t=clock(time)*11+e.x*.1;
    for(const d of [-1,1]) for(let i=0;i<4;i++) {
      const knee=6+d*(7+i%2), v=1+i*2;
      const lift=Math.sin(t+i*3+d)>0?1:0;
      r(ink,d<0?knee:10,v,5,2);
      r('#965384',knee,v,2);
      r(ink,knee+d,v+1,2,2+lift);
    }
    stamp(r,1,-1,{k:ink,p:'#4a315c',v:'#89508c',a:'#dd5571',e:'#ffbe68',f:bone},[
      '...kkkkkk...','..kpvvvppk..','.kpvvappppk.','.kpvaaaappk.',
      'kkkkppppkkkk','kppkkkkkkppk','kaakekkekaak',
      'kkkaakkaakkk','.kkppppppkk.','...kf..fk...'
    ]);
  }

  function sheep(ctx,e,x,y,time) {
    const r=pen(ctx,x,y), t=clock(time)*9+e.x*.09;
    for(const u of [1,4,7,10]) {
      const lift=Math.abs(e.vx)>1 && Math.sin(t+u)>0?1:0;
      r(ink,u,6,2,4-lift);r('#b37e60',u,7,1,2-lift);
    }
    stamp(r,0,-2,{k:'#465165',s:'#a0b6ca',m:'#dee7e8',w:'#fffbea'},[
      '..kkk.kkkk..','.kwwwkwwwwk.','kwwwwwwmwwwk','kwwmwwmmwwwk',
      'kmwwmwwwwmmk','kwwwmwwmwwwk','kmwmwwmmwwmk','ksmmwmwwmmsk',
      '.kssmmssssk.','..kkkkkkkk..'
    ]);
    const head=e.grazing?4:Math.round(Math.sin(t*.45));
    stamp(r,e.dir<0?-2:7,head,{k:ink,l:'#9a6d60',m:'#684552',w:bone,p:'#f3a18a'},[
      '.kwwwk.','kplllpk','.klmlk.','.kwkwk.','.kmmmk.','..kpk..'
    ]);
  }

  function beast(ctx,e) {
    // Scale a finished sprite, never fractional rectangles. Mirror the whole pose.
    const moving=!e.sitting && Math.abs(e.vx)>1;
    const frame=Math.floor(clock(e.age||0)*8)%16;
    const key=['beast',e.kind,!!e.tamed,!!e.sitting,!!e.angry,moving,frame].join(':');
    const image=G.graphics.sprite(key,36,22,c=>{
      c.translate(9,8);
      paintBeast(c,e,frame*Math.PI/24);
    },false);
    ctx.imageSmoothingEnabled=false;
    if(e.dir<0){ctx.translate(22,0);ctx.scale(-1,1);}
    ctx.drawImage(image,-9,-8);
  }

  function paintBeast(ctx,e,t) {
    const tiger=e.kind==='tiger', fox=e.kind==='fox';
    const fur=tiger?'#e98c33':fox?'#d85c2c':'#73859a';
    const sun=tiger?'#ffc357':fox?'#ff9b43':'#b9c9cd';
    const dark=tiger?'#84402d':fox?'#963a2d':'#435368';
    const down=e.sitting?4:0;
    const r=pen(ctx,0,0);
    for(let i=0;i<5;i++) {
      const v=down+3-Math.round(i*(.65+.35*Math.sin(t*4)));
      r(ink,-2*i,v,3,fox?6:4);
      r(i===4 && fox?bone:tiger && i%2?ink:fur,-2*i,v+1,3,fox?4:2);
    }
    for(const u of [1,5,14,18]) {
      const lift=!down && Math.abs(e.vx)>1 && Math.sin(t*12+u)>0?2:0;
      r(ink,u,8,4,6-lift);r(u%2?dark:fur,u,8,3,5-lift);r(bone,u,12-lift,3);
    }
    r(ink,0,down,21,11-down);r(fur,1,down+1,19,9-down);
    r(sun,2,down+1,14,2);r(dark,2,9,15);r(bone,8,8,10,2);
    if(tiger) for(const u of [3,8,12,16]) {
      r(ink,u,down,2,4);r(ink,u+1,down+4,1,2);
    }
    if(!fox && !tiger) {
      r(dark,3,down+1,9,2);r(dark,7,down+3,6,2);r(sun,2,down+3,3,2);
    }
    const head=down+Math.round(Math.sin(t*3)*.65);
    stamp(r,14,head-6,{k:ink,s:sun,f:fur,d:dark,w:bone,e:e.angry?'#ff513c':'#f5de68'},[
      'k......k....','ksk...ksk...','kdfkkkdfk...','kffssffsk...',
      'kdfssffsfk..','kdfffkkffk..','kdfsfkefffkk','.kffwwwwwkkk',
      '.kdwwwwwwwk.','..kwwkkkkk..','..kwwk......','...kk.......'
    ]);
    if(tiger){r(ink,16,head-3,2,2);r(ink,19,head-3,1,2);}
    if(e.tamed){r('#ac2547',14,head+3,6,2);r(gold,18,head+4,2,2);}
  }

  function details(ctx,kind,e,x,y,time) {
    const r=pen(ctx,x,y), t=clock(time||0);
    const wave=Math.round(Math.sin(t*4));
    const mint='#87edd3', teal='#26768b', blue='#4675ac', snow='#ecffff';
    switch(kind) {
      case 'guard': case 'fireBoss': case 'fireKing': case 'friendly': {
        const [cx,top,size]=({guard:[7,9,1],fireBoss:[15,14,2],fireKing:[40,32,5],friendly:[16,16,2]})[kind];
        const friendly=kind==='friendly', glint=friendly?mint:gold;
        for(const d of [-1,1]) {
          for(let i=0;i<3;i++) {
            const u=cx+d*(5-i)*size-size;
            r(friendly?teal:'#96333c',u,top+i*size,2*size,3*size);
            r(glint,u,top+i*size,2*size,size);
          }
          r(glint,cx+d*4*size-size,top-7*size+wave,size,3*size);
        }
        stamp(r, cx-2,top+size*5,{a:glint,b:friendly?teal:ember,w:bone},['..a..','.aba.','abwba','.aba.','..a..']);
        break;
      }
      case 'kraken':
        for(let i=0;i<6;i++) {
          const u=10+i*8;
          r(teal,u,30,2,14);
          for(let v=32;v<46;v+=5)r(mint,u+2,v,2,2);
          r('#2c8395',u,10+Math.abs(i-2)*2,4,2);
        }
        r('#4da4ad',22,6,16,2);r(mint,26,6,5,2);
        for(const u of [20,36]) {r(ink,u,14,8,6);r(mint,u+2,14,4,5);r(snow,u+2,14,2,2);}
        break;
      case 'flower':
        for(let i=0;i<8;i++) {
          const u=18+Math.round(Math.cos(i*Math.PI/4)*12);
          const v=11+Math.round(Math.sin(i*Math.PI/4)*11)+wave;
          r('#cf6b29',u,v,8,8);r('#ffd653',u+1,v,6,6);r(bone,u+2,v,3,2);
        }
        r('#458254',18,30,6,16);r('#85bd56',10,33,10,5);r('#b3d875',24,29,9,5);
        break;
      case 'trunk':
        for(let i=0;i<5;i++){
          r('#412d30',9+i*4,17+i%2*4,2,17);
          r('#b77a45',10+i*4,16+i%2*4,1,10);
          r('#427149',6+i*5,1,5,5+i%2*2);r('#a1ce63',6+i*5,0,4,2);
        }
        r('#d4ff6d',11,9+wave,3,2);r('#d4ff6d',22,9+wave,3,2);
        break;
      case 'air':
        for(let i=0;i<4;i++) for(const d of [-1,1]){
          const u=15+d*(11+3*i),v=18-i*2+wave*i;
          r(blue,u,v,6,5);r(mint,u,v,5,3);r(snow,u,v,3);
        }
        r(teal,12,12,13,6);r(snow,14,13,3,3);r(snow,20,13,3,3);
        break;
      case 'thief':
        r(blue,4,7,20,7);r(mint,8,9,4,2);r(mint,16,9,4,2);
        r(teal,4,15,20,4);r(mint,21,18,4,8+wave);
        break;
      case 'keeper': case 'king':
        r(kind==='king'?gold:mint,3,10,9,2);r(ink,4,16,7,2);r(bone,6,15,3,3);
        r('#fff4ab',3,2,3);break;
      case 'bat':
        for(const d of [-1,1])for(let i=0;i<3;i++){
          const v=2-i+wave*i;
          r('#523962',5+d*(4+i*3),v,3,6-i);r('#b57bb3',5+d*(4+i*3),v,3);
        }
        r(ink,4,0,2,3);r(ink,8,0,2,3);r(gold,5,3);r(gold,8,3);break;
      case 'skeleton':
        r('#7b8290',2,0,2,8);r(snow,4,0,6);r(mint,4,4);r(mint,9,4);
        r('#55959b',1,8,11,2);r(teal,1,10,2,5+wave);break;
      case 'witch':
        r('#8a51a1',0,-4,12,2);r('#e795cc',5,-5,3,3);r('#bc76c1',2,10,2,9);
        r('#78448b',5,13,5,6);r(mint,6,12,2,2);break;
      case 'reindeer':
        r('#e7a260',3,13,14,2);r(bone,4,15,3,2);r(bone,10,16,2,2);
        r('#faf1bc',21,9,5,3);r('#ff6464',27,8,3,3);break;
      case 'santa':
        r('#8b2147',2,17,11,3);r(gold,6,17,3,3);r(bone,0,2,15,2);
        r('#b4d7ed',4,14,4,2);r(snow,11,11,2,3);break;
      case 'snowman': case 'winter':
        r('#4897b5',1,13,12,2);r(mint,3,13,3,2);r(teal,9,15,3,5+wave);
        r('#86c1d9',2,e.h-4,9,2);r(snow,2,17,2,4);break;
      case 'spirit':
        r(teal,1,2,10,6);r(mint,2,2,8,4);r(snow,3,4,2,2);r(snow,7,4,2,2);
        r('#a3e071',2,-1,3,3);r('#6cb67a',5,-2,3,2);break;
      case 'firefly':
        r('#ebff8a',0,1,4,3);r(snow,1,1,2,2);r('#558b74',2,4,2);break;
      case 'bird':
        r('#ffecae',e.dir>0?6:1,3,4,2);r('#263345',e.dir>0?0:8,5,3);
        r('#ef8164',e.dir>0?7:1,4,2,2);break;
      case 'butterfly':
        r(ink,2,0,1,5);r(bone,0,1,2);r(bone,3,1,2);r('#d56c87',1,3);r('#d56c87',3,3);break;
    }
  }
  G.mobArt={zombie,spider,sheep,beast,details};
})();
