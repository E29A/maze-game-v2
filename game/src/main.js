// Emberdeep — The Foxfire Descent. Boot, game state, input and the main loop.
// Guide the ember fox through five crystal-cavern mazes: find the brass key,
// open the locked gate, gather gems, dodge stone sentinels and rune traps,
// and reach the golden EXIT portal. Every run is timed and counted.

import { carveMaze, findPath, distanceField, farthestCell, makeRng, openNeighbours } from './maze.js';
import { LEVELS, VIEW_W, VIEW_H } from './levels.js';
import { drawWorld, cellCenter, TILE_PX } from './render.js';
import { drawHud, drawTitle, drawClear } from './hud.js';
import { unlockAudio, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot') || '';

let state = null;
const keys = new Set();
let clickPath = [];

function announce(text) { if (statusEl) statusEl.textContent = text; }

function toast(text, color, seconds) {
  state.toast = { text, color: color || '#ffe9a8', until: state.time + (seconds || 2.4) };
}

function setupLevel(index, keepScore) {
  const level = LEVELS[index];
  const { cols, rows } = level;
  const walls = carveMaze(cols, rows, level.seed);
  const start = { x: 0, y: rows - 1 };
  const dist = distanceField(walls, cols, rows, start, null);
  const exitCell = farthestCell(dist, cols, rows, new Set([start.x + ',' + start.y]));
  const solution = findPath(walls, cols, rows, start, exitCell, null) || [];
  // The locked gate sits on the solution route, well before the portal so
  // the two never crowd each other.
  let gateIdx = Math.floor(solution.length * 0.58);
  while (gateIdx > 4 && solution.length - gateIdx < 9) gateIdx--;
  const gateCell = solution[gateIdx] || exitCell;
  // The brass key hides in a far dead end, off the direct route.
  const onSolution = new Set(solution.map((c) => c.x + ',' + c.y));
  onSolution.add(start.x + ',' + start.y);
  onSolution.add(exitCell.x + ',' + exitCell.y);
  let keyCell = farthestCell(dist, cols, rows, onSolution);
  if (onSolution.has(keyCell.x + ',' + keyCell.y)) keyCell = { x: cols - 1, y: 0 };
  const rng = makeRng(level.seed * 31 + 7);
  const used = new Set([start, exitCell, gateCell, keyCell].map((c) => c.x + ',' + c.y));
  const scatter = (count, minDist) => {
    const out = [];
    let guard = 0;
    while (out.length < count && guard++ < 4000) {
      const x = Math.floor(rng() * cols);
      const y = Math.floor(rng() * rows);
      const k = x + ',' + y;
      if (used.has(k)) continue;
      if ((dist.get(k) || 0) < minDist) continue;
      used.add(k);
      out.push({ x, y });
    }
    return out;
  };
  const gems = scatter(level.gems, 3).map((c, i) => ({ ...c, taken: false, big: i % 6 === 0 }));
  const traps = scatter(level.traps, 5).map((c) => ({ ...c, sprung: false }));
  const sentinelCells = scatter(level.sentinels, Math.floor(cols * 0.55));
  // Solid tile grid for the renderer: (2*cols+1) x (2*rows+1).
  const solid = [];
  for (let gy = 0; gy < rows * 2 + 1; gy++) {
    const row = [];
    for (let gx = 0; gx < cols * 2 + 1; gx++) row.push(true);
    solid.push(row);
  }
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      solid[2 * y + 1][2 * x + 1] = false;
      const cell = walls[y][x];
      if (!cell.e && x + 1 < cols) solid[2 * y + 1][2 * x + 2] = false;
      if (!cell.s && y + 1 < rows) solid[2 * y + 2][2 * x + 1] = false;
    }
  }
  const particles = [];
  const prng = makeRng(level.seed * 17 + 3);
  for (let i = 0; i < 110; i++) {
    particles.push({
      x: prng() * (cols * 2 + 1) * TILE_PX,
      y: prng() * (rows * 2 + 1) * TILE_PX,
      r: 1.4 + prng() * 2.6,
      alpha: 0.25 + prng() * 0.6,
      color: ['#ffe9a8', '#57e6ff', '#ff9de2', '#7bf1a8'][i % 4],
      drift: prng() * Math.PI * 2,
      speed: 4 + prng() * 10,
    });
  }
  state = {
    level, levelIndex: index, cols, rows, walls, solid,
    start, exitCell, gateCell, keyCell, solution,
    gems, traps, particles,
    player: { px: start.x, py: start.y, tx: start.x, ty: start.y, facing: 1, moving: false, dashing: false },
    sentinels: sentinelCells.map((c, i) => ({
      px: c.x, py: c.y, tx: c.x, ty: c.y, path: [], repath: i * 0.3,
      phase: i * 1.7, chasing: false, speed: 1.55 + index * 0.16 + i * 0.07,
    })),
    explored: new Set(),
    time: state ? state.time : 0,
    elapsed: 0, steps: 0,
    gemsGot: 0, gemsTotal: gems.length,
    hasKey: false, keyTaken: false, gateOpen: false,
    hearts: 3, score: keepScore && state ? state.score : 0,
    dashCooldown: 0, dashTime: 0, invuln: 0, slowTime: 0,
    mode: 'title', toast: null, lastStars: 1, gemStreak: 0,
    trail: [{ x: start.x, y: start.y }],
  };
  clickPath = [];
  markExplored();
  announce(level.name + '. ' + level.objective);
}

function markExplored() {
  const cx = Math.round(state.player.px);
  const cy = Math.round(state.player.py);
  for (let y = cy - 3; y <= cy + 3; y++) {
    for (let x = cx - 3; x <= cx + 3; x++) {
      if (x >= 0 && y >= 0 && x < state.cols && y < state.rows) state.explored.add(x + ',' + y);
    }
  }
}

function blockedSet() {
  const blocked = new Set();
  if (!state.gateOpen) blocked.add(state.gateCell.x + ',' + state.gateCell.y);
  return blocked;
}

function playerCell() {
  return { x: Math.round(state.player.px), y: Math.round(state.player.py) };
}

function tryOpenGate() {
  if (state.gateOpen || !state.hasKey) return;
  const p = playerCell();
  const near = Math.abs(p.x - state.gateCell.x) + Math.abs(p.y - state.gateCell.y) <= 1;
  if (near) {
    state.gateOpen = true;
    state.hasKey = false;
    state.score += 250;
    sfx.gate();
    toast('The golden gate swings open! +250', '#ffe066', 3);
    announce('Gate open. Run for the golden exit portal.');
  }
}

function onEnterCell(cell) {
  state.steps++;
  state.trail.push({ x: cell.x, y: cell.y });
  if (state.trail.length > 40) state.trail.shift();
  markExplored();
  for (const gem of state.gems) {
    if (!gem.taken && gem.x === cell.x && gem.y === cell.y) {
      gem.taken = true;
      state.gemsGot++;
      state.gemStreak++;
      const value = gem.big ? 100 : 40;
      state.score += value;
      sfx.gem(Math.min(state.gemStreak, 8));
      toast((gem.big ? 'Star gem! +' : 'Gem +') + value + '  (' + state.gemsGot + '/' + state.gemsTotal + ')', '#7ce7ff', 1.4);
    }
  }
  if (!state.keyTaken && cell.x === state.keyCell.x && cell.y === state.keyCell.y) {
    state.keyTaken = true;
    state.hasKey = true;
    state.score += 150;
    sfx.key();
    toast('Brass key found! Take it to the LOCKED GATE. +150', '#ffd166', 3);
    announce('Brass key found.');
  }
  for (const trap of state.traps) {
    if (!trap.sprung && trap.x === cell.x && trap.y === cell.y) {
      trap.sprung = true;
      state.elapsed += 4;
      state.score = Math.max(0, state.score - 50);
      state.slowTime = 1.6;
      state.gemStreak = 0;
      sfx.trap();
      toast('Rune trap! +4s and the lantern sputters…', '#ff8fa8', 2.2);
    }
  }
  tryOpenGate();
  if (cell.x === state.exitCell.x && cell.y === state.exitCell.y) {
    if (!state.gateOpen) {
      toast('The portal is sealed. Open the LOCKED GATE first!', '#ffb347', 2.6);
      sfx.bump();
    } else {
      finishLevel();
    }
  }
}

function finishLevel() {
  const gemShare = state.gemsTotal ? state.gemsGot / state.gemsTotal : 0;
  const par = state.solution.length * 1.15;
  state.lastStars = 1 + (gemShare >= 0.45 ? 1 : 0) + (state.elapsed <= par ? 1 : 0);
  state.score += 500 + state.lastStars * 150 + state.hearts * 100;
  state.mode = state.levelIndex >= LEVELS.length - 1 ? 'win' : 'clear';
  sfx.portal();
  if (state.mode === 'win') sfx.win();
  announce(state.mode === 'win' ? 'You carried the foxfire home!' : 'Level clear!');
}

function caughtBySentinel() {
  state.hearts--;
  state.elapsed += 5;
  state.gemStreak = 0;
  state.invuln = 2.2;
  sfx.caught();
  if (state.hearts <= 0) {
    const score = Math.max(0, state.score - 300);
    const idx = state.levelIndex;
    setupLevel(idx, false);
    state.score = score;
    state.mode = 'play';
    toast('The lantern went out… the fox wakes at the entrance. −300', '#ff8fa8', 3.4);
    return;
  }
  // Knocked back along the trail to the last safe corner.
  const back = state.trail[Math.max(0, state.trail.length - 5)] || state.start;
  state.player.px = back.x;
  state.player.py = back.y;
  state.player.tx = back.x;
  state.player.ty = back.y;
  clickPath = [];
  toast('Caught by a sentinel! +5s, one heart lost.', '#ff8fa8', 2.6);
  announce('Caught. Hearts left: ' + state.hearts);
}

function desiredDirection() {
  if (keys.has('left')) return { x: -1, y: 0 };
  if (keys.has('right')) return { x: 1, y: 0 };
  if (keys.has('up')) return { x: 0, y: -1 };
  if (keys.has('down')) return { x: 0, y: 1 };
  return null;
}

function updatePlayer(dt) {
  const p = state.player;
  state.dashCooldown = Math.max(0, state.dashCooldown - dt);
  state.dashTime = Math.max(0, state.dashTime - dt);
  state.invuln = Math.max(0, state.invuln - dt);
  state.slowTime = Math.max(0, state.slowTime - dt);
  p.dashing = state.dashTime > 0;
  const atTarget = Math.abs(p.px - p.tx) < 0.001 && Math.abs(p.py - p.ty) < 0.001;
  if (atTarget) {
    p.px = p.tx; p.py = p.ty;
    let next = null;
    const dir = desiredDirection();
    if (dir) {
      clickPath = [];
      const cand = { x: p.tx + dir.x, y: p.ty + dir.y };
      const open = openNeighbours(state.walls, state.cols, state.rows, p.tx, p.ty, blockedSet());
      if (open.some((c) => c.x === cand.x && c.y === cand.y)) next = cand;
      else if (cand.x === state.gateCell.x && cand.y === state.gateCell.y) {
        tryOpenGate();
        if (state.gateOpen) next = cand;
        else { toast('Locked. The brass key opens this gate.', '#ffb347', 1.6); sfx.bump(); }
      }
      if (dir.x !== 0) p.facing = dir.x;
    } else if (clickPath.length) {
      next = clickPath.shift();
      if (next.x !== p.tx) p.facing = Math.sign(next.x - p.tx);
    }
    if (next) {
      p.tx = next.x;
      p.ty = next.y;
      p.moving = true;
    } else {
      p.moving = false;
    }
  }
  if (p.moving) {
    let speed = 4.3;
    if (p.dashing) speed = 7.6;
    if (state.slowTime > 0) speed *= 0.45;
    const dx = p.tx - p.px;
    const dy = p.ty - p.py;
    const dist = Math.hypot(dx, dy);
    const step = speed * dt;
    if (step >= dist) {
      p.px = p.tx; p.py = p.ty;
      onEnterCell({ x: p.tx, y: p.ty });
    } else {
      p.px += (dx / dist) * step;
      p.py += (dy / dist) * step;
    }
  }
}

function updateSentinels(dt) {
  const pc = playerCell();
  for (const s of state.sentinels) {
    s.repath -= dt;
    const cellDist = Math.abs(Math.round(s.px) - pc.x) + Math.abs(Math.round(s.py) - pc.y);
    s.chasing = cellDist <= 7;
    const atTarget = Math.abs(s.px - s.tx) < 0.001 && Math.abs(s.py - s.ty) < 0.001;
    if (atTarget) {
      s.px = s.tx; s.py = s.ty;
      if (!s.path.length || s.repath <= 0) {
        s.repath = 0.8;
        const from = { x: s.tx, y: s.ty };
        let goal = pc;
        if (!s.chasing) {
          goal = {
            x: Math.max(0, Math.min(state.cols - 1, s.tx + Math.floor(Math.sin(state.time * 0.7 + s.phase) * 6))),
            y: Math.max(0, Math.min(state.rows - 1, s.ty + Math.floor(Math.cos(state.time * 0.5 + s.phase) * 5))),
          };
        }
        s.path = findPath(state.walls, state.cols, state.rows, from, goal, blockedSet()) || [];
      }
      const next = s.path.shift();
      if (next) { s.tx = next.x; s.ty = next.y; }
    } else {
      const dx = s.tx - s.px;
      const dy = s.ty - s.py;
      const dist = Math.hypot(dx, dy);
      const step = s.speed * (s.chasing ? 1.18 : 0.8) * dt;
      if (step >= dist) { s.px = s.tx; s.py = s.ty; }
      else { s.px += (dx / dist) * step; s.py += (dy / dist) * step; }
    }
    const touch = Math.hypot(s.px - state.player.px, s.py - state.player.py);
    if (touch < 0.42 && state.invuln <= 0 && !state.player.dashing && state.mode === 'play') {
      caughtBySentinel();
      return;
    }
  }
}

function updateParticles(dt) {
  for (const p of state.particles) {
    p.drift += dt * 0.7;
    p.x += Math.cos(p.drift) * p.speed * dt;
    p.y += Math.sin(p.drift * 1.3) * p.speed * dt - 3 * dt;
    const maxX = (state.cols * 2 + 1) * TILE_PX;
    const maxY = (state.rows * 2 + 1) * TILE_PX;
    if (p.x < 0) p.x += maxX;
    if (p.x > maxX) p.x -= maxX;
    if (p.y < 0) p.y += maxY;
    if (p.y > maxY) p.y -= maxY;
  }
}

function camera() {
  const c = cellCenter(state.player.px, state.player.py);
  const worldW = (state.cols * 2 + 1) * TILE_PX;
  const worldH = (state.rows * 2 + 1) * TILE_PX;
  const clamp = (v, world, view) => world <= view ? (world - view) / 2 : Math.max(0, Math.min(world - view, v));
  return {
    x: clamp(c.x - VIEW_W / 2, worldW, VIEW_W),
    y: clamp(c.y - VIEW_H / 2 + 30, worldH, VIEW_H),
  };
}

function draw() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const scale = Math.min(w / VIEW_W, h / VIEW_H);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#0b1026';
  ctx.fillRect(0, 0, w, h);
  ctx.translate((w - VIEW_W * scale) / 2, (h - VIEW_H * scale) / 2);
  ctx.scale(scale, scale);
  drawWorld(ctx, state, camera(), VIEW_W, VIEW_H);
  drawHud(ctx, state, VIEW_W);
  if (state.mode === 'title') drawTitle(ctx, state, VIEW_W, VIEW_H);
  if (state.mode === 'clear') drawClear(ctx, state, VIEW_W, VIEW_H, false);
  if (state.mode === 'win') drawClear(ctx, state, VIEW_W, VIEW_H, true);
  if (state.mode === 'pause') {
    ctx.fillStyle = 'rgba(8,10,34,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#ffe066';
    ctx.font = 'bold 54px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2);
  }
  if (state.invuln > 0 && state.mode === 'play') {
    ctx.fillStyle = 'rgba(255,60,80,' + (0.10 + 0.08 * Math.sin(state.time * 18)) + ')';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  if (state.mode === 'play' && !SHOT) {
    state.elapsed += dt;
    updatePlayer(dt);
    if (state.mode === 'play') updateSentinels(dt);
  }
  updateParticles(dt);
  draw();
  requestAnimationFrame(frame);
}

function startPlay() {
  unlockAudio();
  if (state.mode === 'title') {
    state.mode = 'play';
    toast(state.level.objective, '#ffe9a8', 3.2);
  } else if (state.mode === 'clear') {
    const score = state.score;
    setupLevel(state.levelIndex + 1, false);
    state.score = score;
    state.mode = 'play';
    toast(state.level.name + ' — ' + state.level.objective, '#ffe9a8', 3.4);
  } else if (state.mode === 'win') {
    setupLevel(0, false);
    state.mode = 'play';
  }
}

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
};
window.addEventListener('keydown', (e) => {
  unlockAudio();
  if (KEYMAP[e.code]) {
    keys.add(KEYMAP[e.code]);
    if (state.mode === 'title') startPlay();
    e.preventDefault();
  } else if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    if (state.mode === 'play' && state.dashCooldown <= 0) {
      state.dashTime = 0.42;
      state.dashCooldown = 1.6;
      sfx.dash();
    }
    e.preventDefault();
  } else if (e.code === 'Enter') {
    startPlay();
  } else if (e.code === 'KeyP') {
    if (state.mode === 'play') state.mode = 'pause';
    else if (state.mode === 'pause') state.mode = 'play';
  } else if (e.code === 'KeyR' && state.mode === 'play') {
    const score = state.score;
    setupLevel(state.levelIndex, false);
    state.score = score;
    state.mode = 'play';
    toast('Back to the entrance. The lantern relights.', '#ffe9a8', 2.2);
  }
});
window.addEventListener('keyup', (e) => {
  if (KEYMAP[e.code]) keys.delete(KEYMAP[e.code]);
});

canvas.addEventListener('pointerdown', (e) => {
  unlockAudio();
  if (state.mode !== 'play') { startPlay(); return; }
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / VIEW_W, rect.height / VIEW_H);
  const vx = (e.clientX - rect.left - (rect.width - VIEW_W * scale) / 2) / scale;
  const vy = (e.clientY - rect.top - (rect.height - VIEW_H * scale) / 2) / scale;
  const cam = camera();
  const wx = vx + cam.x;
  const wy = vy + cam.y;
  const cell = {
    x: Math.max(0, Math.min(state.cols - 1, Math.floor((wx / TILE_PX - 1) / 2))),
    y: Math.max(0, Math.min(state.rows - 1, Math.floor((wy / TILE_PX - 1) / 2))),
  };
  const path = findPath(state.walls, state.cols, state.rows, playerCell(), cell, blockedSet());
  if (path && path.length) {
    clickPath = path;
    toast('Path set: ' + path.length + ' steps.', '#dbe7ff', 1.2);
  } else {
    toast('No open path there — a wall or the locked gate blocks it.', '#ffb347', 1.8);
    sfx.bump();
  }
});

// Screenshot staging: ?shot=cover|title|gate|clear renders a real, dense,
// mid-run moment of the game's own code for the dossier screenshots.
function stageShot(name) {
  const exploreAll = () => {
    for (let y = 0; y < state.rows; y++) {
      for (let x = 0; x < state.cols; x++) state.explored.add(x + ',' + y);
    }
  };
  const placePlayer = (cell, facing) => {
    state.player.px = cell.x;
    state.player.py = cell.y;
    state.player.tx = cell.x;
    state.player.ty = cell.y;
    state.player.facing = facing || 1;
    state.player.moving = true;
  };
  const collectSome = (n) => {
    let got = 0;
    for (const gem of state.gems) {
      if (got >= n) break;
      gem.taken = true;
      got++;
    }
    state.gemsGot = got;
  };
  if (name === 'title') {
    setupLevel(0, false);
    exploreAll();
    placePlayer(state.solution[Math.floor(state.solution.length * 0.45)], 1);
    state.elapsed = 0; state.steps = 0; state.score = 0;
    state.mode = 'title';
  } else if (name === 'gate') {
    // Pick a descent whose gate and portal both sit away from the frame edge.
    for (const idx of [1, 3, 4, 0, 2]) {
      setupLevel(idx, false);
      const g = state.gateCell;
      const e = state.exitCell;
      if (g.x >= 4 && g.x <= state.cols - 4 && g.y >= 3 && g.y <= state.rows - 4 && e.y >= 3) break;
    }
    exploreAll();
    const gateIdx = state.solution.findIndex((c) => c.x === state.gateCell.x && c.y === state.gateCell.y);
    placePlayer(state.solution[Math.max(0, gateIdx - 2)], 1);
    state.keyTaken = true;
    state.hasKey = true;
    collectSome(9);
    state.elapsed = 74; state.steps = 118; state.score = 1240;
    if (state.sentinels[0]) {
      const behind = state.solution[Math.max(0, gateIdx - 6)];
      state.sentinels[0].px = behind.x;
      state.sentinels[0].py = behind.y;
      state.sentinels[0].tx = behind.x;
      state.sentinels[0].ty = behind.y;
      state.sentinels[0].chasing = true;
    }
    state.mode = 'play';
    toast('Brass key in paw — the LOCKED GATE is just ahead!', '#ffd166', 99);
  } else if (name === 'clear') {
    setupLevel(2, false);
    exploreAll();
    placePlayer(state.exitCell, 1);
    state.keyTaken = true;
    state.gateOpen = true;
    collectSome(17);
    state.elapsed = 132; state.steps = 214; state.score = 3860;
    state.lastStars = 3;
    state.mode = 'clear';
  } else { // cover: mid-run, gate open, portal in sight, sentinel closing in
    // Search the descents for one whose portal sits fully in frame, then
    // pick a solution cell near it but away from the map edge, so the fox
    // sits centre-frame with the EXIT portal beside it.
    let coverIdx = -1;
    for (const idx of [1, 3, 4, 0, 2]) {
      setupLevel(idx, false);
      const e = state.exitCell;
      if (e.y < 2) continue;
      for (let i = state.solution.length - 3; i > 6; i--) {
        const c = state.solution[i];
        // Simulate the clamped camera: fox centre-frame, portal fully in
        // frame beside it — not behind the HUD or the minimap.
        const worldW = (state.cols * 2 + 1) * TILE_PX;
        const worldH = (state.rows * 2 + 1) * TILE_PX;
        const pc = cellCenter(c.x, c.y);
        const ec = cellCenter(e.x, e.y);
        const clampCam = (v, world, view) => world <= view ? (world - view) / 2 : Math.max(0, Math.min(world - view, v));
        const camX = clampCam(pc.x - VIEW_W / 2, worldW, VIEW_W);
        const camY = clampCam(pc.y - VIEW_H / 2 + 30, worldH, VIEW_H);
        const foxSx = pc.x - camX;
        const foxSy = pc.y - camY;
        const exitSx = ec.x - camX;
        const exitSy = ec.y - camY;
        const inFrame = foxSx >= 300 && foxSx <= 920 && foxSy >= 280 && foxSy <= 600 &&
          exitSx >= 200 && exitSx <= 1020 && exitSy >= 290 && exitSy <= 620 &&
          Math.hypot(exitSx - foxSx, exitSy - foxSy) >= 150;
        if (inFrame) { coverIdx = i; break; }
      }
      if (coverIdx >= 0) break;
    }
    if (coverIdx < 0) coverIdx = state.solution.length - 4;
    exploreAll();
    placePlayer(state.solution[coverIdx], 1);
    state.keyTaken = true;
    state.gateOpen = true;
    collectSome(11);
    state.elapsed = 96; state.steps = 156; state.score = 2180;
    state.hearts = 3;
    state.dashCooldown = 0;
    if (state.sentinels[0]) {
      const behind = state.solution[Math.max(0, coverIdx - 5)];
      state.sentinels[0].px = behind.x;
      state.sentinels[0].py = behind.y;
      state.sentinels[0].tx = behind.x;
      state.sentinels[0].ty = behind.y;
      state.sentinels[0].chasing = true;
    }
    state.mode = 'play';
    toast('Gate open! The golden EXIT portal is in sight!', '#ffe066', 99);
  }
  state.time = 12.5;
}

setupLevel(0, false);
if (SHOT) stageShot(SHOT);
requestAnimationFrame(frame);
