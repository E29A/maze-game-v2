// Seeded cavern-maze generation and pathfinding for Emberdeep.
// Every level is a perfect maze carved by a recursive backtracker, then braided
// with a few loops so a wrong turn costs time instead of ending the run.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export const DIRS = [
  { x: 1, y: 0, name: 'east' },
  { x: -1, y: 0, name: 'west' },
  { x: 0, y: 1, name: 'south' },
  { x: 0, y: -1, name: 'north' },
];

export function carveMaze(cols, rows, seed) {
  const rng = makeRng(seed);
  // walls[y][x] = {n,e,s,w} booleans; cells start fully walled.
  const walls = [];
  for (let y = 0; y < rows; y++) {
    const row = [];
    for (let x = 0; x < cols; x++) row.push({ n: true, e: true, s: true, w: true, seen: false });
    walls.push(row);
  }
  const stack = [{ x: 0, y: 0 }];
  walls[0][0].seen = true;
  const opposite = { n: 's', s: 'n', e: 'w', w: 'e' };
  const step = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = [];
    for (const d of ['n', 'e', 's', 'w']) {
      const nx = cur.x + step[d][0];
      const ny = cur.y + step[d][1];
      if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && !walls[ny][nx].seen) {
        options.push({ d, nx, ny });
      }
    }
    if (!options.length) { stack.pop(); continue; }
    const pick = options[Math.floor(rng() * options.length)];
    walls[cur.y][cur.x][pick.d] = false;
    walls[pick.ny][pick.nx][opposite[pick.d]] = false;
    walls[pick.ny][pick.nx].seen = true;
    stack.push({ x: pick.nx, y: pick.ny });
  }
  // Braid: knock out extra walls so sentinels can be dodged around loops.
  const braids = Math.floor(cols * rows * 0.07);
  for (let i = 0; i < braids; i++) {
    const x = 1 + Math.floor(rng() * (cols - 2));
    const y = 1 + Math.floor(rng() * (rows - 2));
    const d = rng() < 0.5 ? 'e' : 's';
    const nx = x + step[d][0];
    const ny = y + step[d][1];
    walls[y][x][d] = false;
    walls[ny][nx][opposite[d]] = false;
  }
  return walls;
}

export function openNeighbours(walls, cols, rows, x, y, blocked) {
  const out = [];
  const cell = walls[y][x];
  const tries = [
    ['n', x, y - 1], ['s', x, y + 1], ['e', x + 1, y], ['w', x - 1, y],
  ];
  for (const [d, nx, ny] of tries) {
    if (cell[d]) continue;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
    if (blocked && blocked.has(nx + ',' + ny)) continue;
    out.push({ x: nx, y: ny });
  }
  return out;
}

// Breadth-first shortest path; returns list of cells after the start, or null.
export function findPath(walls, cols, rows, from, to, blocked) {
  if (from.x === to.x && from.y === to.y) return [];
  const key = (x, y) => x + ',' + y;
  const came = new Map([[key(from.x, from.y), null]]);
  const queue = [{ x: from.x, y: from.y }];
  while (queue.length) {
    const cur = queue.shift();
    for (const nb of openNeighbours(walls, cols, rows, cur.x, cur.y, blocked)) {
      const k = key(nb.x, nb.y);
      if (came.has(k)) continue;
      came.set(k, cur);
      if (nb.x === to.x && nb.y === to.y) {
        const path = [];
        let node = nb;
        while (node && !(node.x === from.x && node.y === from.y)) {
          path.unshift({ x: node.x, y: node.y });
          node = came.get(key(node.x, node.y));
        }
        return path;
      }
      queue.push(nb);
    }
  }
  return null;
}

// Distance field from a cell, used to place the key, gems and sentinels far
// from the start and off the direct route so detours pay.
export function distanceField(walls, cols, rows, from, blocked) {
  const dist = new Map([[from.x + ',' + from.y, 0]]);
  const queue = [{ x: from.x, y: from.y }];
  while (queue.length) {
    const cur = queue.shift();
    const d = dist.get(cur.x + ',' + cur.y);
    for (const nb of openNeighbours(walls, cols, rows, cur.x, cur.y, blocked)) {
      const k = nb.x + ',' + nb.y;
      if (dist.has(k)) continue;
      dist.set(k, d + 1);
      queue.push(nb);
    }
  }
  return dist;
}

export function farthestCell(dist, cols, rows, exclude) {
  let best = { x: cols - 1, y: rows - 1 };
  let bestD = -1;
  for (const [k, d] of dist) {
    if (exclude && exclude.has(k)) continue;
    if (d > bestD) {
      bestD = d;
      const [x, y] = k.split(',').map(Number);
      best = { x, y };
    }
  }
  return best;
}
