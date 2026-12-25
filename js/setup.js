/* Setup, to fill in with a therapist, plus medicine times, appointments, milestones, sound and backup.
   Every medical field starts blank. Nothing here offers a typical value. */
import {MOTIONS, motionOf, blankPlan, planProblems, planChanged, isUnlocked, limitOf, isDay, cap, merge, fresh, looksLikeBackup, dayKey, calendarFile, WARN_BEFORE} from "./logic.js";
import {db, save, note, newId, backup, replace, download} from "./store.js";
import {say, voices} from "./voice.js";
import {h, btn, head, nice, niceDay, clockOf} from "./dom.js";
import {icon} from "./icons.js";
import {unlocked as lockOpens} from "./scenes.js";
import {figure} from "./figure.js";
import {today, ask, goUp, go, route, refresh, planText, install, doses, doseRow, needRow} from "./app.js";
import {aimFigure} from "./session.js";

/* ---- form pieces ---- */
export function choice(label,opts,get,set,cls=""){
  const box=h("div",{class:"choices "+cls}), draw=()=>box.replaceChildren(...opts.map(([v,t])=>btn(t,"",()=>{ set(v); draw(); },{"aria-pressed":String(get()===v)}))); if(opts.some(o=>o[1].length>20)) box.classList.add("long"); else if(opts.length===3) box.classList.add("three"); else if(opts.every(o=>o[1].length<6)) box.classList.add("two"); draw();
  return h("fieldset",{class:"field"},label&&h("legend",{},label),box);
}
const field=(label,input,hint)=>h("label",{class:"field"},h("span",{},label),hint&&h("small",{},hint),input);
const text=(obj,k,attrs={},after)=>h("input",{type:"text",autocomplete:"off",value:obj[k],...attrs,oninput:e=>{ obj[k]=e.target.value; after?.(); }});
const num=(obj,k,id,after)=>text(obj,k,{class:"num",inputmode:"numeric",id},after);
const errors=()=>h("div",{class:"stack tight",role:"alert"});
function showErrors(box,list){ box.replaceChildren(...list.map(t=>h("p",{class:"err"},t))); if(list.length){ box.scrollIntoView({block:"nearest"}); say(list[0],3); } return !list.length; }
/* Deleting always takes a second tap. */
export function twice(label,sure,fn){ let armed=false; const b=btn(label,"slim plain red",()=>{ if(armed) return fn(); armed=true; b.textContent=sure; b.classList.add("solid"); setTimeout(()=>{ armed=false; b.textContent=label; b.classList.remove("solid"); },5000); }); return b; }

/* ---- more ---- */
export const rowLink=(href,ic,t,sub)=>h("a",{class:"card link",href},h("span",{class:"chip"},icon(ic)),h("span",{class:"words"},h("strong",{},t),sub&&h("span",{class:"soft"},sub)));
const LISTS=[["Every day",[["#/notes","ask","Things to ask or tell"],["#/meds","pill","Medicine"],["#/ice","ice","Ice timer"],["#/appts","cal","Appointments"],["#/sling","sling","Sling"],["#/milestones","flag","Milestones"]]],
  ["This app",[["#/setup","setup","Setup"],["#/check","cam","Check the camera"],["#/you","size","Name and text size"],["#/sound","speak","Voice and sound"],["#/backup","save","Backup"],["#/about","info","What this app can't do"]]]];
export const more = () => [h("h1",{},"More"),install&&h("section",{class:"card"},head("home","Put it on your home screen"),h("p",{},"It opens like any other app, and the phone is less likely to erase what you saved."),btn("Add to home screen","go wide",()=>install?.prompt())),
  ...LISTS.flatMap(([t,rows])=>[h("h2",{class:"grouphead"},t),h("div",{class:"group"},rows.map(r=>rowLink(...r)))])];

/* ---- setup ---- */
export function setupPage(){
  const S=db.setup, row=(ex,m,href)=>{ const pic=h("canvas",{class:"thumb",width:168,height:176,"aria-hidden":"true"}); figure(pic,m.id,S.side||"right",.75); return h("a",{class:"card link",href},pic,h("span",{class:"words"},h("strong",{},m.name),isUnlocked(ex,today(),S.surgeryDate)&&h("span",{class:"soft"},`Cleared by ${ex.plan.by}`))); };
  const all=[...MOTIONS.map(m=>[db.exercises.find(x=>x.id===m.id),m,"#/plan/"+m.id]),...db.exercises.filter(x=>x.motion==="custom").map(x=>[x,motionOf(x),"#/plan/"+x.id])], on=all.filter(a=>isUnlocked(a[0],today(),S.surgeryDate)), off=all.filter(a=>!on.includes(a));
  const names=["surgeon","therapist","family"].filter(k=>S[k].phone).length;
  return [h("h1",{},"Setup"),h("p",{},"Fill this in with your surgeon or therapist, or have them check it."),
    h("div",{class:"group"},rowLink("#/surgery","cal","The surgery",[S.side&&`${cap(S.side)} shoulder`,S.surgeryDate&&nice(S.surgeryDate+"T12:00")].filter(Boolean).join(", ")),rowLink("#/phones","phone","Phone numbers",names?`${names} saved`:"None added"),rowLink("#/sheet","sheet","Blank sheet to print","For them to fill in")),
    on.length>0&&h("h2",{class:"grouphead"},"Open now"),on.length>0&&h("div",{class:"group"},on.map(a=>row(...a))),
    h("h2",{class:"grouphead"},"Locked"),h("p",{class:"soft under"},"An A to Z list, not advice. Open only what they told you to do."),h("div",{class:"group"},off.map(a=>row(...a)),rowLink("#/own","plus","Add one that isn't here"))];
}
export function surgeryPage(){
  const S=db.setup;
  ask(goUp,h("h1",{},"The surgery"),h("section",{class:"card"},choice("Which shoulder was operated on?",[["left","Left"],["right","Right"]],()=>S.side,v=>{ S.side=v; save(); }),field("Date of surgery",h("input",{type:"date",id:"surgeryDate",max:today(),value:S.surgeryDate,onchange:e=>{ S.surgeryDate=e.target.value; save(); }}))),
    h("div",{class:"dock"},btn("Done","go big",goUp)));
}
export function phonesPage(){
  const S=db.setup, person=(k,t)=>h("section",{class:"card"},h("h2",{},t),field("Name",text(S[k],"name",{id:k+"-name"},save)),field("Phone number",text(S[k],"phone",{id:k+"-phone",inputmode:"tel"},save)));
  ask(goUp,h("h1",{},"Phone numbers"),h("p",{},"These make the call buttons work. They stay on this device."),person("surgeon","Surgeon"),person("therapist","Physical therapist"),person("family","Family or friend"),h("div",{class:"dock"},btn("Done","go big",goUp)));
}
export function ownPage(){
  const own={name:""}, err=errors();
  ask(goUp,h("h1",{},"Add an exercise"),h("p",{},"Use the name your therapist uses. The app will count it out loud, without the camera."),h("section",{class:"card"},field("Name of the exercise",text(own,"name",{id:"ownName"}))),
    h("div",{class:"dock"},err,btn("Add it, locked","go big",()=>{ if(!showErrors(err,own.name.trim()?[]:["Type a name first."])) return; const x={id:newId(),motion:"custom",name:own.name.trim(),locked:true,plan:blankPlan()}; db.exercises.push(x); save(); go("#/plan/"+x.id); })));
}

/* ---- one exercise's plan: a page about it, then a few short steps, then a last look ---- */
const DAYS=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"], daysText=d=>d.length===7?"Every day":d.map(i=>d.length<3?DAYS[i]:DAYS[i].slice(0,3)).join(", ");
function planLines(m,d){
  const limit=limitOf(d);
  return [["Arm",`${cap(d.arm)}, ${d.type}`],...(m.camera?[["Stay under",limit!=null?`${limit}° ${m.angleIs}`:"They said no angle limit"],["Camera",d.noCam?"Off. The app counts out loud and can't warn about the limit.":"On"]]:[]),["How many",`${d.reps} repeats, ${d.sets} set${+d.sets===1?"":"s"}, ${d.perDay} time${+d.perDay===1?"":"s"} a day`],["Days",daysText(d.days)],["Notes",d.notes.trim()||"None"],
    ["Cleared by",`${d.by==="surgeon"?"Surgeon":"Physical therapist"}${d.who.trim()?" "+d.who.trim():""}, ${niceDay(d.date)}`]];
}
const linesList=rows=>h("dl",{class:"facts"},rows.map(([a,b])=>[h("dt",{},a),h("dd",{class:"quote"},b)]));
let draft=null; // what is being typed, kept while moving between the steps, and saved only at the very end
export function planPage(id,step){
  const old=db.exercises.find(x=>x.id===id), m=old?motionOf(old):MOTIONS.find(x=>x.id===id); if(!m) return setupPage();
  if(step){ if(draft?.id===id) return planStep(m,step); history.replaceState(null,"","#/plan/"+id); } // opened again partway: start from the page about it
  const ex=old||{id,motion:id,name:"",locked:true,plan:blankPlan()}, open=isUnlocked(ex,today(),db.setup.surgeryDate), had=!!ex.plan.date, pic=h("canvas",{width:560,height:588,"aria-hidden":"true"}); aimFigure(pic,ex);
  const begin=()=>{ const d=structuredClone(ex.plan); if(had&&!open) d.by=d.who=d.date=""; draft={id,ex,d,had,open,isNew:!old}; go(`#/plan/${id}/1`); }; // a locked exercise always needs a new clearance
  return [h("h1",{},m.name),h("section",{class:"card"},h("div",{class:"stagebox"},pic),h("p",{},h("span",{class:"pill "+(open?"open":"")},!open&&icon("lock"),open?"Open":"Locked")),h("p",{},m.cue),!open&&btn(had?"Enter the plan again":"Enter the plan","go big wide",begin)),
    open&&h("section",{class:"card"},h("h2",{},"The plan they gave"),linesList(planLines(m,ex.plan)),btn("Change the plan","wide",begin)),
    h("p",{class:"soft"},"The picture shows the kind of movement. It isn't a goal."+(m.rough?" "+m.rough:"")+(m.camera?"":" The camera doesn't follow this one. The app counts out loud.")),
    open&&btn("Lock this exercise","plain red wide",()=>{ ex.locked=true; note(`${m.name}: locked.`); save(); go("#/setup"); }),
    old&&old.motion==="custom"&&twice("Delete this exercise","Tap again to delete",()=>{ db.exercises=db.exercises.filter(x=>x!==old); save(); go("#/setup"); })];
}
function planStep(m,step){
  const {id,ex,d,had,open}=draft, err=errors();
  /* Any change to the plan wipes the clearance, so a bigger angle or more repeats can't slip in under an old approval. */
  const touch=()=>{ if(had&&planChanged(ex.plan,d)&&d.date===ex.plan.date) d.by=d.who=d.date=""; };
  const count=(label,k)=>h("label",{class:"field inline"},h("span",{},label),num(d,k,k,touch));
  const STEPS=[
    {title:"Which arm, and how?",has:["arm","type"],draw:()=>[h("section",{class:"card"},choice("Which arm?",[["left","Left"],["right","Right"]],()=>d.arm,v=>{ d.arm=v; touch(); }),
      choice("How does it move?",[["passive","Passive: something else moves it"],["assisted","Assisted: it gets help"],["active","Active: it moves on its own"]],()=>d.type,v=>{ d.type=v; touch(); })),h("p",{class:"soft"},"Every box starts blank on purpose. Enter only what they told you.")]},
    m.camera&&{title:"How far is allowed?",has:["limit"],draw:()=>{ const pic=h("canvas",{width:312,height:328,"aria-hidden":"true"}), look=()=>aimFigure(pic,{...ex,plan:{...d,limit:/^\d+$/.test(d.limit)?d.limit:""}}), see=()=>{ touch(); look(); }; look();
      return h("section",{class:"card"},h("div",{class:"limitrow"},field("Largest angle, in degrees",num(d,"limit","limit",see)),pic),h("p",{class:"soft"},`Measured ${m.angleIs}. The app says “far enough” about ${WARN_BEFORE}° early.`),
        h("label",{class:"tick"},h("input",{type:"checkbox",id:"noLimit",checked:d.noLimit,onchange:e=>{ d.noLimit=e.target.checked; touch(); }}),h("span",{},"They said there is no limit")),
        h("label",{class:"tick"},h("input",{type:"checkbox",id:"noCam",checked:d.noCam,onchange:e=>{ d.noCam=e.target.checked; touch(); }}),h("span",{},"Don't use the camera. Count out loud, with no warning about the limit."))); }},
    {title:"How many?",has:["reps","sets","perDay"],draw:()=>h("section",{class:"card"},count("Repeats in a set","reps"),count("Sets","sets"),count("Times a day","perDay"))},
    {title:"Which days?",has:["days"],draw:()=>{ const days=h("div",{class:"choices days"}), drawDays=()=>days.replaceChildren(btn("Every day","",()=>{ d.days=d.days.length===7?[]:[0,1,2,3,4,5,6]; drawDays(); touch(); },{"aria-pressed":String(d.days.length===7)}),
      ...DAYS.map((t,i)=>btn(t.slice(0,3),"",()=>{ d.days=d.days.includes(i)?d.days.filter(x=>x!==i):[...d.days,i].sort(); drawDays(); touch(); },{"aria-pressed":String(d.days.includes(i))}))); drawDays();
      return h("section",{class:"card"},days,field("Therapist's notes",h("textarea",{id:"notes",oninput:e=>{ d.notes=e.target.value; touch(); }},d.notes),"Read out loud before each session. You can leave this blank.")); }},
    {title:"Who cleared it?",has:["by","date"],draw:()=>h("section",{class:"card"},had&&(!open||planChanged(ex.plan,d))&&h("p",{class:"err"},open?"The plan changed, so it needs clearing again.":"This exercise is locked, so it needs clearing again."),
      choice("",[["surgeon","Surgeon"],["therapist","Physical therapist"]],()=>d.by,v=>d.by=v),field("Date they cleared it",h("input",{type:"date",id:"clearDate",max:today(),value:d.date,onchange:e=>d.date=e.target.value})),field("Their name",text(d,"who",{id:"who"}),"You can leave this blank."))},
  ].filter(Boolean);
  const to=n=>go(`#/plan/${id}/${n}`), wrong=has=>planProblems(d,m,today(),db.setup.surgeryDate).filter(x=>!has||has.includes(x.field)), n=+step;
  if(step==="check"){ const w=wrong(); if(w.length){ const at=STEPS.findIndex(s=>s.has.includes(w[0].field))+1; history.replaceState(null,"",`#/plan/${id}/${at||1}`); return planStep(m,String(at||1)); } return planCheck(m,()=>to(1)); }
  const s=STEPS[n-1]; if(!s) return planStep(m,"1");
  ask(goUp,h("div",{class:"steps"},h("p",{class:"soft"},`${m.name}, step\u00a0${n}\u00a0of\u00a0${STEPS.length}`),h("div",{class:"bar","aria-hidden":"true"},STEPS.map((_,i)=>h("i",{class:i<n?"on":""})))),h("h1",{},s.title),s.draw(),
    h("div",{class:"dock"},err,btn(n===STEPS.length?"Check it over":"Next","go big",()=>{ if(showErrors(err,wrong(s.has).map(x=>x.msg))) to(n===STEPS.length?"check":n+1); })));
}
function planCheck(m,again){
  const S=db.setup, {ex,d,isNew}=draft, lines=planLines(m,d);
  const watch=[S.side&&d.arm!==S.side&&"This is not the arm that was operated on. Make sure that's right.",db.sling.on&&d.type==="active"&&d.arm===S.side&&"Sling mode is on, and this says the arm moves on its own. Make sure that's what they meant."].filter(Boolean);
  ask(goUp,h("h1",{},"Is this exactly what they told you?"),...watch.map(t=>h("section",{class:"card careful"},h("p",{},t))),h("section",{class:"card"},h("h2",{},m.name),linesList(lines)),
    h("div",{class:"dock"},btn("Yes, open this exercise","go big",()=>{ ex.plan={...d,limit:String(d.limit).trim(),who:d.who.trim(),notes:d.notes.trim()}; ex.locked=false; if(isNew) db.exercises.push(ex); draft=null; note(`${m.name}: cleared by ${d.by}, ${d.date}. ${planText(ex)}`); save(); say(`${m.name} is open.`,3); go("#/exercises"); lockOpens(`${m.name} is open`); }),
      btn("No, change something","slim plain",again)));
  say("Is this exactly what they told you? "+[["Exercise",m.name],...lines].map(x=>x.join(": ")).join(". ")+". "+watch.join(" "),3);
}

/* ---- sling ---- */
export function slingPage(part){
  const s=db.sling, d={by:"",date:""}, err=errors();
  if(!s.on) return [h("h1",{},"Sling"),h("p",{},`Your ${s.offBy} cleared you to stop wearing it on ${niceDay(s.offDate)}.`),btn("Turn the reminders back on","go big wide",()=>{ Object.assign(s,{on:true,offBy:"",offDate:""}); note("Sling mode turned back on."); save(); go("#/today"); })];
  if(part!=="off") return [h("h1",{},"Sling"),h("section",{class:"card"},h("p",{class:"okline"},icon("sling"),"Daily reminder is on"),h("p",{},"Wear your sling the way your surgeon told you.")),h("a",{class:"btn wide",href:"#/sling/off"},"I was told it can come off")];
  ask(goUp,h("h1",{},"Who said it can come off?"),h("p",{class:"soft"},"This stops the sling reminders. It doesn't open any exercises."),h("section",{class:"card"},choice("",[["surgeon","Surgeon"],["therapist","Physical therapist"]],()=>d.by,v=>d.by=v),field("Date they told you",h("input",{type:"date",id:"slingDate",max:today(),onchange:e=>d.date=e.target.value}))),
    h("div",{class:"dock"},err,btn("Turn the reminders off","go big",()=>{ if(!showErrors(err,[!d.by&&"Choose who told you.",!isDay(d.date)?"Enter the date.":d.date>today()&&"That date is in the future."].filter(Boolean))) return; Object.assign(s,{on:false,offBy:d.by,offDate:d.date}); note(`Sling mode off: cleared by ${d.by}, ${d.date}.`); save(); go("#/today"); })));
}

/* ---- medicine ---- */
export function medsPage(part){
  const old=db.meds.find(m=>m.id===part); if(part==="add"||old) return medForm(old);
  const all=[...new Set(db.meds.flatMap(m=>m.times))].sort(), needed=db.meds.filter(m=>!m.times.length), due=doses();
  return [h("h1",{},"Medicine"),
    db.meds.length?h("section",{class:"card divided"},due.map(doseRow),needed.map(needRow),h("p",{class:"soft"},"If you missed one, follow the label or ask your pharmacist. The app can't tell you when it's safe to take more.")):h("p",{},"Add a medicine, and the app reminds you while it's open."),
    h("a",{class:"btn wide "+(db.meds.length?"":"go big"),href:"#/meds/add"},"Add a medicine"),
    db.meds.length>0&&h("details",{class:"card"},h("summary",{},"Change a medicine"),h("div",{class:"stack"},db.meds.map(m=>h("a",{class:"btn wide",href:"#/meds/"+m.id},m.name)))),
    h("details",{class:"card"},h("summary",{},"Set phone alarms too"),h("div",{class:"stack"},h("p",{},"This app can only remind you while it's open on the screen. For a reminder you can count on, set an alarm in the phone's Clock too. You can say:"),...(all.length?all.map(t=>`“Hey Google, set an alarm for ${clockOf(t)} every day.”`):["“Hey Google, set an alarm.”"]).map(t=>h("p",{},h("strong",{},t)))))]; 
}
function medForm(old){
  const d=old?{name:old.name,note:old.note||"",times:old.times.length?[...old.times]:[""],need:!old.times.length}:{name:"",note:"",times:[""],need:false}, err=errors(), times=h("div",{class:"stack"}), draw=()=>times.replaceChildren(...d.times.map((t,i)=>field(d.times.length>1?`Time ${i+1}`:"Time",h("input",{type:"time",id:"medTime"+i,value:t,onchange:e=>d.times[i]=e.target.value}))),btn("Add another time","slim plain",()=>{ d.times.push(""); draw(); })); draw(); times.hidden=d.need;
  ask(goUp,h("h1",{},old?"Change a medicine":"Add a medicine"),h("section",{class:"card"},field("Name on the label",text(d,"name",{id:"medName"})),choice("When do you take it?",[[false,"At set times"],[true,"When needed"]],()=>d.need,v=>{ d.need=v; times.hidden=v; }),times,field("Note from the label",text(d,"note",{id:"medNote"}),"You can leave this blank.")),old&&twice("Delete this medicine","Tap again to delete",()=>{ db.meds=db.meds.filter(x=>x!==old); save(); go("#/meds"); }),
    h("div",{class:"dock"},err,btn("Save","go big",()=>{ const t=d.need?[]:d.times.filter(Boolean); if(!showErrors(err,[!d.name.trim()&&"Type the name.",!d.need&&!t.length&&"Choose a time."].filter(Boolean))) return; const m={name:d.name.trim(),note:d.note.trim(),times:[...new Set(t)].sort()}; if(old) Object.assign(old,m); else db.meds.push({id:newId(),...m}); save(); go("#/meds"); })));
}

/* ---- appointments and milestones ---- */
export function apptsPage(part){
  const old=db.appts.find(a=>a.id===part), d={date:"",time:"",who:"",where:"",...old}, err=errors(), list=[...db.appts].sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)), next=list.filter(a=>a.date>=today()), past=list.filter(a=>a.date<today()).reverse();
  const rows=l=>h("div",{class:"group"},l.map(a=>rowLink("#/appts/"+a.id,"cal",nice(a.date+"T12:00")+(a.time?", "+clockOf(a.time):""),[a.who,a.where].filter(Boolean).join(", "))));
  const add=h("a",{class:"btn go big wide",href:"#/appts/add"},"Add an appointment");
  if(part!=="add"&&!old) return [h("h1",{},"Appointments"),next.length?rows(next):h("p",{},"None coming up."),next.length>0&&h("p",{class:"soft under"},"Tap one to change it or put it in your phone's calendar."),add,past.length>0&&h("h2",{class:"grouphead"},"Earlier"),past.length>0&&rows(past)];
  const ready=()=>showErrors(err,isDay(d.date)?[]:["Choose the date."]);
  ask(goUp,h("h1",{},old?"Appointment":"Add an appointment"),h("section",{class:"card"},field("Date",h("input",{type:"date",id:"apDate",min:old?null:today(),value:d.date,onchange:e=>d.date=e.target.value})),field("Time",h("input",{type:"time",id:"apTime",value:d.time,onchange:e=>d.time=e.target.value})),field("Who with",text(d,"who",{id:"apWho"})),field("Where",text(d,"where",{id:"apWhere"}))),
    old&&btn([icon("cal"),"Add to my phone's calendar"],"wide",()=>{ if(ready()) download("appointment.ics",calendarFile(d),"text/calendar"); }),
    old&&twice("Delete this appointment","Tap again to delete",()=>{ db.appts=db.appts.filter(x=>x!==old); save(); go("#/appts"); }),
    h("div",{class:"dock"},err,btn("Save","go big",()=>{ if(!ready()) return; if(!old) db.appts.push({id:newId(),...d}); else{ if(d.date!==old.date) d.asked=false; Object.assign(old,d); } save(); go("#/appts"); })));
}
export function milestonesPage(part){
  const old=db.milestones.find(m=>m.id===part), d={what:"",date:"",by:"",...old}, err=errors(), what=text(d,"what",{id:"msWhat"}), list=[...db.milestones].sort((a,b)=>a.date.localeCompare(b.date));
  if(part!=="add"&&!old) return [h("h1",{},"Milestones"),h("p",{},"Dates your surgeon or therapist gave you. The app never guesses one."),
    ...list.map(m=>h("section",{class:"card"},h("div",{},h("h2",{},m.what),h("p",{},niceDay(m.date)),h("p",{class:"soft"},`Given by your ${m.by}`)),h("div",{class:"row"},btn(m.done?"Done":"Mark as done","slim",()=>{ m.done=!m.done; save(); refresh(); },{"aria-pressed":String(!!m.done)}),h("a",{class:"btn slim plain",href:"#/milestones/"+m.id},"Change")))),
    h("a",{class:"btn go big wide",href:"#/milestones/add"},"Add a milestone")];
  ask(goUp,h("h1",{},old?"Change a milestone":"Add a milestone"),h("section",{class:"card"},field("What is it?",what),!old&&btn("Sling comes off","slim",()=>{ d.what=what.value="Sling comes off"; }),field("The date they gave",h("input",{type:"date",id:"msDate",value:d.date,onchange:e=>d.date=e.target.value})),choice("Who gave it?",[["surgeon","Surgeon"],["therapist","Physical therapist"]],()=>d.by,v=>d.by=v)),old&&twice("Delete this milestone","Tap again to delete",()=>{ db.milestones=db.milestones.filter(x=>x!==old); save(); go("#/milestones"); }),
    h("div",{class:"dock"},err,btn("Save","go big",()=>{ if(!showErrors(err,[!d.what.trim()&&"Type what it is.",!isDay(d.date)&&"Enter the date they gave.",!d.by&&"Choose who gave the date."].filter(Boolean))) return; const m={what:d.what.trim(),date:d.date,by:d.by}; if(old) Object.assign(old,m); else db.milestones.push({id:newId(),...m,done:false}); save(); go("#/milestones"); })));
}

/* ---- voice and sound ---- */
export function soundPage(){
  const S=db.setup, vs=voices(), set=(k,v)=>{ S[k]=v; save(); };
  return [h("h1",{},"Voice and sound"),h("section",{class:"card"},choice("Speak out loud?",[[true,"Yes"],[false,"No"]],()=>S.voiceOut,v=>set("voiceOut",v)),choice("How fast?",[[.75,"Slow"],[.9,"Relaxed"],[1.05,"Normal"]],()=>S.rate,v=>set("rate",v)),
      vs.length>1&&field("Voice",h("select",{id:"voiceName",onchange:e=>set("voiceName",e.target.value)},h("option",{value:""},"Best on this device"),vs.map(v=>h("option",{value:v.name,selected:v.name===S.voiceName},v.name)))),btn("Try the voice","slim",()=>say("Hello. This is how I'll sound. Nice and easy.",3))),
    h("section",{class:"card"},choice("Start and pause by voice?",[[true,"Yes"],[false,"No"]],()=>S.voiceIn,v=>set("voiceIn",v)),h("p",{class:"soft"},"Say “go” to start and “stop” to pause. The microphone is listened to on this device only.")),
    h("section",{class:"card"},choice("Seconds between counts, without the camera",[[6,"6"],[8,"8"],[12,"12"]],()=>S.pace,v=>set("pace",v)),h("p",{class:"soft"},"Ask your therapist if you're not sure."))];
}

/* ---- backup ---- */
const many=(n,w)=>`${n} ${w}${n===1?"":"s"}`;
export function backupPage(){
  const out=h("div",{class:"stack",role:"status"}), n=db.sessions.length;
  const pick=async e=>{ const f=e.target.files[0]; if(!f) return; let j; try{ j=JSON.parse(await f.text()); }catch{}
    if(!looksLikeBackup(j)){ out.replaceChildren(h("p",{class:"err"},"That file isn't a backup from this app. Nothing was changed.")); say("That file isn't a backup from this app.",3); return; }
    const next=merge(j); out.replaceChildren(h("p",{class:"big"},`This backup has ${many(next.sessions.length,"progress record")} and ${many(next.exercises.length,"exercise")}. It will replace what is on this device now: ${many(n,"progress record")} and ${many(db.exercises.length,"exercise")}.`),btn("Replace with this backup","go big wide",()=>{ replace(next); note("Restored from a backup."); save(); say("Your backup is back.",3); go("#/today"); }),btn("Cancel","wide",()=>route())); };
  return [h("h1",{},"Backup"),h("p",{},"Everything is saved on this device only. Phones can erase saved website data, so keep a copy."),
    h("section",{class:"card"},h("p",{},db.lastBackup?`Last backup: ${nice(db.lastBackup)}`:"No backup yet"),btn("Save a backup","go big wide",()=>{ backup(); route(); say("Backup saved in your downloads.",3); }),h("p",{class:"soft"},"It goes to Downloads. It has health details in it, so keep it private.")),
    h("section",{class:"card"},h("label",{class:"field"},h("span",{},"Restore from a backup"),h("input",{type:"file",id:"restore",accept:".json,application/json",onchange:pick})),out),
    h("details",{class:"card"},h("summary",{},"Start fresh"),h("div",{class:"stack"},h("p",{},"Erases everything saved on this device. Save a backup first if you may want it."),twice("Erase everything","Tap again to erase it all",()=>{ replace(fresh()); go("#/today"); })))];
}
