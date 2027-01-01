// own <earlier month dir> <test dir>: a player's own openings. Nothing but counts is printed.
use ob::*;use shakmaty::*;use std::collections::{HashMap,HashSet,BTreeMap};
#[derive(Clone,Copy)]struct E{k:u64,pa:u64,m:u16,ply:u8,flag:u8,known:u8,soft:bool,s:i16}  // flag: 1 check 2 recapture 4 one move; known: 0 no table 1 known 2 not
#[derive(Default,Clone)]struct A{n:u32,own:u32,kn:u32,tab:u32,pass:u32,t:Vec<i32>,who:HashMap<u64,(u32,u32)>}
fn main(){let a:Vec<String>=std::env::args().collect();let tb=table(&a[1],24);let fs=files(&a[2]);
 let gs:Vec<G>=par(4,|k|fs.iter().skip(k).step_by(4).flat_map(|f|load(f)).collect::<Vec<_>>()).into_iter().flatten().collect();
 eprintln!("table {} games {}",tb.len(),gs.len());
 {let mut w=HashSet::new();let mut n=0u32;let mut both=0u32;for g in &gs{let(a,b)=(g.we>=2200,g.be>=2200);if a{w.insert(g.w);}if b{w.insert(g.b);}if a||b{n+=1}if a&&b{both+=1}}println!("test month: games with a player 2200+ {n}, both {both}, different players 2200+ {}; days {} to {}",w.len(),gs.iter().map(|g|g.t/86400).min().unwrap(),gs.iter().map(|g|g.t/86400).max().unwrap());}
 let mut by:HashMap<u64,Vec<(u32,u32)>>=HashMap::new();
 for(i,g)in gs.iter().enumerate(){if g.we>=2000{by.entry(g.w).or_default().push((g.t,(i as u32)<<1))}if g.be>=2000{by.entry(g.b).or_default().push((g.t,(i as u32)<<1|1))}}
 let ppl:Vec<(u64,Vec<(u32,u32)>)>=by.into_iter().filter(|x|x.1.len()>=5).collect();
 let out=par(4,|th|{let mut acc:BTreeMap<String,A>=BTreeMap::new();let mut avail:BTreeMap<(u8,usize,u8,u8),Vec<u32>>=BTreeMap::new();let mut three:BTreeMap<(u8,u8,u8,bool),[u32;5]>=BTreeMap::new();
  for(id,l)in ppl.iter().skip(th).step_by(4){let mut l=l.clone();l.sort();
   let f0=&gs[(l[0].1>>1)as usize];let r0=if l[0].1&1==0{f0.we}else{f0.be};let band:u8=if r0>=2200{22}else{20};
   let mut hist:HashMap<u64,Vec<(u16,u32,bool)>>=HashMap::new(); // position -> moves, times, known
   let mut games:Vec<Vec<E>>=vec![];let mut paths:HashSet<u64>=HashSet::new();let mut seen_at:HashMap<u64,u32>=HashMap::new();let mut other:HashMap<u64,HashMap<u16,u32>>=HashMap::new();
   for(n,(_,x))in l.iter().enumerate(){let g=&gs[(x>>1)as usize];let c=(x&1)as usize;let mut p=Chess::default();let mut cap:Option<Square>=None;let mut es=vec![];let mut path=7u64;let mut oth:Vec<(u64,u16)>=vec![];
    for(i,m)in g.mv.iter().enumerate().take(24){let Some(y)=dec(&p,*m)else{break};
     if i%2==c&&i>=4{let k=key(&p);let mut f=0;if p.is_check(){f|=1}if let Some(q)=cap{if p.legal_moves().iter().any(|z|z.to()==q&&z.is_capture()){f|=2}}
      let r=tb.get(&k);if r.map(|r|r.top>=0.9).unwrap_or(false){f|=4}
      es.push(E{k,pa:path,m:*m,ply:i as u8,flag:f,known:match r{None=>0,Some(r)=>if r.known.contains(m){1}else{2}},soft:r.map(|r|r.soft.contains(m)).unwrap_or(false),s:secs(g,i).unwrap_or(-1).min(9999)as i16});}
     if i%2!=c&&i>=4{oth.push((key(&p),*m));}path=mix(path^*m as u64);
     cap=if y.is_capture(){Some(y.to())}else{None};p.play_unchecked(y);}
    // what was asked from before this game
    if [10,25,50,75,100,200].contains(&n){for kk in[3u32,5,10]{for dmin in[4u8,6,10]{let right=|e:&E|->u32{hist.get(&e.k).map(|v|if e.known>0{v.iter().filter(|z|z.2).map(|z|z.1).sum()}else{v.iter().map(|z|z.1).max().unwrap_or(0)}).unwrap_or(0)};
      let mut inner:HashSet<u64>=HashSet::new();let mut leaf:HashSet<u64>=HashSet::new();
      for es in &games{let mut last=None;for e in es{if e.flag==0&&e.ply>=dmin&&right(e)>=kk{if let Some(z)=last{inner.insert(z);}last=Some(e.k)}}if let Some(z)=last{leaf.insert(z);}}
      avail.entry((band,n,kk as u8,dmin)).or_default().push(leaf.difference(&inner).count()as u32);}}}
    for e in &es{if e.flag!=0{continue}
     let v=hist.get(&e.k);let tot:u32=v.map(|v|v.iter().map(|z|z.1).sum()).unwrap_or(0);
     let right=v.map(|v|if e.known>0{v.iter().filter(|z|z.2).map(|z|z.1).sum::<u32>()}else{v.iter().map(|z|z.1).max().unwrap()}).unwrap_or(0);
     let own=v.map(|v|v.iter().any(|z|z.0==e.m)).unwrap_or(false);
     let b=if tot==0{"0 never seen"}else if right>=10{"4 right 10+"}else if right>=5{"3 right 5-9"}else if right>=3{"2 right 3-4"}else{"1 right 0-2"};
     let d=match e.ply{4..=5=>"ply04-05",6..=9=>"ply06-09",10..=13=>"ply10-13",14..=17=>"ply14-17",_=>"ply18-23"};let sp=if g.rapid==1{"rapid"}else{"blitz"};
     let mut ks=vec![format!("{band} {b} all"),format!("{band} {b} {sp}"),format!("{band} {b} {d}")];
     if e.ply>=6&&e.ply<=20{for(lo,nm)in[(3u32,"03"),(5,"05"),(10,"10")]{if tot>=lo{ks.push(format!("{band} x seen {nm}+ times, half-moves 6-20"));if !own&&e.known!=1{}}}
      if right>=3{ks.push(format!("{band} w right 3+, {sp}"));if e.known>0{ks.push(format!("{band} w right 3+, position in the table"));}else{ks.push(format!("{band} w right 3+, position not in the table"));}}}
     if e.ply>=6{ks.push(format!("{band} {b} from move 4"));if right>=3{let strict=if e.known>0{tot==right}else{v.unwrap().len()==1};ks.push(format!("{band} v 3+ right, {}",if strict{"never wrong there"}else{"wrong there before"}));if strict{ks.push(format!("{band} v 3+ right, never wrong there, {sp}"));if v.unwrap().len()==1{ks.push(format!("{band} v 3+ right, always the same move"));}}
      ks.push(format!("{band} u 3+ right, moves at 5% also count"));ks.push(format!("{band} y 3+ right, {}",if paths.contains(&e.pa){"same move order"}else{"new move order"}));
      let gap=(g.t-seen_at[&e.k])/3600;ks.push(format!("{band} y 3+ right, last seen {}",if gap<1{"a under 1 h"}else if gap<24{"b 1-24 h"}else if gap<72{"c 1-3 days"}else{"d 3 days+"}));}
      if tot==0{let o:u32=other.get(&e.k).map(|o|o.values().sum()).unwrap_or(0);if o>=3{ks.push(format!("{band} z other side only, seen {}",if o>=10{"10+"}else if o>=5{"5-9"}else{"3-4"}));}}}
     for key in ks{let oz=key.contains(" z other");let so=key.contains(" u ");let z=acc.entry(key).or_default();let pass=if oz{e.known==1||other.get(&e.k).map(|o|o.contains_key(&e.m)).unwrap_or(false)}else{own||e.known==1||(so&&e.soft)};
      z.n+=1;z.own+=own as u32;z.pass+=pass as u32;if e.known>0{z.tab+=1;z.kn+=(e.known==1)as u32}if e.s>=0&&pass{z.t.push(e.s as i32)}let w=z.who.entry(*id).or_default();w.0+=1;w.1+=(!pass)as u32;}}
    for(k,m)in &oth{*other.entry(*k).or_default().entry(*m).or_default()+=1}for e in &es{paths.insert(e.pa);seen_at.insert(e.k,g.t);}
    for e in &es{let v=hist.entry(e.k).or_default();if let Some(z)=v.iter_mut().find(|z|z.0==e.m){z.1+=1}else{v.push((e.m,1,e.known==1))}}
    games.push(es);}
   // three lines: known by the first half of the games, looked at the next time each comes up; one try a player
   if games.len()>=20{let h=games.len()/2;for kc in[3u32,5,10,13,15]{let strict=kc>10;let kk=if strict{kc-10}else{kc};for dmin in[4u8,6,10]{let mut c:HashMap<u64,HashMap<u16,(u32,bool)>>=HashMap::new();
      for es in&games[..h]{for e in es{let z=c.entry(e.k).or_default().entry(e.m).or_default();z.0+=1;z.1=e.known==1}}
      let mut got:Vec<(u64,bool)>=vec![];let mut used=HashSet::new();let mut gi:Vec<usize>=(h..games.len()).collect();gi.sort_by_key(|i|mix(*i as u64^id));
      for i in gi{let es=&games[i];for e in es.iter().rev(){if e.flag!=0||e.ply<dmin||used.contains(&e.k){continue}let Some(v)=c.get(&e.k)else{continue};
        let r=if e.known>0{v.values().filter(|z|z.1).map(|z|z.0).sum()}else{v.values().map(|z|z.0).max().unwrap_or(0)};if r<kk||(strict&&(if e.known>0{v.values().any(|z|!z.1)}else{v.len()>1})){continue}
        got.push((e.k,v.contains_key(&e.m)||e.known==1));for q in es{used.insert(q.k);}break}if got.len()==30{break}}
      for(ti,tr)in got.chunks_exact(3).enumerate(){let z=three.entry((band,kc as u8,dmin,mix(*id)&1==1)).or_default();z[tr.iter().filter(|x|!x.1).count()]+=1;if ti==0{z[4]+=1}}}}}
  }(acc,avail,three)});
 let mut acc:BTreeMap<String,A>=BTreeMap::new();let mut av:BTreeMap<_,Vec<u32>>=BTreeMap::new();let mut th:BTreeMap<_,[u32;5]>=BTreeMap::new();
 for(a,b,c)in out{for(k,v)in a{let z=acc.entry(k).or_default();z.n+=v.n;z.own+=v.own;z.kn+=v.kn;z.tab+=v.tab;z.pass+=v.pass;z.t.extend(v.t);z.who.extend(v.who);}for(k,v)in b{av.entry(k).or_default().extend(v)}for(k,v)in c{let z=th.entry(k).or_default();for i in 0..5{z[i]+=v[i]}}}
 println!("band, times right before, cut | n people | own% known%(table) pass% | pass%% mean over people | secs p50 p75 p90 p95 p99");
 for(k,mut v)in acc{let pp=v.who.values().map(|x|1.0-x.1 as f64/x.0 as f64).sum::<f64>()/v.who.len()as f64;let f=|a:u32,b:u32|100.0*a as f64/b.max(1)as f64;
  let over=|x:i32|100.0*v.t.iter().filter(|y|**y>x).count()as f64/v.t.len().max(1)as f64;let ov=format!("over 5 s {:.1} 8 s {:.1} 10 s {:.1} 15 s {:.1} 20 s {:.1}",over(5),over(8),over(10),over(15),over(20));
  println!("{:44}| {:8} {:6} | {:5.1} {:5.1} {:5.1} | {:5.1} | {} {} {} {} {} | {ov}",k,v.n,v.who.len(),f(v.own,v.n),f(v.kn,v.tab),f(v.pass,v.n),100.0*pp,q(&mut v.t,0.5),q(&mut v.t,0.75),q(&mut v.t,0.9),q(&mut v.t,0.95),q(&mut v.t,0.99));}
 println!("\nlines to ask from: band, after N games, times right, from ply | people | median, mean | share with 1+, 3+, 5+");
 for(k,mut v)in av{v.sort();let n=v.len()as f64;let s=|t:u32|100.0*v.iter().filter(|x|**x>=t).count()as f64/n;println!("{:?} | {} | {} {:.1} | {:.0} {:.0} {:.0}",k,v.len(),v[v.len()/2],v.iter().sum::<u32>()as f64/n,s(1),s(3),s(5));}
 println!("\nthree own lines asked: band, times right, from ply, half | tries | [missed 0,1,2,3, people] | missed 0 1 2 3 (%)");
 for(k,v)in th{let n:u32=v[..4].iter().sum();println!("{:?} | tries {} | {:?} | {:.1} {:.1} {:.1} {:.1}",k,n,v,100.0*v[0]as f64/n as f64,100.0*v[1]as f64/n as f64,100.0*v[2]as f64/n as f64,100.0*v[3]as f64/n as f64);}}
