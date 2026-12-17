# The vote pops' e2e check: a second's slack (Nov 30, 2026)

Main run 46366917672 (after #1093) went red on a flake: `e2e/votes.spec.ts`, the vote board, desktop: 2 to 4 pawns still fading at
1.6 s from the vote's first frame, all in on the retry. The pops are timed off the clock (`VOTE_RESET`, Vote.tsx `usePopDelay`) and
end by 1.5 s; a loaded runner starts applying a CSS animation a few hundred ms after it's drawn. The check "all 100 in" now reads
frames from 2.5 s (was 1.6 s) and waits 3 s (was 2 s): a pawn that never pops still fails. The stagger check (halfway, more than 15
still to come) and the tap-on-a-zone guard are unchanged. No app change.
