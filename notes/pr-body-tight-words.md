# 122 lines cut or shortened, one say each: home, matches, shop, settings, chat, town, the Handbook

Eric, Dec 24: "a full sweep of like things that can be just trimmed from like a text standpoint … just ask yourself, is this redundant?" Seven helpers' branches in one PR, so the translators and CI meet them once. Every line is its own row in the before and after list Eric gets (`notes/tools/word-cuts.py` on `claude/director-notes` builds it from the tables), and any can come back alone. Light lane: words, their markup and a few CSS lines.

**Small fixes that came with it**
- A phone's chat: "Turn on chat" did nothing on the first tap (its notice opened behind the chat). It opens over it.
- A cut player's names show whole on a phone (a note had pushed the buttons over them).
- The boss crate choice opens at its top (it opened 106 px down on a small phone).
- Dash's Rush and the Dice Block's reactions never say the same line twice in a row. "Puddles's Mower" is "Puddles' Mower"; "Nap time for Big Boy".
- The Handbook: "Neither mode is ranked yet" was untrue and is gone; the Welcome, Forge and Claus Crates' chances are there now, which the terms promise; the day's first game says it needs 15 moves of your own.
- `music.test.ts`: timers left by earlier tests ended a later one (red twice today on other PRs); it waits them out first.

**Checks changed, old → new (all follow a cut line; no guard of a rule in `eric.md` changed, though some files hold guards)**
- `home-ranked`, `matchmaking`, `front-door`, `squads-play`: options with sub lines → titles only; "Solo queue: bots fill" → "Bots fill"; Settings' headings without "QUICK CHAT".
- `resign`, `dungeon-santa-arrival`, `dungeon-santa-fight.test`: the old confirm and loss words → the new ones.
- `crowd`: "You left before the end…" → no line; `.team-result` always → only when you were cut; "you're watching" → "You're watching". `crowd-scoring`: longest line → "White is choosing. You're watching."; removed: the last two players' box says "You move next."
- `champion-capsule`, `shop-words.test`: the notices' new words. `friends`: "wants to be friends" → the row shows. `global-chat`: "Chat is off." → the "Turn on chat" button. `home-layout`: the 1024 px lobby's cut header line.
- `shop`: "You can buy crates and crate keys with coins." → the special offer shows; "Puddles' Mower" (also three unit tests); a bought crate says "Added to your crates."
- `board-colors`, `town-shop.test`: the board keeper's lines ("A basic board", "Yours", …) and "You have N coins left." → none. `town-chat`, `town-chat.test`, `town-told.test`: Chat background's note → none. `boss-challenge`, `town`, `town-looks`: "You'll fight … then come back here." → none.
- `handbook.test`: eight sentences → their shorter ones, and the prices are checked where they're said once.

**Checks added:** a phone's chat turns on from the chat itself; the boss crate choice opens at its top; two reactions never repeat; the won crates' chances; the day's first game.

**Run here on the whole:** typecheck, e2e typecheck, every unit test in `packages/app`. Each part ran its own specs and was looked at in every key size; stills on `stills/tight-words-*` and `stills/words-account`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
