/**
 * The case reader's draw without names, so parts can still be cut if the box that drew it is gone.
 *   nameless.mts make <cache dir> <out dir> <director's public key file>   people.json, marks.json and used.txt with each name replaced by a letter and the random number; the exam's players sealed
 *   nameless.mts put <out dir> <cache dir> [director's key.pem]            written back as plan.ts reads them (without the key: learn and choose only)
 * Run from a checkout of claude/case-people (it needs packages/sim/scripts).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { pathToFileURL } from "node:url";
const at = (f: string) => import(pathToFileURL(process.cwd() + "/packages/sim/scripts/" + f).href);
const { usedTag } = await at("anticheat-people/find.ts");
const { Sealed, unseal } = await at("anticheat-real/seal.ts");
const [mode, from, to, key] = process.argv.slice(2) as string[];
const START = Date.parse("2026-06-01T00:00:00Z");
if (mode === "make") {
  const people = JSON.parse(readFileSync(from + "/people.json", "utf8"));
  const marks = JSON.parse(readFileSync(from + "/marks.json", "utf8"));
  const used = new Set(readFileSync(from + "/used.txt", "utf8").split(/\s+/).filter(Boolean));
  // (The label's letter: one where the used players' new tags match nobody else, as the tags are short.)
  const isUsed = (x: any) => x.set !== "exam" && used.has(usedTag(x.key));
  const L = [..."pqrstuvwxyzabcdefghijklmno"].find((c) => { const t = new Set(people.filter(isUsed).map((x: any) => usedTag(c + x.p))); return people.every((x: any) => isUsed(x) || !t.has(usedTag(c + x.p))); });
  if (!L) throw new Error("no label fits");
  const part = (f: (x: any) => boolean) => {
    const v = people.filter(f);
    return JSON.stringify({
      people: v.map((x: any) => ({ ...x, key: L + x.p })),
      marks: Object.fromEntries(v.filter((x: any) => marks[x.key]).map((x: any) => [L + x.p, { ...marks[x.key], ...(x.set === "exam" && used.has(usedTag(x.key)) ? { mark: "missing" } : {}), created: (marks[x.key].created ?? 0) >= START ? START : 0 }])),
      // (An exam player on the used list leaves as "missing"; choose needs the list itself.)
      used: v.filter(isUsed).map((x: any) => usedTag(L + x.p)),
    });
  };
  writeFileSync(to + "/people-learn-choose.json.gz", gzipSync(part((x) => x.set !== "exam"), { level: 9 }));
  new Sealed(to + "/people-exam.sealed", readFileSync(key!, "utf8").trim()).line(part((x) => x.set === "exam"));
} else if (mode === "put") {
  if (existsSync(to + "/people.json")) throw new Error("there is a people.json there already");
  mkdirSync(to!, { recursive: true });
  const parts = [gunzipSync(readFileSync(from + "/people-learn-choose.json.gz")).toString("utf8"), ...(key ? unseal(from + "/people-exam.sealed", key) : [])].map((x) => JSON.parse(x));
  writeFileSync(to + "/people.json", JSON.stringify(parts.flatMap((x) => x.people)));
  writeFileSync(to + "/marks.json", JSON.stringify(Object.assign({}, ...parts.map((x) => x.marks))));
  writeFileSync(to + "/used.txt", parts.flatMap((x) => x.used).join("\n") + "\n");
}
