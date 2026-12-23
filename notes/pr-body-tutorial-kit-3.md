# The tower's tutorial opens once on every device, and never over something in its lobby

Two findings from the review of #1720. No player can reach either while `TUTORIAL.live` is false.

**What changes, once the tutorials are live**
- **Once for an account, not once a device.** The tower's tutorial, started and skipped on one device, opened again at the tower's door on a second one. The profile answer now says it was started (`towerTutorialBegun`, from a column it already reads), and the door doesn't ask again.
- **Never over a card, a question or a page in the tower's lobby.** When the server's answer came late, or an invite ran out, it opened over the seal's shop, "Leave Chess Town?", the town's settings, or a page over the town (Shop, Quests, Friends). It now waits until that closes. The hold is in one place for each kind: a room's card (`ShopRoom.tsx`), a question or window (`OnTop`, `back-steps.ts`) and a page over the town (`setBusy`, App.tsx). The clerk's card and the floor's question no longer need their own.

**Docs:** `docs/areas/tutorial.md` says what holds a tutorial, and the go-live list gains one try on a real Android phone: Chrome's own Back after a tutorial that opened by itself.

**Lane:** full, for the profile answer. No database change.

**Changed checks.** None removed.
- `tutorial-tower.spec.ts`, "the first walk into the tower starts it once": its climbed account was the one that had already started the tutorial, which the server now remembers → one that never started it. What it checks is the same.

Added: the second device, and a late answer with the shop, the town's settings (phone) or "Leave Chess Town?" (computer) open (`tutorial-tower.spec.ts`); an account that started it elsewhere (`tutorial-progress.test.ts`, `packages/server/test/tutorial.test.ts`). The browser tests and the app's unit test fail without the fixes. A page over the town has no test of its own.

**Checked:** typecheck; app, server and e2e unit tests, 7,892 passed, 4 skipped. The tower's tutorial, tower-party, the kit's and board-colors specs, and the tower's Back and shop tests, on phone and computer where a test runs on both.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsMkcSDU1yceabb2Kz
