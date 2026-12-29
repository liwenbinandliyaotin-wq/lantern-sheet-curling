// Lantern Sheet — Ember & Tide Curling: game orchestration. Owns the
// frame loop, turn flow between the player and the rival skip, brush
// particles, and the status/controls lines the HUD renders.
import { SHEET, THROW, clamp } from './config.js';
import { predictPath, stoneSpeed } from './physics.js';
import { CurlingMatch } from './match.js';
import { CurlingAudio } from './audio.js';
import { drawGame } from './render.js';
import { attachInput, isSweepHeld } from './input.js';
import { stageShot } from './shots.js';

export class CurlingGame {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.match = new CurlingMatch({ seed: 11 });
    this.audio = new CurlingAudio();
    this.keys = new Set();
    this.pointer = { x: SHEET.houseX, y: SHEET.centerY };
    this.pointerDown = false;
    this.sweepArmed = false;
    this.showHelp = false;
    this.particles = [];
    this.lastTrail = [];
    this.aimAngle = -0.03;
    this.power = THROW.defaultPower;
    this.spin = 1;
    this.aimPath = [];
    this.message = 'Welcome to the lantern sheet — Ember throws first match.';
    this.aiTimer = 0;
    this.sweepSoundTimer = 0;
    this.frozen = false; // screenshot scenes freeze after staging
    this.refreshAimPath();
  }

  refreshAimPath() {
    this.aimPath = predictPath(
      SHEET.hackX, SHEET.centerY, this.aimAngle, this.power, this.spin, this.match.stones,
    );
  }

  startMatch() {
    this.match.resetMatch();
    this.particles = [];
    this.lastTrail = [];
    this.beginTurn();
    this.audio.click();
  }

  restartMatch() {
    this.startMatch();
    this.message = 'New match — Ember throws with hammer in end 1.';
  }

  beginTurn() {
    const m = this.match;
    if (m.currentTeam === 'ember') {
      m.phase = 'aim';
      this.message = m.thrown.ember === 5 && m.hammer === 'ember'
        ? 'Last stone — the hammer is yours. Make it count!'
        : 'Your stone, Ember. Aim, set weight and curl.';
      this.refreshAimPath();
    } else {
      m.phase = 'ai-thinking';
      this.aiTimer = 1.15;
      this.message = 'Tide skip is reading the house…';
    }
  }

  // One button does the obvious thing in every phase.
  primaryAction() {
    const phase = this.match.phase;
    if (phase === 'title') this.startMatch();
    else if (phase === 'aim') this.throwPlayerStone();
    else if (phase === 'end-done') {
      this.match.nextEnd();
      this.lastTrail = [];
      this.beginTurn();
    } else if (phase === 'match-done') this.startMatch();
  }

  throwPlayerStone() {
    const stone = this.match.throwStone(this.aimAngle, this.power, this.spin);
    this.sweepArmed = false; // the throwing press must release first
    this.message = 'Stone away — hold SPACE / S / mouse to sweep!';
    this.audio.release();
    return stone;
  }

  throwAiStone() {
    const choice = this.match.chooseAiThrow();
    this.message = choice.label;
    const stone = this.match.throwStone(choice.angle, choice.power, choice.spin);
    this.audio.release();
    return stone;
  }

  spawnBrushParticles(count = 3) {
    const stone = this.match.activeStone;
    if (!stone) return;
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: stone.x + 26 + (Math.random() - 0.5) * 46,
        y: stone.y + (Math.random() - 0.5) * 58,
        vx: -30 - Math.random() * 50,
        vy: (Math.random() - 0.5) * 70,
        r: 2 + Math.random() * 3.6,
        life: 0.55 + Math.random() * 0.5,
        colour: Math.random() < 0.5 ? '#ffb03a' : '#ffffff',
      });
    }
    if (this.particles.length > 260) this.particles.splice(0, this.particles.length - 260);
  }

  // One fixed simulation step; shared by the frame loop and shot staging.
  stepSimulation(dt) {
    const m = this.match;
    const wasPhase = m.phase;
    const events = m.step(dt);
    for (const event of events) {
      if (event.type === 'hit') this.audio.clack(event.force);
    }
    if (m.sweeping && m.activeStone && m.activeStone.moving) {
      this.spawnBrushParticles(2);
    }
    if (wasPhase === 'sliding' && m.phase !== 'sliding') {
      // Throw settled: keep the trail visible, then route the next turn.
      const last = [...m.stones].reverse().find((s) => s.trail.length > 2);
      if (last) this.lastTrail = last.trail;
      if (m.message) this.message = m.message;
      if (m.phase === 'end-done' || m.phase === 'match-done') {
        const result = m.lastEndResult;
        this.audio.score(Boolean(result && result.shotTeam === 'ember'));
      } else {
        this.beginTurn();
      }
    }
    // Particles drift and fade regardless of phase.
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt * 1.4;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    return events;
  }

  update(dt) {
    const m = this.match;
    if (m.phase === 'sliding') {
      if (!this.sweepArmed && !this.keys.has(' ') && !this.pointerDown) this.sweepArmed = true;
      const playerStone = m.activeStone && m.activeStone.team === 'ember';
      // The rival sweeps its own stones when they look light.
      const aiSweeps = !playerStone && m.activeStone
        && stoneSpeed(m.activeStone) < 190 && m.activeStone.x < SHEET.houseX - 60;
      m.sweeping = playerStone ? isSweepHeld(this) : aiSweeps;
      if (m.sweeping) {
        this.sweepSoundTimer -= dt;
        if (this.sweepSoundTimer <= 0) {
          this.audio.sweepTick();
          this.sweepSoundTimer = 0.09;
        }
      }
      this.audio.setRumble(m.activeStone ? stoneSpeed(m.activeStone) : 0, m.sweeping);
      // Sub-step so fast take-outs never tunnel through a stone.
      const steps = 3;
      for (let i = 0; i < steps; i++) this.stepSimulation(dt / steps);
    } else if (m.phase === 'ai-thinking') {
      this.audio.setRumble(0, false);
      this.aiTimer -= dt;
      if (this.aiTimer <= 0) this.throwAiStone();
    } else {
      this.audio.setRumble(0, false);
      this.stepSimulation(0); // keep particles fading on menus
    }
  }

  statusLine() {
    return this.message;
  }

  controlsLine() {
    const phase = this.match.phase;
    if (phase === 'aim') return 'Mouse aim · ↑↓ weight · ←→ curl · SPACE throw · H help · M mute';
    if (phase === 'sliding') return 'Hold SPACE / S / mouse to SWEEP — less friction, straighter line';
    if (phase === 'title') return 'ENTER or click to start · H for rules';
    if (phase === 'end-done') return 'ENTER or click for the next end';
    if (phase === 'match-done') return 'R or click for a new match';
    return 'Tide is thinking…';
  }

  frame(now) {
    if (!this.lastNow) this.lastNow = now;
    const dt = clamp((now - this.lastNow) / 1000, 0, 0.05);
    this.lastNow = now;
    if (!this.frozen) this.update(dt);
    drawGame(this.ctx, this, now / 1000);
    requestAnimationFrame((t) => this.frame(t));
  }
}

function boot() {
  const canvas = document.getElementById('game');
  const game = new CurlingGame(canvas);
  attachInput(canvas, game);
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot) {
    stageShot(game, shot, Number(params.get('seed') || 1));
    game.frozen = true;
  }
  window.__lanternSheet = game;
  requestAnimationFrame((t) => game.frame(t));
}

if (typeof document !== 'undefined') boot();
