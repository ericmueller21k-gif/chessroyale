# Friend trades: mockups (Dec 16)

Stills only; no app code. Made on the real app (today's main, the local server): signed in as "Hunter" with his friend "Maya", each
mockup's markup put over the real page in the app's own classes (the fd-* cards and buttons, the locker's cells with their real item
art). `harness/build.cjs` makes them. Phones at 390 x 844 (2x), computers at 1366 x 768 (1x). Both options use the same server: a trade
is kept on the server, so it works whether your friend is online or not, and either of you can come back to it.

The same in both: friends only; up to 6 items a side, in fixed slots (nothing shifts as items go in); any change clears both Ready;
when both are Ready, each sees the final list and confirms; a gift is a trade with one side left empty, and the other person still
accepts it. An item you can't trade yet shows greyed in your locker with the day it can be traded ("Tradeable Dec 30").

## Option A: from their profile, a trade page

| Still | What it shows |
| --- | --- |
| `option-a/A1-start-*` | Tap a friend's name, and their profile has a Trade button under Challenge and Remove Friend (greyed for someone who isn't your friend). |
| `option-a/A2-trade-*` | The trade page, in the shop's frame: YOU GIVE and MAYA GIVES side by side, each with its Ready, and your locker under them. Tap your items to add or take them out. You only put in your own items. |
| `option-a/A3-final-*` | Both Ready: "Check your trade" lists exactly what each of you gets, "Trades are final.", Back or Confirm trade. |
| `option-a/A4-gift-*` | A gift: Maya's side left empty ("Nothing. Maya gets your items as a gift."), and the button reads "Ready to send". |

## Option B: a Trade button on each friend's row, the trade in a card

| Still | What it shows |
| --- | --- |
| `option-b/B1-start-*` | Friends: each friend's row has Trade beside Invite. |
| `option-b/B2-trade-*` | A card over the screen: YOU GIVE and YOU GET. Add picks from your locker; Ask picks from Maya's (you can ask for her items, and she can change it). Who's ready shows above the buttons. |
| `option-b/B3-final-*` | The same final list as A. |
| `option-b/B4-gift-received-*` | The other side of a gift: "A gift from Hunter", what you get, "Trades are final.", Accept gift. |
