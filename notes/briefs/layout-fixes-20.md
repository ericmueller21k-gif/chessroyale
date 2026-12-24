# Layout fixes 20 (Dec 24)

Read first: `notes/briefs/rules-common.md`, `notes/briefs/wave2-common.md` (this branch), `CLAUDE.md`, `docs/rules/eric.md`, the town's area page.
Branch: `claude/layout-fixes-20` from main. Targeted lane. Found by the layout watch: `layout/AUDIT.md` on `claude/layout-audit`.

Before changing where anything is: read the code's comment, `docs/decisions/` and `docs/history/` for it. What Eric asked for stays.

## 1. The Shopkeeper under the town chat on phones (finding 137)
As you walk into a boss's shop on a phone, the see-through chat box (top left) lies over the Shopkeeper: all of him in 10 of 14 shops, 60 to
80% in three, none in Grex's. A tap on him opens the chat's typing line and you don't walk to him.
Picture: `layout/found/2026-12-24-main-137-keeper-under-chat.png` on `claude/layout-audit`.
- **Leave the chat alone.** Its place and size on a phone (Oct 28) and "tapping the box anywhere but a player's name" to type are Eric's.
- Start the shop's view lower on phones, so the Shopkeeper AND his name tag are below the chat box as you walk in. The watch measured about
  80 px at 440x786 and 360x640, with 95 to 120 px of empty ground under the room's floor to take it from. One rule from the chat box's own
  bottom edge, not a number per shop. All 14 shops and any other room of the town with a figure to tap (the Battle Tower's clerk, the Bank,
  the Forge, what else there is) at 440x786, 390x664, 360x640 and 320x568.
- Your pawn, the way out, the arrows and the zoom buttons stay on screen and free; at the counter the card stays where it is. The view
  mustn't jump as you start walking. Computers and tablets don't change.
- Chub & Chirp's and Hollow's Shopkeeper stands half off the left edge as you walk in: whole on screen if the same rule can do it; if not,
  say what it would take and leave it.
- Check: a tap on him as you walk in walks to him, in every shop, on a phone.

## 2. A 1 v 1 you resigned, loaded again at its address
It says "Opponent found…" until the server answers, then the end page. Nobody was found: show the 1 v 1's waiting page without that line.
Keep the line's room, so nothing moves when words come. Main has #1785's waiting page soon (`match-wait.tsx`): start from main after it's in,
or merge main then.

## 3. A raid's end page on a tablet across (1024x768)
Home is below the bottom of the window. Whole on screen, as the computer's end page has it (Dec 22). The phone's end pages are in #1790 (layout
fixes 17b, in the works: `end-screen.css`, `styles.css`): touch only the tablet's rule, and merge main when it's in.

## Hand in
Stills before and after of each on one sheet per item (`stills/layout-fixes-20`), phones and the sizes above; the PR text in
`notes/pr-body-layout-fixes-20.md`; one decision note (250 words at most). Sha and a short report to the director. The layout watch checks it
at every size before it merges. More findings from the town's shops may follow as a message.
