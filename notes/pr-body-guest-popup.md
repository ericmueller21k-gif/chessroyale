## Guest pop-up: "Play as a guest" asks first

Eric, Dec 15: "when somebody clicks guest, just like a pop-up ... guests can play limited modes for 15 minutes and cannot play versus other players ... to protect ... the integrity of the game ... and then there's just like an okay or I understand".

**What changed**
- `Landing.tsx`: "Play as a guest" opens a pop-up. Only its "I understand" does what the link did before (the `/api/auth/guest-start` count, then in). Escape, the ✕ or a tap outside closes it, and nothing is sent.
- The pop-up reuses the sign-up prompt's card and scrim (`fd-sheet su-card`): `role="dialog"`, `aria-modal`, labeled by its title, focus on "I understand".
- `GUEST_LINES.popup` (core/guest.ts): "Guest play is limited" / "Guests can play the first 3 solo boss battles for 15 minutes. They can't play against other people. An account makes cheating much harder, which keeps every match fair." / "I understand". The numbers come from `GUEST`.
- Docs: a line in docs/areas/hub.md; docs/decisions/2026-12-15-guest-popup.md.

**What players see:** the pop-up, centered at every key size, light and dark. Sheets are on branch stills/guest-popup, and the director checked each cell.

**Checks changed (old → new)**
- Every spec that tapped "Play as a guest" to get in (landing, age-gate, quests) now uses `playAsGuest()`, which taps it and then "I understand".
- New in landing.spec: the pop-up shows the trial's minutes; Escape closes it and sends nothing; "I understand" takes you in and sends one POST.
- None of these guards a rule in docs/rules/eric.md.

**Lane:** light (markup, copy and one small state).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
