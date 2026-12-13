# Boss and God King lines: inventory (Step 1 of notes/briefs/boss-line-variety.md)

Dec 13, 2026. Inventory only: no line was changed. Counts come from a scan of the source (`packages/app/src`), each object's string entries per key. Lines in nested objects (the Recluse's forms and slash/talk, boss-select's SAY_AT per town spot) count as "nested" and aren't totaled here.

## How a moment picks its line today

- **The usual picker** (`pickLine` in `characters/boss-beats.ts`, and the hash-based pickers in the components): the line is `lines[hash(key) % length]`, where `key` names the moment. Nothing remembers the line said last, so two moments in a row can draw the same line. This is the main finding: **most moments can repeat twice running.** With 2 or 3 lines, that happens about one time in two or three.
- **Said once a visit** (`characters/said.ts`, Eric Dec 5): every boss's entrance, and the town, building and select lines. Within a visit a line isn't repeated, but the next visit can draw it again.
- **Avoids the last line:** God King speech (`kingSay`, per cue), the boss-select line (`selectLine`), Zebra's back-room and outside lines (`pickLine` in town/shops/zebra-lines.ts). These don't repeat twice running.
- **Rotates through a list:** Zebra's guard lines (`lineI`), Recluse's mock and board lines (a counter). These don't repeat twice running unless the list has one line.
- **Always the same:** a boss's goodbye on the town map (one line each, `GOODBYE_LINES`), Hollow's bulb lines (one line each), Dash's tap-joke and tap-bored lines (one line each). These can't repeat a different line, so they need several lines to meet Eric's rule.

## Moments by boss (every key with lines)

Bosses: alfil, bigboy, birdie, chandy, clown, dash, folio, gardener, gingerbread, grex, hollow, hopper, moo, pig, recluse (and its child), sawyer, smudgy, stranger, tiger, timber, zebra. Plus the God King (`godKing.ts`) and the dice reactions (`components/dice-lines.ts`, the item effects' words).

| alfil | ALFIL_LINES | entrance | Entrance (battle begins) | `packages/app/src/characters/alfil.ts:1037` | 3 | No, in a visit (said memory) |
| alfil | ALFIL_LINES | move | Own move | `packages/app/src/characters/alfil.ts:1037` | 3 | Yes |
| alfil | ALFIL_LINES | capture | Capture (he takes a piece) | `packages/app/src/characters/alfil.ts:1037` | 3 | Yes |
| alfil | ALFIL_LINES | check | Check | `packages/app/src/characters/alfil.ts:1037` | 3 | Yes |
| alfil | ALFIL_LINES | hurt | Hurt (you take one of his) | `packages/app/src/characters/alfil.ts:1037` | 3 | Yes |
| alfil | ALFIL_LINES | thinking | Thinking | `packages/app/src/characters/alfil.ts:1037` | 3 | Yes |
| alfil | ALFIL_LINES | smug | Smug (he is ahead) | `packages/app/src/characters/alfil.ts:1037` | 3 | Yes |
| alfil | ALFIL_LINES | rattled | Rattled (he is behind) | `packages/app/src/characters/alfil.ts:1037` | 3 | Yes |
| alfil | ALFIL_LINES | defeat | Loss (he loses the battle) | `packages/app/src/characters/alfil.ts:1037` | 3 | Yes |
| alfil | ALFIL_LINES | victory | Win (he wins the battle) | `packages/app/src/characters/alfil.ts:1037` | 3 | Yes |
| alfil | ALFIL_LINES | strike | Strike | `packages/app/src/characters/alfil.ts:1037` | 2 | Yes |
| alfil | ALFIL_LINES | power | Power announce | `packages/app/src/characters/alfil.ts:1037` | 3 | Yes |
| alfil | ALFIL_LINES | powerHit | Power lands | `packages/app/src/characters/alfil.ts:1037` | 3 | Yes |
| alfil | ALFIL_LINES | ultimateWarn | Ultimate warning | `packages/app/src/characters/alfil.ts:1037` | 3 | Yes |
| alfil | ALFIL_LINES | ultimate | Ultimate announce | `packages/app/src/characters/alfil.ts:1037` | 3 | Yes |
| alfil | ALFIL_LINES | ultimateHit | Ultimate lands | `packages/app/src/characters/alfil.ts:1037` | 3 | Yes |
| alfil | ALFIL_LINES | kingAttack | Attacks the God King's piece | `packages/app/src/characters/alfil.ts:1037` | 3 | Yes |
| bigboy | BIGBOY_LINES | entrance | Entrance (battle begins) | `packages/app/src/characters/bigboy.ts:936` | 3 | No, in a visit (said memory) |
| bigboy | BIGBOY_LINES | snack | Snack before move 1 | `packages/app/src/characters/bigboy.ts:936` | 3 | Yes |
| bigboy | BIGBOY_LINES | move | Own move | `packages/app/src/characters/bigboy.ts:936` | 4 | Yes |
| bigboy | BIGBOY_LINES | capture | Capture (he takes a piece) | `packages/app/src/characters/bigboy.ts:936` | 4 | Yes |
| bigboy | BIGBOY_LINES | check | Check | `packages/app/src/characters/bigboy.ts:936` | 3 | Yes |
| bigboy | BIGBOY_LINES | hurt | Hurt (you take one of his) | `packages/app/src/characters/bigboy.ts:936` | 4 | Yes |
| bigboy | BIGBOY_LINES | thinking | Thinking | `packages/app/src/characters/bigboy.ts:936` | 3 | Yes |
| bigboy | BIGBOY_LINES | smug | Smug (he is ahead) | `packages/app/src/characters/bigboy.ts:936` | 3 | Yes |
| bigboy | BIGBOY_LINES | rattled | Rattled (he is behind) | `packages/app/src/characters/bigboy.ts:936` | 3 | Yes |
| bigboy | BIGBOY_LINES | defeat | Loss (he loses the battle) | `packages/app/src/characters/bigboy.ts:936` | 3 | Yes |
| bigboy | BIGBOY_LINES | victory | Win (he wins the battle) | `packages/app/src/characters/bigboy.ts:936` | 3 | Yes |
| bigboy | BIGBOY_LINES | strike | Strike | `packages/app/src/characters/bigboy.ts:936` | 3 | Yes |
| bigboy | BIGBOY_LINES | power | Power announce | `packages/app/src/characters/bigboy.ts:936` | 4 | Yes |
| bigboy | BIGBOY_LINES | stack3 | Tower at 3 blocks | `packages/app/src/characters/bigboy.ts:936` | 3 | Yes |
| bigboy | BIGBOY_LINES | stack6 | Tower at 6 blocks | `packages/app/src/characters/bigboy.ts:936` | 3 | Yes |
| bigboy | BIGBOY_LINES | stack9 | Tower at 9 blocks | `packages/app/src/characters/bigboy.ts:936` | 3 | Yes |
| bigboy | BIGBOY_LINES | wobble | Tower wobbles | `packages/app/src/characters/bigboy.ts:936` | 3 | Yes |
| bigboy | BIGBOY_LINES | toppleYours | Tower topples (your piece) | `packages/app/src/characters/bigboy.ts:936` | 3 | Yes |
| bigboy | BIGBOY_LINES | toppleHis | Tower topples (his piece) | `packages/app/src/characters/bigboy.ts:936` | 3 | Yes |
| bigboy | BIGBOY_LINES | ultimateWarn | Ultimate warning | `packages/app/src/characters/bigboy.ts:936` | 2 | Yes |
| bigboy | BIGBOY_LINES | ultimate | Ultimate announce | `packages/app/src/characters/bigboy.ts:936` | 3 | Yes |
| bigboy | BIGBOY_LINES | kingAttack | Attacks the God King's piece | `packages/app/src/characters/bigboy.ts:936` | 3 | Yes |
| birdie | BIRDIE_LINES | entrance | Entrance (battle begins) | `packages/app/src/characters/birdie-lines.ts:11` | 2 | No, in a visit (said memory) |
| birdie | BIRDIE_LINES | move | Own move | `packages/app/src/characters/birdie-lines.ts:11` | 3 | Yes |
| birdie | BIRDIE_LINES | capture | Capture (he takes a piece) | `packages/app/src/characters/birdie-lines.ts:11` | 3 | Yes |
| birdie | BIRDIE_LINES | hurt | Hurt (you take one of his) | `packages/app/src/characters/birdie-lines.ts:11` | 2 | Yes |
| birdie | BIRDIE_LINES | strike | Strike | `packages/app/src/characters/birdie-lines.ts:11` | 3 | Yes |
| birdie | BIRDIE_LINES | thinking | Thinking | `packages/app/src/characters/birdie-lines.ts:11` | 2 | Yes |
| birdie | BIRDIE_LINES | check | Check | `packages/app/src/characters/birdie-lines.ts:11` | 2 | Yes |
| birdie | BIRDIE_LINES | smug | Smug (he is ahead) | `packages/app/src/characters/birdie-lines.ts:11` | 2 | Yes |
| birdie | BIRDIE_LINES | rattled | Rattled (he is behind) | `packages/app/src/characters/birdie-lines.ts:11` | 2 | Yes |
| birdie | BIRDIE_LINES | power | Power announce | `packages/app/src/characters/birdie-lines.ts:11` | 3 | Yes |
| birdie | BIRDIE_LINES | powerHit | Power lands | `packages/app/src/characters/birdie-lines.ts:11` | 2 | Yes |
| birdie | BIRDIE_LINES | ultimate | Ultimate announce | `packages/app/src/characters/birdie-lines.ts:11` | 2 | Yes |
| birdie | BIRDIE_LINES | victory | Win (he wins the battle) | `packages/app/src/characters/birdie-lines.ts:11` | 2 | Yes |
| birdie | BIRDIE_LINES | defeat | Loss (he loses the battle) | `packages/app/src/characters/birdie-lines.ts:11` | 2 | Yes |
| boss-select | SELECT_LINES | gingerbread | gingerbread | `packages/app/src/characters/boss-select.ts:75` | 4 | Yes |
| boss-select | SELECT_LINES | clown | clown | `packages/app/src/characters/boss-select.ts:75` | 3 | Yes |
| boss-select | SELECT_LINES | grex | grex | `packages/app/src/characters/boss-select.ts:75` | 4 | Yes |
| boss-select | SELECT_LINES | hollow |  | `packages/app/src/characters/boss-select.ts:75` | 4 | Yes |
| boss-select | SELECT_LINES | bigboy | bigboy | `packages/app/src/characters/boss-select.ts:75` | 3 | Yes |
| boss-select | SELECT_LINES | sawyer | sawyer | `packages/app/src/characters/boss-select.ts:75` | 3 | Yes |
| boss-select | SELECT_LINES | pig | pig | `packages/app/src/characters/boss-select.ts:75` | 3 | Yes |
| boss-select | SELECT_LINES | alfil | alfil | `packages/app/src/characters/boss-select.ts:75` | 4 | Yes |
| boss-select | SELECT_LINES | hopper | hopper | `packages/app/src/characters/boss-select.ts:75` | 3 | Yes |
| boss-select | SELECT_LINES | smudgy | smudgy | `packages/app/src/characters/boss-select.ts:75` | 3 | Yes |
| boss-select | SELECT_LINES | moo | moo | `packages/app/src/characters/boss-select.ts:75` | 3 | Yes |
| boss-select | SELECT_LINES | gardener | gardener | `packages/app/src/characters/boss-select.ts:75` | 3 | Yes |
| boss-select | SELECT_LINES | tiger | tiger | `packages/app/src/characters/boss-select.ts:75` | 3 | Yes |
| boss-select | SELECT_LINES | folio | folio | `packages/app/src/characters/boss-select.ts:75` | 4 | Yes |
| boss-select | SELECT_LINES | timber | timber | `packages/app/src/characters/boss-select.ts:75` | 3 | Yes |
| boss-select | SELECT_LINES | dash | dash | `packages/app/src/characters/boss-select.ts:75` | 3 | Yes |
| boss-select | SELECT_LINES | zebra | zebra | `packages/app/src/characters/boss-select.ts:75` | 3 | Yes |
| boss-select | SELECT_LINES | chandy | chandy | `packages/app/src/characters/boss-select.ts:75` | 3 | Yes |
| boss-select | SELECT_LINES | birdie | birdie | `packages/app/src/characters/boss-select.ts:75` | 3 | Yes |
| boss-select | SELECT_LINES | recluse | recluse | `packages/app/src/characters/boss-select.ts:75` | 2 | Yes |
| boss-select | GOODBYE_LINES | gingerbread | gingerbread | `packages/app/src/characters/boss-select.ts:268` | one string | n/a |
| boss-select | GOODBYE_LINES | clown | clown | `packages/app/src/characters/boss-select.ts:268` | one string | n/a |
| boss-select | GOODBYE_LINES | grex | grex | `packages/app/src/characters/boss-select.ts:268` | one string | n/a |
| boss-select | GOODBYE_LINES | hollow |  | `packages/app/src/characters/boss-select.ts:268` | one string | n/a |
| boss-select | GOODBYE_LINES | bigboy | bigboy | `packages/app/src/characters/boss-select.ts:268` | one string | n/a |
| boss-select | GOODBYE_LINES | sawyer | sawyer | `packages/app/src/characters/boss-select.ts:268` | one string | n/a |
| boss-select | GOODBYE_LINES | pig | pig | `packages/app/src/characters/boss-select.ts:268` | one string | n/a |
| boss-select | GOODBYE_LINES | alfil | alfil | `packages/app/src/characters/boss-select.ts:268` | one string | n/a |
| boss-select | GOODBYE_LINES | hopper | hopper | `packages/app/src/characters/boss-select.ts:268` | one string | n/a |
| boss-select | GOODBYE_LINES | smudgy | smudgy | `packages/app/src/characters/boss-select.ts:268` | one string | n/a |
| boss-select | GOODBYE_LINES | moo | moo | `packages/app/src/characters/boss-select.ts:268` | one string | n/a |
| boss-select | GOODBYE_LINES | gardener | gardener | `packages/app/src/characters/boss-select.ts:268` | one string | n/a |
| boss-select | GOODBYE_LINES | tiger | tiger | `packages/app/src/characters/boss-select.ts:268` | one string | n/a |
| boss-select | GOODBYE_LINES | folio | folio | `packages/app/src/characters/boss-select.ts:268` | one string | n/a |
| boss-select | GOODBYE_LINES | timber | timber | `packages/app/src/characters/boss-select.ts:268` | one string | n/a |
| boss-select | GOODBYE_LINES | dash | dash | `packages/app/src/characters/boss-select.ts:268` | one string | n/a |
| boss-select | GOODBYE_LINES | zebra | zebra | `packages/app/src/characters/boss-select.ts:268` | one string | n/a |
| boss-select | GOODBYE_LINES | chandy | chandy | `packages/app/src/characters/boss-select.ts:268` | one string | n/a |
| boss-select | GOODBYE_LINES | birdie | birdie | `packages/app/src/characters/boss-select.ts:268` | one string | n/a |
| boss-select | GOODBYE_LINES | recluse | recluse | `packages/app/src/characters/boss-select.ts:268` | one string | n/a |
| boss-select | GOODBYE_LINES | stranger | stranger | `packages/app/src/characters/boss-select.ts:268` | one string | n/a |
| chandy | CHANDY_LINES | entrance | Entrance (battle begins) | `packages/app/src/characters/chandy-lines.ts:13` | 2 | No, in a visit (said memory) |
| chandy | CHANDY_LINES | move | Own move | `packages/app/src/characters/chandy-lines.ts:13` | 3 | Yes |
| chandy | CHANDY_LINES | capture | Capture (he takes a piece) | `packages/app/src/characters/chandy-lines.ts:13` | 3 | Yes |
| chandy | CHANDY_LINES | hurt | Hurt (you take one of his) | `packages/app/src/characters/chandy-lines.ts:13` | 2 | Yes |
| chandy | CHANDY_LINES | strike | Strike | `packages/app/src/characters/chandy-lines.ts:13` | 3 | Yes |
| chandy | CHANDY_LINES | thinking | Thinking | `packages/app/src/characters/chandy-lines.ts:13` | 2 | Yes |
| chandy | CHANDY_LINES | check | Check | `packages/app/src/characters/chandy-lines.ts:13` | 2 | Yes |
| chandy | CHANDY_LINES | smug | Smug (he is ahead) | `packages/app/src/characters/chandy-lines.ts:13` | 2 | Yes |
| chandy | CHANDY_LINES | rattled | Rattled (he is behind) | `packages/app/src/characters/chandy-lines.ts:13` | 2 | Yes |
| chandy | CHANDY_LINES | power | Power announce | `packages/app/src/characters/chandy-lines.ts:13` | 2 | Yes |
| chandy | CHANDY_LINES | powerHit | Power lands | `packages/app/src/characters/chandy-lines.ts:13` | 2 | Yes |
| chandy | CHANDY_LINES | ultimateWarn | Ultimate warning | `packages/app/src/characters/chandy-lines.ts:13` | 3 | Yes |
| chandy | CHANDY_LINES | ultimate | Ultimate announce | `packages/app/src/characters/chandy-lines.ts:13` | 3 | Yes |
| chandy | CHANDY_LINES | victory | Win (he wins the battle) | `packages/app/src/characters/chandy-lines.ts:13` | 2 | Yes |
| chandy | CHANDY_LINES | defeat | Loss (he loses the battle) | `packages/app/src/characters/chandy-lines.ts:13` | 2 | Yes |
| chandy | CHANDY_SHOT_LINES | (list) | (list) | `packages/app/src/characters/chandy-lines.ts:36` | 3 | see note |
| chandy | CHANDY_MATE_LINES | (list) | (list) | `packages/app/src/characters/chandy-lines.ts:45` | 6 | see note |
| clown | CLOWN_LINES | entrance | Entrance (battle begins) | `packages/app/src/characters/clown.ts:657` | 3 | No, in a visit (said memory) |
| clown | CLOWN_LINES | move | Own move | `packages/app/src/characters/clown.ts:657` | 4 | Yes |
| clown | CLOWN_LINES | capture | Capture (he takes a piece) | `packages/app/src/characters/clown.ts:657` | 4 | Yes |
| clown | CLOWN_LINES | check | Check | `packages/app/src/characters/clown.ts:657` | 3 | Yes |
| clown | CLOWN_LINES | hurt | Hurt (you take one of his) | `packages/app/src/characters/clown.ts:657` | 3 | Yes |
| clown | CLOWN_LINES | thinking | Thinking | `packages/app/src/characters/clown.ts:657` | 3 | Yes |
| clown | CLOWN_LINES | smug | Smug (he is ahead) | `packages/app/src/characters/clown.ts:657` | 3 | Yes |
| clown | CLOWN_LINES | rattled | Rattled (he is behind) | `packages/app/src/characters/clown.ts:657` | 3 | Yes |
| clown | CLOWN_LINES | defeat | Loss (he loses the battle) | `packages/app/src/characters/clown.ts:657` | 3 | Yes |
| clown | CLOWN_LINES | victory | Win (he wins the battle) | `packages/app/src/characters/clown.ts:657` | 3 | Yes |
| clown | CLOWN_LINES | strike | Strike | `packages/app/src/characters/clown.ts:657` | 2 | Yes |
| clown | CLOWN_LINES | power | Power announce | `packages/app/src/characters/clown.ts:657` | 4 | Yes |
| clown | CLOWN_LINES | ultimateWarn | Ultimate warning | `packages/app/src/characters/clown.ts:657` | 3 | Yes |
| clown | CLOWN_LINES | ultimate | Ultimate announce | `packages/app/src/characters/clown.ts:657` | 3 | Yes |
| clown | CLOWN_LINES | kingAttack | Attacks the God King's piece | `packages/app/src/characters/clown.ts:657` | 3 | Yes |
| dash | DASH_LINES | entrance | Entrance (battle begins) | `packages/app/src/characters/dash-lines.ts:17` | 3 | No, in a visit (said memory) |
| dash | DASH_LINES | move | Own move | `packages/app/src/characters/dash-lines.ts:17` | 3 | Yes |
| dash | DASH_LINES | capture | Capture (he takes a piece) | `packages/app/src/characters/dash-lines.ts:17` | 2 | Yes |
| dash | DASH_LINES | power | Power announce | `packages/app/src/characters/dash-lines.ts:17` | 3 | Yes |
| dash | DASH_LINES | hurt | Hurt (you take one of his) | `packages/app/src/characters/dash-lines.ts:17` | 2 | Yes |
| dash | DASH_LINES | strike | Strike | `packages/app/src/characters/dash-lines.ts:17` | 2 | Yes |
| dash | DASH_LINES | thinking | Thinking | `packages/app/src/characters/dash-lines.ts:17` | 3 | Yes |
| dash | DASH_LINES | check | Check | `packages/app/src/characters/dash-lines.ts:17` | 2 | Yes |
| dash | DASH_LINES | smug | Smug (he is ahead) | `packages/app/src/characters/dash-lines.ts:17` | 3 | Yes |
| dash | DASH_LINES | rattled | Rattled (he is behind) | `packages/app/src/characters/dash-lines.ts:17` | 2 | Yes |
| dash | DASH_LINES | ultimateWarn | Ultimate warning | `packages/app/src/characters/dash-lines.ts:17` | 2 | Yes |
| dash | DASH_LINES | ultimate | Ultimate announce | `packages/app/src/characters/dash-lines.ts:17` | 2 | Yes |
| dash | DASH_LINES | flag | Flag (your time ran out) | `packages/app/src/characters/dash-lines.ts:17` | 3 | Yes |
| dash | DASH_LINES | victory | Win (he wins the battle) | `packages/app/src/characters/dash-lines.ts:17` | 3 | Yes |
| dash | DASH_LINES | defeat | Loss (he loses the battle) | `packages/app/src/characters/dash-lines.ts:17` | 2 | Yes |
| dash | DASH_LINES | kingAttack | Attacks the God King's piece | `packages/app/src/characters/dash-lines.ts:17` | 3 | Yes |
| dash | DASH_FIT_LINES | (list) | (list) | `packages/app/src/characters/dash-lines.ts:50` | 15 | see note |
| dash | DASH_POPOFF_LINES | (list) | (list) | `packages/app/src/characters/dash-lines.ts:67` | 3 | see note |
| dash | DASH_LOVE_LINES | (list) | (list) | `packages/app/src/characters/dash-lines.ts:72` | 3 | see note |
| dash | DASH_RUSH_LINES | warn | warn | `packages/app/src/characters/dash-lines.ts:77` | 4 | Yes |
| dash | DASH_RUSH_LINES | done | done | `packages/app/src/characters/dash-lines.ts:77` | 3 | Yes |
| dash | DASH_RUSH_LINES | close | close | `packages/app/src/characters/dash-lines.ts:77` | 1 | Yes |
| dash | DASH_RUSH_LINES | far | far | `packages/app/src/characters/dash-lines.ts:77` | 1 | Yes |
| dash | DASH_RUSH_LINES | fail | fail | `packages/app/src/characters/dash-lines.ts:77` | 3 | Yes |
| dash | DASH_STALL_LINES | slam | slam | `packages/app/src/characters/dash-lines.ts:90` | 3 | Yes |
| dash | DASH_STALL_LINES | brag | brag | `packages/app/src/characters/dash-lines.ts:90` | 3 | Yes |
| dash | DASH_STALL_LINES | jk | jk | `packages/app/src/characters/dash-lines.ts:90` | 3 | Yes |
| dash | DASH_HANG_ON_LINES | start | start | `packages/app/src/characters/dash-lines.ts:101` | one string | n/a |
| dash | DASH_HANG_ON_LINES | cheetah | cheetah | `packages/app/src/characters/dash-lines.ts:101` | one string | n/a |
| dash | DASH_HANG_ON_LINES | almost | almost | `packages/app/src/characters/dash-lines.ts:101` | one string | n/a |
| dash | DASH_HANG_ON_LINES | sorry | sorry | `packages/app/src/characters/dash-lines.ts:101` | one string | n/a |
| dash | DASH_TAP_LINES | (list) | (list) | `packages/app/src/characters/dash-lines.ts:109` | 3 | see note |
| dash | DASH_TAP_JOKE_LINES | (list) | (list) | `packages/app/src/characters/dash-lines.ts:111` | 1 | see note |
| dash | DASH_TAP_BORED_LINES | (list) | (list) | `packages/app/src/characters/dash-lines.ts:113` | 1 | see note |
| folio | FOLIO_LINES | entrance | Entrance (battle begins) | `packages/app/src/characters/folio-lines.ts:17` | 5 | No, in a visit (said memory) |
| folio | FOLIO_LINES | power | Power announce | `packages/app/src/characters/folio-lines.ts:17` | 3 | Yes |
| folio | FOLIO_LINES | fold | Fold | `packages/app/src/characters/folio-lines.ts:17` | 3 | Yes |
| folio | FOLIO_LINES | ultimateWarn | Ultimate warning | `packages/app/src/characters/folio-lines.ts:17` | 3 | Yes |
| folio | FOLIO_LINES | revision | Revision | `packages/app/src/characters/folio-lines.ts:17` | 3 | Yes |
| folio | FOLIO_LINES | victory | Win (he wins the battle) | `packages/app/src/characters/folio-lines.ts:17` | 2 | Yes |
| folio | FOLIO_LINES | defeat | Loss (he loses the battle) | `packages/app/src/characters/folio-lines.ts:17` | 2 | Yes |
| gardener | GARDENER_LINES | entrance | Entrance (battle begins) | `packages/app/src/characters/gardener-lines.ts:14` | 3 | No, in a visit (said memory) |
| gardener | GARDENER_LINES | plantMany | Plants many | `packages/app/src/characters/gardener-lines.ts:14` | 2 | Yes |
| gardener | GARDENER_LINES | plant | Plant | `packages/app/src/characters/gardener-lines.ts:14` | 3 | Yes |
| gardener | GARDENER_LINES | move | Own move | `packages/app/src/characters/gardener-lines.ts:14` | 4 | Yes |
| gardener | GARDENER_LINES | capture | Capture (he takes a piece) | `packages/app/src/characters/gardener-lines.ts:14` | 3 | Yes |
| gardener | GARDENER_LINES | hurt | Hurt (you take one of his) | `packages/app/src/characters/gardener-lines.ts:14` | 3 | Yes |
| gardener | GARDENER_LINES | strike | Strike | `packages/app/src/characters/gardener-lines.ts:14` | 2 | Yes |
| gardener | GARDENER_LINES | thinking | Thinking | `packages/app/src/characters/gardener-lines.ts:14` | 2 | Yes |
| gardener | GARDENER_LINES | check | Check | `packages/app/src/characters/gardener-lines.ts:14` | 2 | Yes |
| gardener | GARDENER_LINES | smug | Smug (he is ahead) | `packages/app/src/characters/gardener-lines.ts:14` | 2 | Yes |
| gardener | GARDENER_LINES | rattled | Rattled (he is behind) | `packages/app/src/characters/gardener-lines.ts:14` | 2 | Yes |
| gardener | GARDENER_LINES | ultimateWarn | Ultimate warning | `packages/app/src/characters/gardener-lines.ts:14` | 2 | Yes |
| gardener | GARDENER_LINES | ultimate | Ultimate announce | `packages/app/src/characters/gardener-lines.ts:14` | 3 | Yes |
| gardener | GARDENER_LINES | cheer | Cheer | `packages/app/src/characters/gardener-lines.ts:14` | 2 | Yes |
| gardener | GARDENER_LINES | bigCheer | Big cheer | `packages/app/src/characters/gardener-lines.ts:14` | 2 | Yes |
| gardener | GARDENER_LINES | shrug | Shrug | `packages/app/src/characters/gardener-lines.ts:14` | 2 | Yes |
| gardener | GARDENER_LINES | ownEaten | His piece eaten | `packages/app/src/characters/gardener-lines.ts:14` | 2 | Yes |
| gardener | GARDENER_LINES | victory | Win (he wins the battle) | `packages/app/src/characters/gardener-lines.ts:14` | 2 | Yes |
| gardener | GARDENER_LINES | defeat | Loss (he loses the battle) | `packages/app/src/characters/gardener-lines.ts:14` | 2 | Yes |
| gardener | GARDENER_LINES | kingAttack | Attacks the God King's piece | `packages/app/src/characters/gardener-lines.ts:14` | 3 | Yes |
| gingerbread | GINGER_LINES | entrance | Entrance (battle begins) | `packages/app/src/characters/gingerbread.ts:781` | 3 | No, in a visit (said memory) |
| gingerbread | GINGER_LINES | move | Own move | `packages/app/src/characters/gingerbread.ts:781` | 4 | Yes |
| gingerbread | GINGER_LINES | capture | Capture (he takes a piece) | `packages/app/src/characters/gingerbread.ts:781` | 4 | Yes |
| gingerbread | GINGER_LINES | check | Check | `packages/app/src/characters/gingerbread.ts:781` | 3 | Yes |
| gingerbread | GINGER_LINES | hurt | Hurt (you take one of his) | `packages/app/src/characters/gingerbread.ts:781` | 3 | Yes |
| gingerbread | GINGER_LINES | thinking | Thinking | `packages/app/src/characters/gingerbread.ts:781` | 3 | Yes |
| gingerbread | GINGER_LINES | smug | Smug (he is ahead) | `packages/app/src/characters/gingerbread.ts:781` | 3 | Yes |
| gingerbread | GINGER_LINES | rattled | Rattled (he is behind) | `packages/app/src/characters/gingerbread.ts:781` | 3 | Yes |
| gingerbread | GINGER_LINES | defeat | Loss (he loses the battle) | `packages/app/src/characters/gingerbread.ts:781` | 3 | Yes |
| gingerbread | GINGER_LINES | victory | Win (he wins the battle) | `packages/app/src/characters/gingerbread.ts:781` | 3 | Yes |
| gingerbread | GINGER_LINES | strike | Strike | `packages/app/src/characters/gingerbread.ts:781` | 2 | Yes |
| gingerbread | GINGER_LINES | power | Power announce | `packages/app/src/characters/gingerbread.ts:781` | 4 | Yes |
| gingerbread | GINGER_LINES | ultimateWarn | Ultimate warning | `packages/app/src/characters/gingerbread.ts:781` | 4 | Yes |
| gingerbread | GINGER_LINES | ultimate | Ultimate announce | `packages/app/src/characters/gingerbread.ts:781` | 3 | Yes |
| gingerbread | GINGER_LINES | kingAttack | Attacks the God King's piece | `packages/app/src/characters/gingerbread.ts:781` | 3 | Yes |
| gingerbread | GINGER_LINES | ultimateHit | Ultimate lands | `packages/app/src/characters/gingerbread.ts:781` | 4 | Yes |
| gingerbread | GINGER_LINES | superFreeze | Super freeze | `packages/app/src/characters/gingerbread.ts:781` | 4 | Yes |
| grex | GREX_LINES | entrance | Entrance (battle begins) | `packages/app/src/characters/grex.ts:1161` | 4 | No, in a visit (said memory) |
| grex | GREX_LINES | move | Own move | `packages/app/src/characters/grex.ts:1161` | 4 | Yes |
| grex | GREX_LINES | capture | Capture (he takes a piece) | `packages/app/src/characters/grex.ts:1161` | 4 | Yes |
| grex | GREX_LINES | check | Check | `packages/app/src/characters/grex.ts:1161` | 4 | Yes |
| grex | GREX_LINES | hurt | Hurt (you take one of his) | `packages/app/src/characters/grex.ts:1161` | 4 | Yes |
| grex | GREX_LINES | thinking | Thinking | `packages/app/src/characters/grex.ts:1161` | 3 | Yes |
| grex | GREX_LINES | smug | Smug (he is ahead) | `packages/app/src/characters/grex.ts:1161` | 4 | Yes |
| grex | GREX_LINES | rattled | Rattled (he is behind) | `packages/app/src/characters/grex.ts:1161` | 3 | Yes |
| grex | GREX_LINES | defeat | Loss (he loses the battle) | `packages/app/src/characters/grex.ts:1161` | 3 | Yes |
| grex | GREX_LINES | victory | Win (he wins the battle) | `packages/app/src/characters/grex.ts:1161` | 4 | Yes |
| grex | GREX_LINES | strike | Strike | `packages/app/src/characters/grex.ts:1161` | 2 | Yes |
| grex | GREX_LINES | power | Power announce | `packages/app/src/characters/grex.ts:1161` | 5 | Yes |
| grex | GREX_LINES | powerHit | Power lands | `packages/app/src/characters/grex.ts:1161` | 4 | Yes |
| grex | GREX_LINES | ultimateWarn | Ultimate warning | `packages/app/src/characters/grex.ts:1161` | 4 | Yes |
| grex | GREX_LINES | ultimate | Ultimate announce | `packages/app/src/characters/grex.ts:1161` | 3 | Yes |
| grex | GREX_LINES | ultimateHit | Ultimate lands | `packages/app/src/characters/grex.ts:1161` | 4 | Yes |
| grex | GREX_LINES | kingAttack | Attacks the God King's piece | `packages/app/src/characters/grex.ts:1161` | 3 | Yes |
| hollow | HOLLOW_LINES | entrance | Entrance (battle begins) | `packages/app/src/characters/hollow.ts:1208` | 4 | No, in a visit (said memory) |
| hollow | HOLLOW_LINES | move | Own move | `packages/app/src/characters/hollow.ts:1208` | 4 | Yes |
| hollow | HOLLOW_LINES | capture | Capture (he takes a piece) | `packages/app/src/characters/hollow.ts:1208` | 4 | Yes |
| hollow | HOLLOW_LINES | check | Check | `packages/app/src/characters/hollow.ts:1208` | 3 | Yes |
| hollow | HOLLOW_LINES | hurt | Hurt (you take one of his) | `packages/app/src/characters/hollow.ts:1208` | 3 | Yes |
| hollow | HOLLOW_LINES | thinking | Thinking | `packages/app/src/characters/hollow.ts:1208` | 3 | Yes |
| hollow | HOLLOW_LINES | smug | Smug (he is ahead) | `packages/app/src/characters/hollow.ts:1208` | 3 | Yes |
| hollow | HOLLOW_LINES | rattled | Rattled (he is behind) | `packages/app/src/characters/hollow.ts:1208` | 3 | Yes |
| hollow | HOLLOW_LINES | defeat | Loss (he loses the battle) | `packages/app/src/characters/hollow.ts:1208` | 3 | Yes |
| hollow | HOLLOW_LINES | victory | Win (he wins the battle) | `packages/app/src/characters/hollow.ts:1208` | 3 | Yes |
| hollow | HOLLOW_LINES | strike | Strike | `packages/app/src/characters/hollow.ts:1208` | 2 | Yes |
| hollow | HOLLOW_LINES | darkFirst | First cover of the dark | `packages/app/src/characters/hollow.ts:1208` | 1 | Yes |
| hollow | HOLLOW_LINES | power | Power announce | `packages/app/src/characters/hollow.ts:1208` | 5 | Yes |
| hollow | HOLLOW_LINES | claim | Claims the dark side | `packages/app/src/characters/hollow.ts:1208` | 3 | Yes |
| hollow | HOLLOW_LINES | ultimateWarn | Ultimate warning | `packages/app/src/characters/hollow.ts:1208` | 2 | Yes |
| hollow | HOLLOW_LINES | ultimate | Ultimate announce | `packages/app/src/characters/hollow.ts:1208` | 3 | Yes |
| hollow | HOLLOW_LINES | found | Finds a piece | `packages/app/src/characters/hollow.ts:1208` | 3 | Yes |
| hollow | HOLLOW_LINES | missed | Misses a piece | `packages/app/src/characters/hollow.ts:1208` | 3 | Yes |
| hollow | HOLLOW_LINES | lightsBack | Lights come back | `packages/app/src/characters/hollow.ts:1208` | 3 | Yes |
| hollow | HOLLOW_LINES | lightsHeld | Lights: the crowd held | `packages/app/src/characters/hollow.ts:1208` | 3 | Yes |
| hollow | HOLLOW_LINES | lightsFailed | Lights: he moves twice | `packages/app/src/characters/hollow.ts:1208` | 3 | Yes |
| hollow | HOLLOW_LINES | kingAttack | Attacks the God King's piece | `packages/app/src/characters/hollow.ts:1208` | 3 | Yes |
| hollow | HOLLOW_LINES | misplay | Taunt on a misplay | `packages/app/src/characters/hollow.ts:1208` | 8 | Yes |
| hopper | HOPPER_LINES | entrance | Entrance (battle begins) | `packages/app/src/characters/hopper.ts:1130` | 3 | No, in a visit (said memory) |
| hopper | HOPPER_LINES | move | Own move | `packages/app/src/characters/hopper.ts:1130` | 4 | Yes |
| hopper | HOPPER_LINES | capture | Capture (he takes a piece) | `packages/app/src/characters/hopper.ts:1130` | 3 | Yes |
| hopper | HOPPER_LINES | hurt | Hurt (you take one of his) | `packages/app/src/characters/hopper.ts:1130` | 3 | Yes |
| hopper | HOPPER_LINES | strike | Strike | `packages/app/src/characters/hopper.ts:1130` | 2 | Yes |
| hopper | HOPPER_LINES | power | Power announce | `packages/app/src/characters/hopper.ts:1130` | 5 | Yes |
| hopper | HOPPER_LINES | thinking | Thinking | `packages/app/src/characters/hopper.ts:1130` | 2 | Yes |
| hopper | HOPPER_LINES | check | Check | `packages/app/src/characters/hopper.ts:1130` | 2 | Yes |
| hopper | HOPPER_LINES | smug | Smug (he is ahead) | `packages/app/src/characters/hopper.ts:1130` | 2 | Yes |
| hopper | HOPPER_LINES | rattled | Rattled (he is behind) | `packages/app/src/characters/hopper.ts:1130` | 2 | Yes |
| hopper | HOPPER_LINES | victory | Win (he wins the battle) | `packages/app/src/characters/hopper.ts:1130` | 2 | Yes |
| hopper | HOPPER_LINES | defeat | Loss (he loses the battle) | `packages/app/src/characters/hopper.ts:1130` | 2 | Yes |
| hopper | HOPPER_LINES | ultimateWarn | Ultimate warning | `packages/app/src/characters/hopper.ts:1130` | 2 | Yes |
| hopper | HOPPER_LINES | ultimate | Ultimate announce | `packages/app/src/characters/hopper.ts:1130` | 3 | Yes |
| hopper | HOPPER_LINES | carrotHis | Carrot (his) | `packages/app/src/characters/hopper.ts:1130` | 4 | Yes |
| hopper | HOPPER_LINES | carrotYours | Carrot (yours) | `packages/app/src/characters/hopper.ts:1130` | 4 | Yes |
| hopper | HOPPER_LINES | spinBig | Spin (big) | `packages/app/src/characters/hopper.ts:1130` | 2 | Yes |
| hopper | HOPPER_LINES | spinSmall | Spin (small) | `packages/app/src/characters/hopper.ts:1130` | 2 | Yes |
| hopper | HOPPER_LINES | spinEmpty | Spin (empty) | `packages/app/src/characters/hopper.ts:1130` | 3 | Yes |
| hopper | HOPPER_LINES | carrotsAll | All carrots | `packages/app/src/characters/hopper.ts:1130` | 2 | Yes |
| hopper | HOPPER_LINES | pawnBounce | Pawn bounce | `packages/app/src/characters/hopper.ts:1130` | 3 | Yes |
| hopper | HOPPER_LINES | turfHop | Turf hop | `packages/app/src/characters/hopper.ts:1130` | 3 | Yes |
| hopper | HOPPER_LINES | doubleHop | Double hop | `packages/app/src/characters/hopper.ts:1130` | 3 | Yes |
| hopper | HOPPER_LINES | kingAttack | Attacks the God King's piece | `packages/app/src/characters/hopper.ts:1130` | 3 | Yes |
| moo | MOO_LINES | entrance | Entrance (battle begins) | `packages/app/src/characters/moo.ts:1556` | 3 | No, in a visit (said memory) |
| moo | MOO_LINES | move | Own move | `packages/app/src/characters/moo.ts:1556` | 4 | Yes |
| moo | MOO_LINES | capture | Capture (he takes a piece) | `packages/app/src/characters/moo.ts:1556` | 3 | Yes |
| moo | MOO_LINES | hurt | Hurt (you take one of his) | `packages/app/src/characters/moo.ts:1556` | 3 | Yes |
| moo | MOO_LINES | strike | Strike | `packages/app/src/characters/moo.ts:1556` | 2 | Yes |
| moo | MOO_LINES | power | Power announce | `packages/app/src/characters/moo.ts:1556` | 3 | Yes |
| moo | MOO_LINES | wax | Wax | `packages/app/src/characters/moo.ts:1556` | 3 | Yes |
| moo | MOO_LINES | thinking | Thinking | `packages/app/src/characters/moo.ts:1556` | 2 | Yes |
| moo | MOO_LINES | check | Check | `packages/app/src/characters/moo.ts:1556` | 2 | Yes |
| moo | MOO_LINES | smug | Smug (he is ahead) | `packages/app/src/characters/moo.ts:1556` | 2 | Yes |
| moo | MOO_LINES | rattled | Rattled (he is behind) | `packages/app/src/characters/moo.ts:1556` | 2 | Yes |
| moo | MOO_LINES | victory | Win (he wins the battle) | `packages/app/src/characters/moo.ts:1556` | 2 | Yes |
| moo | MOO_LINES | defeat | Loss (he loses the battle) | `packages/app/src/characters/moo.ts:1556` | 2 | Yes |
| moo | MOO_LINES | ultimateWarn | Ultimate warning | `packages/app/src/characters/moo.ts:1556` | 2 | Yes |
| moo | MOO_LINES | ultimate | Ultimate announce | `packages/app/src/characters/moo.ts:1556` | 2 | Yes |
| moo | MOO_LINES | flurry | Flurry | `packages/app/src/characters/moo.ts:1556` | 2 | Yes |
| moo | MOO_LINES | dazed | Dazed | `packages/app/src/characters/moo.ts:1556` | 2 | Yes |
| moo | MOO_LINES | kingAttack | Attacks the God King's piece | `packages/app/src/characters/moo.ts:1556` | 3 | Yes |
| pig | PIG_LINES | entrance | Entrance (battle begins) | `packages/app/src/characters/pig.ts:1019` | 3 | No, in a visit (said memory) |
| pig | PIG_LINES | pull | Pull | `packages/app/src/characters/pig.ts:1019` | 2 | Yes |
| pig | PIG_LINES | move | Own move | `packages/app/src/characters/pig.ts:1019` | 3 | Yes |
| pig | PIG_LINES | capture | Capture (he takes a piece) | `packages/app/src/characters/pig.ts:1019` | 3 | Yes |
| pig | PIG_LINES | check | Check | `packages/app/src/characters/pig.ts:1019` | 3 | Yes |
| pig | PIG_LINES | hurt | Hurt (you take one of his) | `packages/app/src/characters/pig.ts:1019` | 3 | Yes |
| pig | PIG_LINES | thinking | Thinking | `packages/app/src/characters/pig.ts:1019` | 3 | Yes |
| pig | PIG_LINES | smug | Smug (he is ahead) | `packages/app/src/characters/pig.ts:1019` | 3 | Yes |
| pig | PIG_LINES | rattled | Rattled (he is behind) | `packages/app/src/characters/pig.ts:1019` | 3 | Yes |
| pig | PIG_LINES | defeat | Loss (he loses the battle) | `packages/app/src/characters/pig.ts:1019` | 3 | Yes |
| pig | PIG_LINES | victory | Win (he wins the battle) | `packages/app/src/characters/pig.ts:1019` | 3 | Yes |
| pig | PIG_LINES | strike | Strike | `packages/app/src/characters/pig.ts:1019` | 3 | Yes |
| pig | PIG_LINES | power | Power announce | `packages/app/src/characters/pig.ts:1019` | 3 | Yes |
| pig | PIG_LINES | tug | Tug | `packages/app/src/characters/pig.ts:1019` | 3 | Yes |
| pig | PIG_LINES | ready | Ready | `packages/app/src/characters/pig.ts:1019` | 1 | Yes |
| pig | PIG_LINES | ultimate | Ultimate announce | `packages/app/src/characters/pig.ts:1019` | 2 | Yes |
| pig | PIG_LINES | kingAttack | Attacks the God King's piece | `packages/app/src/characters/pig.ts:1019` | 3 | Yes |
| recluse | RECLUSE_LINES | intro | Intro | `packages/app/src/characters/recluse-lines.ts:19` | 3 | Yes |
| recluse | RECLUSE_LINES | introE4 | Intro (1. e4 line) | `packages/app/src/characters/recluse-lines.ts:19` | one string | n/a |
| recluse | RECLUSE_LINES | bullet | Bullet | `packages/app/src/characters/recluse-lines.ts:19` | 3 | Yes |
| recluse | RECLUSE_LINES | bulletPlus | Bullet (extra) | `packages/app/src/characters/recluse-lines.ts:19` | 3 | Yes |
| recluse | RECLUSE_LINES | mock | Mock | `packages/app/src/characters/recluse-lines.ts:19` | 4 | No (rotates through the list) |
| recluse | RECLUSE_LINES | rattled | Rattled (he is behind) | `packages/app/src/characters/recluse-lines.ts:19` | 2 | Yes |
| recluse | RECLUSE_LINES | victory | Win (he wins the battle) | `packages/app/src/characters/recluse-lines.ts:19` | 3 | Yes |
| recluse | RECLUSE_LINES | fall | Fall | `packages/app/src/characters/recluse-lines.ts:19` | 3 | Yes |
| recluse | RECLUSE_LINES | chantSay | Chant | `packages/app/src/characters/recluse-lines.ts:19` | 4 | Yes |
| recluse | RECLUSE_LINES | phase2 | Phase 2 | `packages/app/src/characters/recluse-lines.ts:19` | 3 | Yes |
| recluse | RECLUSE_LINES | boardWon | Board won | `packages/app/src/characters/recluse-lines.ts:19` | 2 | No (rotates through the list) |
| recluse | RECLUSE_LINES | boardLost | Board lost | `packages/app/src/characters/recluse-lines.ts:19` | 3 | No (rotates through the list) |
| recluse | RECLUSE_LINES | slash | Slash | `packages/app/src/characters/recluse-lines.ts:19` | nested | n/a |
| recluse | RECLUSE_LINES | taunt | Taunt | `packages/app/src/characters/recluse-lines.ts:19` | 6 | Yes |
| recluse | RECLUSE_LINES | hard | Hard | `packages/app/src/characters/recluse-lines.ts:19` | 2 | Yes |
| recluse | RECLUSE_LINES | last | Last stand | `packages/app/src/characters/recluse-lines.ts:19` | 2 | Yes |
| recluse | RECLUSE_LINES | talk | Talk | `packages/app/src/characters/recluse-lines.ts:19` | nested | n/a |
| recluse | RECLUSE_LINES | 1 | Form 1 | `packages/app/src/characters/recluse-lines.ts:19` | nested | n/a |
| recluse | RECLUSE_LINES | early | Early game | `packages/app/src/characters/recluse-lines.ts:19` | 5 | Yes |
| recluse | RECLUSE_LINES | middle | Middle game | `packages/app/src/characters/recluse-lines.ts:19` | 8 | Yes |
| recluse | RECLUSE_LINES | late | Late game | `packages/app/src/characters/recluse-lines.ts:19` | 7 | Yes |
| recluse | RECLUSE_LINES | 2 | Form 2 | `packages/app/src/characters/recluse-lines.ts:19` | nested | n/a |
| recluse | RECLUSE_LINES | early | Early game | `packages/app/src/characters/recluse-lines.ts:19` | 3 | Yes |
| recluse | RECLUSE_LINES | middle | Middle game | `packages/app/src/characters/recluse-lines.ts:19` | 3 | Yes |
| recluse | RECLUSE_LINES | late | Late game | `packages/app/src/characters/recluse-lines.ts:19` | 7 | Yes |
| recluse | RECLUSE_LINES | engine | Engine | `packages/app/src/characters/recluse-lines.ts:19` | 5 | Yes |
| recluse | RECLUSE_LINES | beaten2 | Beaten (second form) | `packages/app/src/characters/recluse-lines.ts:19` | 2 | Yes |
| recluse | RECLUSE_CHILD_LINES | intro | Intro | `packages/app/src/characters/recluse-lines.ts:165` | 3 | Yes |
| recluse | RECLUSE_CHILD_LINES | capture | Capture (he takes a piece) | `packages/app/src/characters/recluse-lines.ts:165` | 3 | Yes |
| recluse | RECLUSE_CHILD_LINES | hurt | Hurt (you take one of his) | `packages/app/src/characters/recluse-lines.ts:165` | 3 | Yes |
| recluse | RECLUSE_CHILD_LINES | check | Check | `packages/app/src/characters/recluse-lines.ts:165` | 2 | Yes |
| recluse | RECLUSE_CHILD_LINES | rattled | Rattled (he is behind) | `packages/app/src/characters/recluse-lines.ts:165` | 2 | Yes |
| recluse | RECLUSE_CHILD_LINES | smug | Smug (he is ahead) | `packages/app/src/characters/recluse-lines.ts:165` | 2 | Yes |
| recluse | RECLUSE_CHILD_LINES | victory | Win (he wins the battle) | `packages/app/src/characters/recluse-lines.ts:165` | 2 | Yes |
| recluse | RECLUSE_CHILD_LINES | levelUp | Level up | `packages/app/src/characters/recluse-lines.ts:165` | 3 | Yes |
| recluse | RECLUSE_CHILD_LINES | grow | Grow | `packages/app/src/characters/recluse-lines.ts:165` | 6 | Yes |
| recluse | RECLUSE_CHILD_LINES | beaten | Beaten | `packages/app/src/characters/recluse-lines.ts:165` | 3 | Yes |
| recluse | RECLUSE_CUTSCENE_LINES | (list) | (list) | `packages/app/src/characters/recluse-lines.ts:222` | 25 | see note |
| sawyer | SAWYER_LINES | entrance | Entrance (battle begins) | `packages/app/src/characters/sawyer.ts:711` | 3 | No, in a visit (said memory) |
| sawyer | SAWYER_LINES | split | Split pawn | `packages/app/src/characters/sawyer.ts:711` | 3 | Yes |
| sawyer | SAWYER_LINES | sawSwap | Saw swap | `packages/app/src/characters/sawyer.ts:711` | 4 | Yes |
| sawyer | SAWYER_LINES | move | Own move | `packages/app/src/characters/sawyer.ts:711` | 3 | Yes |
| sawyer | SAWYER_LINES | capture | Capture (he takes a piece) | `packages/app/src/characters/sawyer.ts:711` | 3 | Yes |
| sawyer | SAWYER_LINES | check | Check | `packages/app/src/characters/sawyer.ts:711` | 3 | Yes |
| sawyer | SAWYER_LINES | hurt | Hurt (you take one of his) | `packages/app/src/characters/sawyer.ts:711` | 3 | Yes |
| sawyer | SAWYER_LINES | thinking | Thinking | `packages/app/src/characters/sawyer.ts:711` | 3 | Yes |
| sawyer | SAWYER_LINES | smug | Smug (he is ahead) | `packages/app/src/characters/sawyer.ts:711` | 3 | Yes |
| sawyer | SAWYER_LINES | rattled | Rattled (he is behind) | `packages/app/src/characters/sawyer.ts:711` | 3 | Yes |
| sawyer | SAWYER_LINES | defeat | Loss (he loses the battle) | `packages/app/src/characters/sawyer.ts:711` | 3 | Yes |
| sawyer | SAWYER_LINES | victory | Win (he wins the battle) | `packages/app/src/characters/sawyer.ts:711` | 3 | Yes |
| sawyer | SAWYER_LINES | strike | Strike | `packages/app/src/characters/sawyer.ts:711` | 3 | Yes |
| sawyer | SAWYER_LINES | power | Power announce | `packages/app/src/characters/sawyer.ts:711` | 4 | Yes |
| sawyer | SAWYER_LINES | ultimateWarn | Ultimate warning | `packages/app/src/characters/sawyer.ts:711` | 3 | Yes |
| sawyer | SAWYER_LINES | ultimate | Ultimate announce | `packages/app/src/characters/sawyer.ts:711` | 3 | Yes |
| sawyer | SAWYER_LINES | kingAttack | Attacks the God King's piece | `packages/app/src/characters/sawyer.ts:711` | 3 | Yes |
| smudgy | SMUDGY_LINES | entrance | Entrance (battle begins) | `packages/app/src/characters/smudgy.ts:1290` | 3 | No, in a visit (said memory) |
| smudgy | SMUDGY_LINES | move | Own move | `packages/app/src/characters/smudgy.ts:1290` | 4 | Yes |
| smudgy | SMUDGY_LINES | capture | Capture (he takes a piece) | `packages/app/src/characters/smudgy.ts:1290` | 3 | Yes |
| smudgy | SMUDGY_LINES | hurt | Hurt (you take one of his) | `packages/app/src/characters/smudgy.ts:1290` | 3 | Yes |
| smudgy | SMUDGY_LINES | strike | Strike | `packages/app/src/characters/smudgy.ts:1290` | 2 | Yes |
| smudgy | SMUDGY_LINES | power | Power announce | `packages/app/src/characters/smudgy.ts:1290` | 3 | Yes |
| smudgy | SMUDGY_LINES | camoStrike | Camo strike | `packages/app/src/characters/smudgy.ts:1290` | 2 | Yes |
| smudgy | SMUDGY_LINES | rookTaken | Rook taken | `packages/app/src/characters/smudgy.ts:1290` | 2 | Yes |
| smudgy | SMUDGY_LINES | thinking | Thinking | `packages/app/src/characters/smudgy.ts:1290` | 2 | Yes |
| smudgy | SMUDGY_LINES | check | Check | `packages/app/src/characters/smudgy.ts:1290` | 2 | Yes |
| smudgy | SMUDGY_LINES | smug | Smug (he is ahead) | `packages/app/src/characters/smudgy.ts:1290` | 2 | Yes |
| smudgy | SMUDGY_LINES | rattled | Rattled (he is behind) | `packages/app/src/characters/smudgy.ts:1290` | 2 | Yes |
| smudgy | SMUDGY_LINES | victory | Win (he wins the battle) | `packages/app/src/characters/smudgy.ts:1290` | 2 | Yes |
| smudgy | SMUDGY_LINES | defeat | Loss (he loses the battle) | `packages/app/src/characters/smudgy.ts:1290` | 2 | Yes |
| smudgy | SMUDGY_LINES | ultimateWarn | Ultimate warning | `packages/app/src/characters/smudgy.ts:1290` | 2 | Yes |
| smudgy | SMUDGY_LINES | ultimate | Ultimate announce | `packages/app/src/characters/smudgy.ts:1290` | 3 | Yes |
| smudgy | SMUDGY_LINES | kingAttack | Attacks the God King's piece | `packages/app/src/characters/smudgy.ts:1290` | 3 | Yes |
| stranger | STRANGER_LINES | entrance | Entrance (battle begins) | `packages/app/src/characters/stranger-lines.ts:12` | 3 | No, in a visit (said memory) |
| stranger | STRANGER_LINES | move | Own move | `packages/app/src/characters/stranger-lines.ts:12` | 3 | Yes |
| stranger | STRANGER_LINES | capture | Capture (he takes a piece) | `packages/app/src/characters/stranger-lines.ts:12` | 3 | Yes |
| stranger | STRANGER_LINES | hurt | Hurt (you take one of his) | `packages/app/src/characters/stranger-lines.ts:12` | 2 | Yes |
| stranger | STRANGER_LINES | strike | Strike | `packages/app/src/characters/stranger-lines.ts:12` | 3 | Yes |
| stranger | STRANGER_LINES | thinking | Thinking | `packages/app/src/characters/stranger-lines.ts:12` | 3 | Yes |
| stranger | STRANGER_LINES | check | Check | `packages/app/src/characters/stranger-lines.ts:12` | 2 | Yes |
| stranger | STRANGER_LINES | smug | Smug (he is ahead) | `packages/app/src/characters/stranger-lines.ts:12` | 2 | Yes |
| stranger | STRANGER_LINES | rattled | Rattled (he is behind) | `packages/app/src/characters/stranger-lines.ts:12` | 2 | Yes |
| stranger | STRANGER_LINES | power | Power announce | `packages/app/src/characters/stranger-lines.ts:12` | 2 | Yes |
| stranger | STRANGER_LINES | powerHit | Power lands | `packages/app/src/characters/stranger-lines.ts:12` | 2 | Yes |
| stranger | STRANGER_LINES | ultimateWarn | Ultimate warning | `packages/app/src/characters/stranger-lines.ts:12` | 3 | Yes |
| stranger | STRANGER_LINES | ultimate | Ultimate announce | `packages/app/src/characters/stranger-lines.ts:12` | 3 | Yes |
| stranger | STRANGER_LINES | victory | Win (he wins the battle) | `packages/app/src/characters/stranger-lines.ts:12` | 3 | Yes |
| stranger | STRANGER_LINES | defeat | Loss (he loses the battle) | `packages/app/src/characters/stranger-lines.ts:12` | 2 | Yes |
| stranger | STRANGER_WELL_LINES | (list) | (list) | `packages/app/src/characters/stranger-lines.ts:34` | 2 | see note |
| stranger | STRANGER_FLOOR_LINES | (list) | (list) | `packages/app/src/characters/stranger-lines.ts:51` | 10 | see note |
| stranger | STRANGER_FAREWELL_LINES | (list) | (list) | `packages/app/src/characters/stranger-lines.ts:65` | 10 | see note |
| tiger | TIGER_LINES | entrance | Entrance (battle begins) | `packages/app/src/characters/tiger-lines.ts:14` | 3 | No, in a visit (said memory) |
| tiger | TIGER_LINES | place | Place | `packages/app/src/characters/tiger-lines.ts:14` | 3 | Yes |
| tiger | TIGER_LINES | move | Own move | `packages/app/src/characters/tiger-lines.ts:14` | 4 | Yes |
| tiger | TIGER_LINES | capture | Capture (he takes a piece) | `packages/app/src/characters/tiger-lines.ts:14` | 3 | Yes |
| tiger | TIGER_LINES | hurt | Hurt (you take one of his) | `packages/app/src/characters/tiger-lines.ts:14` | 3 | Yes |
| tiger | TIGER_LINES | strike | Strike | `packages/app/src/characters/tiger-lines.ts:14` | 2 | Yes |
| tiger | TIGER_LINES | thinking | Thinking | `packages/app/src/characters/tiger-lines.ts:14` | 2 | Yes |
| tiger | TIGER_LINES | check | Check | `packages/app/src/characters/tiger-lines.ts:14` | 2 | Yes |
| tiger | TIGER_LINES | smug | Smug (he is ahead) | `packages/app/src/characters/tiger-lines.ts:14` | 2 | Yes |
| tiger | TIGER_LINES | rattled | Rattled (he is behind) | `packages/app/src/characters/tiger-lines.ts:14` | 2 | Yes |
| tiger | TIGER_LINES | ultimateWarn | Ultimate warning | `packages/app/src/characters/tiger-lines.ts:14` | 2 | Yes |
| tiger | TIGER_LINES | ultimate | Ultimate announce | `packages/app/src/characters/tiger-lines.ts:14` | 3 | Yes |
| tiger | TIGER_LINES | cheer | Cheer | `packages/app/src/characters/tiger-lines.ts:14` | 3 | Yes |
| tiger | TIGER_LINES | bigCheer | Big cheer | `packages/app/src/characters/tiger-lines.ts:14` | 2 | Yes |
| tiger | TIGER_LINES | wince | Wince | `packages/app/src/characters/tiger-lines.ts:14` | 3 | Yes |
| tiger | TIGER_LINES | victory | Win (he wins the battle) | `packages/app/src/characters/tiger-lines.ts:14` | 2 | Yes |
| tiger | TIGER_LINES | defeat | Loss (he loses the battle) | `packages/app/src/characters/tiger-lines.ts:14` | 2 | Yes |
| tiger | TIGER_LINES | kingAttack | Attacks the God King's piece | `packages/app/src/characters/tiger-lines.ts:14` | 3 | Yes |
| timber | TIMBER_LINES | entrance | Entrance (battle begins) | `packages/app/src/characters/timber-lines.ts:11` | 3 | No, in a visit (said memory) |
| timber | TIMBER_LINES | move | Own move | `packages/app/src/characters/timber-lines.ts:11` | 3 | Yes |
| timber | TIMBER_LINES | capture | Capture (he takes a piece) | `packages/app/src/characters/timber-lines.ts:11` | 3 | Yes |
| timber | TIMBER_LINES | hurt | Hurt (you take one of his) | `packages/app/src/characters/timber-lines.ts:11` | 3 | Yes |
| timber | TIMBER_LINES | strike | Strike | `packages/app/src/characters/timber-lines.ts:11` | 2 | Yes |
| timber | TIMBER_LINES | thinking | Thinking | `packages/app/src/characters/timber-lines.ts:11` | 2 | Yes |
| timber | TIMBER_LINES | check | Check | `packages/app/src/characters/timber-lines.ts:11` | 2 | Yes |
| timber | TIMBER_LINES | smug | Smug (he is ahead) | `packages/app/src/characters/timber-lines.ts:11` | 2 | Yes |
| timber | TIMBER_LINES | rattled | Rattled (he is behind) | `packages/app/src/characters/timber-lines.ts:11` | 2 | Yes |
| timber | TIMBER_LINES | power | Power announce | `packages/app/src/characters/timber-lines.ts:11` | 3 | Yes |
| timber | TIMBER_LINES | cheer | Cheer | `packages/app/src/characters/timber-lines.ts:11` | 2 | Yes |
| timber | TIMBER_LINES | bigCheer | Big cheer | `packages/app/src/characters/timber-lines.ts:11` | 2 | Yes |
| timber | TIMBER_LINES | ultimateWarn | Ultimate warning | `packages/app/src/characters/timber-lines.ts:11` | 2 | Yes |
| timber | TIMBER_LINES | ultimate | Ultimate announce | `packages/app/src/characters/timber-lines.ts:11` | 3 | Yes |
| timber | TIMBER_LINES | gnawNone | Gnaws (no square) | `packages/app/src/characters/timber-lines.ts:11` | 2 | Yes |
| timber | TIMBER_LINES | victory | Win (he wins the battle) | `packages/app/src/characters/timber-lines.ts:11` | 2 | Yes |
| timber | TIMBER_LINES | defeat | Loss (he loses the battle) | `packages/app/src/characters/timber-lines.ts:11` | 2 | Yes |
| zebra | ZEBRA_LINES | entrance | Entrance (battle begins) | `packages/app/src/characters/zebra-lines.ts:15` | 3 | No, in a visit (said memory) |
| zebra | ZEBRA_LINES | move | Own move | `packages/app/src/characters/zebra-lines.ts:15` | 3 | Yes |
| zebra | ZEBRA_LINES | capture | Capture (he takes a piece) | `packages/app/src/characters/zebra-lines.ts:15` | 3 | Yes |
| zebra | ZEBRA_LINES | hurt | Hurt (you take one of his) | `packages/app/src/characters/zebra-lines.ts:15` | 3 | Yes |
| zebra | ZEBRA_LINES | strike | Strike | `packages/app/src/characters/zebra-lines.ts:15` | 2 | Yes |
| zebra | ZEBRA_LINES | thinking | Thinking | `packages/app/src/characters/zebra-lines.ts:15` | 2 | Yes |
| zebra | ZEBRA_LINES | check | Check | `packages/app/src/characters/zebra-lines.ts:15` | 2 | Yes |
| zebra | ZEBRA_LINES | smug | Smug (he is ahead) | `packages/app/src/characters/zebra-lines.ts:15` | 2 | Yes |
| zebra | ZEBRA_LINES | rattled | Rattled (he is behind) | `packages/app/src/characters/zebra-lines.ts:15` | 2 | Yes |
| zebra | ZEBRA_LINES | power | Power announce | `packages/app/src/characters/zebra-lines.ts:15` | 3 | Yes |
| zebra | ZEBRA_LINES | cheer | Cheer | `packages/app/src/characters/zebra-lines.ts:15` | 3 | Yes |
| zebra | ZEBRA_LINES | bigCheer | Big cheer | `packages/app/src/characters/zebra-lines.ts:15` | 2 | Yes |
| zebra | ZEBRA_LINES | squashed | Squashed | `packages/app/src/characters/zebra-lines.ts:15` | 3 | Yes |
| zebra | ZEBRA_LINES | ultimateWarn | Ultimate warning | `packages/app/src/characters/zebra-lines.ts:15` | 3 | Yes |
| zebra | ZEBRA_LINES | ultimate | Ultimate announce | `packages/app/src/characters/zebra-lines.ts:15` | 3 | Yes |
| zebra | ZEBRA_LINES | clink | Clink | `packages/app/src/characters/zebra-lines.ts:15` | 3 | Yes |
| zebra | ZEBRA_LINES | victory | Win (he wins the battle) | `packages/app/src/characters/zebra-lines.ts:15` | 2 | Yes |
| zebra | ZEBRA_LINES | defeat | Loss (he loses the battle) | `packages/app/src/characters/zebra-lines.ts:15` | 2 | Yes |
| zebra | OPENING_LINES | (list) | (list) | `packages/app/src/characters/zebra-lines.ts:120` | 66 | see note |
| boingo | FUNHOUSE_LINES | (list) | (list) | `packages/app/src/components/Boingo.tsx:84` | 4 | see note |
| boingo | SPIN_LINES | (list) | (list) | `packages/app/src/components/Boingo.tsx:94` | 3 | see note |
| grex | FIREPROOF_LINES | (list) | (list) | `packages/app/src/components/Grex.tsx:334` | 4 | see note |
| hollow | HOLLOW_BULB_LINES | forced | forced | `packages/app/src/components/Hollow.tsx:82` | one string | n/a |
| dice (item reactions) | REACTION_LINES | frozen | frozen | `packages/app/src/components/dice-lines.ts:14` | 5 | Yes |
| dice (item reactions) | REACTION_LINES | stunned | stunned | `packages/app/src/components/dice-lines.ts:14` | 5 | Yes |
| dice (item reactions) | REACTION_LINES | piece | piece | `packages/app/src/components/dice-lines.ts:14` | 8 | Yes |
| dice (item reactions) | REACTION_LINES | general | general | `packages/app/src/components/dice-lines.ts:14` | 5 | Yes |
| dice (item reactions) | REACTION_LINES | unfair | unfair | `packages/app/src/components/dice-lines.ts:14` | 5 | Yes |
| dice (item reactions) | REACTION_LINES | shrug | Shrug | `packages/app/src/components/dice-lines.ts:14` | 5 | Yes |
| dice (item reactions) | FREEZE_LINES | king | king | `packages/app/src/components/dice-lines.ts:34` | 2 | Yes |
| dice (item reactions) | FREEZE_LINES | boss | boss | `packages/app/src/components/dice-lines.ts:34` | 3 | Yes |
| godKing | KING_LINES | intro | Intro | `packages/app/src/godKing.ts:72` | 24 | Yes |
| godKing | KING_LINES | idle | idle | `packages/app/src/godKing.ts:72` | 5 | Yes |
| godKing | KING_LINES | nudge | nudge | `packages/app/src/godKing.ts:72` | 3 | Yes |
| godKing | KING_LINES | queenDanger | queenDanger | `packages/app/src/godKing.ts:72` | 4 | Yes |
| godKing | KING_LINES | inCheck | inCheck | `packages/app/src/godKing.ts:72` | 2 | Yes |
| godKing | KING_LINES | greatMove | greatMove | `packages/app/src/godKing.ts:72` | 3 | Yes |
| godKing | KING_LINES | goodMove | goodMove | `packages/app/src/godKing.ts:72` | 4 | Yes |
| godKing | KING_LINES | badMove | badMove | `packages/app/src/godKing.ts:72` | 4 | Yes |
| godKing | KING_LINES | crowdCapture | crowdCapture | `packages/app/src/godKing.ts:72` | 3 | Yes |
| godKing | KING_LINES | crowdCheck | crowdCheck | `packages/app/src/godKing.ts:72` | 2 | Yes |
| godKing | KING_LINES | bossCapture | bossCapture | `packages/app/src/godKing.ts:72` | 3 | Yes |
| godKing | KING_LINES | bossBlunder | bossBlunder | `packages/app/src/godKing.ts:72` | 5 | Yes |
| godKing | KING_LINES | staggered | staggered | `packages/app/src/godKing.ts:72` | 2 | Yes |
| godKing | KING_LINES | struck | struck | `packages/app/src/godKing.ts:72` | 2 | Yes |
| godKing | KING_LINES | kingPlays | kingPlays | `packages/app/src/godKing.ts:72` | 2 | Yes |
| godKing | KING_LINES | winning | winning | `packages/app/src/godKing.ts:72` | 2 | Yes |
| godKing | KING_LINES | losing | losing | `packages/app/src/godKing.ts:72` | 2 | Yes |
| godKing | KING_LINES | spent | spent | `packages/app/src/godKing.ts:72` | 2 | Yes |
| godKing | KING_LINES | lastStand | lastStand | `packages/app/src/godKing.ts:72` | 4 | Yes |
| godKing | KING_LINES | lastWords | lastWords | `packages/app/src/godKing.ts:72` | 1 | Yes |
| godKing | KING_LINES | rise | rise | `packages/app/src/godKing.ts:72` | 1 | Yes |
| godKing | KING_LINES | blizzard | blizzard | `packages/app/src/godKing.ts:72` | 4 | Yes |
| godKing | KING_LINES | blizzardKing | blizzardKing | `packages/app/src/godKing.ts:72` | 2 | Yes |
| godKing | KING_LINES | blizzardOne | blizzardOne | `packages/app/src/godKing.ts:72` | 4 | Yes |
| godKing | KING_LINES | thaw | thaw | `packages/app/src/godKing.ts:72` | 3 | Yes |
| godKing | KING_LINES | thawed | thawed | `packages/app/src/godKing.ts:72` | 3 | Yes |
| godKing | KING_LINES | funhouse | funhouse | `packages/app/src/godKing.ts:72` | 3 | Yes |
| godKing | KING_LINES | showdown | showdown | `packages/app/src/godKing.ts:72` | 3 | Yes |
| godKing | KING_LINES | fullMoon | fullMoon | `packages/app/src/godKing.ts:72` | 3 | Yes |
| godKing | KING_LINES | mateThreat | mateThreat | `packages/app/src/godKing.ts:72` | 3 | Yes |
| godKing | KING_LINES | queenLost | queenLost | `packages/app/src/godKing.ts:72` | 3 | Yes |
| godKing | KING_LINES | queenWon | queenWon | `packages/app/src/godKing.ts:72` | 3 | Yes |
| godKing | KING_LINES | fireTile | Fire tile | `packages/app/src/godKing.ts:72` | 4 | Yes |
| godKing | KING_LINES | dough | Dough | `packages/app/src/godKing.ts:72` | 1 | Yes |
| godKing | KING_LINES | shotQueen | shotQueen | `packages/app/src/godKing.ts:72` | 3 | Yes |
| godKing | KING_LINES | shotRook | shotRook | `packages/app/src/godKing.ts:72` | 3 | Yes |
| godKing | KING_LINES | rushAsk | rushAsk | `packages/app/src/godKing.ts:72` | 3 | Yes |
| godKing | KING_LINES | rushWell | rushWell | `packages/app/src/godKing.ts:72` | 3 | Yes |
| godKing | KING_LINES | ballNo | ballNo | `packages/app/src/godKing.ts:72` | 1 | Yes |
| stranger (storm dock words) | STORM_LINES | ice | ice | `packages/app/src/refused.ts:122` | one string | n/a |
| zebra | ZEBRA_GUARD_LINES | (list) | (list) | `packages/app/src/town/shops/zebra-lines.ts:68` | 20 | see note |
| zebra | ZEBRA_BACK_LINES | (list) | (list) | `packages/app/src/town/shops/zebra-lines.ts:84` | 4 | see note |
| zebra | ZEBRA_OUTSIDE_LINES | (list) | (list) | `packages/app/src/town/shops/zebra-lines.ts:89` | 4 | see note |
| hollow (town bubbles) | TOWN_LINES | hollow |  | `packages/app/src/town/world.ts:385` | 3 | Yes |
| stranger | STRANGER_FLOOR_LINES | meeting 1 to 5 | His entrance on his own tower floor (a pair per meeting: 2 lines each) | `packages/app/src/characters/stranger-lines.ts:51` | 10 (5 pairs) | No, the pair plays in order; each meeting uses its own pair |
| stranger | STRANGER_FAREWELL_LINES | meeting 1 to 5 | His farewell in the floor room (a pair per meeting) | `packages/app/src/characters/stranger-lines.ts:65` | 10 (5 pairs) | No, the pair plays in order |
| stranger | STRANGER_WELL_LINES | well | Gravity Well, hands out | `packages/app/src/characters/stranger-lines.ts:34` | 2 | Yes (picked by hash of the moment's key) |
| godKing | KING_LINES | 39 cues (see the object above) | God King speech | `packages/app/src/godKing.ts:72` | 2 to 24 per cue | No: `kingSay` avoids the cue's last line (per cue, not across cues) |

## Not in the table

- **Tower banter** (`characters/tower-banter.ts` `TOWER_BANTER`): what a boss says to or about another boss on a shared floor. About 20 bosses by 20, 2 or 3 lines each, roughly 350 to 400 pairs. Each pair counts as one moment. Its picker was not traced in this step.
- **Clerk** (`CLERK_LINES`, the tower's penguin bellhop): not a boss, so not counted.
- **Zebra's opening** (`OPENING_LINES`, 66 strings): picked by the library's name, not by a moment; each family has its own lines.
- **Boss select's say-at** (`SAY_AT` in boss-select.ts): nested per town spot, not totaled here.
- **Nested counts:** Recluse's forms (`1`, `2`), slash, talk, and the boss-select's per-spot lines.
- **Chance:** `chance` in each kit (`kits.ts`) sets how often a beat speaks at all. Some moments are silent by design, which Step 2 must keep in mind when it adds lines.

## Summary

- Bosses with lines: 20 raid bosses and the Stranger (21 in all; his floor and farewell pairs are included above), plus the God King.
- Moments with exactly one line (can't vary): GOODBYE_LINES (21 bosses, one line each), HOLLOW_BULB_LINES, DASH_TAP_JOKE_LINES, DASH_TAP_BORED_LINES, DASH_HANG_ON's single lines, and others marked "1 (one line)" in the table.
- Moments that can repeat twice running today: every row marked "Yes" (the hash-based picker).
