(() => {
  const G = window.MC2D;
  const isWorld = state => state?.worldMeta?.worldType === 'horror';
  function isAvailable(location = window.location, date = new Date()) {
    const host = (location?.hostname || '').toLowerCase();
    const parts = host.split('.').map(Number);
    const ipv4 = /^\d+\.\d+\.\d+\.\d+$/.test(host) && parts.every(n => n >= 0 && n <= 255);
    const local = location?.protocol === 'file:' || host === 'localhost' || host === '[::1]' || host === '::1'
      || ipv4 && (parts[0] === 127 || parts[0] === 10 || parts[0] === 192 && parts[1] === 168 || parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31);
    return local || date.getMonth() === 9 && date.getDate() >= 25 && date.getDate() <= 31;
  }
  function prepareOptions(options) {
    if (options.worldType !== 'horror') return { ...options };
    return { ...options, mode: options.mode === 'hardcore' ? 'hardcore' : 'survival', singleBiome: 'forest', landscape3d: false };
  }
  function seedInventory(state) {
    if (isWorld(state) || !['survival','peaceful','hardcore'].includes(state.worldMeta.mode)) return;
    const B = G.blocks.BLOCK;
    for (const [id, count] of [[B.DIRT,20],[B.STONE,10],[B.WOOD,10],[B.PLANK,12]]) G.inventory.addToInventory(state,id,count);
  }
  const deathCount = state => isWorld(state) ? Math.max(0, Math.min(5, Math.floor(Number(state.worldMeta.horrorDeaths) || 0))) : 0;
  const defeated = state => deathCount(state) >= 5;
  const canSpawn = state => !isWorld(state) || (state.horror?.grace || 0) <= 0;
  function canSpawnAt(state, tx) {
    if (!isWorld(state)) return true;
    if (!canSpawn(state)) return false;
    const hut = state.horror?.hut;
    return !hut || tx < hut.x0 - 2 || tx > hut.x1 + 2;
  }
  G.horror = { isWorld, deathCount, defeated, isAvailable, prepareOptions, seedInventory, canSpawn, canSpawnAt };
})();
