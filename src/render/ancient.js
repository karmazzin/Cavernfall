(() => {
  const G=window.MC2D,B=G.blocks.BLOCK,I=G.items.ITEM;
  function rect(c,color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h);}
  function glow(c,x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
    rect(c,g,x-r,y-r,2*r,2*r);
  }
  function gem(c,x,y,w,h,color){
    for(let i=-h;i<=h;i+=2){
      const n=Math.max(1,Math.round(w*(1-Math.abs(i/h))));
      rect(c,'#472b79',x-n-1,y+i,n*2+2,2);
      rect(c,color,x-n,y+i,n*2,2);
      rect(c,i<0?'#ffffff99':'#13074a66',x-n,y+i,n,2);
      rect(c,'#ffffffaa',x-n,y+i,1,2);
    }
  }
  function tile(c,id,x,y,size=16,time=0,v=0,power=null){
    if(id!==I.SAND_ARTIFACT && !(id>=B.DARK_BRICK&&id<=B.AMPHORA))return false;
    c.save();c.translate(x,y);c.scale(size/16,size/16);
    const r=(...a)=>rect(c,...a),color=G.blocks.BLOCK_COLORS[id];
    if(id===I.SAND_ARTIFACT){
      gem(c,8,7,7,7,'#ffc251');gem(c,8,7,3,3,'#27efe3');
    }else if(id===B.ECHO_CLUSTER){
      for(const [a,b,h] of [[4,11,4],[12,10,5],[8,7,7]])gem(c,a,b,3,h,a===8?'#97eaff':'#b777fc');
    }else if(id===B.AMPHORA){
      r('#6c3427',1,5,14,6);r('#d3874b',3,4,10,10);r('#f3b05c',5,1,6,15);
      r('#772e23',4,0,8,2);r('#13898b',3,7,10,3);r('#ffe08b',6,8,4,1);
    }else if(id===B.GLOW_VINE){
      r('#528356',7,0,2,16);
      for(let j=0;j<3;j++){r('#60b170',j%2?7:3,j*5,6,4);r('#c4ff7b',j%2?10:3,j*5,3,2);}
    }else if(id===B.COALS){
      for(let j=0;j<8;j++){
        r('#4d2633',j*2,12-j%3,2,4+j%3);
        r(j%2?'#ff8b29':'#ffce67',j*2,12-j%3,2,2);
      }
      r('#ffc044',5,10-Math.floor(time*6)%10,1,2);
    }else{
      r(color,0,0,16,16);
      r('#170e3044',0,14,16,2);r('#fffade33',0,0,16,1);
      if([B.CHAR_LOG,B.GREAT_ROOT,B.LIVE_ROOT,B.ECHO_COLUMN].includes(id)){
        for(let i=0;i<16;i+=4)r('#130c3055',i,0,2,16);
        if(id===B.ECHO_COLUMN){
          r('#282354',4,0,8,16);r('#8074e5',5,0,6,16);r('#8fdefd',7,0,2,16);
          for(const j of [1,13])r('#dbaffd',j,0,1,16);
        }else for(let j=0;j<16;j++)r(id===B.LIVE_ROOT?'#a1e663':'#c0956044',6+Math.round(3*Math.sin(j*.4)),j,3,1);
      }else if([B.ECHO_CARVED,B.RUNE,B.DUNE_CARVED,B.DUNE_GOLD,B.SEALED,B.ECHO_WIRE].includes(id)){
        const ink=power || (id===B.DUNE_GOLD?'#ffda68':id===B.DUNE_CARVED?'#834a39':id===B.SEALED?'#669397':'#b7b2fc');
        r('#170e3055',2,2,12,12);
        for(let j=-5;j<=5;j++)for(const a of [-1,1])r(ink,7+a*(5-Math.abs(j)),7+j,2,2);
        r(ink,7,6,2,4);
        if(id===B.DUNE_GOLD||id===B.ECHO_WIRE)for(const j of [0,12])r(ink,j,7,4,2);
      }else{
        for(let j=0;j<4;j++){
          r('#130e274f',0,j*4+3,16,1);
          if(id!==B.CHAR_BOARD)r('#130e274f',j%2?4:12,j*4,1,4);
          r('#fff4ce26',(j*5+v)%13,j*4,3,1);
        }
        if(id===B.WET_BRICK||id===B.ROOT_BRICK)for(let j=0;j<16;j++)
          r(id===B.WET_BRICK?'#89a653':'#925e37',j,id===B.WET_BRICK?0:j*.6,2,2+j%5);
      }
    }
    c.restore();return true;
  }
  function roots(c,s,cam,t){
    const m=s.undergroundWorldMeta;
    if(s.activeDimension!=='underground'||!m?.rootShrine?.ancient)return;
    const r=m.rootShrine;
    for(const [i,n] of r.nodes.entries()){
      if(!r.activated[i])continue;
      const x=n.tx*16+8-cam.x,y=n.ty*16+8-cam.y;
      glow(c,x,y,68,'#b1fd63aa');
      for(let j=0;j<28;j++){
        const k=(j+t*6)%28/28;
        rect(c,'#c7fe85',x+(r.coreX-n.tx)*16*k,y+(r.coreY-n.ty)*16*k,3,3);
      }
    }
  }
  function rune(c,i,x,y,col){
    const shapes=[['00100','01110','01110','11111','01110'],['01100','11000','11000','11101','01110'],['01111','11011','11101','01110','10000']];
    shapes[i].forEach((row,j)=>[...row].forEach((bit,k)=>{if(bit==='1')rect(c,col,x+k*2,y+j*2,2,2);}));
  }
  function tomb(c,r,cam,t){
    const a=r.coffin,b=r.boss,x=a.x-cam.x,y=a.y-cam.y;
    const lid=a.stage==='closed'?0:a.stage==='rising'?1-a.timer/1.6:1;
    if(!r.summoned){
    rect(c,'#603941',x,y+8,64,24);rect(c,'#d39247',x+2,y+12,60,16);
    for(let i=0;i<6;i++)gem(c,x+7+10*i,y+19,4,5,'#20b2ab');
    rect(c,'#ffdb86',x-24*lid,y-6*lid,64,8);
    rect(c,'#986344',x-24*lid,y+5-6*lid,64,3);
    }
    if(!b)return;
    const u=b.x-cam.x,v=b.y-cam.y;
    glow(c,u+16,v+15,55,'#09dfc244');
    if(b.timer<.75){
      c.fillStyle='#ffdc91';c.font='bold 11px Arial';
      c.fillText(['Удар','Волна','Обвал','Бинты','Прыжок'][b.step],u,v-32);
      if(b.step===2)for(let i=0;i<32;i++)rect(c,'#edc580',b.targetX-cam.x-22+i*19%44,y-88+(t*110+i*23)%105,3,4);
      if(b.step===3)rect(c,'#ffeeb379',u-65,v+33,162,4);
    }
    for(let i=0;i<13;i++)rect(c,b.hitCd>.18?'#fff':i%2?'#c29861':'#ffe6ac',u+4+i%3,v+4*i+3,22,4);
    rect(c,'#573236',u+6,v+11,21,7);
    for(const i of [8,19])rect(c,'#5afff2',u+i,v+12,5,3);
    rect(c,'#e1a134',u,v,32,8);gem(c,u+16,v+4,5,7,'#2bf6e2');
    rect(c,'#d7a65a',u+30,v+8,3,46);gem(c,u+31,v+7,5,8,'#e47245');
    if(b.hp<=24)for(let j=0;j<38;j++)rect(c,'#ffda8899',u+80*Math.sin(t*4+j),v+2*j,5,2);
    if(b.wave)for(let i=0;i<15;i++)rect(c,'#f8ce74',b.wave.x-cam.x-i*b.wave.dir,b.wave.y-cam.y-i%6*3,3,9);
    G.entityRenderer.drawBossHealthBar(c,b,cam);
  }
  function actors(c,s,cam,t){
    c.save();
    roots(c,s,cam,t);
    for(const r of G.ancient.rooms(s)){
      if(!r.ancient||r.x1*16<cam.x||r.x0*16>cam.x+c.canvas.width)continue;
      if(r.coffin)tomb(c,r,cam,t);
      if(r.plates){
        const x=(r.x0+r.x1)*8+8-cam.x,y=45*16-cam.y;
        glow(c,x,y,80,'#40fedb77');
        rect(c,'#122c37',x-29,y-35,58,18);
        r.order.forEach((i,j)=>rune(c,i,x-23+j*18,y-31,j<r.progress?'#86ffaf':'#fad587'));
        r.plates.forEach((q,i)=>{
          const u=q.x*16-cam.x,v=q.y*16-cam.y;
          rect(c,'#173846',u+1,v+1,14,14);
          rune(c,i,u+3,v+3,r.order.indexOf(i)<r.progress?'#93ff83':'#70ecff');
        });
      }
    }
    const p=s.player;
    if(p.sandTime>0)for(let j=0;j<40;j++)rect(c,j%2?'#ffd27d':'#eb9959',p.x-cam.x+6+10*Math.sin(t*7+j),p.y-cam.y+j%24,3,2);
    c.restore();
  }
  G.ancientArt={tile,actors,tomb};
})();
