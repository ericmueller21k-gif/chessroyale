# Two launch gaps from the pass 3 audit (Dec 6, 2026)

**Source:** the pass 3 audit's settings pass (Eric's Drive, items 50 and 51), checked against main.

**What changed.**
- **#51:** outages page Discord for the Battle Tower (`/api/tower`), the Weekly Cup (`/api/events`) and Chess Town (`/api/town/`) too.
  `ALERTS.playRoutes` was written on Nov 10, before those three existed.
- **#50:** the launch flags test now fails if `GLOBAL_CHAT_BOTS` or `SHOP_FREE` is still on once `LAUNCH.launched` is on. Eric said on
  Oct 9 that the bots go when the game goes live, and the free shop only exists for testing, but no test checked either one.

**Left as launch-day calls.** `BOSS_ADMIN_FIRST` (five bosses still admin-only) and `PAYMENTS.live` are Eric's to switch, so no test forces
them. `MODE_RANKS_LIVE` is already on (Dec 5).
