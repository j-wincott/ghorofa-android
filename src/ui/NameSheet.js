// Name your building. The name goes on the site sign and on the share card.
import { useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, Modal, StyleSheet, KeyboardAvoidingView } from 'react-native';
import { t, randomBuildingName } from '../i18n';
import { LinearGradient } from 'expo-linear-gradient';
import { C, eyebrow } from './theme';

export const NAME_MAX = 22;

// keep names tidy: no line breaks, single spaces, a sensible length
export function cleanName(s) {
  return (s || '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
}

export function NameSheet({ visible, name, onSave, onClose }) {
  const [text, setText] = useState(name);
  useEffect(() => { if (visible) setText(name); }, [visible, name]);
  const save = () => { onSave(cleanName(text) || randomBuildingName()); onClose(); };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={s.wrap}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t('close')} />
        <View style={s.card}>
          <Text style={eyebrow}>{t('yourBuilding')}</Text>
          <Text style={s.h}>{t('nameIt')}</Text>
          <Text style={s.p}>{t('nameHelp')}</Text>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={t('nameYourBuilding')}
            placeholderTextColor="rgba(245,242,235,0.35)"
            maxLength={NAME_MAX}
            autoFocus
            autoCapitalize="words"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={save}
            style={s.input}
            accessibilityLabel={t('nameYourBuilding')}
          />
          <Pressable accessibilityRole="button" onPress={() => setText(randomBuildingName())} style={s.another}>
            <Text style={s.anotherText}>🎲  {t('anotherName')}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={save} style={s.primary}>
            <LinearGradient colors={[C.goldBright, C.gold]} style={StyleSheet.absoluteFill} />
            <Text style={s.primaryText}>{t('save')}</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'center', padding: 22, backgroundColor: 'rgba(4,8,16,0.7)' },
  card: { backgroundColor: C.navy, borderRadius: 22, padding: 22, gap: 8 },
  h: { fontSize: 26, fontWeight: '800', color: C.cream },
  p: { fontSize: 14, lineHeight: 20, color: C.muted, marginBottom: 6 },
  input: { height: 52, borderRadius: 12, backgroundColor: C.navyDeep, color: C.cream, fontSize: 18, fontWeight: '700', paddingHorizontal: 14, marginBottom: 8 },
  another: { alignSelf: 'flex-start', paddingVertical: 8, marginBottom: 6 },
  anotherText: { fontSize: 14, fontWeight: '700', color: C.goldBright },
  primary: { height: 50, borderRadius: 25, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  primaryText: { fontSize: 16, fontWeight: '800', color: C.navyDeep },
});
