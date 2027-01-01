# The full file: what was only on J1's machine

Saved Jan 1, 2027, 04:35Z. Nothing here is for merging. How the work stands: `notes/anticheat/full-file.md`.

**The follow-up** is `follow-up/`, three commits on `87913cec3` (the branch with main merged in): `git am notes/patches/full-file/follow-up/*.patch` gives the tree `b05656ef2ce2cc5db05a780fdf860388477dc36b`. The three patches one folder up hold the same changes on the older `f181a54d0`. PR body: `notes/pr-body-full-file-readers.md`. It goes up once the full file's PR has merged, and needs its own review.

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

e2e hasn't run on any of them.
