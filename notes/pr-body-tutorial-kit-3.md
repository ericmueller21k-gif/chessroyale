# The tower's tutorial opens once per account and under the door's black, and its box, light and list hold still

Two findings from the review of #1720 and four from its layout watch. No player can reach either while `TUTORIAL.live` is false.

**What changes, once the tutorials are live**
- **Once for an account, not once a device.** The tower's tutorial, started and skipped on one device, opened again at the tower's door on a second one. The profile answer now says it was started (`towerTutorialBegun`, from a column it already reads), and the door doesn't ask again.
- **Never over a card, a question or a page in the tower's lobby.** When the server's answer came late, or an invite ran out, it opened over the seal's shop, "Leave Chess Town?", the town's settings, or a page over the town (Shop, Quests, Friends). It now waits until that closes. The hold is in one place for each kind: a room's card (`ShopRoom.tsx`), a question or window (`OnTop`, `back-steps.ts`) and a page over the town (`setBusy`, App.tsx). The clerk's card and the floor's question no longer need their own.
- **The lobby no longer flashes before it.** When the tutorial is known to be due, it opens under the door's black, and the lobby and its name show as it ends (`tookIn`, `take-in.ts`). An older account, whose answer comes later, meets it as before.
- **The XP step after a resize.** A window resized at 50 v 50's podium and tapped on within 3 s left the XP row dark, below the window: the podium was still being scrolled back. That stops at the tap (`Stage.tsx`).
- **His box after a resize.** It was placed before the board had its new size, and could stay tall and narrow over half of Hollow. It is placed again when the board changes size.
- **The list's names stay still.** "Finish your match first." moved a part's name 8 px on phones. Both lines now keep their room in the row.

**Docs:** `docs/areas/tutorial.md` says what holds a tutorial, and the go-live list gains one try on a real Android phone: Chrome's own Back after a tutorial that opened by itself.

**Lane:** full, for the profile answer. No database change.

**Changed checks.** None removed.
- `tutorial-tower.spec.ts`, "the first walk into the tower starts it once": its climbed account was the one that had already started the tutorial, which the server now remembers → one that never started it. What it checks is the same.
- `tutorial-town.spec.ts`, "skipped in the middle of Hollow's challenge…": it skipped once it saw the step "table" → once it sees any step from the table to the swell. CI's machine looked about once a second and missed "table", about half a second long, on both tries; its recording shows the challenge playing right through.

Added for the layout watch's four: the lobby is never seen before the tutorial (`tutorial-tower.spec.ts`), the XP row on the screen (`tutorial-crowd.spec.ts`), the box's place (`tutorial-boss.spec.ts`), and nothing in the list moves (`tutorial-kit.spec.ts`). Each fails without its fix; the list's fails on the phone only, where the fault was.

Added for the review's two: the second device, and a late answer with the shop, the town's settings (phone) or "Leave Chess Town?" (computer) open (`tutorial-tower.spec.ts`); an account that started it elsewhere (`tutorial-progress.test.ts`, `packages/server/test/tutorial.test.ts`). The browser tests and the app's unit test fail without the fixes. A page over the town has no test of its own.

**Checked:** typecheck; app, server and e2e unit tests, 7,892 passed, 4 skipped, before the last merge of main, and the tutorial's own again after it. All the tutorials' specs with the box rule, tower-party, and the tower's Back and shop tests, on phone and computer where a test runs on both. The lobby was never seen first at any key size or at 1536 x 730.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsMkcSDU1yceabb2Kz
