# Ghorofa for Android

**Build Nairobi, one floor at a time.** A falling-block building game where the city fights back.

This is the native Android version of [Ghorofa](https://github.com/j-wincott/ghorofa) (play the web version at <https://ghorofa.vercel.app>). It has the same rules, districts and tricks, rebuilt in React Native so it runs as a real Android app, with its own realistic look: lit materials, a modelled Nairobi skyline and a building that goes up the way real ones do.

Free. No ads. No in-app purchases. No tracking. Works offline. Ghorofa is a Jwincott game, open source under the MIT License.


<p>
  <img src="docs/screenshots/language.png" width="200" alt="Choosing a language on first launch">
  <img src="docs/screenshots/menu-kiswahili.png" width="200" alt="The menu in Kiswahili">
  <img src="docs/screenshots/play.png" width="200" alt="Playing in the CBD">
  <img src="docs/screenshots/settings.png" width="200" alt="Settings">
</p>

## How it is built

| Part | Built with |
|---|---|
| App | [Expo](https://expo.dev) (React Native) |
| Board, blocks and city scene | [React Native Skia](https://shopify.github.io/react-native-skia/) |
| Sound and music | [react-native-audio-api](https://docs.swmansion.com/react-native-audio-api/): the same generated tones as the web game |
| Saved progress | AsyncStorage, on the phone only |

## Project layout

| Path | What it is |
|---|---|
| `src/engine/constants.js` | Materials, shapes, tricks and districts. Most tuning happens here. |
| `src/engine/game.js` | The rules: movement, locking, collapse, chains, tricks, menus. No drawing or sound, so it runs under Node too. |
| `src/gfx/` | Drawing. `materials.js` holds a shader for each building material, `bays.js` the window, door and slab that make each block one bay of a floor, `sprites.js` the painted blocks, `city.js` the sky, the fronts of the background buildings and the ground, `scene.js` the skyline and your building, `props.js` the matatu, boda, stork and crane hook, `fx.js` dust and sparks. `ctx2d.js` gives Skia the drawing calls of a browser canvas. |
| `src/ui/` | HUD, on-screen buttons, overlays and settings. |
| `src/GameScreen.js` | The game loop, layout, touch gestures, Back button and pausing. |
| `src/audio.js` | Sound effects and music. |
| `scripts/test-engine.mjs` | Headless tests for the rules. |

## Run it

You need Node 20 or later, Java 17 and the Android SDK (Android Studio installs both).

```bash
npm install
npm test             # rules tests, no phone needed
npm run android      # builds, installs and opens it on an emulator or a plugged-in phone
```

This app uses native libraries, so it does not run in Expo Go. `npm run android` makes a development build. After the first build, `npm start` is enough while you change JavaScript.

For a release build on a connected device:

```bash
npm run android:release
```

## Controls

| Action | Touch (anywhere on screen) | Buttons |
|---|---|---|
| Move | Drag sideways; the piece follows your finger | ← → (hold to repeat) |
| Rotate | Tap, or swipe up | ⟳ |
| Lower | Drag down slowly | |
| Drop | Flick down | Gold button |
| Bribe kanjo | | KK, which appears while a kanjo is on site |
| Pause | Back button, or the pause icon | |

Leaving the app pauses the game and stops the sound.

## What is new in the Android version

- **Multi-floor clears have names.** Two floors at once is a Double storey, three is Ghorofa tatu (plus a kitu kidogo coin), and four is a Penthouse, with its own fanfare and a gold flash. The menu counts your penthouses.
- **Bribes are a gamble.** One bribe in four is an undercover sting: the kanjo still leaves, but the fine costs you a finished floor.
- **Name your building** from the menu. The name goes on your site sign and on your share card.
- **Share my building**: when a district ends, share a picture of your building in its district with your score.
- **The crane carries every finished floor** out of the board and sets it on top of your building, which gains the storey as it lands. The floor you see in the building is the row you filled, block for block.
- **Your building has a name from the start**, a random one like "Kamau Heights". Change it from the menu, or roll another with the dice.
- **English, Kiswahili and Français.** Picked on first launch (the phone's language is preselected) and changeable in Settings. The Swahili game words stay in every language. All text is in `src/i18n.js`. The Kiswahili and French were written by Claude: have a native speaker read them before release.

## Building for Google Play

The app is linked to an EAS project (`extra.eas.projectId` in `app.json`), and `eas.json` has three build profiles:

```bash
eas build --platform android --profile production   # an .aab for Play, built in the cloud
eas build --platform android --profile preview      # an .apk to install on a phone and test
eas submit --platform android --profile production  # send the latest build to Play's production track
```

EAS counts the version code up by itself on every production build (`appVersionSource: remote`). The very first upload to Play has to be done by hand in Play Console; `eas submit` works after that, once a Google service account key is set up.

## Icons

`python3 scripts/make-icons.py` draws every icon, for this app and the web game: a Nairobi skyline at sunset, built from the game's blocks, with a gold piece falling into the last gap. Upload `assets/play-store-icon.png` (512 × 512) as the Play Store icon.

## Updates and reviews

Both go through the Play Store, so nothing about the player leaves the phone (`src/updates.js`). Neither works in a debug build or a sideloaded APK; test them from an internal testing track.

- **Ordinary releases** need nothing: Play updates the app on its own.
- **Important releases** (a crash fix, a rule change) can force an update. Publish the release with an in-app update priority of **4 or 5**, and players get Google's full-screen "Update now" when they open the app. Play Console has no box for this: set `inAppUpdatePriority` on the release through the Play Developer API (for example with fastlane `upload_to_play_store(in_app_update_priority: 5)`). Background updates are deliberately not used, because one restarts the app the moment it downloads, which would end a game.
- **Review prompt:** Google's own review card, asked once, 1.5 seconds after a player finishes their third district. Google decides whether it shows. Never add "rate us 5 stars" text around it: Play policy forbids steering reviews.

## Play Store listing checklist

- Package name: **`com.jwincott.games.ghorofa`**. It is permanent once the first build is uploaded, so never change it in `app.json` after that.
- Store listing: <https://play.google.com/store/apps/details?id=com.jwincott.games.ghorofa>
- Target audience: **13 and over** (keeps the app out of the Families programme).
- Data safety: **no data collected, no data shared.**
- Privacy policy: <https://ghorofa.vercel.app/privacy> (required even though nothing is collected). Terms: <https://ghorofa.vercel.app/terms>.

## Keeping it in step with the web game

The rules started as a copy of the web game's `game.js`; the art here is this app's own. When you change a rule or a timing there, make the same change in `src/engine/` here, and run `npm test`.

## Join in

You do not need to write code to help. Playtesting on your phone, telling us where a district stopped being fun, and fixing the Kiswahili or French are all hugely useful.

- **[Discussions](https://github.com/j-wincott/ghorofa-android/discussions)**: ideas, questions and feedback
- **[Wiki](https://github.com/j-wincott/ghorofa-android/wiki)**: installing, controls, languages, building from source and how the app works
- **[Issues](https://github.com/j-wincott/ghorofa-android/issues/new/choose)**: bug reports, translation fixes, balance feedback and ideas
- **[CONTRIBUTING](CONTRIBUTING.md)**: how to set up and send a pull request. Please read the [code of conduct](CODE_OF_CONDUCT.md) too.

The wiki's source is in [`docs/wiki/`](docs/wiki), so wiki changes can be suggested in a pull request.

## Privacy and terms

Ghorofa collects no personal data. Read the [privacy policy](https://ghorofa.vercel.app/privacy) and the [terms of use](https://ghorofa.vercel.app/terms); both are linked from the app's Settings. Security problems: see [SECURITY.md](SECURITY.md).

## Credits

Ghorofa is a Jwincott game, built in Nairobi. Built with Claude, Anthropic's AI, which wrote much of the code alongside the Jwincott team.

## License

MIT. See [LICENSE](LICENSE).
