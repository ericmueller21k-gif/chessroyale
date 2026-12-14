# Scoresheets (item trackers; Eric picked the name "Scoresheet", Dec 14): an item that counts your captures (Opus xhigh; full lane: odds, wallets, stored data)

## Eric's words (Dec 14)
"That stat track is a huge brain idea, let's do some for like pawns captured, knights captured etc. each transcendent item or rider
has a small chance at one of these, we can start with those, and maybe the shop offers the ability to buy these and equip them to an
item you own?" (Context: the director's ideas for giving bought items lasting value, inspired by CS:GO's StatTrak. Don't use
Valve's name "StatTrak": it's their trademark. Eric, Dec 14: "tally is not good, should be our own chess style name". Director offered Scoresheet (recommended),
Notation, Annotated; use his pick.)

**Eric, Dec 14: "Once added to an item it's part of it."** A tracker is permanent: it can't be moved or taken off, and it goes with
the copy wherever the copy goes (a trade, a return's rules: decide).

## The job: design + mockups first (Eric picks), then build behind `TRACKERS.enabled`
1. **What it counts.** One stat per tracker: pawns, knights, bishops, rooks, queens captured (and maybe wins, checkmates). Decide what
   "your capture" means in each mode: a move you played (duels, Classic, the tower, Boss alone), a crowd move you voted for that was
   played (Crowd, raids, 50 v 50)? Counted only from the server's match record, never the client; which modes count (bots? solo
   Boss alone? private lobbies?) so it can't be farmed; fair play's view (docs/areas/fairplay.md).
2. **Which items.** Each copy (copies already carry color and purity: docs/areas/shop.md) can hold one tracker, its count starting at
   0 and kept with that copy. Which item kinds show it (Eric: Transcendent items and riders first; then which others).
3. **Drops.** A Transcendent item or a rider from a crate has a small chance to come with a tracker (its stat even, or weighted).
   That changes crate odds: every odds panel, the FAQ and the Handbook show it (the crates' odds rules in shop.md); retried opens land
   the same (`landedOn`).
4. **The shop.** A tracker sold for coins, attached to a copy you own (only one per copy, permanent; price?).
   Earned-first spending and returns as for every coin buy (docs/areas/payments.md).
5. **Where it shows.** The count on the item (locker, profile, the match when worn: a small counter like "♞ 214"), a tick when it goes
   up at a match's end. Mockups on a phone and a computer first; every key size.
6. **Stored data.** The tracker and its count on the copy, through the ledger where it's value (a bought tracker), with a migration;
   counted at the match's end in the same write as its other results.
Read CLAUDE.md, docs/areas/{shop,payments,accounts,fairplay}.md and the item-builder agent first. Report with send_message; no PR.

## PARKED (Eric, Dec 14): don't build yet
"Yea just a piece symbol with the total captures, or we could have one for like all pieces you captured with your queen even, etc,
I'd say start with 15-20, feel free to come up with them, don't build this yet tho I wanna sit with it and see what makes sense for
the UI cause it'd be adding a spot for a lot of what's built already and I don't want it to fuck anything up."
Shown as a piece symbol and a total. The director's first list (Dec 14), for Eric to cut or change:
- What you took: pawns, knights, bishops, rooks, queens, all pieces.
- What took it: captures by your queen, by your knights, by your bishops, by your rooks, by your pawns, by your king.
- Moments: checkmates, checks, promotions, en passant captures (rare), underpromotions (rare).
- Results: wins, bosses beaten, best moves (moves matching the judge's top pick).
