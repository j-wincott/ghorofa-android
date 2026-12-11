// Ghorofa for Android: build Nairobi, one floor at a time. A Jwincott game.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { getLocales } from 'expo-localization';
import { loadStore } from './src/storage';
import { setLang, pickLang, randomBuildingName } from './src/i18n';
import { checkForImportantUpdate } from './src/updates';
import GameScreen from './src/GameScreen';
import { LanguagePicker } from './src/ui/LanguagePicker';

SplashScreen.preventAutoHideAsync().catch(() => {});

function phoneLanguage() {
  try { return pickLang(getLocales()[0].languageCode); } catch (e) { return 'en'; }
}

export default function App() {
  const [store, setStore] = useState(null);
  const [lang, setLangState] = useState(null);
  useEffect(() => {
    loadStore().then((st) => {
      // a new player gets a building name straight away; they can change it on the menu
      if (!st.get('name', '')) st.set('name', randomBuildingName());
      const saved = st.get('lang', null);
      if (saved) setLang(saved);
      setLangState(saved);
      setStore(st);
    });
    checkForImportantUpdate();
  }, []);
  useEffect(() => {
    if (store) SplashScreen.hideAsync().catch(() => {});
  }, [store]);

  const chooseLanguage = (l) => { setLang(l); store.set('lang', l); setLangState(l); };
  let screen = <View style={{ flex: 1, backgroundColor: '#0c1726' }} />;
  if (store && !lang) screen = <LanguagePicker initial={phoneLanguage()} onDone={chooseLanguage} />;
  else if (store) screen = <GameScreen store={store} lang={lang} onLanguage={chooseLanguage} />;
  return <SafeAreaProvider>{screen}</SafeAreaProvider>;
}
