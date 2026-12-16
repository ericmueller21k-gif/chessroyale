# Scoresheets: mockups first (Opus, high; mockup only: nothing merges, no stored data)

Effort high: design with judgment, and mockups Eric reviews. Read `notes/briefs/item-trackers.md` first (on this branch,
claude/director-notes): it has Eric's words, the design questions and the director's first list of stats.

## Eric (Dec 16): "Should we build the thing next that adds special things to the items like queen captures total etc?"
On Dec 14 he parked it: "I wanna sit with it and see what makes sense for the UI cause it'd be adding a spot for a lot of what's built
already and I don't want it to fuck anything up." The mockups answer that worry. **A Scoresheet shows in as few places as possible**,
and the game screens don't change.

## The director's starting proposal (draw it; change it if something works better, and say why)
- **On the item's own card** (the card that opens when you tap an item in the Locker, a profile or a trade): one line, a piece symbol
  and the total, e.g. "♛ Queens taken: 214", in a small "Scoresheet" plate. This is the main home.
- **On the Locker and trade tiles:** a tiny mark in one corner, a scoresheet glyph, so you can see which copies have one. No number on
  the tile.
- **On the end page:** only when a worn item's count went up. One line in the rewards area that already exists, e.g. "Scoresheet: ♞ +3
  (Hat, 117)". It takes the space the rewards already have, and nothing shifts (eric.md).
- **Not on the board or in a match's screens.**
- **The list of 15 to 20 stats** (Eric: "start with 15-20, feel free to come up with them"): start from the director's list in
  item-trackers.md. Each one is a symbol and a short name. Mark which ones Transcendent drops can roll and which the shop sells.
- **The shop:** how buying one and putting it on an item you own looks: pick the stat, then pick the copy, then a confirm screen that
  says it's permanent. Eric: "Once added to an item it's part of it."

## Deliverables
- Static mockups (real components where cheap, else a mockup page), phone 390×844 and computer 1366×768, light and dark, of:
  1. the item card with a Scoresheet;
  2. a Locker with two marked copies;
  3. the end page's line;
  4. the shop's buy-and-attach flow.
  Also a key-size sheet of the item card.
- A one-page written proposal (`notes/scoresheet-proposal.md` content, sent in your report): the stats list; what counts as "your
  capture" in each mode, from the server's record only, with which modes count and which don't so it can't be farmed; the drop chance
  for Transcendent items and riders; a price; and how it goes with a trade (it stays on the copy). Keep it short. Eric decides.
- Code on branch `claude/scoresheet-mockup`, stills on `stills/scoresheet-mockup`. Nothing for main, and no PR.
- Report with send_message to "@parent": where the stills are, plus the proposal text.

Budget: about an hour. No tests beyond what the mockup needs to render. Helpers never list processes, inspect /proc or the environment,
print env vars, call session/agent tools beyond the report, or read auth/config files. Never force-push. Commit messages end only with
the Claude-Session line. American English; docs/rules/writing.md for any words a player would read.
