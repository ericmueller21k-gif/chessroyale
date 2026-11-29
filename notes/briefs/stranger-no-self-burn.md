# The Stranger's burns spare his own pieces (branch `claude/stranger-no-self-burn`). Opus, xhigh. Targeted lane plus the boss kit. About 1.5 hours.

xhigh: the judge's burn scoring and the Stranger's rules, solo and online; a slip scores moves wrong or splits solo from online.

Eric, Nov 29 (asked "Frostfire: should his burn spare the Stranger's own pieces?"): "No, his pieces should not burn." Today a burnt
square takes whatever is on it, his too (`packages/chess/src/bosses/stranger.ts`: the burn of one square, `burnAll`, `burnLoss`).
Director's call: the same for the storm's fire marks (one rule for every burn of his; record it). His piece on a burning square is
spared, as a king is: shown as spared, no loss, no "his piece lost" art or finisher block from a burn.
Read CLAUDE.md, `.claude/LESSONS.md`, `notes/briefs/rules-common.md`, `docs/areas/bosses.md` (the Stranger), and his two decision notes
(`docs/decisions/2026-11-27-stranger-rules.md`, `-stranger-storm.md`). Change the burn, then everything that reads it: `burnLoss`
(his pieces no longer subtract), `burnExpected`'s note, `stormFair`/the fire marks' pick if they count his pieces, `hisLoss` and the
finisher's block, the app's burn art (`components/Stranger.tsx`, `characters/stranger.ts`), the FAQ block and his power words (plain
words: "your piece on it burns; his never do"). Proven by: typecheck; the chess, core and app unit tests you touch, plus new ones (his
piece on the tile spared, on the Frostfire tile and a fire mark; the judge's loss for a move that leaves his piece there is 0); the boss
kit; `e2e/stranger.spec.ts` (`node e2e/ci-select.mjs files <paths>` names the rest), phone and computer. A decision note of about
five lines; `docs/areas/bosses.md` updated. Push work in progress; PR body in `.pr-body.md` (at most 40 lines: what changed,
player-visible, changed checks old → new, lane). Commit AND push `.done` (`git add -f`), check `git ls-remote`, stop. No PRs, no
comments. Never name the Hidden Boss. Commits end ONLY with `Claude-Session:` and your link (no Co-Authored-By, no model names).
