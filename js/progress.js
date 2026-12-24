/* Progress charts and the one-page report. Plain records: no scores, streaks, bests or goals. */
import {motionOf, limitOf, median, dayKey, cap} from "./logic.js";
import {db} from "./store.js";
import {h, btn, head, nice, niceDay} from "./dom.js";
import {icon} from "./icons.js";
import {planText, unlocked} from "./app.js";
import {openNotes} from "./extras.js";

const day=864e5, sum=a=>a.reduce((x,y)=>x+y,0);
/* Typical reach in one session: the middle value of its camera-measured repeats. */
const reach=r=>{ const p=r.sets.filter(s=>s.camera).flatMap(s=>s.peaks); return p.length?Math.round(median(p)):null; };
const reaches=id=>db.sessions.flatMap(s=>s.results.filter(r=>r.ex===id).map(r=>({at:s.at,v:reach(r)}))).filter(x=>x.v!=null);
const pains=()=>db.sessions.filter(s=>s.pain?.before).map(s=>({at:s.at,before:s.pain.before.n,after:s.pain.after?.n??null,check:!!s.check}));
function perDay(n){ const t=new Date(); t.setHours(12,0,0,0); return [...Array(n)].map((_,i)=>{ const at=t-(n-1-i)*day; return {at,n:db.sessions.filter(s=>s.results.length&&dayKey(s.at)===dayKey(at)).length}; }); }

const NS="http://www.w3.org/2000/svg", S=(n,a,t)=>{ const x=document.createElementNS(NS,n); for(const k in a) x.setAttribute(k,a[k]); if(t!=null) x.textContent=t; return x; };
const md=t=>new Date(t).toLocaleDateString(undefined,{month:"short",day:"numeric"});
/* Drawn narrow on a phone and in the report, so the labels stay readable. */
function frame(rows,{max,ticks,unit="",label,H}){
  const W=H||innerWidth<700?430:760; H=H||300; const l=58,rt=20,t=18,b=40, X=i=>rows.length<2?(l+W-rt)/2:l+16+(W-rt-l-32)*i/(rows.length-1), Y=v=>t+(H-t-b)*(1-v/max), svg=S("svg",{viewBox:`0 0 ${W} ${H}`,role:"img","aria-label":label});
  for(const v of ticks) svg.append(S("line",{x1:l,x2:W-rt,y1:Y(v),y2:Y(v),stroke:v?"#E1E9E4":"#9FB0A8"}),S("text",{x:l-10,y:Y(v)+6,"text-anchor":"end","font-size":18,fill:"#465C53"},v+unit));
  const every=Math.ceil(rows.length/(W<500?4:6)); rows.forEach((r,i)=>{ if(i%every===0) svg.append(S("text",{x:X(i),y:H-10,"text-anchor":"middle","font-size":18,fill:"#465C53"},md(r.at))); });
  return {W,H,l,rt,t,b,X,Y,svg};
}
function hover(f,rows,words){
  const {svg,W,H,t,b,X}=f, tip=h("div",{class:"tip",hidden:true}), cross=S("line",{y1:t,y2:H-b,stroke:"#465C53",visibility:"hidden"}); svg.append(cross);
  const move=e=>{ const R=svg.getBoundingClientRect(), x=(e.clientX-R.left)/R.width*W; let i=0; rows.forEach((_,j)=>{ if(Math.abs(X(j)-x)<Math.abs(X(i)-x)) i=j; }); cross.setAttribute("x1",X(i)); cross.setAttribute("x2",X(i)); cross.setAttribute("visibility","visible");
    tip.hidden=false; tip.replaceChildren(h("strong",{},nice(rows[i].at)),...words(rows[i]).map(w=>h("div",{},w))); const px=X(i)/W*R.width; tip.style.left=(px>R.width/2?px-tip.offsetWidth-12:px+12)+"px"; };
  svg.addEventListener("pointermove",move); svg.addEventListener("pointerdown",move); svg.addEventListener("pointerleave",()=>{ tip.hidden=true; cross.setAttribute("visibility","hidden"); });
  return h("div",{class:"chart"},svg,tip);
}
function lines(rows,series,opt,words){
  const f=frame(rows,opt);
  if(opt.ref!=null) f.svg.append(S("line",{x1:f.l,x2:f.W-f.rt,y1:f.Y(opt.ref),y2:f.Y(opt.ref),stroke:"#465C53","stroke-width":1.5,"stroke-dasharray":"6 4"}),S("text",{x:f.W-f.rt,y:f.Y(opt.ref)-8,"text-anchor":"end","font-size":18,"font-weight":700,fill:"#0F251E"},`Limit now: ${opt.ref}°`));
  for(const [k,col] of series){ const pts=rows.map((r,i)=>r[k]==null?null:[f.X(i),f.Y(r[k])]).filter(Boolean); f.svg.append(S("polyline",{points:pts.map(p=>p.join()).join(" "),fill:"none","stroke-width":2,"stroke-linejoin":"round","stroke-linecap":"round",style:`stroke:${col}`}));
    pts.forEach((p,i)=>{ if(rows.length<=14||i===pts.length-1) f.svg.append(S("circle",{cx:p[0],cy:p[1],r:5.5,stroke:"#fff","stroke-width":2,style:`fill:${col}`})); }); }
  return hover(f,rows,words);
}
function bars(rows,opt,words){
  const f=frame(rows,opt), w=Math.min(24,(f.W-f.l-f.rt)/rows.length*.6);
  rows.forEach((r,i)=>{ if(!r.n) return; const x=f.X(i)-w/2,y=f.Y(r.n),y0=f.Y(0); f.svg.append(S("path",{d:`M${x},${y0}V${y+4}q0,-4 4,-4h${w-8}q4,0 4,4V${y0}Z`,style:"fill:var(--series-1)"})); }); return hover(f,rows,words);
}
const table=(head,rows)=>h("div",{class:"scroll"},h("table",{},h("thead",{},h("tr",{},head.map(t=>h("th",{},t)))),h("tbody",{},rows.map(r=>h("tr",{},r.map(c=>h("td",{},c)))))));
const numbers=(head,rows)=>h("details",{class:"noprint"},h("summary",{},"Show the numbers"),table(head,rows));

const painChart=(rows,H)=>lines(rows,[["before","var(--series-1)"],["after","var(--series-2)"]],{max:10,ticks:[0,2,4,6,8,10],H,label:"Pain from 0 to 10, before and after each session"},r=>r.check?[`Pain: ${r.before}`,"Logged on its own"]:[`Before: ${r.before}`,`After: ${r.after??"not answered"}`]);
const painKey=()=>h("div",{class:"key"},h("span",{style:"--c:var(--series-1)"},"Before"),h("span",{style:"--c:var(--series-2)"},"After"));
function reachChart(ex,rows,H){ const lim=limitOf(ex.plan), top=Math.max(lim||0,...rows.map(r=>r.v)), max=top<=45?60:top<=90?100:180, step=max===60?15:max===100?25:45, ticks=[]; for(let v=0;v<=max;v+=step) ticks.push(v);
  return lines(rows,[["v","var(--series-1)"]],{max,ticks,unit:"°",ref:lim,H,label:`${motionOf(ex).name}: estimated angle by session`},r=>[`About ${r.v}°`]); }
const ESTIMATE="These are camera estimates and can be off by 10 to 15 degrees or more. They are a record, not a goal. Don't try to beat them.";

export function progressPage(){
  if(!db.sessions.length) return [h("h1",{},"Progress"),h("section",{class:"card"},head("chart","Nothing to show yet"),h("p",{class:"big"},"Pain, sessions and estimated movement will show here after the first session.")),h("a",{class:"btn wide",href:"#/report"},"Open the report page")];
  const p=pains().slice(-30), d14=perDay(14), exs=db.exercises.map(ex=>[ex,reaches(ex.id).slice(-30)]).filter(x=>x[1].length);
  return [h("h1",{},"Progress"),h("a",{class:"btn go big wide",href:"#/report"},icon("sheet"),"Report for your therapist"),
    p.length>0&&h("section",{class:"card"},head("pulse","Pain, 0 to 10"),painKey(),painChart(p),numbers(["Date","Before","After"],[...p].reverse().map(r=>[nice(r.at),r.before,r.after??"–"]))),
    h("section",{class:"card"},head("cal","Sessions each day, last 14 days"),bars(d14,{max:Math.max(4,...d14.map(x=>x.n)),ticks:[...Array(Math.max(4,...d14.map(x=>x.n))+1).keys()].filter((v,_,a)=>a.length<8||v%2===0),label:"Sessions each day"},r=>[`${r.n} session${r.n===1?"":"s"}`]),numbers(["Date","Sessions"],[...d14].reverse().map(r=>[nice(r.at),r.n]))),
    ...exs.map(([ex,rows])=>h("section",{class:"card"},head("move",motionOf(ex).name),h("p",{class:"soft"},"Estimated angle reached in a typical repeat, each session."),reachChart(ex,rows),numbers(["Date","Estimate"],[...rows].reverse().map(r=>[nice(r.at),`${r.v}°`])))),
    exs.length>0&&h("p",{},ESTIMATE)];
}

export function reportPage(){
  const now=Date.now(), from=now-14*day, recent=db.sessions.filter(s=>s.at>=from), S0=db.setup, open=unlocked();
  const planned=ex=>{ let n=0; for(let i=0;i<14;i++){ const t=now-i*day; if(dayKey(t)>=ex.plan.date&&ex.plan.days.includes(new Date(t).getDay())) n+=+ex.plan.perDay; } return n; };
  const rows=db.exercises.map(ex=>{ const rs=recent.flatMap(s=>s.results.filter(r=>r.ex===ex.id)), sets=rs.flatMap(r=>r.sets), v=reaches(ex.id).filter(x=>x.at>=from), isOpen=open.includes(ex);
    return [motionOf(ex).name,isOpen?planText(ex):"Locked",isOpen?`${cap(ex.plan.by)}${ex.plan.who?" "+ex.plan.who:""}, ${niceDay(ex.plan.date)}`:"–",isOpen?`${rs.length} of ${planned(ex)}`:String(rs.length),v.length?(v.length>1?`${v[0].v}° to ${v.at(-1).v}°`:`${v[0].v}°`):"Not measured",`${sum(sets.map(s=>s.nears))} early, ${sum(sets.map(s=>s.overs))} past limit`]; });
  const p=pains().filter(x=>x.at>=from), log=db.history.filter(x=>x.at>=from).slice(-8), charts=db.exercises.map(ex=>[ex,reaches(ex.id).filter(x=>x.at>=from)]).filter(x=>x[1].length>1).slice(0,3);
  return [h("div",{class:"row noprint"},btn("Print or save as PDF","go wide",()=>window.print())),
    h("article",{class:"report"},h("h1",{},"Home exercise report"),h("p",{},`Name: ${S0.name.trim()||"______________________"}    ${niceDay(dayKey(from))} to ${niceDay(dayKey(now))}`),
      h("p",{},`Surgery: ${S0.side||"side not entered"} shoulder${S0.surgeryDate?", "+niceDay(S0.surgeryDate):""}. Sling mode: ${db.sling.on?"on":`off, cleared by ${db.sling.offBy} ${niceDay(db.sling.offDate)}`}.`),
      db.hold&&h("p",{class:"err"},`Exercises are paused since ${nice(db.hold.at)}: ${db.hold.why}`),
      h("h2",{},"Exercises, last 14 days"),rows.length?table(["Exercise","Plan as entered","Cleared by","Done of planned","Estimated angle","Warnings"],rows):h("p",{},"None entered."),
      h("div",{class:"two"},p.length>0&&h("div",{},h("h2",{},"Pain, 0 to 10"),painKey(),painChart(p,260)),...charts.map(([ex,r])=>h("div",{},h("h2",{},motionOf(ex).name+", estimated"),reachChart(ex,r,260)))),
      openNotes().length>0&&h("div",{},h("h2",{},"Things to ask or tell"),h("ul",{style:"gap:2px"},openNotes().slice(-10).map(n=>h("li",{},n.text)),openNotes().length>10&&h("li",{},`${openNotes().length-10} more in the app, under Things to ask or tell`))),
      log.length>0&&h("div",{},h("h2",{},"Changes and pauses"),h("ul",{style:"gap:2px"},log.map(x=>h("li",{},`${nice(x.at)}: ${x.text}`)))),
      h("p",{},"Angles are phone-camera estimates of a typical repeat and can be off by 10 to 15 degrees or more. “Early” means the app said “far enough” about 15 degrees before the limit. The person typed in the plan and the pain scores."))];
}
