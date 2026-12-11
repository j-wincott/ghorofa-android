// Shares a result as a picture with a short message, through Android's share sheet.
import { Share } from 'react-native';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { ImageFormat } from '@shopify/react-native-skia';
import { renderCard } from './gfx/card';
import { t, num } from './i18n';

export function shareMessage({ name, district, floors, score, finished }) {
  const what = district.endless
    ? t('cardEndless', { n: floors })
    : finished ? t('cardDone', { n: district.target, d: district.name }) : t('cardPart', { a: floors, b: district.target, d: district.name });
  return t('shareMsg', { who: name || 'Ghorofa', what, score: num(score), url: 'https://ghorofa.vercel.app' });
}

export async function shareResult(result) {
  const message = shareMessage(result);
  try {
    const image = renderCard(result);
    if (image && (await Sharing.isAvailableAsync())) {
      const file = new File(Paths.cache, 'ghorofa-' + Date.now() + '.png');
      await file.write(image.encodeToBytes(ImageFormat.PNG, 100));
      await Sharing.shareAsync(file.uri, { mimeType: 'image/png', dialogTitle: message });
      return;
    }
  } catch (e) {
    // fall back to sharing the text alone
  }
  await Share.share({ message });
}
