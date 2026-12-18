# Every boss moment has several lines (Dec 13, 2026)

**Eric, Dec 13:** "every boss needs multiple lines for ults and stuff, because otherwise it gets stale… I think I've made that a rule,
but if not, add it."

**What changed.** Every boss moment that speaks now has several lines: at least 4 for an ultimate's announce and a power's announce, and
at least 3 for every other moment (captures, wins, losses, goodbyes, entrances, Hollow's bulb lines, Dash's tap, hang-on and rush lines,
God King cues; his announces have 4). Lines were written in each boss's own voice, American English, each within the 48-character bubble.

**Calls made.**
- Exempt (not padded): the Battle Tower's boss-to-boss banter, the tower clerk, Zebra's opening (picked by name), the Stranger's floor
  greeting and farewell (one pair per meeting by design), and Recluse's chant (two sets, Eric's final lines, Nov 13). Recluse's 1.e4
  line stays one verified quote.
- God King "power announces": Last Stand, blizzard, funhouse, full moon, fire tile and thaw. The rest of his cues need 3.
- Single-line shapes became lists so they can vary: town goodbyes (`GOODBYE_LINES`, now per boss, picked by `goodbyeLine` from the
  town's seed), Hollow's bulb lines, and Dash's hang-on lines. Callers now pick by a hash of their moment, as the other lines do.
- Pinned tests moved from exact lines to "one of the set": the Hollow and Dash line tests, and Dash's "two or three a moment" check
  (now 3, or 4 for his power and ultimate). The Gardener test still checks the director's written lines, in order, as a prefix.

**Not done here.** `pickLine` and the hash pickers still have no memory of the line said last, so two moments in a row can draw the same
line. Fixing that needs the previous moment's pick as input, which each caller has in a different place. Left for a follow-up.

**Guard:** `packages/app/test/boss-lines-count.test.ts`, "every boss moment has several lines (Eric, Dec 13)".
