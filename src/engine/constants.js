// Game data shared by the rules and the drawing code. Copied from the web game (game.js).
export const COLS = 10;
export const ROWS = 18;
export const RUBBLE = 10;
export const MUD = 11;
export const BRAND = { navy: '#14243a', cream: '#f5f2eb', gold: '#c5a46d' };

export const MATERIALS = [
  { color: '#c9b27c', pattern: 'stone' },     // 0 mawe
  { color: '#4f8fc0', pattern: 'mabati' },    // 1 blue mabati
  { color: '#b5533c', pattern: 'brick' },     // 2 brick
  { color: '#3fb6a8', pattern: 'glass' },     // 3 glass
  { color: '#e08a2e', pattern: 'container' }, // 4 container
  { color: '#8d99a6', pattern: 'steel' },     // 5 steel
  { color: '#9a6b3f', pattern: 'wood' },      // 6 timber
  { color: '#5aa05a', pattern: 'mabati' },    // 7 green mabati
  { color: '#8a63b8', pattern: 'glass' },     // 8 tinted glass
  { color: '#e9c33f', pattern: 'boda' },      // 9 boda boda
  { color: '#6f6a62', pattern: 'rubble' },    // 10 rubble
  { color: '#5b4635', pattern: 'rubble' },    // 11 flood debris
];

// Building materials. w = how often the fundi delivers it.
export const SHAPES = {
  beam:      { mat: 6, w: 9,  m: [[0, 0, 0], [1, 1, 1], [0, 0, 0]] },
  corner:    { mat: 0, w: 9,  m: [[1, 0], [1, 1]] },
  container: { mat: 4, w: 10, m: [[1, 1], [1, 1]] },
  girder:    { mat: 5, w: 9,  m: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]] },
  tee:       { mat: 2, w: 10, m: [[0, 1, 0], [1, 1, 1], [0, 0, 0]] },
  ell:       { mat: 1, w: 10, m: [[0, 0, 1], [1, 1, 1], [0, 0, 0]] },
  jay:       { mat: 7, w: 10, m: [[1, 0, 0], [1, 1, 1], [0, 0, 0]] },
  ess:       { mat: 3, w: 9,  m: [[0, 1, 1], [1, 1, 0], [0, 0, 0]] },
  zed:       { mat: 8, w: 9,  m: [[1, 1, 0], [0, 1, 1], [0, 0, 0]] },
  balcony:   { mat: 0, w: 3,  m: [[1, 0, 1], [1, 1, 1], [0, 0, 0]] },
  boda:      { mat: 9, w: 5,  m: [[1]] },
};
export const SHAPE_KEYS = Object.keys(SHAPES);
export const TOTAL_W = SHAPE_KEYS.reduce((s, k) => s + SHAPES[k].w, 0);

// idle range in seconds, warning and active time in ms. Names and descriptions are in src/i18n.js.
export const TRICKS = {
  kanjo:      { idle: [12, 20], warn: 1600, active: 12000 },
  matatu:     { idle: [9, 15],  warn: 1200, active: 450 },
  liar:       {},
  blackout:   { idle: [13, 20], warn: 1500, active: 7000 },
  flood:      { idle: [15, 22], warn: 2200, active: 600 },
  roundabout: { idle: [12, 18], warn: 1300, active: 8000 },
  stork:      { idle: [13, 19], warn: 1500, active: 700 },
  sinkhole:   { idle: [14, 20], warn: 1800, active: 400 },
};
export const TIMED = Object.keys(TRICKS).filter((k) => TRICKS[k].idle);

export const DISTRICTS = [
  {
    name: 'CBD', target: 6, drop: 800, cheap: 0.10, tricks: ['kanjo'],
    sky: ['#f7b267', '#f27059', '#6d3b6e'], facade: '#d9c8a0',
  },
  {
    name: 'Thika Road', target: 7, drop: 700, cheap: 0.13, tricks: ['matatu'],
    sky: ['#9ad1ff', '#5b8fd6', '#2c3e73'], facade: '#c9d3da',
  },
  {
    name: 'Eastleigh', target: 8, drop: 620, cheap: 0.16, tricks: ['liar', 'kanjo'],
    sky: ['#ffd27a', '#e0803c', '#4a2c4f'], facade: '#e3b98a',
  },
  {
    name: 'Upper Hill', target: 8, drop: 580, cheap: 0.16, tricks: ['blackout', 'matatu'], night: true,
    sky: ['#1d2b53', '#2a2a5a', '#0c0c1e'], facade: '#9fb4c7',
  },
  {
    name: 'Mombasa Road', target: 9, drop: 560, cheap: 0.17, tricks: ['flood', 'kanjo'],
    sky: ['#7f8c9b', '#566273', '#2b3340'], facade: '#b9b3a6',
  },
  {
    name: 'Globe Roundabout', target: 9, drop: 540, cheap: 0.17, tricks: ['roundabout', 'liar'],
    sky: ['#ffc38a', '#c86b8a', '#3c2a5e'], facade: '#d4a5a5',
  },
  {
    name: 'Gikomba', target: 10, drop: 520, cheap: 0.2, tricks: ['stork', 'matatu'],
    sky: ['#bfe3ff', '#7fb4e0', '#3d5a80'], facade: '#c7a57a',
  },
  {
    name: 'Westlands', target: 10, drop: 500, cheap: 0.2, tricks: ['sinkhole', 'blackout', 'kanjo'], night: true,
    sky: ['#3a1c5a', '#1f1b4d', '#0a0a1c'], facade: '#8fa3c9',
  },
  {
    name: 'Nairobi Nzima', target: Infinity, drop: 620, cheap: 0.2, endless: true, night: true,
    tricks: ['kanjo', 'matatu', 'liar', 'blackout', 'flood', 'roundabout', 'stork', 'sinkhole'],
    sky: ['#2a2a5a', '#1b1b3d', '#0c0c1e'], facade: '#c5a46d',
  },
];
