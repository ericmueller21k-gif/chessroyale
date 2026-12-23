import { chatRefusal, nameRefusal } from "../packages/server/src/text-filter.ts";

/**
 * A random tag for text a player's filter reads: a chat line's or a name's end, so a test finds its own among other tests'. Random letters
 * and digits now and then spell something the server refuses ("14f" is an age and a sex; about 1 line in 2,500), so this draws again until
 * the server's own checks let every text through. `chat` and `names`: the texts the tag ends, without it ("hello town ", "Ann"): every one.
 * A room's, a pool's or an email's tag needs none of this: no filter reads it.
 */
export function plainTag(length: number, { chat = [], names = [] }: { chat?: readonly string[]; names?: readonly string[] }, letters = "abcdefghijklmnopqrstuvwxyz0123456789"): string {
  for (let i = 0; i < 1000; i++) {
    const tag = Array.from({ length }, () => letters[Math.floor(Math.random() * letters.length)]).join("");
    if (chat.every((t) => chatRefusal(t + tag) === null) && names.every((t) => nameRefusal(t + tag) === null)) return tag;
  }
  throw new Error(`plainTag: the filter refuses every tag after one of ${JSON.stringify([...chat, ...names])}`);
}
