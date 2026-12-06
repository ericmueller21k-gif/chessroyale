// A contact sheet of a GIF (frames `fps` a second, `cols` × `rows`, each `w` px wide), to check it without viewing every frame.
//   node mockups/dice-block/contact.mjs <in.gif> <out.png> [fps] [cols] [rows] [w]
import { execFileSync } from "node:child_process";
const [input, out, fps = "1.4", cols = "6", rows = "2", w = "195", from = "0"] = process.argv.slice(2);
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", from, "-i", input, "-vf", `fps=${fps},scale=${w}:-1,tile=${cols}x${rows}`, "-frames:v", "1", out]);
console.log(out);
