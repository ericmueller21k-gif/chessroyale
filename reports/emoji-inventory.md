# Stock emoji inventory (Dec 4, read-only)

Scan of `main` (6c69f8ac), `packages/app/src`, `packages/core/src` and `packages/server/src` (.ts, .tsx, .css, .json), comment lines skipped.
Ranges: U+1F000–1FAFF, U+2190–23FF, U+2600–27BF, U+2B00–2BFF, plus ★ ♥ ♟ ♚–♟ ✦ ✧ and the fullwidth equals sign.
The scan finds 275 lines (341 symbols) in 87 files. That is wider than the brief's 282 in 65 files, because it also counts arrows, minus signs and ⚙ ⏱ ⏳, which are text symbols.

## Summary

- **Emoji pictures that reach players: 57 rows.** Each row is a stock emoji a player sees painted on a screen. Some rows hold two characters.
  - Boss battle and God King, results: **28 rows** (Boss, BossDock, Play, Crowd, LastStand, MovePanel, Final, Results, Breakdown, RaceTower, LiveWindow)
  - Menus, settings, profile, chat, crates, CSS: **29 rows** (Home, Settings, MatchMenu, MuteButton, Problems, PixelIcon, ChatPicks, SquadsParts, SquadsMatch, Crates, styles.css, public-profile.ts)
- **Suggestions, by row (57 total):**
  - **Remove: 34.** The words or layout already say it (the line "You beat him!", "Random boss", "Report a bug", "Sound", "Music", the God King's name next to the crown, and so on). The emoji is decoration.
  - **Our drawing: 22.** Each carries meaning that nothing else on screen gives: the power-up mark (⚡, 5 rows, one shared drawing), the God King's charges (👑 on the boss dock, 2 rows), the threat meter (💀, 2 rows), the podium and placement pictures (🏆 🥈 ♟️, 3 rows), the shiny sparkle (✨, 2 rows), the top-rank flame (🔥, the one already ours: `StreakFire`), the power-up pawn, and the tool palette of the icon editor (4 rows). Locks (🔒, 4 rows) reuse the drawn `LockIcon`, so those 4 cost nothing new.
  - **Keep as text: 1.** The ❌ in "knocked out" (Final.tsx:85) reads as a close mark, so the text font draws it.
  - Plain text marks outside this list stay as text and are not swapped: ✕ close (36 lines), − minus (31), ✓ check (19), → arrow (14), ★ (3), ♥ (1, the Moo fallback), ⏱ ↩ ↶ ⋯ ∞ ≈ ↑ ↓ ＝ ⚙ ✦ ✧ (1–3 each). These are drawn by the text font, not by emoji art, so they're not part of the swap.
- **Reuse vs new:** 20 rows can use an existing drawing (crown, trophy, clock and happy pawn from `chat-emoji.tsx`; `StreakFire` flame; `LockIcon`). 37 rows need a new drawing, but the distinct glyphs are about 20.
- **Pawn fallback avatar (♟, text):** about 8 places show a text pawn when a player or bot has no drawn icon (Home, Town, QuickChat, PublicProfile, Colosseum, global chat, the account default). It's a text character, not a picture, but iOS can draw ♟ as color. The drawn `happypawn` is the natural replacement.
- **Not reaching players (by the code):** 26 stock lines in the retired chat packs (`chat.ts:112–203`; `chatSay` skips retired packs, `chat.ts:250`); 8 pixel chat emoji (drawn by `ChatEmoji`, never stock); 10 alert lines (`alerts.ts`, Eric's Discord only); admin test buttons (`BossDock.tsx` 569, 580, 636, 658, 678, admins only); a dev preview page; the homoglyph tables in `text-filter.ts` (data).

## Reaches players: emoji pictures (57 rows)

Suggestion key: **remove** = the words or layout already say it; **our drawing** = meaning nothing else gives (say why); **keep as text** = a plain UI mark read as a symbol.

### Boss battle, God King and results (28 rows)

| file:line | char | what it is | reuse | suggestion |
| --- | --- | --- | --- | --- |
| components/MovePanel.tsx:112 | 👑 | God King's move-list face, only when his portrait image is missing | God King portrait (fallback) | remove (the portrait is the normal face) |
| components/BossDock.tsx:773 | 👑 (repeated) | God King's ults left, as crowns | crown pixel | our drawing (the charge count needs a mark; the crown matches his sprite) |
| components/BossDock.tsx:801 | 👑 (repeated) | God King's ults left, second place | crown pixel | our drawing (same) |
| screens/Boss.tsx:489 | 🏆 | "You beat him!" | trophy pixel | remove (the words say it) |
| screens/Boss.tsx:503 | 💀 | "Struck down: name" | none | remove (the words say it) |
| screens/Boss.tsx:507 | 🔥 | burn line | `StreakFire` | remove (the words say it) |
| screens/Boss.tsx:607 | 💀 | "struck down" banner | none | remove (the banner's words say it) |
| screens/Play.tsx:379 | 👑 | "He strikes the boss!" | crown pixel | remove |
| screens/Play.tsx:450 | ⚡ | "Top 3" hint | none | remove ("Top 3" is the words) |
| screens/Crowd.tsx:485 | 👑 | "The God King has fallen" | crown pixel | remove |
| screens/Crowd.tsx:491 | ⚡ | "He leaves you ⚡×N" | none | our drawing (the power-up mark, shared) |
| screens/Crowd.tsx:507 | 👑 | "The God King answers the call…" | crown pixel | remove |
| screens/Crowd.tsx:516 | 👑 | "God King plays …" | crown pixel | remove |
| screens/Crowd.tsx:568 | ⚡ | "You: … ⚡" (power-up used) | none | our drawing (the power-up mark, shared) |
| screens/Crowd.tsx:643 | 👑 | "King" side of the poll | crown pixel | remove (the poll says "King") |
| screens/Crowd.tsx:973 | ⏳ | vote step: waiting | clock pixel | remove (the words say waiting) |
| screens/Crowd.tsx:973 | ⚡ | vote step: power-up | none | our drawing (the power-up mark) |
| components/LastStand.tsx:303 | 👑 | "The God King's Last Stand" card title | crown pixel | remove |
| screens/Final.tsx:85 | ❌ | "knocked out" line | none | keep as text (reads as a close mark) |
| screens/Final.tsx:131 | 👑 | final screen crown | crown pixel | remove |
| screens/Results.tsx:168 | 🏆 | results, 1st place (the big figure) | trophy pixel | our drawing (the placement figure; the trophy pixel is ours) |
| screens/Results.tsx:168 | 🥈 | results, 2nd to 4th (the big figure) | none | our drawing (a silver placement figure, new) |
| screens/Results.tsx:168 | ♟️ | results, 5th and below (the big figure) | happy pawn | our drawing (the pawn is ours) |
| components/Breakdown.tsx:128 | ⚡ | a move with a power-up | none | our drawing (the power-up mark) |
| components/Breakdown.tsx:193 | ⚡ | a move with a power-up (best-move line) | none | our drawing (the power-up mark) |
| components/RaceTower.tsx:181 | ⚡ | unused power-ups count | none | our drawing (the power-up mark) |
| components/RaceTower.tsx:149 | 💡 | practice or hint mark | none | remove (the words say it) |
| components/LiveWindow.tsx:140 | 💀 (repeated) | boss threat in the mode label | none | remove (the label has "Boss Battle" and the threat is on the boss list) |

### Home, menus, settings, profile, chat, crates, CSS (29 rows)

| file:line | char | what it is | reuse | suggestion |
| --- | --- | --- | --- | --- |
| screens/Home.tsx:241 | 🎲 | "Random boss" row | none | remove (the words say it) |
| screens/Home.tsx:272 | 💀 (repeated) | boss threat meter on the boss list | none | our drawing (the threat meter; one skull drawing) |
| screens/Home.tsx:564 | 🔒 | locked boss row | `LockIcon` | our drawing (already ours: `LockIcon`) |
| screens/Settings.tsx:408 | 📖 | "HunChess Handbook" link | none | remove |
| screens/Settings.tsx:411 | 👋 | "Show the walkthrough again" | none | remove |
| screens/Settings.tsx:419 | 💬 | "Feedback" link | none | remove |
| screens/Settings.tsx:502 | 💡 | "You're marked 💡 on the leaderboard" | none | remove (the text says "marked on the leaderboard"; the leaderboard's own mark is a separate job) |
| components/MuteButton.tsx:19 | 🔇 / 🔊 | sound toggle | none | remove (label it "Sound on" / "Sound off") |
| components/MatchMenu.tsx:177 | 🔇 / 🔊 | sound row | none | remove (the row's label says it) |
| components/MatchMenu.tsx:194 | 🎵 | Music row | none | remove (the label says it) |
| components/MatchMenu.tsx:222 | ☀️ / 🌙 | Light / Dark row | none | remove (the label and value say it) |
| components/MatchMenu.tsx:313 | 🐞 | "Report a bug" row | none | remove |
| components/Problems.tsx:43 | 🐞 | "Report a bug" kind | none | remove (the label says it) |
| components/Problems.tsx:44 | 💬 | "Feedback" kind | none | remove (the label says it) |
| components/Problems.tsx:45 | 💡 | "Suggest an idea" kind | none | remove (the label says it) |
| components/PixelIcon.tsx:139 | ✏️ | icon editor: pencil | none | our drawing (a tool palette needs shapes; words crowd a phone) |
| components/PixelIcon.tsx:140 | 🧽 | icon editor: eraser | none | our drawing (same) |
| components/PixelIcon.tsx:141 | 🪣 | icon editor: fill | none | our drawing (same) |
| components/PixelIcon.tsx:142 | 💧 | icon editor: color picker | none | our drawing (same) |
| components/PixelIcon.tsx:176 | 🗑️ | icon editor: clear | none | remove (label it "Clear") |
| components/ChatPicks.tsx:279 | 🔒 | "🔒 In the shop" label | `LockIcon` | our drawing (already ours: `LockIcon`) |
| components/ChatPicks.tsx:295 | 🔒 | locked pack | `LockIcon` | our drawing (already ours: `LockIcon`) |
| components/SquadsParts.tsx:163 | 🤖 | bot seat tag | none | remove (the word "Bot" says it) |
| screens/SquadsMatch.tsx:979 | 🤖 | bot badge on a profile card | none | remove (the word "Bot" says it) |
| screens/Crates.tsx:912 | ✨ | "Purity 90–100% ✨" | none | remove (the purity range says it) |
| screens/Crates.tsx:1428 | ✨ | shiny item mark | none | our drawing (the shiny sparkle is the reward's mark; no word gives it) |
| screens/Crates.tsx:1595 | ✨ | shiny item mark (inventory) | none | our drawing (same) |
| styles.css:1635 | 🔥 | top-rank mark on `.t-elo.top` (CSS `content`) | `StreakFire` | our drawing (already ours: `StreakFire`, the flame Eric passed) |
| public-profile.ts:177 | 👑 | boss face fallback when the boss id is unknown (PublicProfile.tsx:341) | crown pixel | remove (the boss's portrait is the normal face) |

## Reaches players: text pawn and text marks (not pictures)

| char | lines | where (examples) | note |
| --- | --- | --- | --- |
| ♟ (text pawn, the fallback avatar) | 8 | Home.tsx:1017, Town.tsx:1494, QuickChat.tsx:80, PublicProfile.tsx:121, Colosseum.tsx:461, `server/src/global-chat.ts:76` (the chat's pawn sender) | the drawn `happypawn` could replace the fallback |
| ✕ | 36 | close buttons across Home, Friends, Sheet, Problems, MatchMenu, QuickChat, ChatPicks, RaceTower, ChatNotice, Coins | keep as text (close glyph, drawn by the text font) |
| − (minus) | 31 | KingAttack, LastStand, GodKing hit labels, Dash, LightsOut, Reveal, EndScreen, Hud, Duel, public-profile | keep as text (math minus) |
| ✓ | 19 | EndScreen, SquadsMatch (locked in), InstallCard, TownChat, public-profile.css | keep as text (check mark) |
| → | 14 | Landing, Squads, godKing.ts ("your chances 55% → 12%"), Legal ("Settings → …") | keep as text (arrow) |
| ★ | 3 | Podium (`pod-star`), TowerDesk (leader) | keep as text (star) |
| ♥ | 1 | town/world.ts:1664 (Moo's heart in a bubble) | the drawn Moo heart (`MOO_ICONS`) is the real one; this is a plain-text fallback |
| ⏱ ↩ ↶ ⋯ ∞ ≈ ↑ ↓ ＝ ⚙ ✦ ✧ | 1–3 each | Play, AutoChess, RaceTower, PowerUpButton, Crates, Crowd, Handbook | keep as text |

## Not reaching players, or not on a screen a player opens

| where | count | why |
| --- | --- | --- |
| `packages/core/src/chat.ts:112–203` (retired packs: `emoji-basics`, `emoji-chess`, `emoji-winter`, `emoji-royal`) | 26 | `chatSay` only looks up non-retired packs (`chat.ts:250`), so retired lines are not drawn. Worth one test to confirm. |
| `packages/core/src/chat.ts:62–105` (`PIXEL_EMOJI`, `:name:` codes) | 8 | The chat's own emoji, drawn by `ChatEmoji`. Never stock. |
| `packages/server/src/alerts.ts` (10 lines) | 10 | Posted to the ops channel (Eric only). |
| `packages/server/src/fairplay-duel.ts:1314` (⚠️), `admin.ts`, `payments-admin.ts` | 4 | admin pages (admins only) |
| `components/BossDock.tsx:569, 580, 636, 658` (⚡ 🐟 🏆 admin test buttons), `:678` (🧠) | 5 | admins' testing controls |
| `dev/god-king-preview.tsx:68` (🤡) | 1 | dev preview page |
| `server/src/text-filter.ts:40` (and the homoglyph table) | 1 | filter data, never drawn |
| `server/src/accounts.ts:116, 569, 779`; `chat-mod.ts:67, 123`; `settings.ts:7630`; `friend-bots.ts:50` | — | the account default ♟, the emoji icon list (16 entries), and bot icons (13). Players who still have an emoji icon see it (`UserIcon`, `PixelIcon.tsx:9`). See note 1 below. |
| `core/src/boss.ts` (30 lines) | 30 | Each boss's `icon`. Bosses with a kit draw their own portrait (`BossFace`, `BossArt`) and never show the emoji. The 9 kit-less bosses (The Pawn Golem 🗿, The Bone Archer 💀, The Black Knight 🐴, The Storm Witch 🧙, The Tower Tyrant 🏰, The Frost Dragon 🐉, The Grandmaster Wraith 👻, The Demon Lord 😈, The Engine Eternal 👹) fall back to their emoji in `BossArt` (`BossPortrait.tsx:43`) if a tile shows them. They are not playable (`isPlayable`). **Open:** whether any of those 9 reaches a select tile. |

## Notes for the drawing helper

1. **Legacy emoji icons:** `UserIcon` prints an account's emoji icon as text (`PixelIcon.tsx:9`). Accounts that picked an emoji icon from the old list still show it. A swap needs either a conversion to the pixel set or a fallback.
2. **Icon editor tools** (`PixelIcon.tsx:139–176`): the tool glyphs are stock and reach every player who draws an icon. Suggested: our drawings for the four tools; a text "Clear".
3. **Power-up mark:** ⚡ is used on 5 rows. One shared drawing covers all of them.
4. **Boss kit-less icons:** confirm whether any of the 9 reach a player's screen.
5. **iOS pawn:** the fallback ♟ text can render as color on iOS. The `happypawn` pixel is the natural swap.
6. **Existing drawings to reuse:** `StreakFire` (flame), `LockIcon` (`SquadsBlocks.tsx:20`), `FlagIcon` (`MatchMenu.tsx:43`), and the chat's 8 pixel emoji (`chat-emoji.tsx`: crown, trophy, clock, knight, rook, happypawn, brilliant, blunder).

## Method

- Scan: `grep -P` over the listed paths, comment-only lines excluded (`//`, `/*`, `*`). 275 lines.
- Each line that reaches players was checked by reading the component that draws it (ChatPicks, QuickChat, UserIcon, BossArt, BossFace, MovePanel and the others named above).
- Suggestions follow the director's three-way key (remove / our drawing / keep as text), per the Dec 4 note.
- Counts are for `main` at 6c69f8ac, Dec 4, 2026. Not re-checked after later merges.
