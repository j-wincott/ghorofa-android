// Full-screen overlays: the menu with its district route, briefings, results, pause.
import { useEffect, useRef } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, Linking } from 'react-native';
import { t } from '../i18n';
import { LinearGradient } from 'expo-linear-gradient';
import { SvgXml } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DISTRICTS } from '../engine/constants';
import { C, eyebrow } from './theme';
import { IconButton } from './Hud';
import { SettingsIcon } from './Icons';
import { LOGO } from './jwincott-logo';

const ROUTE_ROW = 38;

export function Overlay({ o, unlocked, onPrimary, onSecondary, onPick, onSettings, buildingName, onName, onShare }) {
  const insets = useSafeAreaInsets();
  const route = useRef(null);
  const menu = o.kind === 'menu';

  // scroll the route so the district you are on is in view
  useEffect(() => {
    if (o.route && route.current) route.current.scrollTo({ y: Math.max(0, unlocked * ROUTE_ROW - 60), animated: false });
  }, [o, unlocked]);

  return (
    <View style={StyleSheet.absoluteFill}>
      <LinearGradient
        colors={['rgba(8,14,24,0.3)', 'rgba(8,14,24,0.55)', 'rgba(8,14,24,0.9)', 'rgba(8,14,24,0.97)']}
        locations={[0, 0.2, 0.55, 1]}
        style={StyleSheet.absoluteFill}
      />
      <IconButton label={t('settings')} onPress={onSettings} style={[s.settings, { top: insets.top + 10, right: insets.right + 12 }]}>
        <SettingsIcon />
      </IconButton>
      <ScrollView
        contentContainerStyle={[s.scroll, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 22, paddingLeft: insets.left + 22, paddingRight: insets.right + 22 }]}
        bounces={false}
      >
        <View style={s.inner}>
          {o.logo ? (
            <Pressable accessibilityRole="link" accessibilityLabel={t('visitJwincott')} onPress={() => Linking.openURL('https://jwincott.com')} style={s.logo}>
              <SvgXml xml={LOGO} width={132} height={41} />
            </Pressable>
          ) : null}
          {o.eyebrow ? <Text style={[eyebrow, { marginBottom: 4 }]}>{o.eyebrow}</Text> : null}
          <Text style={[s.title, menu && s.titleMenu]} adjustsFontSizeToFit numberOfLines={menu ? 1 : 2}>{o.title}</Text>
          {o.text ? <Text style={s.text}>{o.text}</Text> : null}
          {o.list && o.list.length ? (
            <View style={s.list}>
              {o.list.map(([k, v]) => (
                <View key={k} style={s.li}>
                  <Text style={s.liKey}>{k}</Text>
                  <Text style={s.liVal}>{String(v)}</Text>
                </View>
              ))}
            </View>
          ) : null}
          {menu ? (
            <Pressable accessibilityRole="button" accessibilityLabel={buildingName ? t('renameBuilding', { n: buildingName }) : t('nameYourBuilding')} onPress={onName} style={s.nameRow}>
              <Text style={eyebrow}>{t('yourBuilding')}</Text>
              <Text style={[s.name, !buildingName && { color: C.goldBright }]} numberOfLines={1}>{buildingName || t('nameYourBuilding')}  ✎</Text>
            </Pressable>
          ) : null}
          {o.route ? (
            <ScrollView ref={route} style={s.route} nestedScrollEnabled>
              {DISTRICTS.map((d, i) => {
                const done = i < unlocked, current = i === unlocked, locked = i > unlocked;
                const first = i === 0, last = i === DISTRICTS.length - 1;
                return (
                  <Pressable
                    key={d.name}
                    disabled={locked}
                    onPress={() => onPick(i)}
                    accessibilityRole="button"
                    accessibilityLabel={locked ? t('locked', { d: d.name }) : d.name}
                    style={[s.stop, locked && { opacity: 0.38 }]}
                  >
                    <View style={[s.track, first && { top: ROUTE_ROW / 2 }, last && { bottom: ROUTE_ROW / 2 }, done && { backgroundColor: C.gold }]} />
                    <View style={[s.dot, done && s.dotDone, current && s.dotCurrent]} />
                    <Text style={s.rn}>{d.name}</Text>
                    <Text style={s.rm}>{d.endless ? t('endless') : t('floorsN', { n: d.target })}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}
          <Pressable accessibilityRole="button" onPress={onPrimary} style={({ pressed }) => [s.primary, pressed && { transform: [{ scale: 0.98 }] }]}>
            <LinearGradient colors={[C.goldBright, C.gold]} style={StyleSheet.absoluteFill} />
            <Text style={s.primaryText}>{o.btn}</Text>
          </Pressable>
          {onShare && (o.kind === 'over' || o.kind === 'levelup') ? (
            <Pressable accessibilityRole="button" onPress={onShare} style={s.share}>
              <Text style={s.shareText}>{t('shareMyBuilding')}</Text>
            </Pressable>
          ) : null}
          {o.btn2 ? (
            <Pressable accessibilityRole="button" onPress={onSecondary} style={s.link}>
              <Text style={s.linkText}>{o.btn2}</Text>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  settings: { position: 'absolute', zIndex: 2 },
  scroll: { flexGrow: 1, justifyContent: 'flex-end', alignItems: 'center' },
  inner: { width: '100%', maxWidth: 400 },
  logo: { alignSelf: 'flex-start', marginBottom: 18 },
  title: { fontSize: 44, fontWeight: '800', lineHeight: 46, letterSpacing: -0.8, color: C.cream, marginBottom: 12 },
  titleMenu: { letterSpacing: 5.5, textTransform: 'uppercase', fontSize: 42 },
  text: { fontSize: 15, lineHeight: 22, color: C.muted, marginBottom: 16 },
  list: { marginBottom: 18, borderTopWidth: 1, borderTopColor: C.line },
  li: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: C.line },
  liKey: { fontSize: 14, fontWeight: '700', color: C.cream },
  liVal: { flex: 1, fontSize: 14, lineHeight: 19, color: C.muted, textAlign: 'right' },
  route: { maxHeight: ROUTE_ROW * 6.5, marginBottom: 18 },
  stop: { height: ROUTE_ROW, flexDirection: 'row', alignItems: 'center', paddingLeft: 28 },
  track: { position: 'absolute', left: 6, top: 0, bottom: 0, width: 2, backgroundColor: C.line },
  dot: { position: 'absolute', left: 1, width: 12, height: 12, borderRadius: 6, backgroundColor: C.navyDeep, borderWidth: 2, borderColor: C.muted },
  dotDone: { backgroundColor: C.goldBright, borderWidth: 0 },
  dotCurrent: { borderWidth: 3, borderColor: C.goldBright, shadowColor: C.goldBright, elevation: 4 },
  rn: { fontSize: 16, fontWeight: '700', color: C.cream },
  rm: { marginLeft: 'auto', fontSize: 12, color: C.muted },
  primary: { height: 54, borderRadius: 27, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', elevation: 8, shadowColor: C.gold },
  primaryText: { fontSize: 16, fontWeight: '800', letterSpacing: 0.3, color: C.navyDeep },
  nameRow: { marginBottom: 14, paddingVertical: 4 },
  name: { fontSize: 18, fontWeight: '800', color: C.cream, marginTop: 2 },
  share: { height: 48, borderRadius: 24, borderWidth: 1.5, borderColor: C.goldBright, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  shareText: { fontSize: 15, fontWeight: '800', color: C.goldBright },
  link: { height: 44, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  linkText: { fontSize: 14, fontWeight: '600', color: C.muted },
});
