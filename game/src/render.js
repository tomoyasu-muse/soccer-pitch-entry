// Azure Strikers — everything drawn: pitch, crowd, players, ball, HUD and
// every screen. Canvas 2D only, no images, no fonts loaded from anywhere.

import { BALL, FONT, GOAL, PALETTE, PITCH, TEAMS, VIEW } from './config.js';
import { clockText, resultText } from './world.js';

const CENTRE = { x: (PITCH.left + PITCH.right) / 2, y: (PITCH.top + PITCH.bottom) / 2 };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCrowd(ctx, world, time) {
  ctx.fillStyle = PALETTE.crowd;
  ctx.fillRect(0, 0, VIEW.width, PITCH.top - 8);
  ctx.fillRect(0, PITCH.bottom + 8, VIEW.width, VIEW.height - PITCH.bottom - 8);
  ctx.fillRect(0, PITCH.top - 8, PITCH.left - 8, PITCH.bottom - PITCH.top + 16);
  ctx.fillRect(PITCH.right + 8, PITCH.top - 8, VIEW.width - PITCH.right - 8, PITCH.bottom - PITCH.top + 16);
  // Dots of spectators, a few of them jumping when a goal just went in.
  const excited = world.phase === 'goal';
  for (let i = 0; i < 260; i++) {
    const t = (i * 2654435761) % 1000 / 1000;
    const side = i % 4;
    let x;
    let y;
    if (side === 0) { x = 24 + t * (VIEW.width - 48); y = 18 + ((i * 37) % 60); }
    else if (side === 1) { x = 24 + t * (VIEW.width - 48); y = PITCH.bottom + 26 + ((i * 37) % 22); }
    else if (side === 2) { x = 16 + ((i * 53) % 26); y = PITCH.top + t * (PITCH.bottom - PITCH.top); }
    else { x = PITCH.right + 22 + ((i * 53) % 26); y = PITCH.top + t * (PITCH.bottom - PITCH.top); }
    const jump = excited && (i % 3 === 0) ? Math.sin(time * 9 + i) * 4 : 0;
    ctx.fillStyle = ['#e8b4b8', '#b8d4e8', '#e8d9b4', '#b8e8c8', '#d4b8e8'][i % 5];
    ctx.beginPath();
    ctx.arc(x, y + jump, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  // Mown stripes.
  const stripes = 10;
  const w = (PITCH.right - PITCH.left) / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.pitchA : PALETTE.pitchB;
    ctx.fillRect(PITCH.left + i * w, PITCH.top, w + 1, PITCH.bottom - PITCH.top);
  }
  ctx.strokeStyle = PALETTE.pitchLine;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(CENTRE.x, PITCH.top);
  ctx.lineTo(CENTRE.x, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CENTRE.x, CENTRE.y, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.pitchLine;
  ctx.beginPath();
  ctx.arc(CENTRE.x, CENTRE.y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [PITCH.left, PITCH.right]) {
    const dir = side === PITCH.left ? 1 : -1;
    ctx.strokeRect(
      dir > 0 ? side : side - 150, CENTRE.y - 130, 150, 260,
    );
    ctx.strokeRect(
      dir > 0 ? side : side - 62, CENTRE.y - 78, 62, 156,
    );
    ctx.beginPath();
    ctx.arc(side + dir * 108, CENTRE.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs.
  for (const [cx, cy] of [
    [PITCH.left, PITCH.top], [PITCH.right, PITCH.top],
    [PITCH.left, PITCH.bottom], [PITCH.right, PITCH.bottom],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 16, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  for (const side of [PITCH.left, PITCH.right]) {
    const dir = side === PITCH.left ? -1 : 1;
    const x0 = side + (dir < 0 ? -GOAL.depth : 0);
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(x0, CENTRE.y - GOAL.halfHeight, GOAL.depth, GOAL.halfHeight * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(x0, CENTRE.y - GOAL.halfHeight, GOAL.depth, GOAL.halfHeight * 2);
    // Net mesh.
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      const y = CENTRE.y - GOAL.halfHeight + (i * GOAL.halfHeight * 2) / 6;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + GOAL.depth, y);
      ctx.stroke();
    }
    for (const gy of [CENTRE.y - GOAL.halfHeight, CENTRE.y + GOAL.halfHeight]) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(side, gy, GOAL.postRadius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPlayer(ctx, p, time) {
  const team = TEAMS[p.team];
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x + 2, p.y + 10, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Shirt.
  ctx.fillStyle = team.shirt;
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Shorts dot and number.
  ctx.fillStyle = team.shorts;
  ctx.beginPath();
  ctx.arc(p.x, p.y + 8, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y - 1);
  // The human's player gets a ring and a small arrow.
  if (p.controlled) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS + 5, 0, Math.PI * 2);
    ctx.stroke();
    const bob = Math.sin(time * 5) * 2;
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - PLAYER_RADIUS - 12 + bob);
    ctx.lineTo(p.x - 6, p.y - PLAYER_RADIUS - 20 + bob);
    ctx.lineTo(p.x + 6, p.y - PLAYER_RADIUS - 20 + bob);
    ctx.closePath();
    ctx.fill();
  }
}

const PLAYER_RADIUS = 13;

function drawBall(ctx, ball) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 3, ball.y + 6, 8, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.ball;
  ctx.strokeStyle = '#1c2733';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, BALL.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1c2733';
  ctx.beginPath();
  ctx.arc(ball.x - 2, ball.y - 1, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x + 3, ball.y + 3, 1.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawHud(ctx, world, charge) {
  // Scoreboard bar.
  ctx.fillStyle = PALETTE.board;
  ctx.fillRect(0, 0, VIEW.width, 64);
  ctx.fillStyle = '#1d2f42';
  ctx.fillRect(0, 64, VIEW.width, 3);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = TEAMS.azure.shirt;
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText('AZURE', 300, 26);
  ctx.fillStyle = TEAMS.ember.shirt;
  ctx.fillText('EMBER', 980, 26);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 34px ${FONT}`;
  ctx.fillText(`${world.score.azure}  —  ${world.score.ember}`, 640, 28);
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText(clockText(world), 640, 56);
  ctx.textAlign = 'left';
  ctx.fillText(`SHOTS ${world.stats.azure.shots}`, 24, 26);
  ctx.fillText(`SAVES ${world.stats.azure.saves}`, 24, 48);
  ctx.textAlign = 'right';
  ctx.fillText(`SHOTS ${world.stats.ember.shots}`, 1256, 26);
  ctx.fillText(`SAVES ${world.stats.ember.saves}`, 1256, 48);
  // Shot-charge bar above the controlled player.
  if (charge > 0 && world.controlled) {
    const p = world.controlled;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, p.x - 26, p.y - 44, 52, 8, 4);
    ctx.fill();
    ctx.fillStyle = charge > 0.66 ? '#ff5a3c' : PALETTE.gold;
    roundRect(ctx, p.x - 24, p.y - 42, 48 * charge, 4, 2);
    ctx.fill();
  }
}

function drawBanner(ctx, title, sub) {
  ctx.fillStyle = 'rgba(8,16,26,0.72)';
  ctx.fillRect(0, 250, VIEW.width, 150);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 64px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 640, 310);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `22px ${FONT}`;
  ctx.fillText(sub, 640, 360);
}

function drawPanel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,20,32,0.88)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
}

function drawTitle(ctx, world, best) {
  drawPanel(ctx, 290, 130, 700, 460);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 58px ${FONT}`;
  ctx.fillText('AZURE STRIKERS', 640, 185);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `22px ${FONT}`;
  ctx.fillText('5-a-side football — two minutes, one winner', 640, 228);
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillStyle = TEAMS.azure.shirt;
  ctx.fillText('AZURE  vs  EMBER', 640, 268);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `18px ${FONT}`;
  const lines = [
    'Move: WASD / Arrow keys      Sprint: Shift',
    'Shoot: hold SPACE, release to strike (aims at goal)',
    'Pass: X      Aim a shot with the mouse: click the target',
    'Pause: P      Restart: R      Mute: M',
    'You control the ringed Azure player — it switches to the',
    'Azure player nearest the ball.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 640, 310 + i * 28));
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText('Press ENTER or click to kick off', 640, 530);
  if (best) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    ctx.fillText(best, 640, 562);
  }
}

function drawCountdown(ctx, n) {
  ctx.fillStyle = 'rgba(8,16,26,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 120px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(n), 640, 360);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `24px ${FONT}`;
  ctx.fillText('Get ready…', 640, 460);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,16,26,0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawBanner(ctx, 'PAUSED', 'P to resume · R to restart the match');
}

function drawFullTime(ctx, world, best) {
  drawPanel(ctx, 340, 150, 600, 420);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 52px ${FONT}`;
  ctx.fillText('FULL TIME', 640, 205);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillText(resultText(world), 640, 258);
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillText(`AZURE ${world.score.azure} — ${world.score.ember} EMBER`, 640, 312);
  ctx.font = `19px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  const a = world.stats.azure;
  const e = world.stats.ember;
  ctx.fillText(`Shots   ${a.shots} — ${e.shots}`, 640, 360);
  ctx.fillText(`Passes   ${a.passes} — ${e.passes}`, 640, 388);
  ctx.fillText(`Saves   ${a.saves} — ${e.saves}`, 640, 416);
  if (best) {
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(best, 640, 452);
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText('Press R or ENTER for a rematch', 640, 510);
}

/** Draw one frame. `ui` carries the overlay state main.js owns. */
export function render(ctx, world, ui) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawCrowd(ctx, world, ui.time);
  drawPitch(ctx);
  drawGoals(ctx);
  // Players, far side first so the ball reads on top.
  const sorted = [...world.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, ui.time);
  drawBall(ctx, world.ball);
  drawHud(ctx, world, ui.charge);

  if (ui.phase === 'title') drawTitle(ctx, world, ui.bestLine);
  if (ui.phase === 'countdown') drawCountdown(ctx, ui.countdown);
  if (ui.phase === 'goal') {
    const scorer = world.goalScorer === 'azure' ? 'AZURE' : 'EMBER';
    drawBanner(ctx, 'GOAL!', `${scorer} score — ${world.score.azure} : ${world.score.ember}`);
  }
  if (ui.phase === 'paused') drawPaused(ctx);
  if (ui.phase === 'fulltime') drawFullTime(ctx, world, ui.bestLine);
}
