(() => {
  const G = window.MC2D,
    V = G.inventory,
    W = G.winter,
    F = G.shows;
  const settings = { music: 35, volume: 55, automatic: true, low: false };
  const prefs = 'cf-frost-settings-1',
    ledger = 'cf-parcel-v1-';
  try {
    const saved = JSON.parse(localStorage.getItem(prefs) || '{}');
    for (const k of Object.keys(settings)) {
      if (typeof saved[k] !== typeof settings[k]) continue;
      settings[k] = typeof saved[k] === 'number' ? Math.max(0, Math.min(100, saved[k])) : saved[k];
    }
  } catch {}
  let active, context, audio, gain;
  let current, candidate, elapsed = 0, fade = 0, retry = 0;
  const busy = () => !!active?.open;
  const winterTracks = {
    snow_plains: ['0891', '0872', '0718', '0625'],
    snowy_peaks: ['0580', '0369', '0368', '0191'],
    ice_caves: ['0188', '0075', '0012', '0009'],
  };
  const lastTrack = new Map();

  function trackFor(biome) {
    const tracks = winterTracks[biome];
    if (!Array.isArray(tracks)) return './assets/audio/biomes/' + biome + '.mp3';
    const choices = tracks.filter(id => id !== lastTrack.get(biome));
    const id = choices[Math.floor(Math.random() * choices.length)];
    lastTrack.set(biome, id);
    return './assets/audio/winter/' + id + '.mp3';
  }

  function volume(level) {
    if (gain) gain.gain.value = level;
    else audio.volume = level;
  }

  function stopMusic() {
    audio?.pause();
    fade = retry = elapsed = 0;
    candidate = null;
  }
  document.addEventListener?.('visibilitychange', () => {
    if (document.hidden) stopMusic();
  });

  function music(on, dt, state) {
    if (typeof Audio === 'undefined') return;
    if (!on || document.hidden || !settings.music) {
      if (audio && (!audio.paused || fade || candidate)) stopMusic();
      return;
    }
    const p = state.player, tile = G.constants.TILE;
    const { biome } = G.world.getLocationInfo(state,
      Math.floor((p.x + p.w / 2) / tile), Math.floor((p.y + p.h / 2) / tile));
    const next = Object.hasOwn(G.world.BIOME_LABELS, biome) ? biome : 'plains';
    if (next !== candidate) {
      candidate = next;
      elapsed = 0;
    }
    elapsed += dt;
    if (!audio) {
      audio = new Audio();
      // iOS controls media volume at the system level. Use a gain node for the slider.
      if (context?.createMediaElementSource && location.protocol !== 'file:') {
        gain = context.createGain();
        context.createMediaElementSource(audio).connect(gain);
        gain.connect(context.destination);
      }
    }
    const changing = current !== next && (elapsed >= 2 || !fade);
    if (changing) fade = Math.max(0, fade - dt);
    retry -= dt;
    if ((changing && !fade) || audio.ended || (audio.error && retry <= 0)) {
      current = changing ? next : current;
      volume(0);
      audio.src = trackFor(current);
      fade = 0;
      retry = 0;
    }
    if (audio.paused && retry <= 0) {
      retry = 2;
      audio.play().catch(() => {});
    }
    if (!changing && !audio.paused) fade = Math.min(1, fade + dt * 0.6);
    const tail = Number.isFinite(audio.duration) ? Math.max(0, (audio.duration - audio.currentTime) / 2) : 1;
    volume(Math.min(fade, tail) * settings.music / 100);
  }
  window.addEventListener?.(
    'pointerdown',
    () => {
      if (window.AudioContext && !context) context = new AudioContext();
      if (context?.state === 'suspended') context.resume().catch(() => {});
      // Some mobile browsers require play() inside the gesture itself.
      if (candidate && audio?.paused && !audio.error && settings.music && !document.hidden) {
        audio.play().catch(() => {});
      }
    },
    { passive: true },
  );
  function sound(type) {
    if (!context || !settings.volume) return;
    const freqs = type === 'open' ? [523, 659, 784] : type === 'snow' ? [380] : [95, 170, 380, 650];
    freqs.forEach((f, i) => {
      const osc = context.createOscillator(),
        gain = context.createGain(),
        t = context.currentTime + i * (type === 'open' ? 0.095 : 0.041);
      osc.type = type === 'burst' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(type === 'open' ? f : f * 0.25, t + 0.16);
      gain.gain.setValueAtTime(settings.volume * 0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      osc.connect(gain);
      gain.connect(context.destination);
      osc.start(t);
      osc.stop(t + 0.34);
    });
  }
  function dialog(title, body) {
    active?.close();
    const d = document.createElement('dialog');
    d.className = 'frost-panel';
    d.innerHTML =
      '<header><h2>' +
      title +
      '</h2><button aria-label="Закрыть" class="dismiss">×</button></header>' +
      body +
      '<p class="feedback" role="status"></p>';
    d.querySelector('.dismiss').onclick = () => d.close();
    d.onclose = () => d.remove();
    document.body.appendChild(d);
    active = d;
    d.showModal();
    return d;
  }
  const msg = (d, text) => (d.querySelector('.feedback').textContent = text);
  function choices(select, items) {
    items.forEach((name, i) => select.add(new Option(name, i)));
  }
  function table(s) {
    const slots = V.getStorageSlots(s).filter((a) => a.count && F.parse(a.id));
    const d = dialog(
      'Стол фейерверков',
      slots.length
        ? `
      <canvas width="410" height="174"></canvas>
      <label>Стопка<select class="stack"></select></label>
      <label>Форма<select class="form"></select></label>
      <label class="number">Число<input type="number" min="0" max="9999" value="${new Date().getFullYear() + 1}"></label>
      <label class="word">Надпись<select></select></label>
      <fieldset><legend>Цвета</legend><div class="palette"></div></fieldset>
      <div class="effects"></div>
      <button class="go">Настроить стопку</button>`
        : '<p>Положи фейерверки в инвентарь. Для четырёх штук поставь банку со светлячком между двумя листами бумаги.</p>',
    );
    if (!slots.length) return;
    const q = (sel) => d.querySelector(sel);
    choices(q('.form'), F.shapes);
    choices(q('.word select'), F.words);
    choices(
      q('.stack'),
      slots.map((a) => F.parse(a.id).name + ' × ' + a.count),
    );
    q('.palette').innerHTML = F.names
      .map(
        (n, i) =>
          `<label title="${n}"><input type="checkbox" aria-label="${n}"><i style="background:${F.colors[i] || 'linear-gradient(135deg,#fc6255,#ffe85b,#39ffbe,#579aff,#dd66ff)'}"></i></label>`,
      )
      .join('');
    q('.effects').innerHTML = F.effects
      .map((n) => '<label><input type="checkbox">' + n + '</label>')
      .join('');
    const boxes = (sel) => Array.from(d.querySelectorAll(sel + ' input'));
    const mask = (sel) => boxes(sel).reduce((a, b, i) => a | (b.checked ? 1 << i : 0), 0);
    const slot = () => slots[+q('.stack').value];
    let id, burst, start;
    function change() {
      const k = +q('.form').value;
      q('.number').hidden = k !== 22;
      q('.word').hidden = k !== 23;
      const v =
        k === 22
          ? Math.min(9999, Math.max(0, Math.floor(+q('.number input').value)))
          : k === 23
            ? +q('.word select').value
            : 0;
      id = ['show', k, mask('.palette'), mask('.effects'), v].join(':');
      const spec = F.parse(id);
      q('.go').disabled = !spec;
      burst = spec && { spec, pts: F.points(spec, settings.low) };
      start = performance.now();
    }
    function load() {
      const spec = F.parse(slot().id);
      q('.form').value = spec.shape;
      if (spec.shape === 22) q('.number input').value = spec.value;
      if (spec.shape === 23) q('.word select').value = spec.value;
      boxes('.palette').forEach((a, i) => (a.checked = spec.palette.includes(i)));
      boxes('.effects').forEach((a, i) => (a.checked = !!(spec.fx & (1 << i))));
      change();
    }
    d.oninput = (e) => (e.target === q('.stack') ? load() : change());
    load();
    const c = q('canvas').getContext('2d');
    function preview(now) {
      if (!d.open) return;
      c.clearRect(0, 0, 410, 174);
      if (burst) F.paint(c, burst, 205, 78, 67, ((now - start) / 1000) % (burst.spec.fx & 16 ? 3.3 : 2.4));
      requestAnimationFrame(preview);
    }
    requestAnimationFrame(preview);
    q('.go').onclick = () => {
      if (burst) {
        slot().id = id;
        d.close();
        W.say(s, 'Готово — ' + burst.spec.name);
      }
    };
  }
  // Local redemption is scoped to the browser's origin. The checksum catches copy errors.
  function checksum(str) {
    let h = 2166136261;
    for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return (h >>> 0).toString(36);
  }
  function encode(id, nonce) {
    if (!W.unpack(id) || W.unpack(id).creative) throw Error('Этот подарок нельзя отправить');
    const data = btoa(nonce + '|' + id)
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replace(/=+$/, '');
    return 'CF1.' + data + '.' + checksum(data);
  }
  function decode(code) {
    const m = /^CF1\.([\w-]{10,360})\.([0-9a-z]{1,7})$/.exec(code.trim());
    if (!m || checksum(m[1]) !== m[2]) return null;
    try {
      const payload = atob(m[1].replaceAll('-', '+').replaceAll('_', '/'));
      const [nonce, id] = payload.split('|');
      if (
        !/^[a-f0-9]{32}$/.test(nonce) ||
        !W.unpack(id) ||
        W.unpack(id).creative ||
        encode(id, nonce) !== code.trim()
      )
        return null;
      return { id, key: ledger + nonce };
    } catch {
      return null;
    }
  }
  async function redeem(code, s, save) {
    const gift = decode(code);
    if (!gift) throw Error('Проверь код подарка');
    const perform = async () => {
      if (!s || s.worldMeta.mode.includes('spectator'))
        throw Error('Выбери доступный мир');
      const rollback = await G.giftStorage.reserve(gift.key);
      const slots = V.getStorageSlots(s);
      const before = slots.map(V.cloneSlot);
      try {
        if (!W.grant(s, [{ id: gift.id, count: 1 }])) throw Error('Освободи место в инвентаре и попробуй снова.');
        if (!(await save())) throw Error('Не удалось сохранить мир');
      } catch (e) {
        slots.forEach((slot, i) => V.copySlot(slot, before[i]));
        await rollback();
        throw e;
      }
    };
    return navigator.locks ? navigator.locks.request('cf-gift', perform) : perform();
  }
  function receive(s, save) {
    const d = dialog(
      'Получить подарок',
      '<label>Код<input autocomplete="off" placeholder="CF1.…" maxlength="400"></label><p>Подарок попадёт в этот мир. Повторно использовать код в другом мире не получится.</p><button class="go">Получить</button>',
    );
    const btn = d.querySelector('.go');
    const close = d.querySelector('.dismiss');
    const input = d.querySelector('input');
    input.focus();
    d.oncancel = (e) => { if (close.disabled) e.preventDefault(); };
    btn.onclick = async () => {
      btn.disabled = close.disabled = input.disabled = true;
      try {
        await redeem(input.value, s, save);
        msg(d, 'Подарок в инвентаре! Поставь его и нажми ПКМ.');
        sound('open');
      } catch (e) {
        msg(d, e.message);
        btn.disabled = input.disabled = false;
        input.focus();
      } finally {
        close.disabled = false;
      }
    };
  }
  function message(code) {
    const link = 'https://karmazzin.github.io/Cavernfall/';
    return '🎁 Тебе подарок в Cavernfall! Зайди в свой мир, нажми Esc → «Получить подарок» и вставь код.\n' + link + '\n' + code;
  }
  function showCode(code) {
    const d = dialog(
      'Подарок для друга',
      '<p>Пришли сообщение другу. Сохрани код до получения подарка.</p><textarea readonly rows="6"></textarea><button class="go">Скопировать сообщение</button>',
    );
    const field = d.querySelector('textarea');
    field.value = message(code);
    const copy = async () => {
      try {
        await navigator.clipboard.writeText(field.value);
        msg(d, 'Сообщение скопировано');
      } catch {
        field.select();
        msg(d, 'Скопируй выделенный текст вручную');
      }
    };
    d.querySelector('.go').onclick = copy;
    copy();
  }
  async function send(s, slot, save) {
    if (
      !['survival', 'hardcore'].includes(s.worldMeta.mode) ||
      !V.getStorageSlots(s).includes(slot) ||
      !W.unpack(slot.id) ||
      W.unpack(slot.id).creative ||
      slot.count !== 1
    )
      throw Error('Нужен запечатанный подарок в выживании или хардкоре');
    const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
      b.toString(16).padStart(2, '0'),
    ).join('');
    const code = encode(slot.id, nonce),
      key = ledger + nonce,
      old = V.cloneSlot(slot);
    const rollback = await G.giftStorage.reserve(key, code);
    if (slot.id !== old.id || slot.count !== 1 || !V.getStorageSlots(s).includes(slot)) {
      await rollback();
      throw Error('Выбери подарок заново');
    }
    const achievements = JSON.stringify(s.achievements);
    const { noticeText, noticeTimer } = s.ui;
    try {
      V.removeFromSlot(slot, 1);
      W.unlock(s, 'send');
      if (!(await save())) throw Error('Не удалось сохранить мир');
    } catch (e) {
      V.copySlot(slot, old);
      Object.assign(s.ui, { noticeText, noticeTimer });
      if (achievements) s.achievements = JSON.parse(achievements);
      await rollback();
      throw e;
    }
    return code;
  }
  function options(s, save) {
    const d = dialog(
      'Настройки',
      `
      <label>Музыка <output></output><input type="range" min="0" max="100" data-pref="music"></label>
      <label>Громкость салютов <output></output><input type="range" min="0" max="100" data-pref="volume"></label>
      <label><input type="checkbox" data-pref="automatic">Праздничные салюты жителей</label>
      <label><input type="checkbox" data-pref="low">Меньше частиц</label>
      <button type="button" class="calibrate">Калибровка касаний</button>
      <small>Музыка биомов — SeedSong<br>Зимняя музыка — Kevin MacLeod · incompetech.com · CC BY 4.0<br>Список треков в энциклопедии</small>
      <section></section>`,
    );
    d.querySelector('.calibrate').onclick = () => G.input.calibrate(text => msg(d, text));
    for (const input of d.querySelectorAll('[data-pref]')) {
      const key = input.dataset.pref,
        range = input.type === 'range';
      if (range) input.value = settings[key];
      else input.checked = settings[key];
      const label = () => {
        if (range) input.parentElement.querySelector('output').value = input.value + '%';
      };
      label();
      input.oninput = () => {
        settings[key] = range ? +input.value : input.checked;
        label();
        try {
          localStorage.setItem(prefs, JSON.stringify(settings));
        } catch {
          msg(d, 'Настройки действуют до перезагрузки');
        }
      };
    }
    const section = d.querySelector('section');
    if (s) {
      const slots = V.getStorageSlots(s).filter((slot) => W.unpack(slot.id) && !W.unpack(slot.id).creative);
      section.innerHTML = '<h3>Отправить подарок</h3>';
      if (!['survival', 'hardcore'].includes(s.worldMeta.mode))
        section.innerHTML += '<p>Отправка доступна в выживании и хардкоре.</p>';
      else if (!slots.length)
        section.innerHTML += '<p>Нужен подарок из выживания или хардкора в инвентаре.</p>';
      else {
        section.innerHTML +=
          '<select aria-label="Подарок"></select><p>Подарок исчезнет из мира. Ты получишь код для друга.</p><button class="go">Отправить подарок</button>';
        const select = section.querySelector('select');
        choices(
          select,
          slots.map((a, i) => {
            const item = W.unpack(a.id);
            return i + 1 + '. ' + G.items.getItemDefinition(item.id).label + ' × ' + item.count;
          }),
        );
        section.querySelector('button').onclick = async (e) => {
          const button = e.currentTarget;
          button.disabled = true;
          try {
            showCode(await send(s, slots[+select.value], save));
          } catch (error) {
            msg(d, error.message);
            button.disabled = false;
          }
        };
      }
    }
    G.giftStorage.lastCode().then(code => {
      if (code) {
        const btn = document.createElement('button');
        btn.textContent = 'Последний отправленный код';
        btn.onclick = () => showCode(code);
        section.appendChild(btn);
      }
    }).catch(() => msg(d, 'Не удалось прочитать историю подарков'));
  }
  G.winterUi = { busy, music, settings, sound, options, receive, table, encode, decode, send, redeem };
})();
