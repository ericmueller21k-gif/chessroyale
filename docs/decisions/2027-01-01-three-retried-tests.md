# Three tests that passed only on a retry (Jan 1, 2027)

Each was forced here until the old test failed, then its cause was fixed.

- **The champion on a slow connection: a game bug.** His file failing twice loaded the page again under anyone on the Boss Battle screen. A START
  tapped in that moment began a battle that then vanished. The page now stays and the God King stands in, as
  [Dec 24](2026-12-24-load-on-demand.md) says.
- **The queue's pops:** the test counted sounds a busy machine can't play. A unit test with its own clock holds the count now, and the e2e test
  holds that they're quiet, muted and limited.
- **The tutorial's crate:** no tap was lost. The server took longer than the 2.5 s the game waits before it shows the end card. The crate's tests no
  longer race that wait, and a new test holds what a late answer does.
- **Call made:** the 2.5 s stays (`TUTORIAL.cardWaitMs`); the crate waits on the list.
