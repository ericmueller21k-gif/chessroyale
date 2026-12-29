# Fonts

- `press-start-2p.woff2`: Press Start 2P by CodeMan38, SIL Open Font License 1.1 (https://fonts.google.com/specimen/Press+Start+2P). Latin subset, from Google Fonts. Used for the God King's speech bubble and menus.
- `archivo.woff2`: Archivo by Omnibus-Type, SIL Open Font License 1.1 (https://fonts.google.com/specimen/Archivo). Variable weight, latin subset, from Google Fonts. The front door's text.
- `archivo-game.woff2`: Archivo by The Archivo Project Authors (https://github.com/Omnibus-Type/Archivo), SIL Open Font License 1.1, version
  2.001 (from `@fontsource-variable/archivo` 6.0.1, its Latin file with a width axis). Modified: width 99, weights 100 to 700, Arial's line
  height, digits of one width, and `archivo.woff2`'s characters only (`scripts/build-game-font.py`). The game screens' text (the family
  "Archivo Game").
- `inter-black-italic.woff2`: Inter Black Italic by Rasmus Andersson (The Inter Project Authors), SIL Open Font License 1.1
  (https://rsms.me/inter/). Latin subset (pyftsubset, from Inter 4.000). Every banner's title (`.fb-text`, the family "Banner Inter").
- `archivo-black.woff2`: Archivo Black by Omnibus-Type, SIL Open Font License 1.1 (https://fonts.google.com/specimen/Archivo+Black). Latin subset, from Google Fonts. The logo, PLAY and big numbers.
- `archivo-cyrillic.woff2` and `archivo-black-cyrillic.woff2`: Roboto Flex by The Roboto Flex Project Authors, SIL Open Font License 1.1
  (https://github.com/TypeNetwork/Roboto-Flex), version 3.200 (from `@fontsource-variable/roboto-flex` 5.3.2). Modified: Cyrillic only
  (U+0400-045F, U+0490-0491), cut to Archivo's widths and letter heights. They draw Russian in the Archivo and Archivo Black families
  (`styles.css`), so the browser fetches them only for Cyrillic. How they're built: `docs/decisions/2026-12-18-cyrillic-font.md`.
- `press-start-2p-cyrillic.woff2`: Press Start 2P's own Cyrillic, SIL Open Font License 1.1, version 3.000 (Google Fonts' file, unmodified,
  from `@fontsource/press-start-2p` 5.3.1).
- `inter-black-italic-cyrillic.woff2`: Inter Black Italic's own Cyrillic, SIL Open Font License 1.1, version 4.001 (Google Fonts' file,
  unmodified, from `@fontsource/inter` 5.3.2). `inter-black-italic-extra.woff2`: œ, Œ and „ from the same package's Latin file
  (`pyftsubset --unicodes=U+0152-0153,U+201E --flavor=woff2 --layout-features='*' --name-IDs='*' --notdef-outline`).

Each font's copyright notice and the license's full text ship with the app in `/licenses/third-party.txt`
(`public/licenses/`), linked from Settings and the FAQ's credits, as the license asks.
