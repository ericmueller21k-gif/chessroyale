## What changed
- Archivo and Archivo Black have no Cyrillic, so Russian fell back to the system font, whose lines are taller and letters wider. Roboto Flex (SIL OFL 1.1) is now part of both families for Cyrillic only (`unicode-range`), cut to Archivo's widths at each weight and its letter heights, with Archivo's ascent, descent and line gap.
- Fonts: `public/fonts/archivo-cyrillic.woff2` (22 KB, variable 100–900) and `archivo-black-cyrillic.woff2` (6 KB), built by `scripts/build-cyrillic-font.py`.
- Licenses: `public/fonts/LICENSE.md` and `public/licenses/third-party.txt`.
- Docs: `docs/decisions/2026-12-18-cyrillic-font.md`, `docs/areas/languages.md`.

## Player-visible
- Russian text draws in a face that matches Archivo and is as tall as English. English players download nothing new (checked: no new request on /, /settings, /handbook).

## Changed checks
- None. With ru.json, languages.spec.ts goes from 82 Russian misses to 8, all word length.
- Lane: light (CSS, fonts, docs).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
