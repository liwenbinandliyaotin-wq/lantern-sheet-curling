// Stone physics: ice friction, rotation curl that grows as a stone slows,
// sweeping that cuts drag and straightens the line, and elastic collisions.
import { PHYSICS, SHEET, STONE_RADIUS, clamp } from './config.js';

let nextStoneId = 1;

export function createStone(team, x, y) {
  return {
    id: nextStoneId++,
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    spin: 0, // -1 curls up-sheet (toward top), +1 curls down-sheet
    angle: 0, // handle rotation, purely visual
    moving: false,
    delivered: false, // true for the stone just thrown this turn
    touchedStone: false,
    removed: false,
    trail: [], // recent positions, drawn as the brush/ice trail
  };
}

export function launchStone(stone, angle, power, spin) {
  stone.vx = Math.cos(angle) * power;
  stone.vy = Math.sin(angle) * power;
  stone.spin = clamp(spin, -1, 1);
  stone.moving = true;
  stone.delivered = true;
  stone.touchedStone = false;
  stone.trail = [{ x: stone.x, y: stone.y, swept: false }];
  return stone;
}

export const stoneSpeed = (stone) => Math.hypot(stone.vx, stone.vy);
export const anyMoving = (stones) => stones.some((s) => !s.removed && s.moving);

// Advance every live stone by dt seconds. `sweeping` applies to the delivered
// stone while the player (or AI) brushes in front of it. Returns events:
// { type: 'hit', a, b, force } and { type: 'stopped', stone }.
export function stepPhysics(stones, dt, { sweeping = false } = {}) {
  const events = [];
  const live = stones.filter((s) => !s.removed);

  for (const stone of live) {
    if (!stone.moving) continue;
    const speed = stoneSpeed(stone);
    if (speed <= PHYSICS.stopSpeed) {
      stone.vx = 0;
      stone.vy = 0;
      stone.moving = false;
      events.push({ type: 'stopped', stone });
      continue;
    }

    const swept = sweeping && stone.delivered;
    const friction = PHYSICS.friction * (swept ? PHYSICS.sweptFrictionFactor : 1);

    // Curl: lateral acceleration perpendicular to travel. It is gentle at
    // release speed and bites harder as the stone slows, like real ice.
    const curlScale = clamp(1.15 - speed / 460, 0.18, 1);
    const curl = stone.spin * PHYSICS.curlAccel * curlScale
      * (swept ? PHYSICS.sweptCurlFactor : 1);
    const px = -stone.vy / speed; // perpendicular unit vector
    const py = stone.vx / speed;
    stone.vx += px * curl * dt;
    stone.vy += py * curl * dt;

    // Friction opposes motion and never reverses the stone.
    const newSpeed = Math.max(0, stoneSpeed(stone) - friction * dt);
    if (newSpeed <= PHYSICS.stopSpeed) {
      stone.vx = 0;
      stone.vy = 0;
      stone.moving = false;
      events.push({ type: 'stopped', stone });
    } else {
      const scale = newSpeed / stoneSpeed(stone);
      stone.vx *= scale;
      stone.vy *= scale;
    }

    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
    stone.angle += stone.spin * dt * 1.6;
    if (stone.delivered) {
      stone.trail.push({ x: stone.x, y: stone.y, swept });
      if (stone.trail.length > 420) stone.trail.shift();
    }
  }

  // Stone-on-stone collisions: equal masses, near-elastic. The component of
  // velocity along the line of centres is exchanged (scaled by restitution),
  // which is what makes take-outs and raises behave believably.
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i];
      const b = live[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = STONE_RADIUS * 2;
      if (dist === 0 || dist >= minDist) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      // Separate overlapping stones so they never stick together.
      const overlap = (minDist - dist) / 2;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;

      const relAlongNormal = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (relAlongNormal <= 0) continue; // already moving apart
      const impulse = ((1 + PHYSICS.restitution) / 2) * relAlongNormal;
      a.vx -= impulse * nx;
      a.vy -= impulse * ny;
      b.vx += impulse * nx;
      b.vy += impulse * ny;
      a.moving = stoneSpeed(a) > PHYSICS.stopSpeed;
      b.moving = stoneSpeed(b) > PHYSICS.stopSpeed;
      // A struck stone picks up a little rotation from the contact.
      b.spin = clamp(b.spin + (a.spin - b.spin) * 0.35, -1, 1);
      if (a.delivered) a.touchedStone = true;
      if (b.delivered) b.touchedStone = true;
      events.push({ type: 'hit', a, b, force: relAlongNormal });
    }
  }

  return events;
}

// A stone is out of play when it has fully crossed a side line or the back
// line, or slid back behind the hack end of the sheet.
export function isOutOfPlay(stone) {
  return (
    stone.x - STONE_RADIUS > SHEET.backX
    || stone.y + STONE_RADIUS < SHEET.top + 6
    || stone.y - STONE_RADIUS > SHEET.bottom - 6
    || stone.x + STONE_RADIUS < SHEET.left
  );
}

// The delivered stone must cross the hog line (or touch a stone in play);
// stopping short of it removes the stone, as in the real game.
export function failedHogLine(stone) {
  return stone.delivered && !stone.touchedStone && stone.x + STONE_RADIUS < SHEET.hogX;
}

export function removeOutOfPlay(stones) {
  const removed = [];
  for (const stone of stones) {
    if (!stone.removed && !stone.moving && (isOutOfPlay(stone) || failedHogLine(stone))) {
      stone.removed = true;
      removed.push(stone);
    }
  }
  return removed;
}

// Simulate a throw on a throwaway copy to draw the aiming guide. The guide
// stops at the first contact so it reads as "line", not a promise.
export function predictPath(x, y, angle, power, spin, others = []) {
  const ghost = createStone('ember', x, y);
  launchStone(ghost, angle, power, spin);
  const copies = others
    .filter((s) => !s.removed)
    .map((s) => ({ ...createStone(s.team, s.x, s.y), trail: [] }));
  const points = [{ x, y }];
  for (let i = 0; i < 900 && ghost.moving; i++) {
    const events = stepPhysics([ghost, ...copies], 1 / 60);
    if (i % 4 === 0) points.push({ x: ghost.x, y: ghost.y });
    if (events.some((e) => e.type === 'hit')) break;
    if (isOutOfPlay(ghost)) break;
  }
  points.push({ x: ghost.x, y: ghost.y });
  return points;
}

// Speed needed to slide `distance` px and stop there on unswept ice.
export function drawSpeedFor(distance) {
  return Math.sqrt(2 * PHYSICS.friction * Math.max(0, distance));
}
