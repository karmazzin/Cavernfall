(() => {
  const G = window.MC2D;
  const B = G.blocks.BLOCK, I = G.items.ITEM;
  const mapId = 'scary-26-workshop';
  const isWorld = state => state?.worldMeta?.promoCode?.effect?.mapId === mapId;
  const specialEggs = new Set([I.SPAWN_EGG_SKELETON, I.SPAWN_EGG_WITCH, I.SPAWN_EGG_BAT]);

  function generate(state) {
    G.horrorWorld.generate(state);
    const { TILE, WORLD_W } = G.constants;
    const center = Math.floor(WORLD_W / 2);
    const floor = state.horror.hut.floor, roof = floor - 6;
    const x0 = center - 6, x1 = center + 6;
    // Replace only the generated starting hut; keep the spooky landscape outside.
    for (let x = center - 9; x <= center + 9; x++) {
      for (let y = floor - 8; y < floor; y++) {
        G.chestSystem.removeChestAt(state, x, y);
        G.world.setBlock(state, x, y, B.AIR);
      }
    }
    for (let x = x0; x <= x1; x++) {
      G.world.setBlock(state, x, floor, B.PLANK);
      G.world.setBlock(state, x, roof, B.PLANK);
    }
    for (let y = roof + 1; y < floor; y++) {
      G.world.setBlock(state, x0, y, B.PLANK);
      if (y < floor - 2) G.world.setBlock(state, x1, y, B.PLANK);
    }
    G.world.setBlock(state, center - 2, floor - 1, B.CARVING_BENCH);
    G.world.setBlock(state, center - 4, floor - 1, B.JACK_O_LANTERN);
    state.carvedPumpkins[`${center - 4},${floor - 1}`] = G.carving.createItemId(G.carving.presets.evil, true);
    G.world.setBlock(state, center + 2, floor - 1, B.CHEST);
    const chest = G.chestSystem.ensureChestAt(state, center + 2, floor - 1);
    [I.SPAWN_EGG_ZOMBIE, I.SPAWN_EGG_SPIDER, ...specialEggs].forEach((id, index) => {
      chest.slots[index] = G.inventory.createItemStack(id, G.inventory.getItemStackLimit(id));
    });
    // Every slot is occupied, but using one pumpkin frees space for the carving.
    for (const slot of G.inventory.getStorageSlots(state)) G.inventory.copySlot(slot, G.inventory.createItemStack(I.PUMPKIN_FRUIT, 1));
    state.horror.hut = { kind: 'scary_workshop', x0, x1, floor, roof };
    state.player.x = center * TILE - state.player.w / 2;
    state.player.y = floor * TILE - state.player.h;
    state.player.vx = 0; state.player.vy = 0;
    state.ui.noticeText = 'Тыквенная мастерская: только креатив. Стол слева, яйца призыва всех страшных мобов — в сундуке справа.';
    state.ui.noticeTimer = 12;
    G.layers.initialize(state);
  }

  G.scaryWorkshop = { isWorld, specialEggs };
  G.promoCodes.registerMap(mapId, { options: { worldType: 'horror', mode: 'creative', landscape3d: false }, generate });
  G.promoCodes.catalog.push({
    id: 'scary_26', code: 'scary_26', singleUse: false,
    expiresAt: '2026-11-01T00:00:00+03:00',
    effect: { type: 'map', mapId, requiredMode: 'creative' },
  });
})();
