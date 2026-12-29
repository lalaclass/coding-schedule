'use strict';
/* 온라인 저장: 파이어베이스 coding-schedule-v2 프로젝트의 문서 하나를 모두가 함께 씀 */
const FB={apiKey:'AIzaSyDpozV-dvZKGeg7gtRZ_675V1CNO7WzOU8',authDomain:'coding-schedule-v2.firebaseapp.com',projectId:'coding-schedule-v2',appId:'1:84793835436:web:ec26c5484f3d2a2cdc4409'};
const TEST=new URLSearchParams(location.search).has('test'),DOC=TEST?'test':'v2',CACHE='codingScheduleV2Online'+(TEST?'Test':''),LEGACY='codingScheduleV2Test';
// 선생님 전용 링크(#k=...)를 한 번 연 기기만 고칠 수 있음. 나머지는 모두 보기 전용이고, 저장 규칙(firestore.rules)에서도 막음
const KEYAT='codingScheduleKey',KEY=(()=>{const m=location.hash.match(/^#k=([A-Za-z0-9]{10,60})$/);try{if(m){localStorage.setItem(KEYAT,m[1]);history.replaceState(null,'',location.pathname+location.search);return m[1]}return localStorage.getItem(KEYAT)||''}catch{return m?m[1]:''}})(),RO=!KEY;
document.body.classList.toggle('ro',RO);
addEventListener('hashchange',()=>{if(/^#k=/.test(location.hash))location.reload()});
function dropKey(){try{localStorage.removeItem(KEYAT)}catch{}sy.dirty=false;cacheIt();location.reload()}
const gate=f=>[f.doc(sy.db,'gate',DOC),{key:KEY,t:f.serverTimestamp()}];
// 열쇠가 틀린 게 확실할 때만 보기 전용으로 돌아감 (인터넷 문제와 구별)
async function checkKey(f){try{await f.setDoc(...gate(f));return true}catch(e){if(e.code==='permission-denied'){alertKey();return false}return true}}
function alertKey(){ask('<h2>고칠 수 없는 링크예요</h2><p>전용 링크가 바뀌었거나 글자가 빠졌어요. 보기 전용으로 바꿀게요.</p><div class="end"><button class="main" data-k="1">보기 전용으로 열기</button></div>',()=>dropKey())}
const sy={rev:0,base:'',dirty:false,busy:false,last:null,fs:null,ref:null,t:0};
const APP=4; // 저장 모양이 바뀔 때마다 1씩 올림. 예전 화면은 더 새로운 자료를 만나면 스스로 새로고침함
const pack=s=>JSON.stringify({...s,app:APP,cur:undefined});
function tooOld(o){if(!((o.app||0)>APP))return false;const k='schReload',t=+sessionStorage.getItem(k)||0;if(Date.now()-t>60000){sessionStorage.setItem(k,Date.now());location.replace(location.pathname+'?r='+Date.now()+(TEST?'&test':''))}return true}
function cacheIt(){try{localStorage.setItem(CACHE,JSON.stringify({s:S,rev:sy.rev,base:sy.base,dirty:sy.dirty}))}catch(e){console.error(e)}}
function status(k){const e=$('#sync');e.dataset.k=k;e.textContent={load:'불러오는 중이에요',ok:RO?'보기 전용':'모두 저장됐어요',wait:'저장하는 중이에요',off:RO?'인터넷이 끊겼어요':'인터넷이 끊겼어요. 연결되면 저장돼요'}[k]}
function save(){if(RO)return;sy.dirty=true;cacheIt();status(navigator.onLine?'wait':'off');later(400)}
function later(ms){clearTimeout(sy.t);sy.t=setTimeout(push,ms)}

// 누구나 고칠 수 있는 자료라서, 받은 내용은 정해진 모양만 남김
function clean(o){
  const id=v=>/^[\w-]{1,40}$/.test(v)?v:uid(),day=v=>/^\d{4}-\d\d-\d\d$/.test(v)?v:'',n=(v,a,b)=>Math.min(b,Math.max(a,Math.round(+v)||a)),s=v=>String(v??'').slice(0,5000);
  const r={...Object.fromEntries(['oneHour','oneHour4','summer27'].map(k=>[k,!!o[k]])),v:1,hol:{},plans:[],cur:id(o.cur)};
  for(const y in o.hol||{})if(/^\d{4}$/.test(y))r.hol[y]=Object.fromEntries(Object.entries(o.hol[y]).filter(([d])=>day(d)).map(([d,t])=>[d,s(t)]));
  r.plans=(o.plans||[]).map(p=>{const cs=(p.courses||[]).map(c=>{const m={id:id(c.id),name:s(c.name),classes:n(c.classes,1,40),block:!!c.block,weekly:!!c.weekly,avoid:!!c.avoid,color:n(c.color,0,5),...(day(c.fixed)?{fixed:c.fixed}:c.soon?{soon:true}:{}),start:day(c.start)||`${n(p.year,2000,2100)}-03-02`,
        parts:(c.parts||[]).map(x=>({name:s(x.name),n:n(x.n,1,60)})),skips:(c.skips||[]).filter(x=>day(x.from)&&day(x.to)).map(x=>({from:x.from,to:x.to})),days:{}};
      for(const w of[1,2,3,4,5])if(Array.isArray(c.days?.[w]))m.days[w]=c.days[w].map(q=>n(q,1,4));return m}),has=new Set(cs.map(c=>c.id));
    return {id:id(p.id),year:n(p.year,2000,2100),name:s(p.name),locked:RO||!!p.locked,...(Array.isArray(p.open)&&p.open.some(w=>[1,3,5].includes(w))?{open:[1,3,5].filter(w=>p.open.includes(w))}:{}),courses:cs,memo:s(p.memo),
      lessons:(p.lessons||[]).filter(l=>has.has(l.c)).map(l=>({id:id(l.id),c:l.c,d:day(l.d),p:n(l.p,1,4),...(l.k?{k:n(l.k,1,40)}:{}),...(l.t?{t:s(l.t)}:{})})),
      notes:Object.fromEntries(Object.entries(p.notes||{}).filter(([k])=>/^\d{4}-\d\d-\d\d\|[1-4]$/.test(k)).map(([k,t])=>[k,s(t)]))}});
  if(!r.plans.length)throw Error('empty');
  if(!r.plans.some(p=>p.id===r.cur))r.cur=r.plans[0].id;
  return r;
}
// 두 곳에서 동시에 고쳤을 때: 안마다 고친 쪽을 살리고, 같은 안을 둘 다 고쳤으면 내 것은 복사본으로 남김
function merge(base,mine,theirs){
  const J=JSON.stringify,B=Object.fromEntries((base?.plans||[]).map(p=>[p.id,J(p)])),M=Object.fromEntries(mine.plans.map(p=>[p.id,p])),out={...theirs,hol:{...theirs.hol},plans:[]};let twice=0;
  theirs.plans.forEach(t=>{const m=M[t.id],b=B[t.id],jt=J(t);
    if(!m){if(!b||b!==jt)out.plans.push(t);return}
    const jm=J(m);if(jm===jt||jm===b)out.plans.push(t);else if(jt===b)out.plans.push(m);
    else{twice++;const k={...JSON.parse(jm),id:uid(),name:m.name+' (겹친 수정)'};out.plans.push(t,k)}});
  mine.plans.forEach(m=>{if(!theirs.plans.some(t=>t.id===m.id)&&B[m.id]!==J(m))out.plans.push(m)});
  for(const y in mine.hol)if(J(mine.hol[y])!==J(base?.hol?.[y])&&J(theirs.hol[y])===J(base?.hol?.[y]))out.hol[y]=mine.hol[y];
  if(!out.plans.length)out.plans=theirs.plans;
  return {s:out,twice};
}
function show(n){const c=S?.cur;S=n;if(S.plans.some(p=>p.id===c))S.cur=c;else if(!S.plans.some(p=>p.id===S.cur))S.cur=S.plans[0].id;undo=[];if(form?.id&&!C(form.id))form=null;if(form)calc();render()}
const typing=()=>document.activeElement?.matches?.('#memo,td input');
// 서버에 있는 최신 내용을 화면에 반영
function take(d){
  if(!d||d.rev<=sy.rev)return;
  if(typing())return; // 적는 중이면 다 적은 뒤에 반영
  const raw=JSON.parse(d.data);if(tooOld(raw))return;const t=clean(raw);
  if(sy.dirty){const r=merge(sy.base?clean(JSON.parse(sy.base)):null,clean(S),t);sy.rev=d.rev;sy.base=d.data;show(r.s);cacheIt();if(r.twice)toast('다른 곳에서도 같은 안을 고쳤어요. 내가 고친 것은 "겹친 수정" 안으로 남겨 두었어요.');later(50)}
  else{sy.rev=d.rev;sy.base=d.data;show(t);cacheIt();status('ok')}
}
async function push(){
  if(RO||!sy.dirty||sy.busy||!sy.fs)return;sy.busy=true;const sent=pack(S),f=sy.fs;let other=null;
  try{
    await f.runTransaction(sy.db,async tx=>{other=null;const g=await tx.get(sy.ref),d=g.exists()?g.data():null;
      if((d?.rev||0)!==sy.rev){other=d;return}
      tx.set(...gate(f));tx.set(sy.ref,{data:sent,rev:sy.rev+1,at:f.serverTimestamp()})});
    if(other&&other.data!==sent){sy.busy=false;typing()?later(1500):take(other);return}
    sy.rev=other?other.rev:sy.rev+1;sy.base=sent;sy.dirty=pack(S)!==sent;cacheIt();sy.busy=false;
    if(sy.dirty)later(50);else{status('ok');take(sy.last)}
  }catch(e){console.error(e);sy.busy=false;if(e.code==='permission-denied'&&!await checkKey(f))return;status('off');later(5000)}
}
addEventListener('online',()=>{if(sy.dirty)status('wait');later(100)});
addEventListener('offline',()=>{if(sy.dirty)status('off')});
addEventListener('focusout',()=>setTimeout(()=>{if(!sy.busy&&!sy.dirty)take(sy.last)},50));
addEventListener('beforeunload',e=>{if(sy.dirty)e.preventDefault()});

// 온라인 저장을 붙이기 전에 이 컴퓨터에만 저장돼 있던 안 가운데 온라인에 없는 것
const sig=p=>JSON.stringify([p.year,p.memo,p.notes,p.lessons.map(l=>{const c=p.courses.find(c=>c.id===l.c);return [c?.name,l.d,l.p,l.k||0].join()}).sort()]);
function legacyPlans(){try{const o=JSON.parse(localStorage.getItem(LEGACY)),have=new Set(S.plans.map(sig));return clean(o).plans.filter(p=>!p.locked&&p.lessons.length&&!have.has(sig(p)))}catch{return[]}}
function bringLegacy(){const a=legacyPlans();if(!a.length)return toast('가져올 안이 없어요.');form=null;change(`이 컴퓨터에만 있던 안 ${a.length}개를 가져왔어요.`,()=>a.forEach(p=>{p.id=uid();p.name+=' (이 컴퓨터)';S.plans.push(p);S.cur=p.id}));$('[data-m=legacy]').hidden=true}

async function boot(){
  status('load');let c;try{c=JSON.parse(localStorage.getItem(CACHE));S=clean(c.s);Object.assign(sy,{rev:c.rev,base:c.base,dirty:c.dirty&&!RO})}catch{S=undefined}
  if(S)goPlanFirst();else $('#sheet').innerHTML='<p style="padding:24px">달력을 불러오는 중이에요.</p>';
  try{
    const u='https://www.gstatic.com/firebasejs/12.17.1/',[a,f]=await Promise.all([import(u+'firebase-app.js'),import(u+'firebase-firestore.js')]);
    sy.db=f.getFirestore(a.initializeApp(FB));sy.ref=f.doc(sy.db,'schedules',DOC);
    const g=await f.getDocFromServer(sy.ref);sy.fs=f;
    if(g.exists()){const had=!!S;if(!had)S=clean(JSON.parse(g.data().data));if(!sy.dirty)sy.rev=-1;/* 열 때는 늘 온라인 내용을 새로 받음 */take(g.data());if(!had)goPlanFirst();if(sy.dirty)later(50);else status('ok');
      if(!RO)checkKey(f);
      if(!RO&&legacyPlans().length){$('[data-m=legacy]').hidden=false;toast('이 컴퓨터에만 있던 안이 있어요. "더 보기"에서 가져올 수 있어요.')}}
    else if(!RO){sy.rev=0;sy.base='';await firstData();save();goPlanFirst()} // 온라인이 비어 있을 때 딱 한 번
    f.onSnapshot(sy.ref,x=>{if(x.exists()&&!x.metadata.fromCache){sy.last=x.data();if(!sy.busy&&!sy.dirty)take(sy.last)}},e=>{console.error(e);status('off')});
  }catch(e){console.error(e);status('off');if(!S)$('#sheet').innerHTML='<p style="padding:24px">달력을 불러오지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.</p>';else setTimeout(()=>location.reload(),30000)}
}
boot();
