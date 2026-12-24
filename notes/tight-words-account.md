# The account screens' words: every cut, best first

Any line can come back alone: one commit a screen on `claude/tight-words-account`. Stills: branch `stills/words-account`.

| Screen | Before | After |
|---|---|---|
| Settings, Quick chat | A heading QUICK CHAT over one switch called "Quick chat" | Heading gone, the switch sits under CHAT |
| Settings, Sound | "Every sound in the game." | gone |
| Settings, Language | "The language of the game's menus and text." | gone |
| Settings, Quick board jump | "On: once you've moved in Relay, you go straight to the board you play next, to study it while you wait. Off: you stay on your board until the game moves you." | "Once you've moved in Relay, you go straight to the board you play next, to study it while you wait." |
| Settings, Quick chat | "Preset lines and emoji in online matches. Pick yours in your profile, under Quick chat and emoji. When it's off, you don't see or send any." | "Preset lines and emoji in online matches. Pick yours in your profile." |
| Settings, Account | "Sign out everywhere: every device signed in to this account ›" | "Sign out everywhere ›" |
| Settings, Account | "Purchases: what you've bought and each order number ›" | "Purchases ›" |
| Settings, Account | "Download my data: everything we keep about your account ›" | "Download my data ›" |
| Global chat, off | "Chat is off." over the Turn on chat button; the field says it too | gone over the button |
| Match and lobby chat, empty | "Type a message to your team." or "Type a message." over a field that says "Message your team" or "Send a message" | gone |
| Squads party | "Up to 4 friends play in one squad. Share the code or the link." (it's you and 3 friends) | gone; the seats, the code and Copy link show it |
| Squads party, making one | "Play Squads with up to 3 friends: you all sit in one squad, and bots fill the rest." | "Play Squads with up to 3 friends." |
| Friends | "wants to be friends" under each name in FRIEND REQUESTS | gone |
| Requests sent | "waiting for an answer" under each name in SENT | gone |
| Requests sent and blocked | "No requests waiting for an answer." under SENT · 0; "You haven't blocked anyone." under BLOCKED · 0 | gone |
| Friends | "Who can invite you, and showing when you're online: Settings ›" | "Who can invite you: Settings ›" |
| Ladder, empty | "Nobody is on the ladder yet. Finish your placement games in 1 v 1 to be the first." | "Nobody is on the ladder yet." (your row says how many to play) |
| Profile | "Settings: sound, the board, quick chat, how to play, your sign-in ›" | "Settings ›" |
| Profile, quick chat | "The lines and emoji you see in your online matches, in your order. Up to 8 lines and 8 emoji." | "The lines and emoji you see in your online matches, in your order." (the counts say 8/8) |
| Profile, quick chat full | "8/8 picked. Take one out to add another." | "Take one out to add another." |
| Profile, your icon | "Your icon, a 48 × 48 pixel drawing (shown beside your name in places a pawn won't fit)." | "Shown beside your name in places a pawn won't fit." |
| Forge | "Your Gold Forge is ready. Which item should it go on?" under the title Gold Forge | "Which item should it go on?" |
| Item Forger's prizes | "Item Forger: you played 5 games. Here's what you got:" | "Item Forger: you played 5 games." |
| Settings, Move sound | "The sound a piece makes as it lands. Tap ▶ to hear one." | gone |
| Settings, Capture sound | "The sound when a piece takes another." | gone |
| Settings, Animations | "Each pick shows as a ghost piece on its square. When it's off, you see only names over the picked squares." | "Each pick shows as a ghost piece on its square." |
| Settings, Chat | "Messages other players type. We filter hate speech and slurs, and you can report anyone by tapping their name." | "Messages other players type." (the notice when you turn it on says the rest) |
| Settings, Focus mode | "… You can still tap a player's pawn to see their scoresheet." | that sentence gone (the Handbook has it) |
| Settings, Country | "We guessed it from where you were connecting. Change it here if it's wrong." or "Pick the country whose flag shows after your name." | gone |
| Settings, Invites from | "Who can invite you to their lobby or party. Blocked players never can." | gone |
| Settings, Show when I'm online | "… Off: nobody sees it." | that sentence gone |
| Settings, installed | "HunChess is installed on this device." under "Installed ✓" | gone |
| 50 v 50 lobby chat | "Teams come with the match" beside Lobby | gone |
| Chat options | "Chat off (no messages, on this device)" | "Chat off (on this device)" |
| Chat options | "Tap a name in the chat to mute that player. Mutes stay on this device." | "Tap a name in the chat to mute that player." |
| Chat options | "Chat is off: no messages show, and you can't send any." | "Chat is off." |

## For the translation branches (`lang-de`, `-es`, `-fr`, `-pt-br`, `-ru`)

A language's file may hold only English's keys, so these must go from each file, or `check` fails after the merge:

- profile, scoresheets: none gone.
- friends: `invitesFromAbout`, `wantsToBe`, `noSent`, `waiting`, `noBlocked`.
- party: `squadsShare`.
- chat: `offLine`, `teamsLater`, `typeTeam`, `typeLine`.
- ladder: `emptyMatches`, `emptyGames` (new: `empty`, their first sentence).
- settings (already done on this branch in all five): `languageInfo`, `soundInfo`, `moveSoundInfo`, `captureSoundInfo`, `countryGuessed`, `countryPick`, `quickChat`, `installedAbout`.

Shorter English, so shorten the translation too:

- profile: `iconAbout`, `settingsLink`, `chatPicksAbout`, `chatFull`.
- friends: `showOnlineAbout`, `settingsLink`.
- party: `squadsAbout`.
- chat: `offAbout`, `offHere`, `muteAbout`.
- scoresheets: `whichItem`, `questGot`.
