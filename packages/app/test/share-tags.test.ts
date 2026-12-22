import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const app = fileURLToPath(new URL("..", import.meta.url));
const html = readFileSync(`${app}index.html`, "utf8");
const tag = (name: string) => new RegExp(`<meta (?:property|name)="${name}" content="([^"]+)"`).exec(html)?.[1];

/** A JPEG's size, from its frame header. */
function size(jpg: Buffer): [number, number] {
  for (let i = 2; i < jpg.length; i += 2 + jpg.readUInt16BE(i + 2)) {
    const marker = jpg[i + 1]!;
    if (marker >= 0xc0 && marker <= 0xc2) return [jpg.readUInt16BE(i + 7), jpg.readUInt16BE(i + 5)];
  }
  throw new Error("no frame header");
}

describe("a pasted link", () => {
  it("shows the game's name, a line and a picture that's really there, at the size it says", () => {
    expect(tag("og:title")).toBe("HunChess");
    expect(tag("og:description")).toBeTruthy();
    expect(tag("twitter:card")).toBe("summary_large_image");
    // (Discord and the others need the whole address.)
    const image = tag("og:image")!;
    expect(image).toMatch(/^https:\/\/hunchess\.com\//);
    const picture = readFileSync(`${app}public${new URL(image).pathname}`);
    expect(size(picture)).toEqual([Number(tag("og:image:width")), Number(tag("og:image:height"))]);
  });

  it("robots.txt keeps search engines to the pages", () => {
    const robots = readFileSync(`${app}public/robots.txt`, "utf8");
    expect(robots).toContain("Disallow: /admin/");
    expect(robots).toContain("Disallow: /api/");
  });
});
