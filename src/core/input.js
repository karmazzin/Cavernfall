(() => {
  const Game = window.MC2D;

  const calibrationKey = 'cavernfall-touch-offset-v1';
  let offset = { x: 0, y: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(calibrationKey));
    if ([saved?.x, saved?.y].every(n => Number.isFinite(n) && Math.abs(n) <= 48)) offset = saved;
  } catch {}

  function calibrate(report) {
    const points = [[15, 20], [85, 20], [85, 80], [15, 80], [50, 50]];
    const taps = [];
    const panel = document.createElement('dialog');
    panel.className = 'tap-calibration';
    panel.innerHTML = '<p></p><i></i><footer><button>Сбросить</button><button>Отмена</button></footer>';
    const target = panel.querySelector('i');
    function showTarget() {
      const [x, y] = points[taps.length];
      target.style.left = x + '%';
      target.style.top = y + '%';
      panel.querySelector('p').textContent = 'Коснись центра круга · ' + (taps.length + 1) + ' из 5';
    }
    function finish(x, y) {
      offset = { x, y };
      try {
        localStorage.setItem(calibrationKey, JSON.stringify(offset));
        report('Поправка сохранена · X ' + x + ' · Y ' + y + ' пикс.');
      } catch {
        report('Поправка действует до закрытия страницы.');
      }
      panel.close();
    }
    panel.querySelector('button').onclick = () => finish(0, 0);
    panel.querySelector('button:last-child').onclick = () => panel.close();
    panel.onclose = () => panel.remove();
    panel.onpointerup = event => {
      if (!event.isPrimary || event.target.closest('footer')) return;
      const rect = target.getBoundingClientRect();
      const x = rect.left + rect.width / 2 - event.clientX;
      const y = rect.top + rect.height / 2 - event.clientY;
      if (Math.hypot(x, y) > 48) return;
      taps.push({ x, y });
      if (taps.length < points.length) return showTarget();
      const median = axis => Math.round(taps.map(t => t[axis]).sort((a,b) => a-b)[2]);
      finish(median('x'), median('y'));
    };
    document.body.appendChild(panel);
    showTarget();
    panel.showModal();
  }

  function setupInput(canvas, state, actions) {
    const keys = new Set();
    const search = document.getElementById('catalogueSearch');
    search?.addEventListener('focus', () => keys.clear());
    search?.addEventListener('input', () => {
      state.crafting.query = search.value;
      state.crafting.creativePage = 0;
    });
    search?.addEventListener('keydown', event => {
      if (event.isComposing) return;
      if (event.key === 'Escape' || event.key === 'Enter') {
        event.preventDefault();
        event.stopPropagation();
        search.blur();
        if (event.key === 'Escape') actions.toggleCrafting();
      }
    });
    const mouse = { x: 0, y: 0, down: false, justPressed: false, button: 0 };
    const touchTarget = { x: 0, y: 0, active: false };
    let finger = null, inventoryPress = null;
    const touchControls = document.getElementById('touchControls');
    const touchStick = document.getElementById('touchStick');
    const touchStickKnob = document.getElementById('touchStickKnob');
    const touchState = { active: false, pointerId: null };

    function detectTouchMode() {
      const coarse = window.matchMedia('(pointer: coarse)').matches;
      const anyCoarse = window.matchMedia('(any-pointer: coarse)').matches;
      const touchPoints = Math.max(navigator.maxTouchPoints || 0, navigator.msMaxTouchPoints || 0);
      const ua = navigator.userAgent || '';
      const tabletLike = /iPad|Tablet|Android(?!.*Mobile)|Silk/i.test(ua);
      const smallScreen = Math.min(window.innerWidth, window.innerHeight) <= 1100;
      return coarse || anyCoarse || touchPoints > 0 || (tabletLike && smallScreen);
    }

    function isTouchMode() {
      return detectTouchMode();
    }

    function isGameControl(code) {
      return (
        code === 'Space' ||
        code === 'KeyW' ||
        code === 'KeyA' ||
        code === 'KeyS' ||
        code === 'KeyD' ||
        code === 'ShiftLeft' ||
        code === 'ShiftRight' ||
        code === 'KeyE' ||
        code === 'KeyF' ||
        code === 'KeyR' ||
        code === 'KeyY' ||
        code === 'Escape' ||
        code.startsWith('Digit') ||
        code.startsWith('Numpad')
      );
    }

    function isTypingTarget(target) {
      if (!target) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    }

    function ensureUiState() {
      if (!state.ui) state.ui = {};
      state.ui.controlMode = isTouchMode() ? 'touch' : 'desktop';
    }

    function updateModeUi() {
      ensureUiState();
      document.body.classList.toggle('touch-mode', isTouchMode());
      if (touchControls) touchControls.setAttribute('aria-hidden', String(!isTouchMode()));
    }

    function clearTouchState() {
      keys.delete('KeyA');
      keys.delete('KeyD');
      keys.delete('KeyW');
      keys.delete('KeyS');
      finger = inventoryPress = null;
      keys.delete('Space');
      mouse.down = false;
      mouse.justPressed = false;
      touchTarget.active = false;
      touchState.active = false;
      touchState.pointerId = null;
      if (touchStickKnob) {
        touchStickKnob.style.transform = 'translate(0px, 0px)';
      }
    }

    function updateFullscreenLabel() {
      const active = !!document.fullscreenElement;
      if (state.pause) state.pause.fullscreenLabel = active ? 'Выйти из полного экрана' : 'Полный экран';
    }

    async function toggleFullscreen() {
      if (!document.fullscreenEnabled) return;
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch (error) {
        // ignore unsupported fullscreen failures
      }
      updateFullscreenLabel();
    }

    function updateMousePosition(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      mouse.x = (clientX - rect.left) * canvas.width / rect.width;
      mouse.y = (clientY - rect.top) * canvas.height / rect.height;
    }

    function handleSlotNumber(slotNumber) {
      if (slotNumber >= 1 && slotNumber <= 9) state.player.selectedSlot = slotNumber - 1;
    }

    function trySelectHotbarSlot() {
      if ((state.pause && state.pause.open) || (state.crafting && state.crafting.open)) return false;
      const layoutApi = Game.uiRenderer;
      if (!layoutApi || typeof layoutApi.getHotbarLayout !== 'function') return false;
      const layout = layoutApi.getHotbarLayout(canvas, state);
      for (let i = 0; i < layout.slots.length; i += 1) {
        const slot = layout.slots[i];
        if (mouse.x >= slot.x && mouse.x <= slot.x + slot.w && mouse.y >= slot.y && mouse.y <= slot.y + slot.h) {
          state.player.selectedSlot = i;
          return true;
        }
      }
      return false;
    }

    function onKeyDown(event) {
      if (Game.winterUi?.busy()) return;
      if (isTypingTarget(event.target)) return;
      if (isGameControl(event.code)) event.preventDefault();
      keys.add(event.code);
      if (state.relics?.aim) Game.relics.readDirection(state, keys);
      actions.unlockAudio();

      if (event.code === 'KeyE' && !state.gameOver && !event.repeat) actions.use();
      if (event.code === 'KeyF' && !event.repeat) actions.toggleCreativeFlight();
      if (event.code === 'KeyY' && !event.repeat) actions.toggleCrafting();
      if (event.code === 'Escape' && !event.repeat) actions.togglePause();
      if (state.gameOver && !state.hardcoreDeath && event.code === 'KeyR') actions.restart();

      let slotNumber = null;
      if (event.code.startsWith('Digit')) slotNumber = Number(event.code.slice(5));
      if (event.code.startsWith('Numpad')) slotNumber = Number(event.code.slice(6));
      handleSlotNumber(slotNumber);
    }

    function onKeyUp(event) {
      if (isTypingTarget(event.target)) return;
      if (isGameControl(event.code)) event.preventDefault();
      keys.delete(event.code);
      if (state.relics?.aim) Game.relics.readDirection(state, keys);
    }

    function onMouseMove(event) {
      updateMousePosition(event.clientX, event.clientY);
    }

    function onMouseDown(event) {
      event.preventDefault();
      actions.unlockAudio();
      updateMousePosition(event.clientX, event.clientY);
      touchTarget.active = false;
      mouse.down = true;
      mouse.justPressed = true;
      mouse.button = event.button;
      mouse.shiftKey = event.shiftKey;
    }

    function onMouseUp() {
      mouse.down = false;
    }

    function onContextMenu(event) {
      event.preventDefault();
    }

    function pointTouch(touch) {
      updateMousePosition(touch.clientX + offset.x, touch.clientY + offset.y);
      touchTarget.x = mouse.x;
      touchTarget.y = mouse.y;
      touchTarget.active = true;
    }

    function onTouchStart(event) {
      event.preventDefault();
      actions.unlockAudio();
      const touch = event.changedTouches[0];
      if (!touch || finger != null) return;
      pointTouch(touch);
      if (state.gameOver && !state.hardcoreDeath) return actions.restart();
      if (!state.gameOver && trySelectHotbarSlot()) {
        touchTarget.active = false;
        return;
      }
      finger = touch.identifier;
      mouse.button = 0;
      mouse.shiftKey = false;
      inventoryPress = state.crafting?.open ? event.timeStamp : null;
      mouse.down = !(state.pause?.open || state.crafting?.open || state.gameOver || state.endingScene?.active);
      touchTarget.active = mouse.down;
      mouse.justPressed = inventoryPress == null;
    }

    function onTouchMove(event) {
      event.preventDefault();
      const touch = Array.from(event.changedTouches).find(t => t.identifier === finger);
      if (touch && mouse.down) pointTouch(touch);
    }

    function onTouchEnd(event) {
      event.preventDefault();
      if (!Array.from(event.changedTouches).some(t => t.identifier === finger)) return;
      finger = null;
      mouse.down = false;
      if (event.type === 'touchcancel') mouse.justPressed = false;
      else if (inventoryPress != null && state.crafting?.open) {
        mouse.button = event.timeStamp - inventoryPress >= 400 ? 2 : 0;
        mouse.justPressed = true;
      }
      inventoryPress = null;
    }

    function bindHoldButton(button, code) {
      function press(event) {
        event.preventDefault();
        actions.unlockAudio();
        keys.add(code);
        if (state.relics?.aim) Game.relics.readDirection(state, keys);
        button.classList.add('is-active');
      }
      function release(event) {
        event.preventDefault();
        keys.delete(code);
        if (state.relics?.aim) Game.relics.readDirection(state, keys);
        button.classList.remove('is-active');
      }
      button.addEventListener('pointerdown', press);
      button.addEventListener('pointerup', release);
      button.addEventListener('pointercancel', release);
      button.addEventListener('pointerleave', release);
    }

    function bindActionButton(button, action) {
      button.addEventListener('click', (event) => {
        event.preventDefault();
        actions.unlockAudio();
        if (action === 'eat') actions.eatFood();
        if (action === 'use') actions.use();
        if (action === 'craft') actions.toggleCrafting();
        if (action === 'pause') actions.togglePause();
      });
    }

    function applyStickVector(dx, dy) {
      const deadZone = 0.25;
      keys.delete('KeyA');
      keys.delete('KeyD');
      keys.delete('KeyW');
      keys.delete('KeyS');

      if (dx <= -deadZone) keys.add('KeyA');
      if (dx >= deadZone) keys.add('KeyD');
      if (dy <= -deadZone) keys.add('KeyW');
      if (dy >= deadZone) keys.add('KeyS');
      if (state.relics?.aim) Game.relics.readDirection(state, keys);
    }

    function bindTouchStick() {
      if (!touchStick || !touchStickKnob) return;

      function updateStick(clientX, clientY) {
        const rect = touchStick.getBoundingClientRect();
        const radius = rect.width / 2;
        const knobRadius = touchStickKnob.offsetWidth / 2;
        const centerX = rect.left + radius;
        const centerY = rect.top + radius;
        let dx = clientX - centerX;
        let dy = clientY - centerY;
        const maxDistance = Math.max(8, radius - knobRadius - 6);
        const distance = Math.hypot(dx, dy);
        if (distance > maxDistance) {
          const ratio = maxDistance / distance;
          dx *= ratio;
          dy *= ratio;
        }
        touchStickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
        applyStickVector(dx / maxDistance, dy / maxDistance);
      }

      function releaseStick() {
        touchState.active = false;
        touchState.pointerId = null;
        applyStickVector(0, 0);
        touchStickKnob.style.transform = 'translate(0px, 0px)';
      }

      touchStick.addEventListener('pointerdown', (event) => {
        if (!isTouchMode()) return;
        event.preventDefault();
        actions.unlockAudio();
        touchState.active = true;
        touchState.pointerId = event.pointerId;
        touchStick.setPointerCapture(event.pointerId);
        updateStick(event.clientX, event.clientY);
      });

      touchStick.addEventListener('pointermove', (event) => {
        if (!touchState.active || event.pointerId !== touchState.pointerId) return;
        event.preventDefault();
        updateStick(event.clientX, event.clientY);
      });

      touchStick.addEventListener('pointerup', (event) => {
        if (event.pointerId !== touchState.pointerId) return;
        event.preventDefault();
        releaseStick();
      });

      touchStick.addEventListener('pointercancel', (event) => {
        if (event.pointerId !== touchState.pointerId) return;
        event.preventDefault();
        releaseStick();
      });
    }

    document.addEventListener('fullscreenchange', updateFullscreenLabel);
    window.addEventListener('resize', () => {
      clearTouchState();
      updateModeUi();
    });

    if (touchControls) {
      for (const button of touchControls.querySelectorAll('[data-key]')) bindHoldButton(button, button.dataset.key);
      for (const button of touchControls.querySelectorAll('[data-action]')) bindActionButton(button, button.dataset.action);
    }
    const close = document.querySelector?.('.touch-close');
    if (close) bindActionButton(close, 'craft');
    window.addEventListener('blur', clearTouchState);
    bindTouchStick();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mousedown', onMouseDown);
    canvas.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('mouseup', onMouseUp);
    canvas.addEventListener('touchstart', onTouchStart, { passive: false });
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    canvas.addEventListener('touchend', onTouchEnd, { passive: false });
    canvas.addEventListener('touchcancel', onTouchEnd, { passive: false });

    updateModeUi();
    updateFullscreenLabel();

    return {
      keys,
      mouse,
      touchTarget,
      syncUiState() {
        ensureUiState();
        updateModeUi();
        updateFullscreenLabel();
      },
      toggleFullscreen,
    };
  }

  Game.input = { setupInput, calibrate };
})();
