// extract <in.zst piece> <out.bin> <saltfile> <minElo> <maxElo> <keep 1 in N games>
// Keeps rated standard blitz and rapid games with a side rated min..=max: first 32 plies and clocks. Names become salted hashes.
use ob::*;use std::io::{BufRead,BufReader,BufWriter,Write};use shakmaty::{Chess,Position,san::SanPlus,Move,Role};
fn fnv(salt:&[u8],s:&[u8])->u64{let mut h=0xcbf29ce484222325u64;for c in salt.iter().chain(s).chain(salt){h^=*c as u64;h=h.wrapping_mul(0x100000001b3);h^=h>>29}h}
fn val(l:&[u8])->&[u8]{let a=l.iter().position(|c|*c==b'"').unwrap_or(0)+1;let e=l.iter().rposition(|c|*c==b'"').unwrap_or(a);&l[a..e.max(a)]}
fn num(s:&[u8])->u32{s.iter().filter(|c|c.is_ascii_digit()).fold(0,|a,c|a*10+(*c-b'0')as u32)}
pub fn enc(m:&Move)->u16{let f=m.from().map(|s|s as u16).unwrap_or(0);let t=m.to() as u16;let p=match m.promotion(){Some(Role::Queen)=>4,Some(Role::Rook)=>3,Some(Role::Bishop)=>2,Some(Role::Knight)=>1,_=>0};f|t<<6|p<<12}
fn main(){let a:Vec<String>=std::env::args().collect();let data=std::fs::read(&a[1]).unwrap();let salt=std::fs::read(&a[3]).unwrap();
 let(min,max,nth):(u16,u16,u64)=(a[4].parse().unwrap(),a[5].parse().unwrap(),a[6].parse().unwrap());
 let m=[0x28u8,0xb5,0x2f,0xfd];// a real frame has a 12-byte skippable header in front; the four bytes alone also turn up inside compressed data
 let p=data.windows(16).position(|w|w[..8]==[0x50,0x2a,0x4d,0x18,4,0,0,0]&&w[12..16]==m).unwrap()+12;
 let mut r=BufReader::with_capacity(1<<20,zstd::stream::read::Decoder::new(&data[p..]).unwrap());
 let mut o=BufWriter::new(std::fs::File::create(&a[2]).unwrap());
 let mut l=vec![];let(mut w,mut b,mut we,mut be,mut tc,mut ev,mut day,mut bot)=(0u64,0u64,0u16,0u16,(0u32,0u32),false,0u32,false);let mut started=false;
 let(mut tot,mut kept)=(0u64,0u64);let mut site=0u64;
 loop{l.clear();match r.read_until(b'\n',&mut l){Ok(0)|Err(_)=>break,_=>{}}
  if l.starts_with(b"["){let v=val(&l).to_vec();
   if l.starts_with(b"[Event "){started=true;let s=String::from_utf8_lossy(&v).to_string();ev=s.starts_with("Rated")&&(s.contains("Blitz")||s.contains("Rapid"));bot=false;we=0;be=0;}
   else if l.starts_with(b"[Site "){site=fnv(b"",&v)}
   else if l.starts_with(b"[White "){w=fnv(&salt,&v)} else if l.starts_with(b"[Black "){b=fnv(&salt,&v)}
   else if l.starts_with(b"[WhiteElo "){we=num(&v)as u16} else if l.starts_with(b"[BlackElo "){be=num(&v)as u16}
   else if l.starts_with(b"[WhiteTitle ")||l.starts_with(b"[BlackTitle "){if v==b"BOT"{bot=true}}
   else if l.starts_with(b"[UTCDate "){day=num(&v)%100}
   else if l.starts_with(b"[UTCTime "){let s=String::from_utf8_lossy(&v).to_string();let x:Vec<u32>=s.split(':').map(|q|q.parse().unwrap_or(0)).collect();if x.len()==3{day=day*86400+x[0]*3600+x[1]*60+x[2]}}
   else if l.starts_with(b"[TimeControl "){let s=String::from_utf8_lossy(&v).to_string();let mut x=s.split('+');tc=(x.next().and_then(|q|q.parse().ok()).unwrap_or(0),x.next().and_then(|q|q.parse().ok()).unwrap_or(0))}
   continue}
  if l.len()<3||!started{continue}
  tot+=1;let ok=|e:u16|e>=min&&e<=max;let est=tc.0+40*tc.1;
  if !ev||bot||est<180||est>=1500||tc.0==0||!(ok(we)||ok(be))||site%nth!=0{continue}
  let s=String::from_utf8_lossy(&l);let mut pos=Chess::default();let(mut mv,mut ck)=(vec![],vec![]);let mut it=s.split_ascii_whitespace();
  while let Some(t)=it.next(){if mv.len()==MAXP&&ck.len()==MAXP{break}
   if t=="[%clk"{if let Some(c)=it.next(){let x:Vec<u32>=c.trim_end_matches(']').split(':').map(|q|q.parse().unwrap_or(0)).collect();if x.len()==3{while ck.len()+1<mv.len(){ck.push(0)}; if ck.len()<mv.len(){ck.push((x[0]*3600+x[1]*60+x[2]).min(65535)as u16)}}}continue}
   if !t.as_bytes()[0].is_ascii_alphabetic(){continue} if mv.len()==MAXP{break}
   let t=t.trim_end_matches(['?','!']);let Ok(sp)=t.parse::<SanPlus>()else{continue};let Ok(m)=sp.san.to_move(&pos)else{break};mv.push(enc(&m));pos.play_unchecked(m);}
  while ck.len()<mv.len(){ck.push(0)}
  if mv.len()<6{continue} kept+=1;
  put(&mut o,&G{w,b,we,be,base:tc.0 as u16,inc:tc.1.min(255)as u8,rapid:(est>=480)as u8,t:day,mv,ck});}
 o.flush().unwrap();println!("games {} kept {}",tot,kept);}
