(() => {
  const G = window.MC2D;
  const { TILE, VIEW_ZOOM: zoom, WORLD_H } = G.constants;
  const { BLOCK: B } = G.blocks;
  const { RAIN, SNOW, BLIZZARD, SANDSTORM, ASHFALL } = G.weatherSystem.WEATHER;
  const fields = new WeakMap();
  const tile = TILE * zoom;
  const wrap = (n, size) => ((n % size) + size) % size;
  const unit = n => Math.max(0, Math.min(1, n));

  // Rebuild just the visible skyline so a newly placed or mined roof works immediately.
  function skyline(ctx, canvas, state, camera, ash) {
    const first = Math.floor(camera.x / TILE);
    const columns = [];
    ctx.beginPath();
    for (let x = first; x <= first + Math.ceil(canvas.width / tile); x++) {
      let y = 0, ceiling = 0, id = B.AIR, shaft = false;
      if (x >= 0 && x < G.constants.WORLD_W) {
        // In the fire dimension ash falls from the basalt ceiling.
        if (ash && state.world[0][x] !== B.AIR) {
          while (y < WORLD_H && G.world.blockSolid(state.world[y][x])) y++;
        }
        ceiling = Math.max(0, (y * TILE - camera.y) * zoom);
        for (; y < WORLD_H; y++) {
          id = state.world[y][x];
          if (!ash && y === G.world.caveStartY(state, x) && G.world.getLocationInfo(state, x, y).inCave) {
            shaft = true;
            break;
          }
          if (id === B.AIR || (id === B.DOOR && G.world.isOpenDoorAt(state, x, y))) continue;
          if (G.world.liquid(id) || G.world.blockSolid(id) || id === B.LEAF ||
              id === B.SPRUCE_LEAF || id === B.SEQUOIA_LEAF || G.blocks.SEASON_LEAVES.has(id)) break;
        }
      }
      const top = (y * TILE - camera.y) * zoom;
      columns.push({ top, id, ceiling, shaft });
      if (top > ceiling) ctx.rect(x * tile - camera.x * zoom, ceiling, tile, top - ceiling);
    }
    ctx.clip();
    return x => columns[Math.floor((x + camera.x * zoom) / tile) - first];
  }

  function createField(type, time, camera) {
    return { type, time, x: camera.x, y: camera.y, particles: [], impacts: [], seed: 934271 };
  }

  // Local randomness keeps visual effects independent from world generation and drops.
  function random(field) {
    field.seed = (Math.imul(1664525, field.seed) + 1013904223) >>> 0;
    return field.seed / 4294967296;
  }

  function spawn(field, canvas, surface, initial) {
    const roll = random(field);
    const depth = roll < .46 ? .62 : roll < .89 ? 1 : 1.35;
    const x = random(field) * canvas.width;
    const { top, ceiling } = surface(x);
    const height = Math.max(0, Math.min(canvas.height, top) - ceiling);
    return {
      x, y: ceiling + (initial ? random(field) * height : -random(field) * 18),
      depth, speed: depth * (.78 + random(field) * .44),
      phase: random(field) * Math.PI * 2, size: depth * (.85 + random(field) * .85),
      ember: random(field) < .045, age: 0,
    };
  }

  function impact(field, camera, p, column) {
    if (column.shaft || column.top <= 0 || column.id === B.LAVA || field.impacts.length >= 160) return;
    if (field.type !== RAIN && field.type !== SNOW && field.type !== BLIZZARD) return;
    const water = column.id === B.WATER;
    const snow = field.type !== RAIN;
    field.impacts.push({
      x: p.x + camera.x * zoom, y: column.top + camera.y * zoom,
      water, snow, age: 0, life: water ? .42 : snow ? 1.5 : .16,
    });
  }

  function drawImpacts(ctx, field, dt, camera, surface, intensity) {
    let count = 0;
    for (const mark of field.impacts) {
      mark.age += dt;
      const t = mark.age / mark.life;
      const x = mark.x - camera.x * zoom, y = mark.y - camera.y * zoom;
      const column = surface(x);
      if (t >= 1 || !column || Math.abs(column.top - y) > .5 || (column.id === B.WATER) !== mark.water) continue;
      field.impacts[count++] = mark;
      ctx.globalAlpha = (1 - t) * Math.min(.8, intensity * 3);
      if (mark.water) {
        ctx.strokeStyle = '#bceaff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(x, y - .5, 1 + t * 7, .5 + t, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (mark.snow) {
        ctx.fillStyle = '#f2fbff';
        ctx.fillRect(x - 1.5, y - 1.5, 3, 1.5);
      } else {
        ctx.fillStyle = '#c9edff';
        const sy = y - 1 - 12 * t * (1 - t);
        ctx.fillRect(x - 4 * t, sy, 1.4, 1.4);
        ctx.fillRect(x + 4 * t, sy, 1.4, 1.4);
      }
    }
    field.impacts.length = count;
  }

  function draw(ctx, canvas, state, camera, weather, time, inCave) {
    const { type } = weather;
    const intensity = unit(weather.intensity);
    if (!intensity || (inCave && type !== ASHFALL) ||
        ![RAIN, SNOW, BLIZZARD, SANDSTORM, ASHFALL].includes(type)) {
      fields.delete(weather);
      return;
    }
    let field = fields.get(weather);
    if (!field || field.type !== type || time - field.time > 1) {
      field = createField(type, time, camera);
      fields.set(weather, field);
    }
    const dt = Math.max(0, Math.min(.08, time - field.time));
    const dx = (camera.x - field.x) * zoom, dy = (camera.y - field.y) * zoom;
    field.time = time;
    field.x = camera.x;
    field.y = camera.y;

    const rain = type === RAIN, sand = type === SANDSTORM, ash = type === ASHFALL;
    const storm = type === BLIZZARD || sand;
    const gust = .5 + .32 * Math.sin(time * 1.7) + .18 * Math.sin(time * 3.1);
    const wind = storm ? 100 + 320 * gust : (rain ? 85 : 12) + 44 * Math.sin(time * .65) + 20 * gust;
    const density = (storm ? 1050 : rain ? 800 : 540) * (G.winterUi?.settings?.low ? .45 : 1);
    const count = Math.min(3000, Math.ceil(canvas.width * canvas.height * density / 1e6));
    ctx.save();
    const surface = skyline(ctx, canvas, state, camera, ash);
    if (storm || ash) {
      ctx.fillStyle = sand ? '#e5b469' : ash ? '#ca7751' : '#e5f4ff';
      ctx.globalAlpha = intensity * (storm ? .08 + .19 * gust : .1);
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    field.particles.length = count;
    for (let i = 0; i < count; i++) {
      if (i / count >= intensity) {
        field.particles[i] = null;
        continue;
      }
      const p = field.particles[i] ||= spawn(field, canvas, surface, true);
      p.age += dt;
      const sway = Math.sin(time * (1 + p.size * .5) + p.phase);
      const swirl = Math.sin(time * 3 + p.x / 65 + p.y / 95);
      let vx = (wind + sway * (rain ? 9 : 27)) * p.speed;
      let vy = p.speed * (rain ? 620 + 170 * intensity :
        sand ? 14 + 60 * swirl : ash ? 40 + 15 * sway :
        53 + 40 * intensity + 14 * sway + (storm ? 130 * gust * swirl : 0));
      // Lift loose flakes into small rotating gusts just above the ground.
      if (type === BLIZZARD || type === SNOW) {
        const height = (surface(p.x)?.top ?? canvas.height) - p.y;
        const angle = p.x / 34 - time * 3;
        const eddy = unit(1 - height / 70) * gust * (storm ? 240 : 65);
        vx += eddy * Math.cos(angle);
        vy += eddy * Math.sin(angle);
      }
      const parallax = .65 + .35 * p.depth;
      const oldY = p.y - dy * parallax;
      p.x += vx * dt - dx * parallax;
      p.y = oldY + vy * dt;
      if (p.x < 0 || p.x >= canvas.width) {
        p.x = wrap(p.x, canvas.width);
        p.phase = random(field) * Math.PI * 2;
        if (sand) p.y = random(field) * canvas.height;
      }
      const column = surface(p.x);
      if (p.y >= column.top || p.y > canvas.height + 24 || p.y < -32) {
        if (p.age > .08 && oldY < column.top && p.y >= column.top) impact(field, camera, p, column);
        field.particles[i] = spawn(field, canvas, surface, sand || oldY >= column.top);
        continue;
      }
      const fade = unit((intensity - i / count) * 12) * unit(p.age * (rain ? 12 : 6));
      if (!fade) continue;
      const cloud = storm ? .68 + .18 * Math.sin(p.x / 95 + p.y / 63 - time * 2.7)
        + .14 * Math.cos(p.x / 42 - p.y / 87 - time * 4) : 1;
      const visibility = column.shaft ? unit((column.top - p.y) / (tile * 5)) : 1;
      ctx.globalAlpha = visibility * fade * cloud * Math.min(.95, p.depth * (rain ? .96 : .8));
      if (rain || sand) {
        const exposure = rain ? .016 : .022;
        const width = rain ? .95 + p.size * .54 : .55 + p.size * .44;
        ctx.beginPath();
        ctx.moveTo(p.x - vx * exposure, p.y - vy * exposure);
        ctx.lineTo(p.x, p.y);
        if (rain) {
          // A narrow blue rim keeps bright drops legible against daylight.
          ctx.strokeStyle = 'rgba(24,73,120,.35)';
          ctx.lineWidth = width + 1.35;
          ctx.stroke();
        }
        ctx.strokeStyle = rain ? '#f5fcff' : '#f6d692';
        ctx.lineWidth = width;
        ctx.stroke();
      } else {
        ctx.fillStyle = ash ? (p.ember ? '#ffae4d' : '#574945') : '#f5fcff';
        ctx.fillRect(Math.round(p.x), Math.round(p.y), Math.ceil(p.size), Math.ceil(p.size));
      }
    }
    drawImpacts(ctx, field, dt, camera, surface, intensity);
    ctx.restore();
  }

  G.precipitation = { draw };
})();
