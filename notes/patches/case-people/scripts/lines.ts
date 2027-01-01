import { writeFileSync, appendFileSync } from "node:fs";
import { unseal, sealedFiles } from "/home/user/chessroyale/packages/sim/scripts/anticheat-real/seal.ts";
// lines.ts <dir> <suffix> <key> <table.sealed> <out dir>: one reader's files opened into lines.jsonl and table.json (never in the repository)
const [dir, suffix, key, table, out] = process.argv.slice(2) as [string, string, string, string, string];
writeFileSync(out + "/table.json", unseal(table, key)[0]!); writeFileSync(out + "/lines.jsonl", "");
let n = 0; for (const f of sealedFiles(dir, "people-")) if (f.endsWith(suffix)) for (const l of unseal(f, key)) { appendFileSync(out + "/lines.jsonl", l + "\n"); n++; }
console.log(n, "lines");
