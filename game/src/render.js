// Emberdeep renderer: a pseudo-3D crystal cavern drawn on one canvas.
// Maze walls are raised stone blocks with lit tops, shadowed faces, crystals
// and moss; the ember fox, stone sentinels, gems, key, gate and the golden
// portal are all drawn as layered vector shapes, big enough to read at a glance.

import { WALL_H } from './levels.js';

export const TILE_PX = 38;                 // one wall/floor tile, world pixels
export const cellCenter = (cx, cy) => ({
  x: (2 * cx + 1) * TILE_PX + TILE_PX / 2,
  y: (2 * cy + 1) * TILE_PX + TILE_PX / 2,
});

// Deterministic per-tile hash so decor never flickers between frames.
function hash2(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + (salt || 0) * 974634211) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function crystal(ctx, x, y, size, color, lean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean || 0);
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.92;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.34, -size * 0.25);
  ctx.lineTo(size * 0.22, 0);
  ctx.lineTo(-size * 0.22, 0);
  ctx.lineTo(-size * 0.34, -size * 0.25);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.16, -size * 0.3);
  ctx.lineTo(0, 0);
  ctx.lineTo(-size * 0.14, -size * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawFloorTile(ctx, gx, gy, pal, t) {
  const x = gx * TILE_PX;
  const y = gy * TILE_PX;
  ctx.fillStyle = (gx + gy) % 2 === 0 ? pal.floorA : pal.floorB;
  ctx.fillRect(x, y, TILE_PX, TILE_PX);
  ctx.strokeStyle = pal.grout;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, TILE_PX - 2, TILE_PX - 2);
  const h = hash2(gx, gy, 7);
  if (h < 0.16) { // glowing rune crack
    ctx.strokeStyle = pal.crystal;
    ctx.globalAlpha = 0.35 + 0.2 * Math.sin(t * 2 + gx + gy);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 6, y + TILE_PX - 8);
    ctx.lineTo(x + TILE_PX * 0.45, y + TILE_PX * 0.55);
    ctx.lineTo(x + TILE_PX - 7, y + 9);
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else if (h < 0.3) { // pebbles
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.beginPath();
    ctx.arc(x + 10 + h * 60, y + 12 + h * 40, 3, 0, 7);
    ctx.arc(x + TILE_PX - 11, y + TILE_PX - 10, 2.2, 0, 7);
    ctx.fill();
  } else if (h < 0.4) { // tiny mushrooms
    ctx.fillStyle = pal.moss;
    ctx.beginPath();
    ctx.arc(x + TILE_PX - 9, y + TILE_PX - 8, 5, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#f4ead8';
    ctx.fillRect(x + TILE_PX - 10.5, y + TILE_PX - 8, 3, 5);
  }
}

function drawWallBlock(ctx, gx, gy, pal, t, southOpen) {
  const x = gx * TILE_PX;
  const y = gy * TILE_PX;
  // Shadow cast onto the corridor below.
  if (southOpen) {
    const grad = ctx.createLinearGradient(0, y + TILE_PX, 0, y + TILE_PX + 26);
    grad.addColorStop(0, 'rgba(0,0,0,0.45)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y + TILE_PX, TILE_PX, 26);
  }
  // Front face (the tall south side gives the 2.5D height).
  ctx.fillStyle = pal.wallFace;
  ctx.fillRect(x, y + TILE_PX - WALL_H, TILE_PX, WALL_H);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(x, y + TILE_PX - 7, TILE_PX, 7);
  // Brick seams on the face.
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y + TILE_PX - WALL_H / 2);
  ctx.lineTo(x + TILE_PX, y + TILE_PX - WALL_H / 2);
  const seamX = x + ((gx + gy) % 2 === 0 ? TILE_PX * 0.5 : TILE_PX * 0.25);
  ctx.moveTo(seamX, y + TILE_PX - WALL_H);
  ctx.lineTo(seamX, y + TILE_PX - WALL_H / 2);
  ctx.moveTo(x + TILE_PX - seamX + x, y + TILE_PX - WALL_H / 2);
  ctx.lineTo(x + TILE_PX - seamX + x, y + TILE_PX);
  ctx.stroke();
  // Lit top slab: a full tile lifted by the wall height, slightly overhanging,
  // so each block reads chunky and the corridors stay readable between them.
  ctx.fillStyle = pal.wallTop;
  roundRect(ctx, x - 1.5, y - WALL_H, TILE_PX + 3, TILE_PX, 6);
  ctx.fill();
  ctx.strokeStyle = pal.wallEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, x + 3, y - WALL_H + 3, TILE_PX - 6, 7, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  roundRect(ctx, x + 3, y + TILE_PX - WALL_H - 8, TILE_PX - 6, 5, 2);
  ctx.fill();
  // Decor: crystals and moss growing on some wall tops.
  const h = hash2(gx, gy, 21);
  if (h < 0.34) {
    const cx = x + 9 + hash2(gx, gy, 22) * (TILE_PX - 18);
    const col = h < 0.2 ? pal.crystal : pal.crystal2;
    crystal(ctx, cx, y - WALL_H + 24, 15 + hash2(gx, gy, 23) * 13, col, (hash2(gx, gy, 24) - 0.5) * 0.5);
    crystal(ctx, cx + 9, y - WALL_H + 25, 9, col, 0.35);
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.16 + 0.07 * Math.sin(t * 3 + gx * 2 + gy);
    ctx.beginPath();
    ctx.arc(cx, y - WALL_H + 16, 20, 0, 7);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (h < 0.52) {
    ctx.fillStyle = pal.moss;
    ctx.globalAlpha = 0.85;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(x + 7 + hash2(gx, gy, 30 + i) * (TILE_PX - 14), y - WALL_H + 8 + hash2(gx, gy, 40 + i) * 18, 4.5, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

export function drawGem(ctx, x, y, t, big) {
  const bob = Math.sin(t * 3.2 + x * 0.05) * 3;
  const s = big ? 15 : 11;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = 'rgba(87,230,255,0.25)';
  ctx.beginPath(); ctx.arc(0, 0, s + 9, 0, 7); ctx.fill();
  const grad = ctx.createLinearGradient(0, -s, 0, s);
  grad.addColorStop(0, '#bffbff');
  grad.addColorStop(0.5, '#37c8ff');
  grad.addColorStop(1, '#1b6fe0');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -s); ctx.lineTo(s * 0.75, -s * 0.15); ctx.lineTo(0, s); ctx.lineTo(-s * 0.75, -s * 0.15);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#e8fdff'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.moveTo(0, -s); ctx.lineTo(s * 0.34, -s * 0.15); ctx.lineTo(0, s * 0.35); ctx.lineTo(-s * 0.34, -s * 0.15);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawKey(ctx, x, y, t) {
  const bob = Math.sin(t * 2.6) * 4;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(-0.5 + Math.sin(t * 2) * 0.12);
  ctx.fillStyle = 'rgba(255,209,102,0.3)';
  ctx.beginPath(); ctx.arc(0, 0, 30, 0, 7); ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(-13, 0, 11, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(24, 0); ctx.stroke();
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(16, 0); ctx.lineTo(16, 11);
  ctx.moveTo(24, 0); ctx.lineTo(24, 13);
  ctx.stroke();
  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(-13, 0, 11, Math.PI * 0.9, Math.PI * 1.7); ctx.stroke();
  ctx.restore();
}

export function drawGate(ctx, x, y, t, open) {
  const w = 84;
  const h = 96;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 6, w * 0.55, 12, 0, 0, 7); ctx.fill();
  // Stone pillars.
  for (const sx of [-1, 1]) {
    ctx.fillStyle = '#4a3a72';
    roundRect(ctx, sx * w / 2 - 11, -h, 22, h, 6); ctx.fill();
    ctx.fillStyle = '#6a55a0';
    roundRect(ctx, sx * w / 2 - 13, -h - 8, 26, 14, 5); ctx.fill();
    crystal(ctx, sx * w / 2, -h - 6, 17, '#ffd166', sx * 0.18);
  }
  // Architrave with a carved sign.
  ctx.fillStyle = '#55448a';
  roundRect(ctx, -w / 2 - 8, -h - 4, w + 16, 20, 7); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(open ? 'OPEN GATE' : 'LOCKED GATE', 0, -h + 11);
  if (!open) {
    // Golden bars.
    for (let i = -3; i <= 3; i++) {
      const bx = i * 11;
      const grad = ctx.createLinearGradient(bx - 3, 0, bx + 3, 0);
      grad.addColorStop(0, '#b8860b');
      grad.addColorStop(0.5, '#ffe066');
      grad.addColorStop(1, '#b8860b');
      ctx.fillStyle = grad;
      ctx.fillRect(bx - 3, -h + 16, 6, h - 16);
      ctx.beginPath();
      ctx.moveTo(bx - 4, -h + 16); ctx.lineTo(bx, -h + 6); ctx.lineTo(bx + 4, -h + 16);
      ctx.fill();
    }
    ctx.fillStyle = '#d9a521';
    ctx.fillRect(-w / 2 + 4, -h * 0.55, w - 8, 7);
    ctx.fillRect(-w / 2 + 4, -22, w - 8, 7);
    // Big padlock, gently swinging.
    ctx.save();
    ctx.translate(0, -h * 0.5);
    ctx.rotate(Math.sin(t * 1.8) * 0.07);
    ctx.strokeStyle = '#e8e8f2'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(0, -8, 11, Math.PI, 0); ctx.stroke();
    const lg = ctx.createLinearGradient(0, -8, 0, 22);
    lg.addColorStop(0, '#ffe066'); lg.addColorStop(1, '#c9920e');
    ctx.fillStyle = lg;
    roundRect(ctx, -16, -8, 32, 30, 6); ctx.fill();
    ctx.strokeStyle = '#8a6508'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#5e4503';
    ctx.beginPath(); ctx.arc(0, 4, 5, 0, 7); ctx.fill();
    ctx.fillRect(-2.5, 4, 5, 9);
    ctx.restore();
  }
  ctx.restore();
}

export function drawPortal(ctx, x, y, t, unlocked) {
  ctx.save();
  ctx.translate(x, y);
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);
  // Light beam shooting up so the exit is findable from anywhere.
  const beam = ctx.createLinearGradient(0, -340, 0, 0);
  beam.addColorStop(0, 'rgba(255,209,102,0)');
  beam.addColorStop(1, 'rgba(255,209,102,' + (unlocked ? 0.4 : 0.18) + ')');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(-13, -70); ctx.lineTo(13, -70); ctx.lineTo(34, -340); ctx.lineTo(-34, -340);
  ctx.closePath(); ctx.fill();
  // Ground glow + shadow.
  ctx.fillStyle = 'rgba(255,190,60,' + (0.22 + pulse * 0.12) + ')';
  ctx.beginPath(); ctx.ellipse(0, 8, 62, 18, 0, 0, 7); ctx.fill();
  // Stone ring.
  ctx.strokeStyle = '#6a55a0';
  ctx.lineWidth = 13;
  ctx.beginPath(); ctx.ellipse(0, -58, 40, 58, 0, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#8a74c4';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(0, -58, 40, 58, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
  // Swirling golden doorway.
  const swirl = ctx.createRadialGradient(0, -58, 4, 0, -58, 56);
  swirl.addColorStop(0, '#fff8dc');
  swirl.addColorStop(0.45, unlocked ? '#ffd166' : '#c9a44e');
  swirl.addColorStop(0.8, unlocked ? '#ff9e2c' : '#8a6d2f');
  swirl.addColorStop(1, 'rgba(255,140,0,0.15)');
  ctx.fillStyle = swirl;
  ctx.beginPath(); ctx.ellipse(0, -58, 34, 52, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const a = t * 1.7 + i * 2.1;
    ctx.beginPath();
    ctx.ellipse(0, -58, 26 - i * 6, 42 - i * 9, 0, a, a + 1.7);
    ctx.stroke();
  }
  // Crystals crowning the ring.
  crystal(ctx, -38, -104, 24, '#ffd166', -0.3);
  crystal(ctx, 38, -104, 24, '#ffd166', 0.3);
  crystal(ctx, 0, -118, 30, '#ffe9a8', 0);
  // EXIT sign, big and unclipped.
  ctx.fillStyle = '#2a1a4d';
  roundRect(ctx, -46, -168, 92, 34, 9); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('EXIT', 0, -144);
  ctx.restore();
}

export function drawTrap(ctx, x, y, t, sprung) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = sprung ? 'rgba(255,94,122,0.35)' : 'rgba(255,94,122,' + (0.65 + 0.3 * Math.sin(t * 4)) + ')';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, 24, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 15, 0, 7); ctx.stroke();
  ctx.fillStyle = sprung ? 'rgba(255,94,122,0.3)' : '#ff5e7a';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + t * 0.6;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 19.5, Math.sin(a) * 19.5, 3.4, 0, 7);
    ctx.fill();
  }
  ctx.restore();
}

export function drawSentinel(ctx, x, y, t, phase, chasing) {
  const bob = Math.sin(t * 5 + phase) * 2.5;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(0, 4 - bob, 30, 9, 0, 0, 7); ctx.fill();
  // Rocky legs.
  ctx.fillStyle = '#3d3358';
  roundRect(ctx, -20, -16, 15, 16, 5); ctx.fill();
  roundRect(ctx, 6, -16, 15, 16, 5); ctx.fill();
  // Massive stone torso.
  const body = ctx.createLinearGradient(0, -78, 0, -10);
  body.addColorStop(0, '#6b5b96');
  body.addColorStop(1, '#453a6b');
  ctx.fillStyle = body;
  roundRect(ctx, -27, -76, 54, 64, 14); ctx.fill();
  ctx.strokeStyle = '#2c2347'; ctx.lineWidth = 3; ctx.stroke();
  // Cracks with ember light.
  ctx.strokeStyle = chasing ? '#ff7a3c' : 'rgba(255,150,80,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-14, -66); ctx.lineTo(-6, -50); ctx.lineTo(-15, -36);
  ctx.moveTo(12, -60); ctx.lineTo(5, -44); ctx.lineTo(13, -28);
  ctx.stroke();
  // Arms like boulders.
  const swing = Math.sin(t * 5 + phase) * 5;
  ctx.fillStyle = '#55487e';
  roundRect(ctx, -42, -68 + swing, 17, 42, 8); ctx.fill();
  roundRect(ctx, 25, -68 - swing, 17, 42, 8); ctx.fill();
  ctx.fillStyle = '#6b5b96';
  ctx.beginPath(); ctx.arc(-33, -24 + swing, 11, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(33, -24 - swing, 11, 0, 7); ctx.fill();
  // Head with glowing eyes.
  ctx.fillStyle = '#7a68a8';
  roundRect(ctx, -19, -102, 38, 32, 10); ctx.fill();
  ctx.strokeStyle = '#2c2347'; ctx.stroke();
  crystal(ctx, 0, -100, 20, chasing ? '#ff5e3c' : '#ff9e2c', 0);
  const eye = chasing ? '#ff3b30' : '#ffb347';
  ctx.fillStyle = eye;
  ctx.shadowColor = eye;
  ctx.shadowBlur = 12;
  ctx.beginPath(); ctx.arc(-8, -86, 4.2, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(8, -86, 4.2, 0, 7); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#2c2347';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-14, -95); ctx.lineTo(-3, -91);
  ctx.moveTo(14, -95); ctx.lineTo(3, -91);
  ctx.stroke();
  ctx.restore();
}

export function drawFox(ctx, x, y, t, facing, moving, dashing) {
  const run = moving ? Math.sin(t * 16) : 0;
  const bob = moving ? Math.abs(Math.sin(t * 16)) * 4 : Math.sin(t * 2.4) * 1.6;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath(); ctx.ellipse(0, 5, 34, 10, 0, 0, 7); ctx.fill();
  ctx.scale(facing, 1);
  ctx.translate(0, -bob);
  if (dashing) { // speed streaks
    ctx.strokeStyle = 'rgba(255,209,102,0.65)';
    ctx.lineWidth = 4;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-52 - i * 10, -34 + i * 14);
      ctx.lineTo(-30 - i * 8, -34 + i * 14);
      ctx.stroke();
    }
  }
  // Huge fluffy tail with a white tip, waving behind.
  const wag = Math.sin(t * (moving ? 10 : 3.4)) * 0.16;
  ctx.save();
  ctx.translate(-24, -30);
  ctx.rotate(-0.55 + wag);
  const tailGrad = ctx.createLinearGradient(0, 0, -52, -34);
  tailGrad.addColorStop(0, '#e86a17');
  tailGrad.addColorStop(0.7, '#f58a2e');
  tailGrad.addColorStop(1, '#fff4e0');
  ctx.fillStyle = tailGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-30, -6, -56, -22, -58, -42);
  ctx.bezierCurveTo(-40, -48, -14, -34, 4, -14);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  // Legs.
  ctx.fillStyle = '#c6530f';
  const legSwing = moving ? run * 10 : 0;
  roundRect(ctx, -20 + legSwing, -18, 10, 18, 5); ctx.fill();
  roundRect(ctx, 12 - legSwing, -18, 10, 18, 5); ctx.fill();
  ctx.fillStyle = '#8a3a08';
  roundRect(ctx, -21 + legSwing, -5, 12, 6, 3); ctx.fill();
  roundRect(ctx, 11 - legSwing, -5, 12, 6, 3); ctx.fill();
  // Body: warm orange with a cream belly.
  const bodyGrad = ctx.createLinearGradient(0, -58, 0, -12);
  bodyGrad.addColorStop(0, '#ffa03c');
  bodyGrad.addColorStop(1, '#e86a17');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath(); ctx.ellipse(0, -36, 34, 24, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff0d8';
  ctx.beginPath(); ctx.ellipse(6, -26, 22, 13, 0, 0, 7); ctx.fill();
  // Teal scarf, fluttering.
  ctx.fillStyle = '#12b5a5';
  ctx.beginPath();
  ctx.moveTo(14, -54);
  ctx.quadraticCurveTo(-8 - Math.sin(t * 7) * 5, -48, -26, -36 + Math.sin(t * 7) * 4);
  ctx.quadraticCurveTo(-6, -40, 12, -42);
  ctx.closePath(); ctx.fill();
  // Head: big, round, unmistakable.
  ctx.fillStyle = '#ffa03c';
  ctx.beginPath(); ctx.arc(26, -62, 24, 0, 7); ctx.fill();
  // Ears with dark tips.
  for (const [ex, tilt] of [[12, -0.25], [36, 0.3]]) {
    ctx.save();
    ctx.translate(ex, -80);
    ctx.rotate(tilt);
    ctx.fillStyle = '#e86a17';
    ctx.beginPath();
    ctx.moveTo(-9, 6); ctx.lineTo(0, -24); ctx.lineTo(10, 6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5e2b06';
    ctx.beginPath();
    ctx.moveTo(-4.5, -8); ctx.lineTo(0, -24); ctx.lineTo(5, -8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd9b0';
    ctx.beginPath();
    ctx.moveTo(-4, 4); ctx.lineTo(0, -12); ctx.lineTo(4.5, 4);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // Cream muzzle, nose, eye, cheek.
  ctx.fillStyle = '#fff4e0';
  ctx.beginPath(); ctx.ellipse(40, -52, 15, 11, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#33200f';
  ctx.beginPath(); ctx.ellipse(52, -56, 5, 4, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(30, -66, 4.6, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(31.6, -67.6, 1.7, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,120,120,0.55)';
  ctx.beginPath(); ctx.arc(20, -54, 6, 0, 7); ctx.fill();
  // The foxfire lantern, swinging from a little branch in its paw.
  const swing = Math.sin(t * (moving ? 8 : 2.6)) * 0.22;
  ctx.save();
  ctx.translate(34, -34);
  ctx.rotate(swing);
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(16, 8); ctx.stroke();
  const glow = ctx.createRadialGradient(18, 24, 2, 18, 24, 46);
  glow.addColorStop(0, 'rgba(255,224,130,0.85)');
  glow.addColorStop(0.4, 'rgba(255,180,60,0.35)');
  glow.addColorStop(1, 'rgba(255,160,40,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(18, 24, 46, 0, 7); ctx.fill();
  ctx.fillStyle = '#3a2a12';
  roundRect(ctx, 9, 10, 18, 6, 3); ctx.fill();
  roundRect(ctx, 9, 34, 18, 6, 3); ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  roundRect(ctx, 11, 16, 14, 18, 4); ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.moveTo(18, 19);
  ctx.quadraticCurveTo(24, 27, 18, 33);
  ctx.quadraticCurveTo(12, 27, 18, 19);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

// Whole-world pass: floors, then walls and actors interleaved by row so tall
// blocks occlude what stands behind them, then light and particles on top.
export function drawWorld(ctx, state, cam, viewW, viewH) {
  const pal = state.level.palette;
  const t = state.time;
  ctx.fillStyle = pal.deep;
  ctx.fillRect(0, 0, viewW, viewH);
  const gridW = state.cols * 2 + 1;
  const gridH = state.rows * 2 + 1;
  const gx0 = Math.max(0, Math.floor(cam.x / TILE_PX) - 1);
  const gy0 = Math.max(0, Math.floor(cam.y / TILE_PX) - 1);
  const gx1 = Math.min(gridW - 1, Math.ceil((cam.x + viewW) / TILE_PX) + 1);
  const gy1 = Math.min(gridH - 1, Math.ceil((cam.y + viewH) / TILE_PX) + 1);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  for (let gy = gy0; gy <= gy1; gy++) {
    for (let gx = gx0; gx <= gx1; gx++) {
      if (!state.solid[gy][gx]) drawFloorTile(ctx, gx, gy, pal, t);
    }
  }
  // Actors bucketed by the tile row their feet stand in.
  const actors = [];
  const push = (wy, fn) => actors.push({ row: Math.floor(wy / TILE_PX), wy, fn });
  for (const trap of state.traps) {
    const c = cellCenter(trap.x, trap.y);
    push(c.y + 16, () => drawTrap(ctx, c.x, c.y + 14, t, trap.sprung));
  }
  for (const gem of state.gems) {
    if (gem.taken) continue;
    const c = cellCenter(gem.x, gem.y);
    push(c.y + 10, () => drawGem(ctx, c.x, c.y, t, gem.big));
  }
  if (!state.keyTaken) {
    const c = cellCenter(state.keyCell.x, state.keyCell.y);
    push(c.y + 12, () => drawKey(ctx, c.x, c.y - 6, t));
  }
  {
    const c = cellCenter(state.gateCell.x, state.gateCell.y);
    push(c.y + 22, () => drawGate(ctx, c.x, c.y + 24, t, state.gateOpen));
  }
  {
    const c = cellCenter(state.exitCell.x, state.exitCell.y);
    push(c.y + 24, () => drawPortal(ctx, c.x, c.y + 26, t, state.gateOpen));
  }
  for (const s of state.sentinels) {
    const c = cellCenter(s.px, s.py);
    push(c.y + 8, () => drawSentinel(ctx, c.x, c.y + 14, t, s.phase, s.chasing));
  }
  {
    const c = cellCenter(state.player.px, state.player.py);
    push(c.y + 10, () => drawFox(ctx, c.x, c.y + 16, t, state.player.facing, state.player.moving, state.player.dashing));
  }
  actors.sort((a, b) => a.wy - b.wy);
  let ai = 0;
  for (let gy = gy0; gy <= gy1; gy++) {
    while (ai < actors.length && actors[ai].row < gy) { actors[ai].fn(); ai++; }
    for (let gx = gx0; gx <= gx1; gx++) {
      if (state.solid[gy][gx]) {
        const southOpen = gy + 1 < gridH && !state.solid[gy + 1][gx];
        drawWallBlock(ctx, gx, gy, pal, t, southOpen);
      }
    }
    while (ai < actors.length && actors[ai].row === gy) { actors[ai].fn(); ai++; }
  }
  while (ai < actors.length) { actors[ai].fn(); ai++; }
  // Foxfire particles drifting through the cavern.
  for (const p of state.particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = p.alpha;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Lantern light pool around the fox.
  const pc = cellCenter(state.player.px, state.player.py);
  const light = ctx.createRadialGradient(pc.x, pc.y - 30, 30, pc.x, pc.y - 30, 330);
  light.addColorStop(0, 'rgba(255,205,110,0.20)');
  light.addColorStop(0.6, 'rgba(255,180,80,0.07)');
  light.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = light;
  ctx.fillRect(pc.x - 340, pc.y - 370, 680, 680);
  ctx.restore();
  // Cavern vignette.
  const vig = ctx.createRadialGradient(viewW / 2, viewH / 2, viewH * 0.42, viewW / 2, viewH / 2, viewH * 0.95);
  vig.addColorStop(0, 'rgba(4,6,20,0)');
  vig.addColorStop(1, 'rgba(4,6,20,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, viewW, viewH);
}
