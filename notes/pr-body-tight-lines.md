# Dash's Rush and the Dice Block's reactions never say the same line twice in a row

Job 23 (`lines`): every line the bosses, champions, shopkeepers, sidekicks and town people say, read as one script. The 50 suggestions are a
list for Eric (`notes/lists-tight-lines.md` on `claude/director-notes`). This PR has only the small fixes the job allows.

## What changed
- **Dash's Scramble Rush** (`DashRush.tsx`, `rushPutLine`): his word for a piece you put back wrong was picked by chance alone.
- **The Dice Block** (`dice-lines.ts`, `reactionLine`): so was the boss's reaction to a roll.
- Both now use `notTwice` (`said.ts`), as the other boss moments do (Eric, Dec 13).
- A typo in Big Boy's goodbye (`boss-select.ts`).

## What a player notices
| Before | After |
|---|---|
| Dash could say "Not even close." twice running | He says another of his lines |
| A boss could say "Brr. I'll remember that." after two rolls in a row | It says another of its lines |
| "Nap time for Big boy. Come back!" | "Nap time for Big Boy. Come back!" |

## Checks
- New, in `boss-character.test.ts`: "Dash's Rush and the Dice Block's reactions: never the same line twice in a row". It fails with either old pick
  put back and passes now.
- No existing check changed or removed.
- Nine unit test files that cover these lines: 304 passed. Typecheck passed. No e2e run locally; CI runs the areas' specs.

**Lane:** light (line picks and one typo). No layout change, so no key-sizes sheet.
Decision: `docs/decisions/2026-12-24-lines-never-twice.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRw5FnGj7GahC3tMGEt
