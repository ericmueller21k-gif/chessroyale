# Stock emoji inventory (Dec 4, read-only)

Scan of `main` (6c69f8ac), `packages/app/src`, `packages/core/src` and `packages/server/src` (.ts, .tsx, .css, .json), comment lines skipped.
Ranges: U+1F000–1FAFF, U+2190–23FF, U+2600–27BF, U+2B00–2BFF, plus ★ ♥ ♟ ♚–♟ ✦ ✧ and the fullwidth equals sign.
Counts below are for the scan as run. The brief's "282 in 65 files" used a narrower scope; this scan finds 275 lines (341 characters) in 87 files,
because it also counts the arrows, math signs (− ≈ ∞ ½) and the ⚙ ⏱ ⏳ block, which are text symbols and not emoji.

## Summary

- **Emoji pictures that reach players: 57 table rows** (the stock emoji a player sees painted on a screen; a few rows hold two characters).
  - Boss battle and God King (Boss, BossDock, Play, Crowd, LastStand, MovePanel, Results, Final, Breakdown, RaceTower, LiveWindow, public-profile): **25 rows**
  - Menus, settings, profile, chat and the rest (Home, Settings, MatchMenu, MuteButton, Problems, PixelIcon, ChatPicks, Crates, SquadsParts, SquadsMatch, styles.css): **32 rows**
  - Of these 57, **20 can reuse a drawing that already exists** (crown, trophy, clock, happy pawn, flame, lock; see the "Reuse" column). **37 need a new drawing**, but the distinct pictures are fewer: about 20 different glyphs (⚡ 💀 🤖 🐞 💬 💡 📖 👋 🎲 🔇 🔊 🎵 ☀️ 🌙 🧠 ❌ 🥈 ✨ ✏️ 🧽 🪣 💧 🗑️ and the ⚡ and 💀 repeats).
- **Pawn as a fallback avatar (♟, text):** about 8 places show the text pawn when a player or bot has no drawn icon (Home, Town, QuickChat, PublicProfile, Colosseum, global chat, the account default). It's a text character, not a picture, but iOS can draw ♟ as a color emoji. There's already a drawn pawn: the chat set's `happypawn`.
- **Text symbols that reach players (not emoji):** ✕ (36 lines), − (31), ✓ (19), → (14), ★, ♥, ⏱, ↩, ↶, ⋯, ∞, ≈, ✦ ✧, ↑ ↓, ＝, ⚙. These are text, not pictures: the brief's ✓ ✕ ★ ♥ ♟ group. Most are close buttons, minus signs and arrows, so they are out of scope for a drawing swap.
- **Not reaching players (per the code):** the 26 stock lines in the retired chat packs (chat.ts:112–203, excluded from lookup at chat.ts:250); the 8 pixel emoji (`:name:` codes drawn by `ChatEmoji`); 10 alert lines in `alerts.ts` (Eric's Discord only); the admin Boss testing buttons in BossDock and Hud (admins only); the dev preview page; the homoglyph tables in text-filter.ts (data).

## Reuse vs. new (emoji pictures that reach players)

| Stock | Existing drawing to reuse | Note |
| --- | --- | --- |
| 👑 | Chat `crown` pixel (`chat-emoji.tsx`, `chatEmoji("crown")`) or the God King portrait | 10 rows |
| 🏆 | Chat `trophy` pixel | 2 lines |
| 🔥 | `StreakFire.tsx` `Flame` (Eric passed it) | 2 lines (Boss.tsx:507, styles.css:1635) |
| ⏳ | Chat `clock` pixel | 1 line |
| ♟ / ♟️ | Chat `happypawn` pixel | the fallback avatar and the Results pawn |
| 🔒 | `LockIcon` (`components/SquadsBlocks.tsx:20`) | 3 lines |
| 🥈, ⚡, 💀, 🤖, 🐞, 💬, 💡, 📖, 👋, 🎲, 🔇, 🔊, 🎵, ☀️, 🌙, 🧠, ❌, ✨, ✏️, 🧽, 🪣, 💧, 🗑️ | none | need new drawings |
| ♞ ♜ (text in the icon lists) | Chat `knight`, `rook` pixel | only in lists, see below |

Existing drawn components a player can see: `StreakFire`, `FlagIcon` (`MatchMenu.tsx:43`), `LockIcon`, `CoinIcon`, `ChipIcon` (`SquadsBlocks.tsx`), `ChatEmoji` (8 pixel emoji, `chat-emoji.tsx`).

## Reaches players: emoji pictures (57 rows)

### Boss battle, God King and results (25)

| file:line | char | what it is | reuse | kind |
| --- | --- | --- | --- | --- |
| components/MovePanel.tsx:112 | 👑 | God King's move-list face when his portrait image is missing | God King portrait (fallback only) | emoji picture |
| components/BossDock.tsx:773 | 👑 (repeated) | God King charges (ults left) | crown pixel | emoji picture |
| components/BossDock.tsx:801 | 👑 (repeated) | God King charges (second place) | crown pixel | emoji picture |
| screens/Boss.tsx:489 | 🏆 | "You beat him!" | trophy pixel | emoji picture |
| screens/Boss.tsx:503 | 💀 | "Struck down" line | none | emoji picture |
| screens/Boss.tsx:507 | 🔥 | burn line | `StreakFire` Flame | emoji picture |
| screens/Boss.tsx:607 | 💀 | boss strike skull (the banner) | none | emoji picture |
| screens/Play.tsx:379 | 👑 | "He strikes the boss!" | crown pixel | emoji picture |
| screens/Play.tsx:450 | ⚡ | "Top 3" hint | none | emoji picture |
| screens/Crowd.tsx:485 | 👑 | "The God King has fallen" | crown pixel | emoji picture |
| screens/Crowd.tsx:491 | ⚡ | "He leaves you ⚡×N" | none | emoji picture |
| screens/Crowd.tsx:507 | 👑 | "The God King answers the call" | crown pixel | emoji picture |
| screens/Crowd.tsx:516 | 👑 | "God King plays …" | crown pixel | emoji picture |
| screens/Crowd.tsx:568 | ⚡ | "You: … ⚡" (power-up used) | none | emoji picture |
| screens/Crowd.tsx:643 | 👑 | "King" side of the poll | crown pixel | emoji picture |
| screens/Crowd.tsx:973 | ⏳ | vote step: waiting | clock pixel | emoji picture |
| screens/Crowd.tsx:973 | ⚡ | vote step: power-up | none | emoji picture |
| components/LastStand.tsx:303 | 👑 | "The God King's Last Stand" card title | crown pixel | emoji picture |
| screens/Final.tsx:85 | ❌ | "knocked out" line | none | emoji picture |
| screens/Final.tsx:131 | 👑 | final screen crown | crown pixel | emoji picture |
| screens/Results.tsx:168 | 🏆 | results trophy (1st) | trophy pixel | emoji picture |
| screens/Results.tsx:168 | 🥈 | results (2nd to 4th) | none | emoji picture |
| screens/Results.tsx:168 | ♟️ | results (5th and below) | happy pawn | emoji picture |
| components/Breakdown.tsx:128 | ⚡ | a move with a power-up | none | emoji picture |
| components/Breakdown.tsx:193 | ⚡ | a move with a power-up (best-move line) | none | emoji picture |
| components/RaceTower.tsx:181 | ⚡ | unused power-ups count | none | emoji picture |
| components/RaceTower.tsx:149 | 💡 | a practice or hint mark | none | emoji picture |
| components/LiveWindow.tsx:140 | 💀 (repeated) | boss threat in the mode label | none | emoji picture |

### Home, menus, settings, profiles and chat (29)

| file:line | char | what it is | reuse | kind |
| --- | --- | --- | --- | --- |
| screens/Home.tsx:241 | 🎲 | "Random boss" row | none | emoji picture |
| screens/Home.tsx:272 | 💀 (repeated) | boss threat on the boss list | none | emoji picture |
| screens/Home.tsx:564 | 🔒 | locked boss row | `LockIcon` | emoji picture |
| screens/Settings.tsx:408 | 📖 | "HunChess Handbook" link | none | emoji picture |
| screens/Settings.tsx:411 | 👋 | "Show the walkthrough again" | none | emoji picture |
| screens/Settings.tsx:419 | 💬 | "Feedback" link | none | emoji picture |
| screens/Settings.tsx:502 | 💡 | "marked 💡 on the leaderboard" | none | emoji picture |
| components/MuteButton.tsx:19 | 🔇 / 🔊 | mute toggle | none | emoji picture |
| components/MatchMenu.tsx:177 | 🔇 / 🔊 | mute row | none | emoji picture |
| components/MatchMenu.tsx:194 | 🎵 | music row | none | emoji picture |
| components/MatchMenu.tsx:222 | ☀️ / 🌙 | light and dark row | none | emoji picture |
| components/MatchMenu.tsx:313 | 🐞 | "Report a bug" row | none | emoji picture |
| components/Problems.tsx:43 | 🐞 | "Report a bug" kind | none | emoji picture |
| components/Problems.tsx:44 | 💬 | "Feedback" kind | none | emoji picture |
| components/Problems.tsx:45 | 💡 | "Suggest an idea" kind | none | emoji picture |
| components/PixelIcon.tsx:139 | ✏️ | icon editor: pencil | none | emoji picture |
| components/PixelIcon.tsx:140 | 🧽 | icon editor: eraser | none | emoji picture |
| components/PixelIcon.tsx:141 | 🪣 | icon editor: fill | none | emoji picture |
| components/PixelIcon.tsx:142 | 💧 | icon editor: color picker | none | emoji picture |
| components/PixelIcon.tsx:176 | 🗑️ | icon editor: clear | none | emoji picture |
| components/ChatPicks.tsx:279 | 🔒 | "🔒 In the shop" label | `LockIcon` | emoji picture |
| components/ChatPicks.tsx:295 | 🔒 | locked pack | `LockIcon` | emoji picture |
| components/SquadsParts.tsx:163 | 🤖 | bot seat tag | none | emoji picture |
| screens/SquadsMatch.tsx:979 | 🤖 | bot badge on a profile card | none | emoji picture |
| screens/Crates.tsx:912 | ✨ | "Purity … ✨" (shiny mark) | none | emoji picture |
| screens/Crates.tsx:1428 | ✨ | shiny item mark | none | emoji picture |
| screens/Crates.tsx:1595 | ✨ | shiny item mark (inventory) | none | emoji picture |
| styles.css:1635 | 🔥 | rank marker on `.t-elo.top` (CSS `content`) | `StreakFire` Flame | emoji picture |
| public-profile.ts:177 | 👑 | boss face fallback when a boss id is unknown (PublicProfile.tsx:341) | crown pixel | emoji picture |

The tables list 57 rows (25 in the first group, 32 in the second). Some rows carry two characters (Results, Crowd 973, MatchMenu and MuteButton), so the glyph count is higher.

## Reaches players: text symbols and text pawns (not pictures)

These are text characters, not emoji pictures. They are listed by character so the swap doesn't touch them by mistake.

| char | lines | where (examples) | note |
| --- | --- | --- | --- |
| ✕ | 36 | close buttons across Home, Friends, Sheet, Problems, MatchMenu, QuickChat, ChatPicks, RaceTower (`ChatNotice.tsx`, `Coins.tsx`, `Friends.tsx`, `TowerDesk.tsx` and more) | close glyph; a drawn ✕ would be a separate job |
| − (minus) | 31 | KingAttack, LastStand, GodKing (`−N` hit labels), Dash, LightsOut, Reveal, EndScreen, Hud, Duel, public-profile | math minus, not emoji |
| ✓ | 19 | EndScreen (done marks), SquadsMatch (locked in), InstallCard, TownChat, public-profile.css | check mark, text |
| → | 14 | Landing, Squads, godKing.ts ("your chances 55% → 12%"), Legal ("Settings → …") | arrow, text |
| ★ | 3 | Podium (`pod-star`), TowerDesk (leader) | star, text |
| ♥ | 1 | town/world.ts:1664 (Moo's heart in a bubble) | the Moo icons (`MOO_ICONS`, drawn) are the real heart; this line is a plain-text fallback |
| ⏱, ↩, ↶, ⋯, ∞, ≈, ↑, ↓, ＝, ⚙, ✦, ✧ | 1–3 each | Play (clock), AutoChess (undo), RaceTower (more), PowerUpButton (∞), Crates (sparkle, ✦ ✧), Crowd (＝), Crowd (⚙ menu) | text symbols |
| ♟ (text pawn, the fallback avatar) | 8 | Home.tsx:1017, Town.tsx:1494, QuickChat.tsx:80, PublicProfile.tsx:121, Colosseum.tsx:461, `global-chat.ts:76` (the chat's pawn sender) | the drawn `happypawn` could replace the fallback |

## Not reaching players, or not on a screen a player opens

| where | count | why |
| --- | --- | --- |
| `packages/core/src/chat.ts:115–203` (retired packs: `emoji-basics`, `emoji-chess`, `emoji-winter`, `emoji-royal`) | 26 | `chatSay` only looks up non-retired packs (chat.ts:250); retired lines are not drawn. Never reach players. Worth one test to confirm. |
| `packages/core/src/chat.ts:62–105` (`PIXEL_EMOJI`, `:name:` codes) | 8 | The chat's own emoji, drawn by `ChatEmoji`. Never stock. |
| `packages/server/src/alerts.ts` (10 lines) | 10 | Posted to the ops channel (Eric only). 🚨 📈 ✅ ☀️ 💬 🏆 are alert text. |
| `packages/server/src/fairplay-duel.ts:1314` (⚠️), `admin.ts`, `payments-admin.ts` | 4 | admin pages (admins only) |
| `components/BossDock.tsx:569, 580, 636, 658` (⚡ 🐟 🏆 admin test buttons), `:678` (🧠) | 5 | admins' testing controls (Hud comments) |
| `dev/god-king-preview.tsx:68` (🤡) | 1 | dev preview page |
| `server/src/text-filter.ts:40` (⍺ and the homoglyph table) | 1 | filter data, never drawn |
| `server/src/accounts.ts:116, 569, 779`; `chat-mod.ts:67, 123`; `settings.ts:7630`; `friend-bots.ts:50` | — | the account default ♟ and the emoji icon list (ICONS, 16 entries) and the bot icons (13 entries). Still shown to players who have an emoji icon (`UserIcon`, PixelIcon.tsx:9). See below. |
| `core/src/boss.ts` (30 lines) | 30 | Each boss's `icon`. Bosses with a kit (17 of them) draw their own portrait (`BossFace`, `BossArt`) and never show it. The 9 kit-less bosses (The Pawn Golem 🗿, The Bone Archer 💀, The Black Knight 🐴, The Storm Witch 🧙, The Tower Tyrant 🏰, The Frost Dragon 🐉, The Grandmaster Wraith 👻, The Demon Lord 😈, The Engine Eternal 👹) fall back to their emoji in `BossArt` (`BossPortrait.tsx:43`) if a tile shows them. Not playable (`isPlayable`). **To check:** whether any of those 9 reaches a select tile. |

## Notes for the drawing helper

1. **Legacy emoji icons:** `UserIcon` prints an account's emoji icon as text (PixelIcon.tsx:9). Accounts that picked an emoji icon from the old list still show it. A swap needs either a conversion (to the pixel set) or a fallback.
2. **Icon editor tools** (PixelIcon.tsx:139–176): all five glyphs are stock; they reach every player who draws an icon.
3. **Boss kit-less icons:** confirm whether any of the 9 reach a player's screen (see the last row above).
4. **iOS pawn:** the fallback ♟ text can render as color on iOS. The `happypawn` pixel is the natural swap.
5. **Scope note:** the chat's 26 retired stock lines are not drawn. Keep them out of the swap, or delete them when the retired packs are removed.

## Method

- Scan: `grep -P` over the listed paths, comment-only lines excluded (`//`, `/*`, `*`). Output saved as hits list (275 lines).
- Each line that reaches players was checked by reading the component that draws it (ChatPicks / QuickChat / UserIcon / BossArt / BossFace / MovePanel and the others named above).
- Counts are for `main` at 6c69f8ac, Dec 4, 2026. Not yet re-checked after any later merge.
