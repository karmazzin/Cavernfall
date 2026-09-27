(() => {
  const Game = window.MC2D;
  const SIZE = 12;
  const rows = (...lines) => Array.from({ length: SIZE * SIZE }, (_, i) => lines[Math.floor(i / SIZE)]?.[i % SIZE] === '#' ? 1 : 0);
  const presets = {
    smile: rows('', '', '  ##    ##', '  ##    ##', '', '', '  #      #', '   #    #', '    ####'),
    evil: rows('', '', ' ##      ##', '  ##    ##', '   #    #', '', '  ########', '   # ## #', '    ####'),
    surprised: rows('', '', '  ##    ##', '  ##    ##', '', '     ##', '    #  #', '    #  #', '     ##'),
    sad: rows('', '', '  ##    ##', '  ##    ##', '', '', '    ####', '   #    #', '  #      #'),
    cat: rows(' #        #', ' ##      ##', ' ###    ###', '', '  ##    ##', '     ##', '#   ####   #', ' ### ## ###', '#          #'),
  };
  function createItemId(mask, lit = false) {
    let hex = '';
    for (let i = 0; i < SIZE * SIZE; i += 4) {
      let nibble = 0;
      for (let j = 0; j < 4; j++) nibble = nibble * 2 + (mask?.[i + j] ? 1 : 0);
      hex += nibble.toString(16);
    }
    return `${lit ? 'jack_o_lantern' : 'carved_pumpkin'}:${hex}`;
  }
  function parseItemId(id) {
    if (typeof id !== 'string' || !/^(carved_pumpkin|jack_o_lantern):[0-9a-f]{36}$/.test(id)) return null;
    const [type, hex] = id.split(':');
    return { lit: type === 'jack_o_lantern', mask: [...hex].flatMap(c => [3, 2, 1, 0].map(bit => (parseInt(c, 16) >> bit) & 1)) };
  }
  function drawFace(ctx, id, x, y, size) {
    const face = parseItemId(id);
    if (!face) return;
    ctx.fillStyle = face.lit ? '#fff293' : '#402914';
    const scale = size * 0.8 / SIZE;
    for (let i = 0; i < face.mask.length; i++) if (face.mask[i]) ctx.fillRect(x + size * 0.1 + i % SIZE * scale, y + size * 0.12 + Math.floor(i / SIZE) * scale, scale + 0.2, scale + 0.2);
  }
  function checkpoint(state) {
    const c = state.carving;
    c.undo.push(c.mask.slice());
    if (c.undo.length > 40) c.undo.shift();
  }
  function setPreset(state, name) {
    if (!state.carving?.open || !presets[name]) return false;
    checkpoint(state); state.carving.mask = presets[name].slice(); redraw(state); return true;
  }
  function clear(state) { if (state.carving?.open) { checkpoint(state); state.carving.mask.fill(0); redraw(state); } }
  function undo(state) { if (state.carving?.undo.length) { state.carving.mask = state.carving.undo.pop(); redraw(state); } }
  function drawLine(state, x0, y0, x1, y1, value = 1) {
    const c = state.carving;
    if (!c?.open) return;
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= steps; i++) {
      const x = Math.round(x0 + (x1 - x0) * i / steps), y = Math.round(y0 + (y1 - y0) * i / steps);
      if (x >= 0 && y >= 0 && x < SIZE && y < SIZE) c.mask[y * SIZE + x] = value;
    }
    redraw(state);
  }
  // Inventory transaction: output placement is simulated first, so a full bag never loses the pumpkin.
  function finish(state) {
    if (!state.carving?.open) return false;
    const I = Game.inventory, source = I.getStorageSlots(state), copies = source.map(I.cloneSlot);
    const fruit = copies.find(slot => slot.id === Game.items.ITEM.PUMPKIN_FRUIT && slot.count > 0);
    if (!fruit) { status('Нужна тыква в инвентаре.'); return false; }
    const id = createItemId(state.carving.mask);
    I.removeFromSlot(fruit, 1);
    if (!I.isSlotEmpty(I.addItemStackToSlots(copies, I.createItemStack(id, 1)))) {
      status('Освободите место для вырезанной тыквы.'); return false;
    }
    source.forEach((slot, i) => I.copySlot(slot, copies[i]));
    close(state); return true;
  }
  let overlay = null, pixelCanvas = null, statusLabel = null, keyboardGuard = null;
  function status(text) { if (statusLabel) statusLabel.textContent = text; }
  function redraw(state) {
    if (!pixelCanvas || !state.carving?.open) return;
    const ctx = pixelCanvas.getContext('2d'), width = pixelCanvas.width, cell = width / SIZE;
    ctx.fillStyle = '#cf7423'; ctx.fillRect(0, 0, width, width);
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      ctx.fillStyle = state.carving.mask[y * SIZE + x] ? '#352213' : (x % 3 === 0 ? '#bb5f18' : '#e48b2e');
      ctx.fillRect(x * cell + 1, y * cell + 1, cell - 2, cell - 2);
    }
  }
  function close(state) {
    if (state.carving) state.carving.open = false;
    if (keyboardGuard) window.removeEventListener('keydown', keyboardGuard, true);
    keyboardGuard = null;
    overlay?.remove(); overlay = null; pixelCanvas = null; statusLabel = null;
  }
  function open(state, tx, ty) {
    close(state);
    state.carving = { open: true, tx, ty, mask: presets.smile.slice(), undo: [] };
    if (typeof document?.createElement !== 'function') return true;
    overlay = document.createElement('div');
    overlay.setAttribute('role', 'dialog'); overlay.setAttribute('aria-modal', 'true'); overlay.setAttribute('aria-label', 'Вырезание тыквы');
    overlay.style.cssText = 'position:fixed;inset:0;z-index:10000;background:#07120edb;display:flex;align-items:center;justify-content:center;color:#f9edcc;font:16px system-ui;';
    const panel = document.createElement('section');
    panel.style.cssText = 'width:min(520px,94vw);max-height:94vh;overflow:auto;background:#293b2d;border:3px solid #a88d53;border-radius:14px;padding:22px;box-sizing:border-box;';
    const title = document.createElement('h2'); title.textContent = 'Вырезание тыквы'; title.style.margin = '0 0 8px'; panel.append(title);
    const hint = document.createElement('p'); hint.textContent = 'Выберите лицо или рисуйте по клеткам. Правая кнопка стирает. Готовая тыква + факел = фонарь.'; hint.style.cssText = 'font-size:14px;line-height:1.5;color:#dfd4b7'; panel.append(hint);
    const buttons = document.createElement('div'); buttons.style.cssText = 'display:flex;flex-wrap:wrap;gap:7px;margin:12px 0';
    function button(parent, label, action) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = label;
      b.style.cssText = 'cursor:pointer;background:#425b3c;border:1px solid #a0ad78;color:#fff6dc;border-radius:7px;padding:9px 11px;font:inherit';
      b.onclick = action; parent.append(b); return b;
    }
    for (const [key, label] of Object.entries({ smile: 'Улыбка', evil: 'Злое', surprised: 'Удивление', sad: 'Грусть', cat: 'Кошка' })) button(buttons, label, () => setPreset(state, key));
    panel.append(buttons);
    pixelCanvas = document.createElement('canvas'); pixelCanvas.width = 288; pixelCanvas.height = 288;
    pixelCanvas.setAttribute('aria-label', 'Поле для рисования 12 на 12 клеток'); pixelCanvas.style.cssText = 'display:block;width:min(288px,100%);margin:14px auto;image-rendering:pixelated;touch-action:none;border:4px solid #5c3d21;border-radius:10px';
    let last = null, ink = 1;
    const cell = event => { const r = pixelCanvas.getBoundingClientRect(); return [Math.max(0, Math.min(SIZE - 1, Math.floor((event.clientX - r.left) / r.width * SIZE))), Math.max(0, Math.min(SIZE - 1, Math.floor((event.clientY - r.top) / r.height * SIZE)))]; };
    pixelCanvas.oncontextmenu = e => e.preventDefault();
    pixelCanvas.onpointerdown = e => { e.preventDefault(); checkpoint(state); ink = e.button === 2 ? 0 : 1; last = cell(e); pixelCanvas.setPointerCapture(e.pointerId); drawLine(state, ...last, ...last, ink); };
    pixelCanvas.onpointermove = e => { if (last) { const next = cell(e); drawLine(state, ...last, ...next, ink); last = next; } };
    pixelCanvas.onpointerup = pixelCanvas.onpointercancel = () => { last = null; };
    panel.append(pixelCanvas);
    statusLabel = document.createElement('p'); statusLabel.style.cssText = 'font-size:14px;color:#ffe19d;min-height:20px'; statusLabel.textContent = 'Расходуется одна тыква. Рисунок сохранится после установки и добычи.'; panel.append(statusLabel);
    const actions = document.createElement('div'); actions.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px';
    button(actions, 'Отменить штрих', () => undo(state)); button(actions, 'Очистить', () => clear(state));
    const done = button(actions, 'Готово', () => finish(state)); done.style.background = '#9a5e22';
    button(actions, 'Закрыть', () => close(state)); panel.append(actions); overlay.append(panel);
    overlay.onpointerdown = e => e.stopPropagation(); overlay.onpointerup = e => e.stopPropagation();
    const focusable = [...buttons.children, ...actions.children];
    // Capture before global game shortcuts, including when a canvas click moved focus to the body.
    // Keyup still reaches the input system so keys held before opening cannot become stuck.
    keyboardGuard = e => {
      e.stopImmediatePropagation();
      if (e.key === 'Escape') { e.preventDefault(); close(state); }
      else if (e.key === 'Tab') {
        e.preventDefault();
        const index = focusable.indexOf(document.activeElement);
        focusable[(index + (e.shiftKey ? -1 : 1) + focusable.length) % focusable.length].focus();
      }
    };
    window.addEventListener('keydown', keyboardGuard, true);
    document.body.append(overlay); done.focus(); redraw(state); return true;
  }
  Game.carving = { SIZE, presets, createItemId, parseItemId, drawFace, open, close, finish, setPreset, clear, undo, drawLine };
})();
