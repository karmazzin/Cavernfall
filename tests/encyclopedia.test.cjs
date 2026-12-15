const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('encyclopedia includes the current specification and works without fetching files', () => {
  const context = vm.createContext({ window: { MC2D: {} } });
  vm.runInContext(fs.readFileSync('src/data/encyclopedia.js', 'utf8'), context);
  const book = context.window.MC2D.encyclopedia;
  assert.equal(book.source, fs.readFileSync('docs/specification.md', 'utf8'));
  for (const heading of book.source.matchAll(/^## (.+)$/gm)) assert.ok(book.html.includes(heading[1]));
  assert.match(book.html, /<table>/);
  assert.match(book.html, /<nav/);
  assert.doesNotMatch(book.html, /href="[^"#]/);
});

test('main menu shows release details and encyclopedia on desktop and touch layouts', () => {
  for (const touch of [false, true]) {
    const Game = { world: {}, horror: { isAvailable: () => false }, encyclopedia: { html: '<p>Полная спецификация</p>' } };
    const context = vm.createContext({ window: { MC2D: Game, innerWidth: touch ? 390 : 1440 }, navigator: {}, matchMedia: () => ({ matches: touch }) });
    vm.runInContext(fs.readFileSync('src/app/menuUi.js', 'utf8'), context);
    const root = { classList: { toggle() {} }, addEventListener() {}, innerHTML: '' };
    const menu = Game.menuUi.createMenuUi(root, {});
    for (const winter of [false, true]) {
      Game.winter = { isWinter: () => winter };
      menu.render({ screen: 'menu' });
      assert.match(root.innerHTML, /class="menu-subtitle">[^<]+<\/div>\s*<div class="menu-version">Версия \d+\.\d+\.\d+\.\d+<\/div>/);
      assert.match(root.innerHTML, /data-menu-action="open-encyclopedia"/);
    }
    menu.render({ screen: 'encyclopedia' });
    assert.match(root.innerHTML, /Полная спецификация/);
    assert.match(root.innerHTML, /data-menu-action="back-main"/);
  }
});
