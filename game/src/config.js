// Lantern Sheet — Ember & Tide Curling: shared sheet geometry and tuning.
// The sheet runs left (hack) to right (house) so the whole playing surface,
// both teams' stones and the scoreboard fit one 1280x800 top-down view.

export const VIEW = { width: 1280, height: 800 };

export const SHEET = {
  left: 64,
  right: 1216,
  top: 128,
  bottom: 642,
  centerY: 385,
  hackX: 168,
  hogX: 700,
  teeX: 1032,
  backX: 1188,
  houseX: 1032,
  houseY: 385,
  houseRadii: [152, 104, 58, 24],
};

export const STONE_RADIUS = 19;
export const STONES_PER_END = 6; // six per team keeps an end brisk
export const ENDS_IN_MATCH = 4;

export const TEAMS = {
  ember: {
    id: 'ember',
    name: 'EMBER',
    short: 'You',
    stone: '#f26d21',
    stoneDark: '#9c3d08',
    stoneLight: '#ffb37a',
    handle: '#7a2d05',
    ink: '#fff3e6',
  },
  tide: {
    id: 'tide',
    name: 'TIDE',
    short: 'Rival',
    stone: '#0e9bb5',
    stoneDark: '#075a6e',
    stoneLight: '#8fe3f2',
    handle: '#063f4e',
    ink: '#e6fbff',
  },
};

export const otherTeam = (team) => (team === 'ember' ? 'tide' : 'ember');

// Physics tuning, in pixels and seconds. A draw to the button needs roughly
// 310 px/s; a firm take-out is 430+ px/s.
export const PHYSICS = {
  friction: 56, // px/s^2 of deceleration on unswept ice
  sweptFrictionFactor: 0.36, // sweeping melts a film: far less drag
  sweptCurlFactor: 0.22, // sweeping also holds the stone straighter
  curlAccel: 17, // peak lateral acceleration from rotation, px/s^2
  stopSpeed: 4, // below this a stone is considered at rest
  restitution: 0.94, // stone-on-stone bounciness (nearly elastic)
  maxSpeed: 520,
};

export const THROW = {
  minPower: 170,
  maxPower: 500,
  defaultPower: 322, // a shade firm: sweeping can only add distance
  maxAim: 0.16, // radians either side of straight down the sheet
};

// Small deterministic RNG so screenshot scenes and AI error are reproducible.
export function makeRng(seed = 1) {
  let state = (seed >>> 0) || 1;
  return function rng() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
export const lerp = (a, b, t) => a + (b - a) * t;
