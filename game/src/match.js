// Match rules: ends, hammer, turn order, scoring, and the rival's choices.
// Pure logic with no canvas access, so node:test can cover it directly.
import {
  ENDS_IN_MATCH, SHEET, STONES_PER_END, STONE_RADIUS, THROW,
  clamp, makeRng, otherTeam,
} from './config.js';
import {
  anyMoving, createStone, drawSpeedFor, launchStone, removeOutOfPlay, stepPhysics,
} from './physics.js';

export class CurlingMatch {
  constructor({ seed = 7 } = {}) {
    this.rng = makeRng(seed);
    this.resetMatch();
  }

  resetMatch() {
    this.endNumber = 1;
    this.hammer = 'ember'; // the player throws last in the first end
    this.endScores = []; // [{ ember, tide }] per finished end
    this.total = { ember: 0, tide: 0 };
    this.phase = 'title'; // title | aim | sliding | ai-thinking | end-done | match-done
    this.message = '';
    this.lastEndResult = null;
    this.startEnd();
  }

  startEnd() {
    this.stones = [];
    this.thrown = { ember: 0, tide: 0 };
    this.currentTeam = otherTeam(this.hammer); // non-hammer throws first
    this.activeStone = null;
    this.sweeping = false;
  }

  get stonesLeft() {
    return {
      ember: STONES_PER_END - this.thrown.ember,
      tide: STONES_PER_END - this.thrown.tide,
    };
  }

  get endFinished() {
    return this.thrown.ember >= STONES_PER_END && this.thrown.tide >= STONES_PER_END;
  }

  // Place a resting stone directly (screenshot staging and tests).
  placeStone(team, x, y) {
    const stone = createStone(team, x, y);
    this.stones.push(stone);
    return stone;
  }

  // Throw the current team's next stone from the hack.
  throwStone(angle, power, spin) {
    const team = this.currentTeam;
    const stone = createStone(team, SHEET.hackX, SHEET.centerY);
    this.stones.push(stone);
    launchStone(stone, angle, clamp(power, THROW.minPower, THROW.maxPower), spin);
    this.thrown[team] += 1;
    this.activeStone = stone;
    this.phase = 'sliding';
    return stone;
  }

  // Step the simulation; returns physics events for sound/particles.
  step(dt) {
    const events = stepPhysics(this.stones, dt, { sweeping: this.sweeping });
    if (this.phase === 'sliding' && !anyMoving(this.stones)) {
      this.settleThrow();
    }
    return events;
  }

  // All stones rest: clear out-of-play stones and hand the turn over,
  // or close the end when both teams have thrown their six.
  settleThrow() {
    const removed = removeOutOfPlay(this.stones);
    if (this.activeStone) this.activeStone.delivered = false;
    this.activeStone = null;
    this.sweeping = false;
    if (removed.length) {
      this.message = removed.some((s) => s.x + STONE_RADIUS < SHEET.hogX)
        ? 'Short of the hog line — stone removed.'
        : 'Stone out of play — removed.';
    }
    if (this.endFinished) {
      this.finishEnd();
      return;
    }
    this.currentTeam = otherTeam(this.currentTeam);
    this.phase = this.currentTeam === 'ember' ? 'aim' : 'ai-thinking';
  }

  // Scoring: only the team with the stone closest to the button scores,
  // one point per stone closer than the rival's best. No stones in the
  // house (or an exact tie for shot) is a blank end.
  scoreEnd(stones = this.stones) {
    const inHouse = stones
      .filter((s) => !s.removed)
      .map((s) => ({ stone: s, dist: Math.hypot(s.x - SHEET.houseX, s.y - SHEET.houseY) }))
      .filter((entry) => entry.dist - STONE_RADIUS <= SHEET.houseRadii[0])
      .sort((a, b) => a.dist - b.dist);
    if (!inHouse.length) return { ember: 0, tide: 0, shotTeam: null, counting: [] };
    const shotTeam = inHouse[0].stone.team;
    const rivalBest = inHouse.find((e) => e.stone.team !== shotTeam);
    if (rivalBest && Math.abs(rivalBest.dist - inHouse[0].dist) < 0.5) {
      return { ember: 0, tide: 0, shotTeam: null, counting: [] };
    }
    const limit = rivalBest ? rivalBest.dist : Infinity;
    const counting = inHouse.filter((e) => e.stone.team === shotTeam && e.dist < limit);
    const result = { ember: 0, tide: 0, shotTeam, counting: counting.map((e) => e.stone) };
    result[shotTeam] = counting.length;
    return result;
  }

  // Live "who is counting right now" for the HUD during an end.
  liveCount() {
    return this.scoreEnd();
  }

  finishEnd() {
    const result = this.scoreEnd();
    this.lastEndResult = result;
    this.endScores.push({ ember: result.ember, tide: result.tide });
    this.total.ember += result.ember;
    this.total.tide += result.tide;
    // Hammer passes to the team that did not score; a blank end keeps it.
    if (result.shotTeam) this.hammer = otherTeam(result.shotTeam);
    this.phase = this.endNumber >= ENDS_IN_MATCH ? 'match-done' : 'end-done';
    this.message = result.shotTeam
      ? `${result.shotTeam === 'ember' ? 'Ember' : 'Tide'} scores ${result[result.shotTeam]}.`
      : 'Blank end — no score, hammer stays.';
    return result;
  }

  nextEnd() {
    if (this.endNumber >= ENDS_IN_MATCH) return false;
    this.endNumber += 1;
    this.startEnd();
    this.phase = this.currentTeam === 'ember' ? 'aim' : 'ai-thinking';
    this.message = `End ${this.endNumber} — ${this.hammer === 'ember' ? 'Ember' : 'Tide'} has hammer.`;
    return true;
  }

  matchWinner() {
    if (this.total.ember === this.total.tide) return null;
    return this.total.ember > this.total.tide ? 'ember' : 'tide';
  }

  // ---- Rival AI -------------------------------------------------------
  // The tide skip reads the house: take out the shot stone when the player
  // is counting, draw behind cover when ahead, otherwise draw to the button
  // or lay a guard. Every choice carries human-sized error.
  chooseAiThrow() {
    const live = this.stones.filter((s) => !s.removed);
    const count = this.scoreEnd();
    const myLast = this.thrown.tide === STONES_PER_END - 1;
    const err = () => (this.rng() + this.rng() - 1); // roughly bell-shaped -1..1
    const spin = this.rng() < 0.5 ? -1 : 1;

    const aimAt = (tx, ty, extraSpeed = 0) => {
      const dx = tx - SHEET.hackX;
      const dy = ty - SHEET.centerY;
      const dist = Math.hypot(dx, dy);
      // Aim off-line against the curl so the stone bends back to target.
      const curlDrift = 46 * spin;
      const angle = Math.atan2(dy - curlDrift, dx) + err() * 0.006;
      const power = clamp(drawSpeedFor(dist) + extraSpeed + err() * 8, THROW.minPower, THROW.maxPower);
      return { angle, power, spin, label: '' };
    };

    // Player is counting and the shot stone is hittable: take it out.
    if (count.shotTeam === 'ember' && count.counting.length) {
      const target = count.counting[0];
      const guardInWay = live.some((s) => s !== target
        && s.x > SHEET.hogX && s.x < target.x - 60
        && Math.abs(s.y - (SHEET.centerY + (target.y - SHEET.centerY) * ((s.x - SHEET.hackX) / (target.x - SHEET.hackX)))) < 34);
      if (!guardInWay && (myLast || count.counting.length >= 2 || this.rng() < 0.65)) {
        const shot = aimAt(target.x, target.y, 118);
        shot.label = 'Tide calls the take-out.';
        return shot;
      }
    }

    // Tide counting with a guard already up: draw in behind it.
    const myGuard = live.find((s) => s.team === 'tide' && s.x > SHEET.hogX && s.x < SHEET.houseX - 170);
    if (count.shotTeam === 'tide' && myGuard && !myLast) {
      const shot = aimAt(SHEET.houseX - 30, SHEET.houseY + (myGuard.y - SHEET.centerY) * 0.5, -4);
      shot.label = 'Tide draws behind the guard.';
      return shot;
    }

    // Early in the end with an empty house: sometimes lay a centre guard.
    const houseEmpty = !live.some((s) => Math.hypot(s.x - SHEET.houseX, s.y - SHEET.houseY) < SHEET.houseRadii[0]);
    if (houseEmpty && this.thrown.tide < 2 && this.rng() < 0.4) {
      const shot = aimAt(SHEET.houseX - 235, SHEET.centerY + err() * 26, 0);
      shot.label = 'Tide lays a guard.';
      return shot;
    }

    // Default: draw to the button, shaded to the open side.
    const shade = count.counting.length && count.shotTeam === 'tide' ? 52 : 14;
    const shot = aimAt(SHEET.houseX + err() * 18, SHEET.houseY + (this.rng() < 0.5 ? -shade : shade), 2);
    shot.label = 'Tide draws to the house.';
    return shot;
  }
}
