**The bosses know which champion they're hitting, the Champions tab's preview shows each champion's own effects, and small flaws fixed**

**What players see**
- In the Last Stand only the God King is called "king", and only he and the God Queen "majesty". With the God King on, nothing changes. New lines, for the four bosses left with one line that fits:
  - Grex: "Fireworks, just for you!", "Hold still! Big boom!", "Here comes the big one!"
  - Hollow: "Lights out, little one.", "Hush. The dark has you now.", "Every light goes out now."
  - Chub & Chirp: "Open wide! It's carrot time!", "Crunch time! Eat up!", "Here comes the whole garden!"
  - Wrangler: "Dance, partner, dance!", "Hold on to yer hat!", "Here comes the rope!"
- The Hidden Boss names your champion (the Ninja here; "her" and "She's" for a woman): "Theory, engines, a Ninja. None of it is chess!", "You and your friend, picking my games apart together.", "A Ninja whispering moves. Is that chess?", "Geller, Keres, Petrosian... and now a Ninja!", "Go on, call your Ninja. Oh, that's right."
- All the Hidden Boss's lines are whole in his bar on phones: up to 18 ended in "…". One too long for two rows takes three 8 px rows in the same height. No line was reworded, and the other bosses' bars are unchanged.
- The Champions tab's preview plays each champion's own effects for Strike and Play a move, on one board square beside him. Nothing on the window moves or changes size.
- Fixed: a champion's words no longer hop as he moves his head (the Ninja's, 40 px). The preview's 50 to 67 ms frame is gone (longest now 33 ms). In the opening, a weapon's tip is no longer cut, by a phone's edge or, on some computer windows, by the stage's side. Reina's scepter is whole in the preview on phones. "count." is never alone on the last line of "You have a game in progress".

**Changed checks (old → new)**
- `silly-fit.ts` `sillyStays`: takes a line in English too; the silly champions' checks are as they were.
- None removed, and no guard edited. `boss-lines-count.test.ts` caught our first version, with one new line per boss.

**New checks:** `champion-boss-words.test.ts` (every boss, every champion); two per champion in `champion-tab.test.ts`; e2e for the preview's effects, the Ninja's and the Bunny's words, the opening's strike at four sizes, every line of the Hidden Boss's at every key size and 1536 x 730 (both phases, the God King and "Storm Wizard"; the kid at the three phones), and the card's last line.

**Results:** typecheck clean; 4,692 `packages/app` unit tests pass on the merge with main (#1667). The new and touched e2e pass on phone and computer; the Hidden Boss's passes 3 of 3 and fails without the fix, as the words and opening tests do without theirs.
**Fails here on main too:** `boss-bar-same.spec.ts`, "every line inside its bar": this container's browser breaks a short line in two at 320 px. Folio's three misses are the same on main; `claude/layout-battle` fixes that measuring.
**Frame rate (`@perf`, this container):** the Champions tab passes 3 of 3 (longest 33 ms) and opens as fast as main. A champion's longer moves are put together as his preview opens, while he stands: one frame of 45 to 210 ms (the Goose's the longest), where main had it as Last Stand was tapped. The opening missed its budget in 7 of 8 runs with this change and 7 of 8 without it, so this machine can't judge it.

**Lane:** targeted. Docs: `god-king.md`, `shop.md`, `2026-12-22-champion-words.md`. Sheets (every key size and 1536 x 730, light and dark): branch `stills/champion-words-preview`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRw5bP4qLwKzJui1v9E
