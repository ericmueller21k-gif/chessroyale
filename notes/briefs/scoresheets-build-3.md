# Scoresheets build, part 3 of 4: in game (Opus, high; targeted lane + every key size)

Effort high: a new in-game element, a setting and timing. Parts 1 (#1441, merged) and 2 (#1442, `claude/scoresheets-screens`, the
screens) come first; branch from `claude/scoresheets-screens` and merge main into yours once #1442 is merged. Everything stays behind
`TRACKERS.enabled` (off: admins only).

## Read first
CLAUDE.md, `.claude/LESSONS.md` (above all its board, animation and player-strip lessons), `docs/rules/eric.md`, `docs/rules/writing.md`,
docs/areas/{scoresheets,board,matchmaking,crowd,squads}.md. On `claude/director-notes`: `notes/briefs/item-trackers.md` (the design;
Eric's verbatim: "during a game say you have an exclusive engravement for rooks captured, when you capture their rook, it should show
somewhere subtle but nicely this, non interuptive, and off when focus mode is enabled, otherwise it shows to both players somewhere like
it would show the item, and something like ROOKS CAPTURED: 1234"; "you view it by tapping on your piece or anyone's piece in a match, so
in 50v50 and squad maybe its not shown"). The mockup still on `stills/scoresheet-mockup` / `stills/forge-mockup` if any shows it.
`node scripts/impact.mjs <files>` before starting.

## What to build (1 v 1 only: ranked and unranked queue games, the Weekly Cup's games)
1. **The pop.** When a move adds to a worn copy's **crate etching** (the "In game" one, slot 0; forged ones never pop), a small,
   quiet pop shows in that player's strip by their clock, seen by both players: the etching's mark and e.g. "ROOK CAPTURES 1,236". It
   fades on its own, never covers the board, the clocks or a button, never moves anything (Eric's "nothing shifts" rule), and reuses an
   existing fade. The count is the stored total plus this game's so far (the server's totals at the match's start, sent with the
   players' looks, plus what the client counts from the moves with core's counting; the server's write at the end stays the truth).
2. **Tap a player's pawn figure** (in the player strip; a board tap moves) to see that worn item's crate etching and its count, for
   either player: a small card that closes on a tap anywhere.
3. **Focus mode:** a new setting (Settings, with the other game options), off by default, that hides the pops (the tap view stays).
   Stored like the other settings.
4. 50 v 50, Squads, raids and every other mode: no pop and no tap view (counts still go up, as part 1 does).
The server part: the players' looks in a 1 v 1 carry each worn copy's crate etching (kind and total) when TRACKERS is on for that
player (admins while off). Add it to the protocol as an optional field.

## Checks
Every key size (scenes for the pop on both strips and for the tap card, light and dark). One focused check in an existing 1 v 1 e2e spec
or in `e2e/scoresheets.spec.ts` (a capture pops for both players; Focus mode hides it). The pop watched frame by frame with real taps
(`npm run frames:boss`-style or Playwright video at real speed), and the @perf duel check rerun (the drawing changes). Decision note
≤250 words; update docs/areas/scoresheets.md.

## How
Branch `claude/scoresheets-ingame`. Push work in progress at each real step. When done, report to "@parent" with send_message, including
the PR body (≤40 lines; player-visible changes; changed checks old → new) as text and the key-size sheets' paths (on a
`stills/scoresheets-ingame` branch). Don't open a PR. Waiting: `timeout 590 bash -c 'until <done>; do sleep 30; done'`.
Helpers never list processes, inspect /proc or the environment, print env vars, call session/agent tools beyond the report, or read
auth/config files. Never force-push or rebase a pushed branch. Commit messages end only with the Claude-Session line. American English.
