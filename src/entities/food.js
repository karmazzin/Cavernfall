(() => {
  const Game = window.MC2D;
  const { aabb } = Game.math;
  const { addItemToSlots, getStorageSlots } = Game.inventory;
  const { BLOCK } = Game.blocks;
  const { ITEM } = Game.items;
  const { getBlock } = Game.world;

  function updateFood(state, dt) {
    for (let i = state.foods.length - 1; i >= 0; i -= 1) {
      const food = state.foods[i];
      food.t += dt;
      food.pickupDelay = Math.max(0, (food.pickupDelay || 0) - dt);

      if (!food.deathDrop) {
        if (Game.firePyramidSystem && Game.firePyramidSystem.tryActivateFirePyramid(state, food)) {
          state.foods.splice(i, 1);
          continue;
        }

        if (Game.waterWellSystem && Game.waterWellSystem.tryActivateWaterWell(state, food)) {
          state.foods.splice(i, 1);
          continue;
        }

        if (Game.steamQuestSystem && Game.steamQuestSystem.tryActivateMainWell(state, food)) {
          state.foods.splice(i, 1);
          continue;
        }

        if (Game.caveFeatures?.falling(state, food, dt)) continue;
        if (Game.caveFeatures?.wash(state, food)) continue;

        const centerX = Math.floor((food.x + food.w * 0.5) / Game.constants.TILE);
        const centerY = Math.floor((food.y + food.h * 0.5) / Game.constants.TILE);
        if ([ITEM.FLOUR,ITEM.COCONUT_FLOUR].includes(food.itemId) && getBlock(state, centerX, centerY) === BLOCK.WATER) {
          food.itemId = food.itemId === ITEM.FLOUR ? ITEM.DOUGH : ITEM.COCONUT_DOUGH;
          food.t = 0;
          continue;
        }
      }

      if ((food.pickupDelay || 0) <= 0 && aabb(food.x, food.y, food.w, food.h, state.player.x, state.player.y, state.player.w, state.player.h)) {
        const amount = food.amount;
        food.amount = addItemToSlots(getStorageSlots(state), food.itemId, amount, food.durability ?? null);
        if (food.amount < amount) Game.christmas?.observeItem(state, food.itemId);
        if (food.amount === 0) {
          if (Game.achievementsSystem) Game.achievementsSystem.updateAchievements(state, 999);
          state.foods.splice(i, 1);
        }
      } else if (food.t > 30 && !food.deathDrop && !food.christmasReward && food.itemId !== ITEM.FINAL_AMULET) {
        state.foods.splice(i, 1);
      }
    }
  }

  Game.foodEntity = { updateFood };
})();
