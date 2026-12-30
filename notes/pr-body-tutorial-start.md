# Tutorials: a new account starts right away, and home's button goes at 5 of 5

**What changed for players** (`TUTORIAL.live` is still false: admins and test servers only)
- A new account goes from its sign-up to the black and the light on its pawn. Home is never drawn first, and the walkthrough doesn't come before or after (Settings' "Show the walkthrough again" still brings it back).
- With a friend's invite, a match, a search or a party in the way, or if the tutorial's code fails or takes over 8 s (`TUTORIAL.firstWaitMs`, a card's time aside), it's as today: home, the walkthrough, then the tutorial.
- "Confirm your email" (an email typed at sign-up) comes first, over the dark instead of over home.
- Home's gold "Tutorial n/5" button goes once all five are finished, whatever is unopened. The Welcome Chest still opens from the Crates tab and Settings' list, and a free crate from Settings' list.

**New text**
- Narrator, once, before his line about the buttons in the first part: "This only takes about 5 minutes, and you get a free crate at the end." (`TUTORIAL.firstMinutes`; measured 297 s on a phone, 295 s on a computer.)
- "Skip this tutorial?", only while that part's crate is still to be earned: "Finish it to get a free crate." before today's line on Settings.

**How**
- `take-in.ts`: `useStraightIn`, `useHomeDark`. Home draws `fd-dark` from its first frame and fetches the part under it.
- `App.tsx`: the 1 v 1 link's hold now counts only when there is a link or a saved search to follow. It was on for every account's first frame.

**Changed checks (old → new)**
- `tutorial-kit.spec`: "is taken into the first tutorial as home's walkthrough closes" → "goes straight into the first tutorial": no frame shows home, and the walkthrough never comes. The guest's half is the same. It also checks Back in the opening: it asks to skip, then keeps going, and never leaves the page.
- `welcome-chest.spec`: home's button reads "Tutorial 5/5" with the chest unopened → it's gone, and the chest and a free crate open from Settings' list.
- New: the part doesn't load, or its request hangs and lands late, under the walkthrough or after it (`tutorial-kit`), the skip question and the narrator's line (`tutorial-kit`), sign-up with and without an email (`signup.spec`), and unit checks in `tutorial-progress` and `tutorial-crates`.
- No guard of `docs/rules/eric.md` changed.

**Lane:** targeted. Stills and key-size sheets: `stills/tutorial-start`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsf2vN4pmYRmPjLzNb
