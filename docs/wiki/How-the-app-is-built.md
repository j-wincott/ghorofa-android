# How the app is built

Ghorofa for Android is the [web game](https://github.com/j-wincott/ghorofa) rebuilt in React Native with Expo. The rules were ported almost line for line, so the two stay easy to keep in step; the drawing is this app's own.

| Part | Where | Notes |
|---|---|---|
| Rules | `src/engine/` | Pure JavaScript with no React Native, so `npm test` can play it in Node. It talks to the app only through hooks for sound, vibration, messages and redraws. |
| Words | `src/i18n.js` | Every line in three languages. Menus are built when read, so they switch language instantly. |
| Drawing | `src/gfx/` | Skia. Materials are shaders (`materials.js`): each has a colour, a gloss and a height at every point, and is lit per pixel, once, into a sprite sheet painted behind the menus. Every block is one bay of a floor: a wall with its window or door on a concrete slab (`bays.js`), so ten in a row read as a storey. Background buildings are flats, glass, offices or concrete fins (`paintTower` in `city.js`), with their roofs and landmarks put together in `scene.js`. The ground climbs the picture as it goes back, so every receding wall has a plot, road or street under it, and overhanging blocks on the board stand on steel props. Sky, skyline and ground are kept per district; a finished floor redraws only the building. The board is recorded every frame, but the settled stack is replayed from one recording until it changes. |
| Screens | `src/ui/`, `src/GameScreen.js` | The game loop, gestures, HUD, buttons, menus and settings. |
| Sound | `src/audio.js` | Generated tones with react-native-audio-api, like the web game's Web Audio. |
| Saving | `src/storage.js` | On-device storage, loaded once at start. New saved values must be added to its key list. |
| Play Store | `src/updates.js` | Forced updates for important releases, and the one-time review card. |

## The crane

When a floor is completed, the engine records the finished row as a *lift*. The board draws the hook coming down while the floor flashes, then carries the whole floor into the scene, smaller and fainter as it goes, and lowers it onto the building. When it lands, the building is redrawn with the new storey and the lifted floor fades into it. The engine keeps every finished row in `storeys`, lowest first, and the building and share card are drawn from those same rows. A bay lost to cheap cement stays a bare frame. See `drawLift` in `src/gfx/board.js`.

## Principles

The same as the web game: smooth on a cheap phone, every trick warned and fair, no tracking or network calls. Read [CONTRIBUTING](https://github.com/j-wincott/ghorofa-android/blob/main/CONTRIBUTING.md) before your first pull request.
