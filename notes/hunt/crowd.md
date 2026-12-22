# Hunt: 50 v 50, from the queue to the result (Dec 22, 2026)

Finder 3, `crowd`. Local server only, no game code changed. Server and message numbers, and every line number, are on main `636276d0`
(#1612 and #1617 in). Screen numbers are on `996c5fd5`, a few hours older; the app's only 50 v 50 change between the two is 11 lines in `net.ts`.

**In short:** the server does far more work than it needs in a lobby full of real people, and two small fixes take away 78% of it. On the
screen, the votes before the game are the busiest part, and two small changes to how the pawns are drawn take about a third off. Playing your own turn is
already quiet, and memory doesn't grow. Several things that look wasteful in the code turned out not to matter once tried; they're listed
too, so nobody fixes them for nothing.

## The known list (perf-battle.md), checked again

| Cause | Now |
| --- | --- |
| 1. The clock's bar lays the page out every frame | **Fixed.** On your turn: phone 4 to 5% busy, laptop 5 to 9% |
| 3. The vote redraws its whole screen every frame | **Fixed** (script 5 to 6 ms a second) |
| 3b. The vote's glides, and the Gift-Wrap Tube's twist | **Still there:** findings 3 and 4 |
| 4. The live picks redraw every frame, and `:has()` rules restyle the page | **Still there, but not worth fixing:** see "Tried, no gain" |
| 2, 5, 6, 7 (the bosses' sprites, bubbles, home, engine workers) | Not in the 50 v 50; not checked |

## Findings, best first

### 1. Every vote stores a hundred copies of the whole vote
- **Where:** `packages/server/src/lobby.ts:2628` (`castVote`). For each person it builds a fresh vote message, scoreboard included, and keeps it for a reconnect. The copies are all the same.
- **Now:** 100 people: 2,273 KB stored per vote on average, 2,604 KB at most, 369 times a match. That is about 820 of the 968 MB a 24-turn match stores. One vote takes about 10 ms of the server's time.
- **After (tried):** 23 KB and about 1 ms per vote; 157 MB a match. In a real local match, the server's work over the same 52 s falls from **10.6 s to 5.0 s**.
- **Fix, one line:** build the message once and give everyone that same one.
- **Risk:** very low. Nothing changes these messages after they're kept. The message has nothing personal in it.
- **A player notices:** nothing on a good day. It's room for the busiest moment, when a full lobby votes at once.
- **Size matters:** it grows with the square of the real people. With 10 people and 90 bots it is 216 KB a vote, so today's matches barely feel it.

### 2. Each message to the lobby is written out 100 times, and each copy searches every connection
- **Where:** `packages/server/src/lobby-do.ts:203` (the text made again for each person) and `:262` (`socketsOf` reads all the connections to find one person's). One message to 100 people is 10,000 reads. A pick sends two such messages.
- **Now:** with finding 1 fixed, this is the biggest cost left: about 2.6 s of the remaining 5.0 s.
- **After (tried, on top of 1):** **5.0 s to 2.3 s.** The time from sending a pick to the server's answer: middle 24 ms to 15 ms, slowest 5% 52 ms to 31 ms (about 90 picks a run, so take the second as rough).
- **Fix, small (about 25 lines):** list the connections by person once per event, and write a message out once when everyone gets the same one (`moved`, `tally` and `voteCast` then pass one shared object).
- **Risk:** low, with one trap: the list must be made again after a new person's connection is named (the patch does this at `hello`), or their first messages go nowhere. The boss and tower lobbies use the same code, so they need their tests.
- **A player notices:** slightly quicker answers in a full lobby.

### 3. The vote's pawns lay the whole page out on every frame as they glide
- **Where:** `packages/app/src/styles.css:4953` (`.vote-pawn.in` moves by `left` and `top`), placed in `screens/Vote.tsx:111`.
- **Now:** while pawns glide in, about 73 layouts a second. The page is busy 57% of the time on the phone and 62% on the laptop (readable build; 39 to 48% and 42 to 46% on the production build). It lasts through all three votes.
- **After (tried):** phone **57% to 46%**, laptop **62% to 53%**; time in layout 53 to 21 ms a second on the phone, 50 to 20 on the laptop. With finding 4 as well: phone **35%**, laptop **41%**.
- **Fix, small:** the same path, time and easing with `translate`, measured against the pawn layer (`container-type: size`).
- **Risk:** low to medium. Stills of the vote look the same, but I didn't compare the glide frame by frame. Not tried: your own pawn while it's dragged, and the 1 v 1's vote (`DuelVote.tsx`), which shares the class. The glide was chosen by Eric (Nov 28), so it needs the frame check.
- **A player notices:** smoother votes on a weaker phone. On a good one, a little less heat.

### 4. The Gift-Wrap Tube's stripes keep the page laying out for as long as one is on screen
- **Where:** `styles.css:10815` (`.ia-twist`), on a group inside an SVG (`components/Items.tsx:173`), which the browser can't hand to the graphics chip. About 8 of the 100 bots wore one.
- **Now:** in the quiet part of a vote, nothing else moving, 36 layouts a second; phone 20% busy, laptop 25%.
- **After (tried two ways):** the twist in 24 small steps instead of a smooth slide: 18 to 20 layouts a second, phone 15%, laptop 17%. No twist: 17 layouts, 15% and 17%. (The layouts are the solid number; one window each, and the busy gain is within a run's spread.) While pawns glide it makes no clear difference alone; together with finding 3 it takes layouts from 73 to 14 a second.
- **Fix, one line:** the steps, only on pawns this small (28 px on a phone, where a step is about a third of a pixel).
- **Risk:** low, but Eric asked for the twist "like a barber shop pole", so the shop, locker and reveal card should keep the smooth one.
- **A player notices:** nothing, if it's done right. With no tube in the lobby there's nothing to gain.

### 5. On a phone, names on the live picks are cut in the middle of a word
- **Where:** `styles.css:4243` (`.crowd-tag span`, `overflow-wrap: anywhere`, in a square 45 px wide).
- **Now:** over two watching turns, **11 of 26 names** broke inside a word at 390 px ("Coffeeh / ouse" in a still; "Stalemate Stu", "Windmill Winnie" and "Swindler" among the 11). On the laptop, 0 of 30.
- **After:** 0 is the goal. Not tried.
- **Fix, small:** smaller side padding and type for a name whose longest word doesn't fit, or shorten that word with "…". The two-line tag was chosen on Dec 17, so how it looks is the director's call.
- **Risk:** low. The type is already 9 px, so shrinking it much further isn't an answer.
- **A player notices:** names that read as names. This is the one finding here everyone on a phone sees.

### 6. A vote stays open for its full 8 seconds after everyone has voted
- **Where:** `lobby.ts:2570` (`startVote` sets the end; nothing in `castVote` closes it early). The three votes before the game take 3 × (8 + 4.2) = **36.6 s**.
- **Now:** in my match people voted between 0.5 and 6.5 s, so at least 1.5 s of each vote was spent waiting for nobody.
- **After (worked out, not tried):** about 4 s sooner to the first move in a match like that. In a match with bots less, since their votes are spread over the time; and one person who doesn't vote keeps it open.
- **Fix, small:** close it about a second after the last vote. It's the same fix as the known "Play on or start over? takes 15 s" (playtest-core, 13), so do both at once.
- **Risk:** low in code. It changes the timing, so it's Eric's or the director's call.
- **A player notices:** a slightly quicker start.

### 7. Each pick stores the whole match again, though almost none of it changed
- **Where:** `lobby-do.ts:486` (`store`) and `:509` to `:524` (`shape`, which writes the record out before and after each event to see if it changed).
- **Now:** a pick stores 96 KB, of which about 85 KB (the match itself: `runner`) is the same as last time: 1,509 times and 85 MB a match, more than half of what's left after finding 1. `shape` is 1.3 of a pick's 2.0 ms, and the biggest single item after findings 1 and 2 (about 0.35 of 2.3 s).
- **After (worked out, not tried):** about 72 MB a match, and up to half of `shape`'s time.
- **Fix, medium:** store `runner` apart, only when it changed, as `fair` and `etch` already are; keep the last `shape` text instead of making it again.
- **Risk:** medium. This is what a match comes back from after a restart: a missed change would bring back an old one. **I'd leave it until lobbies of real people are common.**
- **A player notices:** nothing.

### 8. The scoreboard and the list of picks are sent again and again
- **Where:** `lobby.ts:3807` (the round's scoreboard, the same as the one before in 24 of 24 turns) and `:4165` (`sendTally`, every pick so far with each new pick).
- **Now:** 3,271 KB and 2,451 messages a player in 24 turns, about 450 messages a minute (with 10 people and 90 bots: 310 messages, about 57 a minute). **But the connection squeezes repeats:** worked out with the same compression the local server agrees to, it's only about **171 KB** a player.
- **After (worked out):** 1,067 KB before squeezing, about **131 KB** after. Reading them all takes a player 4 ms instead of 10 ms, over the whole match.
- **Fix, medium:** leave out what the player already has. A returning player must still get everything.
- **Risk:** medium: a player who misses one message would show a wrong list. **Not worth it for 40 KB.** It's here because the big number is easy to find and misleading.

## Tried, no gain (please don't fix these for speed)

- **The live picks redraw every frame** (`screens/Crowd.tsx:62`, and the whole scoreboard copied each time). Redrawn only when a pick arrives: phone 30% to 28% busy, laptop 36% to 36%, over three watching turns each. That's inside the noise; the script was only about 6 ms a second. What costs there is the pieces really moving.
- **The `:has()` rules** (about 74 restyles a second while you watch). With every one of them deleted, the laptop's style time fell from 80 to 48 ms a second but the page was just as busy (37% and 37%); on the phone 30% became 32%.
- **The scoreboard's bottom edge measured after every redraw on a computer** (`board-foot.ts:82`). Measured only when something changed: layouts while watching 28 to 11 a second, busy the same (tried together with the live picks).

## Fine as it is

- **Memory over ten minutes** (one match to its end, then the results page): phone 15.9 MB after a minute, 17.4 MB at ten; laptop 15.7 and 17.7. It stops growing once the match is over. I didn't play several matches in a row.
- **Your own turn, at rest:** 4 to 5% busy on the phone, 5 to 9% on the laptop.
- **The queue as 100 people arrive in 5 s:** 94 to 99 messages, 56% busy on the phone and 62% on the laptop, for those few seconds only.

## Smaller, no number

- On the phone's watching screen the same thing has two names at once: "Black team is choosing" above the board and "Black is voting." under it (`Crowd.tsx:157`, `:183`). One word for both.
- Name tags can lie over a real piece: "Philidor Phil" covered most of White's pawn on d5.

## How each number was measured

Everything is at normal speed in Chromium; phone 390 × 844, laptop 1366 × 768. "Busy" is the browser's own `TaskDuration` per second.
Two pages ran at once on 4 cores, and the same screen varied by up to 9 points from run to run, so a smaller difference proves nothing by itself. For finding 3 the time in layout is the solid number: it fell by more than half in all four windows.
The scripts are at the end of this file. To get them out, from the repo's root (nothing here is for merging):

```sh
git show origin/claude/director-notes:notes/hunt/crowd.md > /tmp/crowd.md
python3 -c "
import re,os
for p,b in re.findall(r'<!-- file: (\S+) -->\n~~~~\w*\n(.*?)\n~~~~\n',open('/tmp/crowd.md').read(),re.S):
  os.makedirs(os.path.dirname(p) or '.',exist_ok=True); open(p,'w').write(b+'\n'); print(p)"
npm run build
```

| Finding | Command | Notes |
| --- | --- | --- |
| 1, 7, 8 | `npx tsx scripts/load/crowd-wire.ts 100 24` | 12 s. No server: 100 people in one lobby in memory, a made-up clock, moves picked 1 to 7 s in. "Stored" is the size of what `store()` is handed, in Node's own format. Run it again after `git apply hunt-server.patch` |
| 1, 2 | `E2E_PREBUILT=1 E2E_PORT=8861 PEOPLE=100 SECS=55 SCREENS= OUT=/tmp/a.json npx playwright test e2e/zz-crowd.probe.spec.ts --project desktop --trace off` | About 75 s. `server.cpuMs` in the result; `pickRtt` for the answers. Covers the lobby filling, the three votes and the first turns, so votes weigh more than in a whole match. Three runs, one each: as is (10,636), line 2628 alone (4,994), the whole patch (2,325); the pair on the older main gave 10,667 and 2,364. The profiler counts sleep as work, so each sample is capped at 2 ms. One server at a time (port 9229) |
| 3, 4 | `git apply hunt-app.patch; (cd packages/app && npx vite build --minify false)`, then `VOTE_ONLY=1 VARIANTS=old,glide,notwist,steps,both E2E_PREBUILT=1 E2E_PORT=8854 OUT=/tmp/v npx playwright test zz-why --project desktop --trace off --workers 2` | About 2 min. Before and after are the same build, switched in the page. Three 5 s windows: the first and third are gliding votes (averaged here), the second is the quiet part |
| 3, production build | `ROUND1=1 VARIANTS=old,old2 …zz-why` as above, on `npm run build` | |
| 5 | `E2E_PREBUILT=1 E2E_PORT=8857 OUT=/tmp/t npx playwright test zz-tags --project desktop --trace off --workers 2` | About 90 s |
| 6 | `voteSeconds`, `voteResultSeconds` in `settings.ts:702` | Worked out |
| Tried, no gain | `VARIANTS=old,new` (live picks and the edge) or `ROUND1=1 VARIANTS=old,nohas,old2,nohas2` | With `hunt-app.patch` built |
| Memory | `E2E_PREBUILT=1 E2E_PORT=8856 OUT=/tmp/m npx playwright test zz-mem --project desktop --trace off --workers 2` | Ten minutes |

The compression in finding 8: a browser's socket to the local server reports `permessage-deflate; client_max_window_bits=15`. The 171 KB is
worked out by the script at level 6, keeping the dictionary from message to message; what Cloudflare's live servers do, I didn't check.
The queue's numbers came from the same 100-person run with `SCREENS=phone,laptop`.

## The scripts

<!-- file: hunt-server.patch -->
~~~~diff
diff --git a/packages/server/src/lobby-do.ts b/packages/server/src/lobby-do.ts
index f5ed6fe7..f6170cc4 100644
--- a/packages/server/src/lobby-do.ts
+++ b/packages/server/src/lobby-do.ts
@@ -180,6 +180,8 @@ export class Lobby extends DurableObject<Env> {
 
   private core(code: string): LobbyCore {
     this.record ??= newLobbyRecord(code, Date.now());
+    const texts = new WeakMap<object, string>();
+    this.socks = null;
     const core = new LobbyCore(this.record, {
       now: () => Date.now(),
       serverEngine: this.engineUp,
@@ -200,8 +202,9 @@ export class Lobby extends DurableObject<Env> {
       // (His phase 2 ended with no result: the health view counts them, the review of #683, M2.)
       phase2NoResult: () => this.ctx.waitUntil(countRecluseNoResult(this.env)),
       send: (playerId, msg) => {
-        const text = JSON.stringify({ ...msg, now: Date.now() } as ServerMessage);
-        for (const ws of this.socketsOf(playerId)) {
+        let text = texts.get(msg);
+        if (!text) texts.set(msg, (text = JSON.stringify({ ...msg, now: Date.now() } as ServerMessage)));
+        for (const ws of (this.socks ??= this.socketMap()).get(playerId) ?? []) {
           try {
             ws.send(text);
           } catch {
@@ -258,6 +261,16 @@ export class Lobby extends DurableObject<Env> {
     );
   }
 
+  private socks: Map<string, WebSocket[]> | null = null;
+  private socketMap() {
+    const m = new Map<string, WebSocket[]>();
+    for (const ws of this.ctx.getWebSockets()) {
+      const id = (ws.deserializeAttachment() as { playerId?: string } | null)?.playerId;
+      if (id) m.set(id, [...(m.get(id) ?? []), ws]);
+    }
+    return m;
+  }
+
   /** Sockets belonging to a player (identified after "hello" via the socket's attachment). */
   private socketsOf(playerId: string): WebSocket[] {
     return this.ctx.getWebSockets().filter((ws) => (ws.deserializeAttachment() as { playerId?: string } | null)?.playerId === playerId);
@@ -930,6 +943,7 @@ export class Lobby extends DurableObject<Env> {
       // residents alone never asks it, lobby.ts residentsOnly; a real person's hello wakes it.)
       if (!attached?.resident) this.ctx.waitUntil(warmEngine(this.env).then((up) => void (this.engineUp = up)));
       ws.serializeAttachment({ playerId: result.playerId, userId: attached?.userId, ...(attached?.admin ? { admin: true } : {}), ...(attached?.typer ? { typer: true } : {}), ...(attached?.young ? { young: true } : {}), ...(attached?.resident ? { resident: true } : {}) });
+      this.socks = null;
       core.keepModeSeat(result.playerId, modeSeat);
       // (Is the account's chat on: read from a `typer` socket only, signed in and not too young. Another socket's hello leaves it as it
       // was, so a device too young never turns typing off for the same account's other device: the review of #1228, S1.)
diff --git a/packages/server/src/lobby.ts b/packages/server/src/lobby.ts
index a5713891..781765a1 100644
--- a/packages/server/src/lobby.ts
+++ b/packages/server/src/lobby.ts
@@ -2616,9 +2616,10 @@ export class LobbyCore {
     if (!castPregameVote(had ? [{ playerId, option: had.option }] : [], { playerId, option }, this.settings.voteChangeAllowed)) return;
     v.votes[playerId] = { option, at: now };
     const side = this.runner.player(playerId).colour ?? "w";
-    for (const h of this.r.humans) this.send(h.id, { t: "voteCast", key, playerId, option, at: now, side }, false);
+    this.broadcast({ t: "voteCast", key, playerId, option, at: now, side }, false);
     // Re-sent on reconnect with everyone's votes so far.
-    for (const h of this.r.humans) this.r.last[h.id] = this.voteMessage();
+    const again = this.voteMessage();
+    for (const h of this.r.humans) this.r.last[h.id] = again;
   }
 
   private endVote() {
@@ -4134,7 +4135,7 @@ export class LobbyCore {
       ...(typeof away === "number" && away > 0 ? { away: Math.min(50, Math.round(away)) } : {}),
       ...(premoved ? { premove: true as const } : {}),
     };
-    for (const h of this.r.humans) this.send(h.id, { t: "moved", key, playerId }, false);
+    this.broadcast({ t: "moved", key, playerId }, false);
     this.sendTally();
     if (this.roundDone()) this.lock();
   }
@@ -4164,11 +4165,12 @@ export class LobbyCore {
       ...Object.entries(round.botPlan?.picks ?? {}).map(([playerId, move]) => ({ playerId, move, at: round.startedAt + (round.botsDoneIn?.[playerId] ?? 0) })),
     ];
     const playing = new Set(this.roundHumans().map((h) => h.id));
+    const tally: Outgoing = { t: "tally", key: round.key, picks };
     for (const h of this.r.humans) {
       const alive = runner.player(h.id)?.alive;
       // (A party sees its teammates' picks as they happen, before picking too: Eric, Oct 30.)
       if ((!alive && !this.spectatorsWatch()) || (playing.has(h.id) && !this.doneThisRound(h.id) && !this.r.party)) continue;
-      this.send(h.id, { t: "tally", key: round.key, picks }, false);
+      this.send(h.id, tally, false);
     }
   }
 
~~~~

<!-- file: hunt-app.patch -->
~~~~diff
diff --git a/packages/app/src/board-foot.ts b/packages/app/src/board-foot.ts
index dd817b6c..800eeff6 100644
--- a/packages/app/src/board-foot.ts
+++ b/packages/app/src/board-foot.ts
@@ -70,6 +70,7 @@ export function measureBoardFoot(arena: HTMLElement) {
  */
 export function BoardFoot() {
   const seen = useRef<{ ro: ResizeObserver; board: Element | null; boss: Element | null } | null>(null);
+  const last = useRef<(Element | null)[] | null>(null);
   useLayoutEffect(() => {
     const arena = document.querySelector<HTMLElement>(".arena");
     if (!arena) return;
@@ -90,6 +91,9 @@ export function BoardFoot() {
       if (boss) seen.current.ro.observe(boss);
       seen.current.boss = boss;
     }
+    const key = [arena.querySelector(":scope > .screen.game"), arena.querySelector(":scope > .screen.game > :is(.under-board.side, .sq-panel, .sq-votes)"), arena.querySelector(":scope > .tower-side > .tower"), board, boss];
+    if ((window as any).__new && last.current?.every((x, i) => x === key[i])) return;
+    last.current = key;
     measureBoardFoot(arena);
   });
   useLayoutEffect(() => () => seen.current?.ro.disconnect(), []);
diff --git a/packages/app/src/screens/Crowd.tsx b/packages/app/src/screens/Crowd.tsx
index 53b304ae..5f2b8174 100644
--- a/packages/app/src/screens/Crowd.tsx
+++ b/packages/app/src/screens/Crowd.tsx
@@ -9,7 +9,7 @@ import { CROWD_PICK, CUT_NAMES, brilliance, crowdPickOdds, crowdTopOdds, cutTime
 import type { ComponentChildren } from "preact";
 import { Board } from "../components/Board.tsx";
 import { seatKey } from "../board/yours.ts";
-import { TimerBar, useFrameNow } from "../components/Countdown.tsx";
+import { TimerBar, useFrameNow, useNowAt } from "../components/Countdown.tsx";
 import { BoardClock } from "../components/BoardClock.tsx";
 import { EvalBar } from "../components/EvalBar.tsx";
 import { ChatSection, CROWD_MID, LOCKED_PHONE, UnderBoard, useMedia } from "../components/QuickChat.tsx";
@@ -56,10 +56,14 @@ const seenLive = { fen: "", ids: new Set<string>() };
 export function LiveGhosts({ match, fen, orientation }: { match: GameView; fen: string; orientation: "white" | "black" }) {
   const animate = useBoardAnimations();
   const trail = useMotionTrail();
-  const now = useFrameNow();
+  const fresh = !!(window as any).__new;
+  const frameNow = useFrameNow(!fresh);
   // Picks made before you could see them catch up in a quick wave from this moment; later ones arrive live.
   const [since] = useState(Date.now());
   const live = match.livePicks();
+  let j = 0;
+  const atNow = useNowAt(fresh && live ? [...live].sort((a, b) => a.at - b.at).map((p) => (p.at <= since ? since + 35 * j++ : p.at)) : []);
+  const now = fresh ? atNow : frameNow;
   if (!live) return null;
   const sorted = [...live].sort((a, b) => a.at - b.at);
   let k = 0;
diff --git a/packages/app/src/screens/Vote.tsx b/packages/app/src/screens/Vote.tsx
index 0ca65a9c..2ac47936 100644
--- a/packages/app/src/screens/Vote.tsx
+++ b/packages/app/src/screens/Vote.tsx
@@ -113,7 +113,7 @@ const VotePawn = memo(function VotePawn({ id, left, top, look, side, voted, popA
   // (Its art as one element, the same from render to render: Preact skips it, so a pawn that only moves isn't gone over again.)
   const art = useMemo(() => <Avatar look={look} side={side} />, [look, side]);
   return (
-    <span class={`vote-pawn${voted ? " in" : ""}${popClass(delay, twin)}`} data-id={id} style={{ left: `${left}%`, top: `${top}%`, zIndex: String(Math.round(top * 10)), ...popStyle(delay) }}>
+    <span class={`vote-pawn${voted ? " in" : ""}${popClass(delay, twin)}`} data-id={id} style={{ ...((window as any).__glide ? { left: 0, top: 0, translate: `${left}cqw ${top}cqh` } : { left: `${left}%`, top: `${top}%` }), zIndex: String(Math.round(top * 10)), ...popStyle(delay) }}>
       {art}
     </span>
   );
~~~~

<!-- file: scripts/load/crowd-wire.ts -->
~~~~ts
// 100 people in one 50 v 50 lobby, in process: what each player is sent, what each event stores, and what each costs.
// npx tsx scripts/load/crowd-wire.ts [people=100] [rounds=24]
import { modeSettings, mulberry32 } from "../../packages/core/src/index.ts";
import { legalMoves, type BoardScore, type Opening, type ServerMessage } from "../../packages/chess/src/index.ts";
import openings from "../../packages/chess/data/openings.json" with { type: "json" };
import { LobbyCore, newLobbyRecord } from "../../packages/server/src/lobby.ts";
import v8 from "node:v8";
import { constants, createDeflateRaw, gzipSync } from "node:zlib";
const people = Number(process.argv[2] ?? 100), wantRounds = Number(process.argv[3] ?? 24);
const log = console.log; console.log = () => {};
let now = 1_800_000_000_000;
const rnd = mulberry32(7);
type T = { n: number; bytes: number; max: number; objs: Set<unknown>; strMs: number };
const wire: Record<string, T> = {}; let phase = "queue";
const perPhase: Record<string, { n: number; bytes: number }> = {};
const inbox = new Map<string, ServerMessage[]>();
let sendMs = 0; const had = new Map<string, any>(); const news: Record<string, { n: number; rows: number; same: number; allSame: number; bytes: number; delta: number; fields: Record<string, number> }> = {}; const onePlayer: string[] = []; const lean = new Map<string, { key: string; n: number; pl: Map<string, string>; st: string }>(); const leanBy: Record<string, number> = {}; const thinTexts: [string, string][] = [];
const steps: { at: number; what: string }[] = []; const mark = (what: string) => { if (steps.at(-1)?.what !== what) steps.push({ at: now, what }); };
const io: any = { now: () => now, icon: () => undefined, send: (id: string, msg: any) => {
  const t = performance.now(); const text = JSON.stringify({ ...msg, now }); const d = performance.now() - t; sendMs += d;
  const w = (wire[msg.t] ??= { n: 0, bytes: 0, max: 0, objs: new Set(), strMs: 0 });
  w.n++; w.bytes += text.length; w.max = Math.max(w.max, text.length); w.strMs += d;
  const p = (perPhase[phase] ??= { n: 0, bytes: 0 }); p.n++; p.bytes += text.length;
  // What the same message would weigh with only what this player hasn't had yet.
  { let q = lean.get(id); if (!q) lean.set(id, (q = { key: "", n: 0, pl: new Map(), st: "" })); let small = text.length, thin: any = msg;
    if (msg.t === "tally") { const from = q.key === msg.key ? q.n : 0; thin = { ...msg, picks: msg.picks.slice(from) }; small = JSON.stringify({ ...thin, now }).length; q.key = msg.key; q.n = msg.picks.length; }
    if (msg.t === "lobby") { const m2 = new Map<string, string>(msg.players.map((x: any) => [x.id, JSON.stringify(x)])); thin = { ...msg, players: msg.players.filter((x: any) => q!.pl.get(x.id) !== m2.get(x.id)) }; small = JSON.stringify({ ...thin, now }).length; q.pl = m2; }
    if (msg.standings) { const st = JSON.stringify(msg.standings); if (st === q.st) { small -= st.length; thin = { ...msg, standings: undefined }; } q.st = st; }
    leanBy[msg.t] = (leanBy[msg.t] ?? 0) + small; if (id === "p50") thinTexts.push([msg.t, JSON.stringify({ ...thin, now })]); }
  if (id === "p50") onePlayer.push(text);
  if (id === "p50" && msg.standings) { const prev = had.get(id); const cur = JSON.parse(JSON.stringify(msg.standings)); if (prev) { const w2 = (news[msg.t] ??= { n: 0, rows: 0, same: 0, allSame: 0, bytes: 0, delta: 0, fields: {} }); const by = new Map(prev.map((r: any) => [r.id, r])); let ch = 0; w2.n++; w2.bytes += JSON.stringify(cur).length; for (const r of cur) { const o: any = by.get(r.id); w2.rows++; const d = Object.keys({ ...r, ...o }).filter((k) => JSON.stringify(r[k]) !== JSON.stringify(o?.[k])); if (!d.length) w2.same++; else { ch++; w2.delta += JSON.stringify({ id: r.id, ...Object.fromEntries(d.map((k) => [k, r[k]])) }).length; for (const k of d) w2.fields[k] = (w2.fields[k] ?? 0) + 1; } } if (!ch && prev.every((r: any, i: number) => r.id === cur[i].id)) w2.allSame++; } had.set(id, cur); }
  if (!["moved", "tally", "chat", "voteCast", "lobby"].includes(msg.t)) (inbox.get(id) ?? inbox.set(id, []).get(id)!).push(msg);
} };
const rec = newLobbyRecord("ABCDE", now, modeSettings("crowd", { augments: true }));
const lib = openings as unknown as Opening[];
let core = new LobbyCore(rec, io, lib, mulberry32(3)); core.setAuto(now + 60_000);
const look: any = { head: { item: "beanie", color: "#c33", purity: 70 }, face: { item: "ski-goggles", color: "#333", purity: 80 } };
type E = { n: number; ms: number; lobby: number; last: number; lastN: number; lastMax: number; lobbyMax: number; shape: number; send: number; ctor: number };
const ev: Record<string, E> = {}; let lastStored = new Map<string, unknown>(); let cur = rec; let seed = 0;
let lastRunner = "", runnerSame = 0, runnerSameN = 0;
const shape = (r: any) => { const { last, fair, etch, activeAt, ...rest } = r; return JSON.stringify(rest); };
/** One event as lobby-do.ts runs it: shape before, a core rebuilt from the record, the event, shape after, the store. */
function event(kind: string, run: () => void, timed = true) {
  const e = (ev[kind] ??= { n: 0, ms: 0, lobby: 0, last: 0, lastN: 0, lastMax: 0, lobbyMax: 0, shape: 0, send: 0, ctor: 0 });
  sendMs = 0; const t0 = performance.now();
  if (kind !== "hello") shape(cur); const t1 = performance.now();
  core = new LobbyCore(cur, io, lib, mulberry32(++seed)); const t2 = performance.now();
  run(); const t3 = performance.now(); cur = core.save(); if (kind !== "hello") shape(cur); const t4 = performance.now();
  e.n++; e.ms += t4 - t0; e.shape += t1 - t0 + t4 - t3; e.ctor += t2 - t1; e.send += sendMs;
  const { last, fair, etch, ...rest } = cur as any; const lb = v8.serialize({ ...rest, last: {} }).length; e.lobby += lb; e.lobbyMax = Math.max(e.lobbyMax, lb);
  { const rn = JSON.stringify((cur as any).runner ?? null); if (rn === lastRunner && rn !== "null") { runnerSame += v8.serialize((cur as any).runner).length; runnerSameN++; } lastRunner = rn; }
  const entries = Object.entries(last);
  if (entries.length !== lastStored.size || entries.some(([i, m]) => lastStored.get(i) !== m)) { const l = v8.serialize(last).length; e.last += l; e.lastN++; e.lastMax = Math.max(e.lastMax, l); lastStored = new Map(entries); }
}
for (let i = 0; i < people; i++) { now += 100; event("hello", () => { const r: any = core.connect(undefined, `Player ${i}`, i % 3 ? "phone" : "computer", false, 1500, look, `usr_${"x".repeat(18)}${i}`, null, null, false, {}, false, false, true); core.resendTo(r.playerId); }); }
const ids = cur.humans.map((h) => h.id); let rounds = 0; const due: { at: number; kind: string; run: () => void }[] = [];
const start = now; const roundAt: number[] = [];
while (rounds < wantRounds && cur.phase !== "results" && now < start + 3_600_000) {
  now += 50; phase = cur.phase;
  if (core.nextAlarm && core.nextAlarm <= now) event(`alarm:${cur.timer?.kind}`, () => core.alarm());
  let seen = false;
  for (const id of ids) for (const m of inbox.get(id)?.splice(0) ?? []) {
    if (m.t === "round") { if (!seen) { seen = true; rounds++; roundAt.push(now); }
      if (m.alive && !m.watching && m.board) { const L = legalMoves(m.board.fen); const mv = L[Math.floor(rnd() ** 2 * L.length)]!; due.push({ at: Math.max(m.startsAt, now) + 1000 + rnd() * 6000, kind: "pick", run: () => core.message(id, { t: "pick", key: m.key, move: mv }) }); } }
    else if ((m.t === "vote" || m.t === "midVote") && m.vote.result === null) due.push({ at: now + 500 + rnd() * 6000, kind: "vote", run: () => core.message(id, { t: "vote", key: m.vote.key, option: Math.floor(rnd() * 2) }) });
    else if (m.t === "scoreRequest") due.push({ at: now + 300, kind: "scores", run: () => core.message(id, { t: "scores", key: m.key, boards: m.jobs.map((j): BoardScore => { const L = legalMoves(j.fen); const x = Object.fromEntries(L.map((a, i) => [a, 0.5 - i / 200])); return { boardId: j.boardId, bestMove: L[0]!, bestExpected: x[L[0]!]!, expectedAfter: x, botPicks: Object.fromEntries(j.bots.map((b) => [b.id, L[0]!])), botThinkMs: Object.fromEntries(j.bots.map((b) => [b.id, 4000])) }; }) }) });
  }
  const ph = `${cur.phase}${cur.phase === "play" ? (cur.round ? (cur as any).timer?.kind : "") : ""}`; mark(ph);
  due.sort((a, b) => a.at - b.at);
  while (due.length && due[0]!.at <= now) { const d = due.shift()!; event(d.kind, d.run); }
}
const mins = (now - start) / 60000; const k = (n: number) => (n / 1024).toFixed(1).padStart(8);
log(`${people} people, ${rounds} rounds, ${mins.toFixed(1)} min of match, ended in phase ${cur.phase}`);
log("\nmessage        sent  /player   KB each  max KB  KB/player  stringify ms");
for (const [t, w] of Object.entries(wire).sort((a, b) => b[1].bytes - a[1].bytes)) log(`${t.padEnd(12)}${String(w.n).padStart(7)}${(w.n / people).toFixed(1).padStart(9)} ${k(w.bytes / w.n)}${k(w.max)} ${k(w.bytes / people)}  ${w.strMs.toFixed(0).padStart(8)}`);
const tot = Object.values(wire).reduce((a, w) => a + w.bytes, 0), nn = Object.values(wire).reduce((a, w) => a + w.n, 0);
log(`all: ${(tot / 1048576).toFixed(1)} MB sent, ${k(tot / people)} KB and ${(nn / people).toFixed(0)} messages a player`);
log("by phase KB/player:", Object.fromEntries(Object.entries(perPhase).map(([p, x]) => [p, +(x.bytes / people / 1024).toFixed(0)])));
log(`player p50: ${onePlayer.length} messages, ${(onePlayer.reduce((a, s) => a + s.length, 0) / 1024).toFixed(0)} KB raw, ${(onePlayer.reduce((a, s) => a + gzipSync(s, { level: 1 }).length, 0) / 1024).toFixed(0)} KB if each were gzipped alone`);
log("\nevent                 n   ms each  (shape  core  send)  lobby KB  max   last KB (when stored)  max   stores of last");
for (const [t, e] of Object.entries(ev)) log(`${t.padEnd(18)}${String(e.n).padStart(5)} ${(e.ms / e.n).toFixed(2).padStart(8)}  ${(e.shape / e.n).toFixed(2)}  ${(e.ctor / e.n).toFixed(2)}  ${(e.send / e.n).toFixed(2)} ${k(e.lobby / e.n)}${k(e.lobbyMax)} ${k(e.lastN ? e.last / e.lastN : 0)}${k(e.lastMax)}  ${e.lastN}`);
log(`stored in all: ${(Object.values(ev).reduce((a, e) => a + e.lobby + e.last, 0) / 1048576).toFixed(1)} MB in ${Object.values(ev).reduce((a, e) => a + e.n, 0)} events`);
log("record under 'lobby', JSON KB:", Object.entries(cur).filter(([x]) => !["last", "fair", "etch"].includes(x)).map(([x, y]) => [x, JSON.stringify(y ?? null).length] as const).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([x, n]) => `${x} ${(n / 1024).toFixed(1)}`).join(", "));
const r0: any = onePlayer.map((s) => JSON.parse(s)).filter((m) => m.t === "reveal").at(-1);
if (r0) log("last reveal, by field, KB:", Object.entries(r0).map(([x, y]) => [x, JSON.stringify(y ?? null).length] as const).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([x, n]) => `${x} ${(n / 1024).toFixed(1)}`).join(", "), "\none standings row:", JSON.stringify(r0.standings[0]));

log("\nstandings, against the last ones the same player had:");
for (const [t, w] of Object.entries(news)) log(`  ${t}: ${w.n} sent, ${(w.bytes / w.n / 1024).toFixed(1)} KB each; ${((100 * w.same) / w.rows).toFixed(0)}% of rows unchanged, wholly the same ${w.allSame} times; only what changed ${(w.delta / w.n / 1024).toFixed(1)} KB`, JSON.stringify(w.fields));

log("\nKB a player if each message left out what that player already has:", Object.entries(leanBy).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([t, n]) => `${t} ${(wire[t]!.bytes / people / 1024).toFixed(0)} -> ${(n / people / 1024).toFixed(0)}`).join(", "), "| all", (tot / people / 1024).toFixed(0), "->", (Object.values(leanBy).reduce((a, b) => a + b, 0) / people / 1024).toFixed(0));
const spans: Record<string, number[]> = {}; steps.forEach((x, i) => { if (steps[i + 1]) (spans[x.what] ??= []).push((steps[i + 1]!.at - x.at) / 1000); });
log("seconds in each step (count, average, longest):", Object.entries(spans).map(([k2, v]) => `${k2} ${v.length}x ${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1)} max ${Math.max(...v).toFixed(1)}`).join("; "));
log(`runner stored again with nothing in it changed: ${runnerSameN} times, ${(runnerSame / 1048576).toFixed(1)} MB`);

/** The bytes on the wire as the server's sockets compress them (permessage-deflate, the dictionary kept from message to message), by type. */
async function wireBytes(texts: [string, string][]) {
  const z = createDeflateRaw({ level: 6, windowBits: 15 }); let got = 0; z.on("data", (b: Buffer) => (got += b.length)); const by: Record<string, number> = {}; let all = 0; const t = performance.now();
  for (const [k2, x] of texts) { got = 0; z.write(x); await new Promise<void>((ok) => z.flush(constants.Z_SYNC_FLUSH, () => ok())); by[k2] = (by[k2] ?? 0) + got; all += got; }
  return `${(all / 1024).toFixed(0)} KB (${(performance.now() - t).toFixed(0)} ms to compress): ` + Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k2, n]) => `${k2} ${(n / 1024).toFixed(0)}`).join(", ");
}
log("player p50 on the wire, compressed, now:", await wireBytes(onePlayer.map((x) => [JSON.parse(x).t, x])));
log("player p50 on the wire, compressed, only what's new:", await wireBytes(thinTexts));
{ const t = performance.now(); for (const x of onePlayer) JSON.parse(x); const a = performance.now(); for (const [, x] of thinTexts) JSON.parse(x); log(`reading them all (JSON.parse): ${(a - t).toFixed(0)} ms now, ${(performance.now() - a).toFixed(0)} ms with only what's new`); }
~~~~

<!-- file: e2e/zz-crowd.probe.spec.ts -->
~~~~ts
// The crowd finder's probe: N-2 fake people (scripts/load/player.ts), a phone and a laptop in one real 50 v 50 on the local server.
//   E2E_PREBUILT=1 E2E_PORT=8841 OUT=/tmp/x.json npx playwright test e2e/zz-crowd.probe.spec.ts --project desktop --trace off
import { writeFileSync } from "node:fs";
import WebSocket from "ws";
import { expect, devices, type Browser, type Page } from "@playwright/test";
import { named, pickMove, submitMove, test } from "./helpers.ts";
import { FakePlayer } from "../scripts/load/player.ts";
import { Metrics } from "../scripts/load/metrics.ts";
const N = Number(process.env.PEOPLE ?? 100), SECS = Number(process.env.SECS ?? 100), PORT = Number(process.env.E2E_PORT ?? 8788);
const SCREENS = (process.env.SCREENS ?? "phone,laptop").split(",");
const quiet = () => { try { for (const [k, v] of [["hunchess.tutorial.dismissed", "1"], ["hunchess.quests.seenDay", "9999999999999"], ["hunchess.quests.noPop", "1"], ["hunchess.events.quiet", "1"]]) localStorage.setItem(k!, v!); } catch {} };
test.use({ launchOptions: { executablePath: "/opt/pw-browsers/chromium" } });
type Row = Record<string, number>;
const KEYS = ["LayoutCount", "RecalcStyleCount", "LayoutDuration", "RecalcStyleDuration", "ScriptDuration", "TaskDuration"];
const top = (profile: any, n = 22, cap = Infinity) => { const self = new Map<string, number>(); const by = new Map(profile.nodes.map((x: any) => [x.id, x])); profile.samples.forEach((id: number, i: number) => { const f: any = (by.get(id) as any).callFrame; const k = `${f.functionName || "(anon)"} ${f.url.split("/").pop()}:${f.lineNumber + 1}:${f.columnNumber + 1}`; self.set(k, (self.get(k) ?? 0) + Math.min(cap, profile.timeDeltas[i] / 1000)); }); return [...self].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${v.toFixed(0)} ms  ${k}`); };
async function watch(browser: Browser, name: string, pool: string) {
  const ctx = await browser.newContext(name === "phone" ? { ...devices["iPhone 13"], viewport: { width: 390, height: 844 }, defaultBrowserType: undefined } as any : { viewport: { width: 1366, height: 768 } });
  const page = await ctx.newPage(); await page.addInitScript(quiet); await named(page, name);
  const net: { at: number; t: string; n: number }[] = [];
  page.on("websocket", (ws) => ws.url().includes("/lobby/") && ws.on("framereceived", (f) => { const s = String(f.payload); net.push({ at: Date.now(), t: s.match(/"t":"(\w+)"/)?.[1] ?? "?", n: s.length }); }));
  await page.goto(`/?nolanding&debug&pool=${pool}`);
  await page.getByRole("button", { name: "PLAY", exact: true }).waitFor({ timeout: 60_000 });
  return { page, net, name };
}
async function run(p: { page: Page; net: any[]; name: string }, until: number) {
  const cdp = await p.page.context().newCDPSession(p.page); await cdp.send("Performance.enable");
  if (process.env.THROTTLE) await cdp.send("Emulation.setCPUThrottlingRate", { rate: Number(process.env.THROTTLE) });
  await p.page.evaluate((NOF) => { const w = window as any; w.__f = []; let last = 0; if (NOF) { w.__m = 0; new MutationObserver((m) => (w.__m += m.length)).observe(document, { subtree: true, childList: true, attributes: true, characterData: true }); return; } const l = (t: number) => { if (last) w.__f.push(t - last); last = t; requestAnimationFrame(l); }; requestAnimationFrame(l); w.__m = 0; new MutationObserver((m) => (w.__m += m.length)).observe(document, { subtree: true, childList: true, attributes: true, characterData: true }); }, !!process.env.NOFRAMES);
  const read = async () => { const m = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value])); const e = await p.page.evaluate(() => { const w = window as any; const f = w.__f.splice(0); const m = w.match; return { kind: m?.phase?.kind ?? "none", thinking: 0, f, mut: w.__m, nodes: document.querySelectorAll("*").length }; }); return { m, ...e, at: Date.now() }; };
  const incl: Record<string, Map<string, number>> = {}; const flush = async (kind: string) => { const { profile } = await cdp.send("Profiler.stop") as any; await cdp.send("Profiler.start"); const by = new Map<number, any>(profile.nodes.map((x: any) => [x.id, x])); const up = new Map<number, number>(); for (const x of profile.nodes) for (const c of x.children ?? []) up.set(c, x.id); const m = (incl[kind] ??= new Map()); profile.samples.forEach((id: number, i: number) => { const seen = new Set<string>(); for (let n: number | undefined = id; n !== undefined; n = up.get(n)) { const f = by.get(n).callFrame; const k = `${f.functionName || "(anon)"}:${f.lineNumber + 1}`; if (!seen.has(k)) { seen.add(k); m.set(k, (m.get(k) ?? 0) + profile.timeDeltas[i] / 1000); } } }); };
  if (process.env.PROFILE) { await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", { interval: 1000 }); await cdp.send("Profiler.start"); }
  const by: Record<string, Row & { frames?: any }> = {}; const frames: Record<string, number[]> = {}; let a = await read(); let nodes: Record<string, number> = {};
  while (Date.now() < until) {
    await p.page.waitForTimeout(250); const b = await read();
    if (a.kind === "play" || b.kind === "play") { const fen = await p.page.evaluate(() => { const m = (window as any).match; return m?.phase?.kind === "play" && Date.now() - m.phase.startsAt > 5000 ? m.phase.board.fen : null; }); if (fen) await submitMove(p.page, pickMove(fen), fen); }
    if (a.kind === "vote" && Math.random() < 0.1) await p.page.locator(".vote-half, .vote-side, .vote-option").first().click({ timeout: 200 }).catch(() => {});
    if (a.kind === b.kind) { const r = (by[a.kind] ??= { secs: 0, mut: 0 }); r.secs! += (b.at - a.at) / 1000; r.mut! += b.mut - a.mut; for (const k of KEYS) r[k] = (r[k] ?? 0) + b.m[k]! - a.m[k]!; (frames[a.kind] ??= []).push(...b.f); nodes[a.kind] = b.nodes; r.heap = b.m.JSHeapUsedSize! / 1048576; for (const x of p.net.filter((x) => x.at >= a.at && x.at < b.at)) { r[`net ${x.t}`] = (r[`net ${x.t}`] ?? 0) + 1; r.netKB = (r.netKB ?? 0) + x.n / 1024; } }
    if (process.env.PROFILE && b.kind !== a.kind) await flush(a.kind);
    a = b;
  }
  const prof = process.env.PROFILE ? top((await cdp.send("Profiler.stop")).profile) : [];
  const rows = Object.fromEntries(Object.entries(by).map(([k, r]) => { const s = r.secs!, f = frames[k]!.sort((x, y) => x - y); return [k, { secs: +s.toFixed(1), busyPct: +((r.TaskDuration! / s) * 100).toFixed(1), scriptMsS: +((r.ScriptDuration! / s) * 1000).toFixed(0), layoutsS: +(r.LayoutCount! / s).toFixed(1), layoutMsS: +((r.LayoutDuration! / s) * 1000).toFixed(0), stylesS: +(r.RecalcStyleCount! / s).toFixed(1), styleMsS: +((r.RecalcStyleDuration! / s) * 1000).toFixed(0), mutS: +(r.mut! / s).toFixed(0), over20: f.filter((x) => x > 20).length, over33: f.filter((x) => x > 34).length, frames: f.length, maxMs: +(f.at(-1) ?? 0).toFixed(0), nodes: nodes[k], heapMB: +r.heap!.toFixed(0), netKBs: +((r.netKB ?? 0) / s).toFixed(1), net: Object.entries(r).filter(([x]) => x.startsWith("net ")).map(([x, n]) => `${x.slice(4)} ${n}`).join(", ") }]; }));
  const wire: Record<string, { n: number; KB: number }> = {}; for (const x of p.net) { const w = (wire[x.t] ??= { n: 0, KB: 0 }); w.n++; w.KB += x.n / 1024; }
  return { name: p.name, incl: Object.fromEntries(Object.entries(incl).map(([k, m]) => [k, [...m].sort((x, y) => y[1] - x[1]).slice(0, 45).map(([f, v]) => `${v.toFixed(0)} ${f}`)])), rows, wire: Object.fromEntries(Object.entries(wire).map(([k, w]) => [k, `${w.n} × ${(w.KB / w.n).toFixed(1)} = ${w.KB.toFixed(0)} KB`])), prof };
}
/** The server's CPU, by function, through wrangler's inspector. */
async function serverProfile(ms: number) {
  try {
    const list: any[] = await (await fetch(`http://127.0.0.1:${process.env.INSPECT ?? 9229}/json`)).json(); const ws = new WebSocket(list[0].webSocketDebuggerUrl); let id = 0; const wait = new Map<number, (x: any) => void>();
    ws.on("message", (d) => { const m = JSON.parse(String(d)); if (m.id) wait.get(m.id)?.(m.result ?? m.error); }); await new Promise((r, j) => { ws.on("open", r); ws.on("error", j); });
    const send = (method: string, params = {}) => new Promise<any>((r) => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
    await send("Profiler.enable"); await send("Profiler.setSamplingInterval", { interval: 1000 }); await send("Profiler.start"); await new Promise((r) => setTimeout(r, ms)); const { profile } = await send("Profiler.stop"); ws.close();
    return { secs: (profile.endTime - profile.startTime) / 1e6, cpuMs: Math.round(profile.samples.reduce((a: number, id: number, i: number) => a + (/^\((idle|program)\)$/.test(profile.nodes.find((x: any) => x.id === id).callFrame.functionName) ? 0 : Math.min(2, profile.timeDeltas[i] / 1000)), 0)), top: top(profile, 26, 2) };
  } catch (e) { return { error: String(e) }; }
}
test("a 50 v 50 of people", async ({ browser }) => {
  test.setTimeout(280_000); const pool = `hunt${Date.now().toString(36)}`; const base = `http://localhost:${PORT}`;
  const pages = []; for (const s of SCREENS.filter(Boolean)) pages.push(await watch(browser, s, pool));
  const m = new Metrics(); const log: string[] = [];
  const fakes = Array.from({ length: N - pages.length }, () => new FakePlayer({ base, mode: "crowd", pool, homeDwellMs: 1500, chatChance: 0.1, maxSessionMs: (SECS + 15) * 1000, headers: {}, heartbeatMs: 30_000 }, m));
  const until = Date.now() + SECS * 1000; const fr = Promise.all(fakes.map((f) => f.run()));
  for (const p of pages) { await p.page.getByRole("radio", { name: /50 v 50/ }).or(p.page.getByRole("button", { name: /50 v 50/ })).first().click(); await p.page.getByRole("radio", { name: /^Solo queue/ }).click({ timeout: 5000 }).catch(() => log.push("no Solo queue radio")); await p.page.getByRole("button", { name: "PLAY", exact: true }).click(); }
  const server = serverProfile(SECS * 1000 - 3000);
  const out = await Promise.all(pages.map((p) => run(p, until))); const srv = await server; await fr;
  const res = { people: N, secs: SECS, log, pages: out, server: srv, fake: { counts: Object.fromEntries(m.counts), errors: Object.fromEntries(m.errors), timings: Object.fromEntries([...m.timings].map(([k, t]: any) => [k, `p50 ${t.pct(50)?.toFixed(0)} p95 ${t.pct(95)?.toFixed(0)} max ${t.max()?.toFixed(0)} n ${t.n}`])) } };
  writeFileSync(process.env.OUT ?? "crowd-probe.json", JSON.stringify(res, null, 1)); console.log(JSON.stringify(res, null, 1).slice(0, 14000));
});
~~~~

<!-- file: e2e/zz-why.probe.spec.ts -->
~~~~ts
// Why the page restyles, lays out and paints in a 50 v 50 with bots: a Chrome trace of each phase. OUT=..., SCREENS=phone|laptop
import { writeFileSync } from "node:fs";
import { devices, expect } from "@playwright/test";
import { named, soloFromHome, test } from "./helpers.ts";
test.use({ launchOptions: { executablePath: "/opt/pw-browsers/chromium" } });
const quiet = () => { try { for (const [k, v] of [["hunchess.tutorial.dismissed", "1"], ["hunchess.quests.seenDay", "9999999999999"], ["hunchess.quests.noPop", "1"], ["hunchess.events.quiet", "1"]]) localStorage.setItem(k!, v!); } catch {} };
test.describe.configure({ mode: "parallel" });
for (const v of (process.env.VARIANTS ?? "old").split(",")) for (const name of (process.env.SCREENS ?? "phone,laptop").split(",")) test(`why ${name} ${v}`, async ({ browser }) => {
  test.setTimeout(170_000);
  const ctx = await browser.newContext(name === "phone" ? { ...devices["iPhone 13"], viewport: { width: 390, height: 844 }, defaultBrowserType: undefined } as any : { viewport: { width: 1366, height: 768 } });
  const page = await ctx.newPage(); await page.addInitScript(quiet); if (v === "new") await page.addInitScript(() => { (window as any).__new = 1; });
  if (v === "new" && process.env.CSS) await page.addInitScript((css) => { const go = () => { const e = document.createElement("style"); e.textContent = css; document.head.append(e); }; document.head ? go() : document.addEventListener("DOMContentLoaded", go); }, process.env.CSS);
  const G = ".vote-pawns{container-type:size}.vote-layer.animate .vote-pawn.in{transition:translate 700ms cubic-bezier(0.3,0.7,0.25,1),opacity 300ms!important}";
  const css = ({ glide: G, notwist: ".ia-twist{animation:none!important}", steps: ".ia-twist{animation-timing-function:steps(24)!important}", both: G + ".ia-twist{animation:none!important}", noglide: ".vote-layer.animate .vote-pawn.in{transition:none!important}" } as any)[v] ?? "";
  if (css) await page.addInitScript(([css, g]) => { (window as any).__glide = g; const go = () => { const e = document.createElement("style"); e.textContent = css as string; document.head.append(e); }; document.addEventListener("DOMContentLoaded", go); }, [css, v === "glide" || v === "both"] as const);
  await named(page, name); await page.goto("/?nolanding&debug&clock=20");
  const kind = () => page.evaluate(() => { const m = (window as any).match; return `${m?.phase?.kind ?? "none"}`; });
  const cdp = await ctx.newCDPSession(page); await cdp.send("Performance.enable"); const get = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value]));
  const out: any = {}; const win = async (label: string, ms: number) => {
    if (!process.env.WHY) { const a = await get(), t = Date.now(); await page.waitForTimeout(ms); const b = await get(), s = (Date.now() - t) / 1000; const per = (k: string, m = 1) => +(((b[k]! - a[k]!) * m) / s).toFixed(1); out[label] = { end: await kind(), busyPct: per("TaskDuration", 100), script: per("ScriptDuration", 1000), styles: per("RecalcStyleCount"), styleMs: per("RecalcStyleDuration", 1000), layouts: per("LayoutCount"), layoutMs: per("LayoutDuration", 1000) }; return; }
    await browser.startTracing(page, { categories: ["devtools.timeline", ...(process.env.WHY ? ["disabled-by-default-devtools.timeline.invalidationTracking"] : [])] }); await page.waitForTimeout(ms); const ev = JSON.parse((await browser.stopTracing()).toString()).traceEvents as any[];
    const tid = ev.filter((e) => e.name === "RunTask" || e.name === "UpdateLayoutTree").reduce((m, e) => (e.name === "UpdateLayoutTree" ? m.set(e.tid, (m.get(e.tid) ?? 0) + 1) : m), new Map()); const main = [...tid].sort((a: any, b: any) => b[1] - a[1])[0]?.[0]; const s = ms / 1000;
    const sum = (n: string) => { const x = ev.filter((e) => e.name === n && e.ph === "X" && e.tid === main); return `${n} ${(x.length / s).toFixed(0)}/s ${(x.reduce((a, e) => a + e.dur, 0) / 1000 / s).toFixed(1)}ms`; };
    const elems = ev.filter((e) => e.name === "UpdateLayoutTree" && e.tid === main).reduce((a, e) => a + (e.args?.elementCount ?? 0), 0);
    const why = new Map<string, number>(); for (const e of ev) if (/InvalidationTracking$/.test(e.name)) { const d = e.args?.data ?? {}; const k = `${e.name.replace("InvalidationTracking", "")} ${d.reason ?? ""} ${d.extraData ?? ""} ${d.nodeName ?? ""}`.slice(0, 130); why.set(k, (why.get(k) ?? 0) + 1); }
    out[label] = { end: await kind(), sums: ["RunTask", "UpdateLayoutTree", "Layout", "Paint", "PrePaint", "Layerize", "Commit", "FunctionCall", "FireAnimationFrame"].map(sum), elems: Math.round(elems / s), why: [...why].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, n]) => `${(n / s).toFixed(0)}/s ${k}`) }; };
  await soloFromHome(page); await win("queue", 1500);
  await expect.poll(kind, { timeout: 60_000, intervals: [50] }).toBe("vote"); await page.waitForTimeout(500); await win("vote", 5000); if (process.env.SHOT) await page.screenshot({ path: `${process.env.OUT}-${name}-${v}.png` });
  if (process.env.VOTE_ONLY) { for (const n of [2, 3]) { await page.waitForTimeout(1500); await win(`vote ${n}`, 5000); } writeFileSync(`${process.env.OUT}-${name}-${v}.json`, JSON.stringify(out, null, 1)); return; }
  await expect.poll(kind, { timeout: 90_000, intervals: [50] }).toBe("play"); await page.waitForTimeout(6000); await win("play", 1500);
  await expect.poll(kind, { timeout: 60_000, intervals: [50] }).toBe("watching"); await page.waitForTimeout(500); if (v.startsWith("nohas")) await page.evaluate(() => { const strip = (l: any) => { for (let i = l.cssRules.length - 1; i >= 0; i--) { const r = l.cssRules[i]; if (r.selectorText?.includes(":has(")) l.deleteRule(i); else if (r.cssRules?.length && !r.selectorText) strip(r); } }; for (const s of document.styleSheets) try { strip(s); } catch {} }); await win("watching", 3000);
  if (!process.env.WHY) for (const n of process.env.ROUND1 ? [] : [2, 3]) { await expect.poll(kind, { timeout: 60_000, intervals: [50] }).toBe("play"); await page.waitForTimeout(500); await page.evaluate(() => { const m = (window as any).match; const L = m.phase.board; (window as any).__fen = L.fen; }); const { pickMove, submitMove } = await import("./helpers.ts"); const fen = await page.evaluate(() => (window as any).__fen); await submitMove(page, pickMove(fen.split(" ").map((x: string, i: number) => (i === 2 ? "-" : x)).join(" ")), fen); await win(`picked ${n}`, 2000); await expect.poll(kind, { timeout: 60_000, intervals: [50] }).toBe("watching"); await page.waitForTimeout(500); await win(`watching ${n}`, 3000); }
  writeFileSync(`${process.env.OUT}-${name}-${v}.json`, JSON.stringify(out, null, 1));
});
~~~~

<!-- file: e2e/zz-tags.probe.spec.ts -->
~~~~ts
// Name tags on the live picks: how many names have a word cut across two lines. Two watching turns, phone and laptop. OUT=...
import { writeFileSync } from "node:fs";
import { devices, expect } from "@playwright/test";
import { named, soloFromHome, test } from "./helpers.ts";
test.use({ launchOptions: { executablePath: "/opt/pw-browsers/chromium" } }); test.describe.configure({ mode: "parallel" });
const quiet = () => { try { for (const [k, v] of [["hunchess.tutorial.dismissed", "1"], ["hunchess.quests.seenDay", "9999999999999"], ["hunchess.quests.noPop", "1"], ["hunchess.events.quiet", "1"]]) localStorage.setItem(k!, v!); } catch {} };
for (const name of ["phone", "laptop"]) test(`tags ${name}`, async ({ browser }) => {
  test.setTimeout(170_000);
  const ctx = await browser.newContext(name === "phone" ? { ...devices["iPhone 13"], viewport: { width: 390, height: 844 }, defaultBrowserType: undefined } as any : { viewport: { width: 1366, height: 768 } });
  const page = await ctx.newPage(); await page.addInitScript(quiet); await named(page, name); await page.goto("/?nolanding&debug&clock=10"); await soloFromHome(page);
  const ext = await page.evaluate(async () => { const r = await fetch("/api/lobbies", { method: "POST" }).then((x) => x.json()).catch((e) => ({ e: String(e) })); const code = (r as any).code; if (!code) return JSON.stringify(r); const ws = new WebSocket(`${location.origin.replace("http", "ws")}/api/lobbies/${code}/ws`); return await new Promise((ok) => { ws.onopen = () => ok(`open, extensions "${ws.extensions}"`); ws.onerror = () => ok("error"); }); });
  const kind = () => page.evaluate(() => (window as any).match?.phase?.kind ?? "none"); const seen: Record<string, boolean> = {};
  for (const n of [1, 2]) { await expect.poll(kind, { timeout: 120_000, intervals: [100] }).toBe("watching");
    while ((await kind()) === "watching") { Object.assign(seen, await page.evaluate(() => Object.fromEntries([...document.querySelectorAll(".crowd-tag span")].map((s) => { const t = s.firstChild as Text; let cut = false; if (t?.nodeType === 3) for (const m of t.data.matchAll(/\S+/g)) { const r = document.createRange(); r.setStart(t, m.index!); r.setEnd(t, m.index! + m[0].length); const tops = new Set([...r.getClientRects()].map((x) => Math.round(x.top))); if (tops.size > 1) cut = true; } return [s.textContent!, cut]; })))); await page.waitForTimeout(80); } 
    await page.waitForTimeout(300); }
  const cut = Object.entries(seen).filter(([, c]) => c).map(([k]) => k); writeFileSync(`${process.env.OUT}-${name}.json`, JSON.stringify({ ext, names: Object.keys(seen).length, cut }));
});
~~~~

<!-- file: e2e/zz-mem.probe.spec.ts -->
~~~~ts
// Memory over ten minutes of a 50 v 50 with bots, a move played every turn: heap after a forced clean-up, elements, listeners, messages. OUT=..., MINS=10
import { writeFileSync } from "node:fs";
import { devices } from "@playwright/test";
import { named, pickMove, soloFromHome, submitMove, test } from "./helpers.ts";
test.use({ launchOptions: { executablePath: "/opt/pw-browsers/chromium" } }); test.describe.configure({ mode: "parallel" });
const quiet = () => { try { for (const [k, v] of [["hunchess.tutorial.dismissed", "1"], ["hunchess.quests.seenDay", "9999999999999"], ["hunchess.quests.noPop", "1"], ["hunchess.events.quiet", "1"]]) localStorage.setItem(k!, v!); } catch {} };
const mins = Number(process.env.MINS ?? 10);
for (const name of ["phone", "laptop"]) test(`mem ${name}`, async ({ browser }) => {
  test.setTimeout((mins + 4) * 60_000);
  const ctx = await browser.newContext(name === "phone" ? { ...devices["iPhone 13"], viewport: { width: 390, height: 844 }, defaultBrowserType: undefined } as any : { viewport: { width: 1366, height: 768 } });
  const page = await ctx.newPage(); await page.addInitScript(quiet); await named(page, name); await page.goto("/?nolanding&debug&clock=20"); await soloFromHome(page);
  const cdp = await ctx.newCDPSession(page); await cdp.send("Performance.enable"); const rows: any[] = []; const t0 = Date.now(); let next = t0, last = "", played = 0;
  const st = () => page.evaluate(() => { const p = (window as any).match?.phase; return { kind: p?.kind ?? "none", fen: p?.board?.fen ?? "", key: p?.key ?? "" }; });
  while (Date.now() - t0 < mins * 60_000 + 5000) {
    if (Date.now() >= next) { next += 60_000; await cdp.send("HeapProfiler.collectGarbage"); const m = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value])); rows.push({ min: +((Date.now() - t0) / 60000).toFixed(1), heapMB: +(m.JSHeapUsedSize! / 1048576).toFixed(1), nodes: m.Nodes, live: await page.evaluate(() => document.querySelectorAll("*").length), listeners: m.JSEventListeners, kind: (await st()).kind, played }); writeFileSync(`${process.env.OUT}-${name}.json`, JSON.stringify(rows)); }
    const s = await st(); if (s.kind === "play" && s.fen && s.fen !== last) { last = s.fen; try { await page.waitForTimeout(1200); await submitMove(page, pickMove(s.fen.split(" ").map((x: string, i: number) => (i === 2 ? "-" : x)).join(" ")), s.fen); played++; } catch {} }
    await page.waitForTimeout(400);
  }
});
~~~~
