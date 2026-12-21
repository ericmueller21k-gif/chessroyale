# The dungeon's save: #1522's review fixes (Dec 21, 2026)

The review found two ways to lose a run or put it in the wrong account. Page: [dungeon-tokens.md](../areas/dungeon-tokens.md), "Saving".

The calls:
- A save names the server's copies its run grew from (`base`), and goes in only over one of them, replacing "newest wins": clocks can't
  decide it. A device whose run never saw the account's copy takes that copy on its next visit.
- The maze waits up to `saveWaitMs` (4 s) for the server, tokens greyed. A short wait gets no new text.
- The device's run belongs to the account that played it. (A run kept before the records counted as yours until round 2:
  [2026-12-21-dungeon-save-review-fixes-2.md](2026-12-21-dungeon-save-review-fixes-2.md).)
- Delete account forgets every `hunchess.` key, not only the maze's.
