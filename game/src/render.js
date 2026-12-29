// All drawing: the lantern-lit sheet from above, house rings, granite
// stones with handles, animated sweepers with a brush trail, and a HUD
// that always shows END, HAMMER and SCORE.
import {
  ENDS_IN_MATCH, SHEET, STONES_PER_END, STONE_RADIUS, TEAMS, VIEW, makeRng,
} from './config.js';

const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';

// Deterministic ice pebble speckle, generated once.
const pebbles = (() => {
  const rng = makeRng(4242);
  return Array.from({ length: 900 }, () => ({
    x: SHEET.left + rng() * (SHEET.right - SHEET.left),
    y: SHEET.top + rng() * (SHEET.bottom - SHEET.top),
    r: 0.8 + rng() * 1.9,
    a: 0.05 + rng() * 0.13,
  }));
})();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackdrop(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, '#0b2233');
  g.addColorStop(0.55, '#0e2f42');
  g.addColorStop(1, '#081a28');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Warm lantern glow pooling along both boards.
  for (let i = 0; i < 7; i++) {
    const x = 110 + i * 176;
    for (const y of [104, 668]) {
      const flicker = 0.9 + 0.1 * Math.sin(time * 2.1 + i * 1.7 + y);
      const glow = ctx.createRadialGradient(x, y, 2, x, y, 74 * flicker);
      glow.addColorStop(0, 'rgba(255,176,84,0.5)');
      glow.addColorStop(1, 'rgba(255,176,84,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, 74 * flicker, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd9a0';
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,190,110,0.75)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 8, y - 11, 16, 22);
    }
  }
}

function drawSheet(ctx) {
  // Boards, then ice.
  ctx.fillStyle = '#5a3a22';
  roundRect(ctx, SHEET.left - 14, SHEET.top - 14, SHEET.right - SHEET.left + 28, SHEET.bottom - SHEET.top + 28, 18);
  ctx.fill();
  const ice = ctx.createLinearGradient(SHEET.left, 0, SHEET.right, 0);
  ice.addColorStop(0, '#dceef5');
  ice.addColorStop(0.5, '#eef7fa');
  ice.addColorStop(1, '#d7e9f2');
  ctx.fillStyle = ice;
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 10);
  ctx.fill();

  ctx.save();
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 10);
  ctx.clip();
  // Mowing stripes along the sheet and the pebbled texture.
  for (let i = 0; i < 12; i++) {
    if (i % 2) continue;
    ctx.fillStyle = 'rgba(120,175,205,0.10)';
    ctx.fillRect(SHEET.left + i * 96, SHEET.top, 96, SHEET.bottom - SHEET.top);
  }
  ctx.fillStyle = '#ffffff';
  for (const p of pebbles) {
    ctx.globalAlpha = p.a;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // House rings: outer tide-blue, white, ember-red, button.
  const ringColours = ['#2e7fb8', '#f4fafc', '#d84a35', '#f4fafc'];
  SHEET.houseRadii.forEach((r, i) => {
    ctx.fillStyle = ringColours[i];
    ctx.beginPath();
    ctx.arc(SHEET.houseX, SHEET.houseY, r, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.strokeStyle = 'rgba(20,60,85,0.35)';
  ctx.lineWidth = 2;
  for (const r of SHEET.houseRadii) {
    ctx.beginPath();
    ctx.arc(SHEET.houseX, SHEET.houseY, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#17384d';
  ctx.beginPath();
  ctx.arc(SHEET.houseX, SHEET.houseY, 5, 0, Math.PI * 2);
  ctx.fill();

  // Lines: centre, tee, hog (red), back, side lines.
  ctx.strokeStyle = 'rgba(30,80,110,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SHEET.left, SHEET.centerY);
  ctx.lineTo(SHEET.right, SHEET.centerY);
  ctx.moveTo(SHEET.teeX, SHEET.top);
  ctx.lineTo(SHEET.teeX, SHEET.bottom);
  ctx.stroke();
  ctx.strokeStyle = '#c73e2c';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(SHEET.hogX, SHEET.top);
  ctx.lineTo(SHEET.hogX, SHEET.bottom);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(30,80,110,0.7)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(SHEET.backX, SHEET.top);
  ctx.lineTo(SHEET.backX, SHEET.bottom);
  ctx.stroke();
  // Hack footholds at the delivery end.
  ctx.fillStyle = '#8a5a33';
  for (const dy of [-26, 26]) {
    roundRect(ctx, SHEET.hackX - 26, SHEET.centerY + dy - 7, 34, 14, 5);
    ctx.fill();
  }
  ctx.restore();

  // Line labels, small but legible.
  ctx.fillStyle = 'rgba(23,56,77,0.8)';
  ctx.font = `700 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('HOG LINE', SHEET.hogX, SHEET.top + 22);
  ctx.fillText('BACK LINE', SHEET.backX - 4, SHEET.top + 22);
  ctx.fillText('THE HOUSE', SHEET.houseX, SHEET.bottom - 14);
  ctx.fillText('HACK', SHEET.hackX, SHEET.centerY + 74);
}

function drawBrushTrail(ctx, game) {
  // Melted brush path behind the delivered stone plus live brush particles.
  const active = game.match.activeStone;
  const trail = active ? active.trail : game.lastTrail;
  if (trail && trail.length > 2) {
    for (let i = 1; i < trail.length; i++) {
      const p = trail[i];
      const fade = i / trail.length;
      ctx.strokeStyle = p.swept
        ? `rgba(255,150,60,${0.16 + fade * 0.5})`
        : `rgba(90,150,185,${0.08 + fade * 0.3})`;
      ctx.lineWidth = p.swept ? 26 : 15;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
  }
  for (const p of game.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawStone(ctx, stone, { counting = false, time = 0 } = {}) {
  const team = TEAMS[stone.team];
  // Shadow, granite body, coloured band, handle that rotates with spin.
  ctx.fillStyle = 'rgba(10,35,55,0.28)';
  ctx.beginPath();
  ctx.ellipse(stone.x + 4, stone.y + 6, STONE_RADIUS, STONE_RADIUS * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(
    stone.x - 6, stone.y - 7, 3, stone.x, stone.y, STONE_RADIUS,
  );
  body.addColorStop(0, '#f2f5f7');
  body.addColorStop(0.65, '#c3ced4');
  body.addColorStop(1, '#8d9aa2');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, STONE_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,50,65,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = team.stone;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, STONE_RADIUS - 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = team.stoneDark;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.rotate(stone.angle);
  ctx.fillStyle = team.handle;
  roundRect(ctx, -13, -3.4, 26, 6.8, 3.4);
  ctx.fill();
  ctx.fillStyle = team.stoneLight;
  roundRect(ctx, -13, -3.4, 26, 2.6, 1.3);
  ctx.fill();
  ctx.restore();
  if (counting) {
    const pulse = 3 + Math.sin(time * 5) * 1.4;
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, STONE_RADIUS + pulse + 3, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// Two sweepers skating beside the moving stone, brushes scrubbing the ice.
function drawSweepers(ctx, game, time) {
  const stone = game.match.activeStone;
  if (!stone || !stone.moving) return;
  const team = TEAMS[stone.team];
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;
  const scrub = game.match.sweeping ? 1 : 0.35;
  for (const side of [-1, 1]) {
    const bx = stone.x + ux * 34 - uy * side * 30;
    const by = stone.y + uy * 34 + ux * side * 30;
    const swing = Math.sin(time * (game.match.sweeping ? 22 : 7) + side) * 13 * scrub;
    // Brush head scrubbing ahead of the stone.
    ctx.strokeStyle = '#7a4a22';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + ux * 22 - uy * swing, by + uy * 22 + ux * swing);
    ctx.stroke();
    ctx.fillStyle = game.match.sweeping ? '#ffb03a' : '#c98d4b';
    ctx.save();
    ctx.translate(bx + ux * 24 - uy * swing, by + uy * 24 + ux * swing);
    ctx.rotate(Math.atan2(uy, ux));
    roundRect(ctx, -4, -15, 8, 30, 3);
    ctx.fill();
    ctx.restore();
    // Skater body: team jacket, head, trailing leg.
    ctx.fillStyle = 'rgba(10,35,55,0.25)';
    ctx.beginPath();
    ctx.ellipse(bx + 3, by + 5, 13, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = team.stone;
    ctx.beginPath();
    ctx.arc(bx, by, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.stoneDark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(bx, by, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#f2c79b';
    ctx.beginPath();
    ctx.arc(bx + ux * 4, by + uy * 4, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = team.stoneDark;
    ctx.beginPath();
    ctx.arc(bx + ux * 4, by + uy * 4, 6.5, Math.PI * 0.9, Math.PI * 1.9);
    ctx.fill();
  }
  if (game.match.sweeping) {
    ctx.fillStyle = '#ff8c2e';
    ctx.font = `800 21px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('SWEEPING!', stone.x, stone.y - 52);
  }
}

function drawAimGuide(ctx, game) {
  if (game.match.phase !== 'aim') return;
  const pts = game.aimPath;
  if (!pts || pts.length < 2) return;
  ctx.save();
  ctx.setLineDash([2, 11]);
  ctx.strokeStyle = 'rgba(242,109,33,0.9)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (const p of pts) ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.setLineDash([]);
  const end = pts[pts.length - 1];
  ctx.strokeStyle = '#f26d21';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(end.x, end.y, STONE_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  // Stone waiting at the hack.
  drawStone(ctx, { team: 'ember', x: SHEET.hackX, y: SHEET.centerY, angle: game.spin * 0.7 }, {});
}

function stonePips(ctx, x, y, left, teamId, alignRight = false) {
  for (let i = 0; i < STONES_PER_END; i++) {
    const px = alignRight ? x - i * 30 : x + i * 30;
    ctx.globalAlpha = i < left ? 1 : 0.22;
    ctx.fillStyle = TEAMS[teamId].stone;
    ctx.beginPath();
    ctx.arc(px, y, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#eef3f6';
    ctx.beginPath();
    ctx.arc(px, y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, game) {
  const m = game.match;
  ctx.fillStyle = 'rgba(6,24,38,0.88)';
  roundRect(ctx, 36, 14, VIEW.width - 72, 76, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,110,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb37a';
  ctx.font = `800 25px ${FONT}`;
  ctx.fillText('EMBER (YOU)', 58, 46);
  stonePips(ctx, 70, 70, m.stonesLeft.ember, 'ember');
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8fe3f2';
  ctx.fillText('TIDE (RIVAL)', VIEW.width - 58, 46);
  stonePips(ctx, VIEW.width - 70, 70, m.stonesLeft.tide, 'tide', true);

  // The three facts that must always be readable: end, hammer, score.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 30px ${FONT}`;
  ctx.fillText(`END ${m.endNumber} / ${ENDS_IN_MATCH}`, VIEW.width / 2 - 238, 52);
  const hammerTeam = TEAMS[m.hammer];
  ctx.fillStyle = hammerTeam.stoneLight;
  ctx.fillText(`HAMMER: ${hammerTeam.name}`, VIEW.width / 2 + 8, 52);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`SCORE  ${m.total.ember} – ${m.total.tide}`, VIEW.width / 2 + 282, 52);
  const live = m.liveCount();
  ctx.font = `600 18px ${FONT}`;
  ctx.fillStyle = 'rgba(220,240,250,0.85)';
  const liveText = live.shotTeam
    ? `Counting now: ${TEAMS[live.shotTeam].name} ${live[live.shotTeam]}`
    : 'Counting now: nobody yet';
  ctx.fillText(liveText, VIEW.width / 2, 79);
}

function drawScoreboard(ctx, game, x, y, scale = 1) {
  const m = game.match;
  const cellW = 48 * scale;
  const teamW = 104 * scale;
  const cellH = 34 * scale;
  const w = teamW + cellW * (ENDS_IN_MATCH + 1);
  const colX = (i) => (i === 0 ? x + teamW / 2 : x + teamW + cellW * (i - 0.5));
  ctx.fillStyle = 'rgba(6,24,38,0.92)';
  roundRect(ctx, x, y, w, cellH * 3 + 14 * scale, 10 * scale);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,110,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = `700 ${16 * scale}px ${FONT}`;
  const headers = ['TEAM', ...Array.from({ length: ENDS_IN_MATCH }, (_, i) => `E${i + 1}`), 'TOTAL'];
  headers.forEach((h, i) => {
    ctx.fillStyle = 'rgba(220,240,250,0.8)';
    ctx.fillText(h, colX(i), y + 24 * scale);
  });
  ['ember', 'tide'].forEach((teamId, row) => {
    const cy = y + cellH * (row + 1) + 24 * scale;
    ctx.fillStyle = TEAMS[teamId].stoneLight;
    ctx.font = `800 ${17 * scale}px ${FONT}`;
    ctx.fillText(TEAMS[teamId].name + (m.hammer === teamId ? ' 🔨' : ''), colX(0), cy);
    ctx.fillStyle = '#ffffff';
    for (let e = 0; e < ENDS_IN_MATCH; e++) {
      const score = m.endScores[e];
      ctx.fillText(score ? String(score[teamId]) : '·', colX(e + 1), cy);
    }
    ctx.font = `800 ${20 * scale}px ${FONT}`;
    ctx.fillText(String(m.total[teamId]), colX(ENDS_IN_MATCH + 1), cy);
  });
}

function drawBottomBar(ctx, game) {
  const m = game.match;
  ctx.fillStyle = 'rgba(6,24,38,0.88)';
  roundRect(ctx, 36, 690, VIEW.width - 72, 94, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,110,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 23px ${FONT}`;
  ctx.fillText(game.statusLine(), 58, 724);
  ctx.font = `500 18px ${FONT}`;
  ctx.fillStyle = 'rgba(220,240,250,0.88)';
  ctx.fillText(game.controlsLine(), 58, 754);

  if (m.phase === 'aim') {
    // Weight meter with draw / take-out landmarks.
    const mx = 820;
    const mw = 380;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    roundRect(ctx, mx, 706, mw, 22, 11);
    ctx.fill();
    const t = (game.power - 170) / (500 - 170);
    const grad = ctx.createLinearGradient(mx, 0, mx + mw, 0);
    grad.addColorStop(0, '#57c785');
    grad.addColorStop(0.55, '#ffd23e');
    grad.addColorStop(1, '#f26d21');
    ctx.fillStyle = grad;
    roundRect(ctx, mx, 706, Math.max(22, mw * t), 22, 11);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 18px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`WEIGHT ${Math.round(game.power)}`, mx + mw / 2, 723);
    ctx.font = `600 15px ${FONT}`;
    ctx.fillStyle = 'rgba(220,240,250,0.9)';
    ctx.fillText('guard        draw to house        take-out', mx + mw / 2, 748);
    const spinLabel = game.spin < -0.2 ? 'CURL ◀ up' : game.spin > 0.2 ? 'CURL down ▶' : 'CURL straight';
    ctx.fillText(spinLabel, mx + mw / 2, 772);
  } else {
    drawScoreboard(ctx, game, 888, 692, 0.62);
  }
}

function drawPanel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(7,26,40,0.9)';
  roundRect(ctx, x, y, w, h, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,176,84,0.8)';
  ctx.lineWidth = 3;
  ctx.stroke();
}

function drawTitle(ctx, game) {
  drawPanel(ctx, 56, 158, 560, 492);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd9a0';
  ctx.font = `800 52px ${FONT}`;
  ctx.fillText('LANTERN SHEET', 92, 238);
  ctx.fillStyle = '#8fe3f2';
  ctx.font = `700 30px ${FONT}`;
  ctx.fillText('Ember & Tide Curling', 94, 280);
  ctx.fillStyle = '#eaf6fb';
  ctx.font = `500 21px ${FONT}`;
  const lines = [
    'You are EMBER. Out-draw and out-hit the TIDE skip',
    `over ${ENDS_IN_MATCH} ends — ${STONES_PER_END} stones each, every end.`,
    '',
    'Closest stone to the button scores — one point',
    'for every stone closer than the rival\u2019s best.',
    'Last stone of the end is the hammer. 🔨',
    '',
    'Mouse aims · ↑↓ weight · ←→ curl · SPACE throws',
    'Hold SPACE / S / mouse while it slides to SWEEP:',
    'sweeping cuts friction and holds the line straighter.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 94, 318 + i * 27));
  ctx.fillStyle = '#f26d21';
  roundRect(ctx, 94, 578, 340, 52, 14);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 25px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('▶  CLICK OR PRESS ENTER', 264, 612);
}

function drawEndPanel(ctx, game) {
  const m = game.match;
  const done = m.phase === 'match-done';
  drawPanel(ctx, 372, 196, 536, 372);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd9a0';
  ctx.font = `800 44px ${FONT}`;
  if (done) {
    const winner = m.matchWinner();
    ctx.fillText(winner ? `${TEAMS[winner].name} WINS!` : 'A DRAWN MATCH', VIEW.width / 2, 262);
  } else {
    ctx.fillText(`END ${m.endNumber} COMPLETE`, VIEW.width / 2, 262);
  }
  ctx.fillStyle = '#eaf6fb';
  ctx.font = `600 24px ${FONT}`;
  ctx.fillText(m.message, VIEW.width / 2, 302);
  drawScoreboard(ctx, game, VIEW.width / 2 - 172, 326, 1);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 22px ${FONT}`;
  ctx.fillText(
    done ? 'Press R or click for a new match' : `Hammer next end: ${TEAMS[m.hammer].name} 🔨 — click / ENTER`,
    VIEW.width / 2, 532,
  );
}

function drawHelp(ctx) {
  drawPanel(ctx, 300, 150, 680, 470);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd9a0';
  ctx.font = `800 36px ${FONT}`;
  ctx.fillText('HOW TO PLAY', 348, 206);
  ctx.fillStyle = '#eaf6fb';
  ctx.font = `500 21px ${FONT}`;
  const lines = [
    'Aim: move the mouse (or A / D nudge the line).',
    'Weight: ↑ / ↓ or mouse wheel — the dotted line',
    '        shows where that weight finishes.',
    'Curl: ← / → choose spin; stones bend more as',
    '        they slow down, so aim off the target.',
    'Throw: SPACE or click. Then hold SPACE, S or the',
    '        mouse button to sweep — less friction,',
    '        straighter line, longer slide.',
    '',
    'Rules: cross the hog line or the stone is removed.',
    'Fully past the back / side lines is out of play.',
    'Only the closest team scores each end. The team',
    'that scores gives up the hammer next end.',
    '',
    'H help · M mute · R restart match',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 348, 248 + i * 27));
}

export function drawGame(ctx, game, time) {
  drawBackdrop(ctx, time);
  drawSheet(ctx);
  drawBrushTrail(ctx, game);
  drawAimGuide(ctx, game);
  const counting = new Set(game.match.liveCount().counting.map((s) => s.id));
  const sorted = [...game.match.stones].filter((s) => !s.removed)
    .sort((a, b) => a.y - b.y);
  for (const stone of sorted) {
    drawStone(ctx, stone, { counting: counting.has(stone.id), time });
  }
  drawSweepers(ctx, game, time);
  drawHud(ctx, game);
  drawBottomBar(ctx, game);
  if (game.match.phase === 'title') drawTitle(ctx, game);
  if (game.match.phase === 'end-done' || game.match.phase === 'match-done') drawEndPanel(ctx, game);
  if (game.showHelp) drawHelp(ctx);
  if (game.audio.muted) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = `700 17px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText('MUTED (M)', VIEW.width - 48, 676);
  }
}
