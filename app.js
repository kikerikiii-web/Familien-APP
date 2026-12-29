'use strict';
self.STAND='29.12.2026, 17:30 Uhr';
{
const $=s=>document.querySelector(s),main=$('#main'),side=$('#side'),dlg=$('#sheet'),app=$('#app'),toastEl=$('#toast');
const I={today:'<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8 3v4M16 3v4M9 15l2 2 4-4"/>',cal:'<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8 3v4M16 3v4"/>',task:'<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',list:'<path d="M4 5h2l2 10h9l2-7H7"/><circle cx="9" cy="19" r="1.3"/><circle cx="16" cy="19" r="1.3"/>',meal:'<path d="M7 3v18M4 3v5a3 3 0 006 0V3M17 21v-7M17 14c-3 0-3-11 0-11z"/>',fam:'<circle cx="8.5" cy="8" r="3.5"/><path d="M2 20c0-8 13-8 13 0M15 5a3.3 3.3 0 010 6M18 20c0-3-.6-4.600-2-6"/>',plus:'<path d="M12 5v14M5 12h14"/>',l:'<path d="M15 5l-7 7 7 7"/>',r:'<path d="M9 5l7 7-7 7"/>',find:'<circle cx="11" cy="11" r="6.500"/><path d="M16 16l5 5"/>',ck:'<path d="M5 12.500l5 5 9-11"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',star:'<path d="M12 2.500l2.900 6.200 6.800.8-5 4.700 1.300 6.700-6-3.300-6 3.300 1.300-6.700-5-4.700 6.800-.8z"/>'};
const ic=n=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const COLS=['members','events','tasks','lists','items','meals','notes','rewards','settings'];
const NAV=[['heute','Heute','today'],['kalender','Kalender','cal'],['aufgaben','Aufgaben','task'],['listen','Listen','list'],['essen','Essen','meal'],['familie','Familie','fam']];
let S={},mode='load',db=null,assets=null,slow=false,sheet=null,crop=null,busy=false,toastT=0;
COLS.forEach(c=>S[c]={});
let pref={cal:'monat',hide:[],list:'einkauf'};try{Object.assign(pref,JSON.parse(localStorage.fk||'{}'))}catch{}
const savePref=()=>{try{localStorage.fk=JSON.stringify(pref)}catch{}};
let V={view:'heute',at:today(),q:''};

/* ---------- Speicher ---------- */
const merge=(a,b)=>{const o={...a};for(const k in b)o[k]=b[k]&&typeof b[k]==='object'&&!Array.isArray(b[k])?merge(o[k]&&typeof o[k]==='object'?o[k]:{},b[k]):b[k];return o};
const chain={};
function write(col,id,fn,local){
  if(mode==='demo'){local();render();return Promise.resolve(true)}
  if(!db){toast('Noch keine Verbindung zum Speicher');return Promise.resolve(false)}
  const k=col+'/'+id;
  return chain[k]=(chain[k]||Promise.resolve()).then(()=>fn(db.doc(k))).then(()=>true,e=>{console.warn(e);toast(e?.code==='quota_exceeded'?'Der Speicher ist voll':'Nicht gespeichert. Bitte noch einmal versuchen.');return false});
}
const clean=o=>JSON.parse(JSON.stringify(o));
const put=(c,id,d)=>write(c,id,r=>r.set(clean(d)),()=>S[c]={...S[c],[id]:clean(d)});
const patch=(c,id,d)=>write(c,id,r=>r.update(clean(d)),()=>S[c]={...S[c],[id]:merge(S[c][id]||{},clean(d))});
const del=(c,id)=>write(c,id,r=>r.delete(),()=>{const o={...S[c]};delete o[id];S[c]=o});
async function remove(c,id,label){const old=S[c][id];if(await del(c,id))toast(label+' gelöscht',()=>put(c,id,old))}
function toast(t,undo){clearTimeout(toastT);toastEl.textContent=t;if(undo){const b=document.createElement('button');b.textContent='Rückgängig';b.onclick=()=>{toastEl.className='';undo()};toastEl.append(b)}toastEl.className='on';
  if(dlg.open)dlg.append(toastEl);else document.body.append(toastEl);toastT=setTimeout(()=>toastEl.className='',undo?6500:3200)}

/* ---------- Ableitungen ---------- */
const G={color:'#5b5b66',name:'Alle'};
const mem=()=>Object.entries(S.members).map(([id,m])=>({id,...m,color:okc(m.color)})).sort((a,b)=>(a.order||0)-(b.order||0));
const M=id=>S.members[id]&&{id,...S.members[id],color:okc(S.members[id].color)};
const whoOf=e=>(e.who||[]).map(M).filter(Boolean);
const cs=m=>`--c:${okc(m.color)};--i:${inkOf(m.color)}`;
const fam=()=>S.settings.family||{};
const blobUrl=id=>self.fotoUrl?self.fotoUrl(id):'/_blob/'+id;
const photo=m=>m.demo||(/^[\w-]{8,64}$/.test(m.photo||'')?blobUrl(m.photo):'');
const av=(m,s)=>`<span class="av" style="${cs(m)}${s?`;--s:${s}px`:''}">${photo(m)?`<img src="${esc(photo(m))}" alt="">`:esc((m.name||'?').trim().slice(0,1).toUpperCase())}</span>`;
function paint(e){let w=whoOf(e);const v=w.filter(m=>!pref.hide.includes(m.id));w=[...v,...w.filter(m=>!v.includes(m))].slice(0,6);if(!w.length)return cs(G);
  const n=w.length-1;if(!n)return cs(w[0]);let g=`${w[0].color} 0 calc(100% - ${n*9}px)`;w.slice(1).forEach((m,i)=>g+=`,${m.color} calc(100% - ${(n-i)*9}px) calc(100% - ${(n-i-1)*9}px)`);
  return cs(w[0])+`;--bgx:linear-gradient(90deg,${g});--pr:${n*9+5}px`}
const shown=e=>{const w=whoOf(e);return!w.length||w.some(m=>!pref.hide.includes(m.id))};
let EV=[];
function derive(){
  EV=Object.entries(S.events).map(([id,e])=>({id,...e}));
  for(const m of mem())if(m.birthday)EV.push({id:'b:'+m.id,title:'Geburtstag '+m.name,start:m.birthday,end:m.birthday,allDay:true,rep:'yearly',who:[m.id],count:true,bday:+m.birthday.slice(0,4)});
}
const ttl=(e,s)=>e.bday&&D(s).getUTCFullYear()>e.bday?`${e.title.replace('Geburtstag ','')} wird ${D(s).getUTCFullYear()-e.bday}`:e.title;
/* Alle Vorkommen, die [a,b] berühren */
function occ(a,b,f=shown){const r=[];for(const e of EV){if(!f(e))continue;const l=lenOf(e),s0=dn(e.start);
  if((e.rep||'none')==='none'){if(s0<=b&&s0+l>=a)r.push({e,s:s0,t:s0+l});continue}
  for(let n=Math.max(a-l,s0);n<=b;n++)if(startsOn(e,n))r.push({e,s:n,t:n+l})}
  return r.sort((x,y)=>(y.t>y.s)-(x.t>x.s)||(y.e.allDay?1:0)-(x.e.allDay?1:0)||x.s-y.s||mins(x.e.from)-mins(y.e.from))}
const hol=n=>holidays(D(n).getUTCFullYear(),fam().land||'')[n];
const timeOf=o=>o.e.allDay?(o.t>o.s?`bis ${fmt(o.t,{day:'numeric',month:'short'})}`:'Ganztägig'):`${o.e.from}–${o.e.to}`;
/* Aufgaben */
const T=()=>Object.entries(S.tasks).filter(([,t])=>!t.gone).map(([id,t])=>({id,...t}));
function tasksOn(n){const r=[],td=today();for(const t of T()){
  let base=null,over=false;
  if((t.rep||'none')!=='none'){if(t.date&&startsOn({start:t.date,rep:t.rep,until:t.until},n))base=iso(n)}
  else if(t.date){const x=dn(t.date);if(x===n)base='once';else if(n===td&&x<td){base='once';over=true}}
  if(base)rows(t,base).forEach(q=>{if(over&&q.done&&q.done!==iso(n))return;r.push({...q,over})})}
  return r}
function rows(t,base){const w=whoOf(t),ms=t.each?(w.length?w:mem()):[null];return ms.map(m=>{const key=m?base+'_'+m.id:base;return{t,m,key,done:(t.done||{})[key]||null}})}
const mine=(q,id)=>q.m?q.m.id===id:(q.t.who||[]).includes(id);
function stars(){const r={};for(const m of mem())r[m.id]=0;
  for(const t of Object.values(S.tasks))if(t.stars)for(const k in t.done||{})if(t.done[k]){const i=k.indexOf('_');(i>0?[k.slice(i+1)]:t.who||[]).forEach(x=>{if(x in r)r[x]+=t.stars})}
  for(const w of Object.values(S.rewards))for(const k in w.used||{}){const u=w.used[k];if(u&&u.m in r)r[u.m]-=u.c}return r}
const st=n=>`<span class="st" aria-label="${n} Sterne">${n}${ic('star')}</span>`;
const tk=(q,sub)=>`<div class="tk${q.done?' done':''}"><button class="ck" data-a="tick" data-id="${esc(q.t.id)}" data-k="${esc(q.key)}" aria-label="${q.done?'Wieder öffnen':'Erledigt'}: ${esc(q.t.title)}"><i>${ic('ck')}</i></button><button class="tt" data-a="task" data-id="${esc(q.t.id)}">${esc(q.t.title)}${sub?`<small>${esc(sub)}</small>`:''}</button>${q.t.stars?st(q.t.stars):''}</div>`;
const tsub=q=>q.over?'Offen seit '+fmt(dn(q.t.date),{day:'numeric',month:'short'}):q.t.time||'';

/* ---------- Ansichten ---------- */
const top=(h,sub,mid='',plus='event')=>`<div class="top"><h1>${h}${sub?`<small>${sub}</small>`:''}</h1>${mid}<button class="ic" data-a="search" aria-label="Suchen">${ic('find')}</button>${plus?`<button class="ic plus" data-a="new" data-k="${plus}" aria-label="Neu">${ic('plus')}</button>`:''}</div>`;
const steps=(l)=>`<span class="stp"><button class="ic" data-a="step" data-n="-1" aria-label="Zurück">${ic('l')}</button><button class="btn" data-a="now">${l}</button><button class="ic" data-a="step" data-n="1" aria-label="Weiter">${ic('r')}</button></span>`;
const banner=()=>mode==='demo'?`<div class="demo"><span>Beispielfamilie zum Ausprobieren. Änderungen werden nicht gespeichert.</span><button class="btn" data-a="leave">Eigene Familie anlegen</button></div>`:slow?`<div class="demo"><span>Der Speicher antwortet gerade nicht. Die Anzeige kann veraltet sein.</span></div>`:'';
const chips=()=>`<div class="chips">${mem().map(m=>`<button data-a="hide" data-id="${esc(m.id)}" class="${pref.hide.includes(m.id)?'off':''}" aria-label="${esc(m.name)} ein- oder ausblenden">${av(m)}</button>`).join('')}</div>`;
const VIEW={
heute(){const t=today(),all=occ(t,t,()=>true),tq=tasksOn(t),nm=nowMin();
  const evb=o=>`<button class="ev${!o.e.allDay&&o.s===o.t&&mins(o.e.to)<nm?' past':''}" data-a="ev" data-id="${esc(o.e.id)}" data-s="${o.s}"><span>${timeOf(o)}</span>${esc(ttl(o.e,o.s))}${o.e.place?`<span>${esc(o.e.place)}</span>`:''}</button>`;
  const lane=(m,ev,ta)=>`<section class="lane" style="${cs(m)}"><button class="hd" ${m.id?`data-a="member" data-id="${esc(m.id)}"`:'data-a="new" data-k="event"'}>${m.id?av(m):`<span class="av" style="${cs(m)}">${ic('fam')}</span>`}<b>${esc(m.name)}</b></button>${ev.map(evb).join('')}${ta.map(q=>tk(q,tsub(q))).join('')}${ev.length+ta.length?'':'<p class="free">Heute frei</p>'}</section>`;
  const ge=all.filter(o=>!whoOf(o.e).length),gt=tq.filter(q=>!q.m&&!whoOf(q.t).length);
  const cd=occ(t,t+366,e=>e.count).filter(o=>o.s>=t).sort((a,b)=>a.s-b.s).filter((o,i,a)=>a.findIndex(x=>x.e.id===o.e.id)===i).slice(0,8);
  const nx=occ(t+1,t+7,()=>true).filter(o=>o.s>t).sort((a,b)=>a.s-b.s||mins(a.e.from)-mins(b.e.from)).slice(0,5);
  const ml=S.meals[iso(t)]||{},it=items('einkauf').filter(x=>!x.done),h=hol(t);
  return top(fmt(t,{weekday:'long',day:'numeric',month:'long'}),[esc(fam().name||''),h&&esc(h)].filter(Boolean).join(' · '),`<span class="clock">${hm(nm)}</span>`)+banner()+
  `<div class="lanes">${mem().map(m=>lane(m,all.filter(o=>(o.e.who||[]).includes(m.id)),tq.filter(q=>mine(q,m.id)))).join('')}${ge.length+gt.length?lane({...G,name:'Alle zusammen'},ge,gt):''}</div>
  <div class="wid">
  <section class="card"><header><h2>Als Nächstes</h2><button data-a="go" data-v="kalender">Kalender</button></header>${nx.map(resRow).join('')||'<p class="mut">In den nächsten sieben Tagen steht nichts an.</p>'}</section>
  <section class="card"><header><h2>Wir freuen uns auf</h2></header>${cd.map(o=>`<button class="cd" data-a="ev" data-id="${esc(o.e.id)}" data-s="${o.s}"><strong style="${cs(whoOf(o.e)[0]||G)}">${o.s-t}</strong><span>${esc(ttl(o.e,o.s))}<small>${o.s===t?'Heute':(o.s-t===1?'Morgen, ':`In ${o.s-t} Tagen, `)+fmt(o.s,{weekday:'short',day:'numeric',month:'long'})}</small></span></button>`).join('')||'<p class="mut">Hier stehen Geburtstage und Termine, bei denen du „Wir freuen uns auf“ einschaltest.</p>'}</section>
  <section class="card"><header><h2>Heute essen wir</h2><button data-a="go" data-v="essen">Planen</button></header>${ml.lunch||ml.dinner?`${ml.lunch?`<p><b>Mittags</b> ${esc(ml.lunch)}</p>`:''}${ml.dinner?`<p><b>Abends</b> ${esc(ml.dinner)}</p>`:''}${M(ml.cook)?`<p class="mut">${esc(M(ml.cook).name)} kocht</p>`:''}`:'<p class="mut">Noch nichts geplant.</p>'}<header><h2>Einkauf</h2><button data-a="go" data-v="listen">${it.length?it.length+' offen':'Öffnen'}</button></header><p class="mut">${it.length?esc(it.slice(0,5).map(x=>x.text).join(', ')):'Alles besorgt.'}</p></section>
  <section class="card"><header><h2>Pinnwand</h2><button data-a="note">Neue Notiz</button></header>${Object.entries(S.notes).sort((a,b)=>b[1].at-a[1].at).map(([id,n])=>`<div class="note" style="${cs(M(n.who)||G)}"><span>${esc(n.text)}</span><button data-a="rm" data-c="notes" data-id="${esc(id)}" data-l="Notiz" aria-label="Notiz löschen">${ic('x')}</button></div>`).join('')||'<p class="mut">Platz für kurze Nachrichten an die Familie.</p>'}</section></div>`},
kalender(){const c=pref.cal,a=V.at,m0=mon(a);
  const head=c==='tag'?[fmt(a,{weekday:'long'}),fmt(a,{day:'numeric',month:'long',year:'numeric'})]:c==='woche'?[fmt(m0,{month:'long',year:'numeric'}),`${fmt(m0,{day:'numeric',month:'short'})} bis ${fmt(m0+6,{day:'numeric',month:'short'})}`]:[fmt(a,{month:'long',year:'numeric'}),''];
  const seg=`<div class="seg v" role="group">${[['monat','Monat'],['woche','Woche'],['tag','Tag'],['planer','Planer']].map(([k,l])=>`<button data-a="cal" data-v="${k}" aria-pressed="${c===k}">${l}</button>`).join('')}</div>`;
  return top(head[0],head[1],seg+steps('Heute'))+banner()+chips()+{monat:month,woche:()=>grid(7),tag:dayPeople,planer:plan}[c]()},
aufgaben(){const n=V.at,t=today(),q=tasksOn(n),s=stars(),ms=mem();
  const col=(m,r,x)=>{const d=r.filter(z=>z.done).length;return`<section class="tcol" style="${cs(m)}"><header>${m.id?av(m):''}<div><h2>${esc(m.name)}</h2><p>${r.length?`${d} von ${r.length} erledigt`:'Nichts zu tun'}</p>${r.length?`<div class="bar"><i style="width:${d/r.length*100}%"></i></div>`:''}</div>${x}</header>${r.length?`<div class="in">${r.map(z=>tk(z,tsub(z))).join('')}</div>`:''}</section>`};
  const g=q.filter(z=>!z.m&&!whoOf(z.t).length);
  const later=T().filter(z=>(z.rep||'none')==='none'&&(!z.date||dn(z.date)>n&&dn(z.date)>t)).flatMap(z=>rows(z,'once')).filter(z=>!z.done||z.done===iso(t)).sort((a,b)=>(a.t.date||'9')<(b.t.date||'9')?-1:1);
  const rw=Object.entries(S.rewards).filter(([,r])=>!r.gone);
  return top('Aufgaben',n===t?'Heute, '+fmt(n,{weekday:'long',day:'numeric',month:'long'}):fmt(n,{weekday:'long',day:'numeric',month:'long'}),steps('Heute'),'task')+banner()+
  `<div class="tcols">${ms.map(m=>col(m,q.filter(z=>mine(z,m.id)),st(s[m.id]))).join('')}${g.length?col({...G,name:'Wer Zeit hat'},g,''):''}</div>
  <div class="wid"><section class="card" style="${cs({color:'#0062e6'})}"><header><h2>Später und ohne Datum</h2></header>${later.map(z=>tk(z,[z.t.date?fmt(dn(z.t.date),{weekday:'short',day:'numeric',month:'short'}):'Ohne Datum',(z.m?[z.m]:whoOf(z.t)).map(m=>m.name).join(', ')].filter(Boolean).join(' · '))).join('')||'<p class="mut">Nichts Weiteres geplant.</p>'}</section>
  <section class="card"><header><h2>Belohnungen</h2><button data-a="new" data-k="reward">Hinzufügen</button></header>${rw.length?`<p class="mut">Foto antippen, um Sterne einzulösen.</p>`+rw.map(([id,r])=>`<div class="rw"><button data-a="reward" data-id="${esc(id)}">${esc(r.title)}</button>${st(r.cost)}<span class="gv">${ms.map(m=>`<button data-a="redeem" data-id="${esc(id)}" data-m="${esc(m.id)}" ${s[m.id]<r.cost?'disabled':''} aria-label="Für ${esc(m.name)} einlösen">${av(m)}</button>`).join('')}</span></div>`).join(''):'<p class="mut">Gib Aufgaben Sterne und lege fest, wofür man sie eintauschen kann.</p>'}</section></div>`},
listen(){const ls=lists(),l=ls.find(x=>x.id===pref.list)||ls[0],it=items(l.id),d=it.filter(x=>x.done);
  const r=x=>`<div class="tk${x.done?' done':''}"><button class="ck" data-a="item" data-id="${esc(x.id)}" aria-label="Abhaken: ${esc(x.text)}"><i>${ic('ck')}</i></button><span class="tt">${esc(x.text)}</span><button class="ck" data-a="rm" data-c="items" data-id="${esc(x.id)}" data-l="Eintrag" aria-label="Löschen: ${esc(x.text)}">${ic('x').replace('class="i"','class="i" style="display:block;stroke-width:2;width:20px"')}</button></div>`;
  return top('Listen','','','')+banner()+`<div class="two"><section class="card">${ls.map(x=>`<button class="ls" data-a="list" data-id="${esc(x.id)}" aria-current="${x.id===l.id}"><span>${esc(x.name)}</span>${items(x.id).filter(y=>!y.done).length||''}</button>`).join('')}<button class="btn" data-a="new" data-k="list">${ic('plus')}Neue Liste</button></section>
  <section class="card" style="${cs({color:'#00873e'})}"><header><h2>${esc(l.name)}</h2>${l.id==='einkauf'?'':`<button data-a="edlist" data-id="${esc(l.id)}">Bearbeiten</button>`}</header><form class="add" data-s="item" data-l="${esc(l.id)}"><input id="newitem" placeholder="Eintrag hinzufügen" autocomplete="off" enterkeyhint="done" maxlength="200" aria-label="Neuer Eintrag"><button class="btn pri">Hinzufügen</button></form>
  <div>${it.filter(x=>!x.done).map(r).join('')||'<p class="mut">Die Liste ist leer.</p>'}</div>${d.length?`<header><h3>Erledigt</h3><button data-a="clear" data-id="${esc(l.id)}">${d.length} entfernen</button></header><div>${d.map(r).join('')}</div>`:''}</section></div>`},
essen(){const m=mon(V.at),t=today();return top('Essensplan',`${fmt(m,{day:'numeric',month:'long'})} bis ${fmt(m+6,{day:'numeric',month:'long'})}`,`<button class="btn" data-a="new" data-k="ingr">${ic('list')}Zutaten notieren</button>`+steps('Diese Woche'),'')+banner()+
  `<section class="card"><div class="meal mh"><span></span><span>Mittags</span><span>Abends</span><span>Wer kocht</span></div>${[0,1,2,3,4,5,6].map(i=>{const n=m+i,x=S.meals[iso(n)]||{},f=(k,l)=>`<button id="m-${k}-${iso(n)}" class="ls" style="background:var(--fill);font-weight:${x[k]?600:400}" data-a="speise" data-d="${iso(n)}" data-k="${k}" aria-label="${l} am ${fmt(n,{weekday:'long'})}${x[k]?': '+esc(x[k]):', Gericht auswählen'}"><span${x[k]?'':' class="mut"'}>${esc(x[k])||l}</span></button>`;return`<div class="meal${n===t?' now':''}"><b>${fmt(n,{weekday:'long'})}<small>${fmt(n,{day:'numeric',month:'long'})}</small></b>${f('lunch','Mittags')}${f('dinner','Abends')}<select id="m-cook-${iso(n)}" data-meal="cook" data-d="${iso(n)}" aria-label="Wer kocht am ${fmt(n,{weekday:'long'})}"><option value="">Offen</option>${mem().map(p=>`<option value="${esc(p.id)}"${x.cook===p.id?' selected':''}>${esc(p.name)}</option>`).join('')}</select></div>`}).join('')}</section>`},
familie(){const s=stars(),t=today();return top('Familie',mem().length===1?'1 Mitglied':mem().length+' Mitglieder','','member')+banner()+
  `<div class="fam">${mem().map(m=>{const b=m.birthday&&occ(t,t+366,e=>e.id==='b:'+m.id)[0];return`<button data-a="member" data-id="${esc(m.id)}" style="${cs(m)}">${av(m)}<b>${esc(m.name)}</b><span>${b?(b.s===t?'Hat heute Geburtstag':'Geburtstag in '+(b.s-t)+(b.s-t===1?' Tag':' Tagen')):'Bearbeiten'}</span>${s[m.id]?st(s[m.id]):''}</button>`}).join('')}<button class="new" data-a="new" data-k="member">${ic('plus')}<b>Mitglied</b></button></div>
  <section class="card"><h2>Eure Listen</h2><p class="mut">Vorschläge ansehen, ändern, löschen und ergänzen</p>${Object.entries(ART).map(([k,a])=>`<div class="row"><span>${a.n}<br><small class="mut">${vorlagen(k).length} Einträge</small></span><button class="btn" style="background:var(--fill)" data-a="verwalten" data-v="${k}">Bearbeiten</button></div>`).join('')}</section>
  <section class="card"><h2>Einstellungen</h2><div class="row"><label for="fname">Name der Familie</label><input id="fname" data-set="name" value="${esc(fam().name)}" placeholder="Familie …" maxlength="60"></div><div class="row"><label for="land">Feiertage für</label><select id="land" data-set="land">${Object.entries(LAND).map(([k,l])=>`<option value="${k}"${(fam().land||'')===k?' selected':''}>${l}</option>`).join('')}</select></div><div class="row" style="padding-block:10px"><img class="logo" src="logo.png" width="72" height="72" alt="Logo der App"><span style="flex:1">Logo für den Homebildschirm<br><small class="mut">Als Bild sichern und im Kurzbefehl als Symbol wählen</small></span><button class="btn" style="background:var(--fill)" data-a="logo">Sichern</button></div>${mode==='live'?`<div class="row" style="flex-wrap:wrap;padding-block:6px"><span style="flex:1 1 220px">Datensicherung<br><small class="mut">Alle Einträge und Fotos in einer Datei</small></span><button class="btn" style="background:var(--fill)" data-a="backup">Sichern</button><label class="btn" style="background:var(--fill);flex:none" for="restore">Laden</label><input class="vis" type="file" id="restore" accept=".json,application/json"></div>`:''}<div class="row"><span>An Apple Kalender übergeben<br><small class="mut">Termine und Geburtstage, auf Wunsch mit Erinnerung</small></span><button class="btn" style="background:var(--fill)" data-a="new" data-k="apple">Übergeben</button></div><div class="row"><span>Kalenderdatei importieren (.ics)<br><small class="mut">Zum Beispiel Müllabfuhr, Schule oder Verein</small></span><button class="btn" style="background:var(--fill)" data-a="new" data-k="ics">Importieren</button></div>${self.eigenstaendig?`<div class="row"><span>Fassung der App<br><small class="mut">${esc(self.STAND)}</small></span><button class="btn" style="background:var(--fill)" data-a="update">Nach Neuem suchen</button></div>`:''}</section>`}};
let busyB=false;
async function restore(file){if(busyB||mode!=='live')return;busyB=true;let n=0,bad=0;try{
  const j=JSON.parse(await file.text());if(j?.format!=='familienkalender'||!j.daten)throw{msg:'Das ist keine Sicherung dieser App'};
  const day=/^\d{4}-\d\d-\d\d$/,clock=/^\d\d:\d\d$/;toast('Sicherung wird geladen …');
  for(const c of COLS)for(const[id,d]of Object.entries(j.daten[c]||{})){
    if(!/^[\w.~:@+-]{1,180}$/.test(id)||!d||typeof d!=='object'||Array.isArray(d)){bad++;continue}
    if(c==='events'&&!(day.test(d.start)&&day.test(d.end)&&(d.allDay||clock.test(d.from)&&clock.test(d.to)))){bad++;continue}
    if(c==='meals'&&!day.test(id)){bad++;continue}
    const x={...d},old=S.members[id]?.photo;
    if(c==='members'&&x.photo){const u=String(j.fotos?.[x.photo]||'').match(/^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/);x.photo='';
      if(u){if(!assets)assets=await self.claude?.use?.('assets');if(assets){const b=atob(u[2]);x.photo=(await assets.upload(new Blob([Uint8Array.from(b,q=>q.charCodeAt(0))],{type:u[1]}))).id}}
      if(!x.photo)bad++}
    if(await put(c,id,x)){n++;if(c==='members'&&old&&old!==x.photo&&assets)assets.delete(old).catch(()=>{})}else throw{msg:`Abgebrochen nach ${n} Einträgen`}
    if(!self.eigenstaendig)await new Promise(r=>setTimeout(r,120))}
  toast(`${n} Einträge geladen${bad?`, ${bad} unvollständig`:''}`)
}catch(e){console.warn(e);toast(e?.msg||'Die Datei lässt sich nicht lesen')}busyB=false}
const lists=()=>[{id:'einkauf',name:'Einkauf',order:0},...Object.entries(S.lists).map(([id,l])=>({id,...l}))].sort((a,b)=>(a.order||0)-(b.order||0));
const items=l=>Object.entries(S.items).filter(([,x])=>x.list===l).map(([id,x])=>({id,...x})).sort((a,b)=>(a.at||0)-(b.at||0));
const resRow=o=>`<button class="res" data-a="ev" data-id="${esc(o.e.id)}" data-s="${o.s}"><i style="${paint(o.e)};--bgx:${okc((whoOf(o.e)[0]||G).color)}"></i><span><b>${esc(ttl(o.e,o.s))}</b><small>${fmt(o.s,{weekday:'short',day:'numeric',month:'short'})}, ${timeOf(o)}${whoOf(o.e).length?' · '+esc(whoOf(o.e).map(m=>m.name).join(', ')):''}</small></span></button>`;
const chip=(o,cl='',sty='',full)=>`<button class="chip ${cl}" style="${paint(o.e)};${sty}" data-a="ev" data-id="${esc(o.e.id)}" data-s="${o.s}">${full&&!o.e.allDay&&o.s===o.t?o.e.from+' ':''}${esc(ttl(o.e,o.s))}</button>`;
function month(){const f=first(V.at),a=mon(f),b=mon(addM(f,1)-1)+6,t=today(),w=(b-a+1)/7,H=innerHeight-(innerWidth<900?330:230),lanes=Math.max(2,Math.floor((Math.max(H,460)/w-36)/26)),os=occ(a,b);let h='';
  for(let i=0;i<w;i++){const s=a+i*7,e=s+6,used=[...Array(7)].map(()=>[]),more=Array(7).fill(0);let ch='';
    for(let k=0;k<7;k++){const n=s+k;h0(n,k)}
    function h0(n,k){if(hol(n)){used[k][0]=1;ch+=`<span class="chip h" style="grid-column:${k+1};grid-row:2" title="${esc(hol(n))}">${esc(hol(n))}</span>`}}
    for(const o of os.filter(o=>o.s<=e&&o.t>=s)){const x=Math.max(o.s,s)-s,y=Math.min(o.t,e)-s;let l=0;while(used.slice(x,y+1).some(u=>u[l]))l++;for(let k=x;k<=y;k++)used[k][l]=1;
      if(l>=lanes-1){for(let k=x;k<=y;k++)more[k]++;continue}
      ch+=chip(o,(o.s<s?'l ':'')+(o.t>e?'r':''),`grid-column:${x+1}/${y+2};grid-row:${l+2}`)}
    h+=`<div class="wk" style="min-height:${34+lanes*26}px">${[0,1,2,3,4,5,6].map(k=>{const n=s+k;return`<button class="cell${k>4?' we':''}${n===t?' now':''}${hol(n)?' hol':''}${D(n).getUTCMonth()!==D(f).getUTCMonth()?' out':''}" style="left:${k/7*100}%" data-a="day" data-n="${n}" aria-label="${fmt(n,{weekday:'long',day:'numeric',month:'long'})}"><span class="num">${D(n).getUTCDate()}</span></button>`}).join('')}${ch}${more.map((c,k)=>c?`<button class="more" style="grid-column:${k+1};grid-row:${lanes+1}" data-a="day" data-n="${s+k}">+${c}</button>`:'').join('')}</div>`}
  return`<div class="cal" data-swipe><div class="dow">${['Mo','Di','Mi','Do','Fr','Sa','So'].map(x=>`<span>${x}</span>`).join('')}</div>${h}</div>`}
/* Überlappende Termine nebeneinander */
function blocks(os){const r=[];let g=[],end=-1;const flush=()=>{const c=[];g.forEach(o=>{let i=c.findIndex(x=>x<=o.a);if(i<0)i=c.length;c[i]=o.b;o.i=i});g.forEach(o=>r.push({...o,n:c.length}));g=[]};
  os.map(o=>({o,a:mins(o.e.from),b:Math.max(mins(o.e.to),mins(o.e.from)+30)})).sort((x,y)=>x.a-y.a).forEach(o=>{if(g.length&&o.a>=end){flush();end=-1}g.push(o);end=Math.max(end,o.b)});flush();
  const p=56/60;return r.map(({o,a,b,i,n})=>`<button class="b" style="${paint(o.e)};top:${a*p}px;height:${Math.min(b,1440)*p-a*p}px;left:${i/n*100}%;width:${100/n}%" data-a="ev" data-id="${esc(o.e.id)}" data-s="${o.s}">${esc(ttl(o.e,o.s))}<small>${o.e.from}${o.e.place?' · '+esc(o.e.place):''}</small></button>`).join('')}
const timed=o=>!o.e.allDay&&o.s===o.t;
const shell=(n,cw,heads,cols)=>`<div class="cal"><div class="tg" data-tg><div class="tgi" style="--n:${n};--cw:${cw}px"><div class="th c0"></div>${heads}<div class="hrs">${[...Array(23)].map((_,i)=>`<span style="top:${(i+1)*56}px">${pad(i+1)}:00</span>`).join('')}</div>${cols}</div></div></div>`;
const now=()=>`<div class="nl" style="top:${nowMin()*56/60}px"></div>`;
function grid(){const m=mon(V.at),t=today();let h='',c='';for(let i=0;i<7;i++){const n=m+i,os=occ(n,n);
  h+=`<div class="th${n===t?' now':''}${hol(n)?' hol':''}"><button data-a="day" data-n="${n}">${fmt(n,{weekday:'short'})} <span class="num">${D(n).getUTCDate()}</span></button>${hol(n)?`<span class="chip h">${esc(hol(n))}</span>`:''}${os.filter(o=>!timed(o)).map(o=>chip(o)).join('')}</div>`;
  c+=`<div class="col" data-a="slot" data-n="${n}">${blocks(os.filter(timed))}${n===t?now():''}</div>`}return shell(7,104,h,c)}
function dayPeople(){const n=V.at,ms=mem().filter(m=>!pref.hide.includes(m.id)),os=occ(n,n),g=os.filter(o=>!whoOf(o.e).length),t=n===today();
  const cs2=[...ms.map(m=>[m,os.filter(o=>(o.e.who||[]).includes(m.id))]),[{...G,name:'Alle'},g]];
  return(hol(n)?`<p class="mut">${esc(hol(n))}</p>`:'')+shell(cs2.length,132,cs2.map(([m,o])=>`<div class="th"><button ${m.id?`data-a="member" data-id="${esc(m.id)}"`:'data-a="new" data-k="event"'}>${m.id?av(m):`<span class="av" style="${cs(m)}">${ic('fam')}</span>`}<br>${esc(m.name)}</button>${o.filter(x=>!timed(x)).map(x=>chip(x)).join('')}</div>`).join(''),cs2.map(([m,o])=>`<div class="col" data-a="slot" data-n="${n}" data-m="${esc(m.id||'')}">${blocks(o.filter(timed))}${t?now():''}</div>`).join(''))}
function plan(){const f=first(V.at),l=dim(f),ms=mem().filter(m=>!pref.hide.includes(m.id)),t=today(),os=occ(f,f+l-1),cols=[...ms,{...G,name:'Alle'}];let h=`<div class="ph c0"></div>`+cols.map(m=>`<div class="ph" style="${cs(m)}">${m.id?av(m):''}${esc(m.name)}</div>`).join('');
  for(let i=0;i<l;i++){const n=f+i,d=os.filter(o=>o.s<=n&&o.t>=n),we=dow(n)>4?' we':'';h+=`<button class="pd${we}${n===t?' now':''}" data-a="day" data-n="${n}" ${n===t?'data-now':''}><b>${i+1}</b>${fmt(n,{weekday:'short'})}${hol(n)?`<div class="hn">${esc(hol(n))}</div>`:''}</button>`+cols.map(m=>`<div class="pc${we}" data-a="cellnew" data-n="${n}" data-m="${esc(m.id||'')}">${d.filter(o=>m.id?(o.e.who||[]).includes(m.id):!whoOf(o.e).length).map(o=>chip(o,'','',1)).join('')}</div>`).join('')}
  return`<div class="cal"><div class="tg" data-tg><div class="pl" style="--n:${cols.length}">${h}</div></div></div>`}
function welcome(){const hs=[46,70,58,88,64,78,52,92,60,74,50,84,66,56];return`<div class="hero"><div class="str" aria-hidden="true">${PAL.map(([c],i)=>`<i style="${cs({color:c})};--h:${hs[i]}%"></i>`).join('')}</div><div class="wt"><img class="logo" src="icon-180.png" width="92" height="92" alt=""><h1>Ein Kalender für alle</h1><p>Jedes Familienmitglied bekommt ein Foto und eine eigene Farbe. Danach trägst du Termine, Aufgaben und Einkäufe ein.</p><div><button class="btn pri" data-a="new" data-k="member">Erstes Mitglied anlegen</button><button class="btn" data-a="demo">Mit Beispielfamilie ansehen</button>${mode==='live'?`<label class="btn" for="restore">Sicherung laden</label><input class="vis" type="file" id="restore" accept=".json,application/json">`:''}</div>${mode==='nodb'?`<p class="mut">${self.eigenstaendig?'Dieser Browser erlaubt kein Speichern. Schalte den privaten Modus aus.':'Der Speicher ist hier nicht erreichbar. Öffne die App angemeldet in Claude, um eigene Daten zu speichern.'}</p>`:''}</div></div>`}

/* ---------- Rendern (gleicht das DOM ab, damit Fokus und Scrollposition bleiben) ---------- */
function morph(a,b){
  const A=[...a.childNodes],B=[...b.childNodes];
  B.forEach((n,i)=>{const o=A[i];if(!o)return a.append(n);if(o.nodeType!==n.nodeType||o.nodeName!==n.nodeName||(o.id||'')!==(n.id||''))return o.replaceWith(n);
    if(o.nodeType===3){if(o.data!==n.data)o.data=n.data;return}
    const act=o===document.activeElement;
    for(const x of[...o.attributes])if(!n.hasAttribute(x.name)&&x.name!=='open')o.removeAttribute(x.name);
    for(const x of n.attributes)if(o.getAttribute(x.name)!==x.value){o.setAttribute(x.name,x.value);if(x.name==='value'&&!act)o.value=x.value}
    if(o.type==='checkbox')o.checked=n.hasAttribute('checked');
    if(o.nodeName==='TEXTAREA'){if(!act&&o.value!==n.value)o.value=n.value;return}
    if(o.nodeName==='SELECT'){if(o.innerHTML!==n.innerHTML&&!act){const v=n.value;o.innerHTML=n.innerHTML;o.value=v}return}
    morph(o,n)});
  A.slice(B.length).forEach(n=>n.remove())}
const into=(el,h)=>{const t=document.createElement(el.tagName);t.innerHTML=h;morph(el,t)};
let lastKey='';
function render(){
  if(mode==='load'){if(slow)into(main,'<p class="load">Der Speicher antwortet noch nicht. Die App versucht es weiter.</p>');return}
  derive();const wel=mode==='nodb'||mode==='live'&&!mem().length;app.className=wel?'wel':'';
  if(wel){into(main,welcome());return}
  into(side,`<h2><img class="logo" src="icon-180.png" width="46" height="46" alt=""><span>${esc(fam().name||'Familie')}</span></h2>`+NAV.map(([k,l,i])=>`<button class="nav" data-a="go" data-v="${k}"${V.view===k?' aria-current="page"':''}>${ic(i)}<span>${l}</span></button>`).join('')+`<h3>Im Kalender zeigen</h3>`+mem().map(m=>`<button class="who${pref.hide.includes(m.id)?' off':''}" style="${cs(m)}" data-a="hide" data-id="${esc(m.id)}" aria-pressed="${!pref.hide.includes(m.id)}">${av(m)}<b>${esc(m.name)}</b><span class="tog">${ic('ck')}</span></button>`).join(''));
  const key=V.view+(V.view==='kalender'?pref.cal+V.at:'');if(key!==lastKey)main.replaceChildren();
  into(main,VIEW[V.view]());
  if(key!==lastKey){main.scrollTop=0;const g=main.querySelector('[data-tg]');if(g){const x=g.querySelector('[data-now]');g.scrollTop=pref.cal==='planer'?(x?x.offsetTop-150:0):7*56}lastKey=key}
}

/* ---------- Eingabeblätter ---------- */
const val=(l,h)=>`<div class="row"><label>${l}</label>${h}</div>`;
const inp=(f,t,v,x='')=>`<input id="f-${f}" data-f="${f}" type="${t}" value="${esc(v)}" ${x}>`;
const sw=(f,l,v)=>`<div class="row"><label for="f-${f}">${l}</label><input type="checkbox" role="switch" id="f-${f}" data-f="${f}"${v?' checked':''}></div>`;
const sel=(f,l,o,v)=>`<div class="row"><label for="f-${f}">${l}</label><select id="f-${f}" data-f="${f}">${o.map(([k,t])=>`<option value="${esc(k)}"${String(v)===String(k)?' selected':''}>${esc(t)}</option>`).join('')}</select></div>`;
const pick=(d,one)=>`<div class="grp"><div class="pick">${one?'':`<button type="button" data-a="who" data-id="" aria-pressed="${!d.who.length}"><span class="av" style="${cs(G)}">${ic('fam')}</span><span>Alle</span></button>`}${mem().map(m=>`<button type="button" data-a="who" data-id="${esc(m.id)}" aria-pressed="${one?d.who===m.id:d.who.includes(m.id)}" style="${cs(m)}">${av(m)}<span>${esc(m.name)}</span></button>`).join('')}</div></div>`;
const STERNE=[[0,'Keine'],[1,'1 Stern'],[2,'2 Sterne'],[3,'3 Sterne'],[4,'4 Sterne'],[5,'5 Sterne']];
const repGrp=d=>sel('rep','Wiederholen',Object.entries(REP),d.rep)+(d.rep!=='none'?val('Endet am',inp('until','date',d.until,'aria-label="Endet am"')):'');
const title=(d,p)=>`<input class="big" id="f-title" data-f="title" value="${esc(d.title)}" placeholder="${p}" autocomplete="off" maxlength="200" aria-label="Titel">`;
const ask=(q,o)=>`<div class="ask"><p>${q}</p>${o.map(([a,l,n])=>`<button type="button" class="del${n?' n':''}" data-a="${a}" data-v="${n||''}">${l}</button>`).join('')}</div>`;
function clash(d){if(d.allDay||d.start!==d.end||!d.who.length)return'';const n=dn(d.start),h=occ(n,n,e=>e.id!==sheet.id).filter(timed).filter(o=>mins(o.e.from)<mins(d.to)&&mins(o.e.to)>mins(d.from)&&whoOf(o.e).some(m=>d.who.includes(m.id)));
  return h.length?`<p class="warn">Zur gleichen Zeit: ${h.slice(0,3).map(o=>`${esc(ttl(o.e,o.s))} um ${o.e.from} (${esc(whoOf(o.e).filter(m=>d.who.includes(m.id)).map(m=>m.name).join(', '))})`).join('; ')}</p>`:''}
/* Vorschläge für Aufgaben: Titel, Wiederholung, Sterne, jede Person einzeln */
const VOR={kind:[['Zimmer aufräumen','weekly',2],['Bett machen','daily',1,1],['Zähne putzen','daily',0,1],['Hausaufgaben machen','weekdays',1,1],['Schulranzen packen','weekdays',1,1],['Tisch decken','daily',1],['Tisch abräumen','daily',1],['Spülmaschine ausräumen','daily',1],['Schmutzwäsche in den Korb bringen','weekly',1,1],['Eigene Wäsche einräumen','weekly',1,1],['Spielzeug wegräumen','daily',1],['Haustier füttern','daily',1],['Blumen gießen','weekly',1],['Altpapier wegbringen','weekly',2],['Beim Kochen helfen','none',2],['Beim Einkaufen helfen','none',2],['Schuhe ordentlich hinstellen','daily',1,1],['Instrument üben','weekdays',2],['Lesen','daily',1,1],['Brotdose ausräumen','weekdays',1,1]],
gross:[['Kochen','daily'],['Wocheneinkauf','weekly'],['Wäsche waschen','weekly'],['Wäsche zusammenlegen','weekly'],['Bügeln','weekly'],['Staubsaugen','weekly'],['Böden wischen','weekly'],['Bad putzen','weekly'],['Toilette putzen','weekly'],['Küche putzen','weekly'],['Staub wischen','weekly'],['Müll rausbringen','weekly'],['Spülmaschine einräumen','daily'],['Betten beziehen','biweekly'],['Kühlschrank reinigen','monthly'],['Backofen reinigen','monthly'],['Fenster putzen','monthly'],['Altglas wegbringen','monthly'],['Pausenbrote machen','weekdays'],['Katzenklo reinigen','daily'],['Rechnungen bezahlen','monthly'],['Garten oder Balkon pflegen','weekly'],['Auto putzen und aussaugen','monthly'],['Termine vereinbaren','none']]};
function vorschlag(d,s){if(s.id)return'';if(s.zu)return`<button type="button" class="btn" data-a="vorauf">Andere Aufgabe vorschlagen</button>`;const g=pref.vor==='gross'?'gross':'kind',l=vorlagen('aufgaben').filter(x=>x.g===g);
  return`<section style="display:grid;gap:10px"><h3>Vorschläge zum Antippen</h3><div class="seg">${[['kind','Für Kinder'],['gross','Für Erwachsene']].map(([k,l])=>`<button type="button" data-a="vorart" data-v="${k}" aria-pressed="${g===k}">${l}</button>`).join('')}</div><div style="display:flex;flex-wrap:wrap;gap:8px">${l.map(v=>`<button type="button" class="btn" style="font-size:15px;padding:0 14px" data-a="vor" data-id="${esc(v.id)}">${esc(v.t)}${v.s?`<span style="color:light-dark(#8a5a00,#ffc800)">${st(v.s)}</span>`:''}</button>`).join('')||'<p class="mut">Hier gibt es keine Vorschläge. Unter „Familie“ kannst du welche anlegen.</p>'}</div></section>`}
/* Vorschläge für Belohnungen: Titel, Sterne */
const BEL=[['Zeit zusammen',[['Spieleabend mit Wunschspiel',10],['Extra Gutenachtgeschichte',5],['Zusammen backen',10],['Eine Stunde Zeit nur mit Mama',15],['Bastelnachmittag',15],['Picknick',20],['Fahrradtour',20]]],
['Zu Hause bestimmen',[['Film für den Filmabend aussuchen',10],['Abendessen aussuchen',10],['Nachtisch aussuchen',8],['Musik im Auto bestimmen',5],['30 Minuten länger aufbleiben',10],['30 Minuten extra Medienzeit',10],['Eine Aufgabe aussetzen',15],['Frühstück im Bett',10],['Im Wohnzimmer übernachten',20],['Freunde einladen',20],['Übernachtungsparty',40]]],
['Ausflüge',[['Eis essen gehen',15],['Schwimmbad',30],['Kino',40],['Zoo oder Tierpark',50],['Minigolf',30],['Kletterhalle oder Trampolinpark',50],['Ausflugsziel aussuchen',40],['Freizeitpark',100]]],
['Kleine Extras',[['Kleine Überraschung',15],['Neues Buch',30],['Zeitschrift oder Comic',20],['Bastelmaterial',20],['Taschengeld-Bonus',25],['Kleines Spielzeug',40],['Größerer Wunsch',150]]]];
const belohnung=s=>s.id?'':`<h3>Vorschläge zum Antippen</h3>`+gruppen('belohnungen').map(([,g,l])=>`<section style="display:grid;gap:8px"><p class="mut">${g}</p><div style="display:flex;flex-wrap:wrap;gap:8px">${l.map(v=>`<button type="button" class="btn" style="font-size:15px;padding:0 14px" data-a="bel" data-id="${esc(v.id)}">${esc(v.t)}<span style="color:light-dark(#8a5a00,#ffc800)">${st(v.s||1)}</span></button>`).join('')}</div></section>`).join('');

const ESSEN=Object.entries({
'Nudeln':'Spaghetti Bolognese|Nudeln mit Tomatensoße|Spaghetti Carbonara|Lasagne|Gemüselasagne|Nudelauflauf|Makkaroni mit Käsesoße|Nudeln mit Pesto|Tortellini in Sahnesoße|Gnocchi mit Tomatensoße|Gnocchi-Pfanne mit Gemüse|Nudeln mit Lachs-Sahne-Soße|Nudeln mit Spinat|Nudeln mit Pilzsoße|Spaghetti aglio e olio|Penne all’arrabbiata|Nudeln mit Brokkoli|Nudelsalat|Schinkennudeln|Cannelloni|Ravioli|Nudeln mit Thunfisch',
'Kartoffeln':'Kartoffelpuffer mit Apfelmus|Bratkartoffeln mit Spiegelei|Pellkartoffeln mit Quark|Ofenkartoffeln mit Kräuterquark|Kartoffelgratin|Kartoffelauflauf|Kartoffelbrei mit Spinat und Ei|Kartoffelsalat mit Würstchen|Rösti|Tortilla española|Kartoffelgulasch|Pommes mit Gemüsesticks|Süßkartoffel-Wedges mit Dip|Knödel mit Soße|Schupfnudeln mit Sauerkraut|Kartoffelwaffeln|Senfeier mit Kartoffeln',
'Fleisch und Geflügel':'Schnitzel mit Pommes|Hähnchenschnitzel mit Kartoffelbrei|Frikadellen mit Kartoffeln|Gulasch mit Nudeln|Rouladen mit Rotkohl|Hähnchengeschnetzeltes mit Reis|Züricher Geschnetzeltes|Hühnerfrikassee mit Reis|Brathähnchen|Hähnchenkeulen aus dem Ofen|Chicken Nuggets mit Gemüse|Königsberger Klopse|Hackbraten|Bratwurst mit Sauerkraut|Currywurst mit Pommes|Leberkäse mit Spiegelei|Schweinebraten mit Knödeln|Sauerbraten|Kohlrouladen|Gefüllte Paprika|Cevapcici mit Reis|Putenpfanne mit Gemüse|Fleischkäse im Brötchen|Köttbullar mit Kartoffelbrei|Spare Ribs|Steak mit Salat|Krautwickel',
'Fisch':'Fischstäbchen mit Kartoffelbrei|Lachs mit Gemüse|Lachs mit Reis|Backfisch mit Remoulade|Fischfilet mit Kartoffeln|Fischfrikadellen|Garnelenpfanne|Forelle mit Petersilienkartoffeln|Schlemmerfilet|Matjes mit Pellkartoffeln|Fischsuppe|Fisch-Tacos',
'Reis und Asiatisch':'Gebratener Reis mit Ei|Gemüsecurry mit Reis|Hähnchencurry mit Reis|Süß-saures Hähnchen|Asiatische Nudelpfanne|Risotto|Pilzrisotto|Sushi|Sommerrollen|Frühlingsrollen|Butter Chicken|Reispfanne mit Gemüse|Paella|Poke Bowl|Ramen|Teriyaki-Lachs mit Reis|Tofu-Pfanne mit Reis|Pad Thai|Linsen-Dal mit Reis|Djuvec-Reis',
'Gemüse und vegetarisch':'Ofengemüse mit Feta|Gemüsepfanne|Ratatouille|Blumenkohl mit Käsesoße|Brokkoliauflauf|Spinatknödel|Zucchinipuffer|Gefüllte Zucchini|Auberginenauflauf|Käsespätzle|Linsen mit Spätzle|Falafel mit Hummus|Gemüsefrikadellen|Rahmspinat mit Ei|Chili sin Carne|Couscous mit Gemüse|Bulgur-Pfanne|Shakshuka|Kichererbsencurry|Halloumi mit Gemüse|Moussaka|Kürbis aus dem Ofen|Spargel mit Kartoffeln',
'Suppen und Eintöpfe':'Tomatensuppe|Kürbissuppe|Kartoffelsuppe|Linsensuppe|Hühnersuppe|Nudelsuppe|Gemüsesuppe|Erbsensuppe|Käse-Lauch-Suppe|Brokkolicremesuppe|Möhrensuppe|Gulaschsuppe|Chili con Carne|Minestrone|Bohneneintopf|Flädlesuppe|Maultaschen in Brühe|Zwiebelsuppe|Spargelcremesuppe|Grünkohleintopf|Rote-Linsen-Suppe',
'Pizza, Brot und Snacks':'Pizza|Flammkuchen|Quiche|Zwiebelkuchen|Pizzabrötchen|Burger|Hot Dogs|Döner selbst gemacht|Wraps|Tacos|Burritos|Quesadillas|Fajitas|Enchiladas|Sandwiches|Toast Hawaii|Croque|Brotzeit|Abendbrot|Belegte Brote mit Rohkost|Rührei mit Brot|Strammer Max|Omelett|Bagels|Bruschetta|Gemüsesticks mit Dips|Raclette|Käsefondue|Grillen',
'Salate':'Gemischter Salat|Griechischer Salat|Caesar Salad mit Hähnchen|Tomate mit Mozzarella|Couscous-Salat|Linsensalat|Thunfischsalat|Salat mit Schafskäse|Wurstsalat|Reissalat|Kichererbsensalat|Feldsalat mit Ei|Taco-Salat|Bohnensalat',
'Süßes':'Pfannkuchen|Kaiserschmarrn|Milchreis mit Zimt und Zucker|Grießbrei|Waffeln|Dampfnudeln|Germknödel|Apfelpfannkuchen|Pancakes|Arme Ritter|Quarkkeulchen|Süßer Reisauflauf|Quarkauflauf|Apfelstrudel|Crêpes|French Toast|Marillenknödel|Hefeklöße mit Heidelbeeren',
'Schnell und praktisch':'Reste|Essen gehen|Bestellen|Kantine oder Schulessen|Bei Oma und Opa|Tiefkühlpizza|Müsli mit Obst|Picknick|Unterwegs'}).map(([k,v])=>[k,v.split('|')]);
function speisen(d){const q=(d.neu||'').trim(),lo=q.toLowerCase(),n={};for(const m of Object.values(S.meals))for(const k of['lunch','dinner'])if(m[k])n[m[k]]=(n[m[k]]||0)+1;
  const own=Object.keys(n).sort((a,b)=>n[b]-n[a]).slice(0,12),row=x=>`<button type="button" class="ls" data-a="gericht" data-v="${esc(x)}" aria-current="${x===d.title}"><span>${esc(x)}</span>${x===d.title?ic('ck'):''}</button>`;
  const grp=[...(own.length?[['Gibt es bei euch öfter',own]]:[]),...gruppen('gerichte').map(([k,,l])=>[k,l.map(x=>x.t)])],cat=d.cat||'';
  const hit=grp.filter(([k])=>q||!cat||k===cat).map(([k,l])=>[k,l.filter(x=>!q||x.toLowerCase().includes(lo))]).filter(x=>x[1].length);
  return`<div class="grp"><input class="big" id="f-neu" data-f="neu" type="search" value="${esc(d.neu)}" placeholder="Suchen oder selbst eintragen" autocomplete="off" maxlength="200" aria-label="Gericht suchen oder selbst eintragen"></div>`+
  (q&&!hit.some(([,l])=>l.some(x=>x.toLowerCase()===lo))?`<button type="button" class="btn pri" data-a="gericht" data-v="${esc(q)}">„${esc(q)}“ eintragen</button>`:'')+
  (q?'':`<div style="display:flex;gap:8px;overflow-x:auto;scrollbar-width:none">${['',...grp.map(x=>x[0])].map(k=>`<button type="button" class="btn${k===cat?' pri':''}" style="flex:none;font-size:15px;padding:0 14px" data-a="kat" data-v="${esc(k)}" aria-pressed="${k===cat}">${k||'Alle'}</button>`).join('')}</div><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn" style="flex:1" data-a="zufall">Überrasch mich</button>${d.title?`<button type="button" class="btn" style="flex:1;color:var(--red)" data-a="gericht" data-v="">Eintrag entfernen</button>`:''}</div>`)+
  hit.map(([k,l])=>`<section style="display:grid;gap:8px"><h3>${esc(k)}</h3><div class="grp" style="padding:6px;display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr))">${l.map(row).join('')}</div></section>`).join('')}
/* Vorlagen: feste Liste plus eigene Änderungen (settings/gerichte, settings/aufgaben, settings/belohnungen) */
const ART={gerichte:{n:'Gerichte',e:'Gericht',g:ESSEN.map(x=>[x[0],x[0]]),v:ESSEN.flatMap(([g,l])=>l.map(t=>({g,t})))},
  aufgaben:{n:'Aufgaben',e:'Aufgabe',g:[['kind','Für Kinder'],['gross','Für Erwachsene']],v:Object.entries(VOR).flatMap(([g,l])=>l.map(([t,r,s,e])=>({g,t,r,s:s||0,e:!!e})))},
  belohnungen:{n:'Belohnungen',e:'Belohnung',g:BEL.map(x=>[x[0],x[0]]),v:BEL.flatMap(([g,l])=>l.map(([t,s])=>({g,t,s})))}};
for(const a in ART)ART[a].v.forEach(x=>x.id='s'+hash(a+'|'+x.g+'|'+x.t));
function vorlagen(art,alle){const o=S.settings[art]||{},A=ART[art],fest=new Set(A.v.map(x=>x.id)),gs=A.g.map(x=>x[0]);
  return[...A.v.map(x=>({...x,...o[x.id]})),...Object.entries(o).filter(([id,x])=>!fest.has(id)&&x&&x.t).map(([id,x])=>({...x,id}))].filter(x=>alle||!x.weg)
    .map(x=>({...x,t:String(x.t),g:gs.includes(x.g)?x.g:gs[0],s:Math.max(0,Math.round(+x.s)||0),r:REP[x.r]?x.r:'none',e:!!x.e}))}
const setVor=(art,o)=>S.settings[art]?patch('settings',art,o):put('settings',art,o);
const gruppen=art=>{const v=vorlagen(art);return ART[art].g.map(([k,l])=>[k,l,v.filter(x=>x.g===k)]).filter(x=>x[2].length)};
const setMeal=(day,k,v)=>S.meals[day]?patch('meals',day,{[k]:v}):put('meals',day,{lunch:'',dinner:'',cook:'',[k]:v});
function verwalten(d,s){const A=ART[d.art];if(s.ask==='zurueck')return ask('Alle gelöschten Einträge wieder anzeigen?',[['vzurueck','Zurückholen',1],['unask','Abbrechen',1]]);
  const q=(d.neu||'').trim().toLowerCase(),weg=vorlagen(d.art,1).filter(x=>x.weg).length,gr=gruppen(d.art).map(([k,l,v])=>[l,v.filter(x=>!q||x.t.toLowerCase().includes(q))]).filter(x=>x[1].length);
  const info=x=>d.art==='aufgaben'?[x.r==='none'?'':REP[x.r],x.e?'jede Person einzeln':''].filter(Boolean).join(', '):'';
  return`<button type="button" class="btn pri" data-a="vneu">${ic('plus')}${A.e} hinzufügen</button><div class="grp"><input class="big" id="f-neu" data-f="neu" type="search" value="${esc(d.neu)}" placeholder="Suchen" autocomplete="off" aria-label="Suchen"></div><p class="mut">Zum Ändern antippen, mit dem Kreuz löschen. Schon geplante Einträge bleiben, wie sie sind.</p>`+
  (gr.map(([l,v])=>`<section style="display:grid;gap:8px"><h3>${l}</h3><div class="grp card" style="display:block;padding:2px 6px 2px 16px;${cs({color:'#0062e6'})}">${v.map(x=>`<div class="tk"><button type="button" class="tt" data-a="vedit" data-id="${esc(x.id)}">${esc(x.t)}${info(x)?`<small>${info(x)}</small>`:''}</button>${d.art!=='gerichte'&&x.s?st(x.s):''}<button type="button" style="width:44px;height:44px;display:grid;place-items:center;flex:none;color:var(--red)" data-a="vweg" data-id="${esc(x.id)}" aria-label="Löschen: ${esc(x.t)}">${ic('x').replace('class="i"','class="i" style="width:19px"')}</button></div>`).join('')}</div></section>`).join('')||'<p class="mut">Nichts gefunden.</p>')+
  (weg?`<button type="button" class="btn" data-a="vfrag">${weg===1?'1 gelöschten Eintrag':weg+' gelöschte Einträge'} zurückholen</button>`:'')+'<div style="height:70px"></div>'}
function vorlage(d,s){const a=d.art;return`<div class="grp">${title(d,ART[a].e)}${sel('g',a==='aufgaben'?'Für wen':'Gruppe',ART[a].g,d.g)}</div>`+
  (a==='aufgaben'?`<div class="grp">${sel('r','Wiederholen',Object.entries(REP),d.r)}${sel('s','Sterne als Belohnung',STERNE,d.s)}${sw('e','Jede Person hakt einzeln ab',d.e)}</div>`:a==='belohnungen'?`<div class="grp">${val('Kostet Sterne',inp('s','number',d.s,'min="1" max="999" inputmode="numeric" aria-label="Sterne"'))}</div>`:'')+(s.id?`<button type="button" class="del" data-a="vweg" data-id="${esc(s.id)}">Löschen</button>`:'')}
const TITLE={vorlagen:['Vorlagen'],vorlage:['Neue Vorlage','Vorlage ändern'],gericht:['Gericht auswählen'],event:['Neuer Termin','Termin'],task:['Neue Aufgabe','Aufgabe'],member:['Neues Mitglied','Mitglied'],list:['Neue Liste','Liste'],reward:['Neue Belohnung','Belohnung'],note:['Neue Notiz'],search:['Suchen'],ingr:['Zutaten'],ics:['Kalender importieren'],apple:['An Apple Kalender']};
const BODY={
vorlagen:verwalten,vorlage,
gericht:d=>`<p class="mut" style="text-align:center">${fmt(dn(d.day),{weekday:'long',day:'numeric',month:'long'})}, ${d.k==='lunch'?'mittags':'abends'}</p>`+speisen(d),
event(d,s){const q=s.ask;if(q==='save')return ask('Dieser Termin wiederholt sich. Was möchtest du ändern?',[['saveone','Nur diesen Termin',1],['saveall','Alle Termine der Serie',1]]);
  if(q==='del')return ask('Dieser Termin wiederholt sich. Was möchtest du löschen?',[['delone','Nur diesen Termin'],['delfrom','Diesen und alle folgenden'],['delall','Die ganze Serie']]);
  return kind(s)+`<div class="grp">${title(d,'Titel')}<input id="f-place" data-f="place" value="${esc(d.place)}" placeholder="Ort" autocomplete="off" maxlength="200" aria-label="Ort"></div>`+pick(d)+`<div class="grp">${sw('count','Bei „Wir freuen uns auf“ zeigen',d.count)}</div>`+
  `<div class="grp">${sw('allDay','Ganztägig',d.allDay)}${val('Beginn',`<span class="dt">${inp('start','date',d.start,'aria-label="Beginn, Datum"')}${d.allDay?'':inp('from','time',d.from,'aria-label="Beginn, Uhrzeit"')}</span>`)}${val('Ende',`<span class="dt">${inp('end','date',d.end,`min="${d.start}" aria-label="Ende, Datum"`)}${d.allDay?'':inp('to','time',d.to,'aria-label="Ende, Uhrzeit"')}</span>`)}</div>`+clash(d)+
  `<div class="grp">${repGrp(d)}</div><div class="grp"><textarea id="f-note" data-f="note" rows="3" placeholder="Notizen" aria-label="Notizen" maxlength="4000">${esc(d.note)}</textarea></div>`+(s.id?`<button type="button" class="del" style="color:var(--tint)" data-a="apple1">Gesicherten Termin an Apple Kalender übergeben</button><button type="button" class="del" data-a="delete">Termin löschen</button>`:'')},
task(d,s){return kind(s)+`<div class="grp">${title(d,'Eigene Aufgabe eintragen')}</div>`+vorschlag(d,s)+pick(d)+
  `<div class="grp">${val('Datum',`<span class="dt">${inp('date','date',d.date,'aria-label="Datum"')}${d.date?inp('time','time',d.time,'aria-label="Uhrzeit, optional"'):''}</span>`)}${d.date?repGrp(d):''}${d.who.length!==1?sw('each','Jede Person hakt einzeln ab',d.each):''}${sel('stars','Sterne als Belohnung',STERNE,d.stars)}</div><div class="grp"><textarea id="f-note" data-f="note" rows="3" placeholder="Notizen" aria-label="Notizen" maxlength="4000">${esc(d.note)}</textarea></div>`+(s.id?`<button type="button" class="del" data-a="delete">Aufgabe löschen</button>`:'')},
member(d,s){if(s.ask==='del')return ask(`${esc(d.name)} wirklich entfernen? Termine und Aufgaben bleiben erhalten, die Zuordnung und das Foto gehen verloren.`,[['delall','Mitglied entfernen'],['unask','Behalten',1]]);
  const used=new Set(mem().filter(m=>m.id!==s.id).map(m=>m.color)),p=palette(used);if(!p.includes(d.color))p.push(d.color);
  return`<div class="ph0" style="${cs(d)}">${crop?`<div class="crop" id="crop"><img src="${crop.src}" alt="Ausschnitt verschieben" style="${cropCss()}"></div><input type="range" id="zoom" min="1" max="4" step="0.01" value="${crop.z}" aria-label="Foto vergrößern"><p class="mut">Foto verschieben, Regler zum Vergrößern</p>`:av(d.nophoto?{...d,photo:'',demo:''}:d)}
  <div><label class="btn" for="f-photo">${crop||photo(d)&&!d.nophoto?'Anderes Foto':'Foto auswählen'}</label><input class="vis" type="file" id="f-photo" accept="image/*"> ${crop||photo(d)&&!d.nophoto?'<button type="button" class="btn" data-a="nophoto">Entfernen</button>':''}</div></div>
  <div class="grp"><input class="big" id="f-name" data-f="name" value="${esc(d.name)}" placeholder="Name" autocomplete="off" maxlength="40" aria-label="Name">${val('Geburtstag',inp('birthday','date',d.birthday,'aria-label="Geburtstag"'))}</div>
  <div class="grp"><div class="sw" role="group" aria-label="Farbe">${p.map(c=>{const o=mem().find(m=>m.id!==s.id&&m.color===c);return`<button type="button" style="${cs({color:c})}" data-a="color" data-v="${c}" aria-pressed="${d.color===c}" ${o?'disabled':''} aria-label="${(PAL.find(x=>x[0]===c)||[0,'Farbe '+c])[1]}${o?', vergeben an '+esc(o.name):''}">${o?esc(o.name.slice(0,1).toUpperCase()):d.color===c?ic('ck'):''}</button>`}).join('')}</div></div>`+(s.id?`<button type="button" class="del" data-a="delete">Mitglied entfernen</button>`:'')},
list:(d,s)=>`<div class="grp"><input class="big" id="f-name" data-f="name" value="${esc(d.name)}" placeholder="Name der Liste" autocomplete="off" maxlength="60" aria-label="Name"></div>${s.id?'<button type="button" class="del" data-a="delete">Liste mit allen Einträgen löschen</button>':''}`,
reward:(d,s)=>`<div class="grp">${title(d,'Eigene Belohnung eintragen')}${val('Kostet Sterne',inp('cost','number',d.cost,'min="1" max="999" inputmode="numeric" aria-label="Sterne"'))}</div>${belohnung(s)}${s.id?'<button type="button" class="del" data-a="delete">Belohnung löschen</button>':''}`,
note:d=>`<div class="grp"><textarea id="f-text" data-f="text" rows="4" placeholder="Nachricht" aria-label="Nachricht" maxlength="500">${esc(d.text)}</textarea></div>${pick(d,true)}`,
ingr:d=>`<div class="grp"><textarea id="f-text" data-f="text" rows="9" placeholder="Eine Zutat pro Zeile" aria-label="Zutaten" maxlength="4000">${esc(d.text)}</textarea></div><p class="mut">Landet auf der Einkaufsliste.</p>`,
ics:(d,s)=>`<p>Wähle eine Kalenderdatei mit der Endung .ics und für wen die Termine gelten.</p>${pick(d)}<div class="ph0"><label class="btn" for="f-ics">${s.ics?'Andere Datei':'Datei auswählen'}</label><input class="vis" type="file" id="f-ics" accept=".ics,text/calendar"></div>${s.ics?`<p class="warn">${s.ics.events.length} Termine gefunden. Schon importierte werden aktualisiert.${s.ics.odd?` ${s.ics.odd} ungewöhnliche Serien kommen nur als einzelner Termin.`:''}${s.ics.cut?' Übernommen werden die ersten 400 ab heute.':''}</p>`:''}${s.prog?`<p>${s.prog}</p>`:''}`,
apple(d,s){const n=appleList(d).length;return`<p>Wähle, wessen Termine in den Apple Kalender sollen.</p>${pick(d)}<div class="grp">${sel('alarm','Erinnerung',ALARM,d.alarm)}${sw('fresh','Nur neue und geänderte',d.fresh)}${sw('imp','Auch importierte Termine',d.imp)}</div><p class="${n?'warn':'mut'}">${n===1?'1 Eintrag wird übergeben.':n?n+' Einträge werden übergeben.':'Nichts zu übergeben.'}</p><p class="mut">Du erhältst eine Kalenderdatei. Öffne sie auf dem iPad und füge die Termine deinem Kalender hinzu. Bei ganztägigen Terminen kommt die Erinnerung am Vorabend um 18 Uhr. Änderungen und Löschungen im Apple Kalender kommen nicht hierher zurück.</p>`},
search(d){const q=(d.q||'').trim().toLowerCase(),t=today();if(!q)return sb(d)+'<p class="mut">Durchsucht Termine, Aufgaben und Listen.</p>';
  const ev=EV.filter(e=>[e.title,e.place,e.note,...whoOf(e).map(m=>m.name)].join(' ').toLowerCase().includes(q)).map(e=>{if((e.rep||'none')==='none')return{e,s:dn(e.start),t:dn(e.start)+lenOf(e)};for(let n=Math.max(t,dn(e.start)),i=0;i<370;i++,n++)if(startsOn(e,n))return{e,s:n,t:n+lenOf(e)};return{e,s:dn(e.start),t:dn(e.start)+lenOf(e)}}).sort((a,b)=>(a.s<t)-(b.s<t)||Math.abs(a.s-t)-Math.abs(b.s-t)).slice(0,40);
  const ta=T().filter(x=>[x.title,x.note].join(' ').toLowerCase().includes(q)).slice(0,20),it=Object.values(S.items).filter(x=>x.text.toLowerCase().includes(q)).slice(0,20);
  return sb(d)+(ev.length?`<h3>Termine</h3><div class="grp">${ev.map(resRow).join('')}</div>`:'')+(ta.length?`<h3>Aufgaben</h3><div class="grp">${ta.map(x=>`<button class="res" data-a="task" data-id="${esc(x.id)}"><i style="${cs(whoOf(x)[0]||G)}"></i><span><b>${esc(x.title)}</b><small>${x.date?fmt(dn(x.date),{day:'numeric',month:'long'}):'Ohne Datum'}</small></span></button>`).join('')}</div>`:'')+(it.length?`<h3>Listen</h3><div class="grp">${it.map(x=>`<p class="row">${esc(x.text)}<span class="mut">${esc((lists().find(l=>l.id===x.list)||{}).name)}</span></p>`).join('')}</div>`:'')+(ev.length+ta.length+it.length?'':'<p class="mut">Nichts gefunden.</p>')}};
const sb=d=>`<div class="grp"><input class="big" id="f-q" data-f="q" type="search" value="${esc(d.q)}" placeholder="Suchen" autocomplete="off" aria-label="Suchbegriff"></div>`;
const ALARM=[['','Keine'],['0','Zum Beginn'],['15','15 Minuten vorher'],['30','30 Minuten vorher'],['60','1 Stunde vorher'],['1440','1 Tag vorher']];
const vev=(e,al)=>vevent(e,whoOf(e).map(m=>m.name),al);
const sent=()=>(S.settings.apple||{}).sent||{};
const key=e=>e.id.replace(':','-');
function appleList(d){const t=today();return EV.filter(e=>(d.imp||!e.uid)&&(!d.who.length||!whoOf(e).length||whoOf(e).some(m=>d.who.includes(m.id)))&&((e.rep||'none')==='none'?dn(e.start)+lenOf(e)>=t:!e.until||dn(e.until)>=t)).map(e=>{const v=vev(e,d.alarm);return{k:key(e),v,h:hash(v.join('\n'))}}).filter(x=>!d.fresh||sent()[x.k]!==x.h)}
async function handOver(list,name){if(!list.length){toast('Nichts zu übergeben');return false}
  const dl=await self.claude?.use?.('downloads');if(!dl){toast('Dateien lassen sich hier nicht sichern. Öffne die App in Safari auf claude.ai.');return false}
  try{await dl.save({filename:name,data:new Blob([toICS(list.map(x=>x.v))],{type:'text/calendar'})})}catch(e){console.warn(e);toast('Die Datei wurde nicht gesichert');return false}
  const m={};list.forEach(x=>m[x.k]=x.h);await(S.settings.apple?patch('settings','apple',{sent:m}):put('settings','apple',{sent:m}));toast('Kalenderdatei erstellt. Jetzt öffnen und hinzufügen.');return true}
const kind=s=>s.id?'':`<div class="seg">${[['event','Termin'],['task','Aufgabe']].map(([k,l])=>`<button type="button" data-a="kind" data-v="${k}" aria-pressed="${s.kind===k}">${l}</button>`).join('')}</div>`;
function draw(){if(!sheet)return;const s=sheet,ro=s.kind==='search'||s.kind==='vorlagen';
  into(dlg,`<header><button type="button" data-a="close">${ro?'':'Abbrechen'}</button><h3>${s.kind==='vorlagen'?ART[s.d.art].n:TITLE[s.kind][s.id?1:0]}</h3><button type="button" data-a="${ro?'close':'save'}" ${busy?'disabled':''}>${ro?'Fertig':busy?'Sichert …':s.kind==='ics'?'Importieren':s.kind==='apple'?'Übergeben':'Fertig'}</button></header><div class="bd">${BODY[s.kind](s.d,s)}</div>`);if(toastEl.className)dlg.append(toastEl)}
function open(s,focus){sheet=s;crop=null;busy=false;dlg.replaceChildren();draw();if(!dlg.open)dlg.showModal();const f=focus&&dlg.querySelector('#f-'+focus);if(f)f.focus();else{dlg.tabIndex=-1;dlg.focus()}}
function close(){if(sheet?.kind==='vorlage'){const z=sheet.back;open({kind:'vorlagen',d:{art:sheet.d.art,neu:z?.neu||''}});const b=dlg.querySelector('.bd');if(b&&z)b.scrollTop=z.top;return}sheet=null;crop=null;busy=false;if(toastEl.parentNode===dlg)document.body.append(toastEl);if(dlg.open)dlg.close()}
function blank(k,n=V.view==='kalender'||V.view==='aufgaben'?V.at:today(),from,who=[]){const h=from??Math.min(22*60,(Math.floor(nowMin()/60)+1)*60);
  return{event:{title:'',place:'',start:iso(n),end:iso(n),allDay:false,from:hm(h),to:hm(Math.min(h+60,1439)),who,rep:'none',until:'',ex:[],note:'',count:false},task:{title:'',who,date:iso(n),time:'',rep:'none',until:'',each:false,stars:0,note:'',done:{}},member:{name:'',birthday:'',color:palette(new Set(mem().map(m=>m.color))).find(c=>!mem().some(m=>m.color===c)),order:Date.now()},list:{name:'',order:Date.now()},reward:{title:'',cost:10,used:{}},note:{text:'',who:mem()[0]?.id||''},ingr:{text:''},ics:{who:[]},apple:{who:[],alarm:pref.alarm??'30',fresh:true,imp:false},search:{q:''}}[k]}
const zurueck=()=>({neu:sheet.d.neu||'',top:dlg.querySelector('.bd')?.scrollTop||0});
const FOC={event:'title',list:'name',note:'text',ingr:'text',search:'q',member:'name'};

/* ---------- Foto-Zuschnitt ---------- */
const CR=230;
function cropCss(){const c=crop,s=CR/Math.min(c.w,c.h)*c.z;c.x=Math.min(0,Math.max(CR-c.w*s,c.x));c.y=Math.min(0,Math.max(CR-c.h*s,c.y));return`width:${c.w}px;height:${c.h}px;transform:translate(${c.x}px,${c.y}px) scale(${s})`}
function loadPhoto(f){const u=URL.createObjectURL(f),im=new Image;im.onload=()=>{const w=im.naturalWidth,h=im.naturalHeight,s=CR/Math.min(w,h);crop={src:u,im,w,h,z:1,x:(CR-w*s)/2,y:(CR-h*s)/2};if(sheet)sheet.d.nophoto=false;draw()};im.onerror=()=>toast('Dieses Bild lässt sich nicht öffnen. Bitte JPEG oder PNG wählen.');im.src=u}
function cropBlob(){const c=crop,s=CR/Math.min(c.w,c.h)*c.z,cv=document.createElement('canvas');cv.width=cv.height=640;const k=640/CR,x=cv.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,640,640);x.drawImage(c.im,c.x*k,c.y*k,c.w*s*k,c.h*s*k);return new Promise((ok,no)=>cv.toBlob(b=>b?ok(b):no(new Error('Bild')),'image/jpeg',.88))}

/* ---------- Sichern und Löschen ---------- */
async function save(scope){
  const s=sheet,d=s.d;if(busy)return;const k=s.kind;
  const need={event:'title',task:'title',member:'name',list:'name',reward:'title',note:'text',ingr:'text',vorlage:'title'}[k];
  if(need&&!String(d[need]||'').trim()){toast({title:'Bitte einen Titel eingeben',name:'Bitte einen Namen eingeben',text:'Bitte etwas eingeben'}[need]);dlg.querySelector('#f-'+need)?.focus();return}
  if(k==='gericht')return(d.neu||'').trim()?A.gericht({v:d.neu.trim()}):close();
  let job;
  if(k==='event'){
    if(!d.start||!d.end||!d.allDay&&(!d.from||!d.to))return toast('Bitte Datum und Uhrzeit angeben');
    if(dn(d.end)<dn(d.start)||!d.allDay&&d.start===d.end&&mins(d.to)<=mins(d.from))return toast('Das Ende muss nach dem Beginn liegen');
    if(d.until&&dn(d.until)<dn(d.start))return toast('Die Wiederholung endet vor dem Beginn');
    const o=s.id&&S.events[s.id];
    if(o&&(o.rep||'none')!=='none'&&!scope){if(d.rep===o.rep&&d.until===(o.until||'')){s.ask='save';return draw()}scope='all'}
    const e={...d,title:d.title.trim()};if(e.rep==='none')e.until='';
    if(scope==='one')job=async()=>await put('events',uid(),{...e,rep:'none',until:'',ex:[]})&&await patch('events',s.id,{ex:[...(o.ex||[]),iso(s.occ)]});
    else if(scope==='all'){const sh=dn(d.start)-s.occ,st=dn(o.start)+sh;job=()=>put('events',s.id,{...e,start:iso(st),end:iso(st+lenOf(d)),ex:(o.ex||[]).map(x=>iso(dn(x)+sh))})}
    else job=()=>put('events',s.id||uid(),e)}
  else if(k==='task'){if(!d.date){d.rep='none';d.until='';d.time=''}const e={...d,title:d.title.trim(),stars:+d.stars||0};if(e.who.length===1)e.each=false;if(s.id)delete e.done;job=()=>s.id?patch('tasks',s.id,e):put('tasks',uid(),e)}
  else if(k==='member')job=async()=>{const e={...d,name:d.name.trim()},old=e.photo||'';delete e.nophoto;
    if(crop){const b=await cropBlob();if(mode==='demo')e.demo=await new Promise(r=>{const f=new FileReader;f.onload=()=>r(f.result);f.readAsDataURL(b)});
      else{if(!assets)assets=await self.claude?.use?.('assets');if(!assets)throw new Error('Foto-Speicher nicht erreichbar');e.photo=(await assets.upload(b)).id}}
    else if(d.nophoto){e.photo='';delete e.demo}
    const ok=await put('members',s.id||uid(),e);if(ok&&old&&old!==e.photo&&assets)assets.delete(old).catch(()=>{});return ok};
  else if(k==='list'){const id=s.id||uid();job=async()=>{const ok=await put('lists',id,{...d,name:d.name.trim()});if(ok){pref.list=id;savePref()}return ok}}
  else if(k==='reward')job=()=>{const e={title:d.title.trim(),cost:Math.max(1,Math.round(+d.cost)||1)};return s.id?patch('rewards',s.id,e):put('rewards',uid(),{...e,used:{}})};
  else if(k==='vorlage')job=()=>setVor(d.art,{[s.id||'e'+uid()]:{t:d.title.trim(),g:d.g,r:d.r,s:d.art==='belohnungen'?Math.max(1,Math.round(+d.s)||1):+d.s||0,e:!!d.e,weg:false}});
  else if(k==='note')job=()=>put('notes',uid(),{text:d.text.trim(),who:d.who,at:Date.now()});
  else if(k==='ingr')job=async()=>{let ok=true,i=0;for(const x of d.text.split('\n').map(x=>x.trim()).filter(Boolean).slice(0,60))ok=await put('items',uid(),{list:'einkauf',text:x.slice(0,200),done:false,at:Date.now()+i++})&&ok;if(ok)toast('Auf der Einkaufsliste');return ok};
  else if(k==='apple'){pref.alarm=d.alarm;savePref();job=()=>handOver(appleList(d),'Familienkalender.ics')}
  else if(k==='ics'){if(!s.ics?.events.length)return toast('Bitte zuerst eine Kalenderdatei auswählen');job=async()=>{let i=0;const n=s.ics.events.length;while(s.ics.events.length){const{rid,...e}=s.ics.events[0],id=e.uid?'i'+hash(e.uid+'|'+rid):uid(),o=S.events[id];if(rid)e.uid+='-'+rid;if(!await put('events',id,{...e,who:d.who.length?d.who:o?.who||[],count:o?.count||false}))return false;s.ics.events.shift();i++;if(i%10===0){s.prog=`${i} von ${n} übernommen`;draw()}if(mode==='live')await new Promise(r=>setTimeout(r,120))}toast(n+' Termine importiert');return true}}
  busy=true;draw();let ok=false;try{ok=await job()}catch(e){console.warn(e);toast(crop?'Das Foto konnte nicht gespeichert werden. '+(e?.message||''):'Nicht gespeichert. Bitte noch einmal versuchen.')}
  if(sheet!==s)return;busy=false;if(ok){close();render()}else draw()}
async function erase(scope){const s=sheet,id=s.id;
  if(s.kind==='event'){const o=S.events[id];if(!o)return close();
    if((o.rep||'none')!=='none'&&!scope){s.ask='del';return draw()}close();
    if(scope==='one'){if(await patch('events',id,{ex:[...(o.ex||[]),iso(s.occ)]}))toast('Termin gelöscht',()=>patch('events',id,{ex:o.ex||[]}))}
    else if(scope==='from'&&s.occ>dn(o.start)){if(await patch('events',id,{until:iso(s.occ-1)}))toast('Termine gelöscht',()=>patch('events',id,{until:o.until||''}))}
    else remove('events',id,'Termin')}
  else if(s.kind==='task'){close();const t=S.tasks[id];if(t.stars&&Object.values(t.done||{}).some(Boolean)){if(await patch('tasks',id,{gone:true}))toast('Aufgabe gelöscht',()=>patch('tasks',id,{gone:false}))}else remove('tasks',id,'Aufgabe')}
  else if(s.kind==='reward'){close();if(await patch('rewards',id,{gone:true}))toast('Belohnung gelöscht',()=>patch('rewards',id,{gone:false}))}
  else if(s.kind==='list'){close();const l=S.lists[id],it=items(id);pref.list='einkauf';savePref();if(!await del('lists',id))return;for(const x of it)await del('items',x.id);toast('Liste gelöscht',async()=>{await put('lists',id,l);for(const{id:i,...x}of it)await put('items',i,x)})}
  else if(s.kind==='member'){if(!scope){s.ask='del';return draw()}close();const p=S.members[id].photo;if(await del('members',id)){toast('Mitglied entfernt');if(p&&assets)assets.delete(p).catch(()=>{})}}}

/* ---------- Aktionen ---------- */
const go=v=>{V.view=v;if(v!=='kalender')V.at=today();if(location.hash.slice(1)!==v)location.hash=v;render()};
const step=n=>{const c=V.view==='kalender'?pref.cal:V.view==='essen'?'woche':'tag';V.at=c==='tag'?V.at+n:c==='woche'?V.at+7*n:addM(V.at,n);render()};
const A={
  go:e=>go(e.v),step:e=>step(+e.n),now(){V.at=today();lastKey='';render()},cal(e){pref.cal=e.v;savePref();render()},
  day(e){V.at=+e.n;pref.cal='tag';savePref();go('kalender')},
  hide(e){pref.hide=pref.hide.includes(e.id)?pref.hide.filter(x=>x!==e.id):[...pref.hide,e.id];savePref();render()},
  ev(e){if(e.id.startsWith('b:'))return A.member({id:e.id.slice(2)});const o=S.events[e.id];if(!o)return;const s=+e.s,l=lenOf(o);open({kind:'event',id:e.id,occ:s,d:{...blank('event'),...structuredClone(o),start:iso(s),end:iso(s+l)}})},
  task(e){const t=S.tasks[e.id];if(t)open({kind:'task',id:e.id,d:{...blank('task'),...structuredClone(t)}})},
  member(e){const m=S.members[e.id];if(m)open({kind:'member',id:e.id,d:{...structuredClone(m),color:okc(m.color)}})},
  reward(e){open({kind:'reward',id:e.id,d:{...S.rewards[e.id]}})},edlist(e){open({kind:'list',id:e.id,d:{...S.lists[e.id]}})},
  new(e){open({kind:e.k,d:blank(e.k)},FOC[e.k])},note(){open({kind:'note',d:blank('note')},'text')},search(){open({kind:'search',d:{q:''}},'q')},
  slot(e,ev,el){const m=Math.floor((ev.clientY-el.getBoundingClientRect().top)/56*2)*30;open({kind:'event',d:blank('event',+e.n,Math.max(0,Math.min(1410,m)),e.m?[e.m]:[])},'title')},
  cellnew(e){open({kind:'event',d:blank('event',+e.n,undefined,e.m?[e.m]:[])},'title')},
  tick(e){const t=S.tasks[e.id];if(t)patch('tasks',e.id,{done:{[e.k]:(t.done||{})[e.k]?null:iso(today())}})},
  item(e){patch('items',e.id,{done:!S.items[e.id].done})},list(e){pref.list=e.id;savePref();render()},
  rm:e=>remove(e.c,e.id,e.l),
  async clear(e){const d=items(e.id).filter(x=>x.done);for(const x of d)await del('items',x.id);toast('Erledigte entfernt',async()=>{for(const{id,...x}of d)await put('items',id,x)})},
  async redeem(e){const r=S.rewards[e.id],k=uid(),m=M(e.m);if((stars()[e.m]||0)<r.cost)return;if(await patch('rewards',e.id,{used:{[k]:{m:e.m,c:r.cost,d:iso(today())}}}))toast(`${m.name}: ${r.title}`,()=>patch('rewards',e.id,{used:{[k]:null}}))},
  demo(){S=structuredClone(demoData());mode='demo';go('heute')},leave(){const old=S;S=live;mode=db?'live':'nodb';if(old===S)S=live;lastKey='';V.view='heute';render()},
  async logo(){const dl=await self.claude?.use?.('downloads');if(!dl)return toast('Halte das Logo gedrückt, um es zu sichern');try{const r=await fetch('logo.png');if(!r.ok)throw 0;await dl.save({filename:'Familie-Logo.png',data:await r.blob()})}catch(e){if(e?.code!=='declined')toast('Halte das Logo gedrückt, um es zu sichern')}},
  async backup(){if(busyB)return;busyB=true;toast('Sicherung wird erstellt …');try{
    const f={};let miss=0;for(const m of mem())if(m.photo){try{const r=await fetch(blobUrl(m.photo));if(!r.ok)throw 0;const b=await r.blob();f[m.photo]=await new Promise((ok,no)=>{const x=new FileReader;x.onload=()=>ok(x.result);x.onerror=no;x.readAsDataURL(b)})}catch{miss++}}
    const dl=await self.claude?.use?.('downloads');if(!dl)throw 0;
    await dl.save({filename:`Familie-Sicherung-${iso(today())}.json`,data:JSON.stringify({format:'familienkalender',version:1,daten:Object.fromEntries(COLS.map(c=>[c,S[c]])),fotos:f})});
    toast(miss?`Gesichert, aber ${miss===1?'ein Foto fehlt':miss+' Fotos fehlen'}`:'Sicherung erstellt')
  }catch(e){console.warn(e);toast('Die Sicherung wurde nicht gespeichert')}busyB=false},
  apple1(){const e=EV.find(x=>x.id===sheet.id);if(e){const v=vev(e,pref.alarm??'30');handOver([{k:key(e),v,h:hash(v.join('\n'))}],'Termin.ics')}},
  close,save:()=>save(),saveone:()=>save('one'),saveall:()=>save('all'),delete:()=>erase(),delone:()=>erase('one'),delfrom:()=>erase('from'),delall:()=>erase('all'),unask(){sheet.ask='';draw()},
  kind(e){const o=sheet.d,n=blank(e.v);if(sheet.kind===e.v)return;n.title=o.title;n.who=o.who;n.note=o.note;const x=o.start||o.date||n.start||n.date;if(e.v==='event')n.start=n.end=x;else n.date=x;sheet.kind=e.v;sheet.d=n;draw()},
  who(e){const d=sheet.d;if(sheet.kind==='note')d.who=e.id;else if(!e.id)d.who=[];else d.who=d.who.includes(e.id)?d.who.filter(x=>x!==e.id):[...d.who,e.id];draw()},
  vorart(e){pref.vor=e.v;savePref();draw()},vorauf(){sheet.zu=false;draw()},
  vor(e){const v=vorlagen('aufgaben').find(x=>x.id===e.id),d=sheet.d;if(!v)return;d.title=v.t;d.rep=v.r;d.until='';d.stars=v.s;d.each=v.e;if(!d.date&&d.rep!=='none')d.date=iso(today());sheet.zu=true;draw();const b=dlg.querySelector('.bd');if(b)b.scrollTop=0},
  verwalten(e){open({kind:'vorlagen',d:{art:e.v,neu:''}})},
  vneu(){const d=sheet.d,b=zurueck();open({kind:'vorlage',back:b,d:{art:d.art,title:d.neu||'',g:ART[d.art].g[0][0],r:'none',s:d.art==='belohnungen'?10:0,e:false}},'title')},
  vedit(e){const a=sheet.d.art,x=vorlagen(a).find(y=>y.id===e.id);if(x)open({kind:'vorlage',id:x.id,back:zurueck(),d:{art:a,title:x.t,g:x.g,r:x.r,s:x.s||(a==='belohnungen'?1:0),e:x.e}})},
  async vweg(e){const a=sheet.d.art,id=e.id;if(sheet.kind==='vorlage')close();if(await setVor(a,{[id]:{weg:true}})){draw();toast(ART[a].e+' gelöscht',async()=>{await setVor(a,{[id]:{weg:false}});draw()})}},
  vfrag(){sheet.ask='zurueck';draw()},
  async vzurueck(){const s=sheet,a=s.d.art,o={};vorlagen(a,1).forEach(x=>{if(x.weg)o[x.id]={weg:false}});s.ask='';if(await setVor(a,o))toast('Wieder da');draw()},
  update:()=>neuer(true),
  bel(e){const v=vorlagen('belohnungen').find(x=>x.id===e.id),d=sheet.d;if(!v)return;d.title=v.t;d.cost=v.s||1;draw();const b=dlg.querySelector('.bd');if(b)b.scrollTop=0},
  speise(e){open({kind:'gericht',d:{day:e.d,k:e.k,title:(S.meals[e.d]||{})[e.k]||'',neu:'',cat:''}})},
  kat(e){sheet.d.cat=e.v;draw()},zufall(){const v=vorlagen('gerichte').filter(x=>x.g!=='Schnell und praktisch'),l=v.filter(x=>x.g===sheet.d.cat),a=(l.length?l:v).map(x=>x.t);if(!a.length)return toast('Die Gerichteliste ist leer');A.gericht({v:a[Math.floor(Math.random()*a.length)]})},
  async gericht(e){const s=sheet,d=s.d;if(busy)return;busy=true;const ok=await setMeal(d.day,d.k,e.v);busy=false;if(ok&&sheet===s){close();render();toast(e.v?e.v+' eingetragen':'Eintrag entfernt',()=>setMeal(d.day,d.k,d.title))}},
  color(e){sheet.d.color=e.v;draw()},nophoto(){crop=null;sheet.d.nophoto=true;draw()}};
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el||el.disabled)return;A[el.dataset.a]?.(el.dataset,e,el)});
document.addEventListener('submit',e=>{e.preventDefault();if(e.target.dataset.s==='item'){const i=$('#newitem'),t=i.value.trim();if(!t)return;i.value='';i.focus();put('items',uid(),{list:e.target.dataset.l,text:t,done:false,at:Date.now()})}});
dlg.addEventListener('cancel',e=>{e.preventDefault();close()});dlg.addEventListener('click',e=>{if(e.target===dlg&&sheet?.kind==='search')close()});
dlg.addEventListener('input',e=>{const el=e.target,f=el.dataset.f;if(!sheet)return;
  if(el.id==='zoom'){const c=crop,o=c.z,z=+el.value,m=CR/2;c.x=m-(m-c.x)*z/o;c.y=m-(m-c.y)*z/o;c.z=z;$('#crop img').style.cssText=cropCss();return}
  if(!f)return;const d=sheet.d,old=d[f];d[f]=el.type==='checkbox'?el.checked:el.value;
  if(f==='start'&&old&&d.start&&d.end)d.end=iso(dn(d.start)+Math.max(0,dn(d.end)-dn(old)));
  if(f==='from'&&old&&d.from&&d.start===d.end)d.to=hm(Math.min(1439,mins(d.from)+Math.max(15,mins(d.to)-mins(old))));
  if(el.type==='checkbox'||el.tagName==='SELECT'||['date','time','search'].includes(el.type))draw()});
dlg.addEventListener('change',async e=>{const f=e.target.files?.[0];if(!f)return;
  if(e.target.id==='f-photo')loadPhoto(f);
  if(e.target.id==='f-ics'){try{const r=parseICS(await f.text()),t=today();if(!r.events.length)toast('In dieser Datei sind keine Termine');r.events=r.events.filter(x=>!x.uid.endsWith('@familienkalender')).filter(x=>x.rep!=='none'?!x.until||dn(x.until)>=t:dn(x.end)>=t).sort((a,b)=>a.start<b.start?-1:1);r.cut=r.events.length>400;r.events=r.events.slice(0,400);if(sheet){sheet.ics=r;draw()}}catch{toast('Die Datei lässt sich nicht lesen')}}e.target.value=''});
dlg.addEventListener('pointerdown',e=>{if(!crop||!e.target.closest('#crop'))return;const el=$('#crop'),x=e.clientX-crop.x,y=e.clientY-crop.y;el.setPointerCapture(e.pointerId);const mv=v=>{crop.x=v.clientX-x;crop.y=v.clientY-y;el.firstChild.style.cssText=cropCss()},up=()=>{el.removeEventListener('pointermove',mv)};el.addEventListener('pointermove',mv);el.addEventListener('pointerup',up,{once:true});el.addEventListener('pointercancel',up,{once:true})});
main.addEventListener('change',e=>{if(e.target.id==='restore'){const f=e.target.files[0];if(f)restore(f);e.target.value='';return}const d=e.target.dataset,v=e.target.value.trim();
  if(d.meal)setMeal(d.d,d.meal,v);
  if(d.set){S.settings.family?patch('settings','family',{[d.set]:v}):put('settings','family',{name:'',land:'',[d.set]:v})}});
let sx=null;main.addEventListener('touchstart',e=>{sx=e.touches.length===1&&e.target.closest('[data-swipe]')?[e.touches[0].clientX,e.touches[0].clientY]:null},{passive:true});
main.addEventListener('touchend',e=>{if(!sx)return;const x=e.changedTouches[0].clientX-sx[0],y=e.changedTouches[0].clientY-sx[1];sx=null;if(Math.abs(x)>70&&Math.abs(x)>2*Math.abs(y))step(x<0?1:-1)},{passive:true});
addEventListener('hashchange',()=>{const h=location.hash.slice(1);if(VIEW[h]&&h!==V.view)go(h)});
let rz=0;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(render,150)});
let day=today();setInterval(()=>{const t=today();if(t!==day){if(V.at===day)V.at=t;day=t}if(V.view==='heute'||V.view==='kalender')render()},20000);

/* ---------- Eigenständige App: neue Fassung selbst laden ---------- */
async function neuer(laut){if(!self.eigenstaendig||!/^https?:$/.test(location.protocol))return;
  try{const r=await fetch('app.js',{cache:'no-cache'}),m=r.ok&&(await r.text()).match(/self\.STAND='([^']+)'/);if(!m)throw 0;
    if(m[1]===self.STAND){if(laut)toast('Du hast die neueste Fassung');return}
    let schon='';try{schon=sessionStorage.neu;sessionStorage.neu=m[1]}catch{schon=m[1]}
    if(dlg.open||busyB)return;if(schon!==m[1]||laut)location.reload()
  }catch{if(laut)toast('Gerade keine Verbindung')}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)neuer()});setTimeout(neuer,4000);
/* ---------- Start ---------- */
const live=S;
async function boot(h){
  if(h?.V){V={...V,...h.V}}const x=location.hash.slice(1);if(VIEW[x])V.view=x;
  if(!self.claude?.use){mode='nodb';return render()}
  const wait=setTimeout(()=>{slow=true;render()},10000);
  if(h?.demo){S=h.demo;mode='demo';render()}
  db=await claude.use('db');claude.use('assets').then(a=>assets=a);
  if(!db){clearTimeout(wait);slow=false;if(mode!=='demo')mode='nodb';return render()}
  const got=new Set;let restored=false;
  COLS.forEach(c=>db.collection(c).onSnapshot(q=>{
    live[c]=Object.fromEntries(q.docs.map(d=>[d.id,d.data()]));if(!q.metadata.fromCache)got.add(c);
    if(got.size===COLS.length){clearTimeout(wait);slow=false}
    if(mode==='load'&&(got.has('members')||Object.keys(live.members).length))mode='live';
    render();if(sheet&&!busy&&sheet.kind!=='search')draw();
    if(!restored&&h?.sheet&&got.size===COLS.length){restored=true;if(!sheet){open(h.sheet)}}
  },e=>{console.warn(e);clearTimeout(wait);slow=true;render()}))}
self.claude?.hot?.snapshot?.(()=>({V,demo:mode==='demo'?S:null,sheet:sheet&&!busy?{kind:sheet.kind,id:sheet.id,occ:sheet.occ,d:sheet.d}:null}));
if(self.claude?.hot?.ready)claude.hot.ready(boot);else boot(self.claude?.hot?.data);
}
