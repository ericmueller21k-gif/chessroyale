/**
 * Sealing what a batch on GitHub's runners uploads (the #1155 review's S5; the anchored re-read and the scale run): each runner writes its
 * output as lines under a fresh AES-256-GCM key, the key itself under an RSA-OAEP public key made for the run. The public key goes to the
 * batch in its env (it can be public); the private key never leaves the cache on the box that started the run, so an artifact is readable
 * there only.
 */
import {
  constants,
  createCipheriv,
  createDecipheriv,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  privateDecrypt,
  publicEncrypt,
  randomBytes,
} from "node:crypto";
import { appendFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";

/** A file of sealed lines: the first line the AES key under the public key, then each line its IV, tag and gzipped text. */
export class Sealed {
  private key = randomBytes(32);
  constructor(
    private file: string,
    pubBase64: string,
  ) {
    const k = createPublicKey({ key: Buffer.from(pubBase64, "base64"), format: "der", type: "spki" });
    writeFileSync(file, publicEncrypt({ key: k, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, this.key).toString("base64") + "\n");
  }
  line(text: string): void {
    const iv = randomBytes(12);
    const c = createCipheriv("aes-256-gcm", this.key, iv);
    const ct = Buffer.concat([c.update(gzipSync(text)), c.final()]);
    appendFileSync(this.file, Buffer.concat([iv, c.getAuthTag(), ct]).toString("base64") + "\n");
  }
}

/** A sealed file's lines, opened with the private key at `keyFile` (PEM). */
export function unseal(file: string, keyFile: string): string[] {
  const priv = createPrivateKey(readFileSync(keyFile, "utf8"));
  const [head, ...rest] = readFileSync(file, "utf8").split("\n").filter(Boolean);
  if (!head) return [];
  const key = privateDecrypt({ key: priv, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, Buffer.from(head, "base64"));
  return rest.map((l) => {
    const b = Buffer.from(l, "base64");
    const d = createDecipheriv("aes-256-gcm", key, b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return gunzipSync(Buffer.concat([d.update(b.subarray(28)), d.final()])).toString("utf8");
  });
}

/** Every sealed file under `dir` whose name starts with `prefix`. */
export function sealedFiles(dir: string, prefix: string): string[] {
  const out: string[] = [];
  const walk = (d: string) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (e.isDirectory()) walk(d + "/" + e.name);
      else if (e.name.startsWith(prefix) && e.name.endsWith(".sealed")) out.push(d + "/" + e.name);
    }
  };
  walk(dir);
  return out.sort();
}

/** A key pair in `dir` (key.pem, kept there): returns the public key (base64 DER) for the batch's env. */
export function makeKeys(dir: string): string {
  mkdirSync(dir, { recursive: true });
  const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 3072 });
  writeFileSync(dir + "key.pem", privateKey.export({ type: "pkcs8", format: "pem" }));
  return publicKey.export({ type: "spki", format: "der" }).toString("base64");
}
