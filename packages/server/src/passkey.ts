/**
 * Passkeys (WebAuthn) checked with the platform's own crypto: what a browser answers when it makes one (`checkMade`) and when it signs with
 * one (`checkSigned`). No attestation (we don't ask who built the device), ES256 and RS256 only (Apple, Google and Windows Hello). Pure: the
 * stored devices and the one-time questions are control-passkeys.ts.
 * The steps are the WebAuthn standard's (https://www.w3.org/TR/webauthn-3/, sections 7.1 and 7.2): the question, the address and the site must
 * be ours, the person must have been there and proven it was them (Face ID, a fingerprint or the device's code), and the signature must hold.
 */

/** Where a passkey belongs: the page's whole address, its host, and the question just asked (base64url). */
export interface PasskeyAsk {
  origin: string;
  host: string;
  challenge: string;
}
export interface PasskeySigned {
  id: string;
  clientDataJSON: string;
  authenticatorData: string;
  signature: string;
}
export interface PasskeyMade {
  id: string;
  clientDataJSON: string;
  authenticatorData: string;
  /** The public key as the browser gives it (`getPublicKey()`: SPKI). */
  publicKey: string;
  alg: number;
}
export interface PasskeyKey {
  alg: number;
  publicKey: string;
  counter: number;
}

type Bytes = Uint8Array<ArrayBuffer>;
export const toB64url = (b: Uint8Array): string => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
/** base64url's bytes, or null (another alphabet, or longer than any passkey's field is). */
function bytes(s: unknown): Bytes | null {
  if (typeof s !== "string" || !s || s.length > 8192 || !/^[A-Za-z0-9_-]+$/.test(s)) return null;
  try {
    return Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}
const sha = async (b: Bytes): Promise<Bytes> => new Uint8Array(await crypto.subtle.digest("SHA-256", b));
const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((x, i) => x === b[i]);

/** The person was there (0x01) and proved it was them (0x04); the answer holds a new passkey (0x40). */
const THERE = 0x01;
const PROVEN = 0x04;
const HAS_KEY = 0x40;
/** Kept in more than one place (0x10), which only a passkey that may be (0x08) can say. */
const COPIED = 0x10;
const MAY_COPY = 0x08;

/** The browser's side of an answer: the right kind, to our question, on our page, not from inside another site's frame. */
function clientOk(raw: Bytes, type: "webauthn.get" | "webauthn.create", ask: PasskeyAsk): boolean {
  try {
    const c = JSON.parse(new TextDecoder().decode(raw)) as Record<string, unknown>;
    return c.type === type && c.challenge === ask.challenge && c.origin === ask.origin && (c.crossOrigin === undefined || c.crossOrigin === false);
  } catch {
    return false;
  }
}
/** The device's side: a passkey of our address, with the person there and proven. */
const deviceOk = async (data: Bytes, ask: PasskeyAsk): Promise<boolean> =>
  data.length >= 37 && same(data.subarray(0, 32), await sha(Uint8Array.from(new TextEncoder().encode(ask.host)))) && (data[32]! & (THERE | PROVEN)) === (THERE | PROVEN) && (data[32]! & (COPIED | MAY_COPY)) !== COPIED;
const counterOf = (data: Bytes) => new DataView(data.buffer, data.byteOffset).getUint32(33);

async function importKey(alg: number, spki: Bytes): Promise<CryptoKey | null> {
  try {
    if (alg === -7) return await crypto.subtle.importKey("spki", spki, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    if (alg !== -257) return null;
    const key = await crypto.subtle.importKey("spki", spki, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    return (key.algorithm as unknown as { modulusLength: number }).modulusLength >= 2048 ? key : null;
  } catch {
    return null;
  }
}

/** An ES256 signature as WebAuthn sends it (DER: two numbers, each with its length) in the 64 bytes WebCrypto takes; null if it isn't one. */
function rawSignature(der: Bytes): Bytes | null {
  const out = new Uint8Array(64);
  if (der[0] !== 0x30 || der[1] !== der.length - 2) return null;
  let at = 2;
  for (const end of [32, 64]) {
    const size = der[at + 1] ?? 0;
    if (der[at] !== 0x02 || size < 1 || at + 2 + size > der.length) return null;
    let n = der.subarray(at + 2, at + 2 + size);
    while (n.length > 32 && n[0] === 0) n = n.subarray(1);
    if (n.length > 32) return null;
    out.set(n, end - n.length);
    at += 2 + size;
  }
  return at === der.length ? out : null;
}

/** A new passkey, checked: null unless it was made on our page, to our question, by a person the device knew. */
export async function checkMade(made: PasskeyMade, ask: PasskeyAsk): Promise<PasskeyKey | null> {
  const [client, data, spki, id] = [bytes(made?.clientDataJSON), bytes(made?.authenticatorData), bytes(made?.publicKey), bytes(made?.id)];
  if (!client || !data || !spki || !id || !clientOk(client, "webauthn.create", ask) || !(await deviceOk(data, ask))) return null;
  // (After the 37 bytes: the device's model, 16; the passkey's id, its length first.)
  if (!(data[32]! & HAS_KEY) || data.length < 55 || !same(data.subarray(55, 55 + ((data[53]! << 8) | data[54]!)), id)) return null;
  return (await importKey(made.alg, spki)) ? { alg: made.alg, publicKey: made.publicKey, counter: counterOf(data) } : null;
}

/** A yes by a stored passkey, checked: its new counter, or null. A counter that didn't go up (where the device counts) is a copy's: refused. */
export async function checkSigned(signed: PasskeySigned, key: PasskeyKey, ask: PasskeyAsk): Promise<number | null> {
  const [client, data, sent, spki] = [bytes(signed?.clientDataJSON), bytes(signed?.authenticatorData), bytes(signed?.signature), bytes(key.publicKey)];
  if (!client || !data || !sent || !spki || !clientOk(client, "webauthn.get", ask) || !(await deviceOk(data, ask))) return null;
  const counter = counterOf(data);
  if ((key.counter || counter) && counter <= key.counter) return null;
  const use = await importKey(key.alg, spki);
  const signature = key.alg === -7 ? rawSignature(sent) : sent;
  if (!use || !signature) return null;
  const hash = await sha(client);
  const over = new Uint8Array(data.length + hash.length);
  over.set(data);
  over.set(hash, data.length);
  return (await crypto.subtle.verify(key.alg === -7 ? { name: "ECDSA", hash: "SHA-256" } : "RSASSA-PKCS1-v1_5", use, signature, over)) ? counter : null;
}
