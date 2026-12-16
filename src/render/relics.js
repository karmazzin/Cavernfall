(() => {
  const Game = window.MC2D;
  const tau = Math.PI * 2;
  Game.drawRelics = (ctx, state, camera, view, time) => {
    const { aim, trail, combo } = state.relics;
    const p = state.player;
    ctx.save();
    if (aim) {
      const x = p.x + p.w/2 - camera.x, y = p.y + p.h/2 - camera.y;
      const glow = ctx.createRadialGradient(x, y, 18, x, y, view.width * 0.6);
      glow.addColorStop(0, '#ffb73314');
      glow.addColorStop(1, '#e44b0077');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, view.width, view.height);
      ctx.strokeStyle = '#ffcb63';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 21, -tau/4, -tau/4 + tau*aim.left/3);
      ctx.stroke();
      for (let i=0; i<8; i++) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(i*tau/8);
        ctx.fillStyle = '#fff2ac';
        for (let j=-3; j<=3; j++) ctx.fillRect(30-Math.abs(j), j, 3, 1);
        ctx.restore();
      }
    }
    ctx.translate(-camera.x, -camera.y);
    if (trail) {
      ctx.globalAlpha = Math.min(1, trail.left*2);
      const points = trail.points;
      for (let i=1; i<points.length; i++) {
        const a = points[i-1], b = points[i];
        const steps = Math.ceil(Math.hypot(a.x-b.x, a.y-b.y)/4);
        for (let j=0; j<steps; j++) {
          const x = Math.round(a.x+(b.x-a.x)*j/steps);
          const y = Math.round(a.y+(b.y-a.y)*j/steps)+6;
          const h = 9+Math.round(6*Math.sin(x*3+y*2+time*19));
          ctx.fillStyle = '#ef491b';
          ctx.fillRect(x-2,y-h,5,h);
          ctx.fillStyle = '#ffcf52';
          ctx.fillRect(x-1,y-h/2,3,h/2);
          ctx.fillRect(x+1,y-h-5,2,2);
        }
      }
      ctx.globalAlpha = 1;
    }
    if (combo) {
      ctx.translate(combo.x, combo.y);
      ctx.rotate(combo.angle);
      const head = combo.length * combo.age / combo.duration;
      const tail = Math.max(0, head - 6*Game.constants.TILE);
      ctx.lineCap = 'round';
      combo.colors.forEach((color, i) => {
        ctx.beginPath();
        for (let j = 0; j <= 40; j++) {
          const x = tail + (head-tail)*j/40;
          const spread = Math.min(1, x/12, (combo.length-x)/18);
          const y = spread*((i-1.5)*5 + 2.5*Math.sin(x/8-combo.age*18));
          if (j === 0) ctx.moveTo(x,y);
          else ctx.lineTo(x,y);
        }
        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = 7;
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.lineWidth = 3;
        ctx.stroke();
      });
    }
    ctx.restore();
  };
})();
