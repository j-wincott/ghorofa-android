// The heads-up display: district and floors, score and bribes, Next and tools.
// Type only, no boxes, laid over the scene as in the web game.
import { useEffect } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { t, num } from '../i18n';
import { Canvas, Picture } from '@shopify/react-native-skia';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withSequence, withTiming, cancelAnimation } from 'react-native-reanimated';
import { DISTRICTS } from '../engine/constants';
import { C, eyebrow, shadowText } from './theme';
import { PauseIcon, SettingsIcon } from './Icons';

export const NEXT_SIZE = 38;

export function Hud({ game, nextPicture, onPause, onSettings, onDevDemo }) {
  const d = game.district();
  const lying = !!game.next && game.next.shown !== game.next.key && game.inGame();
  const pct = d.endless ? 100 : Math.min(100, (game.floors / d.target) * 100);

  return (
    <View style={s.hud}>
      <View style={s.left}>
        <Text style={eyebrow} numberOfLines={1}>{d.endless ? t('endless') : t('districtOf', { i: game.level + 1, n: DISTRICTS.length - 1 })}</Text>
        <Text style={s.district} numberOfLines={1}>{d.name}</Text>
        <View style={s.bar}><View style={[s.barFill, { width: pct + '%' }]} /></View>
        <Text style={s.sub} numberOfLines={1}>{d.endless ? t('floorsN', { n: game.totalFloors }) : t('floorsOf', { a: game.floors, b: d.target })}</Text>
      </View>
      <View style={s.mid}>
        <Text style={eyebrow}>{t('score')}</Text>
        <Text style={s.score}>{num(game.score)}</Text>
        <Text style={s.coins} accessibilityLabel={t('kituOf', { n: game.kitu })}>{'●'.repeat(game.kitu) + '○'.repeat(3 - game.kitu)}</Text>
      </View>
      <View style={s.right}>
        <Pressable style={s.nextwrap} onLongPress={onDevDemo} disabled={!onDevDemo} accessible={false}>
          <Text style={eyebrow}>{t('next')}</Text>
          <Wobble on={lying}>
            <Canvas style={{ width: NEXT_SIZE, height: NEXT_SIZE }}>
              {nextPicture ? <Picture picture={nextPicture} /> : null}
            </Canvas>
          </Wobble>
        </Pressable>
        <IconButton label={t('pause')} onPress={onPause}><PauseIcon /></IconButton>
        <IconButton label={t('settings')} onPress={onSettings}><SettingsIcon /></IconButton>
      </View>
    </View>
  );
}

// a lying Next box wobbles
function Wobble({ on, children }) {
  const r = useSharedValue(0);
  useEffect(() => {
    if (on) r.value = withRepeat(withSequence(withTiming(-4, { duration: 125 }), withTiming(4, { duration: 250 }), withTiming(0, { duration: 125 })), -1);
    else { cancelAnimation(r); r.value = 0; }
  }, [on, r]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: r.value + 'deg' }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

export function IconButton({ label, onPress, children, style }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [s.icon, pressed && s.iconPressed, style]}
    >
      {children}
    </Pressable>
  );
}

const s = StyleSheet.create({
  hud: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  left: { flex: 1, minWidth: 0 },
  district: { fontSize: 19, fontWeight: '800', color: C.cream, lineHeight: 22, ...shadowText },
  bar: { height: 3, width: '100%', maxWidth: 132, backgroundColor: 'rgba(245,242,235,0.2)', borderRadius: 2, marginTop: 5, marginBottom: 3, overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: C.goldBright, borderRadius: 2 },
  sub: { fontSize: 11.5, color: C.muted, ...shadowText },
  mid: { alignItems: 'center' },
  score: { fontSize: 30, fontWeight: '800', color: C.cream, lineHeight: 32, fontVariant: ['tabular-nums'], marginTop: 1, ...shadowText },
  coins: { marginTop: 2, fontSize: 12, letterSpacing: 3.4, color: C.goldBright },
  right: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'flex-start', gap: 2 },
  nextwrap: { alignItems: 'center', gap: 1, marginRight: 4 },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  iconPressed: { backgroundColor: 'rgba(245,242,235,0.12)', transform: [{ scale: 0.9 }] },
});
