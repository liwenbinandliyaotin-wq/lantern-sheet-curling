// Deterministic screenshot scenes (?shot=start|play|end&seed=1). Each one
// stages a real match state — stones placed through the match API, throws
// simulated with the real physics — then freezes it for the camera.
import { SHEET } from './config.js';
import { launchStone } from './physics.js';

function seedHouse(match) {
  // A believable mid-end house: both teams counting-distance, one guard.
  match.placeStone('ember', SHEET.houseX - 18, SHEET.houseY - 34);
  match.placeStone('tide', SHEET.houseX + 44, SHEET.houseY + 30);
  match.placeStone('ember', SHEET.houseX - 96, SHEET.houseY + 62);
  match.placeStone('tide', SHEET.houseX + 8, SHEET.houseY - 104);
  match.placeStone('tide', SHEET.houseX - 238, SHEET.houseY - 18); // guard
  match.placeStone('ember', SHEET.houseX + 112, SHEET.houseY - 58);
}

// Run the real simulation forward in fixed steps, sweeping, so the brush
// trail and particles in the shot are the game's own.
function simulate(game, seconds, { sweep = true, sweepSeconds = Infinity } = {}) {
  const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) {
    game.match.sweeping = sweep && t < sweepSeconds;
    game.stepSimulation(dt);
    if (game.match.phase !== 'sliding') break;
  }
}

export function stageShot(game, name, seed = 1) {
  const m = game.match;
  m.resetMatch();
  game.particles = [];
  game.lastTrail = [];

  if (name === 'start') {
    // Title over a live sheet: end 2, hammer with Ember, stones in the
    // house and a swept brush trail curving in from the hog line.
    m.endNumber = 2;
    m.endScores = [{ ember: 2, tide: 0 }];
    m.total = { ember: 2, tide: 0 };
    m.hammer = 'ember';
    seedHouse(m);
    m.thrown = { ember: 3, tide: 3 };
    m.currentTeam = 'tide';
    m.phase = 'sliding';
    const stone = m.placeStone('ember', SHEET.hackX + 40, SHEET.centerY + 6);
    m.thrown.ember += 1;
    m.activeStone = stone;
    // Throw it for real and let it come to rest near the house, then keep
    // its trail on the ice behind the title.
    launchStone(stone, 0.055, 296, -1);
    simulate(game, 14, { sweep: true, sweepSeconds: 1.6 });
    game.lastTrail = stone.trail;
    m.phase = 'title';
    game.message = 'End 2 — Ember has the hammer.';
    return;
  }

  if (name === 'play') {
    // Mid-end action: an Ember draw sliding with sweepers out, brush trail
    // behind it, house already holding stones from both teams.
    m.endNumber = 2;
    m.endScores = [{ ember: 2, tide: 1 }];
    m.total = { ember: 2, tide: 1 };
    m.hammer = 'tide';
    seedHouse(m);
    m.thrown = { ember: 3, tide: 4 };
    m.currentTeam = 'ember';
    m.phase = 'aim';
    game.power = 330;
    game.spin = 1;
    game.aimAngle = -0.04;
    game.throwPlayerStone();
    simulate(game, 1.72, { sweep: true }); // just past the hog line, sweepers out
    game.match.sweeping = true;
    game.spawnBrushParticles(26);
    game.message = 'Ember draws — sweep to hold the line!';
    return;
  }

  if (name === 'end') {
    // End-complete scoring moment: full house, scoreboard with end scores,
    // hammer marker moving to Tide for the next end.
    m.endNumber = 3;
    m.endScores = [{ ember: 2, tide: 0 }, { ember: 0, tide: 1 }];
    m.total = { ember: 2, tide: 1 };
    m.hammer = 'ember';
    seedHouse(m);
    m.placeStone('ember', SHEET.houseX - 52, SHEET.houseY + 8);
    m.placeStone('tide', SHEET.houseX + 70, SHEET.houseY - 70);
    m.placeStone('ember', SHEET.houseX + 26, SHEET.houseY + 92);
    m.thrown = { ember: 6, tide: 6 };
    m.finishEnd();
    game.message = m.message;
    game.lastTrail = [
      { x: SHEET.hogX + 30, y: SHEET.centerY + 44, swept: true },
      { x: SHEET.houseX - 260, y: SHEET.centerY + 30, swept: true },
      { x: SHEET.houseX - 150, y: SHEET.centerY + 16, swept: true },
      { x: SHEET.houseX - 70, y: SHEET.centerY + 10, swept: false },
    ];
    return;
  }
}
