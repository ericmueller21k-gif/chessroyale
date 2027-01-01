# Not engines: work waiting for its turn (saved Jan 1, 2027)

**Update, Jan 1: all three, with the review's fixes, are on `claude/anticheat-not-engines` at `5d69dcd06`. Use the branch; the patches below are an older version.**

**The follow-up (the review's N1 and N2, with its F3 and F4 fixed): `pairs-many-and-looked.patch`.** It is commit `076be798f` on top of `5d69dcd06`, and is pushed on `claude/anticheat-not-engines` (`6b7df7acf`, main merged in). Use the branch. `pairs-many-and-looked-fixes-only.patch` is only what changed since the version the third review read (`95f3eb6d4`). Tests on it: server 4,226, core, anti-cheat, sim and chess 3,701 (2 skipped), typecheck clean. The app suite passed on the earlier version. No e2e has run. Stills: `stills/pairs-computer.png`, `stills/pairs-phone.png`.

The lane's page is `notes/anticheat/not-engines.md`. The 50 v 50 daily limit (#2003) is merged. These three aren't pushed as branches yet. Each is one commit, made with `git format-patch`.

Apply in this order with `git am`, starting from `0ece96ebc` (#2003's last commit, on main):

| # | Patch | Its commit | Its base | What it does | Tests so far |
|---|---|---|---|---|---|
| 1 | `notes/patches/not-engines/stayed.patch` | `3834e072d` | `0ece96ebc` | A 50 v 50's real opponents are counted at the end of the match | All unit tests passed on `5da8f1634`; only the decision note changed since |
| 2 | `notes/patches/one-sided-pairs.patch` | `f56b50343` | `3834e072d` | One-sided 1 v 1 pairs on the review page, shown only | All unit tests passed |
| 3 | `notes/patches/shared-device.patch` | `317091828` | `f56b50343` | 50 v 50: two accounts on one device aren't each other's opponents | Its rank tests passed; the full run was on an earlier base |

No e2e has run on any of them. All three are full lane, and each gets its own review and PR. The PR texts for 1 and 2 are in `notes/messages/` (Jan 1); 3's isn't written.

Commit ids come out different after `git am`, and the files come out the same.

## The simulations

`sims/` holds the throwaway scripts behind the lane's numbers, `sims/results/` what they printed. Run from this folder in a checkout that has the game's code: `npx tsx sims/<name>.ts`, with the arguments its first lines read.

| Script | What it answers |
|---|---|
| `not-engines-estimate.ts` | What each kind of unfair play gains under the rules before the limit |
| `small.ts`, `days.ts` | The daily limit on small 50 v 50s at 20, 40 and 80 points, and how many days honest people reach it |
| `gate.ts` | A minimum number of real people before a 50 v 50 counts |
| `crowd2.ts` | Repeated pairs in 50 v 50, and full points only from a bigger field |
| `pairs.ts` | The first look at one-sided 1 v 1 pairs (the kept one is in patch 2, `packages/sim/scripts/one-sided-pairs-sim.ts`) |
| `scale.test.ts` | How long the pairs tab takes to read over 300,000 games (needs patch 2) |

The numbers at the end of a result's name are the simulated luck: 9 as the settings assume, 2.5 if skill shows about four times more.

## The pictures

`stills/`: the end page with the daily limit's line at the 8 key sizes in six languages, each with its measurements, and `zero` (a win that gave +0).
