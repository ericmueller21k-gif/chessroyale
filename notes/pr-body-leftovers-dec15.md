## Leftover asks (Dec 15): a party keeps the screen awake; ▶ ↩ ™ stay plain type on an iPhone

**What changed**
- The screen stays awake while a party waits on its own screen: Squads' party sheet, the Boss Battle screen with your party, and 50 v 50's party screen. It already stayed awake in queues, lobbies and matches (App.tsx `useWakeLock`). Being in a party while on another screen doesn't keep it awake.
- `:root { font-variant-emoji: text; }` (styles.css): the marks we keep as type (▶ ↩ ™) now draw as type on an iPhone, instead of as its color emoji.
- Re-checked, already fine on main (Dec 11, #1382):
  - The tower result's "Victory!" and "Floor N cleared!" are centered: the letters are within 0.6 px of the middle at every key size, in both themes.
  - Big Boy speaks only after his toss.
  - The tower shop's pool is wider. Its draw stays fixed for each floor, by design.

**What players see**
- The phone doesn't dim while you wait in a party.
- On an iPhone, ▶ and ↩ on buttons read as plain arrows.
- Nothing else changes: Chromium draws the same pixels.

**Checks changed (old → new)**
- e2e/friends.spec.ts "50 v 50 Party (Eric, Nov 16)": adds a stand-in Wake Lock on Ann's page and checks it's asleep on home and awake on the party's screen. New checks only; nothing removed.
- packages/app/test/chat-emoji.test.ts: adds "the marks kept as text are drawn as type on every phone". New.
- None of these guards a rule in docs/rules/eric.md.

**Lane:** targeted (App logic plus one CSS line).
**Stills:** branch stills/leftovers-dec15.
**Decisions:** docs/decisions/2026-12-15-wake-lock-parties.md, docs/decisions/2026-12-15-marks-as-type.md.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
