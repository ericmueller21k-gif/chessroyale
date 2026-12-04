# Every stock emoji in the game: inventory (Dec 4, read-only)

Eric, Dec 4 03:25 UTC: "We should be swapping all. We don't use any default emojis in our actual game." The streak flame is our own
SVG (StreakFire.tsx `Flame`) and passed his look; stock ones remain (e.g. Boss.tsx:507 "🔥" burn line and "💀 Struck down",
styles.css `.t-elo.top::before { content: "🔥" }`). A scan of main (non-comment lines) finds about 282 emoji or symbol characters in 65
files under packages/app/src, packages/core/src and packages/server/src. Many may already be only keys that our pixel art replaces
(e.g. the chat emoji set, boss ids, profile icons via `PixelIcon.tsx`); some reach only Eric (alerts.ts) or dev pages.

Model Haiku, read-only: no code changes. The swap itself is a later job for a drawing helper; this inventory is what it builds from.

## Steps
1. Scan main's `packages/app/src`, `packages/core/src`, `packages/server/src` (.ts, .tsx, .css, .json), skipping comment lines, for
   emoji and pictograph characters: U+1F000-1FAFF, U+2600-27BF, U+2190-23FF, U+2B00-2BFF, U+2700-27BF, plus ✓ ✕ ★ ♥ ♟ ♚-♟ ✦ ✧.
2. For every hit, follow it to where a player would see it and fill one row of a table:
   `file:line | character | what it is (e.g. "boss burn line", "chat emoji id") | reaches players? (yes / Eric only / dev only /
   never: a key that is drawn by our art) | already has our own drawing? (name the component or sprite) | kind (emoji picture /
   text symbol such as ✓ ✕ ★ ♟)`.
   "Reaches players" means the character itself is painted on a screen a player can open, in the browser's emoji or system font.
   Check by reading the code that renders it (e.g. does ChatPicks draw the emoji id with our sprite, or print the character?).
3. Group the "reaches players" rows by screen, and count them. Note which already have a drawing in the code (reuse) and which need a
   new one. Chess glyphs ♚-♟ also matter: iOS can draw ♟ as a color emoji.

## Hand-off
Write the table and the summary to `reports/emoji-inventory.md` on a new branch `claude/emoji-inventory` (from main) and push it.
Keep the summary first: total reaching players, by screen, how many reuse an existing drawing, how many need a new one. Report to the
director in 5 lines (send_message to session_01JuCWRuPpvjpkJLcU3sM3cR). Commits end with only `Claude-Session: <your session URL>`,
no Co-Authored-By. American English. Read CLAUDE.md and docs/rules/writing.md first. Aim for under an hour.
