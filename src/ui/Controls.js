// Round glass buttons under the board, with hold-to-repeat for movement.
// Four buttons only: lowering is a drag down on the board, and KK appears in
// the gap between them only while a kanjo is on site.
import { useEffect, useRef } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { t } from '../i18n';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withTiming, withSequence, withSpring, cancelAnimation } from 'react-native-reanimated';
import { C } from './theme';
import { LeftIcon, RightIcon, RotateIcon, DropIcon } from './Icons';

const REPEAT = new Set(['left', 'right']);

export function Controls({ onAction, kkReady, active }) {
  const hold = useRef({ timer: 0, interval: 0 });
  const stop = () => { clearTimeout(hold.current.timer); clearInterval(hold.current.interval); };
  useEffect(() => stop, []);
  // A release can be lost (a menu opens over the finger, the app is left), so
  // a held button never keeps repeating once the board is not in play.
  useEffect(() => { if (!active) stop(); }, [active]);

  const press = (act) => {
    onAction(act);
    stop();
    if (REPEAT.has(act)) {
      hold.current.timer = setTimeout(() => {
        hold.current.interval = setInterval(() => { if (onAction(act) === null) stop(); }, 70);
      }, 190);
    }
  };
  const btn = (act, label, child, extra) => (
    <Pressable
      key={act}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPressIn={() => press(act)}
      onPressOut={stop}
      style={({ pressed }) => [s.btn, extra && extra.style, pressed && s.pressed]}
    >
      {extra && extra.gold ? <LinearGradient colors={[C.goldBright, C.gold]} style={StyleSheet.absoluteFill} /> : null}
      {child}
    </Pressable>
  );

  return (
    <View style={s.row}>
      <View style={s.pad}>
        {btn('left', t('moveLeft'), <LeftIcon />)}
        {btn('right', t('moveRight'), <RightIcon />)}
      </View>
      <View style={s.mid}>
        <Kk ready={kkReady} onPress={() => press('bribe')} />
      </View>
      <View style={s.pad}>
        {btn('rotate', t('rotate'), <RotateIcon size={26} />, { style: s.big })}
        {btn('drop', t('hardDrop'), <DropIcon size={26} color={C.navyDeep} />, { style: [s.big, s.gold], gold: true })}
      </View>
    </View>
  );
}

// the bribe button pops in when there is somebody to bribe, and pulses
function Kk({ ready, onPress }) {
  const k = useSharedValue(0);
  useEffect(() => {
    if (ready) k.value = withSequence(withSpring(1, { damping: 9 }), withRepeat(withTiming(1.1, { duration: 500 }), -1, true));
    else { cancelAnimation(k); k.value = withTiming(0, { duration: 140 }); }
  }, [ready, k]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, k.value), transform: [{ scale: k.value }] }));
  return (
    <Animated.View style={style} pointerEvents={ready ? 'auto' : 'none'}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('payKitu')}
        onPressIn={onPress}
        style={[s.btn, s.kk]}
      >
        <Text style={s.kkText}>KK</Text>
      </Pressable>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 2 },
  pad: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  mid: { flex: 1, alignItems: 'center' },
  btn: {
    width: 54, height: 54, borderRadius: 27, overflow: 'hidden',
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(245,242,235,0.09)',
    borderWidth: 1, borderColor: 'rgba(245,242,235,0.24)',
  },
  pressed: { transform: [{ scale: 0.9 }], backgroundColor: 'rgba(245,242,235,0.24)' },
  big: { width: 62, height: 62, borderRadius: 31 },
  gold: { borderWidth: 0, elevation: 6, shadowColor: C.gold },
  kk: { width: 50, height: 50, borderRadius: 25, borderWidth: 2, borderColor: C.goldBright, backgroundColor: 'rgba(12,23,38,0.85)' },
  kkText: { fontSize: 13, fontWeight: '800', letterSpacing: 0.5, color: C.goldBright },
});
