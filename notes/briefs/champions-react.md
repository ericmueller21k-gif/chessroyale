# Champions that react (Eric, Dec 23)

Eric: "I want to add more interaction between the champions … when you're doing boss battles, I want there to be like more interaction when things happen. It doesn't need to be like lines all the time, but like, say the cheetah … does one of their moves. Like I think there
should always be a few lines that like follow up with it or something like that your champion says, just being like frustrated … after you've like kind of captured a piece and like you're starting to win, like have different lines to say, or her, whoever your champion is, to be
like, like keep it up … you're getting closer, just like positive reinforcement … I think that will make it feel a lot more alive."

**Today** (`godKing.ts`, `characters/champion-voices.ts`, `KING_SPEECH`): eight champions answer the God King's cues with their own lines. Only some bosses' powers get an answer (blizzard, funhouse, Full Moon, dough, Chandy's shot, the showdown, the Rush).
"Getting closer" is one small-talk cue (`winning`) that rarely comes.

## Job 1, the core (branch `claude/champions-react`; targeted lane)
1. **A table first, within the hour, sent to the director:** every boss's every power and ult, solo and online, and what the champion says after it today. Every one gets an answer.
2. **Few kinds, not a cue per boss.** Suggested: *tricked* (he moved or stole ours), *hurt* (pieces lost), *rushed* (our clock), *held* (pieces locked, squares closed), *stronger* (he plays better now), *shrugged off* (it missed or did little). Yours to better. Each power maps
   to one kind; the God King also gets a line or two of his own per boss where it's funnier. The powers that already have their own cue keep it.
3. **Cheering you on:** after you win a piece and are ahead, a run of good moves, his army getting thin, the end in sight. Lines that build as you get closer, never the same one again in a battle.
4. **Not always words:** a short noise, a nod, a wince or a fist, from the animations each champion already has, about as often as a line.
5. **Pace. On Oct 9 Eric said he talked too much,** so: the boss's own line and scene finish first, then the champion answers, on your turn. Never two reactions close together, never over a warning (check, your queen), a tip, a power's instructions, or the last seconds of
   your clock. A most per battle. A fallen champion stays silent. Everything in `KING_SPEECH` (settings.ts). Simulate whole battles and give the director lines a battle, before and after.
6. The box never grows and covers nothing: each new line is no longer than the longest his cue's box already holds. Smaller text before a bigger box.
7. Every place with a champion: Boss Battle, online raids, the 50 v 50's boss, the Battle Tower (alone and in a party), the dungeon's fights, two boards. Each champion is seen by his own player only, as today.
8. The God King's lines for every new kind (at least 5 each), in his voice, sent to the director as a list **before** the other champions are written.

## Jobs 2 and 3, the other champions' lines (after the core's kinds and the God King's lines are approved)
Storm Wizard, Ninja, Reina, then God Queen, Bunny, Goose, Baboon: as many lines per kind, each in that champion's own character, no longer than his. The Goose and the Baboon only make noises; a pure reaction needs no words under it.

Deliver at the end: two clips for Eric (his computer's size, 1886 x 959, and a phone), one of a boss's power answered, one of you getting closer to a win.
