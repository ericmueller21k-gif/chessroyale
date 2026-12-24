# Layout fixes 19: five small ones

1. **A squads party's search (122):** a friend on the home screen reads the leader's search line over PLAY, such as "Bots fill the empty seats in your lobby after 60 s". It said "Tap a game mode to get started".
2. **Chat in a lobby on a phone (115):** a long message wraps, as in a match, and is read whole. The box keeps its size and older lines go up. The 50 v 50 queue uses the same chat, so it wraps there too. On a short screen (under 800 px tall) the queue's chat rows are closer, so two lines fit.
3. **The tower clerk's name tag (107)** waits while he talks, because his bubble covered it. The same goes for every shopkeeper with that bubble.
4. **Chat while the account loads:** the global chat keeps its box, with no words and its controls greyed, until we know. It said "Chat is off". The fix is in `chatOn()`, which now has a "not known yet" answer, and each of its readers handles it.
5. **The first seconds after a deploy:** when a file's name was answered with the app's page, "Couldn't load the game" or "This screen didn't load" stayed until a tap, even once the file was right. The game now asks once more by itself after 5 s.
   - The opening screen loads the page again if the server answers.
   - Any other screen asks for its file alone. If that fails too, the page loads again, because Safari and older Chrome keep a failed file. This never happens at the home address, where a match on its way in would be lost.
   - All of these share one limit of a reload a minute, so there is no loop. If the file is still wrong after that, the line stays, with Try again.

**New text:** none. **New setting:** `FRONT_DOOR.loadAgainMs`, 5 s.

**Eric's wishes:** no comment, decision or history note shows he asked for any of these to look as they did.

**Changed checks, old to new** (none removed)
- `squads-play.spec.ts`: the two players' squads were compared once. Now the friend's is polled until it matches, since the friend has just come back from home.
- `loadbar.test.ts`: checks index.html's 5 s number too.

**New checks:** `squads-play`, `lobby-chat`, `moo-home`, `battle-tower` and `global-chat` for 1 to 4. All failed on main. `install.spec.ts` has six for 5: the app's script, a screen's file, and a screen's file in a browser that keeps a failed one, each right again after 3 s or never right.

**Touches files in flight:** `Home.tsx` (one line), `QuickChat.tsx`, `account.ts` (one function exported, no logic), `styles.css` (the short queue's chat), and `GlobalChat.tsx`, `chat-on.ts`, `chat.ts`, `duel.ts` and `Settings.tsx`, which `claude/signup-password` changes too.

**Lane:** targeted. The impact map says full, only because of the export in `account.ts`: the director decides.

**Tested here:** typecheck, the app's and core's unit tests, and the specs above. Not tested: a real iPhone, CI's older Chromium (its way of keeping a failed file is imitated in the test), and Zebra's shopkeeper talking. The queue's closer rows have no check of their own, only the stills. Stills, eight key sizes in light and dark: branch `stills/layout-fixes-19`, 97237d34d.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRs2MYiGmN7JRJQ5hXn
