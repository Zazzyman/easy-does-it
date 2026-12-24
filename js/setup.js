/* Setup for him and his therapist, plus medicine times, appointments, milestones, sound and backup.
   Every medical field starts blank. Nothing here offers a typical value. */
import {MOTIONS, motionOf, blankPlan, planProblems, planChanged, isUnlocked, limitOf, isDay, cap, merge, fresh, looksLikeBackup, dayKey, WARN_BEFORE} from "./logic.js";
import {db, save, note, newId, backup, replace} from "./store.js";
import {say, voices} from "./voice.js";
import {h, btn, head, nice, niceDay, clockOf} from "./dom.js";
import {icon} from "./icons.js";
import {unlocked as lockOpens} from "./scenes.js";
import {figure} from "./figure.js";
import {today, paint, go, route, refresh, planText, install} from "./app.js";
import {aimFigure} from "./session.js";

/* ---- form pieces ---- */
export function choice(label,opts,get,set,cls=""){
  const box=h("div",{class:"choices "+cls}), draw=()=>box.replaceChildren(...opts.map(([v,t])=>btn(t,"",()=>{ set(v); draw(); },{"aria-pressed":String(get()===v)}))); if(opts.some(o=>o[1].length>16)) box.classList.add("long"); else if(opts.length===3) box.classList.add("three"); draw();
  return h("fieldset",{class:"field"},label&&h("legend",{},label),box);
}
const field=(label,input,hint)=>h("label",{class:"field"},h("span",{},label),hint&&h("small",{},hint),input);
const text=(obj,k,attrs={},after)=>h("input",{type:"text",autocomplete:"off",value:obj[k],...attrs,oninput:e=>{ obj[k]=e.target.value; after?.(); }});
const num=(obj,k,id,after)=>text(obj,k,{class:"num",inputmode:"numeric",id},after);
const errors=()=>h("div",{class:"stack tight",role:"alert"});
function showErrors(box,list){ box.replaceChildren(...list.map(t=>h("p",{class:"err"},t))); if(list.length){ box.scrollIntoView({block:"center"}); say(list[0],3); } return !list.length; }
/* Deleting always takes a second tap. */
function twice(label,sure,fn){ let armed=false; const b=btn(label,"stop slim",()=>{ if(armed) return fn(); armed=true; b.textContent=sure; b.classList.add("solid"); setTimeout(()=>{ armed=false; b.textContent=label; b.classList.remove("solid"); },5000); }); return b; }

/* ---- more ---- */
export const rowLink=(href,ic,t)=>h("a",{class:"card link",href},h("span",{class:"chip"},icon(ic)),h("strong",{},t));
const LISTS=[["Exercises",[["#/setup","setup","Setup, for you and your therapist"],["#/sheet","sheet","Blank plan sheet to print"],["#/check","cam","Check the camera and voice"]]],
  ["Every day",[["#/notes","ask","Things to ask or tell"],["#/sling","sling","Sling"],["#/meds","pill","Medicine times"],["#/appts","cal","Appointments"],["#/milestones","flag","Milestones from your surgeon"]]],
  ["This app",[["#/sound","speak","Voice and sound"],["#/you","size","Name, note and text size"],["#/backup","save","Backup and restore"],["#/about","info","What this app can't do"]]]];
export const more = () => [h("h1",{},"More"),install&&h("section",{class:"card"},head("home","Put it on your home screen"),h("p",{},"Then it opens like any other app, and the phone is less likely to erase what you saved."),btn("Add to home screen","go wide",()=>install?.prompt())),
  ...LISTS.flatMap(([t,rows])=>[h("h2",{class:"grouphead"},t),h("div",{class:"group"},rows.map(r=>rowLink(...r)))])];

/* ---- setup ---- */
export function setupPage(){
  const S=db.setup, row=(ex,m,href)=>{ const open=isUnlocked(ex,today(),S.surgeryDate); const pic=h("canvas",{class:"thumb",width:168,height:176,"aria-hidden":"true"}); figure(pic,m.id,S.side||"right",.75); return h("a",{class:"card link",href},pic,h("span",{class:"stack tight"},h("strong",{},m.name),h("span",{class:"pill "+(open?"open":"")},!open&&icon("lock"),open?"Open":"Locked"),open&&h("span",{class:"soft"},`Cleared by ${ex.plan.by}, ${niceDay(ex.plan.date)}`),!m.camera&&h("span",{class:"soft"},"Counted out loud, no camera"))); };
  const own={name:""}, err=errors(), person=(k,t)=>h("div",{class:"stack"},h("h3",{},t),field("Name",text(S[k],"name",{id:k+"-name"},save)),field("Phone number",text(S[k],"phone",{id:k+"-phone",inputmode:"tel"},save)));
  const grouped=()=>{ const all=[...MOTIONS.map(m=>[db.exercises.find(x=>x.id===m.id),m,"#/plan/"+m.id]),...db.exercises.filter(x=>x.motion==="custom").map(x=>[x,motionOf(x),"#/plan/"+x.id])], on=all.filter(a=>isUnlocked(a[0],today(),S.surgeryDate)), off=all.filter(a=>!on.includes(a));
    return [on.length>0&&h("h2",{class:"grouphead"},"Open now"),on.length>0&&h("div",{class:"group"},on.map(a=>row(...a))),on.length>0&&h("h2",{class:"grouphead"},"Locked"),h("div",{class:"group"},off.map(a=>row(...a)))]; };
  return [h("h1",{},"Setup"),h("p",{class:"big"},"Fill this in with your surgeon or physical therapist, or have them check it."),h("a",{class:"btn wide",href:"#/sheet"},"Print a blank sheet for them"),
    h("section",{class:"card"},head("cal","The surgery"),choice("Which shoulder was operated on?",[["left","Left"],["right","Right"]],()=>S.side,v=>{ S.side=v; save(); }),field("Date of surgery",h("input",{type:"date",id:"surgeryDate",max:today(),value:S.surgeryDate,onchange:e=>{ S.surgeryDate=e.target.value; save(); }}))),
    h("section",{class:"card careful"},head("move","Exercises the app can follow"),h("p",{},"This is an A to Z list of what the app can follow. It is not a recommendation. Everything starts locked. Open only what your surgeon or therapist has told you to do.")),
    ...grouped(),
    h("section",{class:"card"},head("sheet","Not on the list?"),h("p",{},"Type the name your therapist uses. The app will count it out loud, without the camera."),field("Name of the exercise",text(own,"name",{id:"ownName"})),err,
      btn("Add it, locked","wide",()=>{ if(!showErrors(err,own.name.trim()?[]:["Type a name first."])) return; const x={id:newId(),motion:"custom",name:own.name.trim(),locked:true,plan:blankPlan()}; db.exercises.push(x); save(); go("#/plan/"+x.id); })),
    h("section",{class:"card"},head("phone","Phone numbers"),h("p",{},"These make the call buttons work. They stay on this device."),person("surgeon","Surgeon"),person("therapist","Physical therapist"),person("family","Family or friend"))];
}

export function planPage(id){
  const old=db.exercises.find(x=>x.id===id), m=old?motionOf(old):MOTIONS.find(x=>x.id===id); if(!m) return setupPage();
  const ex=old||{id,motion:id,name:"",locked:true,plan:blankPlan()}, d=structuredClone(ex.plan), open=isUnlocked(ex,today(),db.setup.surgeryDate), had=!!ex.plan.date;
  if(had&&!open) d.by=d.who=d.date=""; // a locked exercise always needs a new clearance
  const clear=h("section",{class:"card"}), err=errors(), pic=h("canvas",{width:560,height:588,"aria-hidden":"true"});
  const redraw=()=>aimFigure(pic,{...ex,plan:{...d,limit:/^\d+$/.test(d.limit)?d.limit:""}});
  /* Any change to the plan wipes the clearance, so a bigger angle or more repeats can't slip in under an old approval. */
  const touch=()=>{ redraw(); if(had&&planChanged(ex.plan,d)&&d.date===ex.plan.date){ d.by=d.who=d.date=""; drawClear(true); } };
  const drawClear=changed=>clear.replaceChildren(head("setup","Who cleared it, and when?"),...[(changed||had&&!open)&&h("p",{class:"err"},changed?"The plan changed, so it needs clearing again.":"This exercise is locked, so it needs clearing again.")].filter(Boolean),
    choice("Cleared by",[["surgeon","Surgeon"],["therapist","Physical therapist"]],()=>d.by,v=>d.by=v),field("Their name",text(d,"who",{id:"who"}),"You can leave this blank."),field("Date they cleared it",h("input",{type:"date",id:"clearDate",max:today(),value:d.date,onchange:e=>d.date=e.target.value})));
  drawClear(false); redraw();
  const DAYS=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"], days=h("div",{class:"choices days"}), drawDays=()=>days.replaceChildren(btn("Every day","",()=>{ d.days=d.days.length===7?[]:[0,1,2,3,4,5,6]; drawDays(); touch(); },{"aria-pressed":String(d.days.length===7)}),
    ...DAYS.map((t,i)=>btn(t,"",()=>{ d.days=d.days.includes(i)?d.days.filter(x=>x!==i):[...d.days,i].sort(); drawDays(); touch(); },{"aria-pressed":String(d.days.includes(i))}))); drawDays();
  const next=()=>{ if(showErrors(err,planProblems(d,m,today(),db.setup.surgeryDate).map(x=>x.msg))) confirmPlan(ex,m,d,!old); };
  return [h("h1",{},m.name),h("p",{},h("span",{class:"pill "+(open?"open":"")},!open&&icon("lock"),open?"Open":"Locked")),
    h("section",{class:"card"},h("div",{class:"stagebox"},pic),h("p",{},m.cue),h("p",{class:"soft"},"The picture shows the kind of movement. It isn't a goal."),m.rough&&h("p",{},h("strong",{},"Good to know: "),m.rough),!m.camera&&h("p",{},"The camera doesn't follow this one. The app counts out loud.")),
    h("section",{class:"card"},head("sheet","The plan they gave"),h("p",{class:"soft"},"Every box starts blank on purpose. Enter only what they told you."),
      choice("Which arm?",[["left","Left"],["right","Right"]],()=>d.arm,v=>{ d.arm=v; touch(); }),
      choice("How does the arm move?",[["passive","Passive: something else moves it"],["assisted","Assisted: it gets help"],["active","Active: it moves on its own"]],()=>d.type,v=>{ d.type=v; touch(); }),
      m.camera&&h("div",{class:"stack"},field("Largest angle allowed, in degrees",num(d,"limit","limit",touch),`Measured ${m.angleIs}. The app says “far enough” about ${WARN_BEFORE}° before this, because camera angles are estimates.`),
        h("label",{class:"tick"},h("input",{type:"checkbox",id:"noLimit",checked:d.noLimit,onchange:e=>{ d.noLimit=e.target.checked; touch(); }}),h("span",{},"They said there is no angle limit for this one")),
        h("label",{class:"tick"},h("input",{type:"checkbox",id:"noCam",checked:d.noCam,onchange:e=>{ d.noCam=e.target.checked; touch(); }}),h("span",{},"Don't use the camera for this one. Count out loud instead, with no warning about the limit."))),
      field("Repeats in each set",num(d,"reps","reps",touch)),field("Number of sets",num(d,"sets","sets",touch)),field("Times a day",num(d,"perDay","perDay",touch)),h("fieldset",{class:"field"},h("legend",{},"On which days?"),days),
      field("Therapist's notes",h("textarea",{id:"notes",oninput:e=>{ d.notes=e.target.value; touch(); }},d.notes),"The app reads these out loud before each session.")),
    clear,err,btn("Check it over","go big wide",next),
    open&&btn("Lock this exercise","stop wide",()=>{ ex.locked=true; note(`${m.name}: locked.`); save(); go("#/setup"); }),
    old&&old.motion==="custom"&&twice("Delete this exercise","Tap again to delete",()=>{ db.exercises=db.exercises.filter(x=>x!==old); save(); go("#/setup"); })];
}
function confirmPlan(ex,m,d,isNew){
  const S=db.setup, limit=limitOf(d), who=`${d.by==="surgeon"?"Surgeon":"Physical therapist"}${d.who.trim()?" "+d.who.trim():""}`;
  const lines=[["Exercise",m.name],["Arm",cap(d.arm)],["How it moves",cap(d.type)],...(m.camera?[["Stay under",limit!=null?`${limit}° ${m.angleIs}`:"They said no angle limit"],["Camera",d.noCam?"Off. The app counts out loud and can't warn about the limit.":"On"]]:[]),["How many",`${d.reps} repeats, ${d.sets} set${+d.sets===1?"":"s"}`],["How often",`${d.perDay} time${+d.perDay===1?"":"s"} a day, ${d.days.length===7?"every day":d.days.map(i=>["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][i]).join(", ")}`],["Notes",d.notes.trim()||"None"],["Cleared by",`${who}, ${niceDay(d.date)}`]];
  const watch=[S.side&&d.arm!==S.side&&"This is not the arm that was operated on. Make sure that's right.",db.sling.on&&d.type==="active"&&d.arm===S.side&&"Sling mode is on, and this says the arm moves on its own. Make sure that's what they meant."].filter(Boolean);
  paint(h("h1",{},"Is this exactly what they told you?"),h("section",{class:"card divided"},lines.map(([a,b])=>h("div",{},h("p",{class:"soft"},a),h("p",{class:"big quote"},h("strong",{},b))))),...watch.map(t=>h("section",{class:"card careful"},h("p",{class:"big"},t))),
    btn("Yes, open this exercise","go big wide",()=>{ ex.plan={...d,limit:String(d.limit).trim(),who:d.who.trim(),notes:d.notes.trim()}; ex.locked=false; if(isNew) db.exercises.push(ex); note(`${m.name}: cleared by ${d.by}, ${d.date}. ${planText(ex)}`); save(); say(`${m.name} is open.`,3); go("#/exercises"); lockOpens(`${m.name} is open`); }),
    btn("No, go back","wide",()=>{ paint(planPage2(ex,m,d,isNew)); }));
  say("Is this exactly what they told you? "+lines.map(x=>x.join(": ")).join(". ")+". "+watch.join(" "),3);
}
/* Going back keeps what was typed. */
function planPage2(ex,m,d,isNew){ const keep=ex.plan, at=db.exercises.indexOf(ex); const tmp={...ex,plan:d,locked:false}; if(isNew) db.exercises.push(tmp); else db.exercises[at]=tmp; const page=planPage(ex.id); if(isNew) db.exercises.pop(); else{ db.exercises[at]=ex; ex.plan=keep; } return page; }

/* ---- sling ---- */
export function slingPage(){
  const s=db.sling, d={by:"",date:""}, err=errors();
  if(!s.on) return [h("h1",{},"Sling"),h("p",{class:"big"},`Your ${s.offBy} cleared you to stop wearing it on ${niceDay(s.offDate)}.`),btn("Turn Sling mode back on","go big wide",()=>{ Object.assign(s,{on:true,offBy:"",offDate:""}); note("Sling mode turned back on."); save(); go("#/today"); })];
  return [h("h1",{},"Sling mode is on"),h("p",{class:"big"},"Wear your sling the way your surgeon told you. The app reminds you every day."),h("section",{class:"card"},head("sling","Were you told the sling can come off for good?"),h("p",{},"This only stops the reminders. It doesn't open any exercises."),
    choice("Who told you?",[["surgeon","Surgeon"],["therapist","Physical therapist"]],()=>d.by,v=>d.by=v),field("Date they told you",h("input",{type:"date",id:"slingDate",max:today(),onchange:e=>d.date=e.target.value})),err,
    btn("Turn Sling mode off","wide",()=>{ if(!showErrors(err,[!d.by&&"Choose who told you.",!isDay(d.date)?"Enter the date.":d.date>today()&&"That date is in the future."].filter(Boolean))) return; Object.assign(s,{on:false,offBy:d.by,offDate:d.date}); note(`Sling mode off: cleared by ${d.by}, ${d.date}.`); save(); go("#/today"); }))];
}

/* ---- medicine ---- */
export function medsPage(){
  const d={name:"",note:"",times:[""],need:false}, err=errors(), times=h("div",{class:"stack"}), draw=()=>times.replaceChildren(...d.times.map((t,i)=>field(d.times.length>1?`Time ${i+1}`:"Time",h("input",{type:"time",id:"medTime"+i,value:t,onchange:e=>d.times[i]=e.target.value}))),btn("Add another time","slim",()=>{ d.times.push(""); draw(); })); draw();
  const all=[...new Set(db.meds.flatMap(m=>m.times))].sort();
  return [h("h1",{},"Medicine times"),h("p",{class:"big"},"Type these from the label or from what your doctor told you. The app only reminds you. It gives no advice about doses."),
    ...db.meds.map(m=>h("section",{class:"card"},head("pill",m.name),h("p",{class:"big"},m.times.length?m.times.map(clockOf).join(", "):"Only when needed"),m.note&&h("p",{class:"quote"},m.note),twice("Delete","Tap again to delete",()=>{ db.meds=db.meds.filter(x=>x!==m); save(); route(); }))),
    h("section",{class:"card careful"},head("clock","Also set phone alarms"),h("p",{},"This app can only remind you while it's open on the screen. For a reminder you can count on, set an alarm in the phone's Clock too. You can say:"),...(all.length?all:[]).map(t=>h("p",{class:"big"},h("strong",{},`“Hey Google, set an alarm for ${clockOf(t)} every day.”`))),!all.length&&h("p",{class:"big"},h("strong",{},"“Hey Google, set an alarm.”"))),
    h("section",{class:"card"},h("h2",{},"Add a medicine"),field("Name",text(d,"name",{id:"medName"})),choice("When do you take it?",[[false,"At set times"],[true,"When needed"]],()=>d.need,v=>{ d.need=v; times.hidden=v; }),times,field("Note from the label",text(d,"note",{id:"medNote"}),"You can leave this blank."),err,
      btn("Save","go big wide",()=>{ const t=d.need?[]:d.times.filter(Boolean); if(!showErrors(err,[!d.name.trim()&&"Type the name.",!d.need&&!t.length&&"Choose a time."].filter(Boolean))) return; db.meds.push({id:newId(),name:d.name.trim(),note:d.note.trim(),times:[...new Set(t)].sort()}); save(); route(); }))];
}

/* ---- appointments and milestones ---- */
export function apptsPage(){
  const d={date:"",time:"",who:"",where:""}, err=errors(), list=[...db.appts].sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
  return [h("h1",{},"Appointments"),...list.map(a=>h("section",{class:"card"},head("cal",niceDay(a.date)+(a.time?", "+clockOf(a.time):"")),h("p",{},[a.who,a.where].filter(Boolean).join(", ")),twice("Delete","Tap again to delete",()=>{ db.appts=db.appts.filter(x=>x!==a); save(); route(); }))),
    h("section",{class:"card"},h("h2",{},"Add an appointment"),field("Date",h("input",{type:"date",id:"apDate",min:today(),onchange:e=>d.date=e.target.value})),field("Time",h("input",{type:"time",id:"apTime",onchange:e=>d.time=e.target.value})),field("Who with",text(d,"who",{id:"apWho"})),field("Where",text(d,"where",{id:"apWhere"})),err,
      btn("Save","go big wide",()=>{ if(!showErrors(err,isDay(d.date)?[]:["Choose the date."])) return; db.appts.push({id:newId(),...d}); save(); route(); }))];
}
export function milestonesPage(){
  const d={what:"",date:"",by:""}, err=errors(), what=text(d,"what",{id:"msWhat"}), list=[...db.milestones].sort((a,b)=>a.date.localeCompare(b.date));
  return [h("h1",{},"Milestones"),h("p",{class:"big"},"Enter only dates your surgeon or therapist gave you. The app never guesses one."),
    ...list.map(m=>h("section",{class:"card"},head("flag",m.what),h("p",{class:"big"},niceDay(m.date)),h("p",{class:"soft"},`Date given by your ${m.by}.`),h("div",{class:"row"},btn(m.done?"Done":"Mark as done","slim",()=>{ m.done=!m.done; save(); refresh(); },{"aria-pressed":String(!!m.done)}),twice("Delete","Tap again to delete",()=>{ db.milestones=db.milestones.filter(x=>x!==m); save(); route(); })))),
    h("section",{class:"card"},h("h2",{},"Add a milestone"),field("What",what),btn("Sling comes off","slim",()=>{ d.what=what.value="Sling comes off"; }),choice("Who gave the date?",[["surgeon","Surgeon"],["therapist","Physical therapist"]],()=>d.by,v=>d.by=v),field("The date they gave",h("input",{type:"date",id:"msDate",onchange:e=>d.date=e.target.value})),err,
      btn("Save","go big wide",()=>{ if(!showErrors(err,[!d.what.trim()&&"Type what it is.",!d.by&&"Choose who gave the date.",!isDay(d.date)&&"Enter the date they gave."].filter(Boolean))) return; db.milestones.push({id:newId(),what:d.what.trim(),date:d.date,by:d.by,done:false}); save(); route(); }))];
}

/* ---- voice and sound ---- */
export function soundPage(){
  const S=db.setup, vs=voices(), set=(k,v)=>{ S[k]=v; save(); };
  return [h("h1",{},"Voice and sound"),h("section",{class:"card"},choice("Speak instructions out loud?",[[true,"Yes"],[false,"No"]],()=>S.voiceOut,v=>set("voiceOut",v)),choice("How fast?",[[.75,"Slow"],[.9,"Relaxed"],[1.05,"Normal"]],()=>S.rate,v=>set("rate",v)),
      vs.length>1&&field("Voice",h("select",{id:"voiceName",onchange:e=>set("voiceName",e.target.value)},h("option",{value:""},"Best on this device"),vs.map(v=>h("option",{value:v.name,selected:v.name===S.voiceName},v.name)))),btn("Try the voice","wide",()=>say("Hello. This is how I'll sound. Nice and easy.",3))),
    h("section",{class:"card"},choice("Start and pause by voice?",[[true,"Yes"],[false,"No"]],()=>S.voiceIn,v=>set("voiceIn",v)),h("p",{},"Say “go” to start or carry on, and “stop” to pause. The microphone is listened to on this device only.")),
    h("section",{class:"card"},choice("When I count without the camera, how long between counts?",[[6,"6 seconds"],[8,"8 seconds"],[12,"12 seconds"]],()=>S.pace,v=>set("pace",v)),h("p",{class:"soft"},"Ask your therapist if you're not sure."))];
}

/* ---- backup ---- */
const many=(n,w)=>`${n} ${w}${n===1?"":"s"}`;
export function backupPage(){
  const out=h("div",{class:"stack",role:"status"}), n=db.sessions.length;
  const pick=async e=>{ const f=e.target.files[0]; if(!f) return; let j; try{ j=JSON.parse(await f.text()); }catch{}
    if(!looksLikeBackup(j)){ out.replaceChildren(h("p",{class:"err"},"That file isn't a backup from this app. Nothing was changed.")); say("That file isn't a backup from this app.",3); return; }
    const next=merge(j); out.replaceChildren(h("p",{class:"big"},`This backup has ${many(next.sessions.length,"progress record")} and ${many(next.exercises.length,"exercise")}. It will replace what is on this device now: ${many(n,"progress record")} and ${many(db.exercises.length,"exercise")}.`),btn("Replace with this backup","go big wide",()=>{ replace(next); note("Restored from a backup."); save(); say("Your backup is back.",3); go("#/today"); }),btn("Cancel","wide",()=>route())); };
  return [h("h1",{},"Backup and restore"),h("p",{class:"big"},"Everything is saved on this device only. Phones can erase saved website data, so keep a copy."),
    h("section",{class:"card"},head("save","Backup"),h("p",{},db.lastBackup?`Last backup: ${nice(db.lastBackup)}.`:"No backup yet."),btn("Save a backup","go big wide",()=>{ backup(); route(); say("Backup saved in your downloads.",3); }),h("p",{class:"soft"},"The file goes to Downloads. It has health details in it, so keep it private.")),
    h("section",{class:"card"},head("sheet","Restore"),h("label",{class:"field"},h("span",{},"Choose a backup file"),h("input",{type:"file",id:"restore",accept:".json,application/json",onchange:pick})),out),
    h("section",{class:"card"},h("h2",{},"Start fresh"),h("p",{},"Erases everything saved on this device. Save a backup first if you may want it."),twice("Erase everything","Tap again to erase it all",()=>{ replace(fresh()); go("#/today"); }))];
}
