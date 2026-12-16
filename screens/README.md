# Friend trades: the screens as built (option A, Dec 16)

Branch `claude/friend-trades-screens`. Two kinds of stills:

- **`sheets/`**: every key size (`node scripts/key-sizes.mjs`), light and dark.
  - `trade-*`, `trade-final-*` and `trade-gift-*` are the scenes in `scenes.ts`: made-up trades with "Maya", drawn by the real components.
  - `profile-trade-*` is a friend's real profile, signed in as an admin while the switch is off, with Trade and its "1 new".
- **`flow/`**: the real flow on the local server. Hunter and Maya are admin friends. Maya has opened a trade with her Gift-Wrap Tube in it.
  Phone 390 × 844 at 2x and computer 1366 × 768, light and dark (Friends in light only).

| Still | What it shows |
| --- | --- |
| `flow/1-friends-badge-*` | Friends: "1 new" by Maya's name, and on FRIENDS (computer), for her trade waiting for you. |
| `flow/2-profile-trade-button-*` | Maya's profile: Trade under Challenge and Remove Friend, with its "1 new". |
| `flow/3-trade-received-gift-*` | The trade page over the profile. On a computer it fills the middle column, and the side menu and the chat stay; on a phone it fills the screen. Maya's tube is in and she's Ready, so it's "A gift from Maya" until you add something. Your locker is under the two sides. Your present waits ("Tradeable Jan 10": it came after a coin purchase), and an admin's admin copies show "Can't be traded" in place. |
| `flow/4-trade-both-sides-*` | You've put in your hat and cane (outlined, with a check in your locker). The change cleared Maya's Ready, and the title is now "Trade with Maya". |
| `flow/5-check-your-trade-*` | Both Ready: "Check your trade" lists what each of you gets, then "Trades are final.", with Back and Confirm trade. |

On the smallest phone (360 × 640), the bar sits over the locker's second row and the page scrolls. That's the small-phones call (docs/rules/eric.md).
