const h={"CF-Access-Client-Id":process.env.CF_ACCESS_CLIENT_ID2,"CF-Access-Client-Secret":process.env.CF_ACCESS_CLIENT_SECRET2};
(async()=>{const c=require("crypto");const r=await fetch("https://hunchess.com/music/bramble-loop.mp3",{headers:h});const b=Buffer.from(await r.arrayBuffer());console.log("song",r.status,r.headers.get("content-type"),b.length,c.createHash("sha256").update(b).digest("hex").slice(0,16));
const t=await(await fetch("https://hunchess.com/music/themes.json",{headers:h})).text();console.log("listed",/"bramble"/.test(t))})();
