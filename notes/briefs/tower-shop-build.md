# The Battle Tower shop, redrawn (Eric said yes to the design)

Read `rules-common.md`, CLAUDE.md, `docs/areas/battle-tower.md` ("Tickets and the seal's shop") and its decisions (Dec 6, 8, 11, 13). Branch `claude/tower-shop-stand`, from main.
Eric (Dec 30): "I feel like it's just needing a revamp", then, on the drawing: "New shop looks much better".

**The design:** `pics/tower-shop-phone.jpg`, `pics/tower-shop-computer.jpg`, `pics/tower-shop-small.jpg` (360x640), and its throwaway code in `tower-shop-mock/`. Match it. Use the
code as a guide to the look, written properly into `town/TowerShop.tsx` and `tower.css`; remove what the old look leaves unused.

- The seal stands behind a gold-topped counter before the tower lobby's cream and gold wall; dark checkered floor. His feet are never seen over the counter.
- The three items are glass cases in the counter, each with its icon, name, tier, line and **its own Buy button with the price**. One tap buys. No choosing first, no second box.
- Why a Buy is greyed is said by its button ("Not enough tickets", "Your hands are full", as today's words). Its room is always kept, so nothing moves.
- Your items: three places, each with its own Sell button and price. Keep the tier of what you own readable (Eric, Dec 13). A tap on an owned item has the seal say its name and line.
- The refresh button with its 1/1, in the same place, greyed when used.
- A case keeps its size and place through a buy, a refresh and a longer line. No layout shift anywhere.

**What stays exactly as it is:** prices, odds, the rules, the server, the sounds, the seal's lines, a closed shop's line, a bought spot refilled by the next item, busy and failed answers.
**The tutorial** points at `data-tut="shop-back|shop-purse|shop-shelf|shop-mine|shop-buy"`: play the tower tutorial's shop part on phone and computer and make its pointers and words
fit the new page (an English line may change only where it's no longer true).

- Both themes: the page is the tower's own colors, the same in light and dark. Every icon must read on its case.
- All 8 key sizes, all 6 languages with the longest item line and name (German and Russian), 3-digit ticket counts, reduced motion, keyboard and focus.
- New words: five translations. Sprite whole on every screen. Nothing the tower's floors draw changes.
- Lane: targeted. Tests: update `e2e/battle-tower.spec.ts`'s shop checks (list old → new); one check that nothing moves on buy and refresh. Guard: "your pawn and its ride drawn from their shapes…" stays untouched.

**Deliver:** `stills/tower-shop` with the key-sizes sheet plus phone and whole-computer stills of: normal, hands full, an item bought, closed. Area page, decision note
(`docs/decisions/2026-12-30-tower-shop-stand.md`), PR body `notes/pr-body-tower-shop.md`. Message me the sha and what differs from the drawing, and why.
