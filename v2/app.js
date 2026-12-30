'use strict';
const NOW=2027, $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const uid=()=>Math.random().toString(36).slice(2,10);
const COLORS=[['#fef2f2','#ef6b6b','#991b1b'],['#fff7ed','#f58b3c','#9a3412'],['#fefce8','#e0a91c','#7a4b0c'],['#f0fdf4','#3fc46f','#166534'],['#eff6ff','#5a9cf0','#1e40af'],['#faf5ff','#b478f0','#6b21a8']];
const css=c=>{const[b,l,t]=COLORS[c.color]||COLORS[0];return `--b:${b};--c:${l};--t:${t}`};
const HOL={
 2026:{'03-02':'삼일절 대체','05-01':'근로자의날','05-04':'재량휴업일','05-05':'어린이날','05-25':'부처님오신날 대체','06-03':'지방선거','08-17':'광복절 대체','09-24':'추석 연휴','09-25':'추석','10-05':'개천절 대체','10-09':'한글날','12-25':'크리스마스'},
 2027:{'03-01':'삼일절','05-03':'노동절 대체','05-05':'어린이날','05-13':'부처님오신날','07-19':'제헌절 대체','08-16':'광복절 대체','09-14':'추석 연휴','09-15':'추석','09-16':'추석 연휴','10-04':'개천절 대체','10-11':'한글날 대체','12-27':'크리스마스 대체'}};
let S,view={m:3},form=null,sel=null,undo=[];
const freshHol=()=>Object.fromEntries(Object.entries(HOL).map(([y,h])=>[y,Object.fromEntries(Object.entries(h).map(([k,v])=>[`${y}-${k}`,v]))]));
const plan=()=>S.plans.find(p=>p.id===S.cur), hol=()=>S.hol[plan().year]||{};
const C=id=>plan().courses.find(c=>c.id===id), Ls=id=>plan().lessons.filter(l=>l.c===id);
function toast(t,u){const e=$('#toast');e.textContent=t;if(u){const b=document.createElement('button');b.textContent='되돌리기';b.onclick=goBack;e.append(b)}e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),6000)}
function change(msg,fn){if(RO)return;undo.push(JSON.stringify(S));if(undo.length>60)undo.shift();fn();save();render();if(msg)toast(msg,true)}
function goBack(){if(!undo.length)return;S=JSON.parse(undo.pop());sel=null;form=null;save();render();toast('되돌렸어요.')}
function guard(){if(plan().locked){toast(RO?'보기 전용이라 고칠 수 없어요.':'지난 기록이라 보기만 할 수 있어요.');return true}}

// 차시 이름은 저장하지 않고, 반마다 날짜 순서대로 다시 매김
function labels(p){
  const L={};p.courses.forEach(c=>{const f=flat(c),by={};
    p.lessons.filter(l=>l.c===c.id).forEach(l=>{if(l.t)L[l.id]=l.t;else(by[l.k]??=[]).push(l)});
    Object.values(by).forEach(a=>a.sort((x,y)=>(x.d||'9')<(y.d||'9')?-1:(x.d||'9')>(y.d||'9')?1:x.p-y.p).forEach((l,i)=>L[l.id]=f[i]||'추가 수업'))});
  return L;
}
// 수업 칸에는 언제나 학교와 학년을 함께 적음 (좁으면 두 줄)
const who=c=>c.name.replace(/ ?[12]학기$/,'')||'학교와 학년';
// "솔빛초 4학년" 1반은 "솔빛초 4-1"로 적음. 학년이 없는 이름이면 "1반"을 붙임
const gk=(c,k)=>{const m=who(c).match(/([1-6])학년$/);return m?`${m[1]}-${k}`:`${k}반`};
const tag=(c,k)=>k?(/[1-6]학년$/.test(who(c))?who(c).replace(/[1-6]학년$/,gk(c,k)):`${who(c)} ${k}반`):who(c);
const cellHtml=(c,k,lab)=>`<span>${esc(tag(c,k))}</span> <span>${esc(lab).replace(/ (\S+)$/,' <span>$1</span>')}</span>`; // 핸드폰에서는 반, 수업, 차시를 한 줄씩
const textOf=(l,c,lab)=>`${tag(c,l.k)} ${lab}`;

function problems(p){
  const o=[],cell={},wk={},h=S.hol[p.year]||{};
  p.lessons.forEach(l=>{if(!l.d)return;const c=p.courses.find(c=>c.id===l.c);
    (cell[l.d+'|'+l.p]??=[]).push(l);if(l.k&&c.weekly)(wk[l.c+'|'+l.k+'|'+mon(l.d)]??=[]).push(l);
    if(h[l.d])o.push({t:`${mdw(l.d)} ${h[l.d]}인데 ${c.name} 수업이 있어요`,d:l.d,ids:[l.id]});
    else if(shutAt(l.d,l.p,p.open))o.push({t:`${mdw(l.d)} 4교시는 막아 둔 칸인데 ${c.name} 수업이 있어요`,d:l.d,ids:[l.id]})});
  Object.values(cell).forEach(a=>{if(a.length>1)o.push({t:`${mdw(a[0].d)} ${a[0].p}교시에 수업이 ${a.length}개 겹쳐요`,d:a[0].d,ids:a.map(l=>l.id)})});
  Object.values(wk).forEach(a=>{const c=p.courses.find(c=>c.id===a[0].c);if(a.length>(c.block?2:1))o.push({t:`${tag(c,a[0].k)} 반이 ${md(mon(a[0].d))} 주에 두 번 이상 있어요`,d:a[0].d,ids:a.map(l=>l.id)})});
  return o;
}

/* 달력 */
function calendar(weeks,o){
  const p=plan(),h=hol(),lab=labels(p),map={},bad=new Set(o.shot?[]:problems(p).flatMap(x=>x.ids));
  const add=(l,html,j)=>(map[l.d+'|'+l.p]??=[]).push({html,j});
  // 블록타임은 이어진 두 교시가 같은 수업이면 한 칸으로 합쳐서 보여 줌
  const join=(d,q)=>{const a=map[d+'|'+q],b=map[d+'|'+(q+1)];return q<4&&a?.length===1&&b?.length===1&&!!a[0].j&&a[0].j===b[0].j&&(!!o.only||!p.notes[d+'|'+q]&&!p.notes[d+'|'+(q+1)])};
  const top=(d,q)=>join(d,q)&&!(q>1&&top(d,q-1));
  p.lessons.forEach(l=>{if(!l.d||(o.only&&l.c!==o.only)||(form?.id===l.c))return;const c=C(l.c);
    add(l,`<div class="ls${bad.has(l.id)?' warn':''}${form?' dim':''}" draggable="${!p.locked&&!form}" data-l="${l.id}" style="${css(c)}" title="${esc(textOf(l,c,lab[l.id],true))}">${cellHtml(c,l.k,lab[l.id])}</div>`,c.block&&[c.id,l.k,lab[l.id],bad.has(l.id)].join('|'))});
  if(form&&form.res?.lessons&&!o.shot){const f=flat(form),n={};form.res.lessons.forEach(l=>{const i=n[l.k]=(n[l.k]??-1)+1;add(l,`<div class="ls pre" style="${css(form)}">${cellHtml(form,l.k,f[i])}</div>`,form.block&&['form',l.k,f[i]].join('|'))})}
  const skips=form?form:o.only?C(o.only):null;let n=0;
  return `<table class="cal${p.locked?' lock':''}"><colgroup><col style="width:52px"><col><col><col><col><col></colgroup>`+weeks.map(m=>{
    const ds=[0,1,2,3,4].map(i=>addD(m,i)),off=d=>h[d]||(skips&&inSkip(skips,d)?'쉬는 주':'');
    const all=ds.every(off)||(!!o.only&&!ds.some(d=>[1,2,3,4].some(q=>map[d+'|'+q])));if(!all)n++;
    return `<tbody><tr class="wk"><th class="lab">${all?'쉼':n+'주'}</th>${ds.map(d=>`<th class="${off(d)?'off':''} ${o.m&&pd(d).getMonth()+1!==o.m?'out':''}">${mdw(d)}${off(d)?`<small>${esc(off(d))}</small>`:''}</th>`).join('')}</tr>`+
    [1,2,3,4].map(q=>`<tr><th class="lab">${q}교시</th>${ds.map(d=>{const k=d+'|'+q,nt=p.notes[k],two=top(d,q);if(q>1&&top(d,q-1))return '';return `<td data-k="${k}"${two?' rowspan="2"':''} class="${two?'two ':''}${off(d)?'off':shutAt(d,q,p.open)?'shut':''}"${shutAt(d,q,p.open)?' title="수업을 넣지 않는 칸"':''}>${(map[k]||[]).map(x=>x.html).join('')}${nt&&!o.only?`<div class="nt" data-n="${k}">${esc(nt)}</div>`:''}</td>`}).join('')}</tr>`).join('')+'</tbody>'}).join('')+'</table>';
}
const span=(a,b)=>{const o=[];for(let m=mon(a);m<=b;m=addD(m,7))o.push(m);return o};
function weeksNow(){
  const y=plan().year;
  if(form){const L=form.res?.lessons;return L?.length?span(form.start,L.reduce((a,l)=>l.d>a?l.d:a,'')):span(form.start||`${y}-03-01`,addD(form.start||`${y}-03-01`,27))}
  if(view.c){const s=summary(C(view.c),Ls(view.c));if(s)return span(s.from,s.to)}
  return span(iso(new Date(y,view.m-1,1)),iso(new Date(y,view.m,0))).filter(m=>[0,1,2,3,4].some(i=>pd(addD(m,i)).getMonth()+1===view.m));
}
function title(){const c=view.c&&C(view.c);if(form)return '미리 보기';if(c){const s=summary(c,Ls(c.id));return s?`${c.name} ${md(s.from)} ~ ${md(s.to)}`:c.name}return `${plan().year}년 ${view.m}월`}

function render(){
  if(view.c&&!C(view.c))view={m:view.m||3};if(sel&&!C(sel))sel=null;
  $('#pop').hidden=true;
  const p=plan(),years=uniq(S.plans.map(p=>p.year)).sort((a,b)=>b-a);
  $('#year').innerHTML=years.map(y=>`<option ${y===p.year?'selected':''} value="${y}">${y}년</option>`).join('');
  $('#plans').innerHTML=S.plans.filter(x=>x.year===p.year).map((x,_,a)=>`<span class="tab"><button data-p="${x.id}" aria-current="${x.id===p.id}" title="${x.locked?'':'한 번 더 누르면 이름을 바꿀 수 있어요'}">${esc(x.name)}</button>${x.locked||a.length<2?'':`<button class="px" data-px="${x.id}" title="이 안 지우기" aria-label="${esc(x.name)} 지우기">×</button>`}</span>`).join('')+(p.locked?'':'<button data-new>+ 새 안</button>');
  $('#undo').disabled=!undo.length;
  if(!form)renderCourses();
  renderCenter();renderRight();
}
function renderCenter(){
  $('#viewbar').innerHTML=`<strong>${esc(title())}</strong>`+(form?'<span>점선이 새로 들어갈 수업이에요</span>':[3,4,5,6,7,8,9,10,11,12].map(m=>`<button data-m="${m}" aria-current="${!view.c&&view.m===m}">${m}월</button>`).join(''));
  $('#sheet').innerHTML=calendar(weeksNow(),{m:form||view.c?0:view.m,only:form?null:view.c});
  $('#mnav').hidden=!!form||!!view.c;$('#prevm').textContent=`← ${stepM(-1)}월로`;$('#nextm').textContent=`${stepM(1)}월로 →`;lineUp();
}
function line(c,ls){const s=summary(c,ls);return s?`<span>${mdw(s.from)} ~ ${mdw(s.to)}, ${s.weeks}주</span><span>${c.classes}개 반, 모두 ${s.hours}시간${c.block?', 연차시':''}</span>`:'<span>달력에 넣은 수업이 없어요</span>'}
function renderCourses(){
  const p=plan();
  $('#left').innerHTML=(p.locked?'':'<button class="main" data-add style="width:100%;padding:11px;margin-bottom:12px">새 수업 짜기</button>')+
  (p.courses.length?p.courses.map(c=>`<button class="course" data-c="${c.id}" aria-pressed="${sel===c.id}" style="${css(c)}"><b>${esc(c.name)}</b>${line(c,Ls(c.id))}${c.fixed?`<i class="stamp">확정<small>${md(c.fixed)}</small></i>`:c.soon?'<i class="stamp soon">예정</i>':''}</button>${sel===c.id&&!p.locked?`<div class="row"><button data-edit="${c.id}">조건 바꿔 다시 짜기</button><button class="fix" data-del="${c.id}">지우기</button></div><div class="row"><button data-fix="${c.id}">${c.fixed?'확정 도장 빼기':'확정 도장 찍기'}</button><button data-soon="${c.id}">${c.soon?'예정 도장 빼기':'예정 도장 찍기'}</button></div>`:''}`).join(''):'<div class="empty">아직 수업이 없어요. "새 수업 짜기"를 눌러 시작하세요.</div>');
}
function renderRight(){
  const p=plan(),pr=problems(p),lab=labels(p),c=sel&&C(sel);let h='';
  if(!p.locked)h+=`<section><h2>확인할 점</h2>${pr.length?`<ul class="warnlist">${pr.slice(0,8).map(x=>`<li><button data-go="${x.d}">${esc(x.t)}</button></li>`).join('')}</ul>${pr.length>8?`<p>그 밖에 ${pr.length-8}건 더 있어요.</p>`:''}`:'겹치거나 잘못 들어간 수업이 없어요.'}</section>`;
  if(c&&Ls(c.id).every(l=>l.k)){const by={};Ls(c.id).filter(l=>l.d).sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:a.p-b.p).forEach(l=>{const a=by[l.k]??=[],e=a[a.length-1];if(e&&e.d===l.d)e.p+=`·${l.p}`;else a.push({d:l.d,p:''+l.p})});
    h+=`<section><h2>반별 날짜</h2><table class="cls">${Object.entries(by).map(([k,a])=>`<tr><th>${gk(c,k)}</th><td>${a.map(x=>`${mdw(x.d)} ${x.p}교시`).join('<br>')}</td></tr>`).join('')}</table></section>`}
  const st=p.lessons.filter(l=>!l.d);
  if(!p.locked||st.length)h+=`<section><h2>잠깐 빼 두는 곳</h2><div id="box">${st.map(l=>`<div class="ls" draggable="true" data-l="${l.id}" style="${css(C(l.c))}">${esc(textOf(l,C(l.c),lab[l.id],true))}</div>`).join('')||'수업을 끌어다 놓으면 여기에 보관돼요.'}</div></section>`;
  h+=`<section><h2>메모</h2><textarea id="memo" ${p.locked?'readonly':''} placeholder="학교 행사, 준비물, 옮긴 수업">${esc(p.memo)}</textarea></section>`;
  $('#right').innerHTML=h;
}

/* 수업 짜기 창 */
function openForm(c){
  if(guard())return;const y=plan().year;
  form=c?JSON.parse(JSON.stringify(c)):{name:'',classes:10,parts:[{name:'',n:4}],start:`${y}-03-02`,days:{1:[1,2,3],2:[1,2,3,4],3:[1,2,3,4],4:[1,2,3,4],5:[1,2,3]},block:false,weekly:true,avoid:true,skips:[],color:plan().courses.length%6};
  form.skips??=[];drawForm();calc();
}
function drawForm(){
  const f=form;
  $('#left').innerHTML=`<form class="form"><h2>${f.id?'조건 바꿔 다시 짜기':'새 수업 짜기'}</h2>
  <div class="row"><label class="f" style="flex:3">학교와 학년<input data-f="name" value="${esc(f.name)}" placeholder="솔빛초 6학년"></label><label class="f">반 수<input data-f="classes" type="number" min="1" max="30" value="${f.classes}"></label></div>
  <fieldset><legend>수업 내용과 차시</legend>${f.parts.map((p,i)=>`<div class="row"><input data-pn="${i}" value="${esc(p.name)}" placeholder="예: 햄스터" aria-label="내용 이름"><input class="fix" style="width:64px" data-pc="${i}" type="number" min="1" max="60" value="${p.n}" aria-label="차시 수"><span class="fix">차시</span>${f.parts.length>1?`<button type="button" class="fix link" data-pd="${i}">빼기</button>`:''}</div>`).join('')}<button type="button" class="link" data-pa>내용 더하기</button></fieldset>
  <label class="f">시작일<input data-f="start" type="date" min="${plan().year}-01-01" max="${plan().year}-12-31" value="${f.start}"></label>
  <fieldset><legend>수업할 수 있는 교시</legend><div class="grid">${[1,2,3,4,5].map(w=>`<button type="button" class="h" data-w="${w}" title="하루 모두 켜기, 끄기">${DAY[w]}</button>`).join('')}${[1,2,3,4].map(q=>[1,2,3,4,5].map(w=>`<button type="button" class="p" data-s="${w}-${q}" ${shut(plan().year,w,q,plan().open)?'disabled title="수업을 넣지 않는 칸" ':''}aria-pressed="${(f.days[w]||[]).includes(q)&&!shut(plan().year,w,q,plan().open)}" aria-label="${DAY[w]}요일 ${q}교시">${q}</button>`).join('')).join('')}</div></fieldset>
  <fieldset><legend>규칙</legend>
  <label class="chk"><input type="checkbox" data-b="weekly" ${f.weekly?'checked':''}>한 반은 한 주에 한 번만</label>
  <label class="chk"><input type="checkbox" data-b="block" ${f.block?'checked':''}>연차시 (두 시간씩 묶기)</label>
  <label class="chk"><input type="checkbox" data-b="avoid" ${f.avoid!==false?'checked':''}>다른 수업이 있는 칸은 피하기</label></fieldset>
  <fieldset><legend>통째로 쉬는 기간</legend><div>${f.skips.map((r,i)=>`<span class="chip">${md(r.from)} ~ ${md(r.to)}<button type="button" data-sd="${i}" aria-label="빼기">×</button></span>`).join('')}</div>
  <div class="row"><input type="date" id="sf" aria-label="쉬는 기간 시작" value=""><input type="date" id="st" aria-label="쉬는 기간 끝" value=""></div><button type="button" data-sa>기간 더하기</button> <button type="button" data-chu>추석 주 쉬기</button></fieldset>
  <fieldset><legend>색</legend><div class="colors">${COLORS.map((c,i)=>`<button type="button" data-col="${i}" aria-pressed="${f.color===i}" style="--c:${c[1]}" aria-label="색 ${i+1}"></button>`).join('')}</div></fieldset>
  <div class="foot"><div id="res"></div><div class="row"><button type="button" class="main" data-ok>달력에 넣기</button><button type="button" class="fix" data-no>그만두기</button></div></div></form>`;
}
function calc(){
  const f=form,busy=new Set(f.avoid===false?[]:plan().lessons.filter(l=>l.d&&l.c!==f.id).map(l=>l.d+'|'+l.p));
  const r=f.res=autoPlan(f,hol(),busy,plan().open),e=$('#res');let h;
  if(r.error)h=`<div class="result bad">${r.error}</div>`;
  else{const s=summary(f,r.lessons),N=f.classes,notes=[];
    if(!s)h='<div class="result bad">이 조건으로는 넣을 자리가 없어요. 시작일이나 교시를 바꿔 보세요.</div>';
    else{
      if(f.weekly&&!r.fixed)notes.push(`한 주에 ${r.cap}개 반까지만 들어가서 반마다 요일이 바뀌어요. ${f.block?'두 교시짜리 자리':'교시'}를 ${N-r.cap}개 더 켜면 매주 모든 반이 들어가요.`);
      if(r.fixed)notes.push(s.same?`매주 ${N}개 반이 모두 들어가고, 반마다 요일과 교시가 같아요.`:`매주 같은 요일이 기본이고, 쉬는 날에 걸린 수업만 옮겼어요.`);
      if(r.missed)notes.push(`쉬는 날 때문에 다음 주로 밀린 수업이 ${r.missed}번 있어요. 다른 요일 교시를 더 켜면 같은 주에 넣을 수 있어요.`);
      if(r.unplaced)notes.push(`올해 안에 ${r.unplaced}시간이 못 들어가요.`);
      h=`<div class="result${r.unplaced?' bad':''}"><b>${mdw(s.from)} ~ ${mdw(s.to)}</b>${s.weeks}주 동안 모두 ${s.hours}시간${notes.map(n=>`<p>${n}</p>`).join('')}</div>`}}
  e.innerHTML=h;$('[data-ok]').disabled=!r.lessons?.length||!!r.unplaced;renderCenter();
}
function commitForm(){
  const f=form;if(!f.name.trim()){toast('학교와 학년을 적어 주세요.');$('[data-f=name]').focus();return}
  const{res,...c}=f,isNew=!c.id;c.id??=uid();c.name=c.name.trim();form=null;sel=c.id;view={c:c.id,m:pd(c.start).getMonth()+1};
  delete c.fixed; // 다시 짜면 확정 도장은 빠짐
  change(isNew?'달력에 넣었어요.':'새 조건으로 다시 짰어요.',()=>{const p=plan();if(isNew)p.courses.push(c);else p.courses[p.courses.findIndex(x=>x.id===c.id)]=c;
    p.lessons=p.lessons.filter(l=>l.c!==c.id).concat(res.lessons.map(l=>({...l,id:uid(),c:c.id})))});
}
$('#left').addEventListener('input',e=>{const f=form,t=e.target;if(!f)return;const D=t.dataset;
  if(D.f)f[D.f]=t.type==='number'?+t.value:t.value;else if(D.pn)f.parts[D.pn].name=t.value.trim();else if(D.pc)f.parts[D.pc].n=+t.value;else if(D.b)f[D.b]=t.checked;else return;
  if(D.f==='start'&&t.value&&t.value.slice(0,4)!==String(plan().year))return;calc()});
$('#left').addEventListener('click',e=>{const b=e.target.closest('[data-fix]');if(!b)return;const c=C(b.dataset.fix);change(c.fixed?'확정 도장을 뺐어요.':'확정 도장을 찍었어요.',()=>{if(c.fixed)delete c.fixed;else{c.fixed=iso(new Date());delete c.soon}})});
$('#left').addEventListener('click',e=>{const b=e.target.closest('[data-soon]');if(!b)return;const c=C(b.dataset.soon);change(c.soon?'예정 도장을 뺐어요.':'예정 도장을 찍었어요.',()=>{if(c.soon)delete c.soon;else{c.soon=true;delete c.fixed}})});
$('#left').addEventListener('submit',e=>{e.preventDefault()});
$('#left').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const D=b.dataset,f=form;
  if('add'in D)return openForm();if(D.edit)return openForm(C(D.edit));
  if(D.del)return change('수업을 지웠어요.',()=>{const p=plan();p.courses=p.courses.filter(c=>c.id!==D.del);p.lessons=p.lessons.filter(l=>l.c!==D.del)});
  if(D.c){if(sel===D.c){sel=null;view={m:view.m||3}}else{sel=D.c;const s=summary(C(D.c),Ls(D.c));view=s?{c:D.c,m:pd(s.from).getMonth()+1}:{m:view.m||3}}return render()}
  if(!f)return;
  if('ok'in D)return commitForm();if('no'in D){form=null;return render()}
  if(D.s){const[w,q]=D.s.split('-').map(Number),a=f.days[w]||[];f.days[w]=a.includes(q)?a.filter(x=>x!==q):[...a,q]}
  else if(D.w)f.days[D.w]=(f.days[D.w]||[]).length?[]:[1,2,3,4].filter(q=>!shut(plan().year,+D.w,q,plan().open));
  else if('pa'in D)f.parts.push({name:'',n:2});else if(D.pd)f.parts.splice(D.pd,1);
  else if(D.col)f.color=+D.col;else if(D.sd)f.skips.splice(D.sd,1);
  else if('sa'in D){const a=$('#sf').value,z=$('#st').value||a;if(!a||z<a)return toast('쉬는 기간의 시작과 끝을 골라 주세요.');f.skips.push({from:a,to:z})}
  else if('chu'in D){const d=Object.entries(hol()).find(([,n])=>n==='추석')?.[0];if(!d)return toast('쉬는 날 관리에서 추석을 먼저 넣어 주세요.');const m=mon(d);if(!f.skips.some(r=>r.from===m))f.skips.push({from:m,to:addD(m,4)})}
  else return;
  const y=$('#left').scrollTop;drawForm();$('#left').scrollTop=y;calc();
});

/* 달력에서 직접 고치기 */
const L=id=>plan().lessons.find(l=>l.id===id);
const mates=l=>C(l.c).block&&l.d?plan().lessons.filter(x=>x.c===l.c&&x.k===l.k&&x.d===l.d).sort((a,b)=>a.p-b.p):[l];
let drag=null;
document.addEventListener('dragstart',e=>{const t=e.target.closest?.('.ls');if(!t||plan().locked||form)return e.preventDefault();drag=t.dataset.l;e.dataTransfer.setData('text/plain',drag);$('#pop').hidden=true});
const spot=e=>e.target.closest?.('#sheet td[data-k],#box');
document.addEventListener('dragover',e=>{const t=spot(e);if(drag&&t){e.preventDefault();document.querySelectorAll('.over').forEach(x=>x!==t&&x.classList.remove('over'));if(!t.classList.contains('shut'))t.classList.add('over')}});
document.addEventListener('dragend',()=>{drag=null;document.querySelectorAll('.over').forEach(x=>x.classList.remove('over'))});
document.addEventListener('drop',e=>{const t=spot(e);if(!drag||!t)return;e.preventDefault();const l=L(drag);drag=null;if(!l)return;
  if(t.id==='box')return l.d&&change('잠깐 빼 두었어요.',()=>mates(l).forEach(x=>x.d=''));
  const[d,q]=t.dataset.k.split('|');if(hol()[d]){render();return toast(`${mdw(d)}은 ${hol()[d]}이에요. 다른 날에 놓아 주세요.`)}
  const M=mates(l),R=t.getBoundingClientRect();let p0=+q;if(M.length<2&&t.rowSpan>1&&e.clientY>R.top+R.height/2)p0++;if(M.length>1&&p0+M.length-1>4)p0=5-M.length;
  if(M.some((x,i)=>shutAt(d,p0+i,plan().open))){render();return toast(`${DAY[wd(d)]}요일 4교시는 수업을 넣지 않는 칸이에요. 다른 칸에 놓아 주세요.`)}
  if(l.d===d&&M[0].p===p0)return render();
  change(`${mdw(d)} ${p0}교시로 옮겼어요.`,()=>M.forEach((x,i)=>{x.d=d;x.p=p0+i}))});
$('#sheet').addEventListener('click',e=>{const t=e.target.closest('.ls[data-l]');if(e.target.closest('.nt'))return editNote(e.target.closest('td'));if(!t||form)return;
  const l=L(t.dataset.l),c=C(l.c),r=t.getBoundingClientRect(),o=$('#pop');e.stopPropagation();
  o.innerHTML=`<p><b>${esc(t.title)}</b><br>${mdw(l.d)} ${mates(l).map(x=>x.p).join('·')}교시</p>${plan().locked?'':`${l.k?`<label>반 바꾸기 <select id="pk">${Array.from({length:c.classes},(_,i)=>`<option ${i+1===l.k?'selected':''} value="${i+1}">${gk(c,i+1)}</option>`).join('')}</select></label>`:''}<button data-out>잠깐 빼 두기</button><button data-rm>이 수업만 지우기</button>`}`;
  o.hidden=false;o.style.left=Math.min(r.left,innerWidth-255)+'px';o.style.top=Math.min(r.bottom+4,innerHeight-o.offsetHeight-8)+'px';
  if(plan().locked)return;
  o.querySelector('#pk')&&(o.querySelector('#pk').onchange=ev=>{const k=+ev.target.value,M=mates(l);change(`${gk(c,k)} 반으로 바꿨어요.`,()=>M.forEach(x=>x.k=k))});
  o.querySelector('[data-out]').onclick=()=>change('잠깐 빼 두었어요.',()=>mates(l).forEach(x=>x.d=''));
  o.querySelector('[data-rm]').onclick=()=>{const ids=mates(l).map(x=>x.id);change('수업을 지웠어요.',()=>plan().lessons=plan().lessons.filter(x=>!ids.includes(x.id)))}});
document.addEventListener('click',e=>{if(!e.target.closest('#pop'))$('#pop').hidden=true;if(!e.target.closest('.menu'))$('.menu').open=false});
$('#sheet').addEventListener('dblclick',e=>{const td=e.target.closest('td[data-k]');if(td&&!e.target.closest('.ls'))editNote(td)});
function editNote(td){
  if(form||guard()||td.querySelector('input'))return;const k=td.dataset.k,i=document.createElement('input');i.value=plan().notes[k]||'';i.placeholder='메모 적기';td.querySelector('.nt')?.remove();td.append(i);i.focus();let done=false;
  const end=ok=>{if(done)return;done=true;const v=i.value.trim();if(!ok||v===(plan().notes[k]||''))return render();change('',()=>{if(v)plan().notes[k]=v;else delete plan().notes[k]})};
  i.onblur=()=>end(true);i.onkeydown=e=>{if(e.key==='Enter')end(true);if(e.key==='Escape')end(false)};
}
$('#viewbar').addEventListener('click',e=>{const b=e.target.closest('[data-m]');if(b){view={m:+b.dataset.m};sel=null;render()}});
// 메모 아래 큰 단추: 선생님 PC 화면에서만 보임 (style.css에서 가림)
function stepM(d){const m=view.m+d;return m>12?3:m<3?12:m} // 3월과 12월은 서로 이어짐
[['#prevm',-1],['#nextm',1]].forEach(([q,d])=>$(q).onclick=()=>{view={m:stepM(d)};sel=null;render();$('#sheet').scrollTop=0});
// 단추 아래쪽 끝을 달력표 맨 아래 선에 맞춤
const lineUp=()=>{const d=$('#side');d.style.height='';if(getComputedStyle($('#mnav')).display!=='none')d.style.height=$('#sheet').getBoundingClientRect().bottom-d.getBoundingClientRect().top+'px'};
new ResizeObserver(lineUp).observe($('#sheet'));new ResizeObserver(lineUp).observe($('#center'));
$('#right').addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b&&!form){view={m:pd(b.dataset.go).getMonth()+1};sel=null;render()}});
$('#right').addEventListener('change',e=>{if(e.target.id==='memo'&&!plan().locked){const v=e.target.value;change('',()=>plan().memo=v)}});

// 핸드폰: 달력을 옆으로 넘기면 앞뒤 달로 이동
let sw=null;
$('#sheet').addEventListener('touchstart',e=>{const t=e.touches[0];sw=e.touches.length===1&&!form&&!view.c&&!e.target.closest('input')&&(visualViewport?.scale??1)<1.05?{x:t.clientX,y:t.clientY}:null},{passive:true});
$('#sheet').addEventListener('touchend',e=>{if(!sw)return;const t=e.changedTouches[0],x=t.clientX-sw.x,y=t.clientY-sw.y;sw=null;if(Math.abs(x)<50||Math.abs(x)<Math.abs(y)*1.5)return;
  const s=x<0?1:-1,m=view.m+s;if(m<3||m>12)return toast(m<3?'3월이 첫 달이에요.':'12월이 마지막 달이에요.');
  view={m};sel=null;render();if(!matchMedia('(prefers-reduced-motion:reduce)').matches)$('#sheet table').animate([{transform:`translateX(${s*60}px)`,opacity:.3},{transform:'none',opacity:1}],{duration:180,easing:'ease-out'})});
$('#sheet').addEventListener('touchcancel',()=>sw=null);
visualViewport?.addEventListener('resize',()=>$('#sheet').style.touchAction=visualViewport.scale>1.05?'auto':'');

/* 안, 연도, 메뉴 */
function ask(html,on){const d=$('#dlg');d.innerHTML=html;d.onclick=e=>{const b=e.target.closest('button');if(!b)return;if('x'in b.dataset)return d.close();on?.(b,d)};if(!d.open)d.showModal()}
const goPlan=id=>{S.cur=id;form=null;sel=null;view={m:view.m||3};const p=plan(),f=p.lessons.filter(l=>l.d).map(l=>l.d).sort()[0];if(f)view={m:pd(f).getMonth()+1};cacheIt();render()};
$('#year').onchange=e=>goPlan(S.plans.find(p=>p.year===+e.target.value).id);
function dropPlan(id){const x=S.plans.find(p=>p.id===id);if(!x||x.locked||S.plans.filter(p=>p.year===x.year).length<2)return;if(S.cur===id){form=null;sel=null;view={m:view.m||3}}
  change(`"${x.name}"을 지웠어요.`,()=>{S.plans=S.plans.filter(p=>p.id!==id);if(S.cur===id)S.cur=S.plans.find(p=>p.year===x.year).id})}
$('#plans').onclick=e=>{const b=e.target.closest('button');if(!b)return;
  if('new'in b.dataset)return ask(`<h2>새 안 만들기</h2><label>이름<br><input id="pn" value="새 안" style="width:320px"></label><div class="end"><button data-x>그만두기</button><button data-k="0">빈 달력으로</button><button class="main" data-k="1">지금 안을 복사해서</button></div>`,(x,d)=>{const n=$('#pn').value.trim()||'새 안',src=plan();d.close();const id=uid();form=null;
    change(`"${n}"을 만들었어요.`,()=>{S.plans.push(x.dataset.k==='1'?{...JSON.parse(JSON.stringify(src)),id,name:n}:{id,name:n,year:src.year,courses:[],lessons:[],notes:{},memo:''});S.cur=id})});
  if(b.dataset.px){const x=S.plans.find(p=>p.id===b.dataset.px);if(!x)return;
    return ask(`<h2>"${esc(x.name)}"을 지울까요?</h2><p>이 안에 있는 수업과 메모가 함께 지워져요. 바로 뒤에는 되돌리기로 살릴 수 있어요.</p><div class="end"><button data-x>그만두기</button><button class="main" data-k="del">지우기</button></div>`,(_,d)=>{d.close();dropPlan(x.id)})}
  if(b.dataset.p!==S.cur)return goPlan(b.dataset.p);if(plan().locked)return;
  ask(`<h2>안 이름</h2><input id="pn" value="${esc(plan().name)}" style="width:320px"><div class="end"><button data-k="del" ${S.plans.filter(p=>p.year===plan().year).length<2?'disabled':''}>이 안 지우기</button><button data-x>그만두기</button><button class="main" data-k="ok">이름 바꾸기</button></div>`,(x,d)=>{const n=$('#pn').value.trim();d.close();
    if(x.dataset.k==='ok')n&&change('',()=>plan().name=n);else dropPlan(S.cur)})};
$('#undo').onclick=goBack;
function down(name,blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
$('#png').onclick=async()=>{if(form)return toast('먼저 달력에 넣거나 그만두기를 눌러 주세요.');if(!window.html2canvas)return toast('인터넷에 연결된 뒤 다시 눌러 주세요.');
  const b=document.createElement('div');b.className='shot';b.innerHTML=`<h3>${esc(view.c?plan().year+'년 '+title():title())}</h3>`+calendar(weeksNow(),{only:view.c,shot:true});document.body.append(b);
  try{const c=await html2canvas(b,{scale:2});await new Promise(r=>c.toBlob(x=>{down(`${view.c?plan().year+'_'+title():title()}.png`.replace(/[\/\\:*?"<>|]/g,'.'),x);r()}));toast('그림으로 저장했어요.')}catch(e){console.error(e);toast('그림을 만들지 못했어요. 다시 눌러 주세요.')}finally{b.remove()}};
$('#xls').onclick=()=>{const p=plan(),ds=p.lessons.filter(l=>l.d).map(l=>l.d).sort();if(form||!ds.length)return toast('저장할 수업이 없어요.');
  const box=document.createElement('div');box.innerHTML=calendar(span(ds[0],ds[ds.length-1]),{only:view.c,shot:true});box.querySelectorAll('.ls').forEach(x=>{const c=C(L(x.dataset.l).c);x.style.cssText=`color:${COLORS[c.color][2]};font-weight:bold`});
  down(`${p.year}_${p.name}.xls`,new Blob([`\ufeff<html><head><meta charset="utf-8"><style>td,th{border:1px solid #8fa49b;font-family:'맑은 고딕';font-size:10pt;width:150px;height:24px}.off{background:#fdeeec;color:#c9342c}.shut{background:#eef1f0}.wk th{background:#e6efea}</style></head><body><h3>${esc(p.year+'년 '+p.name)}</h3>${box.innerHTML}</body></html>`],{type:'application/vnd.ms-excel'}));toast('엑셀로 저장했어요.')};
const MENU={
  compare(){const y=plan().year;ask(`<h2>${y}년 안 비교하기</h2><table><tr><th>안</th><th>수업</th><th>기간</th><th>주</th><th>시간</th><th>반별 요일과 교시</th></tr>${S.plans.filter(p=>p.year===y).map(p=>p.courses.map((c,i)=>{const s=summary(c,p.lessons.filter(l=>l.c===c.id));return `<tr><td>${i?'':`<b>${esc(p.name)}</b>`}</td><td>${esc(c.name)}</td>${s?`<td>${mdw(s.from)} ~ ${mdw(s.to)}</td><td>${s.weeks}주</td><td>${s.hours}</td><td>${s.known?(s.same?'매주 같음':'바뀜'):''}</td>`:'<td colspan="4">달력에 없음</td>'}</tr>`}).join('')).join('')}</table><div class="end"><button data-x>닫기</button></div>`)},
  hol(){if(guard())return;const y=plan().year,draw=()=>ask(`<h2>${y}년 쉬는 날</h2><p>재량휴업일이나 방학을 넣어 두면 자동으로 비켜 가요. 하루만 쉬면 끝 날짜는 비워 두세요.</p><div class="row"><input type="date" id="hd" min="${y}-01-01" max="${y}-12-31" aria-label="시작 날짜"><input type="date" id="hz" min="${y}-01-01" max="${y}-12-31" aria-label="끝 날짜"><input id="hn" placeholder="예: 재량휴업일" aria-label="이름"><button class="main fix" data-k="add">더하기</button></div><table>${offGroups(y).map(({n,ds})=>`<tr><td>${mdw(ds[0])}${ds[1]?' ~ '+mdw(ds.at(-1)):''}</td><td>${esc(n)}</td><td><button class="link" data-hx="${ds}">빼기</button></td></tr>`).join('')}</table><div class="end"><button data-x>닫기</button></div>`,b=>{
    if(b.dataset.hx)change('',()=>b.dataset.hx.split(',').forEach(d=>delete S.hol[y][d]));else{const d=$('#hd').value,n=$('#hn').value.trim()||'쉬는 날';const z=$('#hz').value||d;if(!d||z<d||+d.slice(0,4)!==y||+z.slice(0,4)!==y)return $('#hd').focus();change('',()=>addOff(y,d,z,n))}if(form)calc();draw()});draw()},
  backup(){down(`스케줄_백업_${iso(new Date())}.json`,new Blob([JSON.stringify(S)],{type:'application/json'}));toast('백업 파일을 저장했어요.')},
  legacy(){bringLegacy()},
  lockme(){ask('<h2>이 기기에서 고치기를 끌까요?</h2><p>끄면 이 기기는 보기 전용이 돼요. 선생님 전용 링크를 다시 열면 고칠 수 있어요.</p><div class="end"><button data-x>그만두기</button><button class="main" data-k="1">끄기</button></div>',()=>dropKey())},
  restore(){$('#file').click()},
  async import(){try{const a=await fetchOld(2027);form=null;change('지금 쓰는 달력을 새 안으로 가져왔어요.',()=>{a.courses.forEach(c=>c.name=c.name.replace(/^솔 ?([1-6])$/,'솔빛초 $1학년'));a.name=`지금 달력 (${new Date().getHours()}시 ${new Date().getMinutes()}분)`;S.plans.push(a);S.cur=a.id})}catch(e){console.error(e);toast('달력을 가져오지 못했어요. 인터넷 연결을 확인해 주세요.')}}};
$('.menu').addEventListener('click',e=>{const m=e.target.dataset?.m;if(m){$('.menu').open=false;MENU[m]()}});
$('#file').onchange=e=>{const f=e.target.files[0];e.target.value='';if(!f)return;f.text().then(t=>{const n=JSON.parse(t);if(!n.plans?.length||!n.hol||!n.plans.some(p=>p.id===n.cur))throw 0;form=null;const ok=clean(n);change('백업을 불러왔어요.',()=>S=ok)}).catch(()=>toast('이 스케줄러의 백업 파일이 아니에요.'))};
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='z'&&!e.target.closest('input,textarea')){e.preventDefault();goBack()}if(e.key==='Escape')$('#pop').hidden=true});
/* 지금 쓰는 달력 읽어 오기 (읽기만 함) */
const un=v=>{const[t,x]=Object.entries(v)[0];return t==='mapValue'?Object.fromEntries(Object.entries(x.fields||{}).map(([k,w])=>[k,un(w)])):t==='integerValue'?+x:x};
async function fetchOld(y){
  const r=await fetch('https://firestore.googleapis.com/v1/projects/coding-schedule-69045/databases/(default)/documents/schedules/'+(y===2026?'main':'main'+y));if(!r.ok)throw Error(r.status);
  return convert(un({mapValue:{fields:(await r.json()).fields}}),y);
}
function convert(o,y){
  const p={id:uid(),year:y,name:y===NOW?'지금 달력':'지난 기록',locked:y<NOW,courses:[],lessons:[],notes:{},memo:o.memo||''},G={},dom=new DOMParser();
  const take=(html,d,q)=>{const b=dom.parseFromString(html,'text/html').body;b.querySelectorAll('.schedule-block').forEach(e=>{const g=[...e.classList].find(c=>c.startsWith('group-'))||'x';
      const c=G[g]??={id:uid(),name:e.dataset.title||e.textContent,classes:+e.dataset.classCount||1,block:e.dataset.isDouble==='true',rgb:e.style.borderLeftColor,L:[]};c.L.push({id:uid(),c:c.id,d,p:q,t:e.textContent.replace(e.dataset.title||'','').trim()});e.remove()});
    const t=b.textContent.trim();if(t&&d&&!(S.hol[y]||{})[d])p.notes[d+'|'+q]=t};
  Object.entries(o.scheduleData||{}).forEach(([m,cs])=>Object.entries(cs).forEach(([k,h])=>{if(!h)return;const[a,q]=k.split('-');take(h,`${y}-${m.padStart(2,'0')}-${a.padStart(2,'0')}`,parseInt(q))}));
  if(o.storageBlocksHTML)take(o.storageBlocksHTML,'',1);
  const old=['rgb(248, 113, 113)','rgb(251, 146, 60)','rgb(251, 191, 36)','rgb(74, 222, 128)','rgb(96, 165, 250)','rgb(192, 132, 252)'];
  Object.values(G).sort((a,b)=>Math.min(...a.L.map(l=>l.d?+l.d.replace(/-/g,''):1e9))-Math.min(...b.L.map(l=>l.d?+l.d.replace(/-/g,''):1e9))).forEach(({L:a,rgb,...c})=>{
    a.sort((x,z)=>(x.d||'9')<(z.d||'9')?-1:(x.d||'9')>(z.d||'9')?1:x.p-z.p);c.color=Math.max(0,old.indexOf(rgb));c.parts=[{name:'',n:Math.max(1,Math.round(a.length/c.classes))}];c.weekly=true;c.avoid=true;c.skips=[];c.start=a.find(l=>l.d)?.d||`${y}-03-02`;c.days={};
    a.forEach((l,i)=>{if(l.d){const s=c.days[wd(l.d)]??=[];if(!s.includes(l.p))s.push(l.p)}if(!p.locked){l.k=(c.block?i>>1:i)%c.classes+1;delete l.t}});
    p.lessons.push(...a);
    // "솔빛초 6학년 햄스터", "솔빛초 6학년 바이브코딩"처럼 이어지는 내용은 수업 하나로 합침
    const n=c.name.match(/^(.*학년) (.+?)(\((.+)\))?$/);
    if(n&&!p.locked){c.name=n[1]+(n[4]?' '+n[4]:'');c.parts[0].name=n[2]}
    const same=n&&!p.locked&&p.courses.find(x=>x.name===c.name&&x.classes===c.classes&&x.block===c.block);
    if(same){same.parts.push(...c.parts);a.forEach(l=>l.c=same.id);for(const w in c.days)same.days[w]=uniq([...(same.days[w]||[]),...c.days[w]])}else p.courses.push(c)});
  return p;
}
function addAuto(p,c){c={weekly:true,avoid:true,block:false,skips:[],...c,id:uid()};const r=autoPlan(c,S.hol[p.year],new Set(p.lessons.map(l=>l.d+'|'+l.p)),p.open);p.courses.push(c);p.lessons.push(...r.lessons.map(l=>({...l,id:uid(),c:c.id})))}
// 온라인이 비어 있을 때 처음 한 번 채울 내용
async function firstData(){
  try{S=clean(JSON.parse(localStorage.getItem(LEGACY)))}catch{S=undefined}
  if(!S?.plans?.length){
    S={v:1,hol:freshHol(),plans:[],cur:''};let bad=false;
    for(const y of[2027,2026])try{S.plans.push(await fetchOld(y))}catch(e){console.error(e);bad=true}
    if(!S.plans.some(p=>p.year===NOW))S.plans.unshift({id:uid(),year:NOW,name:'새 안',courses:[],lessons:[],notes:{},memo:''});
    if(!bad){const b={id:uid(),year:NOW,name:'6학년 블록타임 안',courses:[],lessons:[],notes:{},memo:''},x={name:'솔빛초 6학년',classes:10,parts:[{name:'햄스터',n:4},{name:'바이브코딩',n:2}],block:true,days:{1:[1,2],2:[1,2,3,4],3:[1,2,3,4],4:[1,2,3,4],5:[1,2]}};
      addAuto(b,{...x,name:'솔빛초 6학년 1학기',start:'2027-05-17',color:4});addAuto(b,{...x,name:'솔빛초 6학년 2학기',start:'2027-08-23',color:1,skips:[{from:'2027-09-13',to:'2027-09-17'}]});S.plans.splice(1,0,b)}
    S.cur=S.plans[0].id;if(bad)throw Error('old');
  }
  // 줄여 쓴 이름(솔 4)은 학교와 학년으로 풀어 씀
  let fix=0;S.plans.filter(p=>!p.locked).forEach(p=>p.courses.forEach(c=>{const m=c.name.match(/^솔 ?([1-6])$/);if(m){c.name=`솔빛초 ${m[1]}학년`;fix=1}}));
  // 6학년을 한 시간씩 하는 안을 한 번만 넣어 둠 (지우면 다시 생기지 않음)
  if(!S.oneHour){
    const b={id:uid(),year:NOW,name:'6학년 한 시간씩 안',courses:[],lessons:[],notes:{},memo:''},x={classes:10,parts:[{name:'햄스터',n:4},{name:'바이브코딩',n:2}]};
    addAuto(b,{...x,name:'솔빛초 6학년 1학기',start:'2027-05-17',days:{1:[1,2,3],2:[1,2,3],3:[1,2,3,4]},color:4});
    addAuto(b,{...x,name:'솔빛초 6학년 2학기',start:'2027-08-23',days:{2:[1,2,3],3:[1,2,3,4],4:[1,2,3]},color:1,skips:[{from:'2027-09-13',to:'2027-09-17'}]});
    const i=S.plans.findIndex(p=>p.name==='6학년 블록타임 안');S.plans.splice(i<0?S.plans.length:i+1,0,b);S.oneHour=true;
  }
  // 같은 안에 4학년(화·목 1~4교시)도 한 번만 더함
  if(!S.oneHour4){
    const b=S.plans.find(p=>p.name==='6학년 한 시간씩 안');
    if(b&&!b.courses.some(c=>/4학년/.test(c.name))){addAuto(b,{name:'솔빛초 4학년',classes:8,parts:[{name:'',n:4}],start:'2027-03-30',days:{2:[1,2,3,4],4:[1,2,3,4]},color:0});b.courses.unshift(b.courses.pop());b.name='4·6학년 한 시간씩 안'}
    S.oneHour4=true;
  }
  if(!S.summer27){addOff(2027,'2027-07-26','2027-08-20','여름방학');S.summer27=true;}
}
// 기간을 쉬는 날로 넣기 (주말은 빼고, 이미 있는 공휴일 이름은 그대로 둠)
function addOff(y,a,z,n){const h=S.hol[y]??={};for(let d=a;d<=z;d=addD(d,1))if(wd(d)%6&&(a===z||!h[d]))h[d]=n}
// 이어진 같은 이름의 쉬는 날을 한 줄로 묶기
function offGroups(y){const h=S.hol[y]||{},o=[];Object.keys(h).sort().forEach(d=>{const g=o.findLast(g=>g.n===h[d]);let ok=!!g;if(g)for(let x=addD(g.ds.at(-1),1);x<d;x=addD(x,1))if(wd(x)%6&&!h[x])ok=false;ok?g.ds.push(d):o.push({n:h[d],ds:[d]})});return o}
function goPlanFirst(){const f=plan().lessons.filter(l=>l.d).map(l=>l.d).sort()[0];if(f)view={m:pd(f).getMonth()+1};render()}
