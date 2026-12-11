// Hash every export of every art module (walking objects, invoking getters) and every frame's pixel keys of every Character found.
// Usage: npx tsx art-hash.ts <out.json> [reverse]
import { createHash } from "node:crypto";
import { readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
const CH = (process.env.ROOT ?? "/home/user/chessroyale") + "/packages/app/src/characters";
const { frameKeys } = await import(CH + "/sprite.ts");
let files = ["", "effects", "sidekicks"].flatMap((d) => readdirSync(resolve(CH, d)).filter((f) => f.endsWith(".ts")).map((f) => resolve(CH, d, f))).sort();
if (process.argv[3] === "reverse") files = files.reverse();
const memo = new Map<object, string>();
const busy = new Set<object>();
const h = (s: string) => createHash("sha1").update(s).digest("hex").slice(0, 16);
const isChar = (v: any) => v && typeof v === "object" && "parts" in v && "anims" in v && typeof v.w === "number";
function walk(v: any, depth: number): string {
  if (v === null || v === undefined || typeof v !== "object") return typeof v === "function" ? "fn" : JSON.stringify(v) ?? String(v);
  if (memo.has(v)) return memo.get(v)!;
  if (busy.has(v)) return "cycle";
  if (depth > 10) return "deep";
  busy.add(v);
  let s: string;
  try {
    if (ArrayBuffer.isView(v)) s = "ta:" + h(Buffer.from((v as any).buffer).toString("base64"));
    else if (Array.isArray(v) || (typeof v.length === "number" && Object.keys(v).every((k) => /^\d+$/.test(k)))) s = "[" + Array.from(v as ArrayLike<unknown>).map((x) => walk(x, depth + 1)).join(",") + "]";
    else if (v instanceof Map) s = "M{" + [...v].map(([k, x]) => walk(k, depth + 1) + ":" + walk(x, depth + 1)).join(",") + "}";
    else if (v instanceof Set) s = "S{" + [...v].map((x) => walk(x, depth + 1)).join(",") + "}";
    else {
      // (A character's parts are judged through its frames: a shared lazy record lists what's been made so far.)
      const keys = Object.keys(v).sort().filter((k) => !(isChar(v) && k === "parts"));
      s = "{" + keys.map((k) => { let x; try { x = v[k]; } catch (e) { x = "ERR:" + String(e); } return k + ":" + walk(x, depth + 1); }).join(",") + "}";
      if (isChar(v)) {
        const fr: string[] = [];
        for (const name of Object.keys(v.anims).sort()) {
          try { for (const f of v.anims[name].frames) fr.push(name + ":" + JSON.stringify(frameKeys(v, f))); } catch (e) { fr.push(name + ":ERR " + String(e).slice(0, 80)); }
        }
        s += "frames:" + h(fr.join("\n"));
        if (CUR) for (const name of Object.keys(v.anims)) res[CUR + ":anim:" + name] = h(fr.filter((l) => l.startsWith(name + ":")).join("\n"));
      }
    }
  } finally { busy.delete(v); }
  const out = s.length > 64 ? "#" + h(s) : s;
  memo.set(v, out);
  return out;
}
// An export that became a function made on first use: hashed as the value it returns, under its old name.
const ALIAS: Record<string, string> = JSON.parse(process.env.ALIAS ?? "{}");
const res: Record<string, string> = {};
let CUR = "";
for (const f of files) {
  const m = await import(f);
  for (const k of Object.keys(m).sort()) {
    CUR = f.replace(CH + "/", "") + ":" + k;
    const old = ALIAS[f.replace(CH + "/", "") + ":" + k];
    if (old) res[f.replace(CH + "/", "") + ":" + old] = walk(m[k](), 0);
    else res[f.replace(CH + "/", "") + ":" + k] = walk(m[k], 0);
  }
}
writeFileSync(process.argv[2]!, JSON.stringify(res, Object.keys(res).sort(), 1));
console.log(Object.keys(res).length, "exports hashed");
