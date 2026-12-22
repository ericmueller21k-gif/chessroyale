# The layout audit

A helper goes through the game's screens at every size we use and writes down anything that is cut off, covered, squeezed or in the wrong
place. It only looks. Fixes are made separately. This page is updated as it works.

**Last update:** December 22, 2026, first shift. Every screen has been looked at once in light. Newest main checked: `0af32cb7`.

## 1. The sizes

| Name | Size | What it stands for |
| --- | --- | --- |
| small phone | 360 × 640 | the smallest phone we support |
| phone | 390 × 844 | an ordinary iPhone |
| big phone | 430 × 932 | a Pro Max |
| tablet | 768 × 1024 | an iPad held upright |
| tablet across | 1024 × 768 | the same iPad on its side |
| small window | 900 × 700 | half of a computer's screen |
| laptop | 1366 × 768 | a small laptop |
| Eric's laptop | 1536 × 730 | the window on Eric's own laptop |
| desktop | 1920 × 1080 | a big monitor |

Each screen is looked at in light and in dark.

## 2. Open findings, worst first

A finding is listed here once it has been seen twice, the second time on the newest main.

| No. | Screen | Size | What's wrong | Picture |
| --- | --- | --- | --- | --- |
| 4 | Battle Tower lobby | small window | The town chat's box is see-through but lies over the clerk, so clicking him does nothing. We found no way to start a climb at this size. For a guest, clicking the desk's sign opens the sign-up page. **Being fixed.** | [small window](found/04-small-window-900x700.webp) |
| 9 | Boss raid, and a Battle Tower floor with a party | small window | The crowd's list lies over the God King's words. With a party or online, the chat beside it is also cut by the window's right edge. **Being fixed.** | [small window](found/09-small-window-900x700.webp) |
| 1 | A crate's own page, and the crate as it opens | tablet across, laptop, Eric's laptop, desktop | The page's background is painted over the whole side menu, so the menu disappears, and it shows through the friends and chat column. The Shop, Crates and Locker tabs are right (Eric asked for that on December 13 and 14). | [Eric's laptop](found/01-eric-laptop-1536x730.webp), [laptop](found/01-laptop-1366x768.webp) |
| 2 | Sign-in page | small window | The picture at the top is as wide as the window and taller than it, so you see no way to sign in until you scroll past it. On every other size a sign-in button shows right away. | [small window](found/02-small-window-900x700.webp) |
| 7 | Boss battle, while the God King plays a move | phone, big phone | He raises his sword over your clock and hides the first numbers until his banner is gone. | [big phone](found/07-big-phone-430x932.webp), [phone](found/07-phone-390x844.webp) |
| 8 | Boss battle and Battle Tower matches | tablet | The God King and your pawn are smaller than they are on an ordinary phone, beside a board almost twice as big, and his menu is as small as on a phone. | [tablet](found/08-tablet-768x1024.webp) |
| 5 | Battle Tower match | small phone, and phone with a party | The hearts at the top touch the floor number, and with a party they lie over it. **Being fixed.** | [small phone](found/05-small-phone-360x640.webp) |
| 6 | Boss battle, as a Last Stand begins | big phone | A short opening line from the God King jumps left for about a tenth of a second, and its first letter is off the screen. | [big phone](found/06-big-phone-430x932.webp) |
| 3 | Opening a crate while the page is scrolled down | tablet across | The opening is drawn as far above the screen as the page is scrolled, so its top is cut off and the page shows under it. Eric said on December 13 that he doesn't care about this size, so it's last. | [tablet across](found/03-tablet-across-1024x768.webp) |

### Being fixed: the causes, for the helper who fixes them

Code lines are main's at `0af32cb7`, under `packages/app/src/`. The fixes are suggestions from reading the code. None has been tried.

- **4, the chat over the clerk.** `town/town-chat.css:74` makes the box 500 × 340 on any window from 900 px, and `:69` lets it take every
  click while it shows. It covers 8 to 508 px across and 60 to 400 px down, and the clerk stands at about 312 to 365 across and 277 to 368 down.
  From 1024 px the box is 190 px tall (`:85`), so it ends above him. Smallest fix: the same 190 px for a window of 900 to 1023 px. It would
  end at 250 px, 27 px above his name. The comment at `:80` keeps 340 px there on purpose, so that line changes too.
- **5, the hearts over the floor number.** `tower.css:58` lays the hearts over the title's row (`position: absolute`), so the title leaves
  no room for them, and `tower.css:598` pushes the title 44 px in from the left to center it. In a party your place ("P1/2") takes more of
  the row, so it happens at 390 px too. Smallest fix: on phones, drop those 44 px, so the title starts at the left, and keep the hearts' width
  free at its right end. Letting the title shorten itself would cut the floor number, since that comes last.
- **9, the crowd's list and the chat at the small window.** One cause for both. From 1100 px the box beside the board is the `.side` one, and
  `styles.css:28728` puts it under the Moves box and ends it above the God King. From 900 to 1099 px `components/QuickChat.tsx:776` (or the
  scoreboard alone, when chat is off) draws the phone's box, which that rule doesn't match. It falls back to `styles.css:6324`, which moves it
  right by the God King's width and lets it run down beside him, over his words. In a party `styles.css:29301` moves it 180 px further, off
  the window. The same rule for this box would settle both, but only about 60 px are left there between the Moves box and the God King. So the smallest fix that
  leaves room to read is one box with Players, Moves and Chat tabs in the Moves box's place, as phones have. The 50 v 50 already uses one box at this size (`CROWD_MID`, `styles.css:17424`).

### Seen once, waiting for a second look

These may turn out to be nothing. The next look decides.

- 50 v 50 lobby, tablet across: the chat is pushed off the bottom, and only its title shows.
- 50 v 50 and Squads end pages, computers and tablet across: the side menu jumps in from the window's left edge, by 93 to 294 px.
- Boss battle and tower results, tablet: the review board is small, its line of text is cut, and the board runs past the bottom.
- 50 v 50 match, tablet across: the power-up buttons are under the arrows.
- 50 v 50 match, computers: names are cut in the scoreboard with room beside them, and "YOUR POINTS" is 3 px higher than its neighbors.
- Boss battle, small window: the board is small, the bottom third is empty, and your pawn touches the board's corner.
- Boss battle, phones and small window: the status line is cut ("He stole time off your c…").
- 1 v 1, small phone: short names are cut.
- 1 v 1 queue: the puzzle board is very small on Eric's laptop, laptop, small window, tablet across and small phone.
- Town, computers: "Click here to type" can hardly be read over roofs and walls.
- Babur's Circus room, phones: the bottom quarter is blank.
- Squads while watching, small window: the gear is in the middle of the top edge.
- Shop, laptop and tablet across: the price buttons on the narrow crate cards look off center.

## 3. What has been checked

| Screen | Sizes | Light or dark | Date | Main | Result |
| --- | --- | --- | --- | --- | --- |
| Handbook, ladder, settings, profile, another player's profile, daily quests, friends, Squads party, locker, tower room | all nine | light | Dec 21 | `c9292c56` | nothing wrong seen |
| Shop, crates, coins window, a crate's page and opening | all nine | light | Dec 21 | `c9292c56` | finding 1 |
| The same, at tablet across and the computer sizes | five | light | Dec 22 | `1ec853db` | finding 1 again |
| Sign-in and terms | all nine | light | Dec 21 | `c9292c56` | finding 2 |
| Home, town and its rooms, Colosseum | all nine | light | Dec 21 | `c9292c56` | waiting for a second look |
| Boss battle with the God King's menu and banner | all nine | light | Dec 22 | `0af32cb7` | findings 7 and 8 |
| Battle Tower floors of two and three | laptop, Eric's laptop, desktop | light | Dec 22 | `2feb16f7` | nothing wrong seen |
| Boss battle, 50 v 50, 1 v 1, Squads, tower, with their lobbies, votes and results | all nine | light | Dec 21 | `c9292c56` | waiting for a second look |

## 4. What's next

1. The second look at everything on the list above.
2. The moments inside the matches: menus, votes, bubbles, the Last Stand, a long name, a full chat.
3. The same screens in dark, and with the window resized while they're open.
4. The first known-good pictures.

## New things checked before they went live

| What | Where | Date | Answer |
| --- | --- | --- | --- |
| The shop's Champions tab, its odds and the preview | PR #1606 at `91326da9`, all nine sizes, light and dark, resized eight ways | Dec 22 | Fine to go live. One small thing: in the Last Stand preview, the tip of the Storm Wizard's staff is cut off for a moment at the top of the leap, on phone, big phone and both tablets ([phone](found/new-1606-staff-phone-390x844.webp)). Eight champions were tried by copying the two that exist. Reduced motion wasn't checked. |
| The champion opening | PR #1615 at `bf5dd0f6`, all nine sizes, skipped at five moments, resized six ways, reduced motion; dark at phone and Eric's laptop only | Dec 22 | Fine to go live. It shares finding 3 with the crate opening. Bunny and Reina weren't on that branch yet, so they still need a look. |
| The locker's Champions tab, and the other seven locker tabs | PR #1605 at `21501e0c` (and `c41a843d` before it), all nine sizes, light and dark, resized nine ways, with the Outfit tab at 17 widths | Dec 22 | Fine to go live. Two small things: the Storm Wizard's name is smaller than the names beside it on the tablet, small window, Eric's laptop and desktop, and "Get champions" runs straight into "Champions aren't on sale yet." |
| The bosses talking to each other in the Battle Tower, and the clerk's lines | PR #1618 at `2df7780a`: the bosses at eight sizes, all 378 lines on the phones and the upright tablet, the clerk at all nine; light only | Dec 22 | One thing to fix first: on a floor of three with Grex in front, his head covers the words of the boss speaking behind him, on the wide sizes ([Eric's laptop](found/new-1618-grex-eric-laptop-1536x730.webp)). Every line fits on the phones. |

## 5. Fixed, and "looks odd, but Eric chose it"

**Fixed:** nothing yet.

**Looks odd, but Eric chose it:**
- Tablet across has black bars above and below the game (December 13).
- Home, the shop and the other pages have empty room on both sides on a computer (December 2).
- The Colosseum's flat board is small on a phone (December 2).
- The end pages with little on them sit in the middle of the screen (December 2).
- A boss, the God King or your pawn may stand over the board or a menu (November 4). Only the window's edge may not cut them.
- The very small phone may use smaller figures and tighter gaps than the other phones (December 6).

**Already known, being fixed:** the God King's strike lands two squares low on tablet across. "Turn on chat" stays bright over a dimmed shop window.
