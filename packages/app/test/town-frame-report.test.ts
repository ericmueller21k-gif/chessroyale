import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AFTER_CARD_MS, CardWatch, afterFrame, noteLinked, F, FpsCount, FrameRec, GpuGauge, MAX_FRAMES, NP, NS, P, PART_NAMES, PART_SHORT, REC, RUN_MS, STALL, SUM_NAMES, WAIT, browserOf, gpuOf, newRun, reportMs, quantile, refreshOf, setRec, summarize, timerStep, upName, whatOf, type RunData } from "../src/town/frame-report.ts";
import { afterLine, gpuLine, panelHtml } from "../src/town/frame-report-panel.ts";

/** A run of frames: each [ms, flags, parts as { part: ms }, turn deg/s, uploads, pictures painted]. */
function runOf(frames: [number, number, Partial<Record<number, number>>?, number?, number?, number?][]): RunData {
  const r = newRun(64);
  for (const [ms, fl, parts = {}, turn = 0, ups = 0, bakes = 0] of frames) {
    const i = r.n++;
    r.total[i] = ms;
    r.flags[i] = fl;
    r.turn[i] = turn;
    r.ups[i] = ups;
    r.bakes[i] = bakes;
    for (const [k, v] of Object.entries(parts)) r.part[i * NP + Number(k)] = v!;
  }
  return r;
}

describe("the frame report's summary (/town?report, Nov 11)", () => {
  it("every part has a name, the outside part last", () => {
    expect(PART_NAMES).toHaveLength(NP);
    expect(P.outside).toBe(NP - 1);
    expect(PART_NAMES[P.paint]).toBe("New pictures");
    expect(PART_SHORT).toHaveLength(NP);
  });

  it("quantile by nearest rank; the refresh snapped to a usual rate", () => {
    const xs = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
    expect(quantile(xs, 0.5)).toBe(50);
    expect(quantile(xs, 0.95)).toBe(100);
    expect(quantile(xs, 0.1)).toBe(10);
    expect(quantile([], 0.5)).toBe(0);
    expect(refreshOf([16.6, 16.7, 16.7, 16.8, 16.7, 16.7, 33.3, 16.7, 16.6, 16.7])).toBe(60);
    expect(refreshOf(Array(20).fill(8.33))).toBe(120);
    expect(refreshOf([])).toBe(0);
  });

  it("frames a second: median, 5th and 1st percentile (the slow end), the shares over 20 and 33 ms", () => {
    // 64 frames: 54 at 16.7 ms, 6 at 25 ms, 4 at 50 ms.
    const r = runOf([...Array(54).fill([16.7, F.walk]), ...Array(6).fill([25, F.turn]), ...Array(4).fill([50, F.turn])]);
    const s = summarize(r);
    expect(s.frames).toBe(64);
    expect(Math.round(s.p50)).toBe(60);
    expect(s.p5).toBe(20); // the 95th percentile frame: 50 ms
    expect(s.p1).toBe(20);
    expect(s.over20).toBeCloseTo(10 / 64, 6);
    expect(s.over33).toBeCloseTo(4 / 64, 6);
    expect(s.secs).toBeCloseTo((54 * 16.7 + 6 * 25 + 4 * 50) / 1000, 6);
  });

  it("the parts: mean and worst, overall and split by walking, turning and loading; where the most time went", () => {
    const r = runOf([
      [16, F.walk, { [P.buildings]: 4, [P.ground]: 1 }],
      [18, F.walk, { [P.buildings]: 6, [P.ground]: 1 }],
      [30, F.turn | F.load, { [P.paint]: 12, [P.buildings]: 2 }, 120, 3, 2],
      [26, F.turn, { [P.paint]: 8, [P.buildings]: 2 }, 90],
    ]);
    const s = summarize(r);
    const [all, walk, turn, load] = s.segs;
    expect(s.segs.map((g) => [g.name, g.frames])).toEqual([["All", 4], ["Walk", 2], ["Turn", 2], ["Load", 1], ["Room", 0], ["In/out", 0]]);
    expect(all!.avg[P.buildings]).toBe(3.5);
    expect(all!.max[P.paint]).toBe(12);
    expect(walk!.avg[P.buildings]).toBe(5);
    expect(turn!.avg[P.paint]).toBe(10);
    expect(load!.avg[P.paint]).toBe(12);
    expect(turn!.mean).toBe(28);
    // (Most overall: new pictures, 5 ms a frame against the buildings' 3.5; while turning too.)
    expect(s.top).toBe(P.paint);
    expect(s.topTurn).toBe(P.paint);
    expect([s.ours, s.oursTurn]).toEqual([P.paint, P.paint]);
    expect(s.maxTurn).toBe(120);
    expect([s.uploads, s.bakes]).toEqual([3, 2]);
  });

  it("the worst frames: slowest first, each with when, what was happening and its biggest part", () => {
    const r = runOf([
      [16, F.walk, { [P.buildings]: 4 }],
      [40, F.turn | F.load | F.upload, { [P.paint]: 20 }, 140, 5, 3],
      [16, 0],
      [60, F.gap, { [P.outside]: 55 }],
      [20, F.walk | F.zoom | F.sight | F.load, { [P.sight]: 2 }],
      [25, F.reset | F.load, { [P.uploads]: 9 }],
    ]);
    const s = summarize(r);
    expect(s.worst.map((w) => w.ms)).toEqual([60, 40, 25, 20, 16, 16]);
    // (Nov 27: its biggest part the stall, its 55 ms outside less the 11.7 ms it waited for the 60 Hz screen's refresh after our 5.)
    expect(s.worst[0]).toMatchObject({ i: 3, at: 72, what: "gap", top: STALL });
    expect(s.worst[0]!.topMs).toBeCloseTo(55 - (1000 / 60 - 5), 3);
    // (Of our own parts, the outside part left out: the pictures painted, 20 in one frame.)
    expect(s.top).toBe(STALL);
    expect(s.ours).toBe(P.paint);
    expect(s.worst[1]).toMatchObject({ i: 1, at: 16, what: "turning 140°/s · 3 painted · 5 uploads", top: P.paint, topMs: 20 });
    expect(whatOf(r, 4)).toBe("walking · zoom · sight lines");
    expect(whatOf(r, 5)).toBe("atlas reset");
    expect(whatOf(r, 2)).toBe("standing");
    expect(s.resets).toBe(1);
  });

  it("loading is pictures painted, sight lines or an atlas reset; a plain upload (a tag drawn again) isn't", () => {
    const s = summarize(runOf([[16, F.upload, {}, 0, 2], [16, F.load | F.upload, {}, 0, 1, 1], [16, F.load | F.sight], [16, F.load | F.reset]]));
    expect(s.segs[3]!.frames).toBe(3);
  });

  it("outside our code split (Nov 27): the wait for the screen's next refresh apart from the stalls past it", () => {
    // (60 Hz: 16.7 ms frames with 6 ms ours, then one of 50 ms with 6 ms ours: a stall of two refreshes.)
    const r = runOf([...Array(9).fill([1000 / 60, F.walk, { [P.ground]: 6, [P.outside]: 1000 / 60 - 6 }]), [50, F.walk | F.gap, { [P.ground]: 6, [P.outside]: 44 }]]);
    const s = summarize(r);
    expect(s.refresh).toBe(60);
    const all = s.segs[0]!;
    expect(all.avg).toHaveLength(NS);
    expect(all.avg[WAIT]).toBeCloseTo(1000 / 60 - 6, 3);
    expect(all.avg[STALL]).toBeCloseTo((50 - 1000 / 60) / 10, 3);
    // (The wait is nobody's cost: never the most time, never a frame's biggest part.)
    expect(s.top).toBe(P.ground);
    expect(s.worst[0]!.top).toBe(STALL);
    expect(s.worst[0]!.topMs).toBeCloseTo(50 - 1000 / 60, 3);
    expect(s.worst[1]!.top).toBe(P.ground);
    expect(SUM_NAMES[STALL]).toBe("Stalls outside our code");
    expect(SUM_NAMES[WAIT]).toBe("Waiting for the screen");
    // (The recorded parts are as before: the outside part whole.)
    expect(r.part[9 * NP + P.outside]).toBe(44);
  });

  it("the browser's long frames in a run: counted only while recording, their other scripts and layout tallied, the frames' own callbacks left out (Nov 27)", () => {
    let t = 0;
    const rec = new FrameRec(() => t);
    const lf = { startTime: 100, duration: 80, styleAndLayoutStart: 170, scripts: [{ invoker: "FrameRequestCallback", duration: 20 }, { invoker: "Response.json.then", duration: 30 }] };
    rec.longFrame(lf);
    expect(rec.run.long.n, "waiting: not counted").toBe(0);
    for (const [now, walking] of [[0, true], [16.7, true], [33.4, true]] as const) {
      t = now;
      rec.begin(now);
      rec.end(walking, 0, 0);
    }
    rec.longFrame({ ...lf, startTime: 20, styleAndLayoutStart: 90 });
    rec.longFrame({ ...lf, startTime: -5 });
    const L = rec.run.long;
    expect([L.n, L.ms, L.scripts, L.layout]).toEqual([1, 80, 30, 10]);
    expect([...L.by]).toEqual([["Response.json.then", 30]]);
    rec.finish();
    rec.longFrame({ ...lf, startTime: 500 });
    expect(L.n, "after the run: not counted").toBe(1);
    L.seen = true;
    expect(summarize(rec.run).long).toMatchObject({ n: 1, scripts: 30, layout: 10, by: [["Response.json.then", 30]] });
    rec.again();
    expect([L.n, L.by.size]).toEqual([0, 0]);
  });

  it("an empty run says so (no frames: nothing to divide by)", () => {
    const s = summarize(newRun(4));
    expect([s.frames, s.meanFps, s.p50, s.top, s.topTurn, s.ours, s.worst.length]).toEqual([0, 0, 0, -1, -1, -1, 0]);
  });
});

describe("the recorder", () => {
  /** A recorder on a clock the test moves. */
  function rig() {
    let t = 0;
    const rec = new FrameRec(() => t);
    return { rec, at: (x: number) => (t = x) };
  }

  it("waits for the first move, then records each frame's parts; work timed inside a part is taken out of it", () => {
    const { rec, at } = rig();
    // Standing: nothing recorded.
    at(0);
    rec.begin(0);
    rec.mark(P.logic);
    rec.end(false, 0, 2);
    expect([rec.state, rec.run.n]).toEqual(["wait", 0]);
    // You set off: recording starts (that frame's time is the wait's).
    at(16.7);
    rec.begin(16.7);
    rec.end(true, 0, 2);
    expect([rec.state, rec.run.n]).toEqual(["rec", 0]);
    // A frame: 1 ms of logic, 5 of buildings with 2 ms of a picture painted inside, 1 of submit.
    at(33.4);
    rec.begin(33.4);
    at(34.4);
    rec.mark(P.logic);
    rec.paint(2);
    at(39.4);
    rec.mark(P.buildings);
    at(40.4);
    rec.mark(P.submit);
    rec.end(true, 0, 2);
    const r = rec.run;
    expect(r.n).toBe(1);
    expect(r.total[0]).toBeCloseTo(16.7, 3);
    const part = (k: number) => r.part[k]!;
    expect(part(P.logic)).toBeCloseTo(1, 6);
    expect(part(P.buildings)).toBeCloseTo(3, 6);
    expect(part(P.paint)).toBeCloseTo(2, 6);
    expect(part(P.submit)).toBeCloseTo(1, 6);
    // (The frame's time less our 7 ms: outside our code.)
    expect(part(P.outside)).toBeCloseTo(16.7 - 7, 3);
    expect(r.flags[0]! & F.walk).toBeTruthy();
    expect(r.bakes[0]).toBe(1);
  });

  it("a turn's speed in degrees a second, across north (359° to 1°: 2°, not 358°); a zoom; a long gap", () => {
    const { rec, at } = rig();
    at(0);
    rec.begin(0);
    rec.end(false, 355, 2);
    at(10);
    rec.begin(10);
    rec.end(false, 359, 2); // starts: turning 400°/s
    at(20);
    rec.begin(20);
    rec.end(false, 1, 2);
    expect(rec.run.turn[0]).toBeCloseTo(200, 3);
    expect(rec.run.flags[0]! & F.turn).toBeTruthy();
    at(30);
    rec.begin(30);
    rec.end(false, 1, 2.5);
    expect(rec.run.flags[1]! & F.zoom).toBeTruthy();
    expect(rec.run.flags[1]! & F.turn).toBeFalsy();
    at(100);
    rec.begin(100);
    rec.end(false, 1, 2.5);
    expect(rec.run.flags[2]! & F.gap).toBeTruthy();
  });

  it("a pause (a hidden tab, a test's hold) isn't a frame: the first frame after it isn't recorded", () => {
    const { rec, at } = rig();
    for (const t of [0, 16.7, 33.4]) {
      at(t);
      rec.begin(t);
      rec.end(true, 0, 2);
    }
    // (The first frame starts the run: two recorded.)
    expect(rec.run.n).toBe(2);
    rec.pause();
    for (const t of [9000, 9016.7]) {
      at(t);
      rec.begin(t);
      rec.end(true, 0, 2);
    }
    expect(rec.run.n).toBe(3);
    expect(Array.from(rec.run.total.subarray(0, 3)).map((x) => +x.toFixed(1))).toEqual([16.7, 16.7, 16.7]);
  });

  it("counts the uploads by source (Nov 26: Eric's 1,211 couldn't be placed): named where each picture is made, why after it, only while recording; Again starts afresh", () => {
    const { rec, at } = rig();
    setRec(rec);
    const glow = upName({ width: 20, height: 25 }, "glow");
    const tag = upName({ width: 30, height: 9 }, "tag");
    const bare = { width: 7, height: 3 };
    // (Before the run: counted in the frame, not by source.)
    at(0);
    rec.begin(0);
    rec.upload(1, glow);
    rec.end(false, 0, 2);
    at(16.7);
    rec.begin(16.7);
    rec.end(true, 0, 2);
    for (let f = 2; f < 5; f++) {
      at(16.7 * f);
      rec.begin(16.7 * f);
      rec.upload(0.5, glow);
      rec.upload(0.5, glow);
      if (f === 3) rec.upload(0.5, tag, "redrawn");
      if (f === 4) rec.upload(0.5, bare);
      rec.end(true, 0, 2);
    }
    const s = summarize(rec.run);
    expect(s.uploads).toBe(8);
    expect(s.uploadsBy).toEqual([
      ["glow", 6],
      ["other 7×3", 1],
      ["tag (redrawn)", 1],
    ]);
    const html = panelHtml(s, { browser: "x", ratio: 1, drawn: 1, w: 1, h: 1, backend: "WebGL", timer: 0.1 });
    expect(html).toContain("Uploads by source: glow 6 · other 7×3 1 · tag (redrawn) 1");
    rec.again();
    expect(summarize(rec.run).uploadsBy).toEqual([]);
    setRec(null);
  });

  it("stops after 30 s (onDone once); Again starts an empty run that waits again", () => {
    const { rec, at } = rig();
    let done = 0;
    rec.onDone = () => done++;
    let t = 0;
    for (; t <= RUN_MS + 100; t += 16.7) {
      at(t);
      rec.begin(t);
      rec.end(true, 0, 2);
    }
    expect(rec.state).toBe("done");
    expect(done).toBe(1);
    expect(rec.run.n).toBeGreaterThan(1700);
    expect(rec.run.n).toBeLessThan(1810);
    rec.again();
    expect([rec.state, rec.run.n]).toEqual(["wait", 0]);
    rec.finish();
    rec.finish();
    expect(done).toBe(2);
  });

  it("`?report=S` (Nov 26): a run S seconds long, 5 to 300 (else 30), its frames held at 120 Hz with room to spare", () => {
    expect([reportMs(null), reportMs(""), reportMs("4"), reportMs("301"), reportMs("1.5"), reportMs("abc")]).toEqual(Array(6).fill(RUN_MS));
    expect([reportMs("5"), reportMs("120"), reportMs("300")]).toEqual([5_000, 120_000, 300_000]);
    expect(new FrameRec().run.total.length).toBe(MAX_FRAMES);
    let t = 0;
    const rec = new FrameRec(() => t, reportMs("120"));
    expect(rec.run.total.length).toBeGreaterThanOrEqual(120 * 120);
    for (; t <= 120_000 + 100; t += 8.4) {
      rec.begin(t);
      rec.end(true, 0, 2);
      if (t < 119_000) expect(rec.state).not.toBe("done");
    }
    expect(rec.state).toBe("done");
    expect(rec.run.n).toBeGreaterThan(14_000);
  });
});

describe("rooms, and going in and out (Nov 11: Eric's iPhone, inside shop rooms and out of them)", () => {
  it("a room's frames go into the run marked; the frames going in and out are marked; the town's columns leave them out", () => {
    let t = 0;
    const rec = new FrameRec(() => t);
    const frame = (dt: number, walking: boolean, heading: number, zoom: number, more = 0) => {
      t += dt;
      rec.begin(t);
      rec.end(walking, heading, zoom, more);
    };
    frame(0, true, 90, 2); // starts
    frame(16.7, true, 90, 2); // the town, walking
    rec.door = F.goIn;
    frame(16.7, false, 90, 2); // the town zooms in on the door
    // The room's first frame: after the black (its wait is seen, not a pause); no heading or zoom in a room, so no turn from the town's 90°.
    frame(400, false, NaN, NaN, F.room);
    rec.door = 0;
    frame(16.7, false, NaN, NaN, F.room);
    frame(16.7, true, NaN, NaN, F.room);
    rec.door = F.goOut;
    frame(16.7, false, NaN, NaN, F.room); // the room fades out
    frame(20, false, 0, 2); // the town again, north
    rec.door = 0;
    frame(16.7, true, 0, 2);
    const r = rec.run;
    expect(r.n).toBe(8);
    expect(Array.from(r.flags.subarray(0, r.n)).map((f) => f & ~(F.gap | F.walk))).toEqual([0, F.goIn, F.goIn | F.room, F.room, F.room, F.goOut | F.room, F.goOut, 0]);
    expect(Array.from(r.flags.subarray(0, r.n)).some((f) => f & (F.turn | F.zoom))).toBe(false);
    expect(r.total[2]).toBeCloseTo(400, 3);
    expect(whatOf(r, 2)).toContain("in a room · going in");
    const s = summarize(r);
    expect(s.segs.map((g) => [g.name, g.frames])).toEqual([
      ["All", 8],
      ["Walk", 2],
      ["Turn", 0],
      ["Load", 0],
      ["Room", 2],
      ["In/out", 4],
    ]);
    // (Nov 11, Eric: "?report is pausing when I run into the building": the pill's seconds were set by the town's frames alone.)
    const secs: number[] = [];
    rec.onSec = (s) => secs.push(s);
    rec.door = F.goIn;
    frame(16.7, false, 0, 2);
    for (let i = 0; i < 120; i++) frame(16.7, i % 2 === 0, NaN, NaN, F.room);
    expect(secs, "a room's frames count the pill's seconds on").toEqual([1, 2]);
  });

  it("the ?fps pill counts every frame it's given (the town's and a room's), twice a second; a restart never spans the pause", () => {
    const el = { textContent: "" as string | null, dataset: {} as DOMStringMap };
    const fps = new FpsCount(el);
    let t = 0;
    for (let i = 0; i <= 60; i++) fps.tick((t = i * 16.7));
    expect(el.textContent).toMatch(/^\d+ fps · \d+\.\d ms$/);
    expect(Math.abs(Number(el.dataset.fps) - 60)).toBeLessThanOrEqual(4);
    // A hidden tab for 9 s: restarted, so the next readings are the frames since, not 60 frames over 9 s.
    fps.restart();
    t += 9000;
    for (let i = 0; i <= 60; i++) fps.tick(t + i * 16.7);
    expect(Math.abs(Number(el.dataset.fps) - 60)).toBeLessThanOrEqual(4);
    // (Without the restart, as before Nov 11 when the town's frames stopped inside a room: "2 fps", for two readings.)
    const old = new FpsCount(el);
    for (let i = 0; i <= 60; i++) old.tick(i * 16.7);
    old.tick(10_000);
    expect(Number(el.dataset.fps)).toBeLessThan(10);
  });
});

describe("the device line", () => {
  it("names the browser and the device from a user agent", () => {
    expect(browserOf("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1")).toBe("Safari 18.1 · iPhone");
    expect(browserOf("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36")).toBe("Chrome 131 · Android");
    expect(browserOf("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1")).toBe("Chrome 131 · iPhone");
    expect(browserOf("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/140.0.0.0 Safari/537.36")).toBe("Headless Chrome 140 · Linux");
    expect(browserOf("")).toBe("unknown browser");
  });
  it("the clock's step: Safari's whole milliseconds, or finer", () => {
    let t = 0;
    let n = 0;
    expect(timerStep(() => (n++ % 7 === 0 ? (t += 1) : t))).toBe(1);
    let u = 0;
    expect(timerStep(() => (u += 0.005))).toBeCloseTo(0.005, 9);
  });
});

describe("the GPU meter (Dec 6: is the GPU a limit on Eric's laptop on battery?)", () => {
  /** A WebGL 2 stand-in: fences signal when the test says, timer queries hold a result once the test makes it available. */
  function fakeGl(timer: boolean) {
    const SIGNALED = 1;
    const UNSIGNALED = 2;
    const calls: string[] = [];
    const fences: { done: boolean; dead: boolean }[] = [];
    const queries: { ns: number; ready: boolean }[] = [];
    let disjoint = false;
    const gl = {
      SYNC_STATUS: 10,
      SIGNALED,
      SYNC_GPU_COMMANDS_COMPLETE: 11,
      QUERY_RESULT_AVAILABLE: 12,
      QUERY_RESULT: 13,
      getExtension: (n: string) => (timer && n === "EXT_disjoint_timer_query_webgl2" ? { TIME_ELAPSED_EXT: 20, GPU_DISJOINT_EXT: 21 } : null),
      fenceSync: () => (calls.push("fence"), fences.push({ done: false, dead: false }), fences.at(-1)),
      isSync: (f: { dead: boolean }) => !f.dead,
      getSyncParameter: (f: { done: boolean }) => (f.done ? SIGNALED : UNSIGNALED),
      deleteSync: () => undefined,
      getParameter: () => disjoint,
      createQuery: () => (queries.push({ ns: 0, ready: false }), queries.at(-1)),
      isQuery: () => true,
      beginQuery: () => calls.push("begin"),
      endQuery: () => calls.push("end"),
      getQueryParameter: (q: { ns: number; ready: boolean }, p: number) => (p === 12 ? q.ready : q.ns),
      deleteQuery: () => undefined,
    };
    return { gl: gl as unknown as WebGL2RenderingContext, calls, fences, queries, setDisjoint: (d: boolean) => (disjoint = d) };
  }
  /** A recorder already recording (its first move made). */
  function recording() {
    let t = 0;
    const rec = new FrameRec(() => t);
    rec.begin(0);
    rec.end(false, 0, 2);
    t = 16.7;
    rec.begin(16.7);
    rec.end(true, 0, 2);
    expect(rec.state).toBe("rec");
    return rec;
  }

  it("the busy share: frames whose fence hadn't signaled by the next frame's start, of those checked", () => {
    const rec = recording();
    const f = fakeGl(false);
    // 8 frames; the GPU finishes frames 0, 1, 3, 4, 6, 7 before the next starts, not 2 and 5.
    for (let i = 0; i < 8; i++) {
      rec.gpu.start(f.gl);
      rec.gpu.end(f.gl);
      f.fences.at(-1)!.done = i !== 2 && i !== 5;
    }
    rec.gpu.start(f.gl); // (the 9th frame's start reads the 8th's fence)
    const g = gpuOf(rec.run.gpu);
    expect([g.checked, rec.run.gpu.busy, g.timer, g.ms]).toEqual([8, 2, false, null]);
    expect(g.busy).toBeCloseTo(0.25, 9);
    expect(summarize(rec.run).gpu.busy).toBeCloseTo(0.25, 9);
    // Again: an empty run.
    rec.again();
    expect(gpuOf(rec.run.gpu)).toEqual({ checked: 0, busy: 0, timer: false, ms: null });
  });

  it("GPU time where the browser offers it: read only once available, at most a few in flight, a disjoint's results dropped", () => {
    const rec = recording();
    const f = fakeGl(true);
    // 6 frames, no result ready: at most 4 queries in flight, so frames 5 and 6 aren't timed.
    for (let i = 0; i < 6; i++) {
      rec.gpu.start(f.gl);
      rec.gpu.end(f.gl);
    }
    expect(f.queries).toHaveLength(GpuGauge.MAX_Q);
    expect(f.calls.filter((c) => c === "begin")).toHaveLength(GpuGauge.MAX_Q);
    expect(f.calls.filter((c) => c === "begin").length).toBe(f.calls.filter((c) => c === "end").length);
    // The first two ready (4 ms and 6 ms), the third ready during a disjoint (dropped).
    Object.assign(f.queries[0]!, { ns: 4e6, ready: true });
    Object.assign(f.queries[1]!, { ns: 6e6, ready: true });
    rec.gpu.start(f.gl);
    rec.gpu.end(f.gl);
    Object.assign(f.queries[2]!, { ns: 90e6, ready: true });
    f.setDisjoint(true);
    rec.gpu.start(f.gl);
    rec.gpu.end(f.gl);
    const g = gpuOf(rec.run.gpu);
    expect([g.timer, rec.run.gpu.timed, g.ms]).toEqual([true, 2, 5]);
  });

  it("nothing counted before the run records, and nothing at all without `?report` (paint-gl.ts calls it only through REC)", () => {
    const rec = new FrameRec(() => 0);
    const f = fakeGl(true);
    for (let i = 0; i < 3; i++) {
      rec.gpu.start(f.gl);
      rec.gpu.end(f.gl);
      f.fences.at(-1)!.done = false;
    }
    expect(rec.state).toBe("wait");
    expect([rec.run.gpu.checked, rec.run.gpu.busy, rec.run.gpu.timed]).toEqual([0, 0, 0]);
    expect(f.calls).not.toContain("begin");
    // Without `?report` there's no recorder, and the painter's two calls are behind it.
    setRec(null);
    expect(REC).toBeNull();
    const src = readFileSync(new URL("../src/town/paint-gl.ts", import.meta.url), "utf8");
    const uses = src.split("\n").filter((l) => l.includes(".gpu."));
    expect(uses).toHaveLength(2);
    for (const l of uses) expect(l.trim()).toMatch(/^if \(REC\) REC\.gpu\.(start|end)\(/);
  });

  it("the panel's GPU line: the time where offered, else says so, the busy share either way", () => {
    expect(gpuLine({ checked: 100, busy: 0.12, timer: true, ms: 4.24 })).toBe("<b>GPU</b> 4.2 ms a frame · busy at the next frame 12%");
    expect(gpuLine({ checked: 100, busy: 0.5, timer: false, ms: null })).toBe("<b>GPU</b> time not offered · busy at the next frame 50%");
    expect(gpuLine({ checked: 0, busy: 0, timer: false, ms: null })).toBe("GPU: not measured (no WebGL frames in the run).");
    const r = newRun(4);
    r.n = 1;
    r.total[0] = 16.7;
    Object.assign(r.gpu, { checked: 10, busy: 3 });
    const html = panelHtml(summarize(r), { browser: "x", ratio: 1, drawn: 1, w: 1, h: 1, backend: "WebGL", timer: 0.1 });
    expect(html).toContain('data-tfr-gpu-busy="30"');
    expect(html).toContain("time not offered · busy at the next frame 30%");
  });

  it("after the card (Dec 9): the longest frames of its first 10 s, the programs linked after it (until the next card), and its panel line", () => {
    // A frame loop of its own, driven here by hand.
    let cb: FrameRequestCallback | null = null;
    const w = new CardWatch((f) => ((cb = f), 1), () => (cb = null));
    const step = (t: number) => {
      const f = cb!;
      cb = null;
      f(t);
    };
    noteLinked(500);
    w.gone("room", 1000);
    // (The first frame starts the clock: no gap yet.)
    let lastT = 1016;
    step(lastT);
    for (const gap of [17, 183, 17, 150, 17, 33, 17, 60, 17, 17]) step((lastT += gap));
    noteLinked(1400);
    noteLinked(3100);
    const [c] = w.read();
    expect(c!.what).toBe("room");
    expect(c!.frames).toBe(10);
    expect(c!.worst).toEqual([183, 150, 60, 33, 17]);
    expect(c!.over50).toBe(3);
    expect(c!.programs).toEqual([400, 2100]);
    expect(c!.done).toBe(false);
    // Past AFTER_CARD_MS its loop stops.
    step(1000 + AFTER_CARD_MS + 5);
    expect(cb).toBeNull();
    expect(w.read()[0]!.done).toBe(true);
    // A second card: the first's programs end where it starts; the last two cards kept.
    w.gone("street", 5000);
    noteLinked(5200);
    const [a, b] = w.read();
    expect(a!.programs).toEqual([400, 2100]);
    expect(b!.what).toBe("street");
    expect(b!.programs).toEqual([200]);
    w.gone("room", 9000);
    expect(w.read().map((x) => x.what)).toEqual(["street", "room"]);
    w.stop();
    expect(cb).toBeNull();
    // Its line on the panel.
    expect(afterLine(c!)).toBe("<b>After the card</b> (into the building, 10 frames): longest 183 · 150 · 60 · 33 · 17 ms, 3 over 50 ms · shaders compiled after it: 2 (at 0.4 s, 2.1 s) · ride frames made after it: 0");
    expect(afterLine({ what: "street", at: 0, frames: 0, worst: [], over50: 0, programs: [], rides: 12, done: false })).toBe("<b>After the card</b> (the street, 0 frames): longest none yet, 0 over 50 ms · shaders compiled after it: none · ride frames made after it: 12");
    const r = newRun(4);
    r.n = 1;
    r.total[0] = 16.7;
    expect(panelHtml(summarize(r), { browser: "x", ratio: 1, drawn: 1, w: 1, h: 1, backend: "WebGL", timer: 0.1 }, [a!])).toContain('data-tfr-after-programs="2"');
  });

  it("a frame after a card: counted, over 50 ms counted, the five longest kept longest first", () => {
    const c = { what: "room", at: 0, frames: 0, worst: [] as number[], over50: 0, programs: [], done: false };
    for (const ms of [16.7, 80, 16.7, 51, 200, 17, 90, 16.6, 50]) afterFrame(c, ms);
    expect(c.frames).toBe(9);
    expect(c.over50).toBe(4);
    expect(c.worst).toEqual([200, 90, 80, 51, 50]);
  });
});
