// Keyboard and mouse: aim with the pointer, weight with ↑↓ / wheel,
// curl with ←→, throw with SPACE/click, sweep by holding SPACE, S or mouse.
import { SHEET, THROW, clamp } from './config.js';

export function attachInput(canvas, game) {
  const toGame = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  canvas.addEventListener('pointermove', (event) => {
    const p = toGame(event);
    game.pointer = p;
    if (game.match.phase === 'aim') {
      const dx = Math.max(60, p.x - SHEET.hackX);
      game.aimAngle = clamp(Math.atan2(p.y - SHEET.centerY, dx), -THROW.maxAim, THROW.maxAim);
      game.refreshAimPath();
    }
  });

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    game.audio.ensure();
    game.pointerDown = true;
    game.primaryAction();
  });
  window.addEventListener('pointerup', () => { game.pointerDown = false; });

  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    if (game.match.phase === 'aim') {
      game.power = clamp(game.power - Math.sign(event.deltaY) * 7, THROW.minPower, THROW.maxPower);
      game.refreshAimPath();
    }
  }, { passive: false });

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
    game.audio.ensure();
    game.keys.add(key);
    if (event.repeat) return;

    if (key === 'h') game.showHelp = !game.showHelp;
    if (key === 'm') game.audio.toggleMute();
    if (key === 'r' && game.match.phase !== 'title') game.restartMatch();
    if (key === 'enter') game.primaryAction();
    if (key === ' ') game.primaryAction();

    if (game.match.phase === 'aim') {
      if (key === 'arrowup') game.power = clamp(game.power + 6, THROW.minPower, THROW.maxPower);
      if (key === 'arrowdown') game.power = clamp(game.power - 6, THROW.minPower, THROW.maxPower);
      if (key === 'arrowleft') game.spin = clamp(game.spin - 0.5, -1, 1);
      if (key === 'arrowright') game.spin = clamp(game.spin + 0.5, -1, 1);
      if (key === 'a') game.aimAngle = clamp(game.aimAngle - 0.004, -THROW.maxAim, THROW.maxAim);
      if (key === 'd') game.aimAngle = clamp(game.aimAngle + 0.004, -THROW.maxAim, THROW.maxAim);
      game.refreshAimPath();
    }
  });
  window.addEventListener('keyup', (event) => {
    game.keys.delete(event.key.toLowerCase());
  });
}

// Sweeping is a hold, checked every frame: SPACE, S, or the mouse button —
// but only once the throw itself has been released, so the throwing press
// does not sweep by accident.
export function isSweepHeld(game) {
  return game.sweepArmed && (game.keys.has(' ') || game.keys.has('s') || game.pointerDown);
}
