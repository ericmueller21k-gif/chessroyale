const h={"CF-Access-Client-Id":process.env.CF_ACCESS_CLIENT_ID2,"CF-Access-Client-Secret":process.env.CF_ACCESS_CLIENT_SECRET2,accept:"application/json"};
(async()=>{for(const p of process.argv.slice(2)){const r=await fetch("https://hunchess.com"+p,{headers:h});const t=await r.text();console.log(p,r.status,t.slice(t.indexOf("\"residents\":"),t.indexOf("\"residents\":")+600));}})();
