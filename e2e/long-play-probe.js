// What a long session leaves behind (e2e/long-play.spec.ts): installed in the page before the app (page.addInitScript). Plain JS, beside
// mem-probe.js (pictures) and perf-probe.js (timers). It keeps weak references only, so counting a thing never holds it.
export function longPlayProbe() {
  const w = window;
  const at = () => (new Error().stack ?? "").split("\n").slice(3, 8).map((l) => l.replace(/^.*\/assets\//, "").replace(/^\s*at /, "").replace(/\)$/, "")).join(" < ");
  // Listeners on what outlives a screen: the window, the page, its body, the screen's size and media queries.
  const long = new Map();
  const nameOf = (t) => (t === w ? "window" : t === document ? "document" : t === document.documentElement ? "html" : t === document.body ? "body" : t === w.visualViewport ? "viewport" : t instanceof MediaQueryList ? "media" : t === navigator.serviceWorker ? "sw" : t === screen.orientation ? "orientation" : null);
  const add = EventTarget.prototype.addEventListener;
  const remove = EventTarget.prototype.removeEventListener;
  const kept = new WeakMap();
  EventTarget.prototype.addEventListener = function (type, fn, o) {
    const n = fn && nameOf(this ?? w);
    if (n) {
      const cap = typeof o === "boolean" ? o : !!o?.capture;
      const target = this ?? w;
      if (!kept.has(target)) kept.set(target, new Map());
      const m = kept.get(target);
      const k = `${type}:${cap}`;
      if (!m.has(k)) m.set(k, new Set());
      if (!m.get(k).has(fn)) {
        m.get(k).add(fn);
        const id = `${n} ${type}`;
        if (!long.has(id)) long.set(id, new Map());
        const e = { by: at() };
        long.get(id).set(e, 1);
        const off = () => (m.get(k).delete(fn), long.get(id).delete(e));
        fn.__off ??= new Map();
        fn.__off.set(`${n}:${k}`, off);
        if (typeof o === "object" && o?.signal) add.call(o.signal, "abort", off, { once: true });
        if (typeof o === "object" && o?.once) add.call(target, type, off, { once: true, capture: cap });
      }
    }
    return add.call(this ?? w, type, fn, o);
  };
  EventTarget.prototype.removeEventListener = function (type, fn, o) {
    const n = fn && nameOf(this ?? w);
    if (n) fn.__off?.get(`${n}:${type}:${typeof o === "boolean" ? o : !!o?.capture}`)?.();
    return remove.call(this ?? w, type, fn, o);
  };
  // Things made and closed: sockets, observers, workers, sounds, object addresses, channels.
  const refs = {};
  const track = (kind, C) => {
    if (!w[C]) return;
    refs[kind] ??= [];
    w[C] = new Proxy(w[C], {
      construct(T, args, N) {
        const o = Reflect.construct(T, args, N);
        refs[kind].push({ r: new WeakRef(o), by: at() });
        return o;
      },
    });
  };
  track("sockets", "WebSocket");
  track("audioEls", "Audio");
  track("audioCtx", "AudioContext");
  track("channels", "BroadcastChannel");
  for (const [kind, C] of [["mutation", "MutationObserver"], ["resize", "ResizeObserver"], ["intersect", "IntersectionObserver"]]) {
    const P = w[C]?.prototype;
    if (!P) continue;
    const on = new Map();
    const id = new WeakMap();
    let n = 0;
    const { observe, disconnect } = P;
    P.observe = function (...a) {
      if (!id.has(this)) id.set(this, ++n);
      if (!on.has(id.get(this))) on.set(id.get(this), { r: new WeakRef(this), by: at() });
      return observe.apply(this, a);
    };
    P.disconnect = function () {
      on.delete(id.get(this));
      return disconnect.call(this);
    };
    refs[kind] = { list: () => [...on.values()] };
  }
  const urls = new Map();
  const make = URL.createObjectURL.bind(URL), drop = URL.revokeObjectURL.bind(URL);
  URL.createObjectURL = (b) => {
    const u = make(b);
    urls.set(u, { by: at(), size: b.size ?? 0 });
    return u;
  };
  URL.revokeObjectURL = (u) => (urls.delete(u), drop(u));
  // Sound nodes still alive.
  const nodes = [];
  const Ctx = w.BaseAudioContext;
  if (Ctx)
    for (const k of Object.getOwnPropertyNames(Ctx.prototype)) {
      if (!k.startsWith("create") || typeof Ctx.prototype[k] !== "function" || k === "createPeriodicWave") continue;
      const f = Ctx.prototype[k];
      Ctx.prototype[k] = function (...a) {
        const o = f.apply(this, a);
        nodes.push({ r: new WeakRef(o), k: k.slice(6), by: at() });
        return o;
      };
    }
  // Timers with who set them.
  const ivs = new Map();
  const tos = new Map();
  const si = w.setInterval.bind(w), ci = w.clearInterval.bind(w), st = w.setTimeout.bind(w), ct = w.clearTimeout.bind(w);
  w.setInterval = (f, ms, ...a) => {
    const i = si(f, ms, ...a);
    ivs.set(i, `${ms} ms ${at()}`);
    return i;
  };
  w.setTimeout = (f, ms, ...a) => {
    const i = st((...x) => (tos.delete(i), typeof f === "function" ? f(...x) : undefined), ms, ...a);
    tos.set(i, `${ms} ms ${at()}`);
    return i;
  };
  w.clearInterval = w.clearTimeout = (i) => (ivs.delete(i), tos.delete(i), ci(i), ct(i));
  let rafs = 0;
  const rafBy = new Map();
  const raf = w.requestAnimationFrame.bind(w);
  let who = false;
  w.requestAnimationFrame = (f) => {
    const by = who ? at() : "";
    return raf((t) => (rafs++, by && rafBy.set(by, (rafBy.get(by) ?? 0) + 1), f(t)));
  };
  const store = (s) => {
    let bytes = 0;
    const keys = {};
    for (let i = 0; i < s.length; i++) {
      const k = s.key(i);
      const n = k.length + (s.getItem(k)?.length ?? 0);
      bytes += n;
      keys[k] = n;
    }
    return { bytes, keys };
  };
  const tally = (l) => {
    const m = {};
    for (const x of l) m[x] = (m[x] ?? 0) + 1;
    return m;
  };
  /** Everything at rest: call it after a forced collection. Frames and the callbacks per frame over `ms`. */
  w.__long = async (ms = 1000) => {
    who = true;
    rafBy.clear();
    const r0 = rafs, t0 = performance.now();
    const dts = [];
    let last = t0;
    while (performance.now() - t0 < ms) {
      const t = await new Promise((r) => raf(r));
      dts.push(t - last);
      last = t;
    }
    who = false;
    const s = dts.slice(1).sort((a, b) => a - b);
    const listeners = {};
    const by = {};
    for (const [k, m] of long) if (m.size) (listeners[k] = m.size), (by[`listen ${k}`] = tally([...m.keys()].map((e) => e.by)));
    const live = (l) => l.filter((x) => x.r.deref());
    const socks = live(refs.sockets ?? []).filter((x) => x.r.deref().readyState < 2);
    const obs = (k) => (refs[k]?.list ? live(refs[k].list()) : []);
    const aliveNodes = live(nodes);
    const playing = live(refs.audioEls ?? []).filter((x) => !x.r.deref().paused);
    by.intervals = tally([...ivs.values()]);
    by.timeouts = tally([...tos.values()]);
    by.nodes = tally(aliveNodes.map((n) => `${n.k} ${n.by}`));
    by.raf = Object.fromEntries(rafBy);
    for (const k of ["mutation", "resize", "intersect"]) by[k] = tally(obs(k).map((x) => x.by));
    by.sockets = tally(socks.map((x) => x.r.deref().url.replace(/\?.*/, "")));
    by.urls = tally([...urls.values()].map((u) => u.by));
    const ls = store(localStorage), ss = store(sessionStorage);
    return {
      counts: {
        elements: document.getElementsByTagName("*").length,
        styles: document.querySelectorAll("style, link[rel=stylesheet]").length,
        listeners: Object.values(listeners).reduce((a, b) => a + b, 0),
        intervals: ivs.size,
        timeouts: tos.size,
        rafPerFrame: +((rafs - r0) / Math.max(1, dts.length)).toFixed(2),
        p50: +(s[Math.floor(s.length / 2)] ?? 0).toFixed(1),
        p95: +(s[Math.floor(s.length * 0.95)] ?? 0).toFixed(1),
        sockets: socks.length,
        audioNodes: aliveNodes.length,
        audioCtx: live(refs.audioCtx ?? []).filter((x) => x.r.deref().state !== "closed").length,
        audioEls: live(refs.audioEls ?? []).length,
        playing: playing.length,
        mutation: obs("mutation").length,
        resize: obs("resize").length,
        intersect: obs("intersect").length,
        channels: live(refs.channels ?? []).length,
        urls: urls.size,
        anims: document.getAnimations().length,
        localKB: +(ls.bytes / 1024).toFixed(1),
        sessionKB: +(ss.bytes / 1024).toFixed(1),
      },
      listeners,
      local: ls.keys,
      session: ss.keys,
      by,
    };
  };
}
