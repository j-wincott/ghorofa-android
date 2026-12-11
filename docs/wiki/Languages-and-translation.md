# Languages and translation

Ghorofa speaks **English**, **Kiswahili** and **Français**.

## Changing language

The first time you open the app, it asks you to choose, with your phone's language already selected. To change later, open **Settings**; Language is at the top. The whole game switches straight away.

Some words stay in Swahili in every language because they are part of the game's flavour: kanjo, kitu kidogo, fundi, matatu, stima, *Jengo limeanguka!* and *Ghorofa tatu!*. The [Nairobi glossary](https://github.com/j-wincott/ghorofa/wiki/Nairobi-glossary) explains them.

## Fixing a translation

The Kiswahili and French were written for the first release and need native speakers to make them sound natural. If something reads wrong, is too formal, or does not fit on the screen:

- **No code:** open a [Translation issue](https://github.com/j-wincott/ghorofa-android/issues/new/choose) saying where you saw it, what it says and what it should say.
- **With code:** every line is in [`src/i18n.js`](https://github.com/j-wincott/ghorofa-android/blob/main/src/i18n.js). Edit it and send a pull request. `npm test` checks that every line exists in all three languages with the same placeholders, such as `{n}`.

## Adding a language

Copy the `en` block in `src/i18n.js`, translate it, and add the language to `LANGS` at the top. Open an issue first so we can help, and so two people do not translate the same language at once.
