const {chromium}=require('playwright');const out=process.argv[2];
(async()=>{const b=await chromium.launch();await Promise.all([[360,640]].map(async([w,h])=>{const p=await b.newPage({viewport:{width:w,height:h},colorScheme:'dark'});
await p.goto('http://localhost:5291/rush?debug',{timeout:60000});await p.getByRole('button',{name:'PLAY',exact:true}).click({timeout:30000});await p.waitForTimeout(2500);
await p.evaluate(()=>{const r=window.__rush.run.battle;r.tick=0;r.sides[0].points=99;r.sides[1].points=98});await p.waitForTimeout(400);await p.screenshot({path:`${out}/f${w}.png`,clip:{x:0,y:0,width:w,height:150}});
await p.evaluate(()=>{const r=window.__rush.run.battle;r.sides[0].points=108;r.sides[1].points=108;r.sides[0].bar=9000;});await p.waitForTimeout(700);await p.screenshot({path:`${out}/g${w}.png`,clip:{x:0,y:0,width:w,height:150}});}));await b.close()})();
