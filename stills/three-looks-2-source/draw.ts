import { readFileSync, writeFileSync } from "node:fs";
import { renderFrame, joinParts, type Character, type Layer } from "/home/user/chessroyale/packages/app/src/characters/sprite.ts";
import { GOD_KING, GOD_KING_BLACK, GOD_KING_BOX, kingLayers } from "/home/user/chessroyale/packages/app/src/characters/god-king.ts";
import { LOOKS, PAL, HAIRS, fist, part } from "./looks.ts";
import { PAD } from "./kit.ts";
const { x: OX, y: OY } = GOD_KING_BOX;
const bufs: Buffer[] = [], names: string[] = [];
const king = kingLayers({ arm: "hold", waveAmp: 0 });
const add = (n: string, ch: any, f: any, look?: string) => { names.push(n); bufs.push(Buffer.from(renderFrame(ch, f, { look }).data.buffer)); };
for (const [id, L] of Object.entries(LOOKS)) {
  const parts: any = { fist12: part(fist(12, 36)) };
  const layers: Layer[] = [];
  for (const [n, p] of L.parts) {
    if (n === "*sword") { layers.push(...king.layers.filter((l) => /^(blade|hilt)/.test(l.part)), { part: "fist12", x: OX - PAD, y: OY - PAD }); continue; }
    parts[n] = p; layers.push({ part: n, x: OX - PAD, y: OY - PAD + (/^(leg|armR)/.test(n) ? 0 : 1) });
  }
  const ch = { ...GOD_KING, id, palette: { ...PAL, ...HAIRS[L.hair] }, parts: joinParts(parts, GOD_KING.parts), looks: { black: GOD_KING_BLACK } } as Character;
  add(id, ch, { layers, ms: 1 }); add(id + "2", ch, { layers, ms: 1 }, "black");
}
add("king", GOD_KING, GOD_KING.anims.idle!.frames[0]);
names.push("reina"); bufs.push(readFileSync("/tmp/claude-0/s/939280573047/scratchpad/q2/reina.raw"));
writeFileSync(process.argv[2] + ".raw", Buffer.concat(bufs)); writeFileSync(process.argv[2] + ".json", JSON.stringify(names));
