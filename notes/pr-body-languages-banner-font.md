A translated power banner is sized in its own font

A power banner measures its title and picks the size that fits. It asked whether its fonts were in without saying which words, so only the
Latin files were asked about. A Russian title was measured in the phone's fallback font and ran past its place once its own letters came.

- `PowerParts.tsx`: the banner asks with the title and the boss's name, and sizes them again once their files are in.
- `FightBanner.tsx`: once the page has loaded, it also fetches the banners' letters for the language shown (Cyrillic for Russian). English
  fetches what it did before.
- `docs/areas/languages.md`: a moved screen joins a `measureScreens` list in one of the guard's five specs (it still said `SCREENS`).

**What players see:** nothing in English. No new text.

**Checks added** (`e2e/banner-time.spec.ts`), both failing on main and passing 3 of 3 here:
- "a Russian title is sized in the banner's own font and stays in its place". It swaps one English title for a Russian one and gives the
  page a narrow fallback font, as a phone's is.
- "the banner's font is ready for the language shown before the first banner".

No check changed or removed. **Lane:** targeted. Typecheck and the unit tests of banners and i18n pass. Not seen on a real phone yet.

Decision: `docs/decisions/2026-12-24-languages-banner-font.md`

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
