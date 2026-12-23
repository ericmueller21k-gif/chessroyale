# The Battle Tower's tutorial (part 5), behind the switch

**What changed:** A short tutorial for the Battle Tower: the lobby and the clerk's card, floor 6 played on its real screen (Ginger and Moo & Moon, a Dice Block rolled, a checkmate), its tickets, the seal's shop, then what ends a climb. It is scripted on the device: no climb, ticket, coin, XP or game result is sent or changed. It starts by itself the first time an account that has never climbed walks into the tower, and from the checklist for everyone. Off for players until `TUTORIAL.live`; admins open `/?tutorial=tower`, with `&at=<step>` to start at a step.

**The real result page changed:** the ticket block on a won floor's result page ("TICKETS EARNED") got a wider box (`tickets.css`), so the tutorial's light fits round it. Nothing in it or around it moved. Please have the layout watch look at that page too.

**Player-visible now:** nothing else. The other real screens gained `data-tut` marks only (the tower's bar, item chip, result, desk and shop), and TowerDesk and TowerShop take optional stand-in props whose defaults are today's behavior. The bosses' small talk stays off a scripted floor (`tower-banter.ts`): it covered the lit rage meter, and its lines would have counted as heard in the player's real climb. Real floors keep it.

**Merge order:** none to wait for. The kit, the boss part (#1704) and the champion's save (#1691) are on main, which is merged in here. #1710 (boss tests start at Medium, tests only) is merged in too, so its files show in this diff until it lands.

**New text:** 40 lines, English only (`tutorial/tower/words/en.json`). Translations wait for the English to be settled.

**Lane:** targeted (screens, and one read of `GET /api/tower` at the tower's door once the switch is on).

**Tests, run locally:** typecheck of app, e2e, core, chess and server: no errors. Unit: the tutorials', champions, solo-demo, last-stand and tower-banter tests pass. e2e: `tutorial-tower.spec.ts`, `tutorial-kit.spec.ts` and `tutorial-box.spec.ts`, 34 pass on phone and desktop with no retries, among them this part from start to end by tapping only the glow. That walk also passes on a machine slowed to about 3 frames a second, as CI can be: it taps the glow where it is, the page notes each step as it comes, and it has 300 s (it takes about 40 s on a normal machine). On phone, run before the last merges of main, battle-tower's "Win this match" (nothing shifts through the tickets) passes, and so do 10 of the 11 tests in `battle-tower-shared.spec.ts`. The 11th is `@perf`, which CI leaves out: the bar's slide on a slow phone failed here twice, at 50 ms against a limit of under 50. Measured nine more times each on saved builds, this branch stayed under the limit every time and the boss part alone went over once, so it looks like this machine's noise. CI hasn't run: it starts with this PR.

**Looked at:** six moments at all eight key sizes and 1536 x 730, light and dark, nine full-size stills, five champions in the light, and a phone video: `stills/tutorial-tower`. They were taken before the last merges of main; since then Moo & Moon's level reads 28 instead of 29, and the name is no longer cut on the small phone.

**Known:** the light round the champion runs a few px off the window at three sizes (3 px at the laptop's foot, 12 px at 1920 x 1080, 2 px at the right of the 900 px window). The figure and crowns are all inside it. In a 900 px window the tower's item chip covers the floor's number, tutorial or not: on the layout list.

**Changed checks (old → new):** none changed or removed by this part. Added: `packages/app/test/tutorial-tower.test.ts`, `e2e/tutorial-tower.spec.ts` (placed in `e2e/areas.json`), and one line in `tower-banter-pace.test.ts` (a tutorial's floor has no small talk). The changes to `alfil.spec.ts`, `boss-select.spec.ts` and `e2e/helpers.ts` are #1710's.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtzE7VGMLJiMss3Unh
