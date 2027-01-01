// Shared record format. A player is a salted hash only: no name is ever written.
use std::io::{Read,Write};
pub const MAXP:usize=32;
#[derive(Clone)]
pub struct G{pub w:u64,pub b:u64,pub we:u16,pub be:u16,pub base:u16,pub inc:u8,pub rapid:u8,pub t:u32,pub mv:Vec<u16>,pub ck:Vec<u16>}
pub fn put(o:&mut impl Write,g:&G){let mut v=Vec::with_capacity(160);
 v.extend(g.w.to_le_bytes());v.extend(g.b.to_le_bytes());v.extend(g.we.to_le_bytes());v.extend(g.be.to_le_bytes());v.extend(g.base.to_le_bytes());
 v.push(g.inc);v.push(g.rapid);v.extend(g.t.to_le_bytes());v.extend([0u8,0]);v.push(g.mv.len() as u8);
 for m in &g.mv{v.extend(m.to_le_bytes())} for c in &g.ck{v.extend(c.to_le_bytes())} o.write_all(&v).unwrap();}
pub fn load(path:&str)->Vec<G>{let mut d=vec![];std::fs::File::open(path).unwrap().read_to_end(&mut d).unwrap();let mut i=0;let mut r=vec![];
 let u16a=|i:usize|u16::from_le_bytes([d[i],d[i+1]]);
 while i+31<=d.len(){let n=d[i+30] as usize; if i+31+4*n>d.len(){break}
  r.push(G{w:u64::from_le_bytes(d[i..i+8].try_into().unwrap()),b:u64::from_le_bytes(d[i+8..i+16].try_into().unwrap()),we:u16a(i+16),be:u16a(i+18),base:u16a(i+20),inc:d[i+22],rapid:d[i+23],
   t:u32::from_le_bytes(d[i+24..i+28].try_into().unwrap()),mv:(0..n).map(|k|u16a(i+31+2*k)).collect(),ck:(0..n).map(|k|u16a(i+31+2*n+2*k)).collect()});
  i+=31+4*n;} r}
use shakmaty::{Chess,Position,Move,Square,Role,EnPassantMode,CastlingMode,zobrist::{Zobrist64},uci::UciMove,fen::Epd,san::SanPlus};
pub fn dec(pos:&Chess,m:u16)->Option<Move>{let f=Square::new((m&63)as u32);let t=Square::new((m>>6&63)as u32);
 let p=match m>>12{4=>Some(Role::Queen),3=>Some(Role::Rook),2=>Some(Role::Bishop),1=>Some(Role::Knight),_=>None};
 UciMove::Normal{from:f,to:t,promotion:p}.to_move(pos).ok()}
pub fn key(p:&Chess)->u64{p.zobrist_hash::<Zobrist64>(EnPassantMode::Legal).0}
pub fn epd(p:&Chess)->String{Epd::from_position(p,EnPassantMode::Legal).to_string()}
pub fn uci(m:&Move)->String{m.to_uci(CastlingMode::Standard).to_string()}
pub fn sans(p:&Chess,s:&str)->(Chess,Vec<Move>){let mut p=p.clone();let mut v=vec![];for t in s.split_whitespace(){let m=t.parse::<SanPlus>().unwrap().san.to_move(&p).unwrap();v.push(m);p.play_unchecked(m);}(p,v)}
pub fn mirror_enc(m:&Move)->u16{let f=m.from().map(|s|s as u16).unwrap_or(0);let t=m.to() as u16;let p=match m.promotion(){Some(Role::Queen)=>4,Some(Role::Rook)=>3,Some(Role::Bishop)=>2,Some(Role::Knight)=>1,_=>0};f|t<<6|p<<12}
pub fn files(dir:&str)->Vec<String>{let mut v:Vec<String>=std::fs::read_dir(dir).unwrap().map(|e|e.unwrap().path().to_string_lossy().to_string()).filter(|p|p.ends_with(".bin")).collect();v.sort();v}
use std::collections::HashMap;
/// What 2200+ players play in each position of the earlier month: 50 or more of their moves, known = 10% or more.
#[derive(Clone)]pub struct Ref{pub n:u32,pub top:f32,pub known:Vec<u16>,pub soft:Vec<u16>}
pub type Table=HashMap<u64,Ref>;
pub fn par<T:Send>(n:usize,f:impl Fn(usize)->T+Sync)->Vec<T>{std::thread::scope(|s|{let h:Vec<_>=(0..n).map(|i|{let f=&f;s.spawn(move||f(i))}).collect();h.into_iter().map(|x|x.join().unwrap()).collect()})}
pub fn table(dir:&str,plies:usize)->Table{let fs=files(dir);let parts=par(4,|k|{let mut c:HashMap<(u64,u16),u32>=HashMap::new();
  for f in fs.iter().skip(k).step_by(4){for g in load(f){let mut p=Chess::default();for(i,m)in g.mv.iter().enumerate().take(plies){if(if i%2==0{g.we}else{g.be})>=2200{*c.entry((key(&p),*m)).or_default()+=1}let Some(y)=dec(&p,*m)else{break};p.play_unchecked(y);}}}c});
 let mut all:HashMap<(u64,u16),u32>=HashMap::new();for q in parts{for(k,v)in q{*all.entry(k).or_default()+=v}}
 let mut by:HashMap<u64,Vec<(u16,u32)>>=HashMap::new();for((k,m),v)in all{by.entry(k).or_default().push((m,v))}
 by.into_iter().filter_map(|(k,mut v)|{let n:u32=v.iter().map(|x|x.1).sum();if n<50{return None}v.sort_by_key(|x|(std::cmp::Reverse(x.1),x.0));
  Some((k,Ref{n,top:v[0].1 as f32/n as f32,known:v.iter().filter(|x|x.1 as f64>=0.0995*n as f64).map(|x|x.0).collect(),soft:v.iter().filter(|x|x.1 as f64>=0.0495*n as f64).map(|x|x.0).collect()}))}).collect()}
pub fn mix(mut x:u64)->u64{x^=x>>31;x=x.wrapping_mul(0x9E3779B97F4A7C15);x^=x>>29;x=x.wrapping_mul(0xBF58476D1CE4E5B9);x^x>>32}
/// Seconds spent on half-move i.
pub fn secs(g:&G,i:usize)->Option<i32>{if i<2{return None}let(a,b)=(g.ck[i-2],g.ck[i]);if a==0||b==0{return None}Some((a as i32-b as i32+g.inc as i32).max(0))}
pub fn q(v:&mut Vec<i32>,p:f64)->i32{if v.is_empty(){return -1}v.sort_unstable();v[((v.len()-1)as f64*p)as usize]}
