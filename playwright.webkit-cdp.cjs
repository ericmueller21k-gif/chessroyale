// The specs' CDP calls, in WebKit (which has no CDP): the pointer ones through Playwright's own mouse, touches as the events a finger
// makes (pointer and touch events at the element under it), the CPU throttle as nothing. Anything else throws "not in WebKit".
const { join, dirname } = require("node:path");
const lib = join(dirname(require.resolve("playwright-core/package.json")), "lib", "client", "browserContext.js");
const { BrowserContext } = require(lib);
const real = BrowserContext.prototype.newCDPSession;
const touch = ({ type, points }) => {
  const w = window;
  if (!w.__fakeTouch) {
    // (The browser knows no pointer 7: a capture of it is kept here, as the finger's own would be.)
    const P = Element.prototype, cap = P.setPointerCapture, rel = P.releasePointerCapture, has = P.hasPointerCapture;
    P.setPointerCapture = function (id) { return id === 7 ? void (w.__fakeTouch.el = this) : cap.call(this, id); };
    P.releasePointerCapture = function (id) { return id === 7 ? undefined : rel.call(this, id); };
    P.hasPointerCapture = function (id) { return id === 7 ? w.__fakeTouch.el === this : has.call(this, id); };
  }
  const st = (w.__fakeTouch ||= { el: null, last: null });
  const kind = { touchStart: ["pointerdown", "touchstart"], touchMove: ["pointermove", "touchmove"], touchEnd: ["pointerup", "touchend"], touchCancel: ["pointercancel", "touchcancel"] }[type];
  const p = points[0] ?? st.last;
  if (!p) return;
  const under = document.elementFromPoint(p.x, p.y) ?? document.documentElement;
  if (type === "touchStart") st.el = under;
  const el = st.el?.isConnected ? st.el : under;
  st.last = p;
  const base = { bubbles: true, cancelable: true, composed: true, clientX: p.x, clientY: p.y };
  const pe = { ...base, pointerId: 7, pointerType: "touch", isPrimary: true, button: type === "touchMove" ? -1 : 0, buttons: type === "touchStart" || type === "touchMove" ? 1 : 0 };
  if (type === "touchStart") { el.dispatchEvent(new PointerEvent("pointerover", pe)); el.dispatchEvent(new PointerEvent("pointerenter", { ...pe, bubbles: false })); }
  el.dispatchEvent(new PointerEvent(kind[0], pe));
  let prevented = false;
  try {
    const t = new Touch({ identifier: 7, target: el, clientX: p.x, clientY: p.y, pageX: p.x + scrollX, pageY: p.y + scrollY });
    const on = points.length ? [t] : [];
    prevented = !el.dispatchEvent(new TouchEvent(kind[1], { ...base, touches: on, targetTouches: on, changedTouches: [t] }));
  } catch {}
  if (type === "touchStart") st.from = p;
  if (type === "touchEnd" && !prevented && st.from && Math.hypot(p.x - st.from.x, p.y - st.from.y) < 10) under.dispatchEvent(new MouseEvent("click", base));
};
BrowserContext.prototype.newCDPSession = async function (page) {
  if (this.browser()?.browserType().name() !== "webkit") return real.call(this, page);
  let detached = false;
  let press = null;
  return {
    on() {}, off() {}, once() {}, removeListener() {},
    detach: async () => { detached = true; },
    send: async (method, a = {}) => {
      if (detached) throw new Error("detached");
      if (method === "Emulation.setCPUThrottlingRate") return {};
      if (method === "Emulation.setDeviceMetricsOverride") return void (await page.setViewportSize({ width: a.width, height: a.height }));
      if (method === "Input.dispatchMouseEvent") {
        const button = a.button === "none" ? "left" : a.button;
        // (A press and its release sent together are one quick tap: made in the page in one go, however slow its frames.)
        if (a.type === "mousePressed") {
          const mine = (press = { a, quick: false });
          await new Promise((ok) => setTimeout(ok, 0));
          if (mine.quick) return page.evaluate(({ x, y }) => {
            const el = document.elementFromPoint(x, y) ?? document.documentElement;
            const o = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, button: 0, pointerId: 1, pointerType: "mouse", isPrimary: true };
            el.dispatchEvent(new PointerEvent("pointerdown", { ...o, buttons: 1 }));
            el.dispatchEvent(new MouseEvent("mousedown", { ...o, buttons: 1 }));
            el.dispatchEvent(new PointerEvent("pointerup", { ...o, buttons: 0 }));
            el.dispatchEvent(new MouseEvent("mouseup", { ...o, buttons: 0 }));
            el.dispatchEvent(new MouseEvent("click", o));
          }, a);
          press = null;
          await page.mouse.move(a.x, a.y);
          return page.mouse.down({ button });
        }
        if (a.type === "mouseReleased") {
          if (press) { press.quick = true; press = null; return; }
          return page.mouse.up({ button });
        }
        return page.mouse.move(a.x, a.y);
      }
      if (method === "Input.dispatchTouchEvent") return page.evaluate(touch, { type: a.type, points: (a.touchPoints ?? []).map((p) => ({ x: p.x, y: p.y })) });
      throw new Error(`${method}: not in WebKit`);
    },
  };
};

// WebKit logs a request a page change cancels as an error ("… due to access control checks."), which Chromium doesn't: not the page's error.
const { Page } = require(join(dirname(lib), "page.js"));
for (const name of ["on", "addListener"]) {
  const add = Page.prototype[name];
  Page.prototype[name] = function (event, fn) {
    if (event === "pageerror") return add.call(this, event, (e) => (/due to access control checks/.test(String(e?.message)) ? undefined : fn(e)));
    if (event === "console") return add.call(this, event, (m) => (/due to access control checks/.test(m.text()) ? undefined : fn(m)));
    return add.call(this, event, fn);
  };
}
