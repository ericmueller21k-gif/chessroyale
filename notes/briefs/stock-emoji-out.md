# No stock emoji on screen: our own pixel art instead (Eric, Dec 4)

Effort high (small drawings Eric reviews, across many screens). Opus. Push WIP at each real step.

## Eric's words (Dec 4)
"Send me a picture of this fire thing. I just want to make sure it wasn't like a stock fire emoji you used, because that'd be shit."
The streak flame was our own drawing, but the director then wrote "I see a stock 🔥 emoji in a few places too. Checking where those
show", and nothing came of it. Since Dec 4 our own 8 pixel emoji are the default in chat; the phone's built-in emoji are gone there.

## What's there (director's scan, Dec 11: stock emoji outside comments in packages/app/src)
👑 ×12 (public-profile.ts, MovePanel, LastStand, BossDock, ...), 🤖 ×4 (SquadsParts.tsx:163 the bot seat marker, SquadsMatch.tsx),
🐞 💬 💡 (Problems.tsx: the report buttons; Settings.tsx; RaceTower.tsx), 🔇 🔊 (MuteButton.tsx), ✏️ 🧽 🪣 💧 🗑 (PixelIcon.tsx, the icon
editor's tools), 🐟 🏆 🧠 (BossDock.tsx, Hud.tsx, Results.tsx, Boss.tsx), 💀 (LiveWindow, Home, Boss), 🔒 (ChatPicks, Home), 🎲 (Home),
🥈 (Results), 📖 👋 (Settings), 🔥 (Boss.tsx:521, PublicProfile.tsx:592). Re-scan yourself (also ✕, ★ and other dingbats: decide which
are text and which read as stock art), and check each one in place: some may be keys or text never shown.

## Job
1. List every stock emoji a player (or Eric as admin) can see, with its screen. Skip dev-only previews (src/dev/).
2. Replace each with our own pixel art, reusing what exists first (the chat's 8 pixel emoji, the pixel icons already drawn for the
   shop, tower and menus, BossPortrait); draw new ones only where nothing fits, in the game's pixel style and palette. One small shared
   way to draw them (a component or the existing icon one), not one per screen. A glyph that is plain text (✕ on a close button,
   arrows) can stay if it reads as type, not art: say which you kept and why.
3. Nothing shifts (docs/rules/eric.md): each icon keeps the box and place its emoji had, so no row or button moves. Accessible names
   stay (aria-label/title).
4. Stills: one sheet per changed screen at a phone and a computer size (`node scripts/key-sizes.mjs <out.png> <path>` where it applies),
   before/after side by side. Stills on a `stills/stock-emoji-out` branch, never under docs/.
5. Tests: one focused check in an existing spec or unit test that fails if a stock emoji comes back in the app's rendered code
   (for example a unit test scanning packages/app/src outside comments and src/dev, with an allow-list of the glyphs you kept as text).
   This guards the cause: new code reaching for an emoji.

Before you start: run `node scripts/impact.mjs <the files you plan to change>` and read what it names (area pages, the lessons, Eric's
rules). Before pushing, `node scripts/impact.mjs --diff`. In your report, say what it printed that you used, what it missed, and about
how long it saved or cost you.

Lane: light-to-targeted (markup and small art; no logic). Branch: `git fetch origin main && git checkout -B claude/stock-emoji-out
origin/main`. PR body at most 40 lines, written to `notes/pr-body-stock-emoji-out.md` on claude/director-notes (rules-common's
hand-off; never `.pr-body.md` or `.done` on your branch), then report to the director, session_01JuCWRsjucXVmvWfxQAC7Dn, by
send_message. A decision note of about five lines. Read notes/briefs/rules-common.md (branch claude/director-notes) first. Locally run
only the tests you write; CI runs the rest. Commit messages end only with your Claude-Session line. American English.
