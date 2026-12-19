(() => {
  const G=window.MC2D, B=G.blocks.BLOCK;
  const ink='#303047', white='#f6ffff', cream='#ffefb5', gold='#f5b545', oak='#8c5032', leaf='#488d54';
  const tiers={
    wood:['#8b4e30','#c78141','#ffca72'],stone:['#52556a','#888da0','#c5cdd1'],
    iron:['#546980','#a5bace','#f0ffff'],diamond:['#18789b','#36ccd5','#aafff4'],
    steam:['#47889e','#86d1e4','#e7ffff'],friendship:['#248573','#64dca0','#caffce'],
    invisible:['#7573b4','#b0ade8','#f1e7ff']
  };
  const stones={
    deep_crystal:'#9465d1',deep_diamond:'#6993ec',fire_crystal:'#ff7738',air_crystal:'#a5edff',
    depth_crystal:'#ac6bde',lake_crystal:'#52a3ec',rift_crystal:'#f69346',echo_crystal:'#ac93fa',
    small_diamond:'#35cddd',big_diamond:'#54ede4',ember_core:'#db4736',root_heart:'#79b655'
  };
  // Inventory, drops and hands all use the same 16 x 16 pixel patterns.
  function paint(c,id,def) {
    const r=(color,x,y,w=1,h=1)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
    const stamp=(x,y,p,rows)=>rows.forEach((row,j)=>{
      for(let i=0;i<row.length;i++) if(row[i]!=='.')r(p[row[i]],x+i,y+j);
    });
    if (id === 'night_vision') {
      stamp(2,0,{x:ink,c:oak,g:gold,w:white,b:'#85c9ed',v:'#6747bc',m:'#50ffd0'},[
        '....xxxx....','....xggx....','...xccccx...','...xwwbbx...',
        '....xwbx....','...xwwbbx...','..xwwbbbbx..','.xwbmmmmmbx.',
        'xwbvvvvvvvbx','xwmvmmvvvvbx','xbvmmvvvvvbx','xbvmmvvvmvbx',
        '.xbvmmmmvbx.','.xbbvvvvbbx.','..xwbbbbbx..','...xxxxxx...'
      ]);
      return true;
    }
    if(def.kind==='bucket') {
      r('#6c8594',3,3,10,7);r('#badce0',5,1,6,2);r('#283e56',2,5,12,4);
      r('#527395',3,8,10,5);r('#97b9c9',4,8,8,6);r(white,5,9,2,3);
      r(def.liquidColor||ink,3,5,10,2);r(white,4,5,3);r('#c2e9ee',2,7,12);return true;
    }
    if(typeof id!=='string')return false;
    const [dark,mid,bright]=tiers[def.tier||id.split('_')[0]]||tiers.iron;
    const p={d:dark,m:mid,h:bright,w:white};
    if(id==='firework'||id.startsWith('show:')){
      stamp(3,0,{a:'#f54868',b:'#a13057',w:white,h:cream},[
        '....aa....','...ahab...','..ahaaab..','.ahaaaaab.','aaaaaaaaab',
        '..wwwwww..','..wwwaab..','..waaaaw..','..aabwww..','..wwwwww..',
        '..aabbab..','....hh....','....hh....','....hh....']);
    } else if(id==='dough_man'||id==='gingerbread'){
      stamp(1,1,{a:id==='dough_man'?cream:'#d58942',e:ink,w:white,b:'#d84258'},[
        '....aaaaaa....','...aaaaaaaa...','...aaewweaa...','...aaawwaaa...',
        '....aaaaaa....','aaaaaaaaaaaaaa','awaaaabbaaaawa',
        'aaa.aaaaaa.aaa','....aabbaa....','....aaaaaa....','...aaa..aaa...',
        '...www..www...','..aaaa..aaaa..']);
    } else if(def.kind==='tool') {
      r(oak,7,4,3,11);r('#d29554',7,5,1,9);r('#593739',8,13,2,2);
      if(def.toolType==='pickaxe')stamp(1,1,p,['....hhhhh.....','..hhmmmmmhh...','.hmmdmmmdmmh..','hmd..ddd..dmh.','md.........dm.','d...........d.']);
      if(def.toolType==='axe')stamp(2,1,p,['..hhh....','.hmmmh...','hmmmmmdmm','hmmdmmddd','hmmddd...','.hmd.....','..d......']);
      if(def.toolType==='shovel')stamp(4,1,p,['..hhhh..','.hmmmmd.','hmmhmmmd','hmmhmmmd','.hmmmmd.','..dddd..']);
      if(def.toolType==='sword') {
        stamp(6,0,p,['..h..','.hmd.','whmmd','whmmd','whmmd','whmmd','whmmd','.hmd.','.hmd.']);
        r(dark,3,9,11,2);r(bright,4,9,9);r(mid,7,13,3,2);
      }
    } else if(def.kind==='armor'){
      if(def.armorSlot==='head')stamp(2,3,p,['..hhhhhhhh..','.hmmmmmmmmd.','hwmmmmmmmmmd','hwmmmmmmmmmd','hmmdddddddmd','hmd......dmd','hmd......dmd','.dd......dd.']);
      if(def.armorSlot==='chest')stamp(1,2,p,['.hhh......hhh.','hmmmhh..hhmmmd','hwmmmmhhmmmmmd','hmmmmmmmmmmmmd','dddmmmmmmmmddd','..hmmmmmmmmd..','..hhmmmmmmdd..','..dmhhhhmmd...','..hmmmmmmmmd..','..dddddddddd..']);
      if(def.armorSlot==='legs'){r(dark,2,2,12,4);r(mid,3,3,10,3);r(bright,7,3,2,2);
        for(const x of [3,9]){r(dark,x,6,4,8);r(mid,x,6,3,6);r(bright,x,6,1,4);}}
      if(def.armorSlot==='feet')for(const x of [1,9])stamp(x,5,p,['.hhhm.','.hmmd.','.hmmd.','.hmmd.','hmmmmd','hmmmmd','dddddd']);
    } else if(def.kind==='spawn_egg') {
      const [a,b]=def.spawnEggColors;
      stamp(3,1,{a,b,h:white,s:'#fff9cf',d:ink},[
        '....aa....','..aaaaaa..','.aahhaaaa.','.ahhaabba.','aahaaabbba','aaaabaaaaa',
        'aabbbbaaaa','aabbbaabba','aaaaaaabba','abbaaaaaaa','.abbaaaba.','.aaaaabba.',
        '..aaaaaa..','...dddd...']);
    } else if(stones[id]) {
      const gem=stones[id];
      stamp(3,1,{a:gem,h:white,m:'#bbebea',d:ink},['....hh....','...haaa...','..haaaaa..','.hhmaaaaa.','hhmaaaaaad',
        'hmaaaaaaad','.maaaaaad.','.maaaaaad.','..maaaad..','...maad...','....ad....']);
      if(id==='big_diamond'||id==='deep_diamond'){r(gem,1,6,3,4);r(white,1,5,2,2);r(gem,12,4,3,5);}
      if(id==='root_heart'){r(leaf,2,1,4,3);r(oak,7,11,2,4);}
    } else if(id.endsWith('_ingot')){
      const base=id==='gold_ingot'?gold:mid;
      r(ink,1,8,14,5);r(base,1,7,14,5);r(base,3,5,10,3);
      r(id==='gold_ingot'?cream:bright,3,5,10,2);r(white,3,7,3);r('#333354',11,9,4,3);
    } else if(['coal','charcoal','raw_iron','raw_gold','raw_mutton','cooked_mutton','flour','dough','bread','snowball','coin'].includes(id)){
      const [a,b,h]=({coal:['#161e2d','#34374b','#646883'],charcoal:['#27192b','#483038','#956857'],
        raw_iron:['#6a5050','#b68b73','#f3c9a0'],raw_gold:['#a35c30',gold,cream],
        raw_mutton:['#ab3f5b','#f17c83','#ffdfb8'],cooked_mutton:['#723339','#bf613b','#ffad63'],
        flour:['#c69d75',cream,white],dough:['#ae7954','#e5b879',cream],bread:['#98482a','#e3983a',cream],
        snowball:['#79aace','#b7e5ef',white],coin:['#bf682c',gold,cream]})[id];
      stamp(2,3,{a,b,h},['....hhhhb...','..hhhhhbbba.','.hhbbbbbbbba','hhbbbhhbbbba','hbbbbhbbbbba','bbbbbbbbbbaa','.bbbbbbbbaaa','..baaaaaaa..','....aaaa....']);
      if(id==='coin'){r(a,7,5,2,6);r(h,8,5,2,5);}
      if(id==='bread')for(const x of [4,7,10])r(a,x,4,1,3);
      if(id.includes('mutton'))r(cream,1,10,4,3);
    } else if(id.endsWith('_pie')){
      const raw=id.startsWith('raw_'),crust=raw?'#dfb684':'#c17034';
      const filling=id.includes('berry')?'#b32c68':id.includes('meat')?'#964332':id.includes('pumpkin')?'#f68c24':'#ee562f';
      r(oak,2,9,12,4);r(crust,1,6,14,5);r(crust,3,4,10,2);
      r(raw?white:cream,3,5,10);r(gold,1,9,14);
      for(const x of [4,7,10]){r(filling,x,6,2,2);r(cream,x,10);}
    } else if(id.endsWith('_map')||id==='paper'){
      r('#9d724d',2,2,12,12);r(id==='paper'?white:cream,3,1,10,12);r('#ddae75',1,2,3,2);r('#ddae75',12,11,3,2);
      if(id!=='paper'){r(leaf,4,4,3,4);r('#73bcd0',6,7,5,2);r('#73bcd0',7,9,2,3);
        r(id==='charred_map'?ink:id==='magic_garden_map'?'#f273a8':id==='main_well_map'?'#297eaf':'#e5503d',9,3,3,3);}
    } else if(id.endsWith('_amulet')||id==='four_elements_artifact'||id==='air_thief_magnet'){
      const a=id==='final_amulet'?gold:id==='steam_amulet'?'#67cdda':id==='invisibility_amulet'?'#bb9bdf':'#8ecaeb';
      stamp(2,1,{a,h:cream,b:white,d:ink},['..aaaaaaaa..','.aah....haa.','aa........aa','aa........aa','aa........aa',
        'aa........aa','.aa..hh..aa.','..aahbbhaa..','...haaaah...','...haaaah...','....haah....','.....hh.....']);
      if(id==='four_elements_artifact')for(const [i,col] of [leaf,gold,'#e34e42','#50bbeb'].entries())r(col,6+i%2*2,8+Math.floor(i/2)*2,2,2);
    } else if(id==='stick'||id==='tasty_stick'||id==='wheat'||id==='carrot'||id==='great_tree_sapling'){
      r(oak,7,2,2,13);r('#d59756',7,3,1,10);
      if(id==='tasty_stick'){r('#a03c45',3,3,10,7);r('#f27a52',4,3,8,5);r(cream,5,4,4);}
      if(id==='wheat')for(let i=0;i<5;i++){r(gold,4,2+i*2,4,2);r(cream,8,1+i*2,3,2);}
      if(id==='carrot'){r(leaf,5,1,6,4);r('#f36c2e',4,5,8,4);r('#ff9634',6,8,4,4);r(gold,5,6,3);}
      if(id==='great_tree_sapling'){r(leaf,1,4,14,5);r('#7db763',4,1,8,6);r('#bdde76',5,2,3,2);}
    } else if(id.endsWith('_seeds')||id==='berries'){
      const a=id==='berries'?'#c33060':id==='pumpkin_seeds'?'#eda45b':id==='wheat_seeds'?gold:'#ae6540';
      r(leaf,4,3,7,2);r('#98d059',7,1,5,2);
      for(const [x,y] of [[3,6],[9,5],[6,10],[11,10]]){r(a,x,y,3,3);r(cream,x,y);}
    } else if(['glass','glass_jar','firefly_jar','medicine'].includes(id)){
      r('#75adc3',3,4,10,10);r('#315674',4,5,8,8);r(white,5,5,1,5);r('#bdf4ee',4,3,8,2);
      if(id!=='glass')r(oak,5,1,6,2);
      if(id==='firefly_jar'){r('#c0f35f',7,7,3,3);r(cream,8,7);}
      if(id==='medicine'){r(leaf,5,8,7,5);r(white,7,7,2,5);r(white,6,9,4);}
    } else if(id==='lost_wind'){for(let i=0;i<3;i++){r('#7dc6d8',1+i*2,4+i*3,11-i,2);r(white,9+i,3+i*3,3);}}
    else if(id==='fire_dungeon_key'){r(oak,2,7,13,3);r(gold,2,4,6,7);r(ink,4,6,2,3);r(gold,8,7,7,2);r(gold,12,9,2,3);}
    else return false;
    return true;
  }
  G.pixelItems={paint};
})();
