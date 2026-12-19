(() => {
  if (typeof document === "undefined" || !document.scripts) return;
  const G = window.MC2D;
  const titles = {overworld:'мира', fire:'огненного измерения', water:'водного измерения',
    air:'воздушного измерения', underground:'подземного измерения', end:'Энда'};
  const phases = ['Разметка биомов','Объединение биомов','Генерация рельефа','Планирование структур',
    'Проверка структур','Строительство структур','Растительность','Заселение'];
  const files = Array.from(document.scripts, tag => tag.src).filter(url => url.startsWith(new URL('src/',document.baseURI).href));
  const scripts = files.slice(0, files.findIndex(url => url.endsWith('/app/menuUi.js')));
  const panel = document.createElement('dialog');
  panel.className = 'world-loading';
  panel.innerHTML = '<strong></strong><video muted playsinline loop preload="auto" src="./assets/chase.mp4"></video><progress max="100"></progress><div role="status"></div>';
  document.body.append(panel);
  const movie = panel.querySelector('video');
  function progress(n) {
    const percent = Math.floor((n-1)*100/8);
    panel.querySelector('progress').value = percent;
    panel.querySelector('div').textContent = n===9 ? '100% · Готово' : percent+'% · Фаза '+n+' из 8 · '+phases[n-1];
  }
  panel.oncancel = e => e.preventDefault();
  async function run(meta, dimension, fallback) {
    panel.querySelector('strong').textContent = 'Генерация '+titles[dimension];
    progress(1);
    panel.showModal();
    movie.currentTime = 0;
    movie.muted = true;
    movie.play().catch(()=>{});
    let worker;
    try {
      await new Promise(resolve => requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      if (typeof Worker === 'undefined' || location.protocol === 'file:') {
        G.generation.onPhase = progress;
        return fallback();
      }
      worker = new Worker('./src/app/generationWorker.js');
      return await new Promise((resolve,reject) => {
        worker.onmessage = ({data}) => {
          if (data.phase) progress(data.phase);
          else if (data.error) reject(new Error(data.error));
          else resolve(data.result);
        };
        worker.onerror = e => reject(new Error(e.message || 'Ошибка генерации'));
        worker.postMessage({meta, dimension, scripts});
      });
    } finally {
      worker?.terminate();
      delete G.generation.onPhase;
      progress(9);
      movie.pause();
      panel.close();
    }
  }
  // The confirmation is independent of generation and never holds the game loop.
  function showReady() {
    const message = document.createElement('div');
    message.className = 'world-ready';
    message.textContent = 'Мир загружен';
    message.setAttribute('role', 'status');
    document.body.append(message);
    setTimeout(() => message.remove(), 450);
  }
  G.loading = {run, showReady, get busy(){return panel.open;}};
})();
