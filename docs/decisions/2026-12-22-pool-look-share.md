# The crowd's one look has a share of the day's searches (Dec 22, 2026)

The director's call, after `2026-12-22-pool-look-order.md`.

- While a pooled player's look waits, a third of the deep re-check's day (`deep.lookShare`) is kept for it. Off-peak its matches go first
  until that's spent; what's left when those hours end goes back to reviews and the closer watch. The daily budget is unchanged.
- The cost: while a look waits, reviews get two thirds of the day, so a long one takes longer to read.
- A match whose position gets no answer three times, while the server answers a known one, waits behind every other match. It never counts as
  read, so a look with such a match stays with a person, and gives up its place to the others'.
- Looks are read the oldest match first, whoever's. Five players pooled together are freed on days 21, 21, 22, 23 and 23; one player's look
  at a time, on 6, 15, 27, 39 and 51, as each freed player's closer watch then takes the rest of the day.
- A run reads at most 8 players (`deep.perRunPlayers`): 40 players in one made 1,001 D1 queries, over the 1,000 one run may make.
- A match played between a look's last and the release counts only once it's deep-checked, never on the devices' numbers alone.
