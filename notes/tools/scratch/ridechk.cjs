const h={"CF-Access-Client-Id":process.env.CF_ACCESS_CLIENT_ID2,"CF-Access-Client-Secret":process.env.CF_ACCESS_CLIENT_SECRET2};
(async()=>{for(const p of ["/sounds/rides/unicycle.wav","/sounds/rides/honey-wand.wav"]){const r=await fetch("https://hunchess.com"+p,{headers:h});const b=await r.arrayBuffer();console.log(p,r.status,r.headers.get("content-type"),b.byteLength)}})();
