(() => {
  const Game = window.MC2D;
  // Add actual codes here only after their rewards and rules are agreed upon.
  const catalog = [];
  const maps = new Map();
  const historyKey = 'cavernfall-promo-redemptions-v1';
  const usedMessage = 'Этот промокод есть, но вы его уже использовали';
  const historyMessage = 'Не удалось проверить использованные промокоды. Проверьте доступ к хранилищу браузера.';
  const configMessage = 'Этот промокод пока недоступен.';
  let creationQueue = Promise.resolve();

  const isLocalFile = () => window.location?.protocol === 'file:';

  function normalize(input) { return String(input ?? '').trim().toUpperCase(); }

  function readHistory() {
    const raw = localStorage.getItem(historyKey);
    if (raw === null) return [];
    const ids = JSON.parse(raw);
    if (!Array.isArray(ids) || ids.some(id => typeof id !== 'string')) throw new Error(historyMessage);
    return ids;
  }

  function savedRedemptions() {
    return Game.saveSystem.listPromoRedemptions();
  }

  function validEffect(effect) {
    if (effect?.type === 'map') return maps.has(effect.mapId);
    return effect?.type === 'chest' && Array.isArray(effect.items) && effect.items.length > 0 && effect.items.length <= 12
      && effect.items.every(item => Game.items.getItemDefinition(item.id)
        && Number.isInteger(item.count) && item.count > 0 && item.count <= Game.inventory.getItemStackLimit(item.id));
  }

  function validate(input, now = Date.now()) {
    const text = normalize(input);
    if (!text) return { definition: null };
    const definition = catalog.find(entry => normalize(entry.code) === text);
    if (!definition) return { error: 'Такого промокода нет.' };
    if (typeof definition.id !== 'string' || !definition.id || typeof definition.singleUse !== 'boolean'
      || !validEffect(definition.effect)) return { error: configMessage };
    if (isLocalFile()) return { definition };
    // Used takes precedence even if a previously redeemed code has since expired.
    if (definition.singleUse) {
      try {
        if (readHistory().includes(definition.id) || savedRedemptions().some(promo => promo.id === definition.id)) return { error: usedMessage };
      } catch (error) { return { error: historyMessage }; }
    }
    if (definition.expiresAt != null) {
      const expiry = typeof definition.expiresAt === 'string' && /(?:Z|[+-]\d{2}:\d{2})$/.test(definition.expiresAt)
        ? Date.parse(definition.expiresAt) : NaN;
      if (!Number.isFinite(expiry)) return { error: configMessage };
      if (now >= expiry) return { error: 'Срок действия этого промокода истёк.' };
    }
    return { definition };
  }

  function snapshot(definition) {
    if (!definition) return null;
    return { id: definition.id, singleUse: definition.singleUse && !isLocalFile(), effect: JSON.parse(JSON.stringify(definition.effect)) };
  }

  // Called only for durably saved worlds, and before their deletion.
  // A failed history write can be recovered from that world's saved metadata.
  function remember(promo) {
    if (isLocalFile() || !promo?.singleUse) return true;
    try {
      const ids = readHistory();
      if (!ids.includes(promo.id)) {
        ids.push(promo.id);
        localStorage.setItem(historyKey, JSON.stringify(ids));
      }
      return true;
    } catch (error) { return false; }
  }

  function registerMap(id, map) {
    if (!id || typeof map?.generate !== 'function') throw new Error('Карта промокода должна иметь генератор.');
    maps.set(id, map);
  }
  function requiredMode(promo) { return promo?.effect?.requiredMode === 'creative' ? 'creative' : null; }
  function mapOptions(definition) {
    return definition?.effect.type === 'map' ? { ...maps.get(definition.effect.mapId)?.options } : {};
  }
  function generateMap(state, promo) {
    const map = maps.get(promo?.effect.mapId);
    if (!map) throw new Error('Карта этого промокода пока недоступна.');
    map.generate(state);
  }

  function applyChest(state, promo) {
    if (promo?.effect.type !== 'chest') return;
    const { TILE, WORLD_W, WORLD_H } = Game.constants;
    const B = Game.blocks.BLOCK;
    const p = state.player;
    const startX = Math.floor((p.x + p.w / 2) / TILE);
    const startY = Math.floor((p.y + p.h) / TILE) - 1;
    // Never replace a block, chest, or the player's starting space.
    for (let distance = 2; distance <= 12; distance++) {
      for (const dx of [distance, -distance]) {
        const x = startX + dx;
        if (x < 1 || x >= WORLD_W - 1) continue;
        for (let dy = 0; dy <= 6; dy++) {
          for (const y of dy === 0 ? [startY] : [startY - dy, startY + dy]) {
            if (y < 1 || y >= WORLD_H - 1) continue;
            if (Game.world.getBlock(state, x, y) !== B.AIR || Game.world.getBlock(state, x, y - 1) !== B.AIR
              || state.chests?.[`${x},${y}`]) continue;
            const floor = Game.world.getBlock(state, x, y + 1);
            if ([B.LAVA, B.CACTUS, B.CHEST].includes(floor)
              || !Game.world.isSolidAtPixel(state, x * TILE + 1, (y + 1) * TILE + 1, p)) continue;
            const nearHazard = [x - 1, x, x + 1].some(tx => [y - 1, y, y + 1].some(ty =>
              [B.LAVA, B.CACTUS].includes(Game.world.getBlock(state, tx, ty))));
            if (nearHazard) continue;
            if (!Game.world.setBlock(state, x, y, B.CHEST, p.layer || 1)) continue;
            const chest = Game.chestSystem.ensureChestAt(state, x, y);
            promo.effect.items.forEach((item, i) => { chest.slots[i] = Game.inventory.createItemStack(item.id, item.count); });
            return;
          }
        }
      }
    }
    throw new Error('Рядом с местом появления нет безопасного места для сундука с призами. Попробуйте другой сид.');
  }

  function withCreationLock(work, input) {
    const run = async () => {
      await Game.worldStorage.ready;
      await Game.worldStorage.refresh?.();
      if (!isLocalFile() && !(typeof navigator !== 'undefined' && navigator.locks?.request) && validate(input).definition?.singleUse) {
        throw new Error('Этот браузер не поддерживает безопасную активацию одноразовых промокодов. Откройте игру в обновлённом браузере через HTTPS или localhost.');
      }
      return work();
    };
    if (typeof navigator !== 'undefined' && navigator.locks?.request) {
      return navigator.locks.request('cavernfall-promo-creation', run);
    }
    const result = creationQueue.then(run);
    creationQueue = result.catch(() => {});
    return result;
  }

  Game.promoCodes = { catalog, historyKey, validate, snapshot, remember, registerMap, requiredMode, mapOptions, generateMap, applyChest, withCreationLock };
})();
