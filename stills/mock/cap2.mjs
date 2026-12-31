import { chromium } from "/home/user/chessroyale/node_modules/playwright/index.mjs";
const S=process.argv[2]; const b=await chromium.launch({executablePath:"/opt/pw-browsers/chromium"});
await Promise.all(["light","dark"].map(async t=>{
 const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,colorScheme:t});
 await c.addInitScript(()=>localStorage.setItem("hunchess.tutorial.dismissed","1"));
 const g=await c.newPage(); await g.goto("http://localhost:5231/?nolanding"); await g.waitForTimeout(6000);
 const shot=n=>g.screenshot({path:`${S}/cr/${n}-${t}.png`});
 await shot("home");
 const info=await g.evaluate(()=>{const w=document.createTreeWalker(document.body,4);let n,hit;while(n=w.nextNode())if(/Tap a game mode/.test(n.data))hit=n;
  const r=e=>{const q=e.getBoundingClientRect();return [q.x,q.y,q.width,q.height].map(Math.round)};
  const leaf=s=>[...document.querySelectorAll("*")].filter(e=>e.children.length<4&&e.textContent.trim()===s).pop();
  const out={tap:r(hit.parentElement)};
  for(const s of ["Tutorial 0/5","PLAY","View profile","Boss Battle"]){const e=leaf(s);if(e)out[s]=[e.tagName+"."+e.className,r(e),"P:"+e.parentElement.className,r(e.parentElement),"PP:"+e.parentElement.parentElement.className]}
  const t=document.elementFromPoint(195,670);out.town=[t.className?.toString(),r(t),t.parentElement.className,r(t.parentElement),t.parentElement.parentElement.className];
  hit.data="Pick a game to start";return out});
 if(t=="light")console.log(JSON.stringify(info,null,1)); await shot("words");
 // after: the three quick buttons above Chess Town
 await g.evaluate(()=>{const w=document.createTreeWalker(document.body,4);let n;while(n=w.nextNode())if(n.data==='Pick a game to start')n.data='Tap a game mode to get started';const at=(x,y)=>document.elementFromPoint(x,y);let a=at(195,670),b=at(75,780);const anc=e=>{const l=[];while(e){l.push(e);e=e.parentElement}return l};const A=anc(a),B=anc(b);const p=A.find(e=>B.includes(e));const ca=A[A.indexOf(p)-1],cb=B[B.indexOf(p)-1];p.insertBefore(cb,ca)});
 await g.waitForTimeout(300); await shot("moved"); await c.close();
})); await b.close();
