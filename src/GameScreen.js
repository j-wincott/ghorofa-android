// The game screen: city scene, HUD, board, controls, overlays and settings.
// Runs the game loop and turns touches into moves, as the web game's input code did.
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { View, Text, StyleSheet, PixelRatio, Vibration, AppState, BackHandler } from 'react-native';
import { Canvas, Picture, Group, Image as SkImageEl } from '@shopify/react-native-skia';
import Animated, { useSharedValue, useAnimatedStyle, FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { COLS, ROWS, SHAPES } from './engine/constants';
import { createGame } from './engine/game';
import { createAudio } from './audio';
import { buildSprites, buildBg } from './gfx/sprites';
import { renderScene, setSign, siteRect } from './gfx/scene';
import { shareResult } from './share';
import { checkForImportantUpdate, maybeAskForReview } from './updates';
import { NameSheet } from './ui/NameSheet';
import { drawBoard, drawNext } from './gfx/board';
import { createFx } from './gfx/fx';
import { recordPicture } from './gfx/ctx2d';
import { Hud, NEXT_SIZE } from './ui/Hud';
import { Controls } from './ui/Controls';
import { Overlay } from './ui/Overlay';
import { SettingsSheet } from './ui/SettingsSheet';
import { C } from './ui/theme';

const DPR = Math.min(PixelRatio.get(), 3);       // board sprites: full screen sharpness
const SCENE_DPR = Math.min(PixelRatio.get(), 2); // the city: soft art, so cap it like the web game
const EMPTY = recordPicture(1, 1, () => {});

export default function GameScreen({ store, lang, onLanguage }) {
  const insets = useSafeAreaInsets();
  const [, rerender] = useReducer((n) => n + 1, 0);
  const [toast, setToast] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [nameOpen, setNameOpen] = useState(false);
  const [buildingName, setBuildingName] = useState(() => store.get('name', ''));
  const [sceneVersion, bumpScene] = useReducer((n) => n + 1, 0);
  const [nextVersion, bumpNext] = useReducer((n) => n + 1, 0);
  const [root, setRoot] = useState({ w: 0, h: 0 });
  const [stage, setStage] = useState(null);

  // ---------- settings, audio and the game ----------
  const settings = useRef(null);
  if (!settings.current) {
    settings.current = Object.assign(
      { sfx: 0.8, music: 0.4, muted: false, ghost: true, shake: true, vibrate: true, buttons: 'on', pace: 'relaxed' },
      store.get('settings', {}),
    );
  }
  const toastTimer = useRef(0);
  const audio = useRef(null);
  const game = useRef(null);
  if (!game.current) {
    game.current = createGame({
      settings: settings.current,
      store,
      hooks: {
        sfx: (name, arg) => audio.current && audio.current.play(name, arg),
        buzz: (ms) => Vibration.vibrate(ms),
        toast: (msg, danger) => {
          setToast({ msg, danger, id: Date.now() });
          clearTimeout(toastTimer.current);
          toastTimer.current = setTimeout(() => setToast(null), 1800);
        },
        changed: rerender,
        scene: bumpScene,
        next: bumpNext,
      },
    });
  }
  const g = game.current;
  useEffect(() => {
    audio.current = createAudio(settings.current, () => g.inGame(), () => g.district().endless);
    audio.current.init();
    return () => { audio.current.dispose(); clearTimeout(toastTimer.current); };
  }, [g]);

  // ---------- sizes ----------
  const cell = stage ? Math.max(10, Math.floor(Math.min((stage.w - 2) / COLS, (stage.h - 2) / ROWS))) : 0;
  const S = Math.round(cell * DPR);
  const sprites = useMemo(() => (S ? buildSprites(S) : null), [S]);
  const bg = useMemo(() => (S ? buildBg(S) : null), [S]);
  const board = stage && cell
    ? { left: stage.x + (stage.w - COLS * cell) / 2, top: stage.y + (stage.h - ROWS * cell) / 2, width: COLS * cell, height: ROWS * cell }
    : null;

  // the city behind the board, redrawn when a floor is finished or the layout changes
  const [sceneImg, setSceneImg] = useState(null);
  const boardKey = board ? [board.left, board.top, board.width, board.height].join(',') : '';
  useEffect(() => {
    if (!board || !root.w || !sprites) return;
    const d = g.district();
    setSign(buildingName);
    setSceneImg(renderScene({
      W: Math.round(root.w * SCENE_DPR), H: Math.round(root.h * SCENE_DPR), k: SCENE_DPR, board,
      district: d, level: g.level, floors: d.endless ? g.totalFloors : g.floors, storeys: g.storeys, sprites,
    }));
    // board is described by boardKey
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceneVersion, root.w, root.h, boardKey, sprites, g, buildingName, lang]);

  const nextPicture = useMemo(
    () => (sprites && g.next ? recordPicture(NEXT_SIZE, NEXT_SIZE, (c) => drawNext(c, NEXT_SIZE, g.next, sprites, SHAPES)) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [nextVersion, sprites, g],
  );

  // ---------- the loop ----------
  const boardPic = useSharedValue(EMPTY);
  const shakeX = useSharedValue(0);
  const shakeY = useSharedValue(0);
  const env = useRef({});
  // where the building stands behind the board, in board pixels, for the crane
  const site = useMemo(() => {
    if (!board || !cell) return null;
    const k = S / cell;
    return (n) => {
      const r = siteRect(board, n, g.district().target);
      return r && { x: r.x * k, w: r.w * k, fh: r.fh * k, base: r.base * k };
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardKey, S, cell, g]);
  env.current = { S, sprites, bg, site };
  const active = useRef(true);
  const fx = useRef(null);
  if (!fx.current) fx.current = createFx();
  useEffect(() => {
    let raf = 0, last = 0, frames = 0;
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      const dt = last ? Math.min(50, now - last) : 16;
      last = now;
      if (!active.current) return;
      g.update(dt);
      const e = env.current;
      if (!e.S || !e.bg) return;
      if (g.shake > 0) {
        // shake the whole board, easing out, so it reads on a small screen
        const amp = Math.min(12, 3 + g.shakeFor / 28) * (g.shake / g.shakeFor);
        shakeX.value = (Math.random() - 0.5) * 2 * amp;
        shakeY.value = (Math.random() - 0.5) * 2 * amp;
      } else if (shakeX.value || shakeY.value) {
        shakeX.value = 0; shakeY.value = 0;
      }
      // paint the block sprites ahead of time, behind the menus, with gaps so that the menu still answers a tap
      const menu = !!g.overlay;
      if (menu && ++frames % 10 === 0) e.sprites.warm();
      if (menu && g.state !== 'paused') return; // the board is hidden behind menus
      const view = fx.current.update(g, now);
      const env2 = { S: e.S, sprites: e.sprites, bg: e.bg, ghost: settings.current.ghost, site: e.site, view, fx: fx.current };
      boardPic.value = recordPicture(COLS * e.S, ROWS * e.S, (c) => drawBoard(c, g, env2, now));
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [g, boardPic, shakeX, shakeY]);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shakeX.value }, { translateY: shakeY.value }] }));

  // ---------- pause when the app is left; Back pauses instead of quitting ----------
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') { active.current = true; audio.current && audio.current.init(); checkForImportantUpdate(); }
      else { active.current = false; g.pause(); audio.current && audio.current.suspend(); }
    });
    return () => sub.remove();
  }, [g]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (nameOpen) { setNameOpen(false); return true; }
      if (settingsOpen) { setSettingsOpen(false); return true; }
      if (g.state === 'play' || g.state === 'flash' || g.state === 'collapse') { g.pause(); return true; }
      if (g.state === 'paused') { g.resume(); return true; }
      if (g.state !== 'menu') { g.secondary(); return true; }
      return false; // on the menu, Back leaves the app as usual
    });
    return () => sub.remove();
  }, [g, settingsOpen, nameOpen]);

  // ---------- a review card, once, after finishing the third district ----------
  const kind = g.overlay ? g.overlay.kind : null;
  useEffect(() => {
    if (kind !== 'levelup') return undefined;
    const id = setTimeout(() => maybeAskForReview(store, g.unlocked), 1500); // after the results have sunk in
    return () => clearTimeout(id);
  }, [kind, g, store]);

  // ---------- gestures, anywhere on the screen ----------
  //   drag sideways  the piece follows your finger
  //   tap            rotate
  //   drag down      lower the piece (it does not set until you let it rest)
  //   flick down     drop
  //   swipe up       rotate
  // A drag is locked to the direction it starts in, so sliding a piece into
  // place can never turn into an accidental drop.
  const gp = useRef(null);
  const cellRef = useRef(cell);
  cellRef.current = cell;
  const responder = useMemo(() => ({
    onStartShouldSetResponder: () => g.state === 'play',
    // never take a touch over from a button the finger started on (a shaky tap on Pause must still pause)
    onMoveShouldSetResponder: () => false,
    onResponderTerminationRequest: () => false,
    onResponderGrant: (e) => {
      const { pageX, pageY } = e.nativeEvent;
      gp.current = { x0: pageX, y0: pageY, lx: pageX, ly: pageY, t: performance.now(), axis: null, trail: [] };
    },
    onResponderMove: (e) => {
      const p = gp.current;
      if (!p) return;
      const { pageX, pageY } = e.nativeEvent;
      const cw = cellRef.current || 20;
      const now = performance.now();
      p.trail.push({ t: now, y: pageY });
      if (p.trail.length > 12) p.trail.shift();
      if (!p.axis) {
        const dx = pageX - p.x0, dy = pageY - p.y0;
        if (Math.hypot(dx, dy) < 10) return;
        p.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      }
      if (p.axis === 'x') {
        const step = cw * 0.8; // a little less finger travel than one column
        while (pageX - p.lx >= step) { g.actions.right(); p.lx += step; }
        while (p.lx - pageX >= step) { g.actions.left(); p.lx -= step; }
      } else {
        while (pageY - p.ly >= cw) { g.actions.down(); p.ly += cw; }
      }
    },
    onResponderRelease: (e) => {
      const p = gp.current;
      gp.current = null;
      if (!p) return;
      const { pageY } = e.nativeEvent;
      const now = performance.now();
      const dy = pageY - p.y0, dt = now - p.t;
      const cw = cellRef.current || 20;
      // speed over the last tenth of a second; a finger that paused before lifting counts as zero
      const from = p.trail.find((q) => q.t >= now - 110);
      const vy = from ? (pageY - from.y) / Math.max(16, now - from.t) : 0;
      if (!p.axis) g.actions.rotate();
      else if (p.axis === 'y' && dy < -cw * 1.2) g.actions.rotate();
      else if (p.axis === 'y' && dy > cw * 1.5 && (dt < 280 || vy > 1.1)) g.actions.drop();
    },
    onResponderTerminate: () => { gp.current = null; },
  }), [g]);

  // ---------- settings ----------
  const openSettings = useCallback(() => { g.pause(); setSettingsOpen(true); }, [g]);
  const changeSettings = useCallback((patch, effect) => {
    Object.assign(settings.current, patch);
    store.set('settings', settings.current);
    if (audio.current) audio.current.applyVolumes();
    if (effect === 'coin' && audio.current) audio.current.play('coin');
    if (effect === 'shake') g.addShake(260);
    if (effect === 'buzz') Vibration.vibrate(30);
    rerender();
  }, [g, store]);

  const overlayOpen = !!g.overlay;
  const showButtons = settings.current.buttons !== 'off';
  const hidden = overlayOpen ? s.hidden : null;

  return (
    <View style={s.root} onLayout={(e) => setRoot({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <StatusBar style="light" />
      {sceneImg ? (
        <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
          <SkImageEl image={sceneImg} x={0} y={0} width={root.w} height={root.h} fit="fill" />
        </Canvas>
      ) : null}

      <View
        style={[s.app, { paddingTop: insets.top + 10, paddingBottom: insets.bottom + 10, paddingLeft: insets.left + 14, paddingRight: insets.right + 14 }]}
        {...responder}
      >
        <View style={hidden} pointerEvents={overlayOpen ? 'none' : 'auto'}>
          <Hud
            game={g}
            nextPicture={nextPicture}
            onPause={() => (g.state === 'paused' ? g.resume() : g.pause())}
            onSettings={openSettings}
            // development builds only: long-press Next to fill two floors and watch the crane
            onDevDemo={__DEV__ ? () => {
              const grid = g.grid.map((row) => row.slice());
              for (const y of [ROWS - 1, ROWS - 2]) for (let x = 0; x < COLS; x++) grid[y][x] = { mat: (x + y) % 9, cheap: false, illegal: false, loose: false };
              g.debug.setGrid(grid);
              g.actions.drop();
            } : undefined}
          />
        </View>
        <Text style={[s.banner, overlayOpen && s.hidden, !g.bannerText && { opacity: 0 }]} numberOfLines={1}>{g.bannerText || ' '}</Text>

        <View
          style={[s.stage, hidden]}
          onLayout={(e) => { const l = e.nativeEvent.layout; setStage({ x: l.x, y: l.y, w: l.width, h: l.height }); }}
        >
          {cell ? (
            <Animated.View style={[s.boardwrap, shakeStyle]}>
              <View style={[s.board, { width: COLS * cell, height: ROWS * cell }]}>
                <Canvas style={{ width: COLS * cell, height: ROWS * cell }}>
                  <Group transform={[{ scale: cell / S }]}>
                    <Picture picture={boardPic} />
                  </Group>
                </Canvas>
                <View style={s.outline} pointerEvents="none" />
              </View>
              {toast ? (
                <Animated.View key={toast.id} entering={FadeIn.duration(150)} exiting={FadeOut.duration(150)} style={[s.toast, toast.danger && s.toastDanger]} pointerEvents="none">
                  <Text style={[s.toastText, toast.danger && { color: '#ffb3aa' }]}>{toast.msg}</Text>
                </Animated.View>
              ) : null}
            </Animated.View>
          ) : null}
        </View>

        {showButtons ? (
          <View style={hidden} pointerEvents={overlayOpen ? 'none' : 'auto'}>
            <Controls
              onAction={(act) => (g.state === 'play' ? g.actions[act]() : null)}
              kkReady={g.kkReady}
              active={g.state === 'play' && !settingsOpen}
            />
          </View>
        ) : null}
      </View>

      {overlayOpen ? (
        <Overlay
          o={g.overlay}
          unlocked={g.unlocked}
          onPrimary={() => { audio.current && audio.current.init(); g.primary(); }}
          onSecondary={() => g.secondary()}
          onPick={(i) => g.pickDistrict(i)}
          onSettings={openSettings}
          buildingName={buildingName}
          onName={() => setNameOpen(true)}
          onShare={() => {
            const d = g.district();
            shareResult({
              district: d, level: g.level, score: g.score, name: buildingName, sprites,
              floors: d.endless ? g.totalFloors : g.floors,
              storeys: g.storeys,
              finished: g.state === 'levelup',
            });
          }}
        />
      ) : null}

      <NameSheet
        visible={nameOpen}
        name={buildingName}
        onSave={(n) => { setBuildingName(n); store.set('name', n); }}
        onClose={() => setNameOpen(false)}
      />

      <SettingsSheet
        visible={settingsOpen}
        settings={settings.current}
        onChange={changeSettings}
        onClose={() => setSettingsOpen(false)}
        onReset={() => { g.resetProgress(); setSettingsOpen(false); }}
        lang={lang}
        onLanguage={onLanguage}
      />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.navyDeep },
  app: { flex: 1, gap: 6 },
  hidden: { opacity: 0 },
  banner: {
    height: 16, fontSize: 11, fontWeight: '700', lineHeight: 16, letterSpacing: 1.3, textTransform: 'uppercase', textAlign: 'center',
    color: '#ff9f94', textShadowColor: 'rgba(0,0,0,0.8)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 8,
  },
  stage: { flex: 1, minHeight: 0, alignItems: 'center', justifyContent: 'center' },
  boardwrap: { position: 'relative' },
  board: { borderRadius: 6, overflow: 'hidden' },
  outline: { ...StyleSheet.absoluteFillObject, borderRadius: 6, borderWidth: 1, borderColor: C.line },
  toast: {
    position: 'absolute', top: 12, alignSelf: 'center', maxWidth: '92%',
    paddingVertical: 7, paddingHorizontal: 14, borderRadius: 20, backgroundColor: 'rgba(8,14,24,0.88)',
  },
  toastDanger: { borderWidth: 1, borderColor: 'rgba(255,107,94,0.7)' },
  toastText: { color: C.goldBright, fontSize: 13, fontWeight: '700', lineHeight: 16, textAlign: 'center' },
});
