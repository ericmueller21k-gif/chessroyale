// Puts one of Bramble's three looks on a real lot in a THROWAWAY copy of the repo, for the pictures only (never run it on a branch you keep:
// the build job wires him by docs/areas/town-square.md, "Adding a home"). It lists every table a new home has to be in.
//   git worktree add --detach <dir> HEAD && node scripts/boss-art/bramble-home/wire-for-stills.mjs <dir> <a|b|c> [c0=45] [r0=8]
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

const [dir, look, ...rest] = process.argv.slice(2);
const opt = (k, d) => Number(rest.find((a) => a.startsWith(`${k}=`))?.slice(k.length + 1) ?? d);
if (!existsSync(join(dir, ".git")) || !readFileSync(join(dir, ".git"), "utf8").startsWith("gitdir:")) throw new Error("only in a worktree of its own");
execFileSync("git", ["-C", dir, "checkout", "-q", "--", "packages"]);
const T = join(dir, "packages/app/src/town");
const U = look.toUpperCase();
const edit = (file, ...pairs) => {
  let s = readFileSync(join(T, file), "utf8");
  for (const [a, b] of pairs) {
    if (!s.includes(a)) throw new Error(`${file}: ${a}`);
    s = s.replace(a, () => b);
  }
  writeFileSync(join(T, file), s);
};
// Each look's body on its front (px), its walls and roof (rough: seen edge on in the pictures), its door.
const SPEC = {
  a: `{ body: [40, 110], eave: [120, 120], door: DOOR_A, side: { mat: "plank", corner: false }, roof: blockF(34, 110, 0.05, 0.6, 118, 168, "hedge"), pal: { ...ramp("#2f1c10", "#6f4727", "#926238"), r: "#86b04a", s: "#56893a", S: "#33602b" } }`,
  b: `{ body: [20, 128], eave: null, door: DOOR_B, roof: domeRoof(20, 128, 8, 142, "crumb", 10, 5), pal: { ...ramp("#8f5f1b", "#c08a2c", "#e2b346"), t: "#e2b346", u: "#f8dd8a", j: "#c08a2c", G: "#8f5f1b" } }`,
  c: `{ body: [16, 124], eave: [130, 130], door: DOOR_C, side: { mat: "plaster", corner: false }, roof: flatRoof(16, 124, 164, "tar"), pal: { ...ramp("#c96f0a", "#f0a011", "#ffc832"), d: "#17508f", e: "#2f86d8", f: "#9ad3ff" } }`,
}[look];
const BODY = { a: "[144, 26, 122]", b: "[144, 20, 128]", c: "[144, 16, 124]" }[look];
const ART = `../../../../../scripts/boss-art/bramble-home/house-${look}.ts`;
edit("houses/index.ts",
  ["export interface HouseArt {", `import { HOUSE_BRAMBLE_${U}, SIGN_${U}, LIGHTS_${U}, POOLS_${U} } from "${ART}";\nexport interface HouseArt {`],
  ["  birdie: {", `  bramble: { ch: HOUSE_BRAMBLE_${U}, sign: SIGN_${U}, lights: LIGHTS_${U}, pools: POOLS_${U} },\n  birdie: {`]);
edit("home-boxes.ts", ["import {\n  BASE", `import { DOOR_${U} } from "${ART.replace("../../../../../", "../../../../")}";\nimport {\n  BASE`], ["  birdie: {\n", `  bramble: ${SPEC},\n  birdie: {\n`]);
edit("rows.ts", ["birdie: [144, 10, 133]", `bramble: ${BODY}, birdie: [144, 10, 133]`]);
edit("world.ts", [`    { id: "birdie", boss`, `    { id: "bramble", boss: "Bramble", name: "Bramble's home", color: "#f0a011", cx: 46, cy: 9 },\n    { id: "birdie", boss`]);
edit("pictures.ts", ["  birdie: BIRDIE_TOWN,", "  bramble: BRAMBLE,\n  birdie: BIRDIE_TOWN,"], ["import ", `import { BRAMBLE } from "../characters/bramble.ts";\nimport `]);
edit("boss-body.ts", ["  birdie: [", "  bramble: [40, 26, 104, 112],\n  birdie: ["]);
edit("place-name.ts", ["=> t(PLACE[id])", `=> (id === "bramble" ? "Bramble's home" : t(PLACE[id]))`]);
edit("admin-town.ts", ["!!account().profile?.admin", "true || !!account().profile?.admin"]);
const plan = JSON.parse(readFileSync(join(T, "street-plan.json"), "utf8"));
const c0 = opt("c0", 45);
const r0 = opt("r0", 8);
const like = plan.lots.find((l) => l.kind === "home" && l.r0 === r0);
plan.lots.push({ ...like, id: "bramble", name: "Bramble's home", art: 'homeBox("bramble")', c0, r0, w: 4, door: { c: c0 + 2, r: r0 - 1 }, rest: { c: c0 - 2, r: r0 - 1 }, wander: { x0: c0 - 2.3, x1: c0 - 2.1, y0: r0 - 1.2, y1: r0 - 1.1 } });
writeFileSync(join(T, "street-plan.json"), JSON.stringify(plan, null, 1));
console.log(`look ${look} on ${c0}-${c0 + 3}, row ${r0}`);
