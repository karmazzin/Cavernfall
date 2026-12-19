(() => {
  const Game = window.MC2D;
  const { DAY, SUNSET, NIGHT, SUNRISE, CYCLE } = Game.constants;

  function phaseInfo(state) {
    if (Game.horror?.isWorld(state)) return { phase: 'night', darkness: 0.55 };
    const t = state.cycleTime % CYCLE;
    if (t < DAY) return { phase: 'day', darkness: 0 };
    if (t < DAY + SUNSET) return { phase: 'sunset', darkness: ((t - DAY) / SUNSET) * 0.55 };
    if (t < DAY + SUNSET + NIGHT) return { phase: 'night', darkness: 0.55 };

    return {
      phase: 'sunrise',
      darkness: 0.55 - (((t - DAY - SUNSET - NIGHT) / SUNRISE) * 0.55),
    };
  }

  function updateNightVision(player, dt) {
    if (player.nightVisionTimer > 0) player.nightVisionTimer = Math.max(0, player.nightVisionTimer - dt);
  }

  function darknessForPlayer(player, phase, caveDarkness) {
    return player.nightVisionTimer > 0 ? 0 : Math.max(phase.darkness, caveDarkness);
  }

  Game.dayCycle = { phaseInfo, updateNightVision, darknessForPlayer };
})();
