(() => {
  const Game = window.MC2D;
  const { ITEM } = Game.items;
  const { BLOCK } = Game.blocks;
  const { countItem, removeItem } = Game.inventory;
  const { getNearestTrader } = Game.dwarvesEntity;
  const { getNearestHumanTrader } = Game.humansEntity;

  const DWARF_TRADE_OFFERS = [
    { id: 'd_torches', label: '4 факела', costId: ITEM.COIN, cost: 1, rewardId: BLOCK.TORCH, rewardCount: 4 },
    { id: 'd_coal', label: '2 угля', costId: ITEM.COIN, cost: 2, rewardId: ITEM.COAL, rewardCount: 2 },
    { id: 'd_ladder', label: '6 лестниц', costId: ITEM.COIN, cost: 2, rewardId: BLOCK.LADDER, rewardCount: 6 },
    { id: 'd_crystal', label: '1 глубинный кристалл', costId: ITEM.COIN, cost: 6, rewardId: ITEM.DEEP_CRYSTAL, rewardCount: 1 },
  ];

  const materials=(prefix,rows)=>rows.map(([rewardId,label,rewardCount,cost],i)=>({
    id:prefix+i,label,costId:ITEM.COIN,cost,rewardId,rewardCount
  }));
  const HUMAN_OFFERS = {
    deep: DWARF_TRADE_OFFERS,
    basalt: materials('basalt',[[BLOCK.BASALT,'8 базальта',8,2],[BLOCK.BLACKSTONE,'6 чёрного камня',6,2],[BLOCK.RED_EARTH,'8 красной земли',8,1],[BLOCK.ASH_STONE,'6 пепельного камня',6,2]]),
    cinder: materials('cinder',[[BLOCK.ASH,'8 пепла',8,1],[BLOCK.EMBER_FLOWER,'2 огненных цветка',2,3],[BLOCK.EMBER_SHRUB,'2 огненных куста',2,2],[ITEM.FIRE_CRYSTAL,'Огненный кристалл',1,12]]),
    smith: [
      { id: 'h_iron', label: '1 железный слиток', costId: ITEM.COIN, cost: 3, rewardId: ITEM.IRON_INGOT, rewardCount: 1 },
      { id: 'h_pick', label: 'Железная кирка', costId: ITEM.COIN, cost: 9, rewardId: ITEM.IRON_PICKAXE, rewardCount: 1 },
      { id: 'h_axe', label: 'Железный топор', costId: ITEM.COIN, cost: 9, rewardId: ITEM.IRON_AXE, rewardCount: 1 },
    ],
    farmer: [
      { id: 'h_wheat', label: '6 пшеницы', costId: ITEM.COIN, cost: 1, rewardId: ITEM.WHEAT, rewardCount: 6 },
      { id: 'h_carrot', label: '4 моркови', costId: ITEM.COIN, cost: 1, rewardId: ITEM.CARROT, rewardCount: 4 },
      { id: 'h_torch', label: '2 факела', costId: ITEM.COIN, cost: 1, rewardId: BLOCK.TORCH, rewardCount: 2 },
    ],
    shepherd: [
      { id: 'h_sheep', label: '4 живые овцы', costId: ITEM.COIN, cost: 10, sheepCount: 4 },
      { id: 'h_sheep_food', label: '3 сырой баранины', costId: ITEM.COIN, cost: 2, rewardId: ITEM.RAW_MUTTON, rewardCount: 3 },
      { id: 'h_carrot_feed', label: '5 моркови', costId: ITEM.COIN, cost: 1, rewardId: ITEM.CARROT, rewardCount: 5 },
      { id: 'h_torch_shepherd', label: '2 факела', costId: ITEM.COIN, cost: 1, rewardId: BLOCK.TORCH, rewardCount: 2 },
    ],
    mason: [
      { id: 'h_stone', label: '10 камня', costId: ITEM.COIN, cost: 2, rewardId: BLOCK.STONE, rewardCount: 10 },
      { id: 'h_deepstone', label: '8 глубинного камня', costId: ITEM.COIN, cost: 3, rewardId: BLOCK.DEEPSTONE, rewardCount: 8 },
      { id: 'h_pillar', label: '4 столба', costId: ITEM.COIN, cost: 2, rewardId: BLOCK.PILLAR, rewardCount: 4 },
    ],
    lumber: [
      { id: 'h_wood', label: '8 дерева', costId: ITEM.COIN, cost: 2, rewardId: BLOCK.WOOD, rewardCount: 8 },
      { id: 'h_plank', label: '10 досок', costId: ITEM.COIN, cost: 2, rewardId: BLOCK.PLANK, rewardCount: 10 },
      { id: 'h_stick', label: '10 палок', costId: ITEM.COIN, cost: 1, rewardId: ITEM.STICK, rewardCount: 10 },
    ],
    miner: [
      { id: 'h_coal_2', label: '3 угля', costId: ITEM.COIN, cost: 2, rewardId: ITEM.COAL, rewardCount: 3 },
      { id: 'h_gold', label: '1 рудное золото', costId: ITEM.COIN, cost: 3, rewardId: ITEM.RAW_GOLD, rewardCount: 1 },
      { id: 'h_crystal_2', label: '1 глубинный кристалл', costId: ITEM.COIN, cost: 5, rewardId: ITEM.DEEP_CRYSTAL, rewardCount: 1 },
    ],
    merchant: [
      { id: 'h_ladder_2', label: '8 лестниц', costId: ITEM.COIN, cost: 2, rewardId: BLOCK.LADDER, rewardCount: 8 },
      { id: 'h_door', label: '2 двери', costId: ITEM.COIN, cost: 2, rewardId: BLOCK.DOOR, rewardCount: 2 },
      { id: 'h_ingot', label: '1 золотой слиток', costId: ITEM.COIN, cost: 4, rewardId: ITEM.GOLD_INGOT, rewardCount: 1 },
    ],
  };

  const HUMAN_PROFESSION_LABELS = {
    deep: 'Подземник', basalt: 'Огненный страж', cinder: 'Огненный страж',
    smith: 'Кузнец',
    farmer: 'Фермер',
    shepherd: 'Пастух',
    mason: 'Каменщик',
    lumber: 'Плотник',
    miner: 'Шахтер',
    merchant: 'Торговец',
    guard: 'Страж',
  };

  // The last row is a purchase from the player. Keep buyback prices
  // below retail, including offers from other professions.
  function buyback(id, label, costId, cost) {
    return { id, label, costId, cost, rewardId: ITEM.COIN, rewardCount: 1 };
  }
  HUMAN_OFFERS.farmer.push(buyback('sell_wheat','8 пшеницы',ITEM.WHEAT,8));
  HUMAN_OFFERS.shepherd.push(buyback('sell_carrot','6 моркови',ITEM.CARROT,6));
  HUMAN_OFFERS.lumber.push(buyback('sell_wood','6 дерева',BLOCK.WOOD,6));
  HUMAN_OFFERS.mason.push(buyback('sell_stone','12 камня',BLOCK.STONE,12));
  HUMAN_OFFERS.miner.push(buyback('sell_ladders','6 лестниц',BLOCK.LADDER,6));
  HUMAN_OFFERS.smith.push(buyback('sell_coal','3 угля',ITEM.COAL,3));
  HUMAN_OFFERS.smith.push(buyback('sell_iron','1 ед. сырого железа',ITEM.RAW_IRON,1));
  HUMAN_OFFERS.merchant.push(buyback('sell_gold','1 рудное золото',ITEM.RAW_GOLD,1));
  DWARF_TRADE_OFFERS.push(buyback('sell_planks','8 досок',BLOCK.PLANK,8));

  function getAvailableTrader(state) {
    return getNearestTrader(state, 86) || getNearestHumanTrader(state, 86);
  }

  function getTraderOffers(trader) {
    if (!trader) return [];
    if (trader.kind === 'human') return HUMAN_OFFERS[trader.human.profession] || [];
    return DWARF_TRADE_OFFERS;
  }

  function getTraderTitle(trader) {
    if (!trader) return '';
    if (trader.kind === 'human') return `Житель: ${HUMAN_PROFESSION_LABELS[trader.human.profession] || 'Житель'}`;
    return 'Гном';
  }

  function canAfford(state, offer) {
    return countItem(state, offer.costId) >= offer.cost;
  }

  function performTrade(state, trader, offerId) {
    const offer = getTraderOffers(trader).find((entry) => entry.id === offerId);
    if (!offer) return false;
    if (!canAfford(state, offer)) return false;
    const spots = offer.sheepCount ? Game.animalsEntity.findSheepSpots(state, offer.sheepCount) : null;
    if (offer.sheepCount && !spots) {
      state.ui.noticeText = 'Рядом нужно свободное место для четырёх овец.';
      state.ui.noticeTimer = 3;
      return false;
    }
    if (spots) {
      if (!removeItem(state, offer.costId, offer.cost)) return false;
      for (const spot of spots) state.animals.push(Game.animalsEntity.createSheep(spot.x, spot.y));
      return true;
    }
    // Payment may free a slot. Try both halves on copies before changing
    // real stacks, including the case where only part of the reward fits.
    const { getStorageSlots, cloneSlot, copySlot, addItemToSlots } = Game.inventory;
    const slots = getStorageSlots(state);
    const draft = slots.map(slot => cloneSlot(slot));
    const payment = { player: { hotbar: draft, inventory: [] } };
    if (!removeItem(payment, offer.costId, offer.cost)) return false;
    if (addItemToSlots(draft,offer.rewardId,offer.rewardCount)) return false;
    slots.forEach((slot,i) => copySlot(slot,draft[i]));
    Game.christmas?.observeItem(state,offer.rewardId);
    return true;
  }

  Game.tradeSystem = {
    DWARF_TRADE_OFFERS,
    HUMAN_OFFERS,
    HUMAN_PROFESSION_LABELS,
    getAvailableTrader,
    getTraderOffers,
    getTraderTitle,
    performTrade,
    canAfford,
  };
})();
