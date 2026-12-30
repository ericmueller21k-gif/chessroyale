# The Welcome Chest opens properly, and the last end card (new-player gifts, part 1)

Branch `claude/gifts-1-chest`. Lane: targeted. What the chest gives, its odds and stored data don't change, and `TUTORIAL.live` stays false.

**What a player sees**
- **The chest opens on the free crate's gold beam.** It stays there until all four items and the champion's code can be drawn (10 s at most), then the first card comes. It uses the free crate's own waiting step (`BonusStage`).
- **The end card after the fifth part, whichever part that is:** "Open your Welcome Chest" is the one dark button and "Finish later" the quiet one. One tap starts the opening. A chest left for later still opens from its page.
- **"Next" names the next part that isn't finished.** After 1 v 1 with Boss Battle done, that's Squads.
- **The fourth item's button says "Next",** and the champion follows it in one frame: he's drawn while the items are up.
- **The locker walk starts straight on the dimmed locker,** with no beam of light first. "You got a new item. Let me show you where it is." is said there. It used to show two pawns, then the whole locker in full light.
- Home no longer flashes between the end card and the chest, and the locker no longer fades in from white after the champion.
- "Opening…" shows only after half a second of waiting, here and on the free crate.
- No new words.

**Calls I made**
- The chest's button is greyed until the server has the fifth finish, so the card never changes size.
- A chest left before its first card still waits for you.
- "Next" only goes forward, as today: Battle Tower finished with an earlier part unplayed shows "Finish later" alone.

**Changed checks (old → new)**
- `e2e/tutorial-crates.spec.ts`, the walk's steps: `opening, locker, slots, …` → `locker, slots, …`, because the walk has no opening now.
- `e2e/welcome-chest.spec.ts:262`, the first card after a reload: 5 s → 15 s, because the chest is on its beam for 2.5 s first.
- New: every frame of the walk shows one pawn, no black and never the page in full light.
- New: one item's picture and the champion's code held back, and nothing of the first card shows until both are in; parts out of order; the end card's two buttons; no frame of home, of the chest's page, or with neither an item nor the champion.

**Before → after, filmed frame by frame on a phone and a computer**
- At normal speed: the largest gap as an item's card appears was 29 ms and is now 18 ms. Fourth item to champion took about 0.3 s of empty dark stage; now he's there on the first frame (a 43 ms gap).
- Slowed (4x processor, 1.6 Mbps, 300 ms), opened from the chest's page: a 450 ms stop came as the first card appeared. Now the long stop (388 ms) falls while it still says "Opening…". Stops of about 0.14 s remain at the first card and at the champion.

Stills and clips: `stills/gifts-1-chest`. Decision note: `docs/decisions/2026-12-30-welcome-chest-opens.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsF3HxDBAStCQLkkJr
