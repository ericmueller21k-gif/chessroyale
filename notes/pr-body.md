Copy sweep (Eric, Dec 1): what players read, in plain sentences, each fact said once. Light lane, one PR. Rules: `docs/rules/writing.md` (#1123).

**What changed**
- **Handbook** (all but Chess first): bold-sentence points instead of colon labels; dropped what Chess first already says (server checks, bots play like people), chess basics ("how a game ends") and lines the screen shows (Tap 1 v 1, then PLAY).
- **Privacy policy:** rewritten at the category level a player understands (11 entries, from 17): categories, purposes, how long, who sees it, rights. Dropped line counts, step counts, minutes held in memory, rate-limit counters, device classes and fair play's signals (the browser marker is now "a random identifier stored in your browser"; the ban hash a "fingerprint"). Every period in days or "until you delete your account" stays as the code keeps it; "Why we're allowed to" (it was there twice) is one section.
- **Terms:** the chat-scoping sentence is gone, and "tap their name to report" is said once instead of three times.
- **Screens:** Settings sub-lines, Squads rule lines, the bug/feedback sheet, install card, boost crate, the spectate line, the landing FAQ.
- Not touched: Chess first (#1123), Eric's chat opt-in notice (word for word), characters' lines, the internal handbook.

**Words** (Handbook, before → after): Chess first 272 → 272 · 1 v 1 140 → 132 · 50 v 50 216 → 220 · Squads 122 → 128 · Bosses 325 → 320 · Fair play 143 → 111 · Crates 268 → 266 · XP 113 → 119 · total 1,599 → 1,568. Privacy policy about 4,180 → 1,800; terms about 900 → 850.
The Handbook didn't get a third shorter: most of what's left is data a player needs and the tests or terms require (the vote options, every boss's powers, the odds tables). Its prose was rewritten from fragments into sentences, which costs a few words.

**Five examples**
1. Privacy, chat: "Chat is preset lines and emoji, except in the town square, the global chat and match chat, where signed-in players type. …" (three paragraphs, 250 words) → "Your chat messages and your name …" and "Kept: match chat is gone shortly after the match ends. The global chat keeps only recent messages, and town square messages aren't stored. …"
2. Fair play: "Engine help is cheating. So is help from another device or another person." → "Help from an engine, another device or another person is cheating."
3. Settings, Chat: "Players' typed messages: the global chat on a computer. Off by default; … Kept with your account." → "Messages other players type. We filter hate speech and slurs, and you can report anyone by tapping their name."
4. Squads, Pairs: "…a coin plays one. Pick the same move and it plays for sure: a token." → "…a coin decides which move plays. If you both pick the same move, it plays for sure and uses a token."
5. Feedback sheet: "Just your note: nothing else is sent." → "Only your note is sent."

**One meaning change:** the landing FAQ said fair play's "automatic checks … are being built next". That was out of date, so it now says what happens today (moves checked, flags, a person reviews).

**Changed checks (old → new; none guards a rule in `docs/rules/eric.md`)**
- `handbook.test.ts`, "no engine internals": device sentences ["So is help from another device…", "Our server opens crates, never your device."] → ["- Help from an engine, another device or another person is cheating."]; crates "…never your device." → "Our server opens every crate."
- `town-chat.spec.ts`, privacy and terms: "Chat is preset lines … where signed-in players type." → "A filter refuses slurs, swearing, links and contact details, …"; the two 5-minute sentences → "town square messages aren't stored." (the 5 minutes is no longer quoted: the director's call, Dec 1, on in-memory minutes); new "Messages and names the filter refuses aren't kept."; "…: they're the other player's." → "…, which are the other player's."; terms "In the town square: no slurs, …" → "No slurs, hate, swearing, links or contact details in any chat." Still checks not 60 seconds and the report keeping the words.
- `age-gate.spec.ts`: "Nothing you type." → "Only details of this screen and device are sent, to help us fix bugs."

**Tests run:** typecheck; app unit tests (3,280 pass); e2e locally: handbook, landing, age-gate (under 13), town-chat's privacy check, phone and desktop where the spec runs both.
