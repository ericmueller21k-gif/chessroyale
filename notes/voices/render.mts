import { writeFileSync } from "node:fs";
import { speak, plan, type Voice } from "./voice.ts";
import * as one from "./one.ts";
const R = 44100;
const LINES = ["This is your pawn. Let me turn the lights on and show you around.", "Your team votes on every move. Shall we have a look?"];
const base: Voice = { hz: 415, head: 1.5, len: 0.108, every: 3.8, rest: 0.016, stop: 0.13, lean: 3.2, hop: 1.6, fall: 3, hold: 0.95, bite: 1, breath: 0.12, wobble: 0.12, open: 0.75 };
export const VOICES: Record<string, Voice> = {
  "2-talks": base,
  "3-quick": { ...base, hz: 420, len: 0.082, rest: 0.008, stop: 0.09, every: 3.4, lean: 3.6, hop: 2, bite: 1.1 },
  "4-bouncy": { ...base, hz: 385, len: 0.115, rest: 0.028, stop: 0.14, every: 4.4, lean: 5.5, hop: 3.6, fall: 2, hold: 0.72, bite: 1.3, open: 0.95, wobble: 0.05 },
};
const wav = (x: Float32Array, f: string) => { const b = Buffer.alloc(44 + x.length * 2); b.write("RIFF", 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(R, 24); b.writeUInt32LE(R * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(x.length * 2, 40); x.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2)); writeFileSync(f, b); };
const join = (parts: Float32Array[]) => { const gap = Math.round(0.7 * R); const n = parts.reduce((a, p) => a + p.length + gap, 0); const o = new Float32Array(n); let at = Math.round(0.1 * R); for (const p of parts) { o.set(p.subarray(0, n - at), at); at += p.length + gap; } return o; };
// A-weighted loudness matched across them.
const loud = (x: Float32Array) => { let p1 = 0, y = 0, e = 0, c = 0; for (const s of x) { y = 0.93 * (y + s - p1); p1 = s; if (Math.abs(s) > 0.004) { e += y * y; c++; } } return Math.sqrt(e / c); };
const save = (x: Float32Array, name: string) => { const g = 0.075 / loud(x); let pk = 0; for (let i = 0; i < x.length; i++) { x[i]! *= g; pk = Math.max(pk, Math.abs(x[i]!)); } wav(x, `${name}.wav`); console.log(name, "gain", g.toFixed(2), "peak", pk.toFixed(2), "s", (x.length / R).toFixed(2)); };
const bank = one.syllables(R);
save(join(LINES.map((l) => { const o = new Float32Array(Math.round((l.length * 0.026 + 0.2) * R)); for (const n of one.mumbleLine(l, 26)) { const b = bank[n.n]!, at = Math.round((n.at / 1000) * R); for (let i = 0; i * n.rate < b.length - 1 && at + i < o.length; i++) { const x = i * n.rate, k = Math.floor(x); o[at + i]! += n.level * (b[k]! + (b[k + 1]! - b[k]!) * (x - k)); } } return o; })), "1-lower");
for (const [k, v] of Object.entries(VOICES)) { const t0 = performance.now(); const p = LINES.map((l) => speak(l, v, R)); const ms = performance.now() - t0; console.log(k, "made in ms", ms.toFixed(0), "| typed s", LINES.map((l) => (l.length * 0.026).toFixed(1)).join(","), "| said s", LINES.map((l) => plan(l, v).end.toFixed(1)).join(","), "| syllables", LINES.map((l) => plan(l, v).syls.map((s) => s.on + s.v).join(" ")).join(" / ")); save(join(p), k); }
