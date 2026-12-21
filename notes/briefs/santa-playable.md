# Brief: Santa as a playable boss in Boss Battle, once you've beaten him (Dec 21)

Queue job 3 of Eric's Dec 21 queue ("have one opus run and consecutively build these things"). Opus, effort xhigh (boss rules, unlocks
stored per account, the server). Runs alone. Eric, Dec 19: Santa gets "boss end screens and weak states; later a playable unlock".

## The job
After an account beats Santa in the dungeon (his refereed match: docs/areas/santa-match.md, docs/areas/dungeon-santa.md), he becomes
selectable in Boss Battle like the other bosses, with his powers, sprite, portrait and music. Before that he isn't listed. (Use what
the app already has for a locked or not-yet-earned boss, if anything; Eric's rule "nothing hidden": if the boss select shows other locked
bosses greyed, show him greyed with how to unlock him; if it hides nothing of the kind, read docs/rules/eric.md and decide, and record it.)
1. **The unlock:** stored on the server per signed-in account, set by his refereed win (the same settle that grants the Claus Crate; one
   record, idempotent). Guests never get it (Eric, Dec 14: guests get solo bosses only, nothing stored). Admin switch to unlock for testing.
2. **The gaps** (santa-match.md, "Before he's a playable boss outside the dungeon"): his sounds (his victory and defeat are silent today),
   `SAY_AT`, his select lines and `SELECT_SOUND`, a passive event for `PASSIVE_EVENTS` with boss-smoke coverage, his roster row in
   docs/areas/bosses.md and `BOSS_BLOCKS` in faq-content.ts, and a town intro if he can be challenged from the town. Close each one;
   reuse existing sound files and patterns (Eric, Oct 14: simple beats flashy), no new art unless missing.
3. **His match outside the dungeon:** an ordinary Boss Battle against him (solo on the device and whatever online modes the other bosses
   have), with no Claus Crate and no maze. His missing-piece moment and other powers work there as in the dungeon. Read how
   `santaMatchSettings` and the dungeon fight differ from a normal boss and keep the dungeon's own fight unchanged.
4. Every key size for the boss select and his fight (CLAUDE.md, scripts/key-sizes.mjs); his figure keeps its size against the others.

## Rules
Lane: boss lane plus stored data (the unlock) → full lane: label `full-e2e`; the director arranges an independent review. Add his paths to
`e2e/areas.json` if new files. Run `node scripts/impact.mjs <files>` before and `--diff` before pushing. Decision note
`docs/decisions/2026-12-21-santa-playable.md` (under 250 words), area pages updated (santa-match.md, bosses.md). Guard tests:
a change to a test that guards a rule in docs/rules/eric.md needs Eric's OK: list it, don't wait on it. Stills: one key-size sheet of the
boss select and one of his fight, pushed to an orphan branch `stills/santa-playable` (never under docs/). Branch `claude/santa-playable`
from origin/main. Push at each real step; don't open a PR; report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message:
what was built, calls made, checks changed old → new, stills branch, and a PR body file path (outside docs/). Commit messages end only
with the `Claude-Session:` line, no Co-Authored-By. Never force-push. Never print env vars, list processes or read auth files. American
English. Aim for about two to three hours.
