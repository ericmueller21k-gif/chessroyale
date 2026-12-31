# The Control Room (Eric, Dec 31, ~23:50Z)

Read `rules-common.md` (this branch), CLAUDE.md, `docs/areas/ops.md` ("The admin pages"), `docs/areas/accounts.md`, `docs/areas/shop.md`. Working name; Eric may rename it. This branch and the repo are public: a weakness you find, a secret or a player's name goes to the director by message only.

**Eric's words:** "a page that is a developer page for me that has a friendly UI that essentially allows me to do things that you do, but I can do them with clicks … the band players, the watch player list, all that … adding items to players' accounts where I can basically query for any item and just search it, and they would have keywords … useful for just adding, but also for cases of things disappearing … I could pull up a page and actually draw on it or type on it, and then that page gets submitted somewhere … it triggers you or someone … I can make easier small changes by just pulling up a screen, playing around with it … a full admin, but also builder kind of page … it would have to be very well protected."

He isn't a programmer. Plain words, big buttons, works on his iPhone and his computer, nothing hidden (docs/rules/eric.md). One home page with a few big tiles, not a wall of tables.

**And a minute later:** "on this page … should also be where I pull up those needs you things … one central URL location where I can do all of these things, but also that you have visibility to and control over as well. So I can have you do things on my behalf. And I think a lot of these parts are already built, but … bring them all a bit closer together or make sure they have paths to be able to connect to each other."

So: ONE address for everything, and reuse before building. What exists (fair play, payments, events, testers, ops, `/sizes`, `/scene`s, the ledger) is joined up, not rebuilt: a name on any page opens that player's page, and a player's page links to their case, their payments, their trades and their requests.

## What it is
0. **Needs you** comes first on the home page: what waits for him, oldest due first (messages from the contact form, cases for a person, requests with a question, gifts Claude prepared). Built by session_01JuCWRsY8TEHRznCmRthSDn on its own branch, from the pictures on `stills/contact-form`; part 1 gives it its place here.
1. **Home.** Search box for a player or an item; tiles: Players, Give items, Fair play (banned, watched, pooled: today's `/admin/fairplay`, linked, with counts), Payments, Change a page, My requests, Site (live or paused, errors, players on now). Today's tabs (Fair play, Payments, Events, Testers, Ops) stay as they are and are reached from here.
2. **A player's page.** Find by name, email or friend code. What they own, coins, ranks, recent matches, purchases, what changed on the account and when in plain sentences from the ledger ("Dec 30: sold a Santa hat, +40 coins"), so "my item disappeared" is answered by looking.
3. **Give or take.** Items (search by name, kind, color, rarity, crate, boss, with keywords; the real picture; color and special variants), coins, crates, champions, boards. Pick, see exactly what will happen, one line for why, confirm. "Put back what they lost" from a ledger row. Undo on every gift.
   - Everything moves through the ledger's own functions (`ledger.ts`), never a bare write; each act once even if tapped twice; an audit row (who, when, what, why) that nothing can edit or delete.
   - A given item is marked as given. It can't be traded unless he ticks it. Given coins never look like bought ones (refunds, the payments pages and sales numbers mustn't count them).
4. **Change a page.** He picks a screen (the `/sizes` page already shows any scene or page in any key size: `packages/app/src/sizes/`, `packages/app/src/scenes.ts`), and:
   - draws on it (finger, Apple Pencil or mouse): pen, arrow, box, a note pinned to a spot;
   - taps a text and types the new words; taps a thing and says bigger, smaller, move it here (drag), hide, or a note;
   - adds a photo or screenshot of his own, and a line or two; Send.
   - Saved with it: the page or scene, size, light or dark, the game's version, the elements touched (a stable way to find them again, their words, where they were and where he dragged them), strokes, notes. So the helper gets facts, not only a picture. What he plays with changes only his own screen until it's built.
5. **My requests.** Each request: Sent, Being worked on, Ready to look at (before and after pictures), Live, or a question back to him. He taps "Put it live" or types what's still wrong.

## How a request reaches a helper
Saved privately on our server (D1; pictures as compressed JPEG or WebP, capped), never in the public repo: a picture may show players' names. Then our server starts a Claude Code scheduled task by its own address (https://code.claude.com/docs/en/routines: POST …/fire with that task's bearer token; runs on Eric's plan, not API credits; the beta header may change). **Only the request's number goes with it.** The helper reads the request from a private address with its own key, makes the change on a `claude/` branch, opens the PR, and reports back to My requests. When the start fails, the request waits and an hourly run picks it up. Nothing merges by itself: tests green AND his "Put it live". Requests on money, sign-in, fair play or odds always go to the director instead.

## Claude's own way in (the director, on Eric's behalf)
The same actions through the same functions, with a key of its own (never a person's sign-in), so "give Dana her hat back" can be done by asking.
- It may look at everything the pages show except emails and payment details.
- It may do by itself what can be undone and is small: give or put back items and coins inside a daily limit, answer a request, note a case.
- It may only PREPARE the rest, which then waits under "Needs you" for his tap: bans and lifting them, refunds, big gifts, taking things away, anything about sign-in.
- Every line in the log says who: "You" or "Claude, for you".

## Protection (part 4 of the work, binds everyone)
- Three locks: Cloudflare Access in front; the Worker checks Access's own signed token for a PERSON (today's `access.ts` reads only service tokens) and that the email is an admin's; the HunChess admin session of the last 12 hours. Then a passkey (Face ID, Windows Hello) before anything that changes an account. If any is missing, it's shut: never open because a setting is empty.
- Same-origin only, no framing, the pages' strict CSP with nonces (`adminPage`), POST for every change, daily limits on gifts, a Discord line for every gift (what kind, never the player's name).
- A player's own text (name, chat) is shown as text only, everywhere, and is never passed to a helper as an instruction.
- The helper's key can read requests and report on them. It can't touch an account, a coin or an item.
- Every new route joins the tables in `server/test/accounts-audit.test.ts` and `server/test/permissions-table.ts`.

## Who builds what (own branch each; tell each other the shapes early, by message)
| Part | Branch | Owns |
|---|---|---|
| 1 Look (session_01JuCWRskgVmYPDb8XeWqqb4) | claude/control-look | Pictures FIRST: home, a player's page, give an item (search, picked, confirm), change a page (drawing on a real screen), my requests; phone 390x844 and computer 1366x768, 2x, real data shapes, made-up player names. To the director as soon as they're right, for Eric's yes. Then the front end of 1, 2, 3 and 5. |
| 2 Player tools (session_01JuCWRvnfejwFLtatpKUX5z) | claude/control-players | Server for 2 and 3: search, the account's story from the ledger, give, take, undo, audit, limits, the item search with keywords (built from the item data, no hand list to forget). Tests first for: twice at once, an undone gift already traded or sold, a deleted account, an account at its limits. |
| 3 Change a page (session_01JuCWRsntTQSnRh2oWyC1zr) | claude/control-draw | 4 whole (front end and store), and the request's life in 5: the private address, starting the task, reporting back. Look at `/sizes` first and reuse it. Start with: pick a screen, draw, pin a note, change words, Send. Then drag and resize. |
| 4 Protection (session_01JuCWRtHTfzhpXsjDhN57St) | claude/control-lock | A two-page plan first, by message: the three locks, passkeys, whether the player tools get an address of their own before the opening (the game's own code then can't reach them) and what of it Eric must click in Cloudflare, one step at a time, on which plan. Then the shared guard every route goes through, with tests, before 2 and 3 open a route. |

Order in: 4's guard, then 2, then 1's front end, then 3. Behind the guard everything is for Eric's account only. Full lane, an independent review for 2, 3's private address and 4. No paid service. No live database, Cloudflare settings or secrets touched by a helper: write down what Eric has to set, and the director walks him through it.
