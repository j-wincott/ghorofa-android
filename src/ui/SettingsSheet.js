// Settings as a bottom sheet, like the web game on phones.
import { View, Text, Pressable, Switch, StyleSheet, Modal, ScrollView, Alert, Linking } from 'react-native';
import { t, LANGS } from '../i18n';
import Slider from '@react-native-community/slider';
import { SvgXml } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from './theme';
import { IconButton } from './Hud';
import { CloseIcon } from './Icons';
import { MARK } from './jwincott-mark';

export function SettingsSheet({ visible, settings, onChange, onClose, onReset, lang, onLanguage }) {
  const insets = useSafeAreaInsets();
  const set = (k) => (v) => onChange({ [k]: v });
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Pressable style={s.backdrop} onPress={onClose} accessibilityLabel={t('closeSettings')} />
      <View style={[s.sheet, { paddingBottom: insets.bottom + 20 }]}>
        <View style={s.grip} />
        <View style={s.head}>
          <Text style={s.h2}>{t('settings')}</Text>
          <IconButton label={t('closeSettings')} onPress={onClose}><CloseIcon /></IconButton>
        </View>
        <ScrollView>
          <Text style={s.h3}>{t('language')}</Text>
          <View style={s.langs}>
            {LANGS.map(([code, label]) => (
              <Pressable key={code} accessibilityRole="button" accessibilityState={{ selected: lang === code }} onPress={() => onLanguage(code)} style={[s.lang, lang === code && s.optOn]}>
                <Text style={[s.optText, lang === code && { color: C.navyDeep }]}>{label}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={s.h3}>{t('audio')}</Text>
          <Row label={t('soundEffects')}>
            <Slider
              style={s.slider} minimumValue={0} maximumValue={1} step={0.05}
              value={settings.sfx} onValueChange={set('sfx')} onSlidingComplete={() => onChange({}, 'coin')}
              minimumTrackTintColor={C.gold} maximumTrackTintColor={C.muted} thumbTintColor={C.goldBright}
            />
          </Row>
          <Row label={t('music')}>
            <Slider
              style={s.slider} minimumValue={0} maximumValue={1} step={0.05}
              value={settings.music} onValueChange={set('music')}
              minimumTrackTintColor={C.gold} maximumTrackTintColor={C.muted} thumbTintColor={C.goldBright}
            />
          </Row>
          <Row label={t('muteAll')}><Toggle value={settings.muted} onChange={set('muted')} /></Row>

          <Text style={s.h3}>{t('play')}</Text>
          <Row label={t('landingGuide')}><Toggle value={settings.ghost} onChange={set('ghost')} /></Row>
          <Row label={t('screenShake')}><Toggle value={settings.shake} onChange={(v) => onChange({ shake: v }, v ? 'shake' : null)} /></Row>
          <Row label={t('pace')}>
            <Choice value={settings.pace} options={[['relaxed', t('relaxed')], ['standard', t('standard')]]} onChange={set('pace')} />
          </Row>
          <Row label={t('vibration')}><Toggle value={settings.vibrate} onChange={(v) => onChange({ vibrate: v }, v ? 'buzz' : null)} /></Row>
          <Row label={t('buttons')}>
            <Choice value={settings.buttons === 'off' ? 'off' : 'on'} options={[['on', t('show')], ['off', t('hide')]]} onChange={set('buttons')} />
          </Row>

          <Text style={s.h3}>{t('progress')}</Text>
          <Row label={t('resetRow')}>
            <Pressable
              accessibilityRole="button"
              style={[s.small, s.danger]}
              onPress={() => Alert.alert(t('resetTitle'), t('resetBody'), [
                { text: t('cancel'), style: 'cancel' },
                { text: t('reset'), style: 'destructive', onPress: onReset },
              ])}
            >
              <Text style={[s.smallText, { color: C.danger }]}>{t('reset')}</Text>
            </Pressable>
          </Row>
          <Pressable accessibilityRole="link" onPress={() => Linking.openURL('https://jwincott.com')} style={s.credit}>
            <SvgXml xml={MARK} width={22} height={21} />
            <Text style={s.creditText}>{t('creditA')}<Text style={s.creditB}>Jwincott</Text>{t('creditB')}</Text>
          </Pressable>
          <Text style={s.promise}>{t('builtWithClaude')}</Text>
          <Text style={s.promise}>{t('promise')}</Text>
          <View style={s.legal}>
            <Pressable accessibilityRole="link" onPress={() => Linking.openURL('https://ghorofa.vercel.app/privacy')} hitSlop={10}>
              <Text style={s.legalText}>{t('privacy')}</Text>
            </Pressable>
            <Text style={s.promise}>·</Text>
            <Pressable accessibilityRole="link" onPress={() => Linking.openURL('https://ghorofa.vercel.app/terms')} hitSlop={10}>
              <Text style={s.legalText}>{t('terms')}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

function Row({ label, children }) {
  return (
    <View style={s.row}>
      <Text style={s.rowLabel}>{label}</Text>
      {children}
    </View>
  );
}
function Toggle({ value, onChange }) {
  return <Switch value={!!value} onValueChange={onChange} trackColor={{ false: C.navyDeep, true: C.gold }} thumbColor={value ? '#fff' : C.muted} />;
}
function Choice({ value, options, onChange }) {
  return (
    <View style={s.choice}>
      {options.map(([v, label]) => (
        <Pressable key={v} accessibilityRole="button" accessibilityState={{ selected: value === v }} onPress={() => onChange(v)} style={[s.opt, value === v && s.optOn]}>
          <Text style={[s.optText, value === v && { color: C.navyDeep }]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(4,8,16,0.6)' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '92%', backgroundColor: C.navy, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 22, paddingTop: 10 },
  grip: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: C.line, marginBottom: 8 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  h2: { fontSize: 22, fontWeight: '800', color: C.cream },
  h3: { fontSize: 10, fontWeight: '600', letterSpacing: 1.6, textTransform: 'uppercase', color: C.goldBright, marginTop: 16, marginBottom: 2 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14, minHeight: 50, borderBottomWidth: 1, borderBottomColor: C.line },
  rowLabel: { flex: 1, fontSize: 15, color: C.cream },
  slider: { width: '46%', height: 40 },
  choice: { flexDirection: 'row', backgroundColor: C.navyDeep, borderRadius: 10, padding: 3 },
  opt: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 },
  optOn: { backgroundColor: C.goldBright },
  langs: { flexDirection: 'row', gap: 8, backgroundColor: C.navyDeep, borderRadius: 12, padding: 4, marginTop: 8 },
  lang: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 9 },
  optText: { fontSize: 13, fontWeight: '700', color: C.cream },
  small: { borderRadius: 16, paddingVertical: 7, paddingHorizontal: 16, borderWidth: 1, borderColor: C.gold },
  danger: { borderColor: C.danger },
  smallText: { fontSize: 13, fontWeight: '700', color: C.goldBright },
  credit: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 40, marginTop: 18 },
  creditText: { fontSize: 12, color: C.muted },
  creditB: { color: C.goldBright, fontWeight: '700', textDecorationLine: 'underline' },
  legal: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, marginTop: 6, marginBottom: 8 },
  legalText: { fontSize: 13, color: C.muted, textDecorationLine: 'underline' },
  promise: { fontSize: 12, color: C.muted, textAlign: 'center', marginTop: 2, marginBottom: 4 },
});
