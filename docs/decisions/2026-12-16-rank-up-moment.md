# The rank-up moment on the end page (Dec 16, 2026)

**Eric:** "gold 3 to gold 2 ... the emblem ... should just have a small animation bounce ... We need fancy if you go from one new rank to another, gold to plat ... a new container that takes most the space ... your emblem is shot with light from all directions (same light style we use for crates) ... then it explodes the light off in all direction and the new emblem appears with the new rank name."

**What changed:** a division up's new emblem bounces once. A new tier (`tierUp`, EndScreen.tsx) holds the full bar `END_SCREEN.rankUpWaitMs`, then opens `RankUp.tsx` over the page; the sequence waits for its close, then goes on to XP. It's in `EndRewards`, so every end page with a rank has it. Scenes: `duel-division-up`, `duel-tier-up`, `duel-top-up`.

**Calls:** the container is the game's blue window on a dim layer in both themes (the light needs a dark ground); only the light takes the new tier's color, with the crate's masks (now `crate-open/masks.ts`) and blend, CSS only. A tap jumps to the new rank, then a tap or "▶ Done" closes it. A skip, reduced motion or a remount show the new rank with no container. The test ladder needs nothing new.
