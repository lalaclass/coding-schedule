// 날짜 계산과 자동 배정. 화면과 상관없이 따로 시험할 수 있습니다.
const DAY='일월화수목금토';
const pd=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const addD=(s,n)=>{const d=pd(s);d.setDate(d.getDate()+n);return iso(d)};
const wd=s=>pd(s).getDay();
const mon=s=>addD(s,-((wd(s)+6)%7));
const md=s=>{const d=pd(s);return `${d.getMonth()+1}/${d.getDate()}`};
const mdw=s=>`${md(s)}(${DAY[wd(s)]})`;
const uniq=a=>[...new Set(a)];
// 수업을 넣지 않는 칸: 월·수·금 4교시 (2026년 지난 기록은 그대로 둠). open=[3]인 안은 수요일만 열어 둠
const shut=(y,w,p,open)=>+y>=2027&&p===4&&(w===1||w===3||w===5)&&!open?.includes(w);
const shutAt=(d,p,open)=>shut(d.slice(0,4),wd(d),p,open);

// 켜 둔 교시를 수업 한 번 단위로 묶기 (연차시면 이어진 두 교시씩, 짝이 없으면 버림)
function units(ps,block){
  ps=[...ps].sort((a,b)=>a-b);
  if(!block) return ps.map(p=>[p]);
  const o=[];for(let i=0;i<ps.length;i++) if(ps[i+1]===ps[i]+1){o.push([ps[i],ps[i+1]]);i++}
  return o;
}
// 한 반이 듣는 차시 이름 목록 (교시 하나당 하나)
function flat(c){
  const o=[];
  c.parts.forEach(p=>{for(let s=1;s<=p.n;s++){const a=s-(s-1)%2;o.push((p.name?p.name+' ':'')+(c.block?`${a}~${a+1}차시`:`${s}차시`))}});
  return o;
}
const inSkip=(c,d)=>(c.skips||[]).some(r=>d>=r.from&&d<=r.to);

function autoPlan(c,hol,busy,open){
  const N=c.classes,step=c.block?2:1,per=c.parts.reduce((a,p)=>a+p.n,0),need=per/step;
  if(!(N>0)) return {error:'반 수를 적어 주세요.'};
  if(!(per>0)) return {error:'차시 수를 적어 주세요.'};
  if(!c.start) return {error:'시작일을 골라 주세요.'};
  if(c.block&&c.parts.some(p=>p.n%2)) return {error:'연차시는 두 시간씩 묶어서, 차시 수가 짝수여야 해요.'};
  const T=[];for(let w=1;w<=5;w++) units((c.days[w]||[]).filter(p=>!shut(c.start.slice(0,4),w,p,open)),c.block).forEach(ps=>T.push({w,ps}));
  if(!T.length) return {error:c.block?'이어지는 두 교시가 있어야 연차시를 넣을 수 있어요.':'수업할 교시를 골라 주세요.'};
  const fixed=c.weekly&&T.length>=N, sw=wd(c.start);
  // 매주 모든 반이 들어가면 반마다 요일·교시를 고정
  const home=[...T.filter(t=>t.w>=sw),...T.filter(t=>t.w<sw)].slice(0,N);
  const left=Array(N).fill(need),out=[];let queue=[...Array(N).keys()],missed=0,moved=0;
  const put=(k,t)=>{t.used=true;left[k]--;t.ps.forEach(p=>out.push({k:k+1,d:t.d,p}))};
  const year=c.start.slice(0,4);
  for(let m=mon(c.start);m.slice(0,4)<=year&&left.some(x=>x);m=addD(m,7)){
    const A=T.map(t=>({...t,d:addD(m,t.w-1)})).filter(t=>t.d>=c.start&&t.d.slice(0,4)===year&&!hol[t.d]&&!inSkip(c,t.d)&&!t.ps.some(p=>busy.has(t.d+'|'+p)));
    if(!A.length) continue;
    if(fixed){
      const late=[];
      home.forEach((h,k)=>{ if(!left[k]) return;
        const t=A.find(t=>t.w===h.w&&t.ps[0]===h.ps[0]);
        if(t) put(k,t); else if(addD(m,h.w-1)>=c.start) late.push(k) });
      late.forEach(k=>{const t=A.find(t=>!t.used); if(t){put(k,t);moved++} else missed++});
    }else{
      const seen=new Set();
      for(const t of A){
        if(!queue.length||(c.weekly&&seen.has(queue[0]))) break;
        const k=queue.shift();seen.add(k);put(k,t);if(left[k]) queue.push(k);
      }
    }
  }
  return {lessons:out,cap:T.length,fixed,missed,moved,unplaced:left.reduce((a,b)=>a+b,0)*step};
}

// 수업 하나의 요약
function summary(c,ls){
  const L=ls.filter(l=>l.d).sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:a.p-b.p);
  if(!L.length) return null;
  const weeks=uniq(L.map(l=>mon(l.d))),by={};
  L.forEach(l=>(by[l.k]??=[]).push(l));
  const known=L.every(l=>l.k);
  const same=known&&Object.values(by).every(a=>uniq(a.map(l=>wd(l.d)+'-'+l.p)).length<=(c.block?2:1));
  return {from:L[0].d,to:L[L.length-1].d,weeks:weeks.length,hours:L.length,same,known};
}
if(typeof module!=='undefined') module.exports={shut,shutAt,autoPlan,summary,flat,units,mon,addD,md,mdw,wd,uniq,iso,pd};
