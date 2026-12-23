# Languages: the front door says its words through t()

## What changed
Home and its options, the queue, parties, sign-in, the landing page, friends, profiles, the ladder and the notices take their words from `i18n/<area>/en.json`. Translations of the new texts come later.
- `rich()` (`i18n/rich.ts`) puts an element where a translation has its placeholder.
- `rank-words.ts` gives a rank's words ("Gold II – 45") in the language shown, for every screen.
- Core's unused `inviteWhat` is gone.

## What a player sees
- English: nothing changes. No new text.
- Other languages: home's Boss Battle, Auto chess and Events cards, View profile and Tutorial keep the English box, with smaller letters where the word is longer. The profile's "joined" line has the card's width.

## Changed checks (old → new)
- `e2e/languages.spec.ts` (guards Eric's languages rule): screens Settings, Handbook → also friends and your profile. Nothing else in it changed.
- `e2e/landing.spec.ts`: the slides' names and lines, and the sound credit, read from the app's code → written out in the test (the credit from its word file).
- `account-load.test.ts`: the no-answer line compared with a constant → with its words.
- `public-profile.test.ts`: a mode's `label` → `label()`; it and `ladder.test.ts` load their words first.
- `i18n.test.ts`, new: every rank's English is core's label; a text core keeps too says the same in both.
- `e2e/areas.json`: `rank-words.ts` runs the ranked specs.

## Lane
Targeted. `App.tsx` and `account.ts` change, so CI runs every spec.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
