# The words are in a folder per area

Dec 23, 2026. Eric: "do we need to continue with the languages from last week and have them keep working?" The whole game moves to `t()`
now, several people at once, so one `en.json` is split.

- **A folder per area,** `i18n/<area>/<code>.json`, each file loaded with its area's screens. Home's first load carries only the areas home,
  the side menu and the notices over any screen use. The tutorials' lines use the same loader.
- **Counts are written in the text,** `{n} {n|player|players}`, chosen by the browser's own plural rules. Russian gives three forms. No library.
- **A missing translation is listed, never failed,** as the English lands before the translators: it replaces the French and Russian "has
  every key" tests.
- **The service worker precaches English only;** it keeps a translation once it's used.
