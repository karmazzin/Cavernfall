(() => {
  const G=window.MC2D;
  const regalia={
    water:['#123968','#267fbd','#75ebfa','#c8ffff'],
    air:['#6276ad','#d4e4ff','#fff8ca','#fffcf2'],
    underground:['#163632','#257156','#7efa90','#b57857'],
    fire:['#852c20','#fff3ce','#ffa637','#ffd468'],
    prisoner:['#342737','#79616a','#db995b','#998175'],
    sick:['#394758','#758595','#a5bfc9','#bdd1d5']
  };
  function king(ctx,s,e,cam,t,kind){
    const sick=kind==='water'&&!s.waterWorldMeta?.mainWell?.completed;
    const captive=kind==='fire'&&!e.freed;
    const [shadow,cloth,gem,hair]=regalia[sick?'sick':captive?'prisoner':kind];
    const gold=sick?'#978663':kind==='underground'?'#ad9371':'#ffc959';
    const stride=e.vx?Math.round(Math.sin(t*10)*2):0;
    ctx.save();ctx.translate(Math.round(e.x+e.w/2-cam.x),Math.round(e.y+e.h-cam.y));
    const box=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
    for(const a of [-1,1])box(a*6-4,-6-a*stride,8,6,shadow);
    ctx.translate(0,Math.round(Math.sin(t*2))+(sick||captive?4:0));
    for(let i=0;i<12;i++){
      const w=10+Math.floor(i*.55);
      box(-w,-30+i*2,w*2,2,shadow);
      box(-w+2,-30+i*2,w*2-4,2,cloth);
      box(-2,-30+i*2,4,2,gold);
    }
    for(const a of [-1,1]){
      box(a*12-5,-31,10,7,shadow);box(a*12-4,-32,8,5,gold);
      box(a*12-2,-30,4,3,gem);
      if(kind==='air'||kind==='water'){
        for(let i=0;i<6;i++)box(a*(12+i),-38-i+Math.round(Math.sin(t+i)),2,8-i,hair);
      }
    }
    box(-10,-44,20,16,shadow);box(-8,-42,16,13,hair);
    box(-6,-38,12,8,sick?'#84a4ab':kind==='water'?'#4cc7dd':kind==='underground'?'#9c735c':'#d99167');
    const look=Math.sign(s.player.x-e.x);
    for(const a of [-1,1])box(a*4-1+look,-36,3,t%4<.16?1:3,kind==='underground'?gem:'#221e37');
    for(let i=0;i<6;i++)box(-7+i+Math.round(Math.sin(t+i*.4)),-30+i*2,14-2*i,2,hair);
    if(!captive&&(kind!=='fire'||e.state==='returned')){
      box(-11,-45,22,5,gold);
      for(let i=-2;i<=2;i++)box(i*5-1,-50+Math.abs(i)%2*3,3,7,gold);
      box(-2,-48,5,7,gem);box(-1,-47,2,3,'#fffada');
    }
    if(!captive){
      box(17,-36,3,35,gold);box(15,-38,7,9,shadow);box(16,-40,5,9,gem);
      box(17,-40,2,4,'#ffffff');
    }
    if(kind==='fire'||kind==='air'&&s.airWorldMeta?.lostWindsDelivered)
      for(let i=0;i<9;i++)box((i*13)%31-16,-((t*15+i*11)%48),2,3,gem);
    ctx.restore();
  }

  function resident(ctx,s,e,cam,t,kind){
    const x=Math.round(e.x-cam.x),y=Math.round(e.y-cam.y),i=e.outfit||0;
    const sick=kind==='water'&&!s.waterWorldMeta?.mainWell?.completed;
    const palette={water:['#157290','#44b8af','#314995','#ad5e93','#3e8bba'],
      air:['#fbefc1','#8edfec','#e6eaff','#cfb3ed','#c1ccf6'],
      fire:['#633333','#9b402b','#423b54','#873244','#62444a'],
      underground:['#985b36','#46836a','#775295','#925349']}[kind];
    ctx.save();ctx.translate(x,y);
    const box=(a,b,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(a,b,w,h);};
    const cloth=sick?'#77909c':palette[i%palette.length];
    if(kind==='underground'){
      if(e.sleeping){ctx.translate(14,6);ctx.rotate(Math.PI/2);}
      for(let j=0;j<2;j++)box(2+j*7,15,4,4+Math.round(Math.sin(t*6+j*3)), '#492d31');
      box(0,2,14,9,'#836657');box(2,0,3,4,'#b79472');box(10,-2,3,6,'#ad988a');
      for(const dx of [2,9])box(dx,5,3,e.sleeping?1:3,'#9bffd7');
    }
    box(1,10,12,6,cloth);box(1,11,12,1,'#ffde91');box(5,11,3,3,'#77f9db');
    if(i%2)box(0,8,4,10,cloth);
    if(i>=2){box(0,1,14,2,cloth);box(4,-1,6,2,cloth);}
    if(sick){box(2,3,10,5,'#a8b7b2');box(4,5,2,1,'#465676');box(9,5,2,1,'#465676');}
    ctx.restore();
  }

  const previous=new WeakMap();
  function bosses(ctx,s,cam,t){
    const seen=previous.get(s)||{};
    previous.set(s,seen);
    for(const [name,color] of Object.entries({fireBoss:'#ff9133',fireKing:'#ff512f',kraken:'#62f1df',goldenFlowerGuardian:'#ffe84c',airGuardian:'#f2faff',airThief:'#cec4ff',evilTrunk:'#e776fa'})){
      const e=s[name],old=seen[name];
      if(!e&&!old)continue;
      if(e&&e!==old?.actor)seen[name]={actor:e,start:t,dim:s.activeDimension};
      const rec=seen[name],b=rec.actor;
      if(!e)rec.end??=t;
      if(rec.dim!==s.activeDimension||t-rec.end>1){delete seen[name];continue;}
      const x=Math.round(b.x+b.w/2-cam.x),y=Math.round(b.y+b.h*.4-cam.y);
      ctx.save();ctx.translate(x,y);ctx.fillStyle=color;
      const pulse=Math.sin(t*(b.hp<b.maxHp*.5?11:5)),spread=rec.end?(t-rec.end)*58:Math.max(0,1-t+rec.start)*60;
      if(spread>0||b.hp<b.maxHp*.5||b.phase==='cast')for(let j=0;j<18;j++)
        ctx.fillRect(Math.round(Math.cos(j*2.4+t)* (spread+b.w*.58)),Math.round(Math.sin(j*2.4+t)*(spread+b.h*.5)),2,3);
      if(e){
        for(const a of [-1,1]){
          if(name==='fireKing'||name==='fireBoss'){
            for(let i=0;i<7;i++)ctx.fillRect(a*(b.w*.24+i%3*3),-10+i*5,3,5);
            if(name==='fireKing')for(let i=0;i<4;i++){ctx.fillStyle=i%2?'#ff8b22':'#282033';ctx.fillRect(a*(4+i*6)-3,-b.h*.4-8-i*2,6,16+i*2);}
          }else if(name==='airGuardian'){
            for(let i=0;i<8;i++)ctx.fillRect(a*(18+i*3)-2,-15+i*pulse*2,5,25-i*2);
          }else if(name==='airThief'){
            ctx.fillStyle='#271f47';ctx.fillRect(-10,-11,20,8);ctx.fillStyle=color;ctx.fillRect(a*5-2,-9,4,2);
          }else if(name==='goldenFlowerGuardian'){
            for(let i=0;i<7;i++)ctx.fillRect(a*Math.sin(i*.48)*(23+pulse*3)-3,Math.cos(i*.48)*25-4,6,9);
          }else{
            for(let j=0;j<3;j++)for(let i=0;i<12;i++){
              const u=a*(b.w*.25+j*5+i+Math.sin(t*3+i*.4+j)*5);
              ctx.fillStyle=name==='kraken'?'#364273':'#4d302a';
              ctx.fillRect(u,i*3-5,6,5);ctx.fillStyle=color;ctx.fillRect(u+1,i*3-5,2,2);
            }
          }
        }
      }
      ctx.restore();
    }
  }
  function atmosphere(ctx,s,cam,t,view){
    const m=s.fireWorldMeta,d=s.fireDungeon,end=s.endWorldMeta;
    const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(Math.round(x-cam.x),Math.round(y-cam.y),w,h);};
    const well=s.waterWorldMeta?.mainWell;
    if(well?.glow>0){
      const r=80+(3-well.glow)*160;
      ctx.save();ctx.globalAlpha=well.glow/3;ctx.strokeStyle='#fff9ab';ctx.lineWidth=4;
      ctx.beginPath();ctx.arc(well.centerX*16-cam.x,well.baseY*16-cam.y,r,0,Math.PI*2);ctx.stroke();ctx.restore();
    }
    if(m&&s.activeDimension==='fire'){
      const restored=s.friendlyFireKing?.state==='returned';
      for(const x of [...(m.piers||[]),m.castle.x0,m.castle.x1]){
        const y=m.castle.floorY*16-96;
        for(let i=0;i<8;i++)rect(x*16+1,y+i*4,14,4,restored?'#fff5b9':'#8d1930');
        rect(x*16+6,y+5,4,18,restored?'#ed9a2c':'#241728');
      }
      const fade=d.released?Math.max(0,(s.friendlyFireKing?.stateTimer??0)/1.1):1;
      for(const a of [-1,1])for(const h of [3,11])for(let i=0;i<18;i++){
        if(i>2&&i>17*fade)continue;
        rect(d.centerX*16+a*(104-i*5),(d.y1-2-h)*16+(h>5?5:-2)*i+Math.sin(i*.24)*9,6,5,i%2?'#918294':'#4c4658');
      }
      if(!d.released)rect(d.centerX*16-49,(d.y1-4)*16,102,3,'#ff3622');
      else if(fade>0)rect(d.centerX*16-90,(d.y1-12)*16,180,160,'rgba(255,214,99,'+(1-fade)*.48+')');
    }
    if(end&&s.activeDimension==='end'){

      // Alternating bands of bark, knots and glowing resin on the rear trunk.
      for(let i=0;i<32;i++){
        for(let j=0;j<21;j++){
          const tx=end.centerX-10+j,ty=15+i*3;
          if(s.world[ty][tx]!==G.blocks.BLOCK.GREAT_TREE_WOOD||G.layers.at(s,tx,ty)!==3)continue;
          const x=tx*16+3+5*Math.sin(i*.65+j);
          rect(x,ty*16,3,14,'#29132a80');
          rect(x+4,ty*16+4,2,9,'#f3bb7570');
        }
      }
      for(let i=0;i<105;i++){
        const x=end.centerX*16+Math.sin(i*.4)*35,y=(i+12)*16;
        rect(x,y,3,15,end.bossDefeated?'#ffda68':'#966a95');
        if(end.bossDefeated)rect(x+Math.sin(i*17)*300,y,6,5,'#ffa6cc');
      }
    }
    if(G.graphics.reduced||G.winterUi?.settings?.low)return;
    const k=s.activeDimension;
    const colors={water:'#94ecff99',underground:'#ffd36988',fire:'#ff9252',air:'#ffffff99',end:end?.bossDefeated?'#ffe375':'#a2edc9'};
    if(!colors[k])return;
    const ash=k==='fire'&&s.biomeAt[Math.floor(s.player.x/16)]==='ash_fields';
    for(let i=0;i<43;i++){
      const u=(i*173.7+Math.sin(i+t)*7)%view.width,v=((i*75.53+(ash||k==='end'?t:-t)*14)%view.height+view.height)%view.height;
      ctx.fillStyle=ash?'#cfbdbe':colors[k];ctx.fillRect(u,v,k==='air'?10:2+i%3,2);
    }
  }
  G.interworldArt={king,resident,bosses,atmosphere};
})();
