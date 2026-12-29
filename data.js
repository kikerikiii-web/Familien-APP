'use strict';
/* ---------- Farben: 14 kräftige Töne, danach automatisch weitere ---------- */
const PAL=[['#e5173f','Kirsche'],['#0062e6','Ozean'],['#ffc800','Sonne'],['#00873e','Wiese'],['#ff7a00','Mandarine'],['#8b27d6','Lila'],['#00c2b2','Lagune'],['#ff4fa3','Pink'],['#94d600','Limette'],['#3f2fc4','Indigo'],['#21adff','Himmel'],['#a3104f','Beere'],['#7a4424','Schoko'],['#ff6b5e','Koralle']];
const hsl=(h,s,l)=>{const f=n=>{const k=(n+h/30)%12,a=s*Math.min(l,1-l);return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0')};return'#'+f(0)+f(8)+f(4)};
const palette=used=>{const p=PAL.map(x=>x[0]);let k=0;while(p.filter(c=>!used.has(c)).length<5&&k<9999){const c=hsl((k*137.508+18)%360,.85,[.36,.6,.46][k%3]);if(!p.includes(c))p.push(c);k++}return p};
const lum=c=>[1,3,5].map(i=>{const v=parseInt(c.substr(i,2),16)/255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4}).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
const okc=c=>/^#[0-9a-f]{6}$/i.test(c)?c:'#5b5b66';
const inkOf=c=>1.05/(lum(okc(c))+.05)>=4.3?'#ffffff':'#1c1c1e';
/* ---------- Datum: überall Tagesnummern, keine Zeitzonenfehler ---------- */
const pad=n=>String(n).padStart(2,'0');
const dn=s=>{const[a,b,c]=String(s).split('-').map(Number);return Math.round(Date.UTC(a,b-1,c)/864e5)};
const D=n=>new Date(n*864e5);
const iso=n=>D(n).toISOString().slice(0,10);
const today=()=>{const d=new Date;return Math.round(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5)};
const nowMin=()=>{const d=new Date;return d.getHours()*60+d.getMinutes()};
const dow=n=>(D(n).getUTCDay()+6)%7, mon=n=>n-dow(n);
const F={};const fmt=(n,o)=>(F[JSON.stringify(o)]??=new Intl.DateTimeFormat('de-DE',{timeZone:'UTC',...o})).format(D(n));
const first=n=>{const d=D(n);return Math.round(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)/864e5)};
const addM=(n,k)=>{const d=D(n);return Math.round(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+k,1)/864e5)};
const dim=n=>addM(n,1)-first(n);
const mins=t=>{const[a,b]=String(t||'0:0').split(':').map(Number);return a*60+(b||0)}, hm=m=>pad(Math.floor(m/60)%24)+':'+pad(m%60);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
/* ---------- Wiederholungen ---------- */
const REP={none:'Nie',daily:'Täglich',weekdays:'Montag bis Freitag',weekly:'Wöchentlich',biweekly:'Alle 2 Wochen',monthly:'Monatlich',yearly:'Jährlich'};
function startsOn(e,n){
  const s=dn(e.start);if(!(n>=s))return false;
  if(e.until&&n>dn(e.until))return false;
  if(e.ex&&e.ex.includes(iso(n)))return false;
  const a=D(s),b=D(n);
  switch(e.rep||'none'){
    case'none':return n===s;case'daily':return true;case'weekdays':return dow(n)<5;
    case'weekly':return(n-s)%7===0;case'biweekly':return(n-s)%14===0;
    case'yearly':if(a.getUTCMonth()!==b.getUTCMonth())return false;
    case'monthly':return b.getUTCDate()===Math.min(a.getUTCDate(),dim(n));
  }return false}
const lenOf=e=>Math.max(0,Math.min(90,dn(e.end||e.start)-dn(e.start)));
/* ---------- Feiertage ---------- */
const LAND={'':'Nur bundesweite',BW:'Baden-Württemberg',BY:'Bayern',BE:'Berlin',BB:'Brandenburg',HB:'Bremen',HH:'Hamburg',HE:'Hessen',MV:'Mecklenburg-Vorpommern',NI:'Niedersachsen',NW:'Nordrhein-Westfalen',RP:'Rheinland-Pfalz',SL:'Saarland',SN:'Sachsen',ST:'Sachsen-Anhalt',SH:'Schleswig-Holstein',TH:'Thüringen'};
const HC={};
function holidays(y,l){
  if(HC[y+l])return HC[y+l];
  const a=y%19,b=Math.floor(y/100),c=y%100,d=b>>2,e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=c>>2,k=c%4,L=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*L)/451),mo=Math.floor((h+L-7*m+114)/31),da=(h+L-7*m+114)%31+1;
  const E=dn(`${y}-${mo}-${da}`),r={},on=(n,t,w)=>{if(!w||w.split(' ').includes(l))r[n]=r[n]?r[n]+' / '+t:t},x=(md,t,w)=>on(dn(y+'-'+md),t,w);
  x('01-01','Neujahr');x('01-06','Heilige Drei Könige','BW BY ST');x('03-08','Frauentag','BE MV');on(E-2,'Karfreitag');on(E,'Ostersonntag');on(E+1,'Ostermontag');x('05-01','Tag der Arbeit');on(E+39,'Christi Himmelfahrt');on(E+49,'Pfingstsonntag');on(E+50,'Pfingstmontag');on(E+60,'Fronleichnam','BW BY HE NW RP SL');x('08-15','Mariä Himmelfahrt','BY SL');x('09-20','Weltkindertag','TH');x('10-03','Tag der Deutschen Einheit');x('10-31','Reformationstag','BB HB HH MV NI SN ST SH TH');x('11-01','Allerheiligen','BW BY NW RP SL');
  const n23=dn(y+'-11-23');let w=n23-1;while(dow(w)!==2)w--;on(w,'Buß- und Bettag','SN');
  x('12-25','1. Weihnachtstag');x('12-26','2. Weihnachtstag');return HC[y+l]=r}
/* ---------- iCal-Import (Müllabfuhr, Schule, Verein) ---------- */
function parseICS(txt){
  const L=txt.replace(/\r?\n[ \t]/g,'').split(/\r?\n/),out=[];let e=null,odd=0,sub=0;
  const un=s=>s.replace(/\\n/gi,'\n').replace(/\\([,;\\])/g,'$1');
  const dt=(v,p)=>{const m=v.match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?/);if(!m)return null;if(!m[4])return{d:`${m[1]}-${m[2]}-${m[3]}`};
    if(m[7]){const x=new Date(Date.UTC(+m[1],m[2]-1,+m[3],+m[4],+m[5]));return{d:`${x.getFullYear()}-${pad(x.getMonth()+1)}-${pad(x.getDate())}`,t:pad(x.getHours())+':'+pad(x.getMinutes())}}
    return{d:`${m[1]}-${m[2]}-${m[3]}`,t:m[4]+':'+m[5]}};
  for(const l of L){
    if(l==='BEGIN:VEVENT'){e={ex:[]};sub=0;continue}
    if(!e)continue;
    if(/^BEGIN:/.test(l)){sub++;continue}
    if(l==='END:VEVENT'){
      if(e.s&&!e.cancel){const all=!e.s.t;let en=e.e||e.s,ed=dn(en.d);if(all&&e.e&&ed>dn(e.s.d))ed--;let rep='none',until='';
        if(e.r){const R=Object.fromEntries(e.r.split(';').map(x=>x.split('='))),iv=+(R.INTERVAL||1),by=R.BYDAY||'';
          if(R.FREQ==='DAILY'&&iv===1&&!by)rep='daily';
          else if(R.FREQ==='WEEKLY'&&by.split(',').sort().join()==='FR,MO,TH,TU,WE'&&iv===1)rep='weekdays';
          else if(R.FREQ==='WEEKLY'&&!by.includes(',')&&iv<3)rep=iv===2?'biweekly':'weekly';
          else if(R.FREQ==='MONTHLY'&&iv===1&&!by)rep='monthly';else if(R.FREQ==='YEARLY'&&iv===1&&!by)rep='yearly';
          if(R.UNTIL&&dt(R.UNTIL))until=dt(R.UNTIL).d;
          if(R.COUNT&&rep!=='none'){const t={start:e.s.d,rep};let n=dn(e.s.d),k=0,last=n;for(let j=0;j<20000&&k<+R.COUNT;j++,n++)if(startsOn(t,n)){k++;last=n}until=iso(last)}
          if(rep==='none')odd++}
        out.push({uid:e.uid||'',rid:e.rid||'',title:(e.t||'Ohne Titel').slice(0,200),start:e.s.d,end:iso(Math.max(ed,dn(e.s.d))),allDay:all,from:e.s.t||'09:00',to:en.t||e.s.t||'10:00',place:e.p||'',note:(e.n||'').slice(0,2000),rep,until,ex:e.ex,who:[],count:false})}
      e=null;continue}
    if(/^END:/.test(l)){sub--;continue}if(sub)continue;
    const m=l.match(/^([A-Z-]+)((?:;(?:"[^"]*"|[^":])*)?):(.*)$/);if(!m)continue;const v=m[3];
    if(m[1]==='UID')e.uid=v.trim();else if(m[1]==='RECURRENCE-ID')e.rid=dt(v)?.d;else if(m[1]==='SUMMARY')e.t=un(v);else if(m[1]==='LOCATION')e.p=un(v);else if(m[1]==='DESCRIPTION')e.n=un(v);else if(m[1]==='DTSTART')e.s=dt(v);else if(m[1]==='DTEND')e.e=dt(v);else if(m[1]==='RRULE')e.r=v;else if(m[1]==='EXDATE')v.split(',').forEach(x=>dt(x)&&e.ex.push(dt(x).d));else if(m[1]==='STATUS')e.cancel=v==='CANCELLED'}
  /* Einzeln verschobene Serientermine: in der Serie aussparen */
  for(const x of out)if(x.rid){const p=out.find(y=>y.uid===x.uid&&!y.rid);if(p&&!p.ex.includes(x.rid))p.ex=[...p.ex,x.rid]}
  return{events:out,odd}}
const hash=s=>{let a=5381,b=52711;for(const c of s){const k=c.codePointAt(0);a=(a*33^k)>>>0;b=(b*31+k)>>>0}return a.toString(36)+b.toString(36)};
/* ---------- iCal-Ausgabe für den Apple Kalender ---------- */
function vevent(e,names,alarm){
  const q=s=>String(s||'').replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/[,;]/g,'\\$&'),d=n=>iso(n).replace(/-/g,''),rep=e.rep||'none',tm=t=>'T'+t.replace(':','')+'00';
  let s=dn(e.start);if(rep==='weekdays')while(dow(s)>4)s++;const len=lenOf(e),day=D(s).getUTCDate(),L=['BEGIN:VEVENT','UID:'+(e.uid||e.id.replace(':','-')+'@familienkalender')];
  L.push(e.allDay?'DTSTART;VALUE=DATE:'+d(s):'DTSTART:'+d(s)+tm(e.from),e.allDay?'DTEND;VALUE=DATE:'+d(s+len+1):'DTEND:'+d(s+len)+tm(e.to));
  const last=k=>';BYMONTHDAY='+Array.from({length:k-27},(_,i)=>28+i).join()+';BYSETPOS=-1';
  const R={daily:'DAILY',weekdays:'WEEKLY;BYDAY=MO,TU,WE,TH,FR',weekly:'WEEKLY',biweekly:'WEEKLY;INTERVAL=2',monthly:'MONTHLY'+(day>28?last(day):''),yearly:'YEARLY'+(day===29&&D(s).getUTCMonth()===1?';BYMONTH=2'+last(29):'')}[rep];
  if(R)L.push('RRULE:FREQ='+R+(e.until?';UNTIL='+e.until.replace(/-/g,'')+(e.allDay?'':'T235959'):''));
  if(R)for(const x of e.ex||[])L.push(e.allDay?'EXDATE;VALUE=DATE:'+d(dn(x)):'EXDATE:'+d(dn(x))+tm(e.from));
  L.push('SUMMARY:'+q(e.title+(names.length&&!e.bday?' ('+names.join(', ')+')':'')));if(e.place)L.push('LOCATION:'+q(e.place));if(e.note)L.push('DESCRIPTION:'+q(e.note));
  if(alarm!=='')L.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+q(e.title),'TRIGGER:'+(e.allDay?'-PT6H':'-PT'+(+alarm)+'M'),'END:VALARM');
  L.push('END:VEVENT');return L}
function toICS(list){const st=new Date().toISOString().replace(/[-:]|\.\d+/g,''),enc=new TextEncoder;
  const fold=l=>{let o='',n=0;for(const c of l){const b=enc.encode(c).length;if(n+b>73){o+='\r\n ';n=1}o+=c;n+=b}return o};
  return['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Familienkalender//DE','CALSCALE:GREGORIAN',...list.flatMap(l=>[...l.slice(0,2),'DTSTAMP:'+st,...l.slice(2)]),'END:VCALENDAR',''].map(fold).join('\r\n')}
/* ---------- Beispielfamilie (nur Vorschau, wird nie gespeichert) ---------- */
function face(bg,skin,hair,kind){
  const back={long:`<path d="M46 92C40 40 160 40 154 92l8 74H38z" fill="${hair}"/>`,bun:`<circle cx="100" cy="30" r="20" fill="${hair}"/>`}[kind]||'';
  const top={long:'M52 92c0-62 96-62 96 0-18-6-34-20-44-34-10 18-32 30-52 34z',bun:'M52 88c0-56 96-56 96 0-16-22-80-22-96 0z',short:'M50 88c-4-58 104-64 100 0-6-12-12-22-20-26-24 8-46 6-62 0-8 6-14 14-18 26z',curl:'M50 92c-14-20 0-42 14-42 4-18 30-22 40-10 16-10 36 2 36 16 16 6 18 26 10 36-8-16-18-24-28-26-20 6-42 4-52 0-8 6-16 14-20 26z'}[kind];
  return'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="${bg}"/>${back}<path d="M30 200c4-44 40-52 70-52s66 8 70 52z" fill="#fff"/><path d="M82 128h36v26c-8 12-28 12-36 0z" fill="${skin}"/><path d="M82 138c10 8 26 8 36 0v8c-10 8-26 8-36 0z" fill="#0002"/><circle cx="51" cy="98" r="9" fill="${skin}"/><circle cx="149" cy="98" r="9" fill="${skin}"/><path d="M52 88c0-58 96-58 96 0 0 36-22 56-48 56s-48-20-48-56z" fill="${skin}"/><path d="${top}" fill="${hair}"/><circle cx="82" cy="98" r="5" fill="#22181a"/><circle cx="118" cy="98" r="5" fill="#22181a"/><path d="M84 118c8 10 24 10 32 0" stroke="#22181a" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="70" cy="112" r="7" fill="#ff5a5a44"/><circle cx="130" cy="112" r="7" fill="#ff5a5a44"/></svg>`)}
function demoData(){
  const t=today(),d=k=>iso(t+k),w=k=>iso(mon(t)+k),y=D(t).getUTCFullYear();
  const E=(title,start,from,to,who,x={})=>({title,start,end:start,allDay:!from,from:from||'09:00',to:to||'10:00',who,rep:'none',until:'',ex:[],place:'',note:'',count:false,...x,...(x.rep==='weekly'?{start:iso(dn(start)-35),end:iso(dn(start)-35)}:{})});
  const T=(title,who,x={})=>({title,who,date:d(0),time:'',rep:'none',until:'',each:false,stars:0,note:'',done:{},...x});
  const M=(name,color,birthday,o,f)=>({name,color,birthday,order:o,demo:face(...f)});
  const K=a=>Object.fromEntries(a.map((v,i)=>['x'+i,v]));
  return{members:{anna:M('Anna','#e5173f',(y-41)+'-'+d(40).slice(5),1,['#ffd3dc','#f2c4a0','#6b3a1f','long']),jonas:M('Jonas','#0062e6',(y-43)+'-05-17',2,['#cfe3ff','#eab890','#2b2320','short']),emma:M('Emma','#ffc800',(y-11)+'-'+d(12).slice(5),3,['#fff0b3','#f2c4a0','#b5651d','bun']),leo:M('Leo','#00873e',(y-7)+'-08-03',4,['#c4f0d5','#eab890','#8a5a2b','curl']),rita:M('Oma Rita','#8b27d6',(y-70)+'-10-21',5,['#ead2fb','#f4d0b5','#d9d9de','bun'])},
  events:K([E('Schwimmkurs',w(1),'15:30','16:30',['emma','leo'],{rep:'weekly',place:'Hallenbad'}),E('Zahnarzt',d(0),'10:15','11:00',['anna'],{place:'Praxis am Markt'}),E('Kaffee bei Oma',d(0),'15:00','17:00',['rita','leo','emma']),E('Teambesprechung',d(0),'09:00','10:00',['jonas']),E('Fußballtraining',w(3),'17:00','18:30',['leo'],{rep:'weekly',place:'Sportplatz'}),E('Klavierstunde',w(2),'16:00','16:45',['emma'],{rep:'weekly'}),E('Skiurlaub',d(24),null,null,[],{end:d(30),count:true}),E('Elternabend',d(3),'19:00','20:30',['anna','jonas'],{place:'Grundschule'}),E('Yoga',w(0),'19:30','20:30',['anna'],{rep:'weekly'}),E('Spieleabend',w(4),'18:30','20:30',[],{rep:'weekly'}),E('Dienstreise',w(8),null,null,['jonas'],{end:w(10),place:'Hamburg'}),E('Müllabfuhr',w(3),null,null,[],{rep:'biweekly'}),E('Augenarzt',d(6),'11:00','11:45',['rita']),E('Übernachtung bei Mia',d(9),null,null,['emma'],{end:d(10)}),E('Theater',d(5),'20:00','22:15',['anna','jonas','rita'],{count:true})]),
  tasks:K([T('Zähne putzen',['emma','leo'],{rep:'daily',each:true,stars:1,date:d(-6),done:{[d(0)+'_emma']:d(0),[d(-1)+'_leo']:d(-1),[d(-2)+'_leo']:d(-2),[d(-1)+'_emma']:d(-1)}}),T('Spülmaschine ausräumen',['jonas'],{rep:'daily',stars:1,date:d(-3)}),T('Zimmer aufräumen',['leo'],{stars:3}),T('Pakete zur Post',['anna'],{date:d(-1)}),T('Vokabeln üben',['emma'],{rep:'weekdays',stars:2,date:d(-5),done:{[d(-1)]:d(-1)}}),T('Blumen gießen',['rita'],{rep:'biweekly'}),T('Altpapier rausbringen',[],{stars:1}),T('Steuererklärung',['jonas'],{date:d(8)}),T('Fahrrad reparieren',['jonas','leo'],{date:''})]),
  lists:{baumarkt:{name:'Baumarkt',order:2}},items:K(['Milch','Äpfel','Vollkornbrot','Tomaten','Käse'].map((text,i)=>({list:'einkauf',text,done:i===2,at:i})).concat([{list:'baumarkt',text:'Dübel 8 mm',done:false,at:9}])),
  meals:Object.fromEntries([['Reste','Spaghetti Bolognese'],['Linsensuppe','Pizza'],['Brotzeit','Ofengemüse mit Feta'],['','Fischstäbchen mit Püree']].map((m,i)=>[d(i),{lunch:m[0],dinner:m[1],cook:['jonas','anna','rita','jonas'][i]}])),
  notes:{n1:{text:'Turnbeutel nicht vergessen',who:'anna',at:1},n2:{text:'Oma bringt Kuchen mit',who:'rita',at:2}},rewards:{r1:{title:'Kinoabend aussuchen',cost:20,used:{}},r2:{title:'Eine halbe Stunde länger aufbleiben',cost:3,used:{}}},settings:{family:{name:'Familie Sommer',land:''}}}}
