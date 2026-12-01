Copy sweep (Eric, Dec 1): what players read, in plain sentences, each fact said once. Light lane, one PR. Rules: `docs/rules/writing.md` (#1123).

**What changed**
- **Handbook** (all but Chess first): bold-sentence points instead of colon labels; dropped what Chess first already says (server checks, bots play like people), chess basics ("how a game ends") and lines the screen shows (Tap 1 v 1, then PLAY).
- **Privacy policy and terms:** the same data, rights and retention, said once (duplicate "Why we're allowed to" merged; chat durations were in both "what" and "kept"); mechanics dropped (hashing, tries per code, check-in rates, legacy columns). Every retention period is unchanged.
- **Screens:** Settings sub-lines, Squads rule lines, the bug/feedback sheet, install card, boost crate, the spectate line, the landing FAQ.
- Not touched: Chess first (#1123), Eric's chat opt-in notice (word for word), characters' lines, the internal handbook.

**Words** (Handbook, before → after): Chess first 272 → 272 · 1 v 1 140 → 132 · 50 v 50 216 → 220 · Squads 122 → 128 · Bosses 325 → 320 · Fair play 143 → 111 · Crates 268 → 266 · XP 113 → 119 · total 1,599 → 1,568. Privacy policy about 4,180 → 3,030; terms about 900 → 850.
The Handbook didn't get a third shorter: most of what's left is data a player needs and the tests or terms require (the vote options, every boss's powers, the odds tables). Its prose was rewritten from fragments into sentences, which costs a few words.

**Five examples**
1. Privacy, chat: "Chat is preset lines and emoji, except in the town square, the global chat and match chat, where signed-in players type. …" (three paragraphs) → "Your messages, with your name …" and one "Kept:" line: "Town square messages are never stored: each is gone after 5 minutes."
2. Fair play: "Engine help is cheating. So is help from another device or another person." → "Help from an engine, another device or another person is cheating."
3. Settings, Chat: "Players' typed messages: the global chat on a computer. Off by default; … Kept with your account." → "Messages other players type. We filter hate speech and slurs, and you can report anyone by tapping their name."
4. Squads, Pairs: "…a coin plays one. Pick the same move and it plays for sure: a token." → "…a coin decides which move plays. If you both pick the same move, it plays for sure and uses a token."
5. Feedback sheet: "Just your note: nothing else is sent." → "Only your note is sent."

**One meaning change:** the landing FAQ said fair play's "automatic checks … are being built next". That was out of date, so it now says what happens today (moves checked, flags, a person reviews).

**Changed checks (old → new; none guards a rule in `docs/rules/eric.md`)**
- `handbook.test.ts`, "no engine internals": device sentences ["So is help from another device…", "Our server opens crates, never your device."] → ["- Help from an engine, another device or another person is cheating."]; crates "…never your device." → "Our server opens every crate."
- `town-chat.spec.ts`, privacy and terms: "Chat is preset lines … where signed-in players type." → "A filter refuses slurs, swearing, links and contact details, …"; the two 5-minute sentences → "Town square messages are never stored: each is gone after 5 minutes."; "…: they're the other player's." → "…, which are the other player's."; terms "In the town square: no slurs, …" → "No slurs, hate, swearing, links or contact details in any chat." Still checks 5 minutes, not 60 seconds, the report keeping words.
- `age-gate.spec.ts`: "Nothing you type." → "Only details of this screen and device are sent, to help us fix bugs."

**Tests run:** typecheck; app unit tests (3,280 pass); e2e locally: handbook, landing, age-gate (under 13), town-chat's privacy check, phone and desktop where the spec runs both.
