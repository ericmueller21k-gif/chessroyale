import { describe, expect, it } from "vitest";
import { BUBBLE_DIP, BUBBLE_GAP, MATES_ROOM, TAIL_TIP, choosePlace, firstFit, liftOver, searchOnce, sizesOf, type Box, type Search } from "../src/speech-place.ts";

/** The shared placement of a figure's words (Eric, Dec 2): above his head when the room is there, else beside it, never over it. */
const screen: Box = { left: 4, top: 4, right: 1362, bottom: 764 };
const head: Box = { left: 400, top: 400, right: 460, bottom: 440 };
const overlaps = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
const box = (p: { left: number; top: number }, w: number, h: number): Box => ({ left: p.left, top: p.top, right: p.left + w, bottom: p.top + h });

describe("liftOver (a tower floor of several, Dec 22)", () => {
  const b = box({ left: 100, top: 400 }, 200, 60);
  const boss = (left: number, top: number): Box => ({ left, top, right: left + 80, bottom: 700 });
  it("stays where it is with nobody under it", () => {
    expect(liftOver(b, [], 4)).toBe(0);
    expect(liftOver(b, [boss(310, 300), boss(150, 470)], 4)).toBe(0);
  });
  it("clears the top of one it would cover, and of a taller one it then meets", () => {
    expect(b.bottom - liftOver(b, [boss(150, 430)], 4)).toBe(430 - BUBBLE_DIP);
    expect(b.bottom - liftOver(b, [boss(120, 350), boss(220, 430)], 4)).toBe(350 - BUBBLE_DIP);
  });
  it("goes no higher than there's room", () => {
    expect(liftOver(b, [boss(150, 40)], 4)).toBe(396);
  });
});

describe("choosePlace", () => {
  it("stands above his head when the room is there, its tail down at his head's middle", () => {
    const p = choosePlace(200, 52, head, screen, [], [])!;
    expect(p.tail).toBe("down");
    expect(p.top + 52).toBe(head.top - BUBBLE_GAP);
    expect(p.left + p.at).toBe(430);
    expect(overlaps(box(p, 200, 52), head)).toBe(false);
  });

  it("slides sideways off a panel above him, its tail still over his head", () => {
    const board: Box = { left: 420, top: 0, right: 1000, bottom: 380 };
    const p = choosePlace(200, 52, head, screen, [board], [])!;
    expect(p.tail).toBe("down");
    expect(p.left + 200).toBeLessThanOrEqual(420);
    expect(p.at).toBeGreaterThan(0);
    expect(p.at).toBeLessThan(200);
  });

  it("goes beside him, on the side with more room, when there's no room above", () => {
    const bar: Box = { left: 0, top: 0, right: 1366, bottom: 395 };
    const p = choosePlace(200, 52, head, screen, [bar], [])!;
    expect(p.tail).toBe("left");
    expect(p.left).toBe(head.right + BUBBLE_GAP);
    expect(overlaps(box(p, 200, 52), head)).toBe(false);
    expect(overlaps(box(p, 200, 52), bar)).toBe(false);
  });

  it("a one-row box beside him: its tail at his head's height (a phone's God King, 34 px)", () => {
    const king: Box = { left: 261, top: 559, right: 356, bottom: 591 };
    const phone: Box = { left: 4, top: 4, right: 386, bottom: 840 };
    const status: Box = { left: 14, top: 521, right: 374, bottom: 555 };
    const moves: Box = { left: 14, top: 561, right: 252, bottom: 838 };
    const p = choosePlace(192, 34, king, phone, [status], [moves])!;
    expect(p.tail).toBe("right");
    expect(p.left + 192).toBeLessThanOrEqual(king.left);
    expect(p.top).toBeGreaterThanOrEqual(status.bottom);
  });

  it("rises over a party's teammates beside the God King, whatever frame his head is read in (a computer, 1280 x 800, Dec 3)", () => {
    // (Measured on the Hidden Boss's fight: the board's right edge, the chat above the team, the two teammates above your pawn and their
    // checks. His idle loop draws his top a sprite pixel (2 px) lower in 4 of its 24 frames: his words sat on the left teammate's head
    // then, and dipped into it as they popped in.)
    const desk: Box = { left: 4, top: 4, right: 1276, bottom: 796 };
    const board: Box = { left: 450, top: 60, right: 962, bottom: 589 };
    const chat: Box = { left: 990, top: 262, right: 1270, bottom: 375 };
    const mates: Box[] = [
      { left: 1106, top: 441, right: 1168, bottom: 503 },
      { left: 1180, top: 441, right: 1242, bottom: 503 },
      { left: 1123, top: 435, right: 1151, bottom: 451 },
      { left: 1197, top: 435, right: 1225, bottom: 451 },
    ];
    const tops = [453, 455].map((top) => {
      const p = choosePlace(252, 43, { left: 982, top, right: 1096, bottom: top + 36 }, desk, [board], [chat, ...mates])!;
      expect(p.tail, `his head at ${top}`).toBe("down");
      const b = box(p, 252, 43);
      // (Clear of them all at rest, and of the teammates as its pop-in starts BUBBLE_DIP lower.)
      for (const o of [board, chat, ...mates]) expect(overlaps(b, o), `his head at ${top}: ${JSON.stringify(b)} over ${JSON.stringify(o)}`).toBe(false);
      for (const m of mates) expect(overlaps({ ...b, bottom: b.bottom + BUBBLE_DIP }, m), `his head at ${top}: its pop-in`).toBe(false);
      expect(p.left + p.at, "its tail over his head").toBeGreaterThan(982);
      return p.top;
    });
    expect(tops[0], "the same place for either frame").toBe(tops[1]);
  });

  it("fits two rows between the chat and a short champion's head with teammates there (the ninja, 1366 x 768, Dec 30)", () => {
    const ninja: Box = { left: 1040, top: 543, right: 1165, bottom: 590 };
    const chat: Box = { left: 1044, top: 325, right: 1324, bottom: 487 };
    const mates: Box[] = [{ left: 1192, top: 553, right: 1220, bottom: 569 }, { left: 1266, top: 553, right: 1294, bottom: 569 }];
    const window: Box = { left: 72, top: 4, right: 1340, bottom: 764 };
    const at = (room?: { up: number; down: number }) => choosePlace(260, 43, ninja, window, [{ left: 447, top: 103, right: 1031, bottom: 687 }], [chat], mates, BUBBLE_GAP, null, room);
    expect(at()?.tail, "as before: not above him").not.toBe("down");
    const p = at(MATES_ROOM)!;
    expect(p.tail).toBe("down");
    for (const o of [chat, ...mates]) expect(overlaps(box(p, 260, 43), o)).toBe(false);
    expect(ninja.top - (p.top + 43)).toBeGreaterThanOrEqual(TAIL_TIP);
  });

  it("never over your pawn: past it, beside the God King's head, when it stands right beside him (a phone's strip, 360 x 640, Dec 5)", () => {
    // (Measured in Boss alone: his head, your clock's row above them, the moves panel, your pawn left of him. His words fell back to their
    // own place, left of him over your pawn, as the pawn was soft beside him.)
    const king: Box = { left: 273, top: 508, right: 328, bottom: 524 };
    const phone: Box = { left: 4, top: 4, right: 356, bottom: 636 };
    const row: Box = { left: 25, top: 469, right: 329, bottom: 503 };
    const moves: Box = { left: 25, top: 509, right: 213, bottom: 634 };
    const pawn: Box = { left: 213, top: 509, right: 271, bottom: 571 };
    expect(choosePlace(195, 60, king, phone, [row], [moves]), "without the figures: no place by his head, its own place over the pawn").toBeNull();
    const p = choosePlace(195, 60, king, phone, [row], [moves], [pawn])!;
    expect(p.tail).toBe("right");
    const b = box(p, 195, 60);
    expect(b.right).toBe(pawn.left - BUBBLE_GAP);
    for (const o of [pawn, row, king]) expect(overlaps(b, o), JSON.stringify(o)).toBe(false);
    // (Its tail level with his head.)
    expect(p.top + p.at).toBeGreaterThanOrEqual(king.top);
    expect(p.top + p.at).toBeLessThanOrEqual(king.bottom);
    // (Above him, never over it either.)
    const q = choosePlace(120, 40, { left: 300, top: 300, right: 340, bottom: 320 }, phone, [], [], [{ left: 240, top: 250, right: 400, bottom: 290 }])!;
    expect(overlaps(box(q, 120, 40), { left: 240, top: 250, right: 400, bottom: 290 })).toBe(false);
  });

  it("stays on the screen and never over a hard panel; null when nothing fits", () => {
    const all: Box = { left: 0, top: 0, right: 1366, bottom: 768 };
    expect(choosePlace(200, 52, head, screen, [{ ...all, bottom: 399 }, { ...all, top: 441 }, { ...all, right: 399 }, { ...all, left: 461 }], [])).toBeNull();
  });
});

describe("searchOnce: a line no place fits (the ninja's on a phone, Dec 24)", () => {
  // His head and what's round him fill a small screen; `banner` lies over the one free band above him.
  const page: Box = { left: 0, top: 0, right: 200, bottom: 200 };
  const banner: Box = { left: 0, top: 0, right: 200, bottom: 80 };
  const run = () => {
    const known = new Map<string, Search>();
    let searches = 0;
    const look = (at: Box, hard: Box[]) =>
      searchOnce(known, [120, 40, at, hard], () => {
        searches++;
        return { place: choosePlace(120, 40, at, page, hard, []), w: 120, h: 40 };
      });
    return { look, searches: () => searches };
  };
  const him: Box = { left: 40, top: 90, right: 160, bottom: 130 };
  it("isn't searched again until something it reads has changed", () => {
    const { look, searches } = run();
    for (let i = 0; i < 10; i++) expect(look({ ...him }, [{ ...banner }]).place).toBeNull();
    expect(searches()).toBe(1);
    // His head moves, still no place: one more search, and none as he breathes between the two.
    const up = { ...him, top: him.top - 2, bottom: him.bottom - 2 };
    for (let i = 0; i < 5; i++) for (const at of [up, him]) expect(look(at, [banner]).place).toBeNull();
    expect(searches()).toBe(2);
  });
  it("is placed at once when room opens without his head moving", () => {
    const { look } = run();
    expect(look(him, [banner]).place).toBeNull();
    expect(look(him, []).place?.tail).toBe("down");
  });
  it("never answers from a place found before", () => {
    const { look, searches } = run();
    look(him, []);
    look(him, []);
    expect(searches()).toBe(2);
  });
});

describe("firstFit and sizesOf: a search lays the box out as little as it can (Dec 30, main's e2e run)", () => {
  // 240 px of words, 20 px a row: 1 row at 240, 2 at 120.
  const run = () => {
    let laid = 0;
    const at = sizesOf((_fit, width = 240) => (laid++, { w: width, h: 20 * Math.ceil(240 / width) }));
    return { at, laid: () => laid };
  };
  const widths = [224, 200, 160, 120, 96];
  const place = { left: 0, top: 0, tail: "down" as const, at: 10 };
  const room = (w: number, h: number) => (mw: number, mh: number) => (mw <= w && mh <= h ? place : null);
  it("no place even for its fewest rows: no width is laid out, however often it's looked for", () => {
    const { at, laid } = run();
    const low = at(true).h;
    for (let i = 0; i < 3; i++) expect(firstFit(widths, low, (x) => at(true, x), room(300, 10))).toBeNull();
    expect(laid()).toBe(1);
  });
  it("the first width that fits, those too wide never laid out, and each size laid out once", () => {
    const { at, laid } = run();
    const low = at(true).h;
    for (let i = 0; i < 3; i++) expect(firstFit(widths, low, (x) => at(true, x), room(130, 40))).toEqual({ place, width: 120 });
    expect(laid()).toBe(2);
    // (Too tall at 160 and 120: laid out to know it, once.)
    for (let i = 0; i < 3; i++) expect(firstFit([160, 120], low, (x) => at(true, x), room(170, 30))).toBeNull();
    expect(laid()).toBe(3);
  });
});
