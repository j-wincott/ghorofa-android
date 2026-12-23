// The rules of Ghorofa, with no drawing, sound or screen code in them.
// Ported from the web game's game.js: the same rules, timings and numbers.
// The app talks to the outside world only through `hooks`, so this file also
// runs under plain Node (see scripts/test-engine.mjs).
import {
  COLS, ROWS, RUBBLE, MUD, SHAPES, SHAPE_KEYS, TOTAL_W, TRICKS, TIMED, DISTRICTS,
} from './constants.js';
import { t as tr, num, getLang, districtIntro, trickName, trickDesc } from '../i18n.js';

export const LOCK_DELAY = 500; // ms a landed piece can still be slid or turned
export const LOCK_MOVES = 12;  // how many times moving it can restart that timer
// names for clearing several floors in one go (four is the most a piece can fill)
export const CLEARS = [
  { name: 'Floor done' },
  { name: 'Double storey!' },
  { name: 'Ghorofa tatu!' },
  { name: 'Penthouse!' },
];
export const CELEBRATE_MS = 700;
// the crane carries each finished floor onto the building; the city redraws when it lands
export const LIFT_MS = 1500;
export const LIFT_HOLD_MS = 450; // after landing, the slab fades into the new storey drawn underneath
export const STING_CHANCE = 0.25; // how often a bribe turns out to be a sting
export const STING_FINE = 250;    // points lost to a sting, on top of the floor

const noop = () => {};

export function rotate(m) {
  const n = m.length, r = [];
  for (let y = 0; y < n; y++) r.push(new Array(n).fill(0));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) r[x][n - 1 - y] = m[y][x];
  return r;
}

/**
 * @param {object} opts
 * @param {object} opts.settings  live settings object (pace, shake, ...)
 * @param {{get(k:string,d:any):any,set(k:string,v:any):void}} opts.store
 * @param {object} [opts.hooks]   sfx(name,arg) buzz(ms) toast(msg,danger) changed() scene() next()
 * @param {() => number} [opts.random]
 */
export function createGame({ settings, store, hooks = {}, random = Math.random }) {
  const h = {
    sfx: hooks.sfx || noop,
    buzz: hooks.buzz || noop,
    toast: hooks.toast || noop,
    changed: hooks.changed || noop, // HUD, banner or overlay changed
    scene: hooks.scene || noop,     // the city scene behind the board needs redrawing
    next: hooks.next || noop,       // the Next box changed
  };

  let best = store.get('best', 0);
  let unlocked = store.get('unlocked', 0);

  let grid = null, piece = null, next = null, state = 'menu';
  let level = 0, floors = 0, totalFloors = 0, score = 0, kitu = 1;
  let dropAcc = 0, phaseT = 0, chain = 0, fullRows = [];
  let T = {};
  let shake = 0, shakeFor = 1;
  let lockT = 0, lockMoves = 0;
  let storeys = []; // the finished floors, lowest first: each a row of materials, -1 where cheap cement fell out
  let laid = 0; // numbers each piece as it sets, so the drawing knows which cells are one component
  let lastKey = null, sameCount = 0;
  let overlayFn = null, overlayCache = null, overlayLang = null;
  let lift = null; // { rows: [[mat or -1, ...]], n, floorsAfter, t } while the crane carries a floor
  let celebration = null; // { n, t } after a multi-floor clear, for the board's flash
  let penthouses = store.get('penthouses', 0);
  let bannerText = '', kkReady = false;

  const D = () => DISTRICTS[level];
  const has = (t) => D().tricks.includes(t);
  const rnd = (a, b) => a + random() * (b - a);
  const relaxed = () => settings.pace === 'relaxed';
  const inGame = () => state === 'play' || state === 'flash' || state === 'collapse';
  const reversed = () => T.roundabout.phase === 'active';

  function buzz(ms) { if (settings.vibrate) h.buzz(ms); }
  function addShake(ms) {
    if (!settings.shake) return;
    if (ms > shake) { shake = ms; shakeFor = ms; }
  }
  const toast = (msg, danger) => h.toast(msg, !!danger);
  const sfx = (name, arg) => h.sfx(name, arg);

  // ---------- pieces ----------
  function collides(m, px, py) {
    for (let y = 0; y < m.length; y++) {
      for (let x = 0; x < m.length; x++) {
        if (!m[y][x]) continue;
        const gx = px + x, gy = py + y;
        if (gx < 0 || gx >= COLS || gy >= ROWS) return true;
        if (gy >= 0 && grid[gy][gx]) return true;
      }
    }
    return false;
  }
  function pickKey() {
    for (;;) {
      let r = random() * TOTAL_W, key = SHAPE_KEYS[0];
      for (const k of SHAPE_KEYS) { r -= SHAPES[k].w; if (r <= 0) { key = k; break; } }
      if (key === lastKey && ++sameCount >= 2) continue; // never three of the same in a row
      if (key !== lastKey) sameCount = 0;
      lastKey = key;
      return key;
    }
  }
  function makeNext() {
    const key = pickKey();
    const cheap = key !== 'boda' && random() < D().cheap;
    let shown = key;
    if (has('liar') && random() < (D().endless ? 0.18 : 0.28)) {
      do { shown = SHAPE_KEYS[(random() * SHAPE_KEYS.length) | 0]; } while (shown === key);
    }
    next = { key, cheap, shown };
    h.next();
  }
  function spawn() {
    const lied = next.shown !== next.key;
    const sh = SHAPES[next.key];
    const m = sh.m.map((r) => r.slice());
    let top = 0;
    while (top < m.length && m[top].every((v) => !v)) top++;
    piece = { key: next.key, m, x: ((COLS - m.length) / 2) | 0, y: -top, mat: sh.mat, cheap: next.cheap };
    makeNext();
    dropAcc = 0; lockT = 0; lockMoves = 0;
    if (lied) toast(tr('wrongMaterial'), true);
    if (collides(piece.m, piece.x, piece.y)) gameOver('overFull');
  }

  // ---------- core rules ----------
  function dropInterval() {
    const pace = relaxed() ? 1.45 : 1;
    if (D().endless) return Math.max(110, D().drop - totalFloors * 9) * pace;
    return D().drop * pace;
  }
  function move(dx) {
    if (state !== 'play') return false;
    if (reversed()) dx = -dx;
    if (collides(piece.m, piece.x + dx, piece.y)) return false;
    piece.x += dx;
    nudged();
    return true;
  }
  // a landed piece that is moved or turned gets a little more time before it sets
  function nudged() {
    if (lockT > 0 && lockMoves < LOCK_MOVES) { lockT = 0; lockMoves++; }
  }
  function turn() {
    if (state !== 'play') return;
    let r = rotate(piece.m);
    if (reversed()) r = rotate(rotate(r));
    for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, -1]]) {
      if (!collides(r, piece.x + dx, piece.y + dy)) {
        piece.m = r; piece.x += dx; piece.y += dy;
        nudged();
        return;
      }
    }
  }
  // Moves the piece down one row if it can. A piece that has landed is not set
  // here: it sets when the lock timer in update() runs out, or on a hard drop.
  function stepDown(soft) {
    if (state !== 'play') return false;
    if (collides(piece.m, piece.x, piece.y + 1)) return false;
    piece.y++;
    if (soft) { score += 1; dropAcc = 0; h.changed(); }
    return true;
  }
  function hardDrop() {
    if (state !== 'play') return;
    let d = 0;
    while (!collides(piece.m, piece.x, piece.y + 1)) { piece.y++; d++; }
    score += d * 2;
    if (d > 2) addShake(70);
    buzz(22);
    lock();
  }
  function lock() {
    const m = piece.m;
    let above = false;
    laid++;
    for (let y = 0; y < m.length; y++) {
      for (let x = 0; x < m.length; x++) {
        if (!m[y][x]) continue;
        const gx = piece.x + x, gy = piece.y + y;
        if (gy < 0) { above = true; continue; }
        grid[gy][gx] = {
          mat: piece.mat,
          cheap: piece.cheap,
          illegal: T.kanjo.phase === 'active' && T.kanjo.col === gx,
          loose: false,
          id: laid,
        };
      }
    }
    sfx('lock');
    buzz(14);
    piece = null;
    if (above) { gameOver('overTop'); return; }
    chain = 0;
    checkFloors();
  }
  function checkFloors() {
    fullRows = [];
    for (let y = 0; y < ROWS; y++) if (grid[y].every(Boolean)) fullRows.push(y);
    if (fullRows.length) {
      // the crane's hook comes down while the finished floor flashes, then takes it away;
      // cheap cement stays behind as rubble
      landLift();
      lift = {
        rows: fullRows.map((y) => grid[y].map((c) => (c && !c.cheap ? c.mat : -1))),
        top: fullRows[0],
        n: fullRows.length,
        floorsAfter: (D().endless ? totalFloors : floors) + fullRows.length,
        t: 0,
      };
      state = 'flash';
      phaseT = 200;
      sfx('floor', chain);
      return;
    }
    h.changed();
    if (!D().endless && floors >= D().target) { levelDone(); return; }
    state = 'play';
    spawn();
  }
  function collapseRows() {
    let rubbleLeft = false;
    for (const y of fullRows) {
      for (let x = 0; x < COLS; x++) {
        const c = grid[y][x];
        if (c.cheap) {
          grid[y][x] = { mat: RUBBLE, cheap: false, illegal: false, loose: true };
          rubbleLeft = true;
        } else {
          grid[y][x] = null;
        }
      }
    }
    const lowest = fullRows[fullRows.length - 1];
    for (let y = 0; y < lowest; y++) for (let x = 0; x < COLS; x++) if (grid[y][x]) grid[y][x].loose = true;
    const n = fullRows.length;
    floors += n;
    totalFloors += n;
    if (lift) storeys.push(...lift.rows.slice().reverse());
    score += 100 * n * n * (chain + 1);
    // Several floors at once get their own name, sound, shake and reward.
    const tier = { name: tr('clear' + Math.min(n, CLEARS.length)) };
    if (n >= 3 && kitu < 3) kitu++;
    if (n === 4) { penthouses++; store.set('penthouses', penthouses); }
    if (chain >= 1) {
      toast((n > 1 ? tier.name + ' ' : '') + tr('chain', { n: chain + 1 }));
      if (kitu < 3) { kitu++; sfx('coin'); }
    } else if (n > 1) {
      toast(n >= 3 ? tr('tierKitu', { tier: tier.name }) : tier.name);
    } else if (rubbleLeft) {
      toast(tr('cheap'), true);
    }
    if (n > 1) { sfx('clear', n); celebration = { n, t: CELEBRATE_MS }; }
    addShake(160 + chain * 80 + (n - 1) * 90);
    buzz(30 + chain * 20 + (n - 1) * 25);
    sfx('rumble');
    h.changed();
    state = 'collapse';
    phaseT = 0;
  }
  // the floor is on the building: redraw the city with it
  function landLift() {
    if (lift && lift.t < LIFT_MS) h.scene();
    if (lift) lift = null;
  }
  function collapseStep() {
    let moved = false;
    for (let y = ROWS - 2; y >= 0; y--) {
      for (let x = 0; x < COLS; x++) {
        const c = grid[y][x];
        if (c && c.loose && !grid[y + 1][x]) {
          grid[y + 1][x] = c;
          grid[y][x] = null;
          moved = true;
        }
      }
    }
    if (!moved) {
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (grid[y][x]) grid[y][x].loose = false;
      chain++;
      checkFloors();
    }
  }

  // ---------- tricks ----------
  function resetTricks() {
    T = {};
    let stagger = 0;
    for (const k of TIMED) {
      const first = has(k) ? rnd(7, 11) + stagger : 1e9;
      if (has(k)) stagger += rnd(4, 7);
      T[k] = { phase: 'idle', t: first * 1000, col: 0, dir: 1, row: 0, x: 0, y: 0, mat: 0 };
    }
  }
  function busy(except) {
    for (const k of TIMED) if (k !== except && T[k].phase === 'warn') return true;
    return false;
  }
  function idleTime(k) {
    const [a, b] = TRICKS[k].idle;
    return rnd(a, b) * 1000 * (D().endless ? 1.9 : 1) * (relaxed() ? 1.35 : 1);
  }
  function occupiedColumns() {
    const cols = [];
    for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y++) if (grid[y][x]) { cols.push(x); break; }
    return cols;
  }
  function tickTricks(dt) {
    for (const k of D().tricks) {
      const def = TRICKS[k], t = T[k];
      if (!def.idle) continue;
      t.t -= dt;
      if (t.t > 0) continue;
      if (t.phase === 'idle') {
        if (busy(k)) { t.t = 1200; continue; } // one warning at a time keeps it fair
        if (trickWarn(k, t) === false) { t.t = 4000; continue; }
        t.phase = 'warn'; t.t = def.warn;
      } else if (t.phase === 'warn') {
        t.phase = 'active'; t.t = def.active;
        trickStart(k, t);
      } else {
        trickEnd(k);
        t.phase = 'idle'; t.t = idleTime(k);
      }
      if (state !== 'play') return;
    }
  }
  function trickWarn(k, t) {
    switch (k) {
      case 'kanjo':
        t.col = (random() * COLS) | 0;
        sfx('whistle');
        toast(tr('kanjoComing', { c: t.col + 1 }), true);
        break;
      case 'matatu':
        t.dir = random() < 0.5 ? -1 : 1;
        sfx('hoot');
        toast(t.dir > 0 ? tr('matatuRight') : tr('matatuLeft'), true);
        break;
      case 'blackout':
        sfx('zap');
        toast(tr('flicker'), true);
        break;
      case 'flood':
        sfx('thunder');
        toast(tr('rain'), true);
        break;
      case 'roundabout':
        sfx('spin');
        toast(tr('roundaboutAhead'), true);
        break;
      case 'stork': {
        const spots = [], tops = [];
        for (let x = 0; x < COLS; x++) {
          let y = 0;
          while (y < ROWS && !grid[y][x]) y++;
          if (y >= ROWS) continue;
          tops.push([x, y]);
          if (y + 1 < ROWS && grid[y + 1][x]) spots.push([x, y + 1]);
        }
        const pool = spots.length ? spots : tops;
        if (!pool.length) return false;
        const pick = pool[(random() * pool.length) | 0];
        t.x = pick[0]; t.y = pick[1];
        sfx('squawk');
        toast(tr('storkEye'), true);
        break;
      }
      case 'sinkhole': {
        const cols = occupiedColumns();
        if (!cols.length) return false;
        t.col = cols[(random() * cols.length) | 0];
        sfx('crack');
        toast(tr('groundCrack', { c: t.col + 1 }), true);
        break;
      }
      default: break;
    }
    buzz(15);
    return true;
  }
  function trickStart(k, t) {
    switch (k) {
      case 'matatu':
        t.row = piece ? piece.y + 1 : 3;
        if (piece && !collides(piece.m, piece.x + t.dir, piece.y)) piece.x += t.dir;
        addShake(120);
        buzz(25);
        break;
      case 'blackout':
        toast(tr('blackoutOn'), true);
        break;
      case 'flood': {
        if (grid[0].some(Boolean)) { gameOver('overFlood'); return; }
        grid.shift();
        const gap = (random() * COLS) | 0, row = [];
        laid++;
        for (let x = 0; x < COLS; x++) row.push(x === gap ? null : { mat: MUD, cheap: false, illegal: false, loose: false, id: laid });
        grid.push(row);
        for (let i = 0; i < 3 && piece && collides(piece.m, piece.x, piece.y); i++) piece.y--;
        if (T.stork.phase === 'warn') T.stork.y--;
        addShake(180);
        buzz(40);
        break;
      }
      case 'roundabout':
        toast(tr('reversed'), true);
        break;
      case 'stork': {
        let y = Math.max(0, t.y);
        if (!grid[y][t.x]) { y = 0; while (y < ROWS && !grid[y][t.x]) y++; }
        if (y >= ROWS) { t.mat = -1; break; }
        t.y = y;
        t.mat = grid[y][t.x].mat;
        grid[y][t.x] = null;
        sfx('squawk');
        toast(tr('storkStole'), true);
        break;
      }
      case 'sinkhole': {
        for (let y = ROWS - 1; y > 0; y--) grid[y][t.col] = grid[y - 1][t.col];
        grid[0][t.col] = null;
        sfx('demolish');
        addShake(220);
        buzz(50);
        toast(tr('sinkholeDrop', { c: t.col + 1 }), true);
        break;
      }
      default: break;
    }
  }
  function trickEnd(k) {
    if (k === 'kanjo') demolish();
    else if (k === 'blackout') toast(tr('powerBack'));
    else if (k === 'roundabout') toast(tr('roundaboutOut'));
  }
  function demolish() {
    let n = 0;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const c = grid[y][x];
      if (c && c.illegal) { grid[y][x] = null; n++; }
    }
    if (n) { sfx('demolish'); addShake(200); buzz(50); toast(n > 1 ? tr('demolishedN', { n }) : tr('demolished1'), true); }
  }
  function bribe() {
    if (state !== 'play') return;
    const k = T.kanjo;
    if (k.phase === 'idle') { toast(tr('noBribe')); return; }
    if (kitu <= 0) { toast(tr('noKitu'), true); return; }
    kitu--;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (grid[y][x]) grid[y][x].illegal = false;
    k.phase = 'idle'; k.t = idleTime('kanjo') + 4000;
    // Bribery is a gamble: sometimes it was an undercover sting, and the fine
    // costs you a finished floor. The kanjo still leaves.
    if (random() < STING_CHANCE) {
      floors = Math.max(0, floors - 1);
      totalFloors = Math.max(0, totalFloors - 1);
      storeys.pop();
      score = Math.max(0, score - STING_FINE);
      sfx('demolish');
      addShake(220);
      buzz(60);
      toast(tr('sting'), true);
      h.scene();
    } else {
      sfx('coin');
      toast(tr('paid'));
    }
    h.changed();
  }

  // ---------- flow ----------
  // An overlay is a function, so its words follow the current language.
  function showOverlay(fn) { overlayFn = fn; overlayCache = null; h.changed(); }
  function hideOverlay() { overlayFn = null; overlayCache = null; h.changed(); }
  function readOverlay() {
    if (!overlayFn) return null;
    if (!overlayCache || overlayLang !== getLang()) { overlayCache = overlayFn(); overlayLang = getLang(); }
    return overlayCache;
  }

  function showMenu() {
    state = 'menu';
    piece = null;
    showOverlay(() => ({
      kind: 'menu',
      logo: true,
      eyebrow: best
        ? tr('bestScore', { n: num(best) }) + (penthouses ? ' · ' + (penthouses > 1 ? tr('penthousesN', { n: penthouses }) : tr('penthouses1')) : '')
        : tr('tagline'),
      title: 'Ghorofa',
      text: unlocked > 0 ? '' : tr('menuText'),
      route: true,
      btn: unlocked > 0 ? tr('continueIn', { d: DISTRICTS[Math.min(unlocked, DISTRICTS.length - 1)].name }) : tr('startBuilding'),
    }));
  }
  function showIntro() {
    lift = null;
    state = 'intro';
    piece = null;
    grid = null;
    floors = 0;
    storeys = [];
    resetTricks();
    h.scene();
    showOverlay(() => ({
      kind: 'intro',
      eyebrow: D().endless ? tr('endlessMode') : tr('districtOf', { i: level + 1, n: DISTRICTS.length - 1 }),
      title: D().name,
      text: districtIntro(level),
      list: D().endless ? [] : D().tricks.map((k) => [trickName(k), trickDesc(k)]),
      btn: tr('startBuilding'),
      btn2: tr('backToMenu'),
    }));
  }
  function startLevel() {
    lift = null;
    floors = 0;
    storeys = [];
    grid = [];
    for (let y = 0; y < ROWS; y++) grid.push(new Array(COLS).fill(null));
    kitu = Math.max(kitu, 1);
    lastKey = null; sameCount = 0;
    resetTricks();
    h.scene();
    makeNext();
    state = 'play';
    hideOverlay();
    spawn();
  }
  function saveBest() {
    if (score > best) { best = score; store.set('best', best); }
  }
  function levelDone() {
    state = 'levelup';
    const bonus = 500 * (level + 1);
    score += bonus;
    if (level + 1 > unlocked) { unlocked = level + 1; store.set('unlocked', unlocked); }
    saveBest();
    h.scene();
    sfx('win');
    buzz(80);
    const done = level;
    showOverlay(() => ({
      kind: 'levelup',
      eyebrow: tr('handedOver'),
      title: tr('districtDone', { d: DISTRICTS[done].name }),
      list: [[tr('handoverBonus'), '+' + num(bonus)], [tr('score'), num(score)], [tr('nextPlot'), DISTRICTS[done + 1].name]],
      btn: tr('nextPlot'),
      btn2: tr('backToMenu'),
    }));
  }
  function gameOver(reason) {
    state = 'over';
    piece = null;
    sfx('over');
    buzz(120);
    addShake(320);
    saveBest();
    showOverlay(() => ({
      kind: 'over',
      eyebrow: tr(reason),
      title: tr('jengo'),
      list: [[tr('district'), D().name], [tr('floorsBuilt'), totalFloors], [tr('score'), num(score)], [tr('best'), num(best)]],
      btn: tr('tryAgain', { d: D().name }),
      btn2: tr('backToMenu'),
    }));
  }
  function pause() {
    if (state !== 'play') return;
    state = 'paused';
    showOverlay(() => ({ kind: 'paused', eyebrow: D().name, title: tr('paused'), text: tr('teaBreak'), btn: tr('resume'), btn2: tr('quitToMenu') }));
  }
  function resume() {
    if (state !== 'paused') return;
    state = 'play';
    hideOverlay();
  }
  function newRun(i) { score = 0; totalFloors = 0; kitu = 1; level = i; showIntro(); }

  // the big gold button on every overlay
  function primary() {
    if (state === 'menu') newRun(Math.min(unlocked, DISTRICTS.length - 1));
    else if (state === 'over') newRun(level);
    else if (state === 'intro') startLevel();
    else if (state === 'levelup') { level++; showIntro(); }
    else if (state === 'paused') resume();
  }
  // the quiet link under it: always back to the menu
  function secondary() { saveBest(); showMenu(); }
  function pickDistrict(i) { if (i <= unlocked) newRun(i); }
  function resetProgress() {
    best = 0; unlocked = 0; penthouses = 0;
    store.set('best', 0); store.set('unlocked', 0); store.set('penthouses', 0);
    showMenu();
  }

  // ---------- loop ----------
  function updateBanner() {
    const parts = [];
    const secs = (t) => Math.ceil(t / 1000) + 's';
    const playing = inGame();
    if (playing) {
      if (T.roundabout.phase === 'active') parts.push(tr('bannerReversed', { s: secs(T.roundabout.t) }));
      if (T.blackout.phase === 'active') parts.push(tr('bannerBlackout', { s: secs(T.blackout.t) }));
      if (T.kanjo.phase === 'active') parts.push(tr('bannerKanjo', { c: T.kanjo.col + 1, s: secs(T.kanjo.t) }));
    }
    const text = parts.join('  ·  ');
    // the bribe button only lights up when there is somebody to bribe
    const ready = playing && T.kanjo.phase !== 'idle' && kitu > 0;
    if (text !== bannerText || ready !== kkReady) {
      bannerText = text;
      kkReady = ready;
      h.changed();
    }
  }
  function update(dt) {
    if (shake > 0) shake -= dt;
    if (celebration && (celebration.t -= dt) <= 0) celebration = null;
    if (lift) {
      const before = lift.t;
      lift.t += dt;
      if (before < LIFT_MS && lift.t >= LIFT_MS) { h.scene(); sfx('lock'); }
      if (lift.t >= LIFT_MS + LIFT_HOLD_MS) lift = null;
    }
    if (state === 'play') {
      tickTricks(dt);
      if (state === 'play') {
        dropAcc += dt;
        const iv = dropInterval();
        while (dropAcc >= iv && state === 'play') { dropAcc -= iv; stepDown(false); }
        if (state === 'play' && piece) {
          if (collides(piece.m, piece.x, piece.y + 1)) {
            lockT += dt;
            if (lockT >= LOCK_DELAY) lock();
          } else {
            lockT = 0;
          }
        }
      }
    } else if (state === 'flash') {
      phaseT -= dt;
      if (phaseT <= 0) collapseRows();
    } else if (state === 'collapse') {
      phaseT += dt;
      while (phaseT >= 42 && state === 'collapse') { phaseT -= 42; collapseStep(); }
    }
    updateBanner();
  }

  const actions = {
    left: () => move(-1),
    right: () => move(1),
    rotate: turn,
    down: () => stepDown(true),
    drop: hardDrop,
    bribe,
  };

  resetTricks();
  showMenu();

  return {
    actions,
    update,
    pause,
    resume,
    primary,
    secondary,
    pickDistrict,
    resetProgress,
    showMenu,
    collides,
    has,
    inGame,
    addShake,
    district: D,
    get state() { return state; },
    get grid() { return grid; },
    get piece() { return piece; },
    get next() { return next; },
    get tricks() { return T; },
    get fullRows() { return fullRows; },
    get level() { return level; },
    get floors() { return floors; },
    get totalFloors() { return totalFloors; },
    get score() { return score; },
    get best() { return best; },
    get kitu() { return kitu; },
    get unlocked() { return unlocked; },
    get overlay() { return readOverlay(); },
    get bannerText() { return bannerText; },
    get kkReady() { return kkReady; },
    get shake() { return shake; },
    get celebration() { return celebration; },
    get lift() { return lift; },
    get storeys() { return storeys; },
    get penthouses() { return penthouses; },
    get shakeFor() { return shakeFor; },
    // for tests and the debug console
    debug: {
      setFloors(n) { floors = n; totalFloors = n; h.scene(); h.changed(); },
      setGrid(g) { grid = g; },
    },
  };
}
