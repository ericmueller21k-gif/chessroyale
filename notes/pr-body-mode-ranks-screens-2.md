# Ranked 50 v 50 and Squads on screen: the review's follow-up

The follow-up to #1258 from its review (`notes/review-mode-ranks-screens.md`): M1 to M5 and N1 to N5. Lane: targeted (one optional
protocol field, plus screens). Because it touches the lobby protocol and `lobby.ts`, CI's e2e plan runs **every spec** on this PR.

## What changed
- **M1, the Resign confirm's cost.** The 50 v 50's and the Squads lobby's message now carries an optional `ranked: true` when the
  lobby counts for the mode's rank (`crowdRankedLobby`, `squadsRankedLobby`; both moved beside their lobby so its message can use them).
  In such a lobby, when `/api/me` says your leaves count in that mode, the match menu's Resign confirm adds one sentence in 1 v 1's form
  and the Handbook's words:
  - 50 v 50: "Leaving puts you in the lowest place still open and costs 10 RP more." In placements: "…and goes on your record."
  - Squads: "Leaving counts as the lowest place your squad could still finish and costs 10 RP more." In placements: "…and goes on your record."
  Leave in these modes costs nothing (it's before the match, or once you're out), so it has no line. The confirm keeps its fixed width,
  and its words are chosen as it opens, so nothing shifts. Call 3 of the first note is replaced.
- **M2, the end of the Squads wait.** After `MODE_RANK_WAIT.waitMinutes` the line reads "Your rank will show on your profile" (the podium's
  box would read "See profile"), so it no longer promises an update that never comes.
- **M3, the wait rests.** It stops asking `/api/xp` while no screen shows the line, and asks again when one does, with the same deadline.
- **M4, the real Squads lines at every key size.** They are measured on the results screen: "Rank updates when every squad is placed",
  "Gold II – 45 (+18)", "No rank change: only bot squads" and the new end line. None is cut at any size (the widest is about 284 px at
  360), so no text was shortened.
- **M5:** a match that didn't count with other people in it reads "Gold II – 45 (no change)".
- **N1:** `MODE_RANK_WAIT` is below `MODE_RANKS_LIVE`, which has its own doc comment back.
- **N2:** `/api/me` reads each mode's `ranked_modes` row once, for both its rank and its leaves (`readModeRow`), which saves 2 statements per app load.
- **N3:** a change of zero reads "+0 RP" on the podium, matching 1 v 1's "(+0)".
- **N4:** the profile card's 50 v 50 and Squads share is labeled "1st %", the ladder's word.
- **N5:** a ladder tab's note (a resting mode's reason) clears when you pick another tab.
- Docs: `docs/areas/ranked.md` and `hub.md`; the new note `docs/decisions/2026-12-05-mode-ranks-screens-2.md`; call 3 of
  `2026-12-05-mode-ranks-screens.md` points to it. No Handbook line changed.

## Player-visible
The Resign confirm's extra sentence in a ranked 50 v 50 or Squads lobby; Squads' "(no change)" and end-of-wait lines; "+0 RP" on the
podium; "1st %" on the profile card.

## Stills
Every key size, one sheet per screen, in `notes/assets/mode-ranks-screens-2/` (claude/director-notes):
- `sheet-resign-confirm.png`: the 50 v 50 Resign confirm with its cost line. It is a solo 50 v 50 told it's online and ranked, with
  `/api/me` faked to show a placed player.
- `sheet-squads-wait.png`, `-gain`, `-bots` and `-late`: the real Squads lines, each written into the results screen's line. A test lobby
  is always unranked, so its own line can't show them.

The script is `scripts/screen-stills/mode-ranks.spec.ts` (new: "resign confirm"; "squads results" now also shoots and measures the four lines).

## Tests
- Typecheck is clean (every project).
- Unit tests: app and core pass (276 files, 3,960 tests). The touched server tests pass (13 files, including `me-round-trips`,
  `mode-ranks-store`, `lobby-do-mode-ranks`, `squads-mode-ranks`, `ranked-store`, `mode-leaves`, `lobby`, `squads-lobby` and `matchmaker`).
- New unit checks:
  - `ranked-leaves.test.ts`: the cost lines, "(no change)", "+0 RP" and the end line.
  - `mode-rank-wait.test.ts` (new file): the wait rests with nothing listening, asks again when something listens, and ends at its deadline.
  - `lobby-do-mode-ranks.test.ts`: a public 50 v 50's lobby message says `ranked`, and a private one doesn't.
  - `squads-mode-ranks.test.ts`: a matchmade Squads lobby's message says `ranked`, and a test lobby's doesn't.
- e2e run locally: `public-profile.spec.ts` "the Ranked Standing menu", on phone and desktop.

## Checks changed or removed (old → new)
- `e2e/public-profile.spec.ts`, "the Ranked Standing menu": the 50 v 50 stats `"10%Win rate"` → `"10%1st %"`.
- `packages/app/test/public-profile.test.ts`, the card's mode stats: `"Win rate"` → `"1st %"`.
- Nothing removed. None of these guard a rule in `docs/rules/eric.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrzxTcuHA55cKAqzQt
