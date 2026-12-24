// The specs' CDP calls, in WebKit (which has no CDP): the pointer ones through Playwright's own mouse, touches as the events a finger
// makes (pointer and touch events at the element under it), the CPU throttle as nothing. Anything else throws "not in WebKit".
const { join, dirname } = require("node:path");
const lib = join(dirname(require.resolve("playwright-core/package.json")), "lib", "client", "browserContext.js");
const { BrowserContext } = require(lib);
const real = BrowserContext.prototype.newCDPSession;
const touch = ({ type, points }) => {
  const w = window;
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
  return {
    on() {}, off() {}, once() {}, removeListener() {},
    detach: async () => { detached = true; },
    send: async (method, a = {}) => {
      if (detached) throw new Error("detached");
      if (method === "Emulation.setCPUThrottlingRate") return {};
      if (method === "Emulation.setDeviceMetricsOverride") return void (await page.setViewportSize({ width: a.width, height: a.height }));
      if (method === "Input.dispatchMouseEvent") {
        const button = a.button === "none" ? "left" : a.button;
        if (a.type === "mousePressed") { await page.mouse.move(a.x, a.y); return page.mouse.down({ button }); }
        if (a.type === "mouseReleased") return page.mouse.up({ button });
        return page.mouse.move(a.x, a.y);
      }
      if (method === "Input.dispatchTouchEvent") return page.evaluate(touch, { type: a.type, points: (a.touchPoints ?? []).map((p) => ({ x: p.x, y: p.y })) });
      throw new Error(`${method}: not in WebKit`);
    },
  };
};
