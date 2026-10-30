(() => {
  const Game = window.MC2D;

  function createAppState() {
    return {
      screen: 'menu',
      showAssistant: false,
      currentWorldId: null,
      worlds: [],
      pendingInitialSave: false,
      creatingWorld: false,
      promoError: '',
      newWorld: {
        name: '',
        seed: '',
        promoCode: '',
        mode: 'survival',
        worldType: 'normal',
        singleBiome: 'forest',
        cavernBiome: 'mix',
      },
    };
  }

  Game.appState = { createAppState };
})();
