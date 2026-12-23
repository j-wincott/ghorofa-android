// Plays the rules engine headlessly to catch crashes and broken rules.
// Run with: npm run test:engine
import assert from 'node:assert/strict';
import { createGame } from '../src/engine/game.js';
import { COLS, ROWS, DISTRICTS, TRICKS } from '../src/engine/constants.js';
import { LANGS, setLang, t, randomBuildingName } from '../src/i18n.js';
import * as i18n from '../src/i18n.js';

function memoryStore() {
  const m = new Map();
  return { get: (k, d) => (m.has(k) ? m.get(k) : d), set: (k, v) => m.set(k, v) };
}
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const settings = () => ({ pace: 'standard', shake: true, vibrate: true });
let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('ok   ' + name); } catch (e) { console.error('FAIL ' + name + '\n', e); process.exitCode = 1; }
}
const emptyGrid = () => Array.from({ length: ROWS }, () => new Array(COLS).fill(null));
const block = () => ({ mat: 0, cheap: false, illegal: false, loose: false });

test('menu → intro → play', () => {
  const g = createGame({ settings: settings(), store: memoryStore() });
  assert.equal(g.state, 'menu');
  assert.equal(g.overlay.kind, 'menu');
  g.primary();
  assert.equal(g.state, 'intro');
  g.primary();
  assert.equal(g.state, 'play');
  assert.equal(g.overlay, null);
  assert.ok(g.piece);
});

test('a full row completes a floor and things above fall', () => {
  const g = createGame({ settings: settings(), store: memoryStore(), random: seeded(1) });
  g.primary(); g.primary();
  const grid = emptyGrid();
  for (let x = 0; x < COLS - 1; x++) grid[ROWS - 1][x] = block();
  grid[ROWS - 3][0] = block(); // a floating block that should fall after the collapse
  g.debug.setGrid(grid);
  // put a single boda (1x1) in the gap
  const p = g.piece;
  p.m = [[1]]; p.x = COLS - 1; p.y = 0;
  g.actions.drop();
  assert.equal(g.state, 'flash');
  for (let i = 0; i < 100 && g.state !== 'play'; i++) g.update(16);
  assert.equal(g.state, 'play');
  assert.equal(g.floors, 1);
  assert.ok(g.score >= 100);
  assert.ok(g.grid[ROWS - 1][0], 'floating block fell to the floor');
});

test('clearing four floors at once is a penthouse: big score, a coin, a celebration', () => {
  const store = memoryStore();
  const sounds = [], toasts = [];
  const g = createGame({ settings: settings(), store, random: seeded(7), hooks: { sfx: (n, a) => sounds.push([n, a]), toast: (m) => toasts.push(m) } });
  g.primary(); g.primary();
  const grid = emptyGrid();
  for (let y = ROWS - 4; y < ROWS; y++) for (let x = 0; x < COLS - 1; x++) grid[y][x] = block();
  g.debug.setGrid(grid);
  const p = g.piece;
  p.m = [[0, 1, 0, 0], [0, 1, 0, 0], [0, 1, 0, 0], [0, 1, 0, 0]]; p.x = COLS - 2; p.y = 0;
  const kitu = g.kitu;
  g.actions.drop();
  for (let i = 0; i < 20 && g.state === 'flash'; i++) g.update(16);
  assert.equal(g.floors, 4);
  assert.ok(g.score >= 1600, 'score ' + g.score);
  assert.equal(g.kitu, Math.min(3, kitu + 1));
  assert.equal(g.celebration.n, 4);
  assert.equal(store.get('penthouses', 0), 1);
  assert.ok(sounds.some(([n, a]) => n === 'clear' && a === 4));
  assert.ok(toasts.some((m) => m.startsWith('Penthouse!')));
});

test('cheap cement leaves rubble', () => {
  const g = createGame({ settings: settings(), store: memoryStore(), random: seeded(2) });
  g.primary(); g.primary();
  const grid = emptyGrid();
  for (let x = 0; x < COLS - 1; x++) grid[ROWS - 1][x] = { ...block(), cheap: x === 3 };
  g.debug.setGrid(grid);
  const p = g.piece;
  p.m = [[1]]; p.x = COLS - 1; p.y = 0; p.cheap = false;
  g.actions.drop();
  for (let i = 0; i < 100 && g.state !== 'play'; i++) g.update(16);
  assert.equal(g.grid[ROWS - 1][3].mat, 10, 'rubble where the cheap block was');
});

test('a landed piece waits for the lock delay', () => {
  const g = createGame({ settings: settings(), store: memoryStore(), random: seeded(3) });
  g.primary(); g.primary();
  const p = g.piece;
  while (g.actions.down()) { /* lower to the floor */ }
  const before = g.piece;
  g.update(100);
  assert.equal(g.piece, before, 'still movable after 100 ms');
  g.update(450);
  assert.notEqual(g.piece, before, 'set after the delay');
  assert.ok(p);
});

test('kanjo bribe clears illegal marks', () => {
  const g = createGame({ settings: settings(), store: memoryStore(), random: seeded(4) });
  g.primary(); g.primary();
  g.tricks.kanjo.phase = 'active'; g.tricks.kanjo.t = 5000;
  const grid = emptyGrid();
  grid[ROWS - 1][2] = { ...block(), illegal: true };
  g.debug.setGrid(grid);
  g.actions.bribe();
  assert.equal(g.kitu, 0);
  assert.equal(g.tricks.kanjo.phase, 'idle');
  assert.equal(g.grid[ROWS - 1][2].illegal, false);
});

test('a bribe is sometimes a sting that costs a floor', () => {
  let stings = 0, clean = 0;
  for (let seed = 0; seed < 400; seed++) {
    const g = createGame({ settings: settings(), store: memoryStore(), random: seeded(seed) });
    g.primary(); g.primary();
    g.debug.setFloors(3);
    const before = g.score;
    g.tricks.kanjo.phase = 'active'; g.tricks.kanjo.t = 5000;
    g.actions.bribe();
    assert.equal(g.tricks.kanjo.phase, 'idle', 'the kanjo leaves either way');
    if (g.floors === 2) { stings++; assert.ok(g.score <= before); } else { clean++; assert.equal(g.floors, 3); }
  }
  // about one in four
  assert.ok(stings > 60 && stings < 140, 'stings: ' + stings);
  assert.ok(clean > 0);
});

test('finishing the target floors completes the district and unlocks the next', () => {
  const store = memoryStore();
  const g = createGame({ settings: settings(), store, random: seeded(5) });
  g.primary(); g.primary();
  g.debug.setFloors(DISTRICTS[0].target - 1);
  const grid = emptyGrid();
  for (let x = 0; x < COLS - 1; x++) grid[ROWS - 1][x] = block();
  g.debug.setGrid(grid);
  const p = g.piece;
  p.m = [[1]]; p.x = COLS - 1; p.y = 0;
  g.actions.drop();
  for (let i = 0; i < 100 && g.state !== 'levelup'; i++) g.update(16);
  assert.equal(g.state, 'levelup');
  assert.equal(store.get('unlocked', 0), 1);
  g.primary();
  assert.equal(g.state, 'intro');
  assert.equal(g.level, 1);
});

test('every district survives ten minutes of random play without crashing', () => {
  for (let lvl = 0; lvl < DISTRICTS.length; lvl++) {
    const rand = seeded(100 + lvl);
    const store = memoryStore();
    store.set('unlocked', lvl);
    const g = createGame({ settings: settings(), store, random: rand });
    g.pickDistrict(lvl);
    assert.equal(g.level, lvl);
    g.primary();
    let games = 0;
    for (let t = 0; t < 10 * 60 * 1000; t += 16) {
      if (g.state === 'play' && g.piece) {
        const r = rand();
        if (r < 0.05) g.actions.left();
        else if (r < 0.1) g.actions.right();
        else if (r < 0.13) g.actions.rotate();
        else if (r < 0.14) g.actions.drop();
        else if (r < 0.145) g.actions.bribe();
      }
      g.update(16);
      if (g.state === 'over' || g.state === 'levelup' || g.state === 'intro') { g.primary(); games++; }
    }
    assert.ok(games > 0, 'played at least one game');
  }
});

test('every trick fires in endless mode', () => {
  const store = memoryStore();
  store.set('unlocked', DISTRICTS.length - 1);
  const rand = seeded(9);
  const g = createGame({ settings: settings(), store, random: rand });
  g.pickDistrict(DISTRICTS.length - 1);
  g.primary();
  assert.ok(g.district().endless);
  const seen = new Set();
  for (let t = 0; t < 20 * 60 * 1000; t += 16) {
    if (g.state === 'play' && g.piece && rand() < 0.02) g.actions.drop();
    // keep the site from filling up so the run lasts long enough for every trick
    if (g.grid && g.grid[8].some(Boolean)) {
      const keep = g.grid.slice(ROWS - 3);
      g.debug.setGrid([...emptyGrid().slice(0, ROWS - 3), ...keep]);
    }
    g.update(16);
    for (const k of Object.keys(g.tricks)) if (g.tricks[k].phase === 'active') seen.add(k);
    if (g.state === 'over') { g.primary(); g.primary(); }
  }
  for (const k of ['kanjo', 'matatu', 'blackout', 'flood', 'roundabout', 'stork', 'sinkhole']) assert.ok(seen.has(k), k + ' never fired');
});

test('every line is translated, with the same {placeholders}', () => {
  const keys = (l) => { setLang(l); return l; };
  const en = i18n.__strings.en;
  for (const [l] of LANGS) {
    keys(l);
    const tr = i18n.__strings[l];
    for (const k of Object.keys(en)) {
      assert.ok(tr[k] !== undefined, l + ' is missing ' + k);
      const vars = (x) => (x.match(/\{\w+\}/g) || []).sort().join();
      assert.equal(vars(tr[k]), vars(en[k]), l + ' ' + k + ' has different placeholders');
    }
    for (let i = 0; i < DISTRICTS.length; i++) assert.ok(tr['intro' + i], l + ' intro' + i);
    for (const k of Object.keys(TRICKS)) assert.ok(tr['trick_' + k] && tr['trickDesc_' + k], l + ' trick ' + k);
  }
  setLang('sw');
  assert.equal(t('kanjoComing', { c: 4 }), 'Kanjo wanakuja! Safu 4');
  setLang('en');
});

test('the menu follows the language', () => {
  const g = createGame({ settings: {}, store: memoryStore() });
  g.showMenu();
  setLang('fr');
  assert.equal(g.overlay.btn, 'Commencer à construire');
  setLang('en');
  assert.equal(g.overlay.btn, 'Start building');
});

test('random building names look like names', () => {
  for (let i = 0; i < 50; i++) assert.match(randomBuildingName(), /^[A-Z][a-z]+ [A-Z][a-z]+$/);
});

test('the crane carries a finished floor, and the city redraws when it lands', () => {
  let scenes = 0;
  const g = createGame({ settings: {}, store: memoryStore(), hooks: { scene: () => scenes++ }, random: seeded(3) });
  g.showMenu(); g.primary(); g.primary();
  const grid = g.grid;
  for (let x = 0; x < COLS - 1; x++) grid[ROWS - 1][x] = { mat: 2, cheap: false, illegal: false, loose: false };
  grid[ROWS - 1][COLS - 1] = { mat: 3, cheap: true, illegal: false, loose: false };
  g.debug.setGrid(grid);
  // finish the floor by hand: what checkFloors would see after a lock
  let guard = 0;
  while (!g.lift && guard++ < 400) { g.actions.drop(); g.update(16); }
  assert.ok(g.lift, 'a lift started');
  assert.equal(g.lift.rows[0][COLS - 1], -1, 'cheap cement is not carried');
  const before = scenes;
  for (let i = 0; i < 200 && g.lift; i++) g.update(16);
  assert.equal(g.lift, null);
  assert.ok(scenes > before, 'city redrawn on landing');
  assert.equal(g.storeys.length, g.floors, 'every finished floor is kept for the building');
  assert.deepEqual(g.storeys[0], [2, 2, 2, 2, 2, 2, 2, 2, 2, -1], 'as the player built it');
});

console.log(`\n${passed} passed`);
