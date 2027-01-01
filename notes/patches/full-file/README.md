# The full file: what was only on J1's machine

Saved Jan 1, 2027, 04:35Z. Nothing here is for merging. How the work stands: `notes/anticheat/full-file.md`.

**The join** (#2015): `JOIN.md`.

**The follow-up** is `follow-up/`, six commits on #2015 with main de5ce48e4 merged in (`bca6d583a`; the patches from before that merge clash with it in `docs/areas/fairplay.md`): `git am notes/patches/full-file/follow-up/*.patch` gives the tree `83842ab4ca63e958741c44de7c8fba785afe46d3`, the same change line for line as the reviewed `762ce691a`. PR body: `notes/pr-body-full-file-readers.md`. The fifth and sixth change live rules; the first four only what the file logs. All six reviewed: ship. It goes on `claude/anticheat-full-file` once #2015 has merged. The three patches one folder up are an older copy of the first three, on `f181a54d0`.

**Files here**
| File | What it does |
|---|---|
| `same-as-ideas.test.ts` | Compares the two fitted Readers with the ideas lane's own code (1e5a7aea9) on 300 made-up players. How to run it is at its top. Written again at 04:33Z, since the first one was deleted after use: 600 readings, all the same to two decimals. |
| `sql-on-d1.mts` | Writes the schema and every statement the file runs to a .sql file, to try on wrangler's local D1: `npx tsx sql-on-d1.mts out.sql`, then `npx wrangler d1 execute DB --local --persist-to <folder> --file out.sql`. 208 commands ran on f181a54d0. |
| `still.mts`, `shot.cjs` | A picture of the case page's card with a made-up player, and of any saved page. |
| `probes.log` | The reviewer's probes (`review/anticheat-full-file`, 603b3a31) on the six fixes. One fails on purpose: it wants the deep check's count to survive clearing, and the page's sentence says what the count covers instead. |

The scripts have this machine's paths in them (`/home/user/chessroyale`).

**Unit suites and typecheck, all passing**
| Tree | server | app | core and anticheat |
|---|---|---|---|
| `f181a54d0` (the branch) | 4,146 | 5,648, 4 skipped | 886 |
| `7bb1323c7` (patches 1 and 2) | 4,146 | 5,648, 4 skipped | 891 |
| `86b7659f3` (all three) | 4,146 | 5,648, 4 skipped | 892 |
| `add33f1ee` (the join, #2015) | 4,249 | 5,704, 4 skipped | 918 |
| tree `77819d303` (the follow-up's first five) | 4,252 | 5,704, 4 skipped | 924 |
| tree `762ce691a` (all six) | 4,254 | not run again | anticheat 193; core not run again |
| tree `83842ab4c` (all six, on the merge with main de5ce48e4) | 4,294 | 5,708, 4 skipped | 924 |

e2e hasn't run on any of them.
