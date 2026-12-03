# PR: The God King's words rise over a party's teammates instead of sitting on their heads

Branch `claude/speech-place-fix` (from main cc44ce96) → `main`. Lane: targeted (the shared speech placement), not loosening any guard.

## Why
Main's red, found under #1194: `e2e/hidden-boss-room.spec.ts`'s guard (Eric's "nothing over anything", `__gkOver`) caught the God King's
words on a teammate's head about one desktop run in six. On a computer a party's teammates stand taller than him, and the Dec 2
placement (`speech-place.ts`) didn't know them: his words rested 2 px over the left teammate's head and 4 px into the team's checks.
In 4 of his idle loop's 24 frames, where his top is drawn a pixel (2 px) lower, they rested right on the teammate's head, and the
pop-in's 2 px dip ran into it for about 50 ms (the guard's 2 to 4 frames). Forced on main: a line said in a low frame overlapped 4 of 4
times, a line said in a normal frame 0 of 4.

## What changed (`packages/app/src/speech-place.ts`)
- Above a head, a bubble now keeps off the chat (`.under-board`) and a party's teammates and their checks, as it already did your pawn.
- When that spot is taken, it rises up to 24 px (`ABOVE_RISE`, inside the 40 px a kept line may drift) before trying beside him.
- Its pop-in starts 6 px lower (`gk-bubble-in`), so it's kept clear of what's below the box down to there (`BUBBLE_DIP`).
- A line carried from a screen without the team is placed again if the team now stands under it (`stillFits`, tails pointing down).

## What players see
- Computer, a party's boss fight: his words stand about 10 px higher, between the chat and the team, clear of their heads and checks,
  in the same place whatever frame he's in. The phone's party strip is unchanged (its words keep their CSS place, 564..601 at 390 px).
- Elsewhere: no change unless something stood in the spot above a head, where the words now rise a little before going beside him.
- No new text.

## Checks (old → new)
- `e2e/hidden-boss-room.spec.ts`: new step in the party fight: a line said in each of his two low idle beats (`sayKing`), under the
  guard's watch, each at rest clear of the teammates and their checks down to the pop-in's visible 2 px step. Eric's guard unchanged.
- `packages/app/test/speech-place.test.ts`: new "rises over a party's teammates…" (the layout's measured boxes). Nothing changed or removed.

## Results
- Local e2e, the whole hidden-boss-room test with the new step: desktop 10 of 10, phone 5 of 5. The new step on main's placement fails on
  desktop (398..441, over the checks at 435), passes with the fix (386..429 for both low beats); the phone's place is the same on both.
- Neighbors that check where his words stand: `dash.spec.ts:177` (phone, computer), `board-layout.spec.ts:161` (phone), `:263`
  (computer): pass. Unit: `speech-place` 6 of 6 (the new case fails on main's placement), `speech`, `speech-icons`. Typecheck clean.
- Stills (a computer, his words in each low beat): orphan branch `stills/speech-place-fix`. Decision:
  `docs/decisions/2026-12-03-words-over-team.md`; area pages `god-king.md`, `bosses.md` edited in place.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtrz3auJaWnsMYCieF
