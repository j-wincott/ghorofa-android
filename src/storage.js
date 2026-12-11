// Progress and settings, saved on the phone. Everything is read once at start
// so the game can use it synchronously, the way it used localStorage.
import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFIX = 'ghorofa.';
const KEYS = ['best', 'unlocked', 'settings', 'name', 'penthouses', 'lang', 'reviewAsked'];

export async function loadStore() {
  const cache = new Map();
  try {
    const pairs = await AsyncStorage.multiGet(KEYS.map((k) => PREFIX + k));
    for (const [k, v] of pairs) if (v !== null) cache.set(k.slice(PREFIX.length), JSON.parse(v));
  } catch (e) { /* first run, or storage unavailable: start fresh */ }
  return {
    get(k, d) { return cache.has(k) ? cache.get(k) : d; },
    set(k, v) {
      cache.set(k, v);
      AsyncStorage.setItem(PREFIX + k, JSON.stringify(v)).catch(() => {});
    },
  };
}
