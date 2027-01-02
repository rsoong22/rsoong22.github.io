/* Playing with friends: rooms, locked-in bases, raids and replays. Everyone's phone talks to the same small database. */
{
const DB='https://soundboard-560bb-default-rtdb.firebaseio.com';
const {$,store,PIC,U,snd,note,audio,armyText}=window.town,G=window.town;
const AGE=1,GOLD=2000,MORE=1000,CHEST=r=>Math.min(1400,600+250*(r-1)),budget=r=>GOLD+MORE*(r-1);
const ABC='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',rand=(n,abc=ABC+'abcdefghijkmnpqrstuvwxyz')=>[...crypto.getRandomValues(new Uint32Array(n))].map(v=>abc[v%abc.length]).join('');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),show=i=>{for(const k of['home','room','raid','res','lock','menu','tst','rep'])$(k).hidden=k!=i;if(i)$(i).scrollTop=0},wait=s=>{$('wait').hidden=!s;$('waitp').textContent=s||''};
const cleanCode=s=>String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,5),goodCode=c=>c.length==5&&[...c].every(x=>ABC.includes(x));
let code='',me=null,room=null,es=null,foe=null,building=0,seen=null,pick=null,skipAsk=0;
const round=()=>room?.meta?.round||1,rk=()=>'r'+round(),bases=(r=round())=>room?.bases?.['r'+r]||{},raids=(r=round())=>room?.raids?.['r'+r]||{},nameOf=id=>room?.players?.[id]?.n||'Someone',mine=()=>bases()[me.id];
const players=()=>Object.entries(room?.players||{}).filter(([,p])=>p&&p.n).sort((a,b)=>a[1].t-b[1].t).map(([id])=>id);

/* ---------- the database ---------- */
const STAMP={'.sv':'timestamp'};
async function put(o){/* every change proves who you are with a key that only this phone has */o[`castleunlock/${code}/${me.id}`]={k:me.key,t:STAMP};let r;try{r=await fetch(DB+'/.json?print=silent',{method:'PATCH',body:JSON.stringify(o)})}catch{throw Error('net')}if(!r.ok)throw Error(r.status==401||r.status==403?'no':'net')}
async function get(c){let r;try{r=await fetch(`${DB}/castle/${c}.json`)}catch{throw Error('net')}if(!r.ok)throw Error('net');return r.json()}
const why=e=>e.message=='net'?"Couldn't reach the game. Check your connection and try again.":"That didn't go through. Somebody may have moved on to the next round.";
function graft(path,v,merge){const set=(p,v)=>{const ks=p.split('/').filter(Boolean);if(!ks.length){room=v;return}room=room||{};let o=room;for(const k of ks.slice(0,-1))o=o[k]&&typeof o[k]=='object'?o[k]:o[k]={};const k=ks[ks.length-1];if(v===null)delete o[k];else o[k]=v};if(merge)for(const k in v)set(path+'/'+k,v[k]);else set(path,v)}
function listen(){es?.close();const c=code;es=new EventSource(`${DB}/castle/${c}.json`);const on=merge=>e=>{if(c!=code)return;try{const{path,data}=JSON.parse(e.data);const r=round();graft(path,data,merge);if(!room?.meta)return;if(round()!=r&&!$('room').hidden)note('Round '+round()+' has started.');draw()}catch{}};es.addEventListener('put',on(false));es.addEventListener('patch',on(true))}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&code&&me&&(!es||es.readyState==2))listen()});addEventListener('online',()=>{if(code&&me)listen()});

/* ---------- rooms ---------- */
const recent=()=>store.get('rooms')||[];
function enter(c,who){code=c;me=who;store.set('room_'+c,me);store.set('name',me.name);store.set('rooms',[c,...recent().filter(x=>x!=c)].slice(0,6));if(location.hash!='#'+c)history.replaceState(null,'','#'+c);listen();lobby()}
const herr=s=>{$('herr').textContent=s||'';$('herr').hidden=!s};
function myName(){const n=$('hname').value.replace(/\s+/g,' ').trim().slice(0,16);if(!n){herr('Type your name first, so your friends know whose base it is.');$('hname').focus();return''}return n}
let busy=false;async function once(f,say){if(busy)return;busy=true;herr('');rerr('');try{await f()}catch(e){say(why(e))}busy=false;wait('')}
$('hform').onsubmit=e=>{e.preventDefault();const typed=cleanCode($('jcode').value);if(typed||$('hmake').hidden)join(typed);else create()};$('hnew').onclick=e=>{e.preventDefault();create()};$('hjoin').onclick=()=>join($('jcode').value);
function create(){const n=myName();if(!n)return;audio();once(async()=>{wait('Creating your room…');const who={id:rand(10),key:rand(28),name:n};for(let i=0;;i++){code=rand(5,ABC);me=who;try{await put({[`castle/${code}/meta`]:{made:STAMP,round:1,by:me.id},[`castle/${code}/players/${me.id}`]:{n,t:STAMP},[`castlekeys/${code}/${me.id}`]:me.key});break}catch(e){if(e.message=='net'||i>2){code='';me=null;throw e}}}room=await get(code);enter(code,who)},herr)}
function join(c){c=cleanCode(c);if(!goodCode(c)){herr('Room codes have 5 letters and numbers.');return}const old=store.get('room_'+c),n=old?old.name:myName();if(!n)return;audio();once(async()=>{wait('Joining…');const r=await get(c);if(!r?.meta){herr(`There's no room called ${c}. Check the code.`);return}room=r;if(old&&r.players?.[old.id]){enter(c,old);return}
  if(Object.keys(r.players||{}).length>=10){herr('That room is full. Ten players is the most.');return}const who={id:rand(10),key:rand(28),name:n};code=c;me=who;try{await put({[`castle/${c}/players/${me.id}`]:{n,t:STAMP},[`castlekeys/${c}/${me.id}`]:me.key})}catch(e){code='';me=null;throw e}room.players={...room.players,[me.id]:{n,t:Date.now()}};enter(c,who)},herr)}
function goHome(){es?.close();es=null;code='';me=null;room=null;G.mode='idle';herr('');const c=cleanCode(location.hash.slice(1)),inv=goodCode(c);$('hname').value=store.get('name')||'';$('jcode').value=inv?c:'';$('hmake').hidden=inv;$('hor').textContent=inv?'Join your friend':'Or join one';$('hjoin').className=inv?'go':'alt';const l=recent();$('hrec').hidden=!l.length;$('hlist').innerHTML=l.map(c=>`<button class="alt" data-c="${esc(c)}">${esc(c)}</button>`).join('');show('home');G.ui();if(G.flat)herr("This browser can't show 3D graphics, so you won't see the castle here. Open the link in Safari or Chrome.")}
$('hlist').onclick=e=>{const c=e.target.closest('[data-c]')?.dataset.c;if(c)join(c)};$('hsolo').onclick=()=>{audio();show('');G.solo()};$('mhome').onclick=()=>{history.replaceState(null,'',location.pathname);goHome()};$('rleave').onclick=()=>{history.replaceState(null,'',location.pathname);goHome()};
addEventListener('hashchange',()=>{const c=cleanCode(location.hash.slice(1));if(goodCode(c)&&c!=code){if(store.get('room_'+c))join(c);else goHome()}});

/* ---------- scores ---------- */
const pts=x=>x.w?50+50*x.k:50*x.t/Sim.LIMIT;
function table(r){const b=bases(r),l=Object.values(raids(r)),o=players().map(id=>{const d=l.filter(x=>x.d==id),s=d.length?d.reduce((a,x)=>a+pts(x),0)/d.length:null;return{id,d,s,done:l.filter(x=>x.f==id).length,locked:!!b[id]}});return o.sort((a,b)=>(b.s??-1)-(a.s??-1))}
const finished=r=>{const l=table(r).filter(x=>x.locked);return l.length>1&&l.every(x=>x.done>=l.length-1)};
const best=r=>{const t=table(r);if(t[0]?.s==null)return[];return t.filter(x=>x.s!=null&&Math.round(x.s)==Math.round(t[0].s)).map(x=>x.id)};
const people=a=>a.length<2?a[0]:a.slice(0,-1).join(', ')+' and '+a[a.length-1];

/* ---------- the room ---------- */
const rerr=s=>{$('rerr').textContent=s||'';$('rerr').hidden=!s};
function lobby(){G.mode='idle';foe=null;rerr('');skipAsk=0;show('room');draw();G.ui()}
function draw(){if(!me||!room?.meta)return;const r=round(),t=table(r),my=mine(),locked=t.filter(x=>x.locked),todo=my?locked.filter(x=>x.id!=me.id&&!raids()[me.id+'_'+x.id]):[],late=t.filter(x=>!x.locked),fin=finished(r)&&!late.length,wins={};for(let i=1;i<=r;i++)if(i<r||fin)for(const id of best(i))wins[id]=(wins[id]||0)+1;
  $('rtitle').textContent='Round '+r;$('rcode').textContent=code;const names=l=>people(l.map(x=>x.id==me.id?'you':nameOf(x.id)));let say='',go='';const draft=store.get('draft_'+code);
  if(!my){say=(r==1?`You have ${budget(r).toLocaleString()} gold to build a base.`:`You keep your base and get ${MORE.toLocaleString()} more gold.`)+' Lock it in, then you can raid the others.';go=`<button class="go" data-a="build">${draft?.round==r?'Keep building':r==1?'Build your base':'Improve your base'}</button>`}
  else if(t.length<2)say="Your base is locked in. Invite your friends so they can attack it.";else if(todo.length)say=`Your base is locked in. Now raid ${names(todo)}.`;
  else if(fin){const w=best(r);say=w.length>1?`${people(w.map(id=>id==me.id?'you':nameOf(id))).replace(/^you/,'You')} tie for round ${r}.`:w[0]==me.id?`You win round ${r}. Your base held out best.`:`${nameOf(w[0])} wins round ${r}.`}
  else{const un=locked.filter(x=>x.id!=me.id&&x.done<locked.length-1);say=late.length?`Waiting for ${names(late)} to lock in a base.`:`You're done. Waiting for ${names(un)} to finish raiding.`}
  if(my&&t.length>1&&!todo.length){go+=`<button class="${fin?'go':'alt'}" data-a="next">${skipAsk?'Tap again to move on without them':'Start round '+(r+1)}</button>`}if(my)go+=`<button class="alt" data-a="look" data-i="${esc(me.id)}">See your base</button>`;
  $('rsay').textContent=say;if($('rgo').innerHTML!=go)$('rgo').innerHTML=go;$('rshare').className=t.length<2?'go':'alt';
  $('rppl').innerHTML=t.map(x=>{const held=x.d.filter(d=>d.w).length,st=!x.locked?'Still building':x.d.length?`Held ${held} of ${x.d.length} ${x.d.length==1?'raid':'raids'}`:'Base locked in',w=wins[x.id]?` Won ${wins[x.id]} ${wins[x.id]==1?'round':'rounds'}.`:'',can=todo.some(y=>y.id==x.id);return`<li><b>${esc(nameOf(x.id))}${x.id==me.id?' (you)':''}</b>${can?`<button class="go act" data-a="scout" data-i="${esc(x.id)}">Raid</button>`:x.s!=null?`<div class="sc act" title="Score out of 100">${Math.round(x.s)}</div>`:''}<span>${st}.${w}</span></li>`}).join('');
  const l=Object.values(raids()).sort((a,b)=>b.at-a.at);$('rrb').hidden=!l.length;$('rraids').innerHTML=l.map(x=>`<li><b>${esc(nameOf(x.f))} raided ${x.d==me.id?'you':esc(nameOf(x.d))}</b><button class="alt act" data-a="watch" data-i="${esc(x.f+'_'+x.d)}">Watch</button><span>${x.w?`The base held with ${Math.round(x.k*100)}% of its town center left.`:`The base fell after ${Math.round(x.t)} seconds.`}</span></li>`).join('')}
$('room').onclick=e=>{const b=e.target.closest('[data-a]');if(!b)return;audio();snd('tap');const{a,i}=b.dataset;rerr('');if(a=='build')build();else if(a=='look')look(i,false);else if(a=='scout')look(i,true);else if(a=='watch')watch(i);else if(a=='next'){if(!(finished(round())&&players().every(id=>bases()[id]))&&!skipAsk){skipAsk=1;draw();return}skipAsk=0;const r=round();once(async()=>{wait('Starting the next round…');await put({[`castle/${code}/meta/round`]:r+1,[`castle/${code}/meta/by`]:me.id});if(round()==r)graft('/meta/round',r+1);draw()},rerr)}};
$('rhow').onclick=()=>{$('rhelp').hidden=!$('rhelp').hidden};
$('rshare').onclick=async()=>{const url=location.origin+location.pathname+'#'+code,text=`Attack my castle. Room code ${code}`;if(navigator.share)try{await navigator.share({title:'Castle under siege',text,url});return}catch(e){if(e.name=='AbortError')return}try{await navigator.clipboard.writeText(url);$('rshare').textContent='Link copied'}catch{$('rshare').textContent=url}setTimeout(()=>$('rshare').textContent='Invite friends',2500)};

/* ---------- building ---------- */
function build(){const r=building=round(),d=store.get('draft_'+code);let p=null,from=0;const last=bases(r-1)[me.id];if(d?.round==r){p=d.d;from=r}else if(last){try{p=JSON.parse(last.s);from=r-1}catch{}}else if(d){p=d.d;from=d.round}if(p&&!Sim.sane(p))p=null;if(p)p={...p,gold:p.gold+MORE*(r-from)};
  show('');if(!G.open('build','',()=>p?Sim.unpack(p):(Sim.forMatch(budget(r),AGE),true)))return lobby();Sim.S.quick=true;draft(Sim.pack());note(p?'':'Pick a wall below, then drag across the land to draw it.',p?1:8000)}
function draft(d){if(code)store.set('draft_'+code,{round:building,d})}
$('lockno').onclick=()=>$('lock').hidden=true;
$('lockok').onclick=()=>{$('lock').hidden=true;once(async()=>{if(G.mode!='build')return;if(building!=round()){draft(Sim.pack());lobby();rerr('A new round has started, so you have more gold to spend before you lock in.');return}wait('Locking in your base…');await new Promise(f=>setTimeout(f,60));G.ui();Sim.finish();const d=Sim.pack();draft(d);const s=JSON.stringify(d),r=rk();if(!Sim.sane(d)||s.length>60000){note('That base is too big to send. Remove a few things.');return}await put({[`castle/${code}/bases/${r}/${me.id}`]:{s,t:STAMP}});graft(`/bases/${r}/${me.id}`,{s,t:Date.now()});snd('age');lobby()},s=>note(s,6000))};

/* ---------- raiding ---------- */
const seedOf=(c,r,f,d)=>{let h=2166136261;for(const x of`${c}/${r}/${f}/${d}`)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0)%2e9+1};
function look(id,raid){const b=bases()[id];if(!b)return;let ok=false;try{const d=JSON.parse(b.s);ok=Sim.sane(d)&&G.open('look',id==me.id?'Your base':nameOf(id)+"'s base",()=>Sim.unpack(d))}catch{}if(!ok){rerr("That base couldn't be opened.");return}foe=raid?id:null;if(raid){pick={a:{},s:[0,0,1,0]}}show('');G.ui()}
const cost=a=>Object.keys(a).reduce((s,k)=>s+Sim.WAR[k]*a[k],0),many=a=>Object.values(a).reduce((s,n)=>s+n,0);
function drawPick(){const left=CHEST(round())-cost(pick.a);$('runits').innerHTML=Object.keys(Sim.WAR).map(k=>`<div><img src="${PIC['e'+k]}" alt=""><b>${U[k].n}<br><span style="color:#ffd984;font-size:15px">${Sim.WAR[k]}</span></b><button class="alt" data-u="${k}" data-d="-1" aria-label="Fewer ${U[k].n}" ${pick.a[k]?'':'disabled'}>−</button><output>${pick.a[k]||0}</output><button class="alt" data-u="${k}" data-d="1" aria-label="More ${U[k].n}" ${left>=Sim.WAR[k]?'':'disabled'}>+</button></div>`).join('');$('rsides').innerHTML=['North','East','South','West'].map((n,i)=>`<button class="alt ${pick.s[i]?'on':''}" data-k="${i}" aria-pressed="${!!pick.s[i]}">${n}</button>`).join('');$('rleft').textContent=`${left} gold left in your war chest`;$('rgoo').disabled=!many(pick.a)||!pick.s.some(Boolean)}
let hold=0;const step=(k,d)=>{const n=(pick.a[k]||0)+d;if(n<0||d>0&&(CHEST(round())-cost(pick.a)<Sim.WAR[k]||many(pick.a)>=150))return;pick.a[k]=n;if(!n)delete pick.a[k];drawPick()};
$('runits').onpointerdown=e=>{const b=e.target.closest('[data-u]');if(!b||b.disabled)return;const{u,d}=b.dataset;clearTimeout(hold);let n=0;const again=()=>{step(u,+d);n++;hold=setTimeout(again,n>1?90:380)};again()};for(const k of['pointerup','pointercancel','pointerleave'])addEventListener(k,()=>clearTimeout(hold),true);$('raid').addEventListener('scroll',()=>clearTimeout(hold));$('runits').oncontextmenu=e=>e.preventDefault();
$('runits').onclick=e=>{const b=e.target.closest('[data-u]');if(b&&e.detail==0)step(b.dataset.u,+b.dataset.d)};
$('rsides').onclick=e=>{const b=e.target.closest('[data-k]');if(b){pick.s[b.dataset.k]^=1;drawPick()}};$('rback').onclick=()=>show('');
const fight=(r,x)=>({base:bases(r)[x.d].s,army:x.a,sides:[...x.s].map(Number),seed:seedOf(code,'r'+r,x.f,x.d),level:3});
$('rgoo').onclick=()=>once(async()=>{const r=round(),x={f:me.id,d:foe,a:{...pick.a},s:[0,1,2,3].filter(i=>pick.s[i]).join('')},id=x.f+'_'+x.d;if(raids()[id]){watch(id);return}wait('Your army is marching…');G.mode='busy';let o=null;try{o=await Sim.resolveSoon(fight(r,x))}catch{}if(!o){lobby();rerr("That base couldn't be opened.");return}
  Object.assign(x,{w:o.won,t:o.t,k:o.keep,n:o.total,l:o.dead});try{/* the result is saved before you watch it, so closing the app changes nothing */await put({[`castle/${code}/raids/r${r}/${id}`]:{...x,at:STAMP}})}catch(e){const t=e.message=='no'?await get(code).catch(()=>null):null;if(t?.raids?.['r'+r]?.[id]){room=t}else{lobby();throw e}}if(!raids(r)[id])graft(`/raids/r${r}/${id}`,{...x,at:Date.now()});wait('');watch(id)},rerr);
let shown=null;function watch(id){const r=round(),x=raids(r)[id];if(!x||!bases(r)[x.d])return;seen=id;shown=x;const ok=()=>{try{return Object.keys(x.a).every(k=>Sim.WAR[k]&&Number.isInteger(x.a[k])&&x.a[k]>0&&x.a[k]<=150)&&/^[0-3]{1,4}$/.test(x.s)&&Sim.battle(fight(r,x))}catch{return false}};const a=x.f==me.id?'Your raid on '+nameOf(x.d):x.d==me.id?nameOf(x.f)+' raids you':`${nameOf(x.f)} raids ${nameOf(x.d)}`;if(!G.open('battle',a,ok)){lobby();rerr("That battle couldn't be replayed.");return}show('');snd('horn');note(`${x.f==me.id?'You sent':nameOf(x.f)+' sent'} ${armyText(x.a)}.`,6000)}
function over(){const x=shown,me1=x.d==me.id,at=x.f==me.id;G.mode='idle';$('resh').textContent=x.w?me1?'Your base held':'The base held':at?'You broke in':'The base fell';$('resp').textContent=x.w?`${nameOf(x.d)}'s town center survived ${nameOf(x.f)}'s raid.`:`${nameOf(x.f)} destroyed ${nameOf(x.d)}'s town center.`;$('resf').innerHTML=[[Math.round(pts(x)),`points for ${esc(nameOf(x.d))}'s base`],[Math.round(x.t)+' s','time it held out'],[x.l+' of '+x.n,'attackers beaten'],[Math.round(x.k*100)+'%','of the town center left']].map(([a,b])=>`<div><b>${a}</b>${b}</div>`).join('');show('res');G.ui()}
$('resok').onclick=()=>lobby();$('resre').onclick=()=>watch(seen);

/* ---------- buttons over the map ---------- */
function ui(mode,on){const m=$('main'),a=$('alt1'),b=$('alt2'),set=(e,t)=>{e.hidden=!t;if(t&&e.textContent!=t)e.textContent=t};if(mode=='build'){set(m,on?'':'Lock it in');set(a,on?'Stop the test':'Test attack');set(b,on?'':'Room')}else if(mode=='look'){set(m,foe?'Choose your army':'Back to the room');set(a,foe?'Back to the room':'');set(b,'')}else if(mode=='battle'){set(m,'');set(a,'Skip to the end');set(b,'')}else{set(m,'');set(a,'');set(b,'')}$('bmenu').hidden=mode!='solo'}
$('main').onclick=()=>{audio();if(G.mode=='build'){const g=Math.floor(Sim.S.gold);G.setTool(null);$('lockp').textContent=(g>=20?`You still have ${g.toLocaleString()} gold to spend. `:'')+"You can't change it again this round, and your friends can attack it straight away.";$('lock').hidden=false}else if(G.mode=='look'){if(foe){drawPick();$('raidh').textContent='Raid '+nameOf(foe);show('raid')}else lobby()}};
$('alt1').onclick=()=>{audio();if(G.mode=='build'){if(Sim.S.raidOn)Sim.endRaid(false);else $('mtest').onclick()}else if(G.mode=='look')lobby();else if(G.mode=='battle')over()};
$('alt2').onclick=()=>{draft(Sim.pack());lobby()};
window.Match={ui,draft,over,menu(){},boot(){goHome();const c=cleanCode(location.hash.slice(1));if(goodCode(c)&&store.get('room_'+c))join(c)}};
G.boot();
}
