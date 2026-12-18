# The God King's menu on a phone: the item icons drawn huge (Dec 9, 2026)

**Eric (his phone, a Battle Tower floor with Crystal Ball, Freeze and Dice Block):** "The fuck is this": each item's icon as wide as the
menu, each label drawn over its note, Play move and Strike pushed off the top of the screen.

**The cause.** The menu sizes each icon with `.gk-item-icon` (15 px, in `dice.css`, the match's chunk). The icon's own sheet,
`tower-item-icon.css`, gives every `.tws-icon` `width: 100%; height: 100%` (the shop's slots), in a chunk the town and the match share. Both
rules weigh the same, so the one loaded last won. Home loads the match's chunk a moment after it shows, and that chunk's sheets go in
`dice.css` first, the shared one after it: from home, the shop's 100% won. The tests go straight to the town, which loads the shared sheet
first, so they never saw it. Reproduced on an emulated iPhone 13 coming from home: icons 138 x 148 px, the menu 694 px tall.

**The fix.** The icon's own look is wrapped in `:where()`, so it weighs nothing: any place that sizes it with a class of its own wins in
any load order (the menu, and the dock's dice line, which used the same class). Lessons: `.claude/LESSONS.md`, "A shared component's sheet".
Checked: `e2e/battle-tower.spec.ts`, v2's items now come in from home and measure the icons and that every row is in view.
