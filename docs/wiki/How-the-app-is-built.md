# How the app is built

Ghorofa for Android is the [web game](https://github.com/j-wincott/ghorofa) rebuilt in React Native with Expo. The rules and the drawing code were ported almost line for line, so the two stay easy to keep in step.

| Part | Where | Notes |
|---|---|---|
| Rules | `src/engine/` | Pure JavaScript with no React Native, so `npm test` can play it in Node. It talks to the app only through hooks for sound, vibration, messages and redraws. |
| Words | `src/i18n.js` | Every line in three languages. Menus are built when read, so they switch language instantly. |
| Drawing | `src/gfx/` | Skia. `ctx2d.js` lets the web game's canvas code run nearly unchanged. The city is drawn once and redrawn only when a floor lands; the board is recorded every frame. |
| Screens | `src/ui/`, `src/GameScreen.js` | The game loop, gestures, HUD, buttons, menus and settings. |
| Sound | `src/audio.js` | Generated tones with react-native-audio-api, like the web game's Web Audio. |
| Saving | `src/storage.js` | On-device storage, loaded once at start. New saved values must be added to its key list. |
| Play Store | `src/updates.js` | Forced updates for important releases, and the one-time review card. |

## The crane

When a floor is completed, the engine records the finished row as a *lift*. The board draws the hook coming down while the floor flashes, then carries the slab into the scene, smaller and fainter as it goes, and lowers it onto the building. When it lands, the city is redrawn with the new storey and the slab fades into it. See `drawLift` in `src/gfx/board.js`.

## Principles

The same as the web game: smooth on a cheap phone, every trick warned and fair, no tracking or network calls. Read [CONTRIBUTING](https://github.com/j-wincott/ghorofa-android/blob/main/CONTRIBUTING.md) before your first pull request.
