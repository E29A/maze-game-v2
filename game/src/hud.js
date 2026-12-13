// Emberdeep HUD: the counted run (time, steps, gems, keys, hearts, score),
// the objective banner, and the parchment minimap that fills as you explore.

import { drawGem, drawKey, drawFox, drawPortal } from './render.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return m + ':' + String(s).padStart(2, '0');
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(16,20,52,0.88)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.75)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function stat(ctx, x, y, label, value, color) {
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fb4e8';
  ctx.font = 'bold 13px Verdana, sans-serif';
  ctx.fillText(label, x, y);
  ctx.fillStyle = color || '#ffffff';
  ctx.font = 'bold 27px Verdana, sans-serif';
  ctx.fillText(value, x, y + 30);
}

function heart(ctx, x, y, full) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = full ? '#ff5e7a' : 'rgba(255,94,122,0.22)';
  ctx.beginPath();
  ctx.moveTo(0, 9);
  ctx.bezierCurveTo(-15, -3, -8, -15, 0, -6);
  ctx.bezierCurveTo(8, -15, 15, -3, 0, 9);
  ctx.fill();
  if (full) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(-4.5, -6, 2.6, 0, 7); ctx.fill();
  }
  ctx.restore();
}

export function drawMinimap(ctx, state, x, y, w, h) {
  panel(ctx, x - 10, y - 34, w + 20, h + 48);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'left';
  const pct = Math.round((state.explored.size / (state.cols * state.rows)) * 100);
  ctx.fillText('CAVERN MAP · ' + pct + '% charted', x, y - 12);
  const cw = w / state.cols;
  const ch = h / state.rows;
  // Unexplored parchment first, then every charted corridor and wall.
  ctx.fillStyle = '#2a2150';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  for (let cy = 0; cy < state.rows; cy++) {
    for (let cx = 0; cx < state.cols; cx++) {
      if (!state.explored.has(cx + ',' + cy)) continue;
      ctx.fillStyle = '#f0dcb2';
      ctx.fillRect(x + cx * cw, y + cy * ch, cw, ch);
      const cell = state.walls[cy][cx];
      ctx.fillStyle = '#5b4a8a';
      const t = Math.max(2, cw * 0.18);
      if (cell.n) ctx.fillRect(x + cx * cw, y + cy * ch, cw, t);
      if (cell.s) ctx.fillRect(x + cx * cw, y + (cy + 1) * ch - t, cw, t);
      if (cell.w) ctx.fillRect(x + cx * cw, y + cy * ch, t, ch);
      if (cell.e) ctx.fillRect(x + (cx + 1) * cw - t, y + cy * ch, t, ch);
    }
  }
  const dot = (cx, cy, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + (cx + 0.5) * cw, y + (cy + 0.5) * ch, r, 0, 7);
    ctx.fill();
    ctx.strokeStyle = '#1c1440';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  };
  for (const gem of state.gems) if (!gem.taken && state.explored.has(gem.x + ',' + gem.y)) dot(gem.x, gem.y, '#37c8ff', 2.6);
  if (!state.keyTaken && state.explored.has(state.keyCell.x + ',' + state.keyCell.y)) dot(state.keyCell.x, state.keyCell.y, '#ffd166', 4);
  if (state.explored.has(state.gateCell.x + ',' + state.gateCell.y)) dot(state.gateCell.x, state.gateCell.y, state.gateOpen ? '#37d99a' : '#ff9e2c', 4);
  // The exit beacon always glimmers on the map, explored or not.
  const pulse = 4.5 + Math.sin(state.time * 4) * 1.4;
  dot(state.exitCell.x, state.exitCell.y, '#ffe066', pulse);
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 12px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EXIT', x + (state.exitCell.x + 0.5) * cw, Math.max(y + 13, y + state.exitCell.y * ch - 4));
  for (const s of state.sentinels) {
    if (state.explored.has(Math.round(s.px) + ',' + Math.round(s.py))) dot(s.px, s.py, '#ff3b30', 3.6);
  }
  // The fox, with a white ring so it is never lost.
  const px = x + (state.player.px + 0.5) * cw;
  const py = y + (state.player.py + 0.5) * ch;
  ctx.fillStyle = '#ff8c2e';
  ctx.beginPath(); ctx.arc(px, py, 6, 0, 7); ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

export function drawHud(ctx, state, viewW) {
  // Top bar: title, level, and the counted run.
  panel(ctx, 14, 12, viewW - 28, 84);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('EMBERDEEP', 34, 50);
  ctx.fillStyle = '#cfe0ff';
  ctx.font = 'bold 16px Verdana, sans-serif';
  ctx.fillText(state.level.name, 34, 76);
  stat(ctx, 330, 40, 'TIME', formatTime(state.elapsed), '#ffffff');
  stat(ctx, 450, 40, 'STEPS', String(state.steps), '#ffffff');
  drawGem(ctx, 565, 52, state.time, false);
  stat(ctx, 585, 40, 'GEMS', state.gemsGot + '/' + state.gemsTotal, '#7ce7ff');
  ctx.save();
  ctx.translate(706, 52);
  ctx.scale(0.62, 0.62);
  drawKey(ctx, 0, 0, state.time);
  ctx.restore();
  stat(ctx, 736, 40, 'KEY', state.hasKey ? 'YES' : (state.gateOpen ? 'USED' : '—'), '#ffd166');
  stat(ctx, 838, 40, 'SCORE', String(state.score), '#ffe066');
  // Hearts and dash meter on the right of the bar.
  ctx.fillStyle = '#9fb4e8';
  ctx.font = 'bold 13px Verdana, sans-serif';
  ctx.fillText('HEARTS', 972, 40);
  for (let i = 0; i < 3; i++) heart(ctx, 992 + i * 34, 62, i < state.hearts);
  ctx.fillStyle = '#9fb4e8';
  ctx.fillText('DASH [SPACE]', 1096, 40);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, 1096, 50, 148, 16, 8);
  ctx.fill();
  const ready = 1 - Math.max(0, state.dashCooldown) / 1.6;
  const grad = ctx.createLinearGradient(1096, 0, 1244, 0);
  grad.addColorStop(0, '#12b5a5');
  grad.addColorStop(1, '#57e6ff');
  ctx.fillStyle = grad;
  if (ready > 0.02) {
    roundRect(ctx, 1096, 50, 148 * ready, 16, 8);
    ctx.fill();
  }
  // Objective banner under the bar.
  const objective = state.gateOpen
    ? 'Gate open! Run for the golden EXIT portal!'
    : (state.hasKey ? 'Key in paw! Open the LOCKED GATE before the portal.' : state.level.objective);
  ctx.font = 'bold 19px Verdana, sans-serif';
  const tw = ctx.measureText(objective).width;
  panel(ctx, (viewW - tw) / 2 - 22, 106, tw + 44, 40);
  ctx.fillStyle = '#fff3c4';
  ctx.textAlign = 'center';
  ctx.fillText(objective, viewW / 2, 133);
  // Controls hint, bottom left.
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px Verdana, sans-serif';
  const hint = 'WASD / arrows move · click sets a path · Space dash · P pause · R restart';
  const hw = ctx.measureText(hint).width;
  panel(ctx, 14, 800 - 52, hw + 32, 38);
  ctx.fillStyle = '#dbe7ff';
  ctx.fillText(hint, 30, 800 - 27);
  // Minimap, bottom right, always alive.
  drawMinimap(ctx, state, viewW - 282, 800 - 232, 252, 176);
  // Toast message (pickups, traps, catches).
  if (state.toast && state.time < state.toast.until) {
    ctx.font = 'bold 24px Georgia, serif';
    const mw = ctx.measureText(state.toast.text).width;
    panel(ctx, (viewW - mw) / 2 - 26, 158, mw + 52, 46);
    ctx.fillStyle = state.toast.color || '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText(state.toast.text, viewW / 2, 190);
  }
}

export function drawTitle(ctx, state, viewW, viewH) {
  ctx.fillStyle = 'rgba(8,10,34,0.45)';
  ctx.fillRect(0, 0, viewW, viewH);
  panel(ctx, viewW / 2 - 430, 150, 860, 430);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 76px Georgia, serif';
  ctx.fillText('EMBERDEEP', viewW / 2, 252);
  ctx.fillStyle = '#ffb347';
  ctx.font = 'italic bold 30px Georgia, serif';
  ctx.fillText('The Foxfire Descent', viewW / 2, 296);
  ctx.fillStyle = '#e6efff';
  ctx.font = '21px Verdana, sans-serif';
  const lines = [
    'Five crystal-cavern mazes. One little fox, one lantern,',
    'and a golden portal buried at the heart of the mountain.',
    'Find the brass key, open the locked gate, gather gems,',
    'dodge the stone sentinels — every run is timed and counted.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, viewW / 2, 348 + i * 32));
  // The fox and its portal flank the title, big and unmistakable.
  drawFox(ctx, viewW / 2 - 330, 540, state.time, 1, false, false);
  ctx.save();
  ctx.translate(viewW / 2 + 330, 545);
  ctx.scale(0.82, 0.82);
  drawPortal(ctx, 0, 0, state.time, true);
  ctx.restore();
  const pulse = 0.75 + 0.25 * Math.sin(state.time * 4);
  ctx.fillStyle = 'rgba(255,224,102,' + pulse + ')';
  ctx.font = 'bold 27px Verdana, sans-serif';
  ctx.fillText('Press ENTER or click to descend', viewW / 2, 522);
}

export function drawClear(ctx, state, viewW, viewH, final) {
  ctx.fillStyle = 'rgba(8,10,34,0.42)';
  ctx.fillRect(0, 0, viewW, viewH);
  panel(ctx, viewW / 2 - 380, 170, 760, 420);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 58px Georgia, serif';
  ctx.fillText(final ? 'FOXFIRE HOME!' : 'LEVEL CLEAR!', viewW / 2, 258);
  ctx.fillStyle = '#ffb347';
  ctx.font = 'italic bold 24px Georgia, serif';
  ctx.fillText(final ? 'The mountain lets its keeper go.' : state.level.name + ' conquered', viewW / 2, 298);
  // Stars from gems and speed.
  const stars = state.lastStars || 1;
  for (let i = 0; i < 3; i++) {
    const sx = viewW / 2 + (i - 1) * 92;
    ctx.save();
    ctx.translate(sx, 368);
    ctx.fillStyle = i < stars ? '#ffd166' : 'rgba(255,209,102,0.22)';
    ctx.beginPath();
    for (let p = 0; p < 10; p++) {
      const r = p % 2 === 0 ? 34 : 15;
      const a = -Math.PI / 2 + (p / 10) * Math.PI * 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (p === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#e6efff';
  ctx.font = 'bold 23px Verdana, sans-serif';
  ctx.fillText(
    'Time ' + formatTime(state.elapsed) + ' · Steps ' + state.steps +
    ' · Gems ' + state.gemsGot + '/' + state.gemsTotal + ' · Score ' + state.score,
    viewW / 2, 452);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 25px Verdana, sans-serif';
  ctx.fillText(final ? 'Press ENTER to descend again' : 'Press ENTER for the next descent', viewW / 2, 522);
}
