# Chat: quick chat, lobby chat, global chat, the town square's typed chat, moderation

Lane: `social`.

## How it works today

- **Typed chat** in the town square (Oct 28), the global chat and, since Nov 7, every match's and lobby's chat for a player who may type
  (signed in, chat on, not too young; `typed-chat.ts`, [docs/decisions/2026-11-07-typed-chat-everywhere.md](../decisions/2026-11-07-typed-chat-everywhere.md)):
  the field and our `:name:` emoji replace their quick lines. **One chat for everyone** (Dec 3, [docs/decisions/2026-12-03-guest-chat-view.md](../decisions/2026-12-03-guest-chat-view.md);
  Eric: guests "don't get some different chat version. They just aren't allowed to chat."; "the underage can just read like guests"):
  everyone else sees the same field, greyed with why (`MatchChat.typeLock()`). A guest sees "Sign in to chat." and a device answered
  "too young" "Chat is read-only." (never an invitation to sign in or change the age); both read players' typed lines
  once chat is on, as in the global chat. With chat off the field says "Turn on chat" (a screen reader hears "Turn on chat to read.", or "Turn on chat to type." for a
  signed-in player), and a tap on it turns chat on (the notice first, once). The Team / All switch is greyed with it. The server refuses
  anything a guest or a too-young device sends, typed or a quick line. **Who may send is each socket's own mark** (Dec 4, the review of
  #1228; `typed-chat.ts` `socketRefusal`): a lobby's and a 1 v 1's Durable Object mark a socket as it opens, `typer` for a signed-in
  account on a device not too young and `young` for a too-young device, from the session and the device's age answer and never from a
  message. A `chat` message from a socket with no `typer` mark is refused before anything is read and before the room sees it, and the
  answer goes to that socket alone. So a socket that never said hello sends nothing, and one account on two devices, one of them too
  young, sends only from the other. The seat keeps only whether its account's chat is on (`TypedSeats.may`, read on a `typer` socket's
  hello or chat switch). The mark is as strong as the age gate: a hand-made client that leaves the `hc_age` cookie out is a `typer`.
  Squads relays no chat, and a raid is a lobby. Typers' quick lines and picked emoji are
  behind the field's quick chat button; a quick line sent closes them, and on a phone the field's popover too. On the 1 v 1's end page
  the button holds the post-game lines in their place ("GG", "Well played", "Thanks!", "Rematch?"; `QUICK_CHAT.postGameLines`, Dec 4). Everywhere else a message is the id of a line from a fixed list (a phrase or an emoji). The server
  relays only known lines the sender owns, within the limits; names come from the lobby or the account, never from the
  message. What players can abuse is how they use the lines (spam, taunts), their name and their icon: see
  Moderation below. Squads has no chat, nor does a match of one seat (Santa's refereed match: `oneSeat`, game.ts; Dec 20). Ranked 1 v 1 has the match's quick chat, one channel for its two players
  (no teams), with mute by account and the chat ban read as each player connects ([ranked.md](ranked.md)); typed as everywhere
  (Nov 25: its bridge dropped the typed text, fixed), and a typer is told when the other player won't see the line ("Bo hasn't
  turned on typed chat, so they won't see this." / "Bo has chat off, so they won't see this."; never for a mute).
- **Chat turned on mid-match** (the chat options' "Typed chat"): the match tells the server only once the account's `chat_on` is
  saved (`chatOnSaved`, set before the switch shows), since the server reads it to let you type (Nov 25: told before the save, typing
  stayed refused for the rest of the match). [docs/decisions/2026-11-25-duel-vote-and-chat.md](../decisions/2026-11-25-duel-vote-and-chat.md).
- **Quick chat in a match.** A chat button and panel in the places the design names (the match screens are the
  director's: no change to the board, clock, picks or reveal). Four groups of phrases: Hello and Sporting can go to
  everyone (the Team / All switch); Reactions and Plans stay inside your team, so plans stay secret. Emoji can go to
  everyone and float up from the sender's scoreboard row. On a phone's 50 v 50 the chat is a tab in the scoreboard's
  header (Black · White · All · Chat; the unread count shows on Chat while the scoreboard is up): Chat replaces the
  scoreboard in the same box and "‹ Back" returns to it (`KeptBox` / `CrowdBox`, `components/QuickChat.tsx`: one element
  for the whole match). The Team / All switch sits in that header beside Back, so both labels fit whole down to 320 px
  (`e2e/panel.spec.ts`). The tab has no rows of buttons (Eric, Nov 1): "T" (Quick phrases, or the field) and the drawn emoji button
  in its header, left of "⋯", open the picks under the feed, which ends above them (Dec 24); a send, the button again or a tap elsewhere closes them
  (`e2e/chat.spec.ts`). Solo's 50 v 50 has chat too (Nov 1): `SoloLobbyChat` carries on into the match with teams, and the
  bots chat as online plus, now and then, a teammate's everyday pick (`QUICK_CHAT.botChatter*`), never on the cut screen
  (docs/decisions/2026-11-01-crowd-steady-box.md). Elsewhere (a
  computer, a raid, Classic) a phone's space under the board is split between the scoreboard and chat, one view at a
  time, never an empty box.
- **A battle panel's Chat tab (Dec 24)** has no title of its own, and its ⋯ stands on the tabs' row: styles.css, `.bp-chat`. A 1 v 1's chat is
  `qchat-full` too and keeps its header, so a rule for the panel starts with `.bp-chat` (its ⋯ once lay over the 1 v 1's Match options).
  Its open quick lines scroll, its emoji are one row (four across at 205 px or less, scrolling), and the typing row stays at the panel's
  foot. A minimum height goes on `.qfeed-wrap`, never on `.qfeed`, which is absolute: the messages lay over the lines and took their taps.
- **A narrow typing row on a touch screen (Dec 24):** the quick lines, the emoji and Send are always there, narrower on a row of 230 px or
  less. At 210 px or less Send is an arrow, still named Send (styles.css, the touch rules). Guard: `e2e/boss-dock.spec.ts`, "a battle with
  others on a phone".
- **Nothing of chat over or above the board** (Eric, Nov 4: "delete it, chat stays in the chat box below, not above the
  board, never approved that"; docs/decisions/2026-11-04-crowd-votes-afk.md). The new-message bubble (the newest line
  for a moment under the top bar while chat was hidden), its two switches (Settings' "New-message bubble", the chat
  options' "Show new messages as a bubble while chat is hidden") and its pref (`brc.chatBubbles`) are gone, in every
  mode: a line shows only in the chat box or tab (and an emoji's float on the scoreboard); while chat is hidden the
  Chat tab counts what's new. e2e `chat.spec.ts` watches that nothing of a new line shows outside the box.
- **A message is read whole** (Dec 24): wherever a match's, a lobby's (a phone's too, and the queue's) or an end page's feed scrolls it wraps, the feed keeping its size; a phone's split feed (`.qfeed.fit`) keeps one row a line. The match's
  and the global chat's fields stop at the server's limit (`GLOBAL_CHAT.maxChars`, counted as the server does: `cutTownText`), an emoji code that won't fit left out.
- **"Turn on chat?"** (`ChatOptIn.tsx`) opens over the phone's chat sheet too (Dec 24: it opened behind it, and the tap did nothing).
- **Until the account is known** (`accountUnknown`: past the 4 s the splash waits too, until the load answers or fails) `chatOn()` (chat-on.ts) is null, neither on nor off: the global chat keeps its box with no words, its field and switches greyed (Dec 24; it said "Chat is off").
- **The town square's chat log** is its own thing (a fading log in the top left of `/town`: the bosses' and kids' chatter,
  and signed-in players' typed messages, below): its look in [town-square.md](town-square.md), "The chat log". Since Nov 12 the
  server also says "Ann has entered the town." when a player comes in (once per visit, a quick reconnect skipped, a burst as one
  line; a device marked too young read these lines alone from Nov 12 to Dec 3, and reads every line as a guest does since), and the box's foot shows a faint "Tap here to type" / "Click here to
  type" while you aren't typing (`docs/decisions/2026-11-12-town-chat-hints.md`). Since Nov 20 a Battle Tower party open to the town
  posts "Ann is looking for 3 more to climb the Battle Tower" (`sys` "party", its code in `party`), with **Go to the tower** after its
  words (Eric, Nov 20: a press there is the button's, never the box's, his exception to the typing rule; it takes you to the tower's
  clerk, whose card lists the open parties; greyed inside another building); the party's Durable Object takes it out again when the party fills, starts or its
  leader leaves, and only that party's own line (`removeParty`: a restart starts the numbers again). Since the review of #835: one line
  an account (a newer replaces the older), a new one at most every `TOWER_PARTY.openGapMs` (a minute); the leader passes the town chat's
  checks first (not banned, no moderator's chat ban, the chat not paused: `townPartyPoster`) and the line carries their account's name;
  a deleted account's or a name reset's party line goes with their other lines ([battle-tower.md](battle-tower.md), "The party").
  Since the delta review of #835 the party line carries its leader's account (`from`; still no name to tap): muting or blocking the leader
  hides it, and the leader's profile reports them. "Go to the tower" is greyed on the street while a boss's challenge plays. A boss
  challenge's lines ("Ann challenged Alfil!" and its result) carry the challenger's account the same way since Dec 4, at most one start
  line an account every `TOWN_CHAT.challengeGapMs`, and a result only for a battle the server counted
  ([town-square.md](town-square.md), "The server's lines in the town's chat"). The Hidden Boss's line ("Ann, Bo, Cy and Di are
  fighting the Hidden Boss.") names four accounts and carries none; it is each one's "challenged" line, with the same wait (the review
  of #1231, S-4).
- **Your picks.** Each player's profile chooses which lines they see in their games: up to `QUICK_CHAT.maxLines`
  phrases (8 since Dec 13: 10, then 7, then 8 the same day, so the 1 v 1's start shows them a square each along your whole third rank,
  a to h; [2026-12-13-eight-lines.md](../decisions/2026-12-13-eight-lines.md)) and `maxEmoji` emoji (the defaults until they choose:
  good luck, have fun, let's go, nice move, wow, oops, GG, thanks; the crowd's three plans left them with the cap of 7, and "Let's go!"
  came in with the 8th). A stored list longer than the cap reads as its first `maxLines`; a stored list of 7 stays 7 until the player
  adds one. The profile counts "n/8". Bots use the whole list. On a narrow phone the field's hint gets smaller words, never under 8 px (Dec 24).
- **The 1 v 1's start** (Dec 13, [2026-12-13-duel-start.md](../decisions/2026-12-13-duel-start.md); [ranked.md](ranked.md), "the
  start"): from the vote's result to the first move, your picked lines are buttons on your side of the board and a tap says the line
  from your pawn in a speech bubble (the town's look); the other player's lines come from their pawn. It's the game's chat (the app's
  `DuelTalk`: the same relay, limits, mutes, ban and reports, and the line in the chat box too), so the buttons gray as the chat's own
  quick lines would (a guest, a device too young, chat's opt-in off: a tap asks to turn it on; chat off, which shows no bubbles). The
  one place a line shows over the board: Eric's named exception to "chat never over the board" (docs/rules/eric.md).
- **Packs.** Free packs everyone has; more are sold in the shop (`QUICK_CHAT.packPrices`; `core/shop.ts` lists them
  as "chat" items; the shop's tab is off since Nov 8, `CHAT_PACKS_SHOP`).
- **No system emoji in chat** (Dec 3). Quick chat's emoji are our 8 pixel emoji (`PIXEL_EMOJI`, the free pack `emoji-pixel`, ids `px-*`,
  each line's text its `:name:` code), drawn by `ChatText` wherever a line shows: the feed, the buttons, the profile's picks, the
  scoreboard's floats and the global chat. The Unicode emoji packs (Basics, Chess, Winter, Royal) are `retired`: their lines resolve
  nowhere (a match refuses them as unknown), the packs count as nobody's, saved picks of them fall back to the defaults, and the server
  refuses buying one. What anyone owns stays in stored data. The paid three are to be redrawn as pixel art (the item-builder lane).
- **Limits** (the server enforces, the app mirrors): `minGapMs` between messages, a burst limit, no repeating a line
  within `repeatMs`. Sounds are quieter than a move and follow the mute switch.
- **Blocked players** (a profile's Block button, [accounts.md](accounts.md)): their lines never show, in the
  global chat (by account) and in quick chat in a match (by their seat's account, `uidOf`): `MatchChat.hidden()` is
  muted or blocked. Hidden in the app only, so it costs the server nothing.
- **Bots chat** a little: a line or two at the start and end, now and then after a great move
  (`QUICK_CHAT.bot*`), never more than `botMaxPerMinute`.
- **Lobby chat:** the same quick chat while a match fills (the queue's grid), one channel for everyone waiting; its
  lines stay in the match's feed once teams begin. Its box never grows: the quick lines open inside it and scroll (Dec 17).
- **A page's chat** (the end page, watching, the cut) keeps its height while its options, a name's menu or "chat off" show. On a
  touch screen the chat's headers and type bar are 40 px tall ([decision](../decisions/2026-12-17-crowd-queue-chat-fit.md)). In a
  phone's 50 v 50 box the scoreboard's and chat's headers stay 28 px so four rows fit, and their buttons' 40 px tap boxes reach 12 px up
  over the line above (Dec 18).
- **Global chat** (a computer's right column on every framed page; typed since Nov 7, [docs/decisions/2026-11-07-typed-chat-column.md](../decisions/2026-11-07-typed-chat-column.md)):
  one shared room. Off until you turn it on (the gear or Settings; "Turn on chat?" once; `users.chat_on`, a guest's on the device).
  Signed-in players type (the town square's tidy and filter, `GLOBAL_CHAT.maxChars`, `:name:` pixel emoji from `chat-emoji.tsx`, whose drawing `components/Glyph.tsx` shares: every
  little picture outside chat too, no stock emoji anywhere, Dec 11; the marks kept as type, ▶ ↩ ™, drawn as type on an iPhone too by
  `font-variant-emoji: text`, Dec 15); a device
  answered "too young" reads as a guest does, its field greyed with "Chat is read-only." (the server refuses its posts,
  Dec 3); guests read. One message every `gapMs` (5 s), and server-wide
  `capCount` a `capWindowMs` with a line up to `queueMs`, then "Chat is busy, try again." `CHAT_TYPED` false brings the chips back.
  The last `keep` lines kept for newcomers. Reading rides on the live line's poll
  (`/api/live?chat=N`): no socket or poll of its own. Posting is POST `/api/chat`; a line sent the moment chat was turned on waits for the
  switch's save (`chatOnSaved`, chat-on.ts), since the server refuses a post until `chat_on` is saved (Nov 18). The switch's saves go
  one at a time in tap order, and a profile answer landing meanwhile keeps the latest tap (`updateChatOn`, `chatWanted`; Nov 27). With
  `GLOBAL_CHAT_BOTS` on, a bot line now and then while someone has it open (made when someone asks, never on a timer).
  A deleted account's lines leave it (`GlobalChat.forgetAccount`, through the live hub), and a player's own lines are
  in their data download ([accounts.md](accounts.md)).
- **The town square's typed chat** (Oct 28; [docs/decisions/2026-10-28-town-chat-typing.md](../decisions/2026-10-28-town-chat-typing.md);
  the log's look: [town-square.md](town-square.md)). The one chat with free text.
  - **Who:** typing is for signed-in accounts only (an email or Google: accounts are 13 and older), always, even where signing in
    isn't set up (local runs), never from a device the age gate marked too young (`hc_age=under`, even with someone signed in).
    Guests (Eric, on #542) and, since Dec 3, too-young devices (Eric: "the underage can just read like guests") read players' lines.
    Since Dec 3 (the town audit's S3) the town honors chat's opt-in as every chat does: until it's on, players' lines stay out of the
    box (the bosses' and the server's own lines still show), the field says "Turn on chat to type." (a too-young device's "Turn on
    chat to read."), a tap on it turns chat on (the notice once), and the server refuses a post (403, "Turn on chat first.").
    Reading's opt-in is the app's here and in the global chat: the server sends every line to every poll and the app keeps players'
    lines out while chat is off (the opt-in protects the reader on their own device). Sending is the server's to refuse. A lobby and
    the 1 v 1 hold typed lines back on the server too.
  - **The room** (`server/src/town-chat.ts`, kept by the live hub beside the global chat, **in memory only**): each line
    `{n, at, from, name, text, color?}` for `TOWN_CHAT.lineMs` (**5 minutes** since Oct 28, Eric: "keep up to 5 minutes of chat actually"; it was 60 s: the app's
    log scrolls back that far, and Report and a moderator's Remove work on any line it shows), at most `holdMax` (300: kept
    when the time went from 1 to 5 minutes; a device keeps `deviceMax`, 100, of the newest, so the room needs only more
    than that, and the hub hands its whole room to each Worker instance every `readCacheMs`); a newcomer still gets the last `keep` (12).
    `color` (Oct 28, Eric's phone) is only the name color the sender's device picked when it opened the town (a whole number
    below `TOWN_COLOR_LIMIT`, 32; the app has ten and reads it modulo its palette): `POST /api/town/chat` takes it, `tidyColor`
    drops anything else without refusing the message, the line carries it to every reader so everyone sees the same color for
    that player's visit. Cosmetic: nothing is decided by it.
    The hub's alarm rings when the next line is due to go and sweeps it (`sweep`, `nextExpiry`), so nothing outlives its
    5 minutes even in an empty town; for the wait and the repeat it keeps when and a hash of the words, never the words, for a
    minute (`repeatMs`, which is why the alarm rings at the minute too), and when an account's last "challenged" line went out, for
    `challengeGapMs`. A restart forgets it and gives the room a new id (`room`): an app seeing a new room drops its players' lines
    before taking the new ones, so a Remove or a Report never reaches another line by an old number. The name comes from
    the account (one the name filter refuses goes out as "Player").
  - **Reading** rides on the live line's poll: `GET /api/live?town=N&room=R` (`town-chat-api.ts`: a signed-in reader,
    checked with this instance's caches; `{paused: true}` while the switch is off). A guest and a too-young device read the
    players' lines too (Eric, Dec 3, #1228; the town audit's S2 limit to signed-in readers was dropped for it on Dec 4). While the town is open (and the tab
    visible) the app polls every `FRONT_DOOR.livePollMs` (5 s) instead of the 30 s heartbeat; each Worker instance asks
    the hub at most every `TOWN_CHAT.readCacheMs` (2 s) whoever reads, and at once when the reader is ahead of its copy
    (it saw a newer line in its own send's answer), so a stale copy never tells a reader to start over. The copy goes
    from the instance's memory on its next request after those 2 s (`expireTownCache`). No socket.
    An answer goes only to the riders still on (`live.ts`, Dec 22): turning chat on reopens the feed from line 0, and a poll or a send
    from before it can't move its count. Guards: `live.test.ts`, `town-chat-net.test.ts`, and `town-chat.spec.ts`'s "chat off" test.
  - **Sending:** `POST /api/town/chat {text, since, room, color?}` → the line and the room after it, or why not. A body over 8 KB
    is refused in the Worker (read in pieces and stopped at the cap, never held whole: `body.ts`, Dec 4) and the text cut to 1,024
    characters before it goes to the shared hub. The server's limits
    (the app mirrors them): at most `maxChars` (80) characters after tidying (invisible and control characters and
    fillers that show as nothing out, a joiner kept only inside an emoji, a pile of accents cut to two, spaces run
    together, trimmed; what shows as one character is one, an emoji with its skin tone or 👩‍💻, up to 8 code points, and a
    longer one counts its code points; at most 240 code points in all), one message per account every `gapMs`
    (15 s; "One message every 15 s."), not the same message again (case, spaces and punctuation aside) within `repeatMs`
    (60 s; "You said that a moment ago."). A refused message doesn't start the wait.
  - **The filter reads the whole message** (Dec 4, the town audit, M1): `CHAT_READ` is the longest message any caller lets through
    (480 UTF-16 units: 80 characters of up to 3 code points, 2 units each), and a text longer than it is refused unread, as a name
    longer than `NAME_READ` (64) is. It read the first 256 units, so 24 family emoji in front carried a link or a slur past it.
  - **The filter** (`chatRefusal` in `text-filter.ts`; one list for names and chat since Dec 3, `text-filter-list.ts`): slurs and
    hate, swearing, telling someone to hurt themselves, threats, sexual words, the questions someone grooming a child asks, and
    pretending to be staff, refused alike ("That message isn't allowed."; Eric, Oct 28: family-friendly, so not masked;
    [docs/decisions/2026-12-03-chat-names-list.md](../decisions/2026-12-03-chat-names-list.md)). Look-alike letters (Cyrillic, Greek,
    Armenian, small capitals, dotless ı…) read as the Latin ones they pass for, in names too, and so do letters in boxes, circles and
    flags (negative circled 🅐, negative squared 🅰, regional indicators 🇦; the review of #1231, S-6: a flag reads as its country's two
    letters, which refuses the Falkland Islands' and a few pairs of flags that spell a listed word); in chat a word with real
    Latin letters and a letter from a look-alike alphabet the map doesn't fold is refused, and so is one drawing on two
    look-alike alphabets with a letter the map doesn't fold (words wholly in another alphabet, or CJK beside Latin, pass). Swear words split into letters anywhere in a
    sentence, split once ("f uck"), or masked with an ending ("f*cking") are caught. Links (also with a path, "t.me/x",
    a spaced or bracketed dot or "dot com"), email addresses and mail services ("at yahoo"), phone numbers and messaging
    apps ("add me on discord", roblox, kik) and handles ("my snap", "dm me", "ig: joey") are refused with "No links or contact details
    in chat." A message with 7 digits or more in all (any script's, however spaced, digits written as words counted too) is refused as contact details: rating ranges, long score lists and full dates go
    with them; one or two numbers pass ("I'm 1500", "gg 1-0", "3+2", "Nf7#"). The decision file, call 4.
  - **A chat ban** stops typing here too (403, `CHAT_OFF` and the `block`), and so does a fair-play ban; they still read.
  - **The kill switch** `PAUSE_TOWN_CHAT` (core's `pauses.ts`, "town-chat"; on unless set): nobody sends (503,
    "Chat is paused."), readers get `{paused: true}` and no players' lines; the field says "Chat is paused." and the
    log keeps the bosses' chatter.
  - **In the app** (`packages/app/src/town/chat-net.ts`): `openTownFeed(sink)` (anyone with an account here reads),
    `sendTownChat(text)` (async: the field waits for the answer and shows a refusal's reason over it for 4 s),
    `townChatOff()` (why the field can't send), `reportTownLine`, `removeTownLine`. Lines go into the log through
    `say(name, text, "player", {uid, n})` and out through `unsay` (by number or by player). Muted and blocked players' lines
    never reach the log; muting or blocking someone takes theirs out, and every player's line leaves at once when you may
    no longer see them (the chat paused). The field is there for everyone, greyed with why for a guest ("Make a free account to
    chat."), a young device ("Chat is read-only."), the switch or a chat ban. A tap on a player's line opens its menu (Profile / Mute /
    Report, Remove for a moderator).

## Moderation

Why it's built this way: [docs/decisions/2026-10-16-chat-moderation.md](../decisions/2026-10-16-chat-moderation.md).
What can offend is what a player types, their name and their drawn icon.

- **Mute** (one tap: a name opens its menu, Profile / Mute; in the town square a tap on a player's line, name or text,
  opens Profile / Mute / Report, and Remove for a moderator). By account, on this device (`localStorage` `brc.muted`,
  at most 300), for every chat (global, lobby, match) until unmuted (the menu, a chat's options, the global chat's
  "N muted · unmute"). A player without an account (a bot) is muted for that match only, as before ("Mute for this
  match"). In a match the server also stops sending their lines to that device (`chatPrefs`), and sends their recent
  lines again when they're unmuted. Blocking (friends) counts as muted (`MatchChat.hidden`). A name's open menu and a
  chat's open options are the match chat's (`MatchChat.menuFor`, `optionsOpen`), not the panel's: each phase's screen
  draws its own panel, and they stay open when the round moves on (Oct 16, `2026-10-16-flaky-e2e-batch-4.md`). So, since Dec 19, is
  the rest of what's open: a phone's chat tab popover (`MatchChat.pick`) and the field's quick lines, emoji picker and half-typed words
  (`MatchChat.typeBar`): they closed, and the words went, at each turn (`2026-12-19-chat-open-across-screens.md`).
- **Reporting** is fair play's report on a player's profile ("Offensive name or icon", [fairplay.md](fairplay.md)),
  reached from their name in a chat (Profile). It opens a watch case on fair play's review page. Its "Something they typed in chat"
  (Dec 3, `chat-report.ts`; greyed for a guest or a young device) keeps their last `typedLines` typed lines of `typedWindowMs`, the
  profile's match's first (a lobby's that went to the reporter's channel, or a 1 v 1's), then the global chat's and the town's, never
  the request's words. Each room holds typed lines apart from its chat log (`typed-chat.ts holdTyped`: `typedLines` per account, at
  most `roomHold`, 300, in a match's room; the global chat holds as many as it can show in the window, 9,000 lines in memory), so
  other players' lines don't push them out. A room it couldn't read is stored and shown; a repeat report adds the newer lines, reading
  the rooms at most once a `rereadMs` (a minute); the words go `CHAT_MOD.keepDecisionsDays` after the report (`pruneChatMod`). Every shown name reaches it. **A line in the town
  square** is reported from its menu: fair play's report with the reason "Offensive chat"
  (`FAIRPLAY.reports.chatReason`, not one of the profile sheet's buttons) and the line's number; the server reads the
  line's text and time from the room (never from the reporter: a line that's gone, or isn't the player's, is refused,
  "That message has gone from the chat. You can still report the player from their profile."), one report per line,
  and fair play's case page shows it under Reports. It opens a watch case as reports do. Only someone who may chat in the
  town can report a line of it: a guest or a too-young device reads the lines and reports none of them, as it sends none (Dec 4, the
  review of #1228). Its menu's Report is greyed with why under it (`chatReportOff`: "You can't report chat on this device." for a
  too-young device, which never states the age rule), and the server refuses the report with the same words. The automated reviewer's API
  gets the report without the words and can't clear a case with one ([docs/fairplay-reviewer.md](../fairplay-reviewer.md)).
- **Moderators** take one town square line down from its menu in the town ("Remove", for an admin: `POST
  /api/town/chat/remove {n}`): it leaves the room and every reader's log (the room lists it as `gone` for `lineMs`, 5 minutes).
  A reported global chat line has Remove on the review page (`LiveHub.chatRemove`): only the case's player's line, logged in
  `chat_mod_log` ("remove"); the chat's `gone` makes every app drop it.
  Nothing is logged or stored. A reset of a player's name and icon, and a deleted account, take their town lines out
  too.
- **Moderators** (admins, `ADMIN_EMAILS`) act from a player's page on fair play's review page (`/admin/fairplay`,
  `admin.ts`), reached from the reports in its open cases or from the box that takes a player's id or profile link.
  Its "Chat" section: warn, chat ban for 1, 7 or 30 days (`CHAT_MOD.banDays`) or with no end, lift the ban, reset the
  name and icon ("Player", a pawn; only their lines leave the global chat too, `LiveHub.dropChatLines`). A reset holds (Dec 3,
  `users.name_held`): the player can't change the name or icon (the PATCH is a 403 that says why, and the edit sheet shows them
  greyed with that line) until a moderator clicks "Let them change name and icon" (`chat:release`, greyed while nothing is held).
  Each needs a
  reason for the log; a warning or a ban can carry a note to the player. A link opens the player's profile in the
  game, to see the name and icon. A chat decision doesn't close the report's watch case (fair play's Clear does; its
  own ban button is "Ban (can't sign in)" since Nov 13, "Ban from online play" before). Known and rare: a ban lifted while its panel is on screen shows there
  until the panel is shown again or the page reloads.
- **A chat ban only stops sending** (lobby: refused with reason "mod" and the `ChatBlock`; global chat: 403 with it).
  The player still reads chat and plays. A lobby reads a chatting player's ban as they join and again at most every
  `CHAT_MOD.recheckMs` (30 s) as they chat. The panels show why instead of their buttons ("Your chat is off until
  Oct 18, 2:00 PM: a moderator's decision." or "Your chat is off: a moderator's decision."), and showing one reads the
  profile again (at most every 30 s), so a lift shows without a reload. A warning or a chat ban shows once on the
  home screen (never over a match), with the note ("Got it": POST `/api/chat/notice`, and the app forgets it). The
  profile (`/api/me`) carries `chatMod: {block?, notice?}`.
- **The name filter** (`server/src/text-filter.ts`): the free text players see is names (and, since Oct 28, typed chat:
  `chatRefusal`, above). Since Dec 3 names get chat's list (`text-filter-list.ts`, offensive kinds ROT13-encoded) but the
  mixed-alphabet rule and the scam phrases; the decision file lists the real names it blocks by design (Dick, Heil, Kunt…), and
  `test/data/common-names.txt` the 8,332 it never may. Staff's words are an admin's only (`isReservedName`: HunChess, Moderator,
  Admin, Mod, Staff, Support, System; "That name is kept for HunChess staff. Pick another one."), and a name with an invisible
  character, a direction override or a filler is refused ("That name has an invisible character in it. Please type it again.").
  The Oct 16 list and the words left off on purpose are in that day's decision file. It reads at most 64 characters, word by word: case, accents, look-alike letters, invisible
  characters and leetspeak fold away; symbols inside a word go; a run of two or more short words (two letters or fewer
  each) joins into one; digits at a word's end are read as letters and as a number left out. Long terms match inside a
  word (with q for g and l for i; the n-word's also across the words, from the start of a word; a long one across a short word and
  the next, "re tard"), short ones only as the exact whole word (or its plural), phrases as words in a row; a second reading splits
  words written together ("KysLoser", "Staff_Bob"; in a name also at any mark: "[Mod]Joe", "Mod|Joe"). Look-alike capitals read by
  their shape (Greek Μ is "m"; Lisu, Coptic and Cherokee too), and l is i in staff's words ("ADMlN"). A name reads only links no
  name has ("://", "www.", ".com/.net/.org", a path), so "P.de Jong" passes. An app's short name then a handle-shaped word ("@joey",
  "joey_2011", "joey#1234", "bob99"; never a chess move, a face like "T_T" or a game word like "game10"), with a space, a dash, an
  arrow or a dot between, or a handle then "on ig", is contact details. A
  profile can't take such a name ("That name isn't allowed. Pick another one."); a guest asking for one with its first
  visit gets "Player"; a lobby or Squads seat asked for with one is "Player N"; the global chat shows an old one as
  "Player". Lobby and Squads seats take the account's name as a player joins, so a reset holds.
- **Send limits** (per account): a lobby's chat one line every `QUICK_CHAT.minGapMs`, `burstMax` in
  `burstWindowMs`, no repeat within `repeatMs` (by account, so a new seat doesn't reset them); the global chat one
  every `GLOBAL_CHAT.gapMs`; the town square one every `TOWN_CHAT.gapMs`, no repeat within its `repeatMs`.

### What's stored, and for how long (for the privacy page)

- **A moderator's decision** (D1 `chat_mod_log`): the player's account id, what (a warning, a chat ban and its end, a
  lift, a reset, or, before Dec 14, a guest's decisions merged in), when, by whom, the reason, the note to the player, and whether
  they've seen it. Kept `CHAT_MOD.keepDecisionsDays` (180) days after it ended (a warning, a lift or a reset from when
  it was made); a chat ban with no end stays while it's in force. Deleted by the Worker's 15-minute schedule
  (`pruneChatMod`).
- **A reset's hold** (D1 `users.name_held`, Dec 3): when a moderator reset the name and icon, kept until a moderator releases it or
  the account is deleted; in the player's download with the rest of their account row.
- **Mutes** stay on the player's device only. Nothing about who muted whom reaches the server beyond a match's own
  `chatPrefs` (gone with the lobby).
- **The name filter** keeps nothing: a refused name isn't stored, nor a refused message.
- **The town square's messages** aren't stored: the live hub holds each in memory for `TOWN_CHAT.lineMs` (5 minutes; the privacy page says so), never
  in its storage or D1, and a restart forgets them. There's no table of chat lines. Not in "Download my data" (nothing
  is kept to download).
- **A report of a town square line** (D1 `reports`, columns `line` and `line_at`; a chat report's lines in `lines`): the text and
  when it was said, with the report, for a moderator. Kept as reports are: until the reporter's or the reported player's account is
  deleted (either deletes it, as before). The reporter's download lists the report without the line (it's the other
  player's words).
- **Download my data** (`account-data.ts`, store `chatModeration`): the decisions about their chat as they saw them
  (what, when, until, the note). Not the moderators' reasons and names (a person answers a request).
- **Delete account:** every decision about their chat goes; nothing is kept (a chat ban is the account's alone).
- **A guest signing in to an account:** nothing moves (Dec 14: the sign-in merge is deleted,
  [2026-12-14-guest-merge-deleted.md](../decisions/2026-12-14-guest-merge-deleted.md); a guest has no chat where sign-in is set up).
  Before then its decisions moved to the account (`chatModMoves`, deleted), with a "merged" line, which fair play's page still labels.

## Where the code is

| What | Where |
| --- | --- |
| The line list, groups, packs, picks, limits (pure, shared) | `packages/core/src/chat.ts` |
| Quick chat panel, picker, feed | `packages/app/src/components/QuickChat.tsx`, `chat.ts` (app side); profile picks `ChatPicks.tsx` |
| Lobby chat | `packages/app/src/components/LobbyChat.tsx` |
| Global chat | `packages/app/src/components/GlobalChat.tsx`, `global-chat.ts`; server `packages/server/src/global-chat.ts` (pure), `global-chat-api.ts`, kept by the live hub (`live-hub.ts`) |
| Messages over the wire | `packages/chess/src/protocol.ts` (chat message types), `packages/app/src/net.ts` |
| Relaying, rate limits, bots' lines in a match | `packages/server/src/lobby.ts` / `lobby-do.ts` (chat handling) |
| Packs in the shop | `packages/core/src/shop.ts`, `packages/server/src/accounts.ts`, `api.ts` (`/api/shop/chat`) |
| Moderation: decisions, bans, the notice, keeping (D1) | `packages/server/src/chat-mod.ts`, table `chat-mod-schema.ts`; the moderator's section of fair play's page `admin.ts`; the notice's route `api.ts` |
| Moderation in a lobby (a ban read as they join and every 30 s) | `packages/server/src/lobby-do.ts` (`joiningProfileOf`), `lobby.ts` (`chatStanding`) |
| The name filter | `packages/server/src/text-filter.ts` (accounts, lobbies, Squads seats; `chatRefusal` for typed chat, `nameRefusal` for a name), its list `text-filter-list.ts`; a name's one check `accounts.ts` `checkName` |
| The town square's typed chat | `packages/server/src/town-chat.ts` (the room, pure), `town-chat-api.ts` (the routes, who may), kept by `live-hub.ts`; the report's line in `fairplay.ts` (`reportPlayer`) and `admin.ts`; app `packages/app/src/town/chat-net.ts` |
| Moderation in the app (mutes, your ban, the notice) | `packages/app/src/chat-mod.ts`, `components/ChatNotice.tsx`, the menus in `QuickChat.tsx` and `GlobalChat.tsx` |

## Settings

`QUICK_CHAT` (limits, bots, defaults, pack prices), `GLOBAL_CHAT`, `GLOBAL_CHAT_BOTS`, `TOWN_CHAT` (the town square's
limits, keep and expiry), `CHAT_MOD` (ban lengths, the lobby's recheck, keeping), `FAIRPLAY.reports.chatReason`; the
Worker variables `ADMIN_EMAILS` (fair play's review page) and `PAUSE_TOWN_CHAT` (the town square's typing off
everywhere). The other chats have no kill switch of their own: moderators turn off one player's chat; every player can
turn chat off on their device.

## Tests and tools

- Unit: `packages/core/test/chat.test.ts`, `global-chat.test.ts`, `packages/app/test/chat.test.ts`,
  `global-chat.test.ts`, `packages/server/test/lobby-chat.test.ts`, `global-chat.test.ts`, `chat-mod.test.ts`
  (decisions, the notice, keeping, the routes, fair play's page), `lobby-do-chat.test.ts` (the lobby's reads),
  `text-filter.test.ts` (names, the chat filter, the list, and the common names it never refuses), `account-data.test.ts` (the download, deleting),
  `town-chat.test.ts` (the town's room, the hub, the routes, the switch, a ban, a moderator's removal, a report's line; the challenge
  lines' wait, their account and the counted finish, a battle not counted ending its challenge, the Hidden Boss's line's wait; a
  guest reads the players' lines but can't send), `body.test.ts` (bodies read within
  a cap), `chat-report.test.ts`,
  `packages/app/test/town-chat-net.test.ts`.
- e2e: `e2e/chat.spec.ts`, `lobby-chat.spec.ts`, `global-chat.spec.ts`, `panel.spec.ts`, `chat-mod.spec.ts` (mute, a
  profile report, a moderator's chat ban, the notice, the name filter).
- Frames: `npm run frames:chat`, `frames:lobbychat`.

## Rules for this area

- It never gets in the way of the chess: never cover the board, never steal a tap meant for a move, never a sound
  louder than a move.
- For a panel with several controls, test every button from every state with a reload after each, and assert it's
  never an empty box (`e2e/panel.spec.ts`).
- When a screen adopts a shared component (`PlayerName`), check its own styles still apply.
- Nothing about moderation pops up over a match: notices wait for the home screen.
