// Node tests for the pure game logic: physics, scoring, hammer, removal.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHEET, STONE_RADIUS } from '../game/src/config.js';
import {
  createStone, isOutOfPlay, launchStone, removeOutOfPlay, stepPhysics, stoneSpeed,
} from '../game/src/physics.js';
import { CurlingMatch } from '../game/src/match.js';

function runUntilRest(stones, { sweeping = false, seconds = 30 } = {}) {
  const dt = 1 / 120;
  for (let t = 0; t < seconds; t += dt) {
    stepPhysics(stones, dt, { sweeping });
    if (stones.every((s) => !s.moving)) break;
  }
}

test('friction stops a draw near the house', () => {
  const stone = createStone('ember', SHEET.hackX, SHEET.centerY);
  launchStone(stone, 0, 318, 0);
  runUntilRest([stone]);
  assert.equal(stone.moving, false);
  assert.ok(Math.abs(stone.x - SHEET.houseX) < 90, `stopped at ${stone.x}`);
});

test('sweeping carries a stone farther than unswept ice', () => {
  const plain = createStone('ember', SHEET.hackX, SHEET.centerY);
  launchStone(plain, 0, 290, 0);
  runUntilRest([plain]);
  const swept = createStone('ember', SHEET.hackX, SHEET.centerY);
  launchStone(swept, 0, 290, 0);
  runUntilRest([swept], { sweeping: true });
  assert.ok(swept.x > plain.x + 120, `${swept.x} vs ${plain.x}`);
});

test('curl bends the stone toward its spin side, more as it slows', () => {
  const down = createStone('ember', SHEET.hackX, SHEET.centerY);
  launchStone(down, 0, 318, 1);
  runUntilRest([down]);
  const up = createStone('ember', SHEET.hackX, SHEET.centerY);
  launchStone(up, 0, 318, -1);
  runUntilRest([up]);
  assert.ok(down.y > SHEET.centerY + 25, `down-curl y=${down.y}`);
  assert.ok(up.y < SHEET.centerY - 25, `up-curl y=${up.y}`);
});

test('collision transfers momentum: take-out moves the target stone', () => {
  const target = createStone('tide', SHEET.houseX, SHEET.centerY);
  const shooter = createStone('ember', SHEET.houseX - 320, SHEET.centerY);
  launchStone(shooter, 0, 430, 0);
  const before = target.x;
  runUntilRest([shooter, target]);
  assert.ok(target.x > before + 60, `target moved to ${target.x}`);
  assert.ok(Math.abs(shooter.y - SHEET.centerY) < 30, 'shooter stays roughly on line');
});

test('head-on collision conserves momentum direction', () => {
  const a = createStone('ember', 400, SHEET.centerY);
  const b = createStone('tide', 400 + STONE_RADIUS * 2 + 2, SHEET.centerY);
  launchStone(a, 0, 200, 0);
  for (let i = 0; i < 12 && b.vx === 0; i++) stepPhysics([a, b], 1 / 240);
  assert.ok(b.vx > 120, `struck stone vx=${b.vx}`);
  assert.ok(stoneSpeed(a) < 80, `shooter slowed to ${stoneSpeed(a)}`);
});

test('scoring counts only stones closer than the rival best', () => {
  const m = new CurlingMatch();
  m.placeStone('ember', SHEET.houseX + 10, SHEET.centerY);
  m.placeStone('ember', SHEET.houseX - 40, SHEET.centerY + 20);
  m.placeStone('tide', SHEET.houseX + 80, SHEET.centerY);
  m.placeStone('ember', SHEET.houseX - 130, SHEET.centerY); // farther than tide best
  const result = m.scoreEnd();
  assert.equal(result.shotTeam, 'ember');
  assert.equal(result.ember, 2);
  assert.equal(result.tide, 0);
});

test('blank end when the house is empty', () => {
  const m = new CurlingMatch();
  m.placeStone('ember', SHEET.hogX + 80, SHEET.centerY); // guard only
  const result = m.scoreEnd();
  assert.equal(result.shotTeam, null);
  assert.equal(result.ember + result.tide, 0);
});

test('hammer passes to the team that did not score, stays on a blank', () => {
  const m = new CurlingMatch();
  m.hammer = 'ember';
  m.placeStone('ember', SHEET.houseX, SHEET.centerY);
  m.finishEnd();
  assert.equal(m.hammer, 'tide');
  const blank = new CurlingMatch();
  blank.hammer = 'tide';
  blank.finishEnd();
  assert.equal(blank.hammer, 'tide');
});

test('out-of-play and hog-line stones are removed', () => {
  const past = createStone('tide', SHEET.backX + STONE_RADIUS + 5, SHEET.centerY);
  const side = createStone('ember', SHEET.houseX, SHEET.top - STONE_RADIUS - 2);
  const short = createStone('ember', SHEET.hogX - 120, SHEET.centerY);
  short.delivered = true;
  const guard = createStone('tide', SHEET.hogX + 90, SHEET.centerY);
  assert.ok(isOutOfPlay(past) && isOutOfPlay(side));
  const removed = removeOutOfPlay([past, side, short, guard]);
  assert.equal(removed.length, 3);
  assert.equal(guard.removed, false);
});

test('turn order alternates and non-hammer throws first', () => {
  const m = new CurlingMatch();
  m.hammer = 'ember';
  m.startEnd();
  assert.equal(m.currentTeam, 'tide');
  m.throwStone(0, 320, 1);
  runUntilRest(m.stones);
  m.settleThrow();
  assert.equal(m.currentTeam, 'ember');
  assert.equal(m.thrown.tide, 1);
});

test('AI chooses a legal throw', () => {
  const m = new CurlingMatch({ seed: 3 });
  m.placeStone('ember', SHEET.houseX, SHEET.centerY);
  const choice = m.chooseAiThrow();
  assert.ok(choice.power >= 170 && choice.power <= 500);
  assert.ok(Math.abs(choice.angle) < 0.2);
  assert.ok(choice.label.length > 0);
});
