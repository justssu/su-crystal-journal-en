// @ts-nocheck
// Painted signs and small paintings, all made of brush strokes (from docs/tasarim/kaynak/k2.mjs and resim.mjs).
// A stroke = path points [x, y, half width], painted live by the engine.
/* eslint-disable */
import type { Renk } from './pal';
export type Stroke = { p: number[][]; pal: Renk[]; /** keeps its own colour (a category, her own ink); all others take the palette of the moment */ sabit?: boolean; seed?: number; m?: number; fray?: number; dry?: number; tail?: number; head?: number; sat?: number; shadow?: number; blur?: number; loop?: number; rag?: number; sm?: number; op?: number; fold?: number; step?: number };
const R=s=>{let a=s*9301+49297;return()=>{a=(a*16807+11)%2147483647;return a/2147483647;};};
export const arc=(cx,cy,r,a0,a1,w,n=14,ry=1)=>Array.from({length:n+1},(_,i)=>{const t=i/n,a=a0+(a1-a0)*t;const ww=typeof w==='function'?w(t):w;const rr=typeof r==='function'?r(t):r;return[cx+Math.cos(a)*rr,cy+Math.sin(a)*rr*ry,ww];});
const PI=Math.PI;
// one-gesture signs, box 0..100
const SIGN_: Record<string, () => Stroke[]> ={
 bugun:()=>[{p:arc(50,50,30,-PI*.45,PI*1.42,t=>9+4*Math.sin(t*PI)),pal:['insan','is'],loop:1}],
 isler:()=>[{p:[[16,50,8],[30,64,9],[41,76,10],[56,54,10],[72,32,9],[88,14,7]],pal:['beden'],sm:14}],
 takvim:()=>[{p:arc(58,50,30,-PI*.42,-PI*1.58,t=>2+14*Math.sin(t*PI),20),pal:['atolye','ev']}],
 projeler:()=>[{p:[[10,84,8],[28,82,8],[34,64,8],[50,60,8],[56,42,8],[72,38,8],[78,20,8],[94,15,7]],pal:['is','insan'],sm:12}],
 gunluk:()=>[{p:[[6,64,6],[22,60,7],[36,40,7],[34,20,7],[22,24,7],[26,54,7],[42,72,7],[58,56,7],[66,36,7],[60,24,7],[52,34,7],[58,62,7],[74,72,7],[95,56,5]],pal:['ogren','atolye'],loop:1,sm:7}],
 fikirler:()=>[{p:[[50,8,5],[50,50,8],[50,92,5]],pal:['insan'],seed:2},{p:[[13,29,5],[50,50,8],[87,71,5]],pal:['is'],seed:3},{p:[[87,29,5],[50,50,8],[13,71,5]],pal:['ogren'],seed:5}],
 eserler:()=>[0,1,2,3,4].map(i=>{const a=-PI/2+i*PI*.4;return{p:[[50+Math.cos(a)*9,50+Math.sin(a)*9,7],[50+Math.cos(a)*24,50+Math.sin(a)*24,13],[50+Math.cos(a)*41,50+Math.sin(a)*41,8]],pal:[['ogren','is','insan','ev','atolye'][i]],seed:i+2,tail:7}}),
 kisiler:()=>[{p:arc(36,54,22,-PI*.2,PI*1.86,7,30),pal:['insan'],loop:1,seed:3,head:0,tail:0},{p:arc(65,46,22,PI*.85,PI*2.91,7,30),pal:['ogren'],loop:1,seed:6,head:0,tail:0}],
 galerim:()=>[{p:[[50,16,6],[78,16,6],[88,26,6],[88,74,6],[78,84,6],[22,84,6],[12,74,6],[12,26,6],[22,16,6],[52,16,6]],pal:['ev','atolye'],loop:1,sm:9,head:0,tail:0},{p:[[26,68,5],[42,48,6],[54,62,6],[64,50,6],[76,66,5]],pal:['beden'],sm:6},{p:arc(66,35,1.5,0,PI*2,4.6,8),pal:['insan'],loop:0,shadow:0}],
 hikaye:()=>[{p:arc(50,52,t=>6+34*t,PI*.2,PI*4.1,t=>4+5.5*t,34),pal:['ogren','is','insan','beden','ev'],loop:1,sm:6}],
 aliskanlik:()=>[0,1,2].map(i=>({p:[[16+i*30,86-i*4,7],[18+i*30,70-i*14,9],[24+i*30,60-i*22,6]],pal:[['beden','ev','insan'][i]],seed:i+3,tail:6})),
 odak:()=>[{p:arc(50,50,34,-PI*.4,PI*1.45,7),pal:['ev','atolye'],loop:1},{p:arc(50,50,6,0,PI*2.2,8),pal:['is'],loop:1,shadow:0}],
 aksam:()=>[{p:arc(50,62,25,-PI*1.02,PI*.02,9),pal:['insan','is'],seed:4},{p:[[10,74,5],[50,72,7],[90,75,5]],pal:['ogren','atolye'],seed:5}],
 araclar:()=>[[28,28,'atolye'],[72,28,'is'],[28,72,'beden'],[72,72,'insan']].map(([x,y,c],i)=>({p:[[x-17,y+1,9],[x,y-2,14],[x+17,y+1,10]],pal:[c],seed:i+3,tail:7})),
 ayarlar:()=>[0,1,2].map(i=>({p:[[14,24+i*26,6],[50,22+i*26,8],[86,25+i*26,6]],pal:[['krom','atolye','krom'][i]],seed:i+4,m:1})),
 gun:()=>[{p:arc(50,46,19,0,PI*2.1,8,22),pal:['insan','is'],loop:1,head:0,tail:0},{p:[[10,82,5],[50,78,8],[90,83,5]],pal:['atolye'],seed:4}],
 yakala:()=>[{p:[[14,46,6],[20,78,7],[50,84,8],[80,78,7],[86,46,6]],pal:['is','insan'],sm:9},{p:[[50,10,6],[51,34,8],[50,60,7]],pal:['ogren'],seed:4}],
 sayfalar:()=>[0,1,2].map(i=>({p:[[18+i*4,26+i*24,6],[50,24+i*24,8],[84-i*10,27+i*24,6]],pal:[['ogren','atolye','is'][i]],seed:i+3})),
 etiket:()=>[{p:[[14,50,7],[36,24,8],[80,24,8],[84,50,8],[80,76,8],[36,76,8],[14,50,6]],pal:['ev','atolye'],sm:8,loop:1},{p:arc(66,50,2,0,PI*2,5,8),pal:['insan'],shadow:0}],
 koleksiyon:()=>[{p:[[50,10,6],[86,42,8],[50,92,7]],pal:['ogren','is'],sm:5},{p:[[50,10,6],[14,42,8],[50,92,7]],pal:['atolye','ev'],seed:4,sm:5},{p:[[16,43,4],[50,48,6],[84,43,4]],pal:['insan'],seed:6}],
 firsat:()=>[{p:[[12,86,7],[32,60,8],[48,68,8],[84,20,7]],pal:['insan','is'],sm:6},{p:[[56,18,6],[86,17,7],[86,48,6]],pal:['is'],seed:5,sm:4}],
 dosya:()=>[{p:[[14,78,7],[14,24,7],[40,24,7],[50,36,7],[86,36,7],[86,78,7],[14,78,6]],pal:['ev','atolye'],sm:6,loop:1}],
 sosyal:()=>[{p:[[50,86,7],[16,52,10],[24,22,11],[48,34,8]],pal:['gul','is'],sm:9},{p:[[50,86,7],[84,52,10],[76,22,11],[52,34,8]],pal:['gul','ogren'],seed:5,sm:9}],
 sablon:()=>[{p:[[14,18,7],[50,16,8],[86,18,7]],pal:['beden'],seed:2},{p:[[18,44,7],[18,84,8]],pal:['atolye'],seed:4},{p:[[44,48,6],[66,46,7],[86,48,6]],pal:['insan'],seed:5},{p:[[44,78,6],[66,76,7],[86,78,6]],pal:['is'],seed:6}],
 cop:()=>[{p:[[18,28,6],[50,25,7],[82,28,6]],pal:['krom'],m:1},{p:[[26,38,7],[32,84,8],[50,88,8],[68,84,8],[74,38,7]],pal:['krom','ev'],seed:4,sm:8}],
 hepsi:()=>[[26,26,'is'],[74,26,'insan'],[26,74,'atolye'],[74,74,'beden']].map(([x,y,c],i)=>({p:[[x-14,y,9],[x,y-2,13],[x+14,y+1,9]],pal:[c],seed:i+3})),
 yaz:()=>[{p:[[12,82,3],[34,60,9],[60,34,11],[86,14,6]],pal:['is','insan'],sm:12}],
};
// the month's picture, painted from the days; n = how many days are in it
const AR=['atolye','is','beden','insan','ev','ogren'];
function picture_(kind,seed,n,x,y,w,h,o={}){const r=R(seed),out=[],cx=x+w/2,cy=y+h/2,m=Math.min(w,h);const mix=o.mix??[4,2,2,2,1,2];const pick=()=>{let t=r()*mix.reduce((a,b)=>a+b),i=0;while((t-=mix[i])>0)i++;return AR[i];};
 for(let d=0;d<n;d++){const t=d/31,a=pick(),b=pick();let p;
  if(kind==='gul'){const R0=m*(.47-.40*t),A=d*2.39996+seed;p=arc(cx+(r()-.5)*m*.05,cy+(r()-.5)*m*.05,R0,A,A+1.5+r()*1.5,q=>m*(.030+.085*Math.sin(q*PI))*(1.1-t*.5),14,h>=w?1.05:.95);}
  else if(kind==='dalga'){const yy=y+h*(.06+.92*((d*.618)%1)),A=r()*6;p=Array.from({length:9},(_,i)=>{const q=i/8;const xx=x+w*(-.1+(d%3)*.12+q*(.75+.3*r()*.1+.2));return[xx,yy+Math.sin(q*5+A)*h*.09,m*(.02+.055*Math.sin(q*PI))+m*.01];});}
  else if(kind==='agac'){const s=d%2?1:-1,q0=d/n;const bx=cx+(r()-.5)*m*.04,by=y+h*(.95-.35*q0);const ln=m*(.35+.35*r()),ag=-PI/2+s*(.15+q0*1.15*r()+.2);p=[[bx,by,m*.02],[bx+Math.cos(-PI/2)*ln*.4,by-ln*.42,m*.035],[bx+Math.cos(ag)*ln*.85,by-ln*.42+Math.sin(ag)*ln*.55,m*.06],[bx+Math.cos(ag+s*.6)*ln*1.15,by-ln*.42+Math.sin(ag+s*.6)*ln*.85,m*.03]];}
  else if(kind==='kus'){const s=d%2?1:-1,q0=(d>>1)/Math.max(1,n>>1);const L0=m*(.62-.28*q0);p=[[cx+s*m*.02,cy+m*.12-q0*m*.05,m*.02],[cx+s*L0*.4,cy-m*.10*q0-m*.02,m*.055],[cx+s*L0*.8,cy-m*(.30-.42*q0),m*.05],[cx+s*L0*1.02,cy-m*(.36-.62*q0),m*.018]];}
  else if(kind==='sarmal'){const A=t*PI*5.2,R0=m*(.05+.42*t);p=arc(cx,cy,q=>R0+q*m*.05,A,A+1.7,q=>m*(.02+.07*t+.03*Math.sin(q*PI)));}
  else if(kind==='yagmur'){const xx=x+w*((d*.618+.1)%1),yy=y+h*(r()*.35-.05),ln=h*(.35+.5*r());p=[[xx,yy,m*.03],[xx+m*.03,yy+ln*.4,m*.045],[xx-m*.02,yy+ln*.8,m*.05],[xx+m*.01,yy+ln,m*.03]];}
  else if(kind==='dag'){const q0=d/n,yy=y+h*(.34+.62*q0),px=x+w*(.12+.76*((d*.618)%1)),hh=h*(.34-.12*q0);p=[[px-w*.34,yy+hh*.45,m*.03],[px-w*.16,yy+hh*.05,m*.05],[px,yy-hh*.45,m*.045],[px+w*.15,yy,m*.05],[px+w*.33,yy+hh*.42,m*.03]];}
  else {const A=d*2.39996,R0=m*.06*Math.sqrt(d)+m*.05,u=cx+Math.cos(A)*R0*1.1,v=cy+Math.sin(A)*R0;p=arc(u,v,m*.09,A-1.2,A+3.4,q=>m*(.02+.035*Math.sin(q*PI)));}
  out.push({p,pal:[a,b],seed:seed+d*1.7,loop:1,shadow:.5,blur:m*.03,tail:m*.05,head:m*.02,fold:1});}
 return out;}

const S=(p,k,seed,o={})=>({p,pal:[].concat(k).map(q=>q),seed,shadow:.25,blur:4,...o});
const fikirResim_=(j,x,y,r)=>{const a=(u,v,w)=>[x+u*r,y+v*r,w*r],o=[];
 if(j===0){ // a city under the waves
  [[-.62,.12,.11,'ogren'],[-.36,-.12,.12,'is'],[-.08,-.32,.13,'insan'],[.2,-.02,.12,'ogren'],[.46,-.2,.12,'is'],[.72,.1,.1,'insan']].forEach(([u,t,w,k],i)=>o.push(S([a(u,t,w),a(u+.01,.35,w),a(u,1,w)],k,i+2)));
  [[-.36,.05],[-.08,-.12],[-.08,.12],[.2,.18],[.46,.02],[.46,.24],[-.62,.3],[.72,.3]].forEach(([u,v],i)=>o.push(S([a(u-.03,v,.035),a(u+.03,v,.035)],'insan',i,{shadow:0,sat:.6})));
  [0,1].forEach(i=>o.push(S([a(-1.1,-.62+i*.2,.09),a(-.5,-.72+i*.2,.11),a(0,-.58+i*.2,.11),a(.5,-.72+i*.2,.11),a(1.1,-.6+i*.2,.09)],i?'ev':'atolye',i+7)));}
 if(j===1){ // fish swimming past windows
  [[-.42,-.4],[.42,-.4]].forEach(([u,v],i)=>o.push(S([a(u-.26,v-.3,.05),a(u+.26,v-.3,.05),a(u+.26,v+.3,.05),a(u-.26,v+.3,.05),a(u-.26,v-.32,.05)],'krom',i+2,{sm:3}),S([a(u,v-.3,.03),a(u,v+.3,.03)],'krom',i+4)));
  [[-.2,.12,.17,'is'],[.38,.42,.15,'insan'],[-.4,.62,.12,'ogren']].forEach(([u,v,w,k],i)=>o.push(S([a(u+w*1.5,v-w*.8,w*.3),a(u+w*2.3,v,w*.45)],k,i),S([a(u+w*1.5,v+w*.8,w*.3),a(u+w*2.3,v,w*.45)],k,i+3),S([a(u-w*1.3,v,w*.45),a(u,v-.01,w),a(u+w*1.5,v,w*.4)],k,i+6),S([a(u-w*.75,v-w*.25,w*.16),a(u-w*.7,v-w*.24,w*.16)],'krom',i+9,{shadow:0})));}
 if(j===2){ // an open book with sound rising
  o.push(S([a(-.68,.5,.16),a(-.3,.38,.2),a(0,.52,.12)],'insan',2),S([a(.68,.5,.16),a(.3,.38,.2),a(0,.52,.12)],'is',3));
  [.16,.34,.52,.3,.44,.2].forEach((q,i)=>o.push(S([a(-.5+i*.2,-.12-q*.8,.055),a(-.5+i*.2,-.12+q*.3,.055)],['is','ogren','atolye','ev','ogren','is'][i],i+4)));}
 if(j===3){ // light falling into a dark room
  o.push(S([a(-.32,-.72,.05),a(.32,-.72,.05),a(.32,.6,.05),a(-.32,.6,.05),a(-.32,-.74,.05)],'krom',2,{sm:3}));
  [['insan',-.16],['is',0],['ogren',.16]].forEach(([k,u],i)=>o.push(S([a(u,-.56,.08),a(u*1.3,.1,.09),a(u*3.2,.92,.17)],k,i+3)));}
 if(j===4){ // leaves and colours picked on a walk
  o.push(S([a(-.05,.9,.04),a(0,.2,.05),a(.05,-.62,.03)],'beden',2));
  [[-.36,.32,-2.5,'beden'],[.4,.22,-.5,'insan'],[-.34,-.12,-2.4,'is'],[.38,-.2,-.6,'atolye'],[.05,-.66,-1.57,'ogren']].forEach(([u,v,t,k],i)=>o.push(S([a(u-Math.cos(t)*.24,v-Math.sin(t)*.24,.04),a(u,v,.13),a(u+Math.cos(t)*.26,v+Math.sin(t)*.26,.04)],k,i+3)));}
 if(j===5){ // mosaic
  const K=['ev','atolye','insan','beden','is','ogren'];for(let i=0;i<5;i++)for(let q=0;q<5;q++){const u=-.72+q*.36,v=-.72+i*.36;o.push(S([a(u-.09,v,.165),a(u+.09,v,.165)],K[(i*2+q*(i%2?5:1)+((i-2)*(i-2)+(q-2)*(q-2)<2?2:0))%6],i*5+q,{blur:2}));}}
 if(j===6){ // brush with a ceramic handle
  o.push(S([a(-.62,.66,.1),a(-.1,.12,.15),a(.16,-.14,.1)],['ogren','ev','insan'],2),S([a(.14,-.12,.11),a(.3,-.28,.11)],'krom',3),S([a(.3,-.28,.12),a(.46,-.46,.16),a(.68,-.7,.05)],'is',4));}
 return o;};

// typed doors
const memo = new Map<string, Stroke[]>();
/** a painted sign in a 100 × 100 box */
export function signOf(name: string): Stroke[] {
  let l = memo.get(name);
  if (!l) { l = (SIGN_[name] ?? SIGN_.fikirler)().map((q: Stroke) => ({ head: 3, tail: q.tail ?? 6, blur: 7, shadow: 0.3, ...q, sm: q.sm ?? 10 })); memo.set(name, l); }
  return l;
}
export type PicKind = 'gul' | 'dalga' | 'agac' | 'kus' | 'sarmal' | 'yagmur' | 'dag' | 'cicek';
export const PICS: PicKind[] = ['gul', 'dalga', 'agac', 'kus', 'sarmal', 'yagmur', 'dag', 'cicek'];
/** the month's picture: one stroke per lived day. mix = how much of each life area (atolye, is, beden, insan, ev, ogren) */
export const picture = (kind: PicKind, seed: number, n: number, w: number, h: number, mix?: number[]): Stroke[] => picture_(kind, seed, n, 0, 0, w, h, mix ? { mix } : {});
export const fikirResim = (j: number, r: number): Stroke[] => fikirResim_(((j % 7) + 7) % 7, r, r, r);
/** a small round dab of paint (moods, habits) in a 60 × 60 box */
export const dab = (renk: Renk, seed = 3): Stroke[] => [{ p: [[13, 36, 9], [24, 25, 14], [37, 31, 15], [49, 24, 9]], pal: [renk], sabit: true, seed, blur: 4, shadow: 0.3, tail: 8, head: 6 }];
/** a ring of paint in a 100 × 100 box; v = how much of it is painted */
export const halka = (r: Renk, v: number): Stroke[] => [{ p: arc(50, 50, 38, 0, 6.28318, 5.5, 26), pal: ['krom'], loop: 1, seed: 3, head: 0, tail: 0, shadow: 0.12, blur: 2, sat: 0.7 }, { p: arc(50, 50, 38, -1.4, -1.4 + 6.1 * v, (t: number) => 9.5 - 3 * t, 26), pal: [r], seed: 5, head: 2, tail: 8, shadow: 0.3, blur: 4 }];
