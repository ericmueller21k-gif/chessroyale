# The Shop's blue buy pop-up. Opus, high (a screen with logic). Lane: part of PR #1385 (full lane; the director runs its review after).

Work on branch `claude/crates-for-coins` (PR #1385, open). Pull it first; push commits on it. Don't open PRs or wait on CI.

Eric, Dec 13 (his words, from a screenshot of the old white KeyPop): "we need to redo this one… same kind of blue visual style… for buying
crates, and then a key as well… a blue box pops up and… show the gift crate and… your coins, how many it'll take… then like your new
balance, and then just like hit OK… I don't think we need like an animation… but… we want to make it look good."

The earlier helper sold the crates and the bundle (BuyPop in `packages/app/src/screens/Shop.tsx`) but kept the white box. Build:
- One buy pop-up for every Shop item: each crate, the bundle and the Crate Key. Use the blue Coins-window style (`ff-window locker-dialog`,
  as CoinDialog / RewardBox / TokenBox do; reuse their CSS, add little).
- Contents: the item's art (the card's own art), its name, the cost, your balance now and your balance after. Buttons: confirm and Cancel.
- Short of coins: say how many more you need; confirm shows grayed (nothing hidden).
- Bought: "Added to your crates" (the key: to your keys), with Go to Crates and Done. Keep the bundle's roll line (what you got).
- No animation. One box size through every state (ask, short, buying, bought, error): nothing shifts.
- Text: American English, plain whole sentences (`docs/rules/writing.md`). `.claude/LESSONS.md` before touching what players see.
- Keep the existing e2e checks in `e2e/shop.spec.ts` passing; change only what the new box needs and list each changed check (old → new)
  in `notes/pr-body-crates-for-coins.md` on `claude/director-notes` (append a section; don't rewrite the rest).
- Run `node scripts/impact.mjs <files>` first and `--diff` before pushing. Typecheck, the app unit tests, and the shop spec locally
  (phone and desktop; the installed Chromium is at /opt/pw-browsers/chromium; a temp Playwright config can set launchOptions.executablePath).
- Stills: `node scripts/key-sizes.mjs` sheets of the pop-up asked (the bundle), short of coins, and bought (a crate and the key), light and
  one dark; check every cell by eye (nothing cut off, nothing overlapping). Push them to branch `stills/blue-buy-pop`.
- Report by send_message to the director: head sha, what changed, the changed checks, the stills branch.
Rules: commit messages end with only the Claude-Session line; never force-push or rebase; never print env vars or secrets.
