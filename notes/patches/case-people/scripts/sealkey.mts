import { readFileSync, mkdtempSync, writeFileSync } from "node:fs"; import { createHash, createPublicKey } from "node:crypto"; import { tmpdir } from "node:os";
import { Sealed, makeKeys, unseal } from "/home/user/chessroyale/packages/sim/scripts/anticheat-real/seal.ts";
const [key, pubs, out] = process.argv.slice(2) as string[];
const pem = readFileSync(key!, "utf8"); const dir = readFileSync(pubs!, "utf8").trim().split(",")[1]!;
const fp = (b: string) => createHash("sha256").update(Buffer.from(b, "base64")).digest("hex").slice(0, 16);
new Sealed(out!, dir).line(pem);
const t = mkdtempSync(tmpdir() + "/k-") + "/"; new Sealed(t + "x", makeKeys(t)).line(pem);
console.log("sealed to the public key", fp(dir), "| my public key", fp(createPublicKey(pem).export({ type: "spki", format: "der" }).toString("base64")), "| same code opens again:", unseal(t + "x", t + "key.pem")[0] === pem, "| key text in the file:", readFileSync(out!, "utf8").includes("PRIVATE"));
