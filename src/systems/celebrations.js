(() => {
  const G = window.MC2D,
    I = G.items.ITEM,
    { TILE: T, DAY, SUNSET, NIGHT, CYCLE } = G.constants;
  const shapes =
    'Малый шар|Большой шар|Звезда|Круг|Всплеск|Каскад|Золотой дождь|Солнце|Сердце|Снежинка|Ёлка|Подарок|Тыква|Цветок|Шарик|Торт|Алмаз|Коллаборация|Кирка|Планета|Галактика|Смайлик|Число|Надпись'.split(
      '|',
    );
  const colors = [
    '#ff4855',
    '#ff9138',
    '#ffff54',
    '#6fff81',
    '#66e8ff',
    '#638aff',
    '#ba70ff',
    '#ff85ce',
    '#ffffff',
    '#ffd162',
  ];
  const names =
    'Красный Оранжевый Жёлтый Зелёный Голубой Синий Фиолетовый Розовый Белый Золотой Радуга'.split(' ');
  const effects = ['Мерцание', 'След', 'Переливание', 'Повторная вспышка', 'Медленное затухание'];
  const words = ['УРА!', '9 МАЯ', 'С ДР!', 'МИР', 'ПОБЕДА'];
  const holidays = {
    '1-1': ['Новый год', [9, 10, 11, 22], [10]],
    '1-7': ['Рождество', [2, 6], [8, 9]],
    '2-14': ['День святого Валентина', [8], [0, 7]],
    '2-23': ['День защитника Отечества', [2, 1], [0, 9]],
    '3-8': ['8 Марта', [13, 8], [6, 7, 2]],
    '4-1': ['День смеха', [17, 21], [10]],
    '4-12': ['День космонавтики', [19, 20, 2], [4, 6, 8]],
    '5-1': ['Праздник Весны и Труда', [7, 13], [2, 3, 7]],
    '5-9': ['День Победы', [2, 6, 23], [0, 9, 8]],
    '6-1': ['День защиты детей', [3, 14, 21], [10]],
    '6-12': ['День России', [1, 5], [8, 5, 0]],
    '7-8': ['День семьи, любви и верности', [13, 8], [8, 2, 3]],
    '9-1': ['День знаний', [22, 2], [2, 5, 3]],
    '10-31': ['Хэллоуин', [12, 17], [1, 6, 3]],
    '11-4': ['День народного единства', [5, 1], [8, 5, 0]],
    '12-31': ['Новый год', [9, 10, 11, 22], [10]],
  };
  function holiday(d = new Date()) {
    const key = d.getMonth() + 1 + '-' + d.getDate(),
      entry = holidays[key];
    if (!entry) return null;
    return {
      key,
      title: entry[0],
      forms: entry[1],
      palette: entry[2],
      number: key === '9-1' ? 1 : d.getFullYear() + Number(key === '12-31'),
    };
  }
  function parse(id) {
    if (id === I.FIREWORK) id = 'show:1:1024:2:0';
    if (typeof id !== 'string' || !/^show:\d{1,2}:\d{1,4}:\d{1,2}:\d{1,4}$/.test(id)) return null;
    const [, shape, mask, fx, value] = id.split(':').map(Number);
    if (
      shape >= shapes.length ||
      mask < 1 ||
      mask > 2047 ||
      fx > 31 ||
      (shape === 23 && value >= words.length)
    )
      return null;
    const palette = names.map((_, i) => i).filter((i) => mask & (1 << i));
    return { shape, name: shapes[shape], palette, fx, value };
  }
  // Pixel silhouettes, in the same grid as the in-world sprites.
  const sprites = {
    8: '01100110/11111111/11111111/01111110/00111100/00011000',
    9: '1001001/0101010/1011101/0111110/1011101/0101010/1001001',
    10: '0001000/0011100/0001000/0011100/0111110/0011100/0111110/1111111/0001000',
    11: '0110110/0101010/1111111/1001001/1111111/1001001/1111111',
    12: '00001000/01111110/11111111/10011001/11111111/10100101/01111110',
    13: '001100/101101/110011/110011/101101/001100',
    14: '0011100/0111110/1101111/1011111/1111111/0111110/0011100/0001000/0010000/0001000',
    15: '0101010/0101010/1111111/1010101/1111111/1000001/1111111',
    16: '01111110/10011001/11111111/01011010/00111100/00011000',
    17: '11111111/11111111/10011001/10011001/11100111/11000011/11011011/11111111',
    18: '00111000/00001100/00001110/00010110/00100010/01000000/10000000',
    21: '0011100/0100010/1010101/1000001/1011101/0100010/0011100',
  };
  // Seven rows of five pixels keep dates and captions legible even offline.
  const glyphs = {
    0: [14, 17, 17, 17, 17, 17, 14],
    1: [4, 12, 4, 4, 4, 4, 14],
    2: [14, 17, 1, 2, 4, 8, 31],
    3: [30, 1, 1, 14, 1, 1, 30],
    4: [2, 6, 10, 18, 31, 2, 2],
    5: [31, 16, 16, 30, 1, 1, 30],
    6: [14, 16, 16, 30, 17, 17, 14],
    7: [31, 1, 2, 4, 8, 8, 8],
    8: [14, 17, 17, 14, 17, 17, 14],
    9: [14, 17, 17, 15, 1, 1, 14],
    А: [14, 17, 17, 31, 17, 17, 17],
    Б: [31, 16, 16, 30, 17, 17, 30],
    Д: [6, 10, 10, 10, 10, 31, 17],
    Е: [31, 16, 16, 30, 16, 16, 31],
    И: [17, 17, 19, 21, 25, 17, 17],
    М: [17, 27, 21, 21, 17, 17, 17],
    О: [14, 17, 17, 17, 17, 17, 14],
    П: [31, 17, 17, 17, 17, 17, 17],
    Р: [30, 17, 17, 30, 16, 16, 16],
    С: [14, 17, 16, 16, 16, 17, 14],
    У: [17, 17, 17, 15, 1, 17, 14],
    Я: [15, 17, 17, 15, 5, 9, 17],
    '!': [4, 4, 4, 4, 4, 0, 4],
  };
  function points(spec, low = false) {
    const { shape: k, value } = spec,
      p = [],
      n = low ? 32 : 76;
    if (sprites[k]) {
      const rows = sprites[k].split('/');
      rows.forEach((row, y) =>
        [...row].forEach((a, x) => {
          if (a === '1') p.push([(x - (row.length - 1) / 2) * 0.24, (y - (rows.length - 1) / 2) * 0.24]);
        }),
      );
    } else if (k >= 22) {
      const label = k === 22 ? String(value) : words[value];
      const width = label.length * 6 - 1,
        spacing = Math.min(0.21, 2.6 / width);
      [...label].forEach((ch, j) =>
        glyphs[ch]?.forEach((row, y) => {
          for (let x = 0; x < 5; x++)
            if (row & (16 >> x)) p.push([(j * 6 + x - (width - 1) / 2) * spacing, (y - 3) * spacing]);
        }),
      );
    } else
      for (let i = 0; i < n; i++) {
        const t = i / n,
          a = t * Math.PI * 2;
        let r = 1,
          x = 0,
          y = 0,
          angle = a;
        if (k < 2) r = (k === 0 ? 0.52 : 1) * Math.sqrt((((i * 37) % n) + 1) / n);
        if (k === 2) {
          const star = (j) => [
            (j % 2 ? 0.43 : 1) * Math.sin((j * Math.PI) / 5),
            -(j % 2 ? 0.43 : 1) * Math.cos((j * Math.PI) / 5),
          ];
          const j = Math.floor(t * 10),
            u = t * 10 - j;
          p.push(star(j).map((v, b) => v * (1 - u) + star(j + 1)[b] * u));
          continue;
        }
        if (k === 4) {
          angle = -1.52 + Math.sin(i * 12) * 0.85;
          r = 0.3 + 0.85 * t;
          y = 0.45;
        }
        if (k === 5) {
          x = ((i % 3) - 1) * 0.65;
          y = i % 3 === 1 ? -0.3 : 0.3;
          r = 0.39;
        }
        if (k === 6) {
          r = 0.5 + 0.4 * Math.sin(i * 19);
          angle = a / 2 + Math.PI;
        }
        if (k === 7) r = i % 3 === 0 ? 1 : 0.53;
        if (k === 19) {
          p.push(
            i % 2
              ? [Math.cos(a) * 0.67, Math.sin(a) * 0.67]
              : [1.2 * Math.cos(a), 0.25 * Math.sin(a) - 0.4 * Math.cos(a)],
          );
          continue;
        }
        if (k === 20) {
          angle = t * 8 + (i % 2) * Math.PI;
          r = t;
        }
        p.push([x + r * Math.cos(angle), y + r * Math.sin(angle)]);
      }
    return p;
  }
  function paint(c, burst, x, y, size, age) {
    const { spec, pts } = burst,
      { shape: k, palette, fx } = spec;
    const life = fx & 16 ? 3 : 1.9;
    c.save();
    for (let wave = 0; wave < (fx & 8 ? 2 : 1); wave++) {
      const u = age - wave * 0.55;
      if (u < 0 || u > life) continue;
      const progress = 1 - Math.pow(1 - Math.min(1, u * 1.9), 3);
      const scale = progress * size * (wave ? 0.74 : 1);
      const alpha = Math.min(1, (life - u) / (life * 0.57));
      const dot = Math.max(2, Math.round(size * (sprites[k] ? 0.093 : k >= 22 ? 0.067 : 0.046)));
      pts.forEach(([px, py], i) => {
        if (k === 5 && u < (i % 3) * 0.14) return;
        let col = palette[(i + (fx & 4 ? Math.floor(u * 6) : 0)) % palette.length];
        if (col === 10) col = i % 8;
        if (fx & 4 && palette.length === 1) col = (col + Math.floor(u * 5)) % colors.length;
        c.fillStyle = colors[col];
        const dy = u * u * (k === 6 ? 0.62 : 0.075) * size;
        const bright = fx & 1 && Math.sin(i * 4 + u * 24) < -0.25 ? 0.23 : 1;
        const dx = px * scale,
          dy1 = py * scale + dy;
        c.globalAlpha = alpha * bright;
        c.fillRect(Math.round(x + dx), Math.round(y + dy1), dot, dot);
        if (!G.winterUi.settings.low && (fx & 2 || k === 6))
          for (let j = 1; j <= 3; j++) {
            c.globalAlpha = alpha * bright * (4 - j) * 0.16;
            c.fillRect(
              Math.round(x + dx * (1 - j * 0.06)),
              Math.round(y + dy1 * (1 - j * 0.06) - dy * j * 0.08),
              dot - 1,
              dot - 1,
            );
          }
      });
    }
    c.restore();
  }
  const frames = new WeakMap();
  function frame(s) {
    if (frames.get(s)?.world !== s.world) frames.set(s, { world: s.world, shots: [], wait: 0, index: 0 });
    return frames.get(s);
  }
  function launch(s, m, spec, lane = 0, target = m.x + m.w / 2) {
    const f = frame(s);
    if (f.shots.length >= 40) return;
    const x = m.x + m.w / 2;
    const flight = [0.83, 1.08, 0.72, 1.12][Math.abs(lane)];
    f.shots.push({
      spec,
      x,
      y: m.y - 1,
      layer: m.layer || 1,
      offset: (target - x) / flight,
      flight,
      delay: [0, 0.08, 0.92, 1.48][Math.abs(lane)],
      age: 0,
    });
  }
  function use(s, id, wx, wy) {
    const m = s.player;
    if (id === I.SNOWBALL) {
      const x = m.x + m.w / 2,
        y = m.y + 9,
        a = Math.atan2(wy - y, wx - x);
      frame(s).shots.push({
        snow: true,
        age: 0,
        x,
        y,
        vx: Math.cos(a) * 265,
        vy: Math.sin(a) * 265 - 55,
        layer: m.layer || 1,
      });
    } else {
      const spec = parse(id);
      launch(s, m, spec);
      G.winter.unlock(s, 'launch');
      if (spec.palette.includes(10)) G.winter.unlock(s, 'rainbow');
    }
  }
  function impact(s, o) {
    const groups = [
      'fireGuards',
      'zombies',
      'spiders',
      'horrorMobs',
      'animals',
      'wildlife',
      'dwarves',
      'humans',
      'waterfolk',
      'windfolk',
    ];
    for (const key of [...groups, ...G.layers.singles]) {
      for (const m of groups.includes(key) ? s[key] || [] : [s[key]]) {
        if (
          !m ||
          m.hp <= 0 ||
          !G.layers.same(o, m) ||
          o.x < m.x - 2 ||
          o.y < m.y - 2 ||
          o.x > m.x + m.w + 2 ||
          o.y > m.y + m.h + 2
        )
          continue;
        if (!G.christmas.isWorld(s) && !G.past?.protectedMob(s,m)) {
          if(!Number.isFinite(m.hp))m.hp=6;
          m.hp -= ['fireGuards', 'fireKing', 'fireBoss'].includes(key) ? 1 : 0.5;
          m.snowPush = Math.sign(o.vx) * 85;
        }
        return true;
      }
    }
    return false;
  }
  function schedule(s, f, dt, d) {
    const night = G.dayCycle.phaseInfo(s).phase === 'night';
    const day = night && s.activeDimension === 'overworld' && G.winterUi.settings.automatic && holiday(d);
    s.celebrating = !!day;
    if (!day) {
      f.wait = 0;
      return;
    }
    if (day.title === 'Новый год') G.winter.unlock(s, 'newyear');
    const t = s.cycleTime % CYCLE,
      cycle = Math.floor(s.cycleTime / CYCLE);
    const finale = t >= DAY + SUNSET + NIGHT / 2 && t < DAY + SUNSET + NIGHT / 2 + 2 && f.last !== cycle;
    f.wait -= dt;
    if (f.wait > 0 && !finale) return;
    f.wait = 3 + Math.random() * 2;
    const people = [
      ...(s.humans || []),
      ...(s.dwarves || []),
      ...(s.christmasMobs || []).filter((m) => m.kind === 'santa'),
    ].filter((m) => {
      const x = Math.floor(m.x / T);
      return (
        m.hp > 0 &&
        !m.sleeping &&
        Math.abs(m.x - s.player.x) < T * 40 &&
        m.y + m.h <= (s.surfaceAt[x] + 1) * T
      );
    });
    if (!people.length) return;
    const outdoors = people.filter((m) => {
      for (let y = 1; y <= 9; y++) if (G.world.isSolidAtPixel(s, m.x + m.w / 2, m.y - y * T, m)) return false;
      return true;
    });
    if (!outdoors.length) return;
    if (finale) {
      f.last = cycle;
      f.wait = 5;
    }
    const lead = outdoors.reduce((a, b) => (Math.abs(a.x - s.player.x) < Math.abs(b.x - s.player.x) ? a : b));
    for (let j = 0; j < (finale ? 7 : 1); j++) {
      const lane = finale ? j - 3 : 0;
      const m = finale ? lead : outdoors[f.index % outdoors.length];
      const k = day.forms[f.index++ % day.forms.length];
      const title = day.title === 'Новый год' ? 22 : day.key === '5-9' ? 23 : null;
      const shape =
        finale && title !== null ? (lane === 0 ? title : day.forms[(j + 1) % (day.forms.length - 1)]) : k;
      launch(
        s,
        m,
        {
          shape,
          palette: shape >= 22 ? [9] : day.key === '6-12' ? [day.palette[(f.index - 1) % 3]] : day.palette,
          fx: shape >= 22 ? 16 : finale ? 3 : 2,
          value: shape === 23 ? 1 : day.number,
        },
        lane,
        m.x + m.w / 2 + lane * 150,
      );
    }
  }
  function update(s, dt, d) {
    const f = frame(s);
    schedule(s, f, dt, d);
    f.shots = f.shots.filter((o) => {
      if (o.delay > 0) {
        o.delay -= dt;
        return true;
      }
      o.age += dt;
      if (o.pts) return o.age < (o.snow ? 0.28 : 3.6);
      if (o.snow) {
        o.vy += 380 * dt;
        const steps = Math.max(1, Math.ceil((Math.hypot(o.vx, o.vy) * dt) / 5));
        for (let i = 0; i < steps; i++) {
          o.x += (o.vx * dt) / steps;
          o.y += (o.vy * dt) / steps;
          if (!G.world.isSolidAtPixel(s, o.x, o.y, o) && !impact(s, o)) continue;
          o.pts = 1;
          o.age = 0;
          G.winterUi.sound('snow');
          break;
        }
        return o.age < 2;
      }
      o.y -= 175 * dt;
      o.x += o.offset * dt;
      const hit = G.world.isSolidAtPixel(s, o.x, o.y, o);
      if (hit || o.age >= o.flight) {
        o.pts = points(o.spec, G.winterUi.settings.low);
        o.age = 0;
        o.size = hit ? 27 : o.spec.shape === 0 ? 57 : 70;
        if (Math.abs(o.x - s.player.x) < 600) G.winterUi.sound('burst');
      }
      return true;
    });
  }
  function draw(c, s, cam) {
    for (const o of frame(s).shots) {
      if (o.delay > 0) continue;
      const x = Math.round(o.x - cam.x),
        y = Math.round(o.y - cam.y);
      if (o.snow) {
        c.fillStyle = '#f1ffff';
        if (!o.pts) c.fillRect(x - 3, y - 3, 6, 6);
        else
          for (let j = 0; j < 10; j++)
            c.fillRect(
              x + Math.cos(j * 2.4) * o.age * 66,
              y + Math.sin(j * 2.4) * o.age * 66 + 90 * o.age * o.age,
              2,
              2,
            );
      } else if (o.pts) paint(c, o, x, y, o.size, o.age);
      else {
        c.fillStyle = '#ffdb76';
        c.fillRect(x - 1, y, 3, 11);
        c.fillStyle = '#fff';
        c.fillRect(x - 2, y - 2, 5, 5);
      }
    }
  }
  G.shows = {
    shapes,
    names,
    colors,
    effects,
    words,
    parse,
    points,
    paint,
    holiday,
    holidays,
    update,
    draw,
    use,
    frame,
  };
})();
