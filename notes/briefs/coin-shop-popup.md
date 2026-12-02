# The coin shop as a big pop-up, crate-room flair; serious moments stay plain. Opus, high (screens, design). Mockup first

Branch `claude/coin-shop-popup` FROM `origin/claude/coin-dialogs-normal` (28135d95: the heads-up, birth-date question, checkout and "coins
are in" pop-up already moved to the plain `fd-sheet` card; keep that). Read CLAUDE.md, `.claude/LESSONS.md`, `docs/rules/eric.md`,
`docs/areas/payments.md`, `packages/app/src/screens/Coins.tsx`, and the crate room's look (`screens/Crates.tsx`, its CSS: the FF blue
window, gems, tier rows; `stills/crate-page-mockup` and #1148's stills).
Eric, Dec 2, word for word: "when we tap the coins to purchase, I don't even honestly think it needs its own page. ... other games just
have like a whole screen pop up with an X in the top right ... replace the current purchase page with ... the same blue style that you did
for the crates. But then I think it's important that we do the normal boring stuff when it's actually like a confirmation or something
serious ... for the actual coin purchase packages, I think we can add the same flair ... we can even put like a best value type of thing,
like just look more like stereotypical mobile game style look. And yeah, it should be like a pop-up, big pop-up that's most of the screen,
not its own separate thing ... all the text at the bottom, I would say just make it one line that just says like refunds, chargebacks,
whatever ... click here, and then it redirects to the handbook on the exact chapter ... keep it clean."
Design:
- Tapping the coin count (shop, profile, wherever it opens the coin screen today) opens a **big pop-up over the current screen** (most of
  the screen, phone and computer), an ✕ in its top right, in the crate room's FF blue style; no separate page/route change (if a route
  exists for deep links, it opens the same pop-up over home). Back/Escape closes it.
- Inside: the coin count, "Play to earn" in one short line, the **packs as mobile-game cards** (coin art, count, price button), with a
  "Best value" ribbon on the pack with the most coins per dollar (computed from `PAYMENTS.packs`, never hard-coded) and optionally "Most
  popular" (only if there's a real basis; otherwise leave it out and say so). Greyed packs (the server's lines) stay greyed with their line
  on tap (nothing hidden).
- The bottom: **one line**, e.g. "Refunds, chargebacks and your purchases →", opening the Handbook at its Refunds chapter (`/refunds`
  path's section). Purchases (your orders) stays reachable: keep a small "Your purchases" link or put it in the Handbook line's target
  if that's where it belongs: make the call, say why. "Prices are in US dollars, before any sales tax." can be a short fine line if the law
  needs it (it does for US/CA price display: keep it, small).
- Serious moments stay the plain card: the heads-up, birth date, checkout, coins-are-in, refunds, chargebacks.
**Step 1: a mockup** (HTML/canvas with the game's real coin art and fonts), 3 stills: phone dark, phone light, computer; push to
`stills/coin-shop-popup` (never docs/), push a short `notes/mockup.md` (what each still shows, any calls), then STOP and report in 4 lines.
The director sends them to Eric. Step 2 (build) only after the director forwards Eric's OK: you'll get a message.
Commits end only with `Claude-Session: <your session URL>`. American English.
