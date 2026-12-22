**ON HOLD, don't open: Eric turned down this figure (Dec 21); she is being redrawn. This body is rewritten once he picks a look.**

# Champions, part 7: the God Queen

Branch `claude/champion-god-queen`. Lane: targeted. Note: `docs/decisions/2026-12-21-champion-god-queen.md`. It includes
`claude/gallant-hamilton-laoi45` (a champion's own effects, the chroma check) and main as of Dec 22. Only testers can pick her: Settings,
Testing, "Champion", or `?champion=god-queen`.

**She is the God King's equal:** his colors, sword, size, frames, times and cue frames, with her own face, long hair, crown, gown and
cape. All 14 animations, primary and secondary, and all twelve chromas on her gown, its trim and her cape.

**Sounds:** her shout, "can't", two grunts and fall are new. The other 11 are his own, marked `null` in her table (two of them are mp3
files). `playKing` and `warmChampion` in `sound.ts` play his for a `null`.

**She and her:** `championWords()` and `championText()` in `champion-on.ts` read the name and pronoun from the registry. They fill: "She
strikes the boss!", "She takes the blow!", "She leaves you", "called her", "tap to summon her", the two-board picks, "Her own" in Settings,
the tower's Extra Strike and Second Stand lines, the seal's two lines, the Hidden Boss's rule on his card and his "call your God Queen".
A test holds seven of the God King's texts word for word. Unchanged: general texts (the Handbook, the shop, the chat pack), and
the vote list's "King" row, which only the Crowd's retired boss final shows.

**Where she appears** (`stills/champion-god-queen`, `stills/sheet-*.png`, every key size, each cell checked by eye): battle, menu, strike
banner, strike, Last Stand (banner, blows, fallen), raid with bots, Santa, two boards, tower floor, Hidden Boss phase 2, settings. No
sheet: an online raid with other people, parties, and the seal's shop.

**What a player sees change:** nothing. The God King's drawing, times and texts are the same.
**For Eric to judge:** her five sounds, which were measured against his but not listened to. Bosses still say "little king" to her.
**Seen, not changed:** at 360 px wide the dock cuts "The God King has fallen" short on main too; hers is cut two letters sooner.

**Changed checks (old → new):** `champions.test.ts`, sounds: every cue made and within a tenth of his length → the same for every cue
that isn't `null`; every cue must still be listed. `boss-dock.spec.ts`, the champion test: two champions → three, and each one's "tap to
summon him/her" label is checked. New: two tests of the texts about the champion in play.

**Run locally:** on the last commit, typecheck, nine unit test files (162 passed) and her strike looked at again on phone and desktop.
Before the last merges: the boss-dock champion test on phone and desktop (6 passed), two `@perf` specs with her on (p95 17 ms), 1,448
line-fit checks (all fit) and the sheets. CI runs every e2e spec for this diff.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
https://claude.ai/code/session_01JuCWRsdHFRZfKyetDUvTe7
