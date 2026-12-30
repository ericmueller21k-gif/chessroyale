# A window you closed stays closed (Dec 30, 2026)

Eric, on Auto chess's Back: "it keeps bringing up a pop-up of the friend code … I had already X'd out of it."

- Cause: what the side menu's Play with friends and Daily Quests, a phone's Private lobby and /bosses ask home to open (`homeIntent`) was
  kept after home opened it, and home reads it each time it's drawn. So a way back to home that isn't a page's step (Auto chess's Back)
  opened the window again.
- Home now says when it has opened it (`onIntentUsed`), and the app forgets it. It's cleared in one place, whatever the way back.
- It says so in the draw that opens it, not after the paint: until then a close was undone and the window opened again (forced in
  `home-layout.spec.ts`; an invite's window the same).
