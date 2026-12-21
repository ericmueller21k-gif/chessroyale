# The dungeon's save: two tabs, and a long offline spell (Dec 21, 2026)

#1599's last review left four follow-ups. Page: [dungeon-tokens.md](../areas/dungeon-tokens.md), "Saving".

The calls:
- A device remembers 60 unanswered saves (it was 4), so a run played on offline still knows its own copy. The server takes 64.
- The device's record says which other device's copy its run grew from (`took`). A tab whose run is older than that copy stops saving
  and writing, and shows the "saved on another device" line. Before, its older run could replace the other device's.
- Between two tabs with no other device about, the one played last still wins. Neither goes silent.
- This replaces #1599's list of known stamps (`grew`, `left`), which it covers.
