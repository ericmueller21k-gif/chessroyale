import subprocess
for name,ref in (("old","4bfdb87e2"),("new","HEAD")):
    s=subprocess.check_output(["git","show",f"{ref}:e2e/crate-banner.spec.ts"],text=True)
    s=s.replace('import { expect, type Locator','test.describe.configure({ mode: "parallel" });\nimport { expect, type Locator',1)
    k='  await openWithBonus(page, "Fast Opener", 1, "winter-1");\n'
    assert s.count(k)==1
    s=s.replace(k,'''  // (Scratch: the crate's own item is made a Smiley Face in everything the server says of it.)
  let smiley = "";
  const swap = (v: any): any => {
    if (Array.isArray(v)) return v.map(swap);
    if (!v || typeof v !== "object") return v;
    const o = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, swap(x)])) as any;
    if (o.id === smiley && typeof o.def === "string") o.def = "smiley-face";
    return o;
  };
  await page.route(/\\/api\\/(locker|me)/, async (r) => {
    const res = await r.fetch();
    let j: any;
    try { j = await res.json(); } catch { return r.fulfill({ response: res }); }
    if (r.request().url().endsWith("/open") && j.item) { smiley ||= j.item.id; if (typeof j.roll?.item === "string") j.roll.item = "smiley-face"; if (typeof j.roll?.def === "string") j.roll.def = "smiley-face"; }
    await r.fulfill({ response: res, json: smiley ? swap(j) : j });
  });
'''+k)
    k='  expect((await pair.getByRole("button").allTextContents()).sort()).toEqual('
    s=s.replace(k,'  console.log("SAID", JSON.stringify(await pair.getByRole("button").allTextContents()));\n'+k)
    open(f"e2e/zz-{name}.spec.ts","w").write(s)
