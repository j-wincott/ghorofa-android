// First launch only: pick a language. The phone's language is chosen already,
// so most people just tap Continue. It can be changed later in Settings.
import { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import { StatusBar } from 'expo-status-bar';
import { LANGS, setLang, t } from '../i18n';
import { C } from './theme';
import { LOGO } from './jwincott-logo';

export function LanguagePicker({ initial, onDone }) {
  const insets = useSafeAreaInsets();
  const [lang, setChoice] = useState(initial);
  setLang(lang); // the screen itself switches as you tap
  return (
    <LinearGradient colors={['#3a2a2e', C.navy, C.navyDeep]} style={[s.root, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
      <StatusBar style="light" />
      <View style={s.top}>
        <SvgXml xml={LOGO} width={200} height={62} />
        <Text style={s.title}>GHOROFA</Text>
      </View>
      <View>
        <Text style={s.h}>{t('chooseLanguage')}</Text>
        {LANGS.map(([code, label]) => (
          <Pressable
            key={code}
            accessibilityRole="radio"
            accessibilityState={{ checked: lang === code }}
            onPress={() => setChoice(code)}
            style={[s.opt, lang === code && s.optOn]}
          >
            <Text style={[s.optText, lang === code && { color: C.goldBright }]}>{label}</Text>
            <View style={[s.radio, lang === code && s.radioOn]} />
          </Pressable>
        ))}
        <Pressable accessibilityRole="button" onPress={() => onDone(lang)} style={s.primary}>
          <LinearGradient colors={[C.goldBright, C.gold]} style={StyleSheet.absoluteFill} />
          <Text style={s.primaryText}>{t('continue')}</Text>
        </Pressable>
      </View>
    </LinearGradient>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 24, justifyContent: 'space-between' },
  top: { alignItems: 'center', gap: 14, marginTop: 40 },
  title: { fontSize: 36, fontWeight: '800', letterSpacing: 6, color: C.cream },
  h: { fontSize: 22, fontWeight: '800', color: C.cream, marginBottom: 14 },
  opt: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 60, paddingHorizontal: 18,
    borderRadius: 14, borderWidth: 1.5, borderColor: C.line, marginBottom: 10,
  },
  optOn: { borderColor: C.goldBright, backgroundColor: 'rgba(230,201,143,0.08)' },
  optText: { fontSize: 18, fontWeight: '700', color: C.cream },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: C.muted },
  radioOn: { borderWidth: 7, borderColor: C.goldBright },
  primary: { height: 54, borderRadius: 27, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  primaryText: { fontSize: 16, fontWeight: '800', color: C.navyDeep },
});
