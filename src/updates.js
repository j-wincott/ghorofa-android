// Updates and reviews, both handled by the Play Store itself: nothing about the
// player leaves the phone through this code.
//
// Updates: Play keeps the app up to date on its own, so ordinary releases need
// nothing here. When a release fixes something serious, publish it with an
// in-app update priority of 4 or 5 (see the README): players then get Google's
// full-screen "Update now" before they can play. Below 4 we do nothing, because
// a background update restarts the app the moment it has downloaded, which
// could end someone's game.
//
// Reviews: Google's own review card, asked once, after a happy moment.
// Google decides whether it actually appears and how often.
import * as Updates from 'expo-in-app-updates';
import * as StoreReview from 'expo-store-review';

export const IMPORTANT_PRIORITY = 4;
export const REVIEW_AFTER_DISTRICT = 3; // finishing the third district

let checking = false;
export async function checkForImportantUpdate() {
  if (checking) return;
  checking = true;
  try {
    const info = await Updates.checkForUpdate();
    if (info.updateAvailable && (info.serverPriority || 0) >= IMPORTANT_PRIORITY && info.immediateAllowed) {
      await Updates.startUpdate(true);
    }
  } catch (e) {
    // not installed from Play (a debug build or sideloaded APK), or offline
  } finally {
    checking = false;
  }
}

/** Call when a district is finished; asks at most once, ever. */
export async function maybeAskForReview(store, districtsDone) {
  if (districtsDone < REVIEW_AFTER_DISTRICT || store.get('reviewAsked', false)) return;
  store.set('reviewAsked', true);
  try {
    if (await StoreReview.hasAction()) await StoreReview.requestReview();
  } catch (e) {
    // no Play Store on this phone
  }
}
