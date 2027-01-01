import { readFileSync, readdirSync, writeFileSync } from "node:fs"; import { constants, createPrivateKey, createPublicKey, privateDecrypt, publicEncrypt, createHash } from "node:crypto";
// relock.mts <key.pem> <new public key file> <out> <files…>: each file's own AES key (its first line) locked again to another reader
const [key, pub, out, ...files] = process.argv.slice(2) as string[]; const P = constants.RSA_PKCS1_OAEP_PADDING;
const mine = createPrivateKey(readFileSync(key!)); const b = readFileSync(pub!, "utf8").trim(); const theirs = createPublicKey({ key: Buffer.from(b, "base64"), format: "der", type: "spki" });
console.log("new key", theirs.asymmetricKeyDetails?.modulusLength, "sha256(base64)", createHash("sha256").update(b).digest("hex").slice(0, 12));
writeFileSync(out!, files.map((f) => f.split("/").pop() + " " + publicEncrypt({ key: theirs, padding: P, oaepHash: "sha256" }, privateDecrypt({ key: mine, padding: P, oaepHash: "sha256" }, Buffer.from(readFileSync(f, "utf8").split("\n")[0]!, "base64"))).toString("base64")).join("\n") + "\n");
console.log(files.length, "first lines locked again");
