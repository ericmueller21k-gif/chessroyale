/**
 * The Control Room's own script, on every one of its pages (control-page.ts puts it there under the page's nonce): `control` for the pages.
 *   control.get(path)            reads
 *   control.send(path, body)     a note: no passkey
 *   control.change(path, body)   a change: asks for the passkey, for exactly this, then sends it once
 * Each answers the server's JSON, or throws an Error whose message is for the person (`canceled` true when they closed the passkey's box).
 * Call `change` straight from a tap: a phone shows the passkey's box only then.
 */
export const CONTROL_CLIENT = String.raw`
window.control = (function () {
  function b64(buf) { return btoa(String.fromCharCode.apply(null, new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  function buf(s) { return Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), function (c) { return c.charCodeAt(0); }); }
  async function call(method, path, raw, passkey) {
    var headers = {};
    if (raw !== undefined) headers["content-type"] = "application/json";
    if (passkey) headers["x-control-passkey"] = btoa(JSON.stringify(passkey)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    var res;
    try { res = await fetch(path, { method: method, headers: headers, body: raw, credentials: "same-origin", redirect: "manual" }); }
    catch (e) { throw new Error("No answer from the server. Check your connection, then try again."); }
    // (Nothing here redirects: that's Cloudflare asking for its own sign-in again.)
    if (res.type === "opaqueredirect") throw new Error("Cloudflare wants you to sign in again. Reload this page.");
    var data = await res.json().catch(function () { return {}; });
    if (res.ok) return data;
    if (data.signIn) location.href = "/control/sign-in?to=" + encodeURIComponent(location.pathname);
    throw Object.assign(new Error(data.message || "Something went wrong."), { status: res.status, data: data });
  }
  function send(path, body) { return call("POST", path, JSON.stringify(body || {})); }
  function closed(e) {
    if (e && e.name === "InvalidStateError") return new Error("This device is already set up.");
    return Object.assign(new Error("Canceled. Nothing was changed."), { canceled: true });
  }
  async function yes(ask) {
    var got;
    try {
      got = await navigator.credentials.get({ publicKey: { challenge: buf(ask.challenge), rpId: ask.host, userVerification: "required", timeout: 110000,
        allowCredentials: ask.keys.map(function (id) { return { type: "public-key", id: buf(id) }; }) } });
    } catch (e) { throw closed(e); }
    return { id: got.id, clientDataJSON: b64(got.response.clientDataJSON), authenticatorData: b64(got.response.authenticatorData), signature: b64(got.response.signature) };
  }
  async function make(ask) {
    var made;
    try {
      made = await navigator.credentials.create({ publicKey: { challenge: buf(ask.challenge), rp: { id: ask.host, name: "HunChess Control Room" },
        user: { id: buf(ask.user.id), name: ask.user.name, displayName: "Control Room" }, timeout: 110000, attestation: "none",
        pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
        authenticatorSelection: { residentKey: "preferred", userVerification: "required" },
        excludeCredentials: ask.keys.map(function (id) { return { type: "public-key", id: buf(id) }; }) } });
    } catch (e) { throw closed(e); }
    var r = made.response;
    return { id: made.id, clientDataJSON: b64(r.clientDataJSON), authenticatorData: b64(r.getAuthenticatorData()), publicKey: b64(r.getPublicKey()), alg: r.getPublicKeyAlgorithm() };
  }
  async function change(path, body) {
    var raw = JSON.stringify(body || {});
    var hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw)))).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
    return call("POST", path, raw, await yes(await send("/api/control/ask", { path: path, hash: hash })));
  }
  return {
    get: function (path) { return call("GET", path); },
    send: send,
    change: change,
    signIn: async function () { return send("/api/control/sign-in", { passkey: await yes(await send("/api/control/sign-in/ask", {})) }); },
    setUp: async function (code, name) { return send("/api/control/sign-in/setup", { code: code, name: name, device: await make(await send("/api/control/sign-in/ask", { for: "setup" })) }); },
    makeDevice: async function () { return make(await send("/api/control/ask", { for: "add" })); }
  };
})();
`;
