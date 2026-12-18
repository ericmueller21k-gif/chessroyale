## The Claus Crate, Santa's prize, and Santa's Sleigh (Eric, Dec 17)

Full lane (odds, wallets, a one-per-account grant). No D1 migration. Label: `full-e2e`.

**What changed**
- **Claus Crate** (`claus-1`): every opening is a Transcendent spin. Santa's Sleigh 10%, a Mythic 20%, a Legendary 70% (`CLAUS_CRATE_ODDS`). Items: Gift-Wrap Tube 35, Candy Cane 35, Fire & Ice Crown 10, Candy Cane Sled 10, Santa's Sleigh 10. It opens with no key and rolls the bonus crate as any opening. It's listed only while held, sold nowhere, and its items never trade.
- **Santa's Sleigh**: a new Mythic ride on the Candy Cane Sled's rig, its body always Santa's red, its runners and trim in the rolled color (gold for the standard roll). It comes only from the Claus Crate (`ItemDef.only`). Its sound is the sled's.
- **`grantClausCrate(sql, user, matchId)`** (server locker.ts) grants at most one per account ever. Its ledger op is keyed by the account (`claus-crate:<ledger id>`), so retries, races and second wins grant nothing more. Nothing calls it yet: the Holiday Dungeon's server-refereed Santa win will, after its fair-play check.
- Admins' "+5 crates" lists it. Decision: docs/decisions/2026-12-17-claus-crate.md. Area page: docs/areas/shop.md.

**What players see**: nothing until they hold one. Held, it's under Ready to open (no padlock) with its own art and a green crate room. Its page reads "▶ Open" with no key. It's never shown under "Show unowned".

**Changed checks (old → new); none removed; no guard test edited** (shop.spec.ts only gains a test; "Show unowned (Dec 2)" is unchanged and passes)
- core crates.test.ts "every item is in exactly one crate": a one-crate item (`only`) joins the exceptions.
- core crates.test.ts "rides (Oct 31)": the ride list gains Santa's Sleigh.
- app town-rides.test.ts: the ride id list gains `santas-sleigh`.
- app hunchess-rides.test.ts: "every ride has one but the crate riders" → "… and a one-crate ride (Santa's Sleigh)"; it now also checks the sleigh is drawn.
- app ride-sound.test.ts (colorway mapping): skips one-crate rides; checks the sleigh plays its own entry.
- server welcome.test.ts: "every ride has its colorway (but the crate riders)" → "(but the crate riders and a one-crate ride)"; checks there's no `santas-sleigh-hunchess`.
- server claus-crate.test.ts "grants one, once per account ever": the same match retried was `{ granted: false }` → `{ granted: true }`, still one crate (review S3).
- core crates.test.ts "its items never trade (TRADES.lockedCrates)": adds `neverTrades` checks (claus-1 and NEVER_CRATES true; every series, Mythic and boss crate false).
- e2e shop.spec.ts "the Claus Crate (Dec 17)": the row reads "You have 1 · No key needed" (was "You have 1"); checks "Not tradeable" on the row, page and reveal. It now guards Eric's Dec 17 rule, recorded in docs/rules/eric.md (review S2).

- New: app hunchess-rides.test.ts "Santa's Sleigh is always red; its runners and trim take the roll, gold for Red and Yellow (Eric, Dec 18)".

**Sleigh colors (Eric, Dec 18: "Keep it always red but the ski thing at the bottom can change color and the gold accent")**: the body is always Santa's red; the runners, struts, trim and glints take the roll (`sleighColors`), gold for Red and Yellow; Midnight lifted a shade so the trim shows. The description no longer says "gold runners". Stills: `claude/claus-crate-stills`, `claus-crate/sleigh-colors/`.

**Review fixes (Dec 18)**: "Not tradeable" on the row, page and reveal through one `neverTrades()`; Eric's Dec 17 rule in eric.md with its guard; a retried same-match grant answers granted; "Open another" needs no key for a keyless crate; the internal handbook's Claus paragraph. New test: "the same win retried after its answer was lost answers granted, with one crate; another match answers not granted".

**New checks**: core crates.test.ts "the Claus Crate" (odds, pools, 40,000 rolls, the sleigh in no other crate or pool, never sold or a bonus, keyless, never trades). server claus-crate.test.ts (once ever, 12 calls at once grant one per account, no account, keyless open and retry, bonus key rule, admin grant). e2e shop.spec.ts "the Claus Crate (Dec 17)" (nowhere unowned, Show unowned or not, and on no Shop card; held with no key, it's under Ready to open; odds with the sleigh at 10%; opens with no key; listed nowhere once opened).

**Stills**: `claude/claus-crate-stills` (`claus-crate/`): key-size sheets of the row, page and opening; the sleigh's fitting sheets.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
