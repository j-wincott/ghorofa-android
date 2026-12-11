# Building from source

You need **Node.js 20+**, **Android Studio** (for the Android SDK and an emulator) and **Java 17**.

```bash
git clone https://github.com/j-wincott/ghorofa-android.git
cd ghorofa-android
npm install
npm run android
```

This builds a development version, installs it on a running emulator or a phone connected with USB debugging, and starts Metro. Edit any file in `src/` and the app reloads in a second or two.

| Command | What it does |
|---|---|
| `npm run android` | Build and run a development version |
| `npm start` | Start Metro only, for a development build that is already installed |
| `npm test` | Play the rules engine headlessly and check every translation |
| `npm run android:release` | Build a release version |

## Tips

- **The first build is slow** (several minutes). Later builds only redo what changed.
- **"Cannot connect to Expo CLI"** on an emulator: run `adb reverse tcp:8081 tcp:8081`, then reload.
- **Added a package with native code?** Run `npx expo prebuild --platform android --clean`, then build again. The `android/` folder is generated and not in git.
- **Watch the crane quickly:** in a development build, long-press the Next box to fill two floors.
- Play Store updates and the review card only work in a copy installed from Google Play, not in a development build.
