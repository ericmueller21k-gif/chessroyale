**The bosses know which champion they're hitting, the Champions tab's preview shows each champion's own effects, and small flaws fixed**

**What players see**
- In the Last Stand only the God King is called "king", and only he and the God Queen "majesty". With the God King on, nothing changes. New lines, for the four bosses left with one line that fits:
  - Grex: "Fireworks, just for you!", "Hold still! Big boom!", "Here comes the big one!"
  - Hollow: "Lights out, little one.", "Hush. The dark has you now.", "Every light goes out now."
  - Chub & Chirp: "Open wide! It's carrot time!", "Crunch time! Eat up!", "Here comes the whole garden!"
  - Wrangler: "Dance, partner, dance!", "Hold on to yer hat!", "Here comes the rope!"
- The Hidden Boss names your champion (the Ninja here; "her" and "She's" for a woman): "Engines, a Ninja. None of it is chess!", "You and your friend, picking my games apart together.", "A Ninja whispering moves. Is that chess?", "Geller, Keres, Petrosian... and now a Ninja!", "Call your Ninja. Oh, that's right." The first and last are shorter than the God King's, so "Storm Wizard" fits his bar at 360 px.
- The Champions tab's preview plays each champion's own effects for Strike and Play a move, on one board square beside him. Nothing on the window moves or changes size.
- Fixed: a champion's words no longer hop as he moves his head (the Ninja's, 40 px). The preview's 50 to 67 ms frame is gone (longest now 33 ms). In the opening, a weapon's tip is no longer cut, by a phone's edge or, on some computer windows, by the stage's side. Reina's scepter is whole in the preview on phones. "count." is never alone on the last line of "You have a game in progress".

**Changed checks (old → new)**
- `champion-tab.spec.ts`: the wait for the display after "Loading champions", 5 s → 20 s. It timed out once here with three tests running at once; loading takes about 2 s, as before.
- `silly-fit.ts` `sillyStays`: takes a line in English too; the silly champions' checks are as they were.
- None removed, and no guard edited. `boss-lines-count.test.ts` caught our first version, with one new line per boss.

**New checks:** `champion-boss-words.test.ts` (every boss, every champion); two per champion in `champion-tab.test.ts`; e2e for the preview's effects, the Ninja's and the Bunny's words, the opening's strike at four sizes, the Hidden Boss's lines at 360 x 640 and 900 x 700, and the card's last line.

**Results:** typecheck clean; `packages/app` 4,692 unit tests pass on the merge with main. The new and touched e2e pass on phone and computer, run just before the last merge of main (#1665). The words and opening tests fail on the build without the fixes.
**Frame rate (`@perf`, this container):** the Champions tab passed 5 of 6 runs; the miss came straight after the unit tests. The opening missed its budget in 7 of 8 runs with this change and 7 of 8 without it (7.6% and 6.6% of frames dropped), so this machine can't judge it.

**Lane:** targeted. Docs: `god-king.md`, `shop.md`, `2026-12-22-champion-words.md`. Sheets (every key size and 1536 x 730, light and dark): branch `stills/champion-words-preview`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRw5bP4qLwKzJui1v9E
