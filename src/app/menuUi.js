(() => {
  const Game = window.MC2D;
  const release = { title: 'Тёмный мрачный коридор', version: '3.5.2.0' };
  const { biomeLabel, getSelectableSingleBiomes, getVillageBiomes } = Game.world;

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function modeLabel(mode) {
    if (mode === 'peaceful') return 'Мирный';
    if (mode === 'creative') return 'Творческий';
    if (mode === 'infinite_inventory') return 'Бесконечный инвентарь';
    if (mode === 'spectator') return 'Спектатор';
    if (mode === 'hardcore') return 'Хардкор';
    if (mode === 'hardcore_spectator') return 'Хардкорный спектатор';
    return 'Выживание';
  }

  function worldTypeLabel(type) {
    if (type === 'infinite_village') return 'Бесконечная деревня';
    if (type === 'christmas') return 'Рождественский режим';
    if (type === 'horror') return 'Страшный режим';
    if (type === 'flat') return 'Плоский';
    if (type === 'seasons') return 'Времена года';
    if (type === 'single_biome') return 'Один биом';
    if (type === 'floating_islands') return 'Летающие острова';
    if (type === 'cavern') return 'Пещерный режим';
    return 'Обычный';
  }

  function renderBiomeButtons(model) {
    const biomes = model.worldType === 'infinite_village' ? getVillageBiomes() : getSelectableSingleBiomes();
    return biomes.map((biome) => `
      <button class="menu-mode-btn ${model.singleBiome === biome ? 'is-active' : ''}" data-menu-single-biome="${biome}">${biomeLabel(biome)}</button>
    `).join('');
  }

  function renderMain() {
    const mobileClient = matchMedia('(pointer: coarse)').matches || Math.max(navigator.maxTouchPoints || 0, navigator.msMaxTouchPoints || 0) > 0 || window.innerWidth <= 1024;
    return `
      <div class="menu-card menu-hero">
        <h1 class="menu-logo" aria-label="Cavern Fall">
          <span>Cavern</span>
          <span>Fall</span>
        </h1>
        <div class="menu-subtitle">${escapeHtml(release.title)}</div>
        <div class="menu-version">Версия ${release.version}</div>
        <div class="menu-actions">
          <button class="menu-btn menu-btn-primary" data-menu-action="open-new">Создать Новый Мир</button>
          ${Game.christmas?.isAvailable() ? '<button class="menu-btn menu-btn-christmas" data-menu-action="open-christmas">Рождественский режим</button>' : ''}
          ${Game.horror.isAvailable() ? '<button class="menu-btn menu-btn-horror" data-menu-action="open-horror">Играть в страшном режиме</button>' : ''}
          <button class="menu-btn" data-menu-action="open-load">Загрузить Сохраненные Миры</button>
          <button class="menu-btn" data-menu-action="winter-options">Настройки</button>
          <button class="menu-btn" data-menu-action="open-encyclopedia">Энциклопедия</button>
          ${mobileClient ? '' : '<button class="menu-btn" data-menu-action="open-assistant">Спросить у чат-бота</button>'}
          <a class="menu-btn menu-link-btn" href="https://karmazzin.github.io/cub-dep/">Cub dep</a>
        </div>
        <label class="graphics-choice"><input type="checkbox" data-graphics ${Game.graphics?.enabled ? 'checked' : ''}> Новая графика</label>
      </div>
    `;
  }

  function renderNewWorld(app) {
    const model = app.newWorld;
    const horror = model.worldType === 'horror';
    const christmas = model.worldType === 'christmas';
    return `
      <div class="menu-card menu-form-card">
        <div class="menu-panel-title">${christmas ? 'Рождественский режим' : horror ? 'Страшный режим' : 'Создание Мира'}</div>
        <fieldset class="menu-create-fields" ${app.creatingWorld ? 'disabled' : ''}>
        <label class="menu-field">
          <span>Название мира</span>
          <input type="text" data-menu-input="name" maxlength="40" value="${escapeHtml(model.name)}" placeholder="Новый мир" />
        </label>
        <label class="menu-field">
          <span>Сид</span>
          <input type="text" data-menu-input="seed" maxlength="60" value="${escapeHtml(model.seed)}" placeholder="Случайный сид" />
        </label>
        <label class="menu-field">
          <span>Промокод <small>(необязательно)</small></span>
          <input type="text" data-menu-input="promoCode" maxlength="80" value="${escapeHtml(model.promoCode)}" placeholder="Введите промокод" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-describedby="promo-hint promo-error" aria-invalid="${app.promoError ? 'true' : 'false'}" />
          <small id="promo-hint">Промокод может открыть особую карту или добавить сундук с призами.</small>
        </label>
        <div id="promo-error" class="menu-promo-error" role="alert" ${app.promoError ? '' : 'hidden'}>${escapeHtml(app.promoError)}</div>
        <div class="menu-field">
          <span>Режим</span>
          <div class="menu-mode-row">
            ${horror ? `
                <button class="menu-mode-btn ${model.mode === 'survival' ? 'is-active' : ''}" data-menu-mode="survival">Выживание</button>
                <button class="menu-mode-btn ${model.mode === 'hardcore' ? 'is-active' : ''}" data-menu-mode="hardcore">Хардкор</button>
              ` : `
                <button class="menu-mode-btn ${model.mode === 'survival' ? 'is-active' : ''}" data-menu-mode="survival">Выживание</button>
                <button class="menu-mode-btn ${model.mode === 'peaceful' ? 'is-active' : ''}" data-menu-mode="peaceful">Мирный</button>
                <button class="menu-mode-btn ${model.mode === 'creative' ? 'is-active' : ''}" data-menu-mode="creative">Творческий</button>
                <button class="menu-mode-btn ${model.mode === 'infinite_inventory' ? 'is-active' : ''}" data-menu-mode="infinite_inventory">Бесконечный инвентарь</button>
                <button class="menu-mode-btn ${model.mode === 'spectator' ? 'is-active' : ''}" data-menu-mode="spectator">Спектатор</button>
                <button class="menu-mode-btn ${model.mode === 'hardcore' ? 'is-active' : ''}" data-menu-mode="hardcore">Хардкор</button>
              `}
          </div>
        </div>
        ${horror || christmas ? '' : `<div class="menu-field">
          <label title="Плавно затемняет участки за стенами вплоть до полной темноты"><input type="checkbox" data-menu-input="unknown" ${model.unknown ? 'checked' : ''}> Неизвестность</label>
          <label><input type="checkbox" data-menu-input="newGeneration" ${model.newGeneration !== false ? 'checked' : ''}> Новая генерация</label>
          <span>Тип мира</span>
          <div class="menu-mode-row">
            <button class="menu-mode-btn ${model.worldType === 'normal' ? 'is-active' : ''}" data-menu-world-type="normal">Обычный</button>
            <button class="menu-mode-btn ${model.worldType === 'seasons' ? 'is-active' : ''}" data-menu-world-type="seasons">Времена года</button>
            <button class="menu-mode-btn ${model.worldType === 'flat' ? 'is-active' : ''}" data-menu-world-type="flat">Плоский</button>
            <button class="menu-mode-btn ${model.worldType === 'infinite_village' ? 'is-active' : ''}" data-menu-world-type="infinite_village">Бесконечная деревня</button>
            <button class="menu-mode-btn ${model.worldType === 'single_biome' ? 'is-active' : ''}" data-menu-world-type="single_biome">Один биом</button>
          </div>
        </div>
        `}
        ${['single_biome', 'infinite_village'].includes(model.worldType) ? `
          <div class="menu-field">
            <span>Биом</span>
            <div class="menu-mode-row">
              ${renderBiomeButtons(model)}
            </div>
          </div>
        ` : ''}
        ${horror ? '' : `<label class="menu-field"><span><input type="checkbox" data-menu-input="landscape3d" ${model.landscape3d ? 'checked' : ''}> 3D-ландшафт</span><small>Дополнительные фоновые холмы из блоков местного биома.</small></label>`}
        <div class="menu-hint">${christmas
          ? 'Зимний праздник: дружелюбные мобы, Дед Мороз, олени и снеговики. Подарки под ёлками и один подарок каждому за игровой день от Деда Мороза. Сохранённый мир доступен круглый год.'
          : horror
          ? 'Вечная ночь в страшном болоте. Пустой инвентарь, заброшенная хижина и резной верстак. Скелеты и ведьмы охотятся в темноте. Хардкор — одна жизнь. Сохранённый мир доступен круглый год.'
          : model.mode === 'peaceful'
          ? 'Без голода и обычных врагов. Боссы остаются. Урон вдвое меньше, воздуха хватает вдвое дольше. Еда лечит, а каждые 3 секунды возвращается 1 единица здоровья.'
          : model.mode === 'spectator'
              ? 'В режиме спектатора игрок проходит сквозь блоки, не получает урон, не видит HUD и не может ни с чем взаимодействовать.'
          : model.mode === 'infinite_inventory'
            ? 'Это выживание с бесконечным творческим каталогом предметов. При смерти игрок возрождается на месте без экрана поражения.'
            : model.mode === 'creative'
              ? 'В творческом режиме игрок летает, не получает урон, не тратит сытость и дыхание, а hostile-мобы игнорируют игрока.'
              : model.worldType === 'seasons'
                ? 'Равнина со сменой лета, осени, зимы и весны каждые 5 игровых дней. Деревья остаются на своих местах, постройки и добытые блоки сохраняются.'
                : model.worldType === 'infinite_village'
                  ? 'Огромная деревня с двумя крайними башнями и полями по краям. Под ней — поселение гномов на трёх пещерных уровнях. Для развлечения и испытаний NPC.'
                : model.worldType === 'flat'
                ? 'Плоский мир без пещер и ландшафта. Подходит для строительства и тестов.'
                : model.worldType === 'single_biome'
                  ? `Весь мир будет состоять из одного биома: ${biomeLabel(model.singleBiome)}. Список пополняется всеми основными биомами игры.`
              : model.mode === 'hardcore'
                ? 'Хардкор: после смерти нельзя продолжить игру. Можно только удалить мир или стать безвыходным спектатором.'
                : 'В режиме выживания действуют урон, сытость, дыхание и обычные взаимодействия с миром.'}</div>
        <div class="menu-actions menu-actions-inline">
          <button class="menu-btn menu-btn-primary" data-menu-action="create-world">${app.creatingWorld ? 'Создание…' : 'Создать'}</button>
          <button class="menu-btn" data-menu-action="back-main">Назад</button>
        </div>
        </fieldset>
      </div>
    `;
  }

  function renderWorldCard(world) {
    const preview = world.preview
      ? `<img class="world-preview" src="${world.preview}" alt="Превью ${escapeHtml(world.name)}" />`
      : '<div class="world-preview world-preview-placeholder">Нет превью</div>';
    return `
      <div class="world-card">
        ${preview}
        <div class="world-meta">
          <div class="world-name">${escapeHtml(world.name || 'Безымянный мир')}</div>
          <div class="world-line">Режим: ${modeLabel(world.mode)}</div>
          <div class="world-line">Тип мира: ${worldTypeLabel(world.worldType || 'normal')}${['single_biome', 'infinite_village'].includes(world.worldType) ? ` • ${biomeLabel(world.singleBiome || 'forest')}` : ''}</div>
          <div class="world-line">Сид: ${escapeHtml(world.seed || 'случайный')}</div>
          <div class="world-line">Сохранён: ${new Date(world.updatedAt || world.createdAt || Date.now()).toLocaleString('ru-RU')}</div>
        </div>
        <div class="world-actions">
          <button class="menu-btn menu-btn-primary" data-menu-action="load-world" data-world-id="${escapeHtml(world.id)}">Играть</button>
          <button class="menu-btn menu-btn-danger" data-menu-action="delete-world" data-world-id="${escapeHtml(world.id)}">Удалить</button>
        </div>
      </div>
    `;
  }

  function renderLoad(app) {
    const worlds = app.worlds || [];
    return `
      <div class="menu-card menu-load-card">
        <div class="menu-panel-title">Сохранённые Миры</div>
        <div class="world-list">
          ${worlds.length ? worlds.map(renderWorldCard).join('') : '<div class="menu-empty">Пока нет сохранённых миров.</div>'}
        </div>
        <div class="menu-actions menu-actions-inline">
          <button class="menu-btn" data-menu-action="back-main">Назад</button>
        </div>
      </div>
    `;
  }

  function createMenuUi(root, handlers) {
    if (Game.graphics) Game.graphics.apply(Game.graphics.enabled);
    function render(app) {
      if (Game.graphics?.enabled && app.screen !== 'playing') Game.menuRenderer.prepareVillage();
      const playing = app.screen === 'playing';
      root.classList.toggle('is-hidden', playing);
      root.classList.toggle('frost',!!Game.winter?.isWinter());
      if (playing) {
        root.innerHTML = '';
        return;
      }

      let content = renderMain();
      if (app.screen === 'new-world') content = renderNewWorld(app);
      if (app.screen === 'load-worlds') content = renderLoad(app);
      if (app.screen === 'encyclopedia') content = `
        <div class="menu-card encyclopedia-card">
          <header class="encyclopedia-header">
            <h1 class="menu-panel-title">Энциклопедия</h1>
            <button class="menu-btn" data-menu-action="back-main">В главное меню</button>
          </header>
          <article class="encyclopedia-content" aria-label="Спецификация Cavernfall" tabindex="0">${Game.encyclopedia.html}</article>
        </div>`;
      root.innerHTML = `<div class="menu-shell">${content}</div>`;
    }

    root.addEventListener('click', (event) => {
      const actionButton = event.target.closest('[data-menu-action]');
      if (actionButton) {
        const action = actionButton.dataset.menuAction;
        const worldId = actionButton.dataset.worldId || null;
        handlers.onAction(action, worldId);
        return;
      }

      const modeButton = event.target.closest('[data-menu-mode]');
      if (modeButton) handlers.onModeChange(modeButton.dataset.menuMode);

      const worldTypeButton = event.target.closest('[data-menu-world-type]');
      if (worldTypeButton) handlers.onWorldTypeChange(worldTypeButton.dataset.menuWorldType);

      const biomeButton = event.target.closest('[data-menu-single-biome]');
      if (biomeButton) handlers.onSingleBiomeChange(biomeButton.dataset.menuSingleBiome);
    });

    root.addEventListener('input', (event) => {
      if (event.target.matches('[data-graphics]')) {
        Game.graphics.set(event.target.checked);
        return;
      }
      const input = event.target.closest('[data-menu-input]');
      if (!input) return;
      handlers.onInput(input.dataset.menuInput, input.type === 'checkbox' ? input.checked : input.value);
    });

    function clearPromoError() {
      const error = root.querySelector('#promo-error');
      if (error) { error.textContent = ''; error.hidden = true; }
      root.querySelector('[data-menu-input="promoCode"]')?.setAttribute('aria-invalid', 'false');
    }
    return { render, clearPromoError };
  }

  Game.menuUi = { createMenuUi };
})();
