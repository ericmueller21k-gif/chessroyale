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
| 4 | Battle Tower lobby | small window | The town chat's box is see-through but lies over the clerk, so clicking him does nothing. We found no way to start a climb at this size. For a guest, clicking the desk's sign opens the sign-up page. | [small window](found/04-small-window-900x700.webp) |
| 1 | A crate's own page, and the crate as it opens | tablet across, laptop, Eric's laptop, desktop | The page's background is painted over the whole side menu, so the menu disappears, and it shows through the friends and chat column. The Shop, Crates and Locker tabs are right (Eric asked for that on December 13 and 14). | [Eric's laptop](found/01-eric-laptop-1536x730.webp), [laptop](found/01-laptop-1366x768.webp) |
| 2 | Sign-in page | small window | The picture at the top is as wide as the window and taller than it, so you see no way to sign in until you scroll past it. On every other size a sign-in button shows right away. | [small window](found/02-small-window-900x700.webp) |
| 7 | Boss battle, while the God King plays a move | phone, big phone | He raises his sword over your clock and hides the first numbers until his banner is gone. | [big phone](found/07-big-phone-430x932.webp), [phone](found/07-phone-390x844.webp) |
| 8 | Boss battle and Battle Tower matches | tablet | The God King and your pawn are smaller than they are on an ordinary phone, beside a board almost twice as big, and his menu is as small as on a phone. | [tablet](found/08-tablet-768x1024.webp) |
| 5 | Battle Tower match | small phone | The hearts at the top touch the floor number. | [small phone](found/05-small-phone-360x640.webp) |
| 6 | Boss battle, as a Last Stand begins | big phone | A short opening line from the God King jumps left for about a tenth of a second, and its first letter is off the screen. | [big phone](found/06-big-phone-430x932.webp) |
| 3 | Opening a crate while the page is scrolled down | tablet across | The opening is drawn as far above the screen as the page is scrolled, so its top is cut off and the page shows under it. Eric said on December 13 that he doesn't care about this size, so it's last. | [tablet across](found/03-tablet-across-1024x768.webp) |

### Questions for Eric

- **Battle Tower floors of three, all the wide sizes:** the boss at the back right stands over the board's edge, by about a quarter to
  two thirds of a square. Wrangler behind Alfil covers part of the a2 pawn ([Eric's laptop](found/ask-tower-three-eric-laptop-1536x730.webp)).
  The boss at the back left crosses the side menu's line by up to 17 px. Eric said on November 4 that a figure may stand over the board or
  a menu. Is that still fine when it covers a pawn? Seven groups of three were measured, and all of them do it. Floors of two never cover the board.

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
- Boss raid, small window: the crowd's scoreboard covers the God King's words.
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
| Battle Tower floors of two and three | laptop, Eric's laptop, desktop | light | Dec 22 | `2feb16f7` | a question for Eric |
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
- The very small phone may use smaller figures and tighter gaps than the other phones (December 6).

**Already known, being fixed:** the God King's strike lands two squares low on tablet across. "Turn on chat" stays bright over a dimmed shop window.
