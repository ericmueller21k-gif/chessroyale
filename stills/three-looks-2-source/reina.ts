import { writeFileSync } from "node:fs";
import * as R from "/tmp/claude-0/s/939280573047/scratchpad/reina-wt/packages/app/src/characters/reina.ts";
import { renderFrame } from "/tmp/claude-0/s/939280573047/scratchpad/reina-wt/packages/app/src/characters/sprite.ts";
const ch = (R as any).REINA; writeFileSync(process.argv[2]!, Buffer.from(renderFrame(ch, ch.anims.idle.frames[0]).data.buffer));
