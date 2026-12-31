/**
 * Rush's sounds to listen to, for Eric: `npx tsx scripts/rush-sounds.ts <dir>` writes `rush-sounds.wav` (every sound in turn, as loud as the
 * game plays it beside the others, a moment between them; the champions' come last), `rush-sounds.txt` (the time of each) and `rush-sounds.csv` (what each measures).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { lowpass } from "../packages/app/src/characters/synth.ts";
import { BED, Escapement, whirrOf, type Load } from "../packages/app/src/rush/clockwork.ts";
import { RATE, rushSound, takesOf, type RushSound } from "../packages/app/src/rush/sounds.ts";
import { CHAMPION_CUES } from "../packages/app/src/rush/champion-sounds.ts";
import { measureSound } from "../packages/app/test/rush/measure-sound.ts";

const dir = process.argv[2] ?? "rush-sounds";
mkdirSync(dir, { recursive: true });
const track: number[] = [];
const list: string[] = [];
const stamp = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
const now = () => track.length / RATE;
const put = (s: Float32Array, at: number, level = 1, rate = 1) => {
  const from = Math.round(at * RATE);
  for (let i = 0; i * rate < s.length - 1; i++) {
    const [k, part] = [Math.floor(i * rate), (i * rate) % 1];
    while (track.length <= from + i) track.push(0);
    track[from + i]! += level * (s[k]! * (1 - part) + s[k + 1]! * part);
  }
};
const rest = (s: number) => { for (let i = 0; i < s * RATE; i++) track.push(0); };
const part = (title: string) => (rest(0.6), list.push("", title));
/** Every take of a sound, one after another. */
function say(words: string, name: RushSound, { level = 1, times = 1, gap = 0.25 } = {}): void {
  list.push(`${stamp(now())}  ${words}`);
  for (let n = 0; n < Math.max(times, takesOf(name)); n++) (put(rushSound(name, n % takesOf(name)), now(), level), rest(gap));
  rest(0.55);
}
/** The bed for as long as `load` says (null: over), as the game plays it, `louder` times. */
function bed(words: string, seconds: number, load: (t: number) => Load, louder = 1): void {
  list.push(`${stamp(now())}  ${words}`);
  const start = now();
  const esc = new Escapement();
  const whirr = rushSound("whirr");
  let [at, level] = [0, 0];
  rest(seconds);
  for (let t = 0; t < seconds; t += 0.08) for (const b of esc.beats(load(t), t, t + 0.08)) put(rushSound(b.name, b.take), start + b.at, b.level * louder, b.rate);
  for (let i = 0; i < seconds * RATE; i++) {
    const w = whirrOf(load(i / RATE));
    level += (w.level - level) / (0.15 * RATE);
    at = (at + w.rate) % whirr.length;
    track[Math.round(start * RATE) + i]! += louder * BED * level * whirr[Math.floor(at)]!;
  }
  rest(0.8);
}

list.push("THE BATTLE CRIES (each take in turn)");
for (const [who, words] of Object.entries({
  pawn: "Pawn: hup, hah, ho", passer: "Passed Pawn: its spring runs away with it, and a yip", knight: "Knight: an iron neigh and two hoofs", bishop: "Bishop: two words of a chant",
  rook: "Rook: a stone growl", queen: "Queen: a war horn", king: "King: a roar and his scepter", jester: "Jester: a cackle", clock: "Clock: its alarm rattling", hand: "Hand: knuckles, then hey-up",
  fork: "Fork: prongs and a current", broker: "Pawnbroker: a chuckle and his cash drawer", tiny: "The Pawnbroker's small pawns",
})) say(words, `cry:${who}` as RushSound);
part("SENDING AND WINDING");
say("A light piece's crank and spring", "send");
say("A heavy piece's (Rook, Queen, King)", "sendHeavy");
list.push(`${stamp(now())}  A pawn sent, as you hear it: crank, then cry`);
put(rushSound("send"), now()), put(rushSound("cry:pawn"), now() - 0.21), rest(0.8);
list.push(`${stamp(now())}  A queen sent`);
put(rushSound("sendHeavy"), now()), put(rushSound("cry:queen"), now() - 0.25), rest(0.8);
say("The Hand winds a friend", "crank");
part("FIGHTING");
say("Two pieces meet", "shove");
say("A knight hops", "hop");
say("A king stomps", "stomp");
say("A piece is turned around", "turn");
say("A clock bursts", "burst");
say("A zap", "zap");
say("Frozen", "frost");
say("A piece breaks", "gone");
say("A piece runs down and stops", "stopped");
part("POINTS, CARDS AND THE REST");
say("Yours gets across", "cross");
say("Theirs gets across", "lost");
list.push(`${stamp(now())}  The counter, 5 points`);
{ const at = now(); for (let i = 0; i < 4; i++) put(rushSound("points"), at + i * 0.075, 0.8); put(rushSound("counted"), at + 4 * 0.075); rest(0.8); }
say("A card played", "card");
say("A card drawn", "draw");
say("The next level", "level");
say("A hero lands", "hero");
say("Not enough in the bar", "refused");
say("You win", "win");
say("You lose", "lose");
part("THE CLOCKWORK UNDER THE BATTLE");
const walking = (light: number, heavy: number, wound = 1): Load => ({ light, heavy, wound });
bed("Three times as loud as in the game: 2 pieces", 4, () => walking(2, 0), 3);
bed("Three times as loud: 12 pieces, then they run down and stop", 9, (t) => (t < 4 ? walking(12, 0) : t < 7.5 ? walking(12, 0, 1 - (t - 4) / 3.5) : walking(0, 0, 0)), 3);
bed("Three times as loud: a rook and a queen among 6", 6, () => walking(4, 2), 3);
bed("As loud as in the game: 12 pieces and 2 big ones", 6, () => walking(12, 2));

part("THE CHAMPIONS (walking on, then his ult)");
say("The champion bar is full", "ready");
const NAMES = { dash: "Dash", hopper: "Chub & Chirp", gingerbread: "Ginger", smudgy: "Smudgy", grex: "Grex", clown: "Boingo", timber: "Timber", gardener: "Puddles", bramble: "Bramble", sawyer: "Sawyer", pig: "Wrangler", moo: "Moo & Moon", tiger: "Babur", zebra: "Don Dough", hollow: "Hollow", folio: "Folio", bigboy: "Big Boy", chandy: "Chandy", birdie: "Birdie", alfil: "Alfil", santa: "Santa", stranger: "The Stranger" };
for (const [id, name] of Object.entries(NAMES) as [keyof typeof NAMES, string][]) {
  list.push(`${stamp(now())}  ${name}`);
  for (const moment of ["enter", "ult"] as const) (put(rushSound(`${id}:${moment}`), now()), rest(moment === "enter" ? 0.4 : 0.9));
}

// (Through the game's own soft low-pass, sound.ts.)
const soften = lowpass(RATE, 6000, (t) => track[Math.round(t * RATE)] ?? 0);
const wav = Buffer.alloc(44 + track.length * 2);
wav.write("RIFF", 0), wav.writeUInt32LE(36 + track.length * 2, 4), wav.write("WAVEfmt ", 8);
wav.writeUInt32LE(16, 16), wav.writeUInt16LE(1, 20), wav.writeUInt16LE(1, 22), wav.writeUInt32LE(RATE, 24), wav.writeUInt32LE(RATE * 2, 28), wav.writeUInt16LE(2, 32), wav.writeUInt16LE(16, 34);
wav.write("data", 36), wav.writeUInt32LE(track.length * 2, 40);
let clipped = 0;
for (let i = 0; i < track.length; i++) {
  // (Louder than in the game, all by the same amount, to hear it on its own.)
  const v = 1.8 * soften(i / RATE);
  if (Math.abs(v) > 1) clipped++;
  wav.writeInt16LE(Math.round(32767 * Math.max(-1, Math.min(1, v))), 44 + i * 2);
}
writeFileSync(join(dir, "rush-sounds.wav"), wav);
writeFileSync(join(dir, "rush-sounds.txt"), `Rush's sounds, in the order of rush-sounds.wav (minutes:seconds)\n\n${list.join("\n")}\n`);
const names: RushSound[] = ["cry:pawn", "cry:passer", "cry:knight", "cry:bishop", "cry:rook", "cry:queen", "cry:king", "cry:jester", "cry:clock", "cry:hand", "cry:fork", "cry:broker", "cry:tiny", "send", "sendHeavy", "crank", "hop", "shove", "stomp", "turn", "burst", "zap", "frost", "gone", "stopped", "cross", "lost", "points", "counted", "card", "draw", "level", "hero", "refused", "win", "lose", "tick", "tread", "whirr", "ready", ...CHAMPION_CUES];
const rows = names.flatMap((name) => Array.from({ length: takesOf(name) }, (_, n) => {
  const m = measureSound(rushSound(name, n), RATE);
  return [`${name} ${n + 1}`, m.seconds.toFixed(2), m.peak.toFixed(2), m.mean.toFixed(1), Math.round(m.center), Math.round(m.middle * 100), Math.round(m.small * 100), m.rings.toFixed(3)].join(",");
}));
writeFileSync(join(dir, "rush-sounds.csv"), `sound,seconds,peak,mean dBFS,half its energy is under (Hz),% from 80 to 1500 Hz,% over 250 Hz,longest clear note over 1.2 kHz (s)\n${rows.join("\n")}\n`);
console.log(`${dir}: ${stamp(now())} long, ${list.length} lines, ${clipped} samples clipped`);
