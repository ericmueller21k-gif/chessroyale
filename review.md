# Chat and player safety: a fresh-eyes review

Main at `7d441301`, Dec 3, 2026. Read: the area pages, `text-filter.ts`, `typed-chat.ts`, `global-chat*.ts`, `town-chat*.ts`,
`chat-mod.ts`, `friends.ts`, the lobby's chat relay, `reportPlayer`, the age gate, `Legal.tsx`. Probes:
`probes/chat-safety.probe.test.ts`, 15 tests that each state what a player would expect; all 15 fail on main (copy it into
`packages/server/test/` and run it with vitest). Not done: no live server, no real phone. The app-side claims come from reading
and grep.

**The root of it.** Moderation was designed on Oct 16 for preset lines ("Chat is preset lines only": `settings.ts:4793`,
`chat-mod.ts:3`). On Nov 7 free text was turned on in the global chat, every lobby and every match. Report-a-line, Remove and the
kill switch were built for the town on Oct 28 and never followed.

## 1. The gaping issues, worst first

1. **Typed harassment outside the town can't be reported, seen or removed.** Type at someone in a 50 v 50, a 1 v 1 or the global
   chat. Their menu has Profile and Mute (no "Report" in `GlobalChat.tsx` or `QuickChat.tsx`). The profile's sheet offers
   "Cheating", "Offensive name or icon", "Something else" (`settings.ts:5873`) with no note and no words attached; the words are
   gone with the lobby. The moderator gets a watch case with nothing to read. Only the town has Remove (`api.ts:1004`); a global
   line stays up to 24 hours for every newcomer unless the sender's name and icon are reset (`admin.ts:760`). Nothing alerts
   anyone to a report, and there is one moderator.
2. **The filter is a short word list, and what worries a parent passes.** Passing today: "kys", "kill yourself", "i will rape
   you", "send nudes", "are you a girl? how old are you", "where do you live", "gas the jews", "add my snap joey_2011", "ig:
   joey_2011", "d1scord joey", "whats app me", a phone number spelled in words or sent three digits a message
   (`text-filter.ts:162`, `:228`, `:253`). Probe section 1. A list will never close this; see 4.
3. **The name is an unfiltered message to everyone, and a chat ban doesn't touch it.** Names get the slur list only
   (`accounts.ts:583`): "snap: joey_2011", "kys loser", "ur mom is a slut", "dm 4 nudes", "FuckYou" all save. No cooldown on a
   change (the only limit is 1,200 requests a minute). The name then shows on 100 scoreboards, in "X has entered the town." (sent
   to too-young devices too, `api.ts:411`), in friend requests and on an invite toast. A chat-banned player renames freely, and a
   moderator's reset (`chat-mod.ts:62`) is undone by the player in one request. The drawn icon is the same hole with pictures.
   Probe sections 2 and 4.
4. **Impersonating staff.** Only "HunChess" is reserved (`text-filter.ts:293`). "Admin", "Moderator", "Support", "System" save,
   as do a blank name (U+3164) and one with a right-to-left override. Names aren't unique, so anyone copies a player's name and
   icon. "Moderator: send me your login code" is one rename away.
5. **A chat ban costs two minutes to shed.** It's by account only. A new email types at once: no account age, games played or
   device link, unlike fair play's bans. Or Settings, Delete account, sign up again on the same email: the "no end" ban is
   deleted with the account (`account-data.ts:367`). Probe section 4. Block and mute fall the same way: both are by account id.
6. **Block doesn't keep anyone away.** The server reads `blocks` only in `friends.ts`. A blocked player still opens your profile
   (online now, last seen, recent matches), finds you in search, is paired with you in 1 v 1, watches you walk the town with your
   name tag, and reads every line you type. Mute lives in one browser's storage (300 entries) and is gone on the next device.
7. **Flooding.** Global chat: no repeat rule, so one account says the same thing every 5 s forever (the town refuses it). 50 new
   accounts push out all 50 kept lines in 10 s; 75 hold everyone else at a 10 s delay or "Chat is busy" (`global-chat.ts:182`).
   A match's typed chat has the 5 s gap alone: no repeat, no burst, and typed lines may go to "all" (`typed-chat.ts:70`). Probe
   section 3. Invites: anyone may invite anyone by default (`friends.ts:282`), again every 30 s, 60 an hour, each a 20 s toast
   under the sender's free-text name.
8. **Young players.** An honest "under 13" is well fenced: no online play, no typed lines. The fence is that one cookie. A child
   who never taps Sign up was never asked: they read typed lines in the global chat and in their daily 50 v 50 once they tap
   "Turn on chat". A child who lies gets everything, which Eric accepted. That leaves 13 to 17 year olds with adults, items 1 to
   7 above, and online status and invites from everyone on by default.
9. **Chat is readable with no session.** `GET /api/live?chat=0` and `?town=0` return typed lines with account ids, names and
   ratings to any request without `hc_age=under` (`api.ts:393-412`). Before launch Zero Trust hides it; after, anyone logs it.

## 2. Promised, and not done

- Terms (`Legal.tsx:477`), "No slurs, hate, swearing, links or contact details in any chat. The filter refuses them, and a
  moderator can take a message down." Item 2; and a message comes down only in the town.
- Handbook (`content.ts:348`), "Slurs, swearing, links and contact details are blocked." Same.
- Privacy, "If someone reports a message, the report keeps its words." Only a town message can be reported.
- Terms, names: no personal information, nothing sexual or harassing, don't pretend to be us. Nothing checks any of it.
- Friends (`Friends.tsx:326`), "Show when I'm online … Off: nobody sees it." The town still announces you by name and shows your
  pawn; nothing there reads `hide_online`. Probe section 5.
- `docs/areas/chat.md:82` and `:97`: guests "never ask for or get players' lines", reading is for "a signed-in reader". The code
  gives the town's lines to anyone (Eric's call on #542; the page is stale). Its Moderation section still opens "The preset
  lines are all friendly".

## 3. What doesn't earn its place, and what's missing

Doesn't earn it:
- The filter's cleverness. 300 lines of look-alike alphabets, spaced letters and ROT13 guard about 60 words, while "kys" walks
  through. It's effort spent on the attack that matters least.
- The global chat's bots (`GLOBAL_CHAT_BOTS`): a room padded with fake people teaches players it's unwatched. Already marked to
  go at launch.
- The global chat's server-wide cap and line: it protects the room from honest crowds and hands spammers a way to hold it.
- Typed lines to "all" in a 50 v 50: 100 strangers, and it lets a team's plans leak past the Team/All rule the quick lines keep.

Missing:
- Report on any typed line, everywhere, with the server's copy of the words and the lines around it.
- A kill switch for typed chat that needs no deploy (`CHAT_TYPED` is a constant; only the town has a pause).
- A moderator's hold on a name and icon, a cooldown on renames, and reserved staff words.
- A chat ban that follows the device and the email, as fair-play bans do.
- Earned typing: an account types to strangers after some games and days.
- Block enforced on the server: profile, search, invites, pairing, the town.
- An alert when a report arrives, and a second moderator.
- Safer defaults: invites from friends only; online status off for new accounts.

## 4. The one change I'd make first

Turn typed chat off outside the town today (`CHAT_TYPED = false`; the quick lines come back as built), and turn it on again only
with one shared piece every typed line passes through: report a line with its words kept server-side, a moderator's remove, a
pause switch, a repeat rule, and typing earned by account age. The town already has four of those five. That one move closes
item 1, shrinks 2, 5, 7 and 8, and makes the terms true. Then fix names (item 3), which need the chat filter, a cooldown and a
moderator's hold whatever happens to chat.
