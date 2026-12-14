# Guests get a small taste, then sign up (Dec 2, 2026)

**Replaced on Dec 14, 2026** by [2026-12-14-guests-bosses-only.md](2026-12-14-guests-bosses-only.md): guests play only the first bosses, on
the device, for a 15-minute trial; the daily 50 v 50, bots and the after-game prompt are gone. Kept below as it was.

Eric: "guests should be super limited, a few bosses unlocked, no ranked, 50v50 allowed but 1 game only per device per day, no shop, no
town". Where sign-in is set up (`GUEST`; core `guest.ts`, server `guest-crowd.ts`):

- **Bosses:** the boss menu's first 3 (Ginger, Boingo, Grex), counted while one rests. Battles run on the device; the server refuses a
  guest's result against any other.
- **50 v 50:** one game per device and guest per XP day (08:00 UTC), claimed on taking a seat in a matchmade 50 v 50. The same lobby
  again is the same game; leaving before it starts gives it back; a failed claim lets them in. Never on a too-young device.
- **Ranked:** 50 v 50's one public queue is the ranked one; a guest's seat is never read into ranks. 1 v 1, Squads, parties and private
  lobbies still need an account.
- **Locked:** the shop, Chess Town, the Battle Tower; the server refuses each. Bots stay open.
- **The prompt:** any locked tap, and once on coming home after the first finished game.
