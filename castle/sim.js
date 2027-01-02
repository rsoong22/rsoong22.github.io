/* The whole game world, with no drawing in it. Everything here can run without a screen. */
const Sim=(()=>{
/* A raid must play out the same on every phone. Browsers may round sin, cos, atan2 and hypot differently in the last digit,
   so the game uses its own, made only of steps that the standard fixes exactly. Chance comes from a seed during a battle. */
const M0=globalThis.Math,Math=(()=>{const o={};for(const k of Object.getOwnPropertyNames(M0))o[k]=M0[k];const P=6.283185307179586;
  o.sin=x=>{x-=P*M0.floor(x/P+.5);if(x>P/4)x=P/2-x;else if(x<-P/4)x=-P/2-x;const q=x*x;return x*(1-q/6*(1-q/20*(1-q/42*(1-q/72*(1-q/110*(1-q/156*(1-q/210)))))))};o.cos=x=>o.sin(x+P/4);
  const at=t=>{/* 0..1 */let b=0;if(t>.4142135623730951){t=(t-1)/(t+1);b=P/8}const q=t*t;let v=0;for(let k=21;k>0;k-=2)v=1/k-q*v;return b+t*v};
  o.atan2=(y,x)=>{const a=M0.abs(x),b=M0.abs(y);if(!a&&!b)return 0;let v=b<=a?at(b/a):P/4-at(a/b);if(x<0)v=P/2-v;return y<0?-v:v};o.hypot=(x,y)=>M0.sqrt(x*x+y*y);return o})();
let dice=null;
const W=88,G=128,CELL=W/G,H=W/2,hyp=Math.hypot,clamp=(v,a,b)=>v<a?a:v>b?b:v,R=()=>dice?dice():M0.random(),rnd=(a,b)=>a+R()*(b-a);

/* ================= Tuning: change the game here ================= */
const AGES=['Dark Age','Feudal Age','Castle Age','Imperial Age'];
const AGECOST=[0,300,700,1600],AGETIME=[0,8,10,12];
/* c = gold, t = seconds to train or build, pays = gold you earn for killing one */
const U={
  spear:{n:'Spearman',c:30,t:3,hp:55,atk:5,every:1,v:2.100,age:0,r:.28,bonus:{cav:3.200},bld:.5,d:'Cheap. Strong against horses.'},
  sword:{n:'Swordsman',c:55,t:4,hp:88,atk:10,every:1,v:2,age:1,arm:1,parm:1,r:.3,bld:.7,d:'Sturdy all-round fighter.'},
  archer:{n:'Archer',c:45,t:4,hp:38,atk:6,rng:7.500,every:1.400,v:2.100,age:0,r:.28,bld:.15,d:'Shoots from a distance. Keep behind walls.'},
  knight:{n:'Knight',c:110,t:6,hp:145,atk:14,every:1.100,v:3.500,age:2,arm:2,parm:2,cav:1,r:.45,bld:.7,d:'Fast and heavy.'},
  mang:{n:'Mangonel',c:170,t:9,hp:85,atk:42,rng:10.500,min:2.500,every:4.500,v:1.300,age:2,parm:6,splash:1.600,sie:1,r:.6,bld:1.200,d:'Crushes groups. Weak up close.'},
  scout:{n:'Raider on horseback',hp:66,atk:6,every:1,v:3.600,cav:1,parm:1,r:.42,bld:.5},
  ram:{n:'Battering ram',hp:260,atk:5,every:1.600,v:1.300,parm:12,sie:1,r:.7,bld:16},
  treb:{n:'Trebuchet',hp:130,atk:60,rng:13.500,min:3,every:6,v:.9,parm:8,sie:1,splash:1,r:.8,bld:2.400}};
const B={
  tc:{n:'Town center',w:5,hp:1900,atk:6,arrows:3,rng:8.500,every:1.700,pop:12,d:'The heart of your town. Lose it and you lose.'},
  house:{n:'House',c:35,t:3,w:2.200,hp:320,pop:5,age:0,d:'Room for 5 more soldiers.'},
  barracks:{n:'Barracks',c:110,t:5,w:3.800,hp:900,age:0,train:['spear','sword'],d:'Trains foot soldiers.'},
  range:{n:'Archery range',c:130,t:5,w:3.600,hp:800,age:0,train:['archer'],d:'Trains archers.'},
  tower:{n:'Watchtower',c:130,t:5,w:1.700,hp:850,age:0,atk:8,arrows:2,rng:9.500,every:1.500,d:'Shoots anyone who comes close.'},
  smith:{n:'Blacksmith',c:150,t:5,w:2.800,hp:700,age:1,d:'Better weapons, armor and arrows for everyone.'},
  stable:{n:'Stable',c:200,t:6,w:3.600,hp:850,age:2,train:['knight'],d:'Trains knights.'},
  siege:{n:'Siege workshop',c:240,t:6,w:3.800,hp:850,age:2,train:['mang'],d:'Builds mangonels.'},
  castle:{n:'Castle',c:600,t:12,w:5.400,hp:4200,age:2,atk:10,arrows:6,rng:11,every:1.500,pop:10,d:'Your strongest defense, and room for 10 soldiers.'}};
/* things you draw. c is the price of one unit of length */
const L={
  pal:{n:'Palisade',c:3,t:.8,hp:230,age:0,d:'Quick wooden wall. Draw it anywhere.'},
  wall:{n:'Stone wall',c:9,t:1.200,hp:1150,age:1,d:'Strong wall. Draw it anywhere.'},
  ditch:{n:'Ditch',c:3,soft:1,age:0,d:'Slows attackers who cross it.'},
  road:{n:'Road',c:1,soft:1,age:0,d:'Your soldiers walk faster on it.'}};
const GATEC={pal:20,wall:40};
const TECH={weapon:{n:'Sharper blades',d:'+2 attack for foot soldiers and knights'},armor:{n:'Stronger armor',d:'+1 armor for all soldiers'},arrow:{n:'Better arrows',d:'+2 attack for archers, towers and castles'}};
const techCost=l=>150+l*220;
const POPMAX=90,START=900;
const ENEMY={spear:{p:1,from:1,pays:18},archer:{p:1.500,from:2,pays:26},sword:{p:1.700,from:2,pays:30},scout:{p:1.800,from:3,pays:31},ram:{p:4.500,from:4,pays:76},knight:{p:3.600,from:6,pays:64},mang:{p:5,from:8,pays:86},treb:{p:6,from:11,pays:108}};
const raidPts=n=>4.500+n*2.200+Math.pow(n,1.800)*.45,pays=k=>Math.round(ENEMY[k].pays*(1.300+(S.raidOn?.n||1)*.04));

/* ================= World ================= */
let S,byId,occ,water,soft,dirty=true,fieldT=0,F=null,ev=[];
const ci=v=>clamp((v+H)/CELL|0,0,G-1),cell=(x,z)=>ci(z)*G+ci(x),cx=c=>(c%G+.5)*CELL-H,cz=c=>((c/G|0)+.5)*CELL-H;
const say=(k,...a)=>ev.push([k,...a]);
function rng(seed){let a=(seed*16807+11)%2147483647||7;return()=>(a=a*16807%2147483647)/2147483647}
/* open ground in every direction: the base you build is the only thing in the way */
const makeMap=()=>({nodes:[],wet:()=>false});
let map;
function fresh(seed=1+R()*1e6|0,free=false){S={v:1,seed,free,t:0,age:0,gold:free?0:START,units:[],blds:[],walls:[],soft:[],gone:{},tech:{weapon:0,armor:0,arrow:0},raid:1,best:0,next:1,raidOn:null,shots:[],ruins:[]};
  setup();addB('tc',0,0,0,true);if(free)S.age=3;dirty=true;grid();for(let i=0;i<4;i++)spawn('spear',0,-1.800+i*1.200,4.200);for(let i=0;i<2;i++)spawn('archer',0,-.6+i*1.200,5.400);return S}
function setup(){map=makeMap(S.seed);map.nodes=map.nodes.filter(n=>!S.gone[n.id]);byId=new Map();for(const n of map.nodes)n.node=1;water=new Uint8Array(G*G);for(let c=0;c<G*G;c++)water[c]=map.wet(cx(c),cz(c))?1:0;occ=new Array(G*G).fill(null);soft=new Uint8Array(G*G);F=null}
const newId=()=>S.next++;
function spawn(k,team,x,z){const d=U[k],hp=d.hp*(team?enemyHp():1.250+(S.age>=3?.2:0)),u={id:newId(),k,team,x,z,hp,max:hp,a:R()*7,cd:R(),ph:R()*9,job:null,path:null,hx:x,hz:z};S.units.push(u);return u}
const enemyHp=()=>1+(S.raidOn?.n||1)*.045;
function addB(k,x,z,a,done){const d=B[k],b={id:newId(),k,x,z,a,hp:done?d.hp:d.hp*.1,max:d.hp,prog:done?1:0,q:[],cd:0};S.blds.push(b);dirty=true;return b}
/* ---------- which cells are blocked ---------- */
function inRect(b,x,z,p=0){const w=B[b.k].w/2+p,c=Math.cos(b.a),s=Math.sin(b.a),dx=x-b.x,dz=z-b.z;return Math.abs(dx*c-dz*s)<w&&Math.abs(dx*s+dz*c)<w}
function segD(w,x,z){const dx=w.x2-w.x1,dz=w.z2-w.z1,l=dx*dx+dz*dz||1e-6,t=clamp(((x-w.x1)*dx+(z-w.z1)*dz)/l,0,1);return hyp(x-w.x1-dx*t,z-w.z1-dz*t)}
function each(x0,z0,x1,z1,f){for(let j=ci(z0);j<=ci(z1);j++)for(let i=ci(x0);i<=ci(x1);i++)f(j*G+i,(i+.5)*CELL-H,(j+.5)*CELL-H)}
function grid(){dirty=false;occ.fill(null);soft.fill(0);for(const n of map.nodes)occ[cell(n.x,n.z)]=n;
  for(const b of S.blds)if(b.prog>=1&&!B[b.k].flat){const r=B[b.k].w*.75;each(b.x-r,b.z-r,b.x+r,b.z+r,(c,x,z)=>{if(inRect(b,x,z,.08))occ[c]=b})}
  for(const g of[false,true])for(const w of S.walls)if(w.prog>=1&&!!w.gate==g)each(Math.min(w.x1,w.x2)-.7,Math.min(w.z1,w.z2)-.7,Math.max(w.x1,w.x2)+.7,Math.max(w.z1,w.z2)+.7,(c,x,z)=>{if(segD(w,x,z)<(g?.6:.52))occ[c]=w});
  for(const p of S.soft)for(let i=1;i<p.p.length;i++){const[a,b]=[p.p[i-1],p.p[i]],w={x1:a[0],z1:a[1],x2:b[0],z2:b[1]};each(Math.min(a[0],b[0])-1,Math.min(a[1],b[1])-1,Math.max(a[0],b[0])+1,Math.max(a[1],b[1])+1,(c,x,z)=>{if(segD(w,x,z)<.7)soft[c]=p.k=='ditch'?1:2})}
  for(const u of S.units)if(!open(cell(u.x,u.z),u.team)){const c=nearOpen(cell(u.x,u.z),u.team);u.x=cx(c);u.z=cz(c);u.path=null}
  F=null}
const open=(c,team)=>{if(water[c])return false;const o=occ[c];return !o||!!o.gate&&!team};
function nearOpen(c,team){const x=c%G,y=c/G|0;for(let r=1;r<14;r++){let b=-1,bd=1e9;for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){if(Math.max(Math.abs(i),Math.abs(j))!=r)continue;const X=x+i,Y=y+j;if(X<0||Y<0||X>=G||Y>=G)continue;if(open(Y*G+X,team)&&i*i+j*j<bd){bd=i*i+j*j;b=Y*G+X}}if(b>=0)return b}return c}
/* ---------- pathfinding ---------- */
const gs=new Float64Array(G*G),from=new Int32Array(G*G),mark=new Int32Array(G*G);let gen=0;const hv=new Float64Array(G*G*4),hc=new Int32Array(G*G*4);let hn=0;
function hup(v,c){let i=hn++;while(i){const p=(i-1)>>1;if(hv[p]<=v)break;hv[i]=hv[p];hc[i]=hc[p];i=p}hv[i]=v;hc[i]=c}
function hpop(){const r=hc[0],v=hv[--hn],c=hc[hn];let i=0;for(;;){let l=i*2+1;if(l>=hn)break;if(l+1<hn&&hv[l+1]<hv[l])l++;if(hv[l]>=v)break;hv[i]=hv[l];hc[i]=hc[l];i=l}hv[i]=v;hc[i]=c;return r}
const DX=[1,-1,0,0,1,1,-1,-1],DY=[0,0,1,-1,1,-1,1,-1];
/* walk from (x,z) to a point, or to the edge of an entity. Falls back to the closest reachable spot */
function route(x,z,tx,tz,team,ent){const s=cell(x,z),t=cell(tx,tz),tX=t%G,tY=t/G|0;gen++;hn=0;gs[s]=0;from[s]=-1;mark[s]=gen;const h=c=>{const a=Math.abs(c%G-tX),b=Math.abs((c/G|0)-tY);return Math.max(a,b)+.414*Math.min(a,b)};hup(h(s),s);let best=s,bh=h(s),n=0,end=-1;const shut=new Set();
  while(hn&&n++<7000){const c=hpop();if(shut.has(c))continue;shut.add(c);const q=h(c);if(q<bh){bh=q;best=c}if(c==t&&!ent){end=c;break}const X=c%G,Y=c/G|0;if(ent){let hit=false;for(let k=0;k<8;k++){const i=X+DX[k],j=Y+DY[k];if(i>=0&&j>=0&&i<G&&j<G&&occ[j*G+i]===ent)hit=true}if(hit||B[ent.k]&&inRect(ent,cx(c),cz(c),.5)||ent.x1!=null&&segD(ent,cx(c),cz(c))<1.050){end=c;break}}
    for(let k=0;k<8;k++){const i=X+DX[k],j=Y+DY[k];if(i<0||j<0||i>=G||j>=G)continue;const m=j*G+i;if(!open(m,team))continue;if(k>3&&(!open(Y*G+i,team)||!open(j*G+X,team)))continue;const v=gs[c]+(k>3?1.414:1)*(team?1:soft[m]==2?.72:1);if(mark[m]!=gen||v<gs[m]){mark[m]=gen;gs[m]=v;from[m]=c;hup(v+h(m),m)}}}
  let c=end<0?best:end;const p=[];while(c!=s&&c>=0){p.push(c);c=from[c]}p.reverse();const o=p.map(c=>[cx(c),cz(c)]);if(end>=0&&!ent&&o.length)o[o.length-1]=[tx,tz];o.ok=end>=0;return o}
function clear(x,z,x2,z2,team){const d=hyp(x2-x,z2-z),n=Math.ceil(d/.3);for(let i=1;i<=n;i++)if(!open(cell(x+(x2-x)*i/n,z+(z2-z)*i/n),team))return false;return true}
/* attackers share one map of the quickest way in, where breaking through costs time */
function field(){const d=new Float64Array(G*G).fill(1e9);hn=0;const tc=S.blds.find(b=>b.k=='tc');if(!tc)return d;for(let c=0;c<G*G;c++)if(occ[c]===tc){d[c]=0;hup(0,c)}
  const ent=c=>{if(water[c])return 1e9;const o=occ[c];if(!o)return soft[c]==1?2.400:1;if(o.node)return 1e9;if(o===tc)return 0;return 3+o.hp/95};
  while(hn){const v=hv[0],c=hpop();if(v>d[c])continue;const X=c%G,Y=c/G|0,e=ent(c);if(e>=1e9)continue;for(let k=0;k<8;k++){const i=X+DX[k],j=Y+DY[k];if(i<0||j<0||i>=G||j>=G)continue;const m=j*G+i;if(k>3&&(occ[Y*G+i]||occ[j*G+X]))continue;const w=v+e*(k>3?1.414:1);if(w<d[m]-1e-9&&!water[m]&&!occ[m]?.node){d[m]=w;hup(w,m)}}}return d}

/* ================= Orders ================= */
const pop=()=>S.units.filter(u=>!u.team).length+S.blds.reduce((a,b)=>a+b.q.filter(q=>U[q.k]).length,0),cap=()=>Math.min(POPMAX,S.blds.reduce((a,b)=>a+(b.prog>=1?B[b.k].pop||0:0),0));
const can=c=>S.free||S.gold>=(c||0),pay=c=>{if(!S.free)S.gold-=c};
const nearest=(l,x,z,max=1e9)=>{let b=null,bd=max;for(const o of l){const d=hyp(o.x-x,o.z-z);if(d<bd){bd=d;b=o}}return b};
const mid=w=>w.x1!=null?[(w.x1+w.x2)/2,(w.z1+w.z2)/2]:[w.x,w.z];
function move(us,x,z){const n=us.length;us.forEach((u,i)=>{const r=.75*Math.sqrt(i),a=i*2.400;let X=clamp(x+Math.cos(a)*r,-H+1,H-1),Z=clamp(z+Math.sin(a)*r,-H+1,H-1);if(!open(cell(X,Z),0)){const c=nearOpen(cell(X,Z),0);X=cx(c);Z=cz(c)}u.job={t:'move',x:X,z:Z};u.tgt=null;u.path=null;u.want=1;})}
function attack(us,t){for(const u of us){u.job={t:'attack',e:t};u.tgt=t;u.path=null;u.want=1}}
/* free placement: any spot and any angle, as long as nothing is in the way */
function fits(k,x,z,a){const b={k,x,z,a},w=B[k].w/2;if(Math.max(Math.abs(x),Math.abs(z))>H-w-1)return false;let ok=true;const r=w*1.500+.3;each(x-r,z-r,x+r,z+r,(c,X,Z)=>{if(ok&&inRect(b,X,Z,.15)&&(water[c]||occ[c]))ok=false});if(ok)for(const o of S.blds)if(hyp(o.x-x,o.z-z)<(B[o.k].w+B[k].w)*.75){for(let i=-2;i<=2&&ok;i++)for(let j=-2;j<=2;j++){const c=Math.cos(a),s=Math.sin(a),p=i*w*.5,q=j*w*.5;if(inRect(o,x+p*c+q*s,z-p*s+q*c,.1))ok=false}}if(ok)for(const o of S.walls)if(inRect(b,...mid(o),.3))ok=false;return ok}
function placeB(k,x,z,a){if(!can(B[k].c)||!fits(k,x,z,a))return null;pay(B[k].c);return addB(k,x,z,a,false)}
/* turn a raw finger stroke into evenly sized wall pieces that follow the curve */
function trace(raw,k,len=1.500){if(raw.length<2)return[];let p=raw.map(q=>[...q]);const ends=[];if(!L[k].soft)for(const w of S.walls)ends.push([w.x1,w.z1],[w.x2,w.z2]);const snap=q=>{let b=null,bd=1.400;for(const e of ends){const d=hyp(e[0]-q[0],e[1]-q[1]);if(d<bd){bd=d;b=e}}return b};
  const s0=snap(p[0]),s1=snap(p[p.length-1]);if(s0)p[0]=[...s0];if(s1)p[p.length-1]=[...s1];let tot=0;for(let i=1;i<p.length;i++)tot+=hyp(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);if(tot>6&&!s1&&hyp(p[0][0]-p[p.length-1][0],p[0][1]-p[p.length-1][1])<2)p.push([...p[0]]);
  for(let r=0;r<3;r++){const q=[p[0]];for(let i=1;i<p.length-1;i++)q.push([(p[i-1][0]+p[i][0]*2+p[i+1][0])/4,(p[i-1][1]+p[i][1]*2+p[i+1][1])/4]);q.push(p[p.length-1]);p=q}
  tot=0;for(let i=1;i<p.length;i++)tot+=hyp(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);if(tot<.8)return[];const n=Math.max(1,Math.round(tot/len)),st=tot/n,o=[p[0]];let acc=0;for(let i=1;i<p.length;i++){let a=p[i-1];const b=p[i];let d=hyp(b[0]-a[0],b[1]-a[1]);while(acc+d>=st-1e-6&&o.length<n){const t=(st-acc)/d;a=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];o.push(a);d=hyp(b[0]-a[0],b[1]-a[1]);acc=0}acc+=d}o.push(p[p.length-1]);
  const c=[];for(let i=1;i<o.length;i++){const w={k,x1:o[i-1][0],z1:o[i-1][1],x2:o[i][0],z2:o[i][1]};w.len=hyp(w.x2-w.x1,w.z2-w.z1);const[x,z]=mid(w);w.bad=Math.max(Math.abs(x),Math.abs(z))>H-.8;for(let t=0;t<=4;t++){const g=cell(w.x1+(w.x2-w.x1)*t/4,w.z1+(w.z2-w.z1)*t/4);if(water[g]||occ[g]&&!occ[g].x1)w.bad=true}if(!w.bad&&!L[k].soft)for(const e of S.walls)if(hyp(mid(e)[0]-x,mid(e)[1]-z)<.7)w.bad=true;if(!w.bad)for(const b of S.blds)if(inRect(b,x,z,.3))w.bad=true;c.push(w)}return c}
const wallCost=ws=>Math.ceil(ws.reduce((a,w)=>a+(w.bad?0:L[w.k].c*w.len),0));
/* keep as much of the stroke as you can afford */
function afford(ws){const o=[];let left=S.free?1e9:S.gold;for(const w of ws){if(w.bad)continue;const c=L[w.k].c*w.len;if(left<c)break;left-=c;o.push(w)}return o}
function placeWalls(ws){const ok=afford(ws);if(!ok.length)return null;pay(Math.min(S.gold,wallCost(ok)));const k=ok[0].k;if(L[k].soft){let run=null;const made=[];for(const w of ws){if(!ok.includes(w)){run=null;continue}if(!run){run={k,p:[[w.x1,w.z1]]};S.soft.push(run);made.push(run)}run.p.push([w.x2,w.z2])}dirty=true;return made}
  const nw=ok.map((w,i)=>({id:newId(),k,x1:w.x1,z1:w.z1,x2:w.x2,z2:w.z2,hp:L[k].hp*.1,max:L[k].hp,prog:0,wait:i*.05}));S.walls.push(...nw);dirty=true;return nw}
function gate(w){if(!w||w.gate||!can(GATEC[w.k]))return false;pay(GATEC[w.k]);w.gate=1;dirty=true;return true}
function raze(o){const back=c=>{if(!S.free)S.gold+=Math.floor(c*(S.raidOn?.5:1)*(o.hp!=null&&o.max?Math.max(.3,o.prog<1?1:o.hp/o.max):1))};if(o.x1!=null){S.walls=S.walls.filter(w=>w!=o);back(L[o.k].c*hyp(o.x2-o.x1,o.z2-o.z1)+(o.gate?GATEC[o.k]:0))}else if(B[o.k]){if(o.k=='tc')return false;S.blds=S.blds.filter(b=>b!=o);back(B[o.k].c)}else if(o.p){S.soft=S.soft.filter(p=>p!=o)}else{S.units=S.units.filter(u=>u!=o);if(S.quick)back(U[o.k].c||0)}o.dead=1;dirty=true;return true}
function train(b,k){const d=U[k];if(S.age<d.age||!can(d.c)||b.q.length>=6)return'no';if(pop()>=cap())return'pop';pay(d.c);b.q.push({k,t:d.t,T:d.t});return'ok'}
function advance(b){const n=S.age+1;if(n>3||!can(AGECOST[n])||b.q.some(q=>q.k=='age'))return false;pay(AGECOST[n]);b.q.push({k:'age',t:AGETIME[n],T:AGETIME[n]});return true}
function learn(b,k){const l=S.tech[k];if(l>=S.age||l>=3||!can(techCost(l))||b.q.some(q=>q.k==k))return false;pay(techCost(l));b.q.push({k,t:22,T:22});return true}
/* between raids everything you built mends itself; what was destroyed can be bought back */
function rebuildCost(){return Math.ceil((S.ruins||[]).reduce((a,o)=>a+(o.x1!=null?L[o.k].c*hyp(o.x2-o.x1,o.z2-o.z1):B[o.k].c)*.5,0))}
function rebuild(){const l=S.ruins||[],c=rebuildCost();if(!l.length||!can(c))return false;pay(c);l.forEach((o,i)=>{const q={...o,id:newId(),hp:o.max*.1,prog:0,dead:0,hit:0,q:[],wait:i*.05};if(o.x1!=null)S.walls.push(q);else if(fits(o.k,o.x,o.z,o.a))S.blds.push(q)});S.ruins=[];dirty=true;return true}

/* ================= Raids ================= */
function army(n){const r=rng(n*31+5),ks=Object.keys(ENEMY).filter(k=>ENEMY[k].from<=n),o={};let p=raidPts(n),g=0;const pick=ks.filter(()=>r()<.7);if(pick.length<2)pick.push('spear',ks[ks.length-1]);while(p>=1&&g++<500){const k=pick[r()*pick.length|0],c=ENEMY[k].p;if((k=='ram'||k=='treb'||k=='mang')&&(o[k]||0)*c>raidPts(n)*.25){if(r()<.3)p-=.3;continue}if(c<=p+.4){o[k]=(o[k]||0)+1;p-=c}else if(r()<.1){o.spear=(o.spear||0)+1;p--}}return o}
function startRaid(ar,test){const sides=test?.sides||(()=>{const s=[0,1,2,3].sort(()=>R()-.5);return s.slice(0,S.raid<4?1:S.raid<9?2:3)})(),q=[];for(const k in ENEMY)for(let i=0;i<(ar[k]||0);i++)q.push(k);for(let i=q.length-1;i>0;i--){const j=R()*(i+1)|0;[q[i],q[j]]=[q[j],q[i]]}q.sort((a,b)=>(U[a].sie?1:0)-(U[b].sie?1:0));const sp=Math.min(20,4+q.length*.45),spot=sides.map(()=>rnd(-.62,.62)*H);
  S.raidOn={test:!!test,n:test?Math.max(1,S.raid):S.raid,t:0,total:q.length,dead:0,q:q.map((k,i)=>({k,at:.5+i/q.length*sp,side:i%sides.length})),sides,spot,lost:{u:0,b:0,w:0},gold:0,src:{},first:null};S.ruins=[];dirty=true}
/* ---------- battles between players ---------- */
const STEP=1/60,LIMIT=150;
const WAR={spear:10,archer:15,sword:17,scout:18,knight:36,ram:55,mang:75,treb:110};
function battle(b){dice=rng(b.seed%2147483000+1);for(let i=0;i<5;i++)dice();const d=JSON.parse(b.base);if(!sane(d)||!unpack(d)){dice=null;return false}S.raid=b.level;S.free=false;for(const o of[...S.blds,...S.walls]){o.prog=1;o.hp=o.max}for(const u of S.units)u.hp=u.max;for(const o of S.blds)o.q=[];fieldT=0;gen=0;mark.fill(0);ev=[];grid();startRaid(b.army,{sides:b.sides});S.raidOn.limit=LIMIT;return true}
const outcome=r=>({won:r.won,t:M0.round(r.t*10)/10,keep:M0.round(r.keep*100)/100,dead:r.dead,total:r.total});
/* the whole battle at once, without drawing it */
function resolve(b){if(!battle(b))return null;const r=S.raidOn;let n=0;while(S.raidOn&&n++<20000){tick(STEP);ev=[]}return outcome(r)}
async function resolveSoon(b){if(!battle(b))return null;const r=S.raidOn;let n=0;while(S.raidOn&&n<20000){for(let i=0;i<240&&S.raidOn;i++,n++){tick(STEP);ev=[]}await new Promise(f=>setTimeout(f,0))}return outcome(r)}
function endRaid(won){const r=S.raidOn;dice=null;r.keep=Math.max(0,(S.blds.find(b=>b.k=='tc')?.hp||0)/B.tc.hp);S.raidOn=null;S.units=S.units.filter(u=>!u.team);S.shots=[];r.won=won;if(won&&!r.test){S.best=Math.max(S.best,r.n);S.raid=r.n+1}say('end',r)}

/* ================= Every tick ================= */
const credit=(src,d,kill)=>{const r=S.raidOn;if(!r||!src)return;const n=src.k,o=r.src[n]||(r.src[n]={d:0,k:0});o.d+=d;if(kill)o.k++};
function hurt(t,d,src,pierce){if(t.dead)return;if(t.team!=null){const u=U[t.k],ar=(pierce?u.parm||0:u.arm||0)+(!t.team?S.tech.armor:0);d=Math.max(1,d*.3,d-ar)}const r=Math.min(t.hp,d);t.hp-=d;t.hit=.14;if(t.team)credit(src,r,t.hp<=0);
  if(t.hp>0)return;t.dead=1;const rd=S.raidOn;if(t.team!=null){S.units=S.units.filter(u=>u!=t);say('die',t);if(rd){if(t.team){rd.dead++;if(!rd.test){const v=pays(t.k);rd.gold+=v;if(!S.free)S.gold+=v;say('gold',t.x,t.z,v)}}else rd.lost.u++}}else if(t.x1!=null){S.walls=S.walls.filter(w=>w!=t);dirty=true;say('fall',t);if(rd){S.ruins.push(t);rd.lost.w++;rd.first=rd.first||{k:t.gate?'gate':L[t.k].n.toLowerCase(),p:mid(t),t:rd.t}}}else{S.blds=S.blds.filter(b=>b!=t);dirty=true;say('fall',t);if(rd){if(t.k!='tc')S.ruins.push(t);rd.lost.b++;rd.first=rd.first||{k:B[t.k].n.toLowerCase(),p:mid(t),t:rd.t}}}}
function reach(u,t){if(t.team!=null)return hyp(t.x-u.x,t.z-u.z)-U[t.k].r-U[u.k].r;if(t.x1!=null)return segD(t,u.x,u.z)-.3-U[u.k].r;const w=B[t.k].w/2,c=Math.cos(t.a),s=Math.sin(t.a),dx=u.x-t.x,dz=u.z-t.z,p=Math.max(0,Math.abs(dx*c-dz*s)-w),q=Math.max(0,Math.abs(dx*s+dz*c)-w);return hyp(p,q)-U[u.k].r}
const face=(u,x,z,dt)=>{const a=Math.atan2(x-u.x,z-u.z);u.a+=Math.atan2(Math.sin(a-u.a),Math.cos(a-u.a))*Math.min(1,dt*10)};
function strike(u,t,dt){const d=U[u.k];const[x,z]=mid(t);face(u,x,z,dt);u.act='hit';if(u.cd>0)return;u.cd=d.every*rnd(.93,1.070);u.sw=.25;let a=d.atk+(!u.team?(d.rng&&!d.splash?S.tech.arrow*2:S.tech.weapon*2)*(d.splash?0:1):0)+(u.team&&!d.sie?Math.floor((S.raidOn?.n||1)/5):0);const bl=t.team==null;
  if(bl)a*=d.bld??.5;else if(d.bonus&&U[t.k].cav)a*=d.bonus.cav;
  if(d.rng){const q=hyp(x-u.x,z-u.z);S.shots.push({k:d.splash?'rock':'arrow',x0:u.x,z0:u.z,y0:d.splash?1.300:.9,t:0,T:q/(d.splash?8:15)+(d.splash?.45:0),e:t,tx:x,tz:z,d:a,src:u,team:u.team,sp:d.splash,bld:d.bld});say('snd',d.splash?'fling':'arrow')}else{hurt(t,a,u);say('hit',t,u)}}
function follow(u,dt,sp){if(u.want&&!u.path){u.want=0}const p=u.path;if(!p||!p.length){u.path=null;return true}
  for(let k=Math.min(5,p.length-1);k>0;k--)if(clear(u.x,u.z,p[k][0],p[k][1],u.team)){p.splice(0,k);break}
  const[x,z]=p[0],q=hyp(x-u.x,z-u.z),c=cell(u.x,u.z),v=Math.min(q,sp*(soft[c]==2&&!u.team?1.400:soft[c]==1?(u.team?.42:.8):1)*dt);u.act='walk';face(u,x,z,dt);if(q<.12){p.shift();if(!p.length)u.path=null;return !u.path}
  const nx=u.x+(x-u.x)/q*v,nz=u.z+(z-u.z)/q*v;if(open(cell(nx,nz),u.team)||!open(c,u.team)){u.x=nx;u.z=nz}else{u.path=null;u.stuck=(u.stuck||0)+1}return false}
let budget=0;
function go(u,x,z,ent){if(u.path||budget<=0)return!!u.path;budget--;u.path=route(u.x,u.z,x,z,u.team,ent);return u.path.length>0}
function soldier(u,dt){const d=U[u.k];u.act='idle';const j=u.job;if(u.tgt?.dead)u.tgt=null;if(j?.t=='attack'&&j.e.dead)u.job=null;
  if(j?.t=='move'){if(u.want){u.want=0;u.path=null;if(!go(u,j.x,j.z)&&budget<=0)u.want=1}if(u.path)follow(u,dt,d.v);else if(!u.want){u.job=null;u.hx=u.x;u.hz=u.z}return}
  if(!u.tgt&&(u.look=(u.look||R()*.4)-dt)<0){u.look=.35;u.tgt=nearest(S.units.filter(e=>e.team),u.x,u.z,(d.rng||0)+6.500)||nearest(S.units.filter(e=>e.team&&e.act=='hit'),u.x,u.z,(d.rng||0)+10.500);if(!u.tgt&&!d.rng&&S.raidOn?.limit)u.tgt=nearest(S.units.filter(e=>e.team&&(e.k=='treb'||e.k=='mang')&&e.act=='hit'),u.x,u.z,34);if(u.tgt&&u.hx==null){u.hx=u.x;u.hz=u.z}}
  if(u.tgt){const q=reach(u,u.tgt),rg=d.rng||.35;if(q<=rg&&q>=(d.min||-9)){u.path=null;strike(u,u.tgt,dt)}else if(q<(d.min||-9)){u.tgt=null}else{if(!u.path||(u.rp=(u.rp||0)-dt)<0){u.path=null;u.rp=.7;const[x,z]=mid(u.tgt);go(u,x,z,u.tgt.team!=null?null:u.tgt)}if(u.path)follow(u,dt,d.v);if(j?.t!='attack'&&u.hx!=null&&hyp(u.x-u.hx,u.z-u.hz)>(S.raidOn?.limit&&u.tgt&&U[u.tgt.k]?.sie?40:11)){u.tgt=null;u.job={t:'move',x:u.hx,z:u.hz};u.want=1}}}
  else if(u.hx!=null&&hyp(u.x-u.hx,u.z-u.hz)>1.500){u.job={t:'move',x:u.hx,z:u.hz};u.want=1}}
function raider(u,dt){const d=U[u.k];u.act='idle';if(u.tgt?.dead)u.tgt=null;
  if((u.look=(u.look||0)-dt)<0){u.look=.4+R()*.2;if(u.k=='ram')u.tgt=null;else if(u.k=='treb'||u.k=='mang'){const t=[...S.blds.filter(b=>b.prog>=1&&!B[b.k].flat)];let b=null,bd=d.rng;for(const o of t){const q=reach(u,o)-(B[o.k].atk?3:0);if(q<bd&&reach(u,o)>d.min){bd=q;b=o}}if(!b&&u.k=='mang')b=nearest(S.units.filter(e=>!e.team),u.x,u.z,d.rng);u.tgt=b}
    else{const e=nearest(S.units.filter(e=>!e.team),u.x,u.z,d.rng?d.rng+1:4.500);u.tgt=e&&(d.rng||clear(u.x,u.z,e.x,e.z,1))?e:u.tgt?.team!=null?null:u.tgt}}
  if(u.tgt){const q=reach(u,u.tgt);if(q<=(d.rng||.35)){strike(u,u.tgt,dt);return}if(u.tgt.team!=null&&clear(u.x,u.z,u.tgt.x,u.tgt.z,1)){const[x,z]=[u.tgt.x,u.tgt.z],e=hyp(x-u.x,z-u.z);face(u,x,z,dt);u.act='walk';const s=d.v*dt*(soft[cell(u.x,u.z)]==1?.42:1);u.x+=(x-u.x)/e*s;u.z+=(z-u.z)/e*s;return}u.tgt=null}
  if(!F)return;const c=cell(u.x,u.z),X=c%G,Y=c/G|0;let b=-1,bv=1e9;for(let k=0;k<8;k++){const i=X+DX[k],j=Y+DY[k];if(i<0||j<0||i>=G||j>=G)continue;const m=j*G+i;if(k>3&&(occ[Y*G+i]||occ[j*G+X]||occ[m]))continue;if(water[m]||occ[m]?.node)continue;const o=occ[m],v=F[m]+(k>3?.414:0)+(o&&o.k!='tc'?3+o.hp/95:0);if(v<bv){bv=v;b=m}}
  if(b<0){const n=nearOpen(c,1);u.x+=(cx(n)-u.x)*dt;u.z+=(cz(n)-u.z)*dt;return}const o=occ[b];if(o){if(reach(u,o)<.55||hyp(cx(b)-u.x,cz(b)-u.z)<.9){strike(u,o,dt);if(d.rng&&reach(u,o)<d.rng)u.tgt=o}else{const e=hyp(cx(b)-u.x,cz(b)-u.z);face(u,cx(b),cz(b),dt);u.act='walk';u.x+=(cx(b)-u.x)/e*d.v*dt;u.z+=(cz(b)-u.z)/e*d.v*dt}return}
  let x=cx(b),z=cz(b);/* look two cells ahead for smoother marching */{const X2=b%G,Y2=b/G|0;let n=b,nv=F[b];for(let k=0;k<8;k++){const i=X2+DX[k],j=Y2+DY[k];if(i<0||j<0||i>=G||j>=G)continue;const m=j*G+i;if(!occ[m]&&!water[m]&&F[m]<nv&&!(k>3&&(occ[Y2*G+i]||occ[j*G+X2]))){nv=F[m];n=m}}if(clear(u.x,u.z,cx(n),cz(n),1)){x=cx(n);z=cz(n)}}
  const e=hyp(x-u.x,z-u.z)||1;face(u,x,z,dt);u.act='walk';const s=Math.min(e,d.v*dt*(soft[c]==1?.42:1));u.x+=(x-u.x)/e*s;u.z+=(z-u.z)/e*s}
function shooter(b,dt){const d=B[b.k];if(!d.atk||b.prog<1)return;b.cd-=dt;if(b.cd>0)return;const t=S.units.filter(u=>u.team&&hyp(u.x-b.x,u.z-b.z)<d.rng+d.w/2).sort((p,q)=>hyp(p.x-b.x,p.z-b.z)-hyp(q.x-b.x,q.z-b.z));if(!t.length){b.cd=.25;return}b.cd=d.every;let n=d.arrows+(S.age>=3?1:0);if(b.k=='tc')n+=S.age;for(let i=0;i<n;i++){const e=t[i%Math.min(t.length,3)],q=hyp(e.x-b.x,e.z-b.z);S.shots.push({k:'arrow',x0:b.x+rnd(-.5,.5)*d.w*.5,z0:b.z+rnd(-.5,.5)*d.w*.5,y0:b.k=='castle'?4:b.k=='tower'?3.200:2.600,t:-i*.07,T:q/15,e,tx:e.x,tz:e.z,d:d.atk+S.tech.arrow*2,src:b,team:0})}say('snd','arrow')}
function works(b,dt){if(b.prog<1||!b.q.length)return;const q=b.q[0];if(S.free||S.quick)q.t=Math.min(q.t,.5);q.t-=dt;if(q.t>0)return;
  if(U[q.k]){const r=B[b.k].w/2+.8,a=R()*7;let c=cell(b.x+Math.cos(a)*r*1.100,b.z+Math.sin(a)*r*1.100);if(!open(c,0))c=nearOpen(c,0);const u=spawn(q.k,0,cx(c),cz(c));u.hx=u.x;u.hz=u.z;if(b.rally)move([u],b.rally.x+rnd(-1.500,1.500),b.rally.z+rnd(-1.500,1.500));say('born',u)}
  else if(q.k=='age'){S.age++;say('age',S.age)}else{S.tech[q.k]++;say('tech',q.k)}b.q.shift()}
/* things build themselves, and mend when nobody is attacking */
function rise(o,T,dt,rd){if(o.prog<1){if((o.wait=(o.wait||0)-dt)>0)return;if(!o.seen){o.seen=1;say('snd','hammer')}o.prog=Math.min(1,o.prog+dt/T*(S.free?2:S.quick?4:1));o.hp=Math.min(o.max,o.hp+o.max*dt/T*.95*(S.free?2:S.quick?4:1));if(o.prog>=1){dirty=true;say('done',o)}}else if(!rd&&o.hp<o.max)o.hp=Math.min(o.max,o.hp+o.max*dt/9)}
function tick(dt){S.t+=dt;budget=7;if(dirty)grid();const rd=S.raidOn;
  if(rd){rd.t+=dt;while(rd.q.length&&rd.q[0].at<=rd.t){const q=rd.q.shift(),s=rd.sides[q.side],w=clamp(rd.spot[q.side]+rnd(-5,5),-H+2,H-2),m=H-1,[x,z]=[[w,-m],[m,w],[w,m],[-m,w]][s];let c=cell(x,z);if(!open(c,1))c=nearOpen(c,1);spawn(q.k,1,cx(c),cz(c))}if((fieldT-=dt)<0||!F){if(!F||fieldT<-1){F=field();fieldT=.5}}}
  for(const o of S.walls)rise(o,L[o.k].t,dt,rd);for(const o of S.blds)rise(o,B[o.k].t||5,dt,rd);
  for(const u of[...S.units]){if(u.dead)continue;u.cd-=dt;u.hit=(u.hit||0)-dt;u.sw=(u.sw||0)-dt;if(u.team)raider(u,dt);else soldier(u,dt);if(!u.team&&u.hp<u.max&&!rd)u.hp=Math.min(u.max,u.hp+dt*9)}
  const A=S.units;for(let i=0;i<A.length;i++){const a=A[i];for(let j=i+1;j<A.length;j++){const b=A[j];const dx=a.x-b.x,dz=a.z-b.z,m=(U[a.k].r+U[b.k].r)*.95;if(dx>m||dx<-m||dz>m||dz<-m)continue;const q=hyp(dx,dz)||.01;if(q<m){const w=(m-q)*.16,X=dx/q*w,Z=dz/q*w,wa=1,wb=1;if(open(cell(a.x+X*wa,a.z+Z*wa),a.team)){a.x+=X*wa;a.z+=Z*wa}if(open(cell(b.x-X*wb,b.z-Z*wb),b.team)){b.x-=X*wb;b.z-=Z*wb}}}}
  for(const b of[...S.blds]){b.hit=(b.hit||0)-dt;works(b,dt);if(rd)shooter(b,dt)}for(const w of S.walls)w.hit=(w.hit||0)-dt;
  for(const s of S.shots){s.t+=dt;if(s.e&&!s.e.dead&&!s.sp&&s.e.team!=null){s.tx=s.e.x;s.tz=s.e.z}if(s.t>=s.T){s.done=1;if(s.sp){say('thud',s.tx,s.tz);if(s.e&&s.e.team==null&&!s.e.dead)hurt(s.e,s.d,s.src);const base=s.d/(s.e?.team==null?(s.bld||1):1);for(const u of[...S.units])if(u.team!=s.team){const q=hyp(u.x-s.tx,u.z-s.tz);if(q<s.sp+U[u.k].r)hurt(u,base*(1-.5*q/(s.sp+.5)),s.src)}}else if(s.e&&!s.e.dead)hurt(s.e,s.d,s.src,true)}}S.shots=S.shots.filter(s=>!s.done);
  if(rd){if(!S.blds.some(b=>b.k=='tc'))endRaid(false);else if(!rd.q.length&&!S.units.some(u=>u.team)||rd.limit&&rd.t>=rd.limit)endRaid(true)}}

/* finish everything that is still going up or being trained, for a base that is being locked in */
function finish(){let n=0;while(n++<6000&&(S.walls.some(o=>o.prog<1)||S.blds.some(b=>b.prog<1||b.q.length)||n<80||S.units.some(u=>u.job)&&n<1500))tick(.05);for(const o of[...S.blds,...S.walls,...S.units])o.hp=o.max;ev=[]}
function forMatch(gold,age){fresh(1,false);S.gold=gold;S.age=age;S.raid=3;return S}
/* is this a base that the game itself could have made? Bases arrive from other people's phones */
function sane(d){const n=(v,m=1e5)=>typeof v=='number'&&isFinite(v)&&M0.abs(v)<=m,at=(...v)=>v.every(x=>n(x,H)),has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);try{return d.v==2&&n(d.seed,1e12)&&[0,1,2,3].includes(d.age)&&['weapon','armor','arrow'].every(k=>[0,1,2,3].includes(d.tech[k]))&&Object.keys(d.tech).every(k=>has(TECH,k))&&Array.isArray(d.soft)&&d.soft.length<300&&d.soft.every(p=>has(L,p.k)&&p.p.length<400&&p.p.every(q=>at(q[0],q[1])))&&d.units.length<=150&&d.units.every(u=>n(u[0])&&has(U,u[1])&&U[u[1]].c&&at(u[2],u[3])&&n(u[5],U[u[1]].hp*2))&&d.blds.length<=200&&d.blds.filter(b=>b[1]=='tc').length==1&&d.blds.every(b=>n(b[0])&&has(B,b[1])&&at(b[2],b[3])&&n(b[4]))&&d.walls.length<=900&&d.walls.every(w=>n(w[0])&&has(L,w[1])&&!L[w[1]].soft&&at(w[2],w[3],w[4],w[5]))}catch{return false}}
/* ================= Save and load ================= */
function pack(){const r=v=>Math.round(v*100)/100;
  return{v:2,seed:S.seed,free:S.free,t:r(S.t),age:S.age,gold:Math.round(S.gold),gone:{...S.gone},tech:{...S.tech},raid:S.raid,best:S.best,next:S.next,soft:S.soft.map(p=>({k:p.k,p:p.p.map(q=>q.map(r))})),
    units:S.units.filter(u=>!u.team).map(u=>[u.id,u.k,r(u.x),r(u.z),r(u.hp),r(u.max)]),blds:S.blds.map(b=>[b.id,b.k,r(b.x),r(b.z),r(b.a),r(b.hp),r(b.prog),b.q.map(q=>[q.k,r(q.t),q.T]),b.rally?[r(b.rally.x),r(b.rally.z)]:null]),walls:S.walls.map(w=>[w.id,w.k,r(w.x1),r(w.z1),r(w.x2),r(w.z2),r(w.hp),r(w.prog),w.gate?1:0])}}
function unpack(d){if(!d||d.v!=2||!Array.isArray(d.blds)||!d.blds.some(b=>b[1]=='tc'))return false;S={v:1,seed:d.seed,free:!!d.free,t:d.t,age:d.age,gold:d.gold,gone:{...d.gone},tech:{...d.tech},raid:d.raid,best:d.best,next:d.next,soft:d.soft.map(p=>({k:p.k,p:p.p.map(q=>[...q])})),units:[],blds:[],walls:[],shots:[],raidOn:null,ruins:[]};setup();
  S.blds=d.blds.filter(b=>B[b[1]]).map(([id,k,x,z,a,hp,prog,q,ra])=>({id,k,x,z,a,hp,max:B[k].hp,prog,q:q.map(([k,t,T])=>({k,t,T})),cd:0,rally:ra?{x:ra[0],z:ra[1]}:null}));S.walls=d.walls.map(([id,k,x1,z1,x2,z2,hp,prog,g])=>({id,k,x1,z1,x2,z2,hp,max:L[k].hp,prog,gate:g?1:0}));
  for(const[id,k,x,z,hp,max]of d.units)S.units.push({id,k,team:0,x,z,hx:x,hz:z,hp,max,a:R()*7,cd:0,ph:R()*9,job:null,path:null});grid();return true}
return{resolveSoon,sane,STEP,LIMIT,WAR,battle,resolve,outcome,finish,forMatch,get S(){return S},get map(){return map},get ev(){return ev},set ev(v){ev=v},W,H,G,CELL,U,B,L,GATEC,TECH,AGES,AGECOST,techCost,ENEMY,START,pays,fresh,tick,pack,unpack,army,startRaid,endRaid,move,attack,placeB,placeWalls,trace,wallCost,afford,gate,raze,train,advance,learn,rebuild,rebuildCost,fits,can,pop,cap,mid,segD,inRect,nearest,raidPts,hyp,clamp,open,cell,rng,isWet:(x,z,p)=>map.wet(x,z,p)}})();
if(typeof module!='undefined')module.exports=Sim;
