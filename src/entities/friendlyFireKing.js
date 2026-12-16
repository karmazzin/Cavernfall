(() => {
  const Game = window.MC2D;
  const { TILE } = Game.constants;
  const { BLOCK } = Game.blocks;
  const { addToInventory } = Game.inventory;

  function moveToward(current, target, speed, dt) {
    const delta = target - current;
    if (Math.abs(delta) <= 1.5) return target;
    return current + Math.sign(delta) * Math.min(Math.abs(delta), speed * dt);
  }

  function returnHome(s,k,d,m,dt){
    if(!k.freed||k.state==='returned')return;
    if(k.state==='awakening'){
      k.stateTimer-=dt;
      if(k.stateTimer>0)return;
      if(!d.giftGiven&&!addToInventory(s,BLOCK.FRIENDSHIP_AMULET,1)){
        s.ui.noticeText='Освободи место для Амулета дружбы.';s.ui.noticeTimer=2;return;
      }
      d.giftGiven=true;
      s.ui.noticeText='Спасибо за свободу! Прими Амулет дружбы. Я возвращаюсь на трон.';
      s.ui.noticeTimer=6;
      k.state='walk_to_shaft';
    }
    const shaft=d.access.shaftX*TILE, top=m.castle.floorY*TILE-k.h;
    const goal=m.castle.throneX*TILE-k.w/2;
    k.stepUpHeight=TILE;
    k.vx=0;
    k.vy=(k.vy||0)+Game.constants.GRAVITY*dt;
    if(k.state==='climbing'){
      const ladder=Game.world.getBlock(s,d.access.shaftX,Math.floor((k.y+k.h-1)/TILE),1);
      if(ladder===BLOCK.LADDER)k.vy=-Math.min(70,(k.y-top)/dt);
      if(k.y<=top+.05)k.state='return_to_castle';
    }
    if(k.state!=='climbing'){
      const returning=k.state==='return_to_castle';
      const dx=(returning?goal:shaft)-k.x;
      k.dir=Math.sign(dx);
      k.vx=k.dir*Math.min(82,Math.abs(dx)/dt);
      if(Math.abs(dx)<.1){
        if(!returning)k.state='climbing';
        else if(k.onGround){
          k.state='returned';Game.audio.realmSound('crown');
          s.ui.noticeText='Добрый огненный король вернулся на трон.';s.ui.noticeTimer=5;
        }
      }
      if(returning&&k.x<shaft+3*TILE&&k.y<=top+1)k.vy=0;
    }
    Game.physics.moveEntity(s,k,dt);
  }

  function updateFriendlyFireKing(state, dt) {
    if (state.activeDimension !== 'fire' || !state.friendlyFireKing) return;
    const king = state.friendlyFireKing;
    const dungeon = state.fireDungeon;
    const fireMeta = state.fireWorldMeta;
    if (!dungeon) return;
    if(state.worldMeta.interworld&&fireMeta)return returnHome(state,king,dungeon,fireMeta,dt);

    if (king.state === 'awakening') {
      king.stateTimer = Math.max(0, (king.stateTimer || 0) - dt);
      if (king.stateTimer <= 0) {
        king.state = 'freed_walk';
        king.targetX = dungeon.centerX * TILE + 18;
        king.targetY = (dungeon.y1 - 4) * TILE;
      }
      return;
    }

    if (king.state === 'freed_walk') {
      const targetX = king.targetX || king.x;
      const targetY = king.targetY || king.y;
      king.x = moveToward(king.x, targetX, 26, dt);
      king.y = moveToward(king.y, targetY, 26, dt);
      if (Math.abs(targetX - king.x) <= 2 && Math.abs(targetY - king.y) <= 2) {
        king.x = targetX;
        king.y = targetY;
        king.state = 'freed';
        if (!dungeon.giftGiven) {
          addToInventory(state, BLOCK.FRIENDSHIP_AMULET, 1);
          dungeon.giftGiven = true;
          state.ui.noticeText = 'Добрый огненный король передал амулет дружбы.';
          state.ui.noticeTimer = 5;
        }
        if (fireMeta && fireMeta.road && fireMeta.castle) {
          king.state = 'return_to_surface';
          king.targetX = (dungeon.access ? dungeon.access.shaftX : dungeon.centerX) * TILE;
          king.targetY = (fireMeta.road.y - 3) * TILE;
        }
      }
      return;
    }

    if (king.state === 'return_to_surface') {
      king.x = moveToward(king.x, king.targetX || king.x, 24, dt);
      king.y = moveToward(king.y, king.targetY || king.y, 28, dt);
      if (Math.abs((king.targetX || king.x) - king.x) <= 2 && Math.abs((king.targetY || king.y) - king.y) <= 2) {
        king.state = 'return_to_castle';
        king.targetX = (fireMeta.castle.x0 + 4) * TILE;
        king.targetY = (fireMeta.castle.baseY - 3) * TILE;
      }
      return;
    }

    if (king.state === 'return_to_castle') {
      king.x = moveToward(king.x, king.targetX || king.x, 36, dt);
      king.y = moveToward(king.y, king.targetY || king.y, 18, dt);
      if (Math.abs((king.targetX || king.x) - king.x) <= 2 && Math.abs((king.targetY || king.y) - king.y) <= 2) {
        king.state = 'returned';
        state.ui.noticeText = 'Добрый огненный король вернулся в свой замок.';
        state.ui.noticeTimer = 4;
      }
    }
  }

  Game.friendlyFireKingEntity = { updateFriendlyFireKing };
})();
