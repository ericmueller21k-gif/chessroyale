# Review: #1263, ranked 50 v 50 and Squads on screen, the follow-up (Dec 5)

Reviewer: a fresh helper, read-only on `claude/mode-ranks-screens-2` (head `d68be619`) against `origin/main`. Brief:
`notes/briefs/review-1262-1263.md`, section #1263.

## Verdict

**Not merge-ready: one blocker, and it's a few lines.** The Resign confirm's cost line shows in matches where the server charges nothing
at all (no RP and no mark): a matchmade 50 v 50 where everyone else is a bot, or Squads where every other squad is bots. Before launch
that is most of the 50 v 50s Eric plays. Everything else holds. One minor and two nits follow.

Not run here: this container has no `node_modules`, so I didn't run the unit tests or the typecheck; CI's `check` and the full e2e run
(every spec, since the protocol changed) were in progress at head `d68be619` when I finished, and they decide that.

## What I checked, and what holds

- **The `ranked` field.** It's optional (`ranked?: true`) on both lobby messages, so an older client ignores it and an older server
  just doesn't send it (the app reads `!!m.ranked`). 50 v 50: `crowdRankedLobby` needs `auto`, no party, mode crowd, no raid and not
  `tested`, so private lobbies, raids, Boss Battle parties and test-switch lobbies never say it. Squads: `squadsRankedLobby` needs
  `auto`, no `test` and no `testUsed`, and it's worked out for every message, so a lobby where someone uses a test control stops saying
  it. The two new server tests check both sides (public vs private; matchmade vs test).
- **Moving the two predicates changed nobody's count.** The bodies are the same character for character. Every caller (`lobby-do.ts`
  140 and 1132, `squads-do.ts` 409 and 1173, `mode-ranks-store.test.ts`) only changed its import. `mode-ranks.ts` still imports
  `LobbyRecord` and `SquadsRecord` as types only, so there's no import cycle.
- **The cost line against the server** (`mode-ranks.ts` `withLeaveFee`, `recordModeResult`, `recordModeRank`). A leave in a ranked
  lobby is placed last of what's still open, then `LEAVES.leaveRp` (10) more with a mark. There's no fee in placements, including the
  match that finishes them, but the mark is still written. The app's `placed` is `!rank.placement` from `/api/me`, so the match that
  finishes your placements correctly reads "goes on your record". `modeLeaves` is null for a guest, with the mode's rank off or paused,
  and under `PAUSE_LEAVE_PENALTIES`, so the line is quiet then. The words match the Handbook (`content.ts` 263 and 284). The one gap is
  B1.
- **Only Resign gets the line.** `exitNote`'s Leave branch is "already out" or before the match, and `squadsExit` gives Leave before the
  bracket or once you're placed. Both match the server, which charges neither.
- **The Squads wait** (`xp.ts`). There's one loop per slot (`w.asking` is set synchronously, so a second `waitForRank` or
  `followGameRank` can't start another). It checks `subs.size` after each sleep and before each ask, so it never asks with nothing
  listening. It starts again only when a screen subscribes, the slot is still `waiting` and no loop is running. The deadline is set once
  (`slot.wait ??=`) and carries across rests, so if a rest ran past it, the next subscribe goes straight to `late`. Nothing keeps a
  resting loop alive, and the slot can be garbage-collected with its match. Both new tests are real: the first fails if the rest is
  removed, and the second fails if the deadline doesn't set `late`.
- **N2's shared read.** It's still one wave: the row and the marks read together, then the rank's place. Both consumers attach to the
  shared promise in the same tick, so a failed read can't go unhandled, and each already has `.catch(() => null)`. `opts.leaves ===
  false` (the public profile) now only skips the leaves, the same as before.
- **Wording** (writing.md). "Leaving puts you in the lowest place still open and costs 10 RP more.", "Gold II – 45 (no change)" and
  "Your rank will show on your profile" are whole, plain sentences with nothing tagged on. "1st %" matches the ladder.
- **The sheets** (all five, every cell). In the Resign confirm, the cost line wraps to four lines in the fixed-width box at every size,
  with nothing cut off and the buttons whole. The four Squads lines are each whole on one line at 360 px; I checked the 360 cell of
  `-late`, `-gain` and `-bots` up close. The figures and the board don't move.

## Findings

### B1 (Blocker). The cost line promises a fee and a mark in matches that charge neither

`match-exit.ts:59` and `screens/squads-exit.ts:32` add the line whenever the lobby says `ranked` and `/api/me` has your leaves. The
server writes the fee and the mark only when the match has someone to compare you with (`recordModeResult`, `counted`): another real
player outside your own matchmade party in 50 v 50 (core `crowdField`), or another squad with a person in it in Squads. When nobody
qualifies, `crowdRankOf` / `squadsRankOf` return null and the leave writes only the result.
**What breaks for a player:** a matchmade 50 v 50 with Bots on and you as the only person (the usual case before launch), or a
Squads lobby filled with bot squads. Resign says "…and costs 10 RP more" (or "goes on your record"), and nothing happens. The first
review said a wrong cost line is worse than none.
**Fix:** gate the line the way the results screens already do.
- 50 v 50: in `exitNote`, add the line only if `m.standings().some((s) => !s.isYou && !s.isBot)` (the podium's `othersReal`).
- Squads: in `squadsExit`, use `Squads.tsx:301`'s `othersReal` expression on `lobby`.
- Add one unit case each: a bots-only lobby gets no line.

Two rarer cases remain that the app can't see: everyone else is in your own party, or everyone else is a guest. Either accept them
and note it in the decision, or have the server send `ranked` only once someone else's record is in `rec.modes`, which is the
stricter fix.

### M1 (Minor). The Squads Resign confirm isn't on any sheet

Only the 50 v 50 confirm was shot. The Squads sentence is longer ("…A bot plays your seat for the Rooks. Leaving counts as the lowest
place your squad could still finish and costs 10 RP more."): about six lines at 360 px against 50 v 50's four. Its words are fixed
when it opens, so nothing shifts, but eric.md's "every key size" asks to see it. **Fix:** add a "squads resign confirm" shot to
`scripts/screen-stills/mode-ranks.spec.ts` and check that the box and its buttons stay whole at 360 × 640.

### Nits

- **N1.** If ranks are paused during a Squads wait, `/api/xp`'s `rank` comes back null and `waitForRank` keeps asking until the deadline,
  then says "Your rank will show on your profile", which won't happen. This was there before the PR, and it's rare. Stop the loop on an
  answer with `xp` and no `rank` (`slot.set(null)`).
- **N2.** `RankBox`'s `late` case ("See profile") is never reached, because the podium is 50 v 50's, and 50 v 50 never waits. It's
  harmless; keep it as a guard or drop it.

## Checks changed (from the PR body, confirmed against the diff)

`e2e/public-profile.spec.ts` "the Ranked Standing menu": `"10%Win rate"` → `"10%1st %"`. `public-profile.test.ts`: `"Win rate"` →
`"1st %"`. Nothing was removed, and neither guards an `eric.md` rule.

**Not merge-ready until B1 is fixed.** M1 and the nits can go in the same fix or a follow-up.
