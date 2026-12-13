// The five descents of Emberdeep. Each level is bigger, darker and better
// guarded than the last; the palette shifts so the golden portal always pops.

export const LEVELS = [
  {
    name: 'Level 1 · Crystal Shallows',
    cols: 15, rows: 11, seed: 12071,
    gems: 14, sentinels: 2, traps: 3, timeBonus: 0,
    objective: 'Find the brass key, open the gate, reach the golden portal!',
    palette: {
      deep: '#101a3d', floorA: '#2e4485', floorB: '#38539c', grout: '#141f47',
      wallTop: '#3d5a9e', wallFace: '#26396e', wallEdge: '#6f9be8',
      crystal: '#57e6ff', crystal2: '#ff7ad9', moss: '#37d99a',
    },
  },
  {
    name: 'Level 2 · Amethyst Hollow',
    cols: 17, rows: 12, seed: 88068,
    gems: 18, sentinels: 3, traps: 5, timeBonus: 0,
    objective: 'Amethyst sentinels wake. Dash (Space) slips past their gaze!',
    palette: {
      deep: '#1c1038', floorA: '#45307e', floorB: '#513a92', grout: '#201344',
      wallTop: '#5b3f9e', wallFace: '#3c2970', wallEdge: '#a582ff',
      crystal: '#c792ff', crystal2: '#57e6ff', moss: '#ff9de2',
    },
  },
  {
    name: 'Level 3 · Embervein Deep',
    cols: 19, rows: 13, seed: 41029,
    gems: 22, sentinels: 4, traps: 7, timeBonus: 0,
    objective: 'Rune traps bite. Wrong turns cost lantern-light down here.',
    palette: {
      deep: '#2a0f1e', floorA: '#652540', floorB: '#75304d', grout: '#331222',
      wallTop: '#8e3a54', wallFace: '#5e2740', wallEdge: '#ff9a7a',
      crystal: '#ffb347', crystal2: '#ff5e7a', moss: '#ffd166',
    },
  },
  {
    name: 'Level 4 · Sunken Observatory',
    cols: 21, rows: 14, seed: 66017,
    gems: 26, sentinels: 5, traps: 9, timeBonus: 0,
    objective: 'Star-charts on the walls. The portal sings louder now.',
    palette: {
      deep: '#06222b', floorA: '#175263', floorB: '#1d6377', grout: '#082832',
      wallTop: '#1f6b7a', wallFace: '#144a58', wallEdge: '#5fe8d8',
      crystal: '#5fe8d8', crystal2: '#ffe066', moss: '#7bf1a8',
    },
  },
  {
    name: 'Level 5 · Heart of the Mountain',
    cols: 23, rows: 15, seed: 99031,
    gems: 30, sentinels: 6, traps: 11, timeBonus: 0,
    objective: 'The last gate. Carry the foxfire home, little keeper.',
    palette: {
      deep: '#160b2e', floorA: '#3a2270', floorB: '#462b85', grout: '#1b0f3d',
      wallTop: '#6a3fb5', wallFace: '#472a80', wallEdge: '#ffd166',
      crystal: '#ffd166', crystal2: '#57e6ff', moss: '#ff7ad9',
    },
  },
];

export const TILE = 72;          // world pixels per maze cell
export const WALL_H = 22;        // pseudo-3D wall height in pixels
export const VIEW_W = 1280;
export const VIEW_H = 800;
