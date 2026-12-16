(() => {
  const last = 'cf-last-sent';
  const unavailable = () => Error('Не удалось записать историю подарков. Проверь свободное место в браузере.');
  let opening;

  // Keep the ledger separate from world saves and their localStorage quota.
  function open() {
    if (!opening) opening = new Promise((resolve, reject) => {
      const request = window.indexedDB.open('cavernfall-gifts-v1', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('history');
      request.onerror = () => reject(unavailable());
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); opening = null; };
        resolve(db);
      };
    }).catch(() => { opening = null; throw unavailable(); });
    return opening;
  }

  async function transaction(mode, action) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('history', mode);
      const request = action(tx.objectStore('history'));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error?.name === 'ConstraintError'
        ? Error('Этот код уже использован или отправлен отсюда') : unavailable());
    });
  }

  async function lastCode() {
    const code = window.indexedDB && await transaction('readonly', store => store.get(last));
    return code || localStorage.getItem(last);
  }

  // Reserve before changing the inventory. add() also prevents races between tabs.
  async function reserve(key, code) {
    if (localStorage.getItem(key)) throw Error('Этот код уже использован или отправлен отсюда');
    const status = code ? 'sent' : 'received';
    if (window.indexedDB) {
      let previous;
      await transaction('readwrite', store => {
        const entry = store.add(status, key);
        if (code) {
          previous = store.get(last);
          store.put(code, last);
        }
        return entry;
      });
      return () => transaction('readwrite', store => {
        const removal = store.delete(key);
        if (code) {
          const current = store.get(last);
          current.onsuccess = () => {
            if (current.result === code) {
              if (previous.result) store.put(previous.result, last);
              else store.delete(last);
            }
          };
        }
        return removal;
      });
    }
    const previous = localStorage.getItem(last);
    try {
      localStorage.setItem(key, status);
      if (code) localStorage.setItem(last, code);
    } catch {
      localStorage.removeItem(key);
      throw unavailable();
    }
    return () => {
      localStorage.removeItem(key);
      if (code && localStorage.getItem(last) === code) {
        if (previous) localStorage.setItem(last, previous);
        else localStorage.removeItem(last);
      }
    };
  }

  window.MC2D.giftStorage = { lastCode, reserve };
})();
