/* Pages, the pain check before and after, and reminders while the app is open. */
import {motionOf, isUnlocked, limitOf, dueToday, dayKey, usualPain, painStop, other, pastAppts, nextAppt, nearDay, cap} from "./logic.js";
import {db, save, saveFailed, note, keepData, takeIn} from "./store.js";
import {say, hush, alarm} from "./voice.js";
import {h, btn, head, nice, niceDay, clock, clockOf} from "./dom.js";
import {icon} from "./icons.js";
import {mark, settling, opening, dial, tick as bigTick} from "./scenes.js";
import "./figure.js";
import {startSession, run, aimFigure, armLine, pause, hurts} from "./session.js";
import {LIMITS} from "./limits.js";
import * as setup from "./setup.js";
import * as progress from "./progress.js";
import * as extras from "./extras.js";

const $=id=>document.getElementById(id), main=$("main");
export const today = () => dayKey(Date.now());
export const unlocked = () => db.exercises.filter(x=>isUnlocked(x,today(),db.setup.surgeryDate));
const busy = () => run&&!run.over;
const fig = (ex,w=312) => { const c=h("canvas",{width:w,height:Math.round(w*1.05),"aria-hidden":"true"}); aimFigure(c,ex); return c; };
export const aloud = (label,text) => btn([icon("speak"),label||"Read this to me"],"slim plain",()=>say(text,3));

/* The top bar: the app's name on the four main pages, and a Back button everywhere else. */
let backTo=null;
const setBack=fn=>{ backTo=fn; $("back").hidden=!fn; document.querySelector(".brand").hidden=!!fn; };
$("back").onclick=()=>backTo?.();
let typed=false; // true once something has been typed on this page
let stay=false; // true while the same page is only being brought up to date
export const paint = (...kids) => { typed=false; const b=document.body; delete b.dataset.page; delete b.dataset.step; setBack(null); main.replaceChildren(...kids.flat(3).filter(Boolean)); main.classList.remove("enter"); if(stay) return; scrollTo(0,0); void main.offsetWidth; main.classList.add("enter"); };
/* A question or a form gets the whole screen: the menu is put away, so it can never cover a button. */
export const ask = (back,...kids) => { paint(...kids); document.body.dataset.step=""; setBack(back); };
/* After a small tap, such as marking a medicine, the page stays where it was. */
export const refresh = () => { const y=scrollY; stay=true; try{ route(); }finally{ stay=false; } scrollTo(0,y); };
export const go = hash => { if(location.hash===hash) route(); else location.hash=hash; };
export function callButtons(){
  return ["surgeon","therapist","family"].map(k=>[k,db.setup[k]]).filter(([,p])=>p.phone).map(([k,p])=>h("a",{class:"btn go wide",href:"tel:"+p.phone.replace(/[^\d+*#,]/g,"")},icon("phone"),`Call ${p.name||(k==="family"?"family":"your "+k)}`));
}
export function planText(ex){ const p=ex.plan, l=limitOf(p); return `${armLine(p)}, ${p.type}. ${p.reps} times, ${p.sets} set${+p.sets===1?"":"s"}, ${p.perDay} time${+p.perDay===1?"":"s"} a day.${l!=null?` Stay under ${l}°.`:""}`; }

/* ---------------------------------------------------------------- routes */
const PAGES={today:todayPage, exercises:exercisesPage, about:aboutPage, okay:okayPage, pain:painPage, ice:icePage, more:setup.more, setup:setup.setupPage, surgery:setup.surgeryPage, phones:setup.phonesPage, own:setup.ownPage, plan:setup.planPage, meds:setup.medsPage, milestones:setup.milestonesPage,
  appts:setup.apptsPage, sling:setup.slingPage, sound:setup.soundPage, backup:setup.backupPage, check:extras.checkPage, notes:extras.notesPage, you:extras.youPage, sheet:extras.sheetPage, progress:progress.progressPage, report:progress.reportPage};
/* The way back: the page before, or the page above this one if the app was opened here. */
const TABS=["today","exercises","progress","more"], ABOVE={surgery:"setup",phones:"setup",own:"setup",plan:"setup",report:"progress",okay:"today",pain:"today",ice:"today"};
let trail=[];
function follow(name){ const at=trail.indexOf(location.hash); if(TABS.includes(name)) trail=["#/"+name]; else if(at>=0) trail.length=at+1; else trail.push(location.hash); }
export const goUp = () => go(trail.length>1?trail.at(-2):"#/"+(ABOVE[location.hash.split("/")[1]]||"more"));
export function route(){
  const [,want,arg,part]=location.hash.split("/"), name=PAGES[want]?want:"today"; extras.leave(); extras.applySize(); document.body.dataset.free=other(db.setup.side||"right"); hush(); follow(name);
  const root=trail[0].slice(2), tab=TABS.includes(root)?root:TABS.includes(ABOVE[name])?ABOVE[name]:"more";
  document.querySelectorAll("nav.tabs a").forEach(a=>a.hash==="#/"+tab?a.setAttribute("aria-current","page"):a.removeAttribute("aria-current"));
  if((!db.setup.side||!db.setup.agreed)&&name!=="backup") return welcome();
  const kids=PAGES[name](arg,part); if(kids){ paint(kids); if(!TABS.includes(name)) setBack(goUp); } // a form draws itself, with ask()
  document.body.dataset.page=name; drawn=Date.now();
}
/* The app can sit open for hours or overnight. When it's looked at again, a page that shows today is brought up to date. Forms and questions are left alone. */
let drawn=0;
function catchUp(){
  if(document.hidden||busy()) return; const b=document.body.dataset, first=!db.setup.side||!db.setup.agreed, news=takeIn();
  if(!$("alert").hidden) return; if(first&&news) return route(); if(b.step!=null) return;
  const live=["today","exercises","progress","meds","appts"].includes(b.page);
  if(live&&dayKey(drawn)!==today()) route(); else if(news&&!typed||live&&Date.now()-drawn>6e5) refresh();
}
document.addEventListener("visibilitychange",catchUp); addEventListener("pageshow",catchUp); addEventListener("storage",catchUp);
/* A message about a missing answer goes away once something is answered, so it doesn't sit over the choices. */
for(const ev of ["click","input"]) main.addEventListener(ev,e=>{ if(ev==="input") typed=true; if(e.target.closest(".choices,input,textarea,select")) main.querySelectorAll(".dock [role=alert]").forEach(x=>x.matches(".err")?x.hidden=true:x.replaceChildren()); },true);
addEventListener("hashchange",()=>{ if(!busy()) route(); });
document.addEventListener("click",e=>{ const l=e.target.closest?.('a[href^="#/"]'); if(l&&l.hash===location.hash&&!busy()) route(); }); // tapping the tab you're on still leaves a question screen
$("bPause").onclick=()=>pause(); $("bHurt").onclick=hurts;
document.querySelectorAll("nav.tabs a").forEach(a=>a.prepend(icon(a.dataset.icon))); $("back").prepend(icon("back")); mark(document.querySelector("header.top canvas")); dial();
document.addEventListener("click",e=>{ if(e.target.closest?.(".btn,nav.tabs a,.card.link")) navigator.vibrate?.(9); }); // a small tick under the thumb

/* ---------------------------------------------------------------- first use */
function welcome(){
  if(!db.setup.side){
    const pick=s=>{ db.setup.side=s; save(); keepData(); route(); };
    return ask(null,h("h1",{},"Which shoulder was operated on?"),
      h("div",{class:"sides"},["left","right"].map(s=>{ const c=h("canvas",{width:420,height:420,"aria-hidden":"true"}); Object.assign(c.dataset,{motion:"bust",side:s}); return btn([c,h("span",{},`${cap(s)} shoulder`)],"",()=>pick(s)); })),
      h("p",{class:"soft"},"Shown from behind, so left is on the left. You can change this later in Setup."),
      h("a",{class:"btn plain wide",href:"#/backup"},"I have a backup to restore"));
  }
  ask(()=>{ db.setup.side=""; save(); route(); },h("h1",{},"Before you start"),h("section",{class:"card"},h("ul",{},LIMITS.map(t=>h("li",{},t)))),
    h("p",{class:"soft"},"Everything you enter stays on this device. Camera pictures are never recorded or sent anywhere."),aloud("Read this to me","Before you start. "+LIMITS.join(" ")),
    h("div",{class:"dock"},btn("I understand","go big",()=>{ db.setup.agreed=Date.now(); save(); keepData(); go("#/today"); })));
}

/* ---------------------------------------------------------------- today */
export function doses(){ // today's medicine times, as typed in
  const d=today(); return db.meds.flatMap(m=>m.times.filter(Boolean).map(time=>({m,time,log:db.medLog.find(l=>l.id===m.id&&l.day===d&&l.time===time)}))).sort((a,b)=>a.time.localeCompare(b.time)); }
const minutesNow=()=>{ const n=new Date(); return n.getHours()*60+n.getMinutes(); }, minutesOf=t=>{ const [a,b]=t.split(":").map(Number); return a*60+b; };
export function markDose(x,what){ db.medLog.push({id:x.m.id,day:today(),time:x.time,at:Date.now(),what}); save(); }
export function doseRow(x){
  const late=!x.log&&minutesNow()-minutesOf(x.time)>60, undo=()=>{ db.medLog=db.medLog.filter(l=>l!==x.log); save(); refresh(); };
  return h("div",{class:"stack tight"},h("div",{class:"dose"},h("div",{},h("strong",{},clockOf(x.time)),h("p",{},x.m.name),x.m.note&&h("p",{class:"soft quote"},x.m.note)),
      x.log?btn("Undo","slim plain",undo):btn("I've taken it","slim",()=>{ markDose(x,"taken"); refresh(); })),
    x.log&&h("span",{class:"pill open"},`${x.log.what==="skipped"?"Skipped":"Taken"}, marked ${clock(x.log.at)}`),late&&h("b",{class:"now"},"Not marked yet"));
}
/* A medicine taken only when needed: the app keeps the times, and gives no view on when the next one is safe. */
export function needRow(m){
  const last=db.medLog.filter(l=>l.id===m.id).at(-1);
  return h("div",{class:"stack tight"},h("div",{class:"dose"},h("div",{},h("strong",{},m.name),m.note&&h("p",{class:"soft quote"},m.note),h("p",{},last?`Last: ${dayKey(last.at)===today()?"today":nice(last.at)}, ${clock(last.at)}`:"Not marked yet")),
      btn("I'm taking it now","slim",()=>{ db.medLog.push({id:m.id,day:today(),time:"",at:Date.now(),what:"taken"}); save(); refresh(); })),
    last&&Date.now()-last.at<36e5&&btn("Undo the last one","slim plain",()=>{ db.medLog=db.medLog.filter(l=>l!==last); save(); refresh(); }));
}
/* After an appointment the plan may be different, so this is asked on Today and again before any exercise. */
function afterCard(a,then){
  const done=what=>{ a.asked=true; note(`After the appointment on ${niceDay(a.date)}: ${what} changed.`); save(); };
  return h("section",{class:"card careful"},head("cal","Did they change anything?"),h("p",{},`You had an appointment on ${niceDay(a.date)}${a.who?" with "+a.who:""}. If they changed an exercise, a limit or your sling, update it before you exercise again.`),
    btn("Something changed","go wide",()=>{ done("something"); go("#/setup"); say("Update what changed before you exercise again.",3); }),btn("Nothing changed","wide",()=>{ done("nothing"); then(); }));
}
/* The day before a visit and on the day: when it is, what to ask, and the report to show them. */
function visitCard(a,when){
  const notes=extras.openNotes().map(n=>n.text), more=notes.length-3;
  return h("section",{class:"card"},head("cal","Visit "+when),h("p",{},h("strong",{},[a.time&&clockOf(a.time),a.who,a.where].filter(Boolean).join(", ")||niceDay(a.date))),
    notes.length>0&&h("div",{class:"stack tight"},h("p",{class:"soft"},"To ask or tell"),h("ul",{},notes.slice(0,3).map(t=>h("li",{},t)),more>0&&h("li",{},`${more} more on your list`))),
    db.sessions.length>0&&h("a",{class:"btn wide",href:"#/report"},"Report to show them"),!notes.length&&h("a",{class:"btn plain wide",href:"#/notes"},"Write down a question"));
}
function painLine(){ const s=db.sessions.filter(s=>s.pain?.before).at(-1); if(!s) return "Log it any time. It goes on your chart."; const a=s.pain.after||s.pain.before; return `Last answer: ${a.n} out of 10, ${dayKey(s.at)===today()?"today":nice(s.at)}.`; }
function painPage(){
  askPain("before",(n,feel)=>{ const why=painStop({n,feel,usual:usualPain(db.sessions)}); db.sessions.push({at:Date.now(),mins:0,check:true,results:[],pain:{before:{n,feel},after:null,during:null}}); save(); if(why&&!db.hold) return stopFor(why);
    ask(null,h("h1",{},"Saved"),h("section",{class:"card"},h("p",{class:"okline"},bigTick(),`Pain ${n} out of 10`)),db.hold&&holdCard(),h("div",{class:"dock"},btn("Done","go big",goUp))); say("Saved.",3); },goUp);
}
function holdCard(){
  return h("section",{class:"card alert"},head("warn","Exercises are paused"),h("p",{},`${db.hold.why} (${nice(db.hold.at)})`),h("p",{},h("strong",{},"Call your surgeon or therapist before you exercise again.")),
    ...callButtons(),h("a",{class:"btn wide",href:"#/okay"},"They said I can carry on"));
}
function slingCard(){
  const s=db.sling, on=()=>{ s.checked=Date.now(); save(); refresh(); }; if(!s.on) return h("p",{class:"soft"},`Sling off: cleared by your ${s.offBy} on ${niceDay(s.offDate)}.`);
  if(s.checked&&dayKey(s.checked)===today()) return h("section",{class:"card sling seen"},bigTick(),h("div",{},h("h2",{},"Sling on"),h("p",{class:"soft"},`Checked ${clock(s.checked)}`)),btn("Check again","slim plain",on));
  return h("section",{class:"card sling"},head("sling","Sling"),h("p",{},"Keep it on, unless your surgeon or therapist told you to take it off."),btn("My sling is on","go wide",on));
}
function icePage(){
  const left=db.ice.until-Date.now(), S=db.setup;
  if(left>0) return [h("h1",{},"Icing"),h("section",{class:"card"},h("div",{class:"timer",id:"iceLeft"},mmss(left)),h("div",{class:"timebar","aria-hidden":"true"},h("i",{id:"iceBar",style:`width:${iceShare(left)}%`})),h("p",{},"Keep a clean towel between the ice and your skin. Keep the app open so you hear the chime.")),btn("Stop the timer","wide",()=>{ db.ice.until=0; save(); refresh(); })];
  const inp=h("input",{class:"num",id:"iceMin",inputmode:"numeric",value:S.iceMinutes,"aria-label":"Minutes"}), err=h("p",{class:"err",hidden:true,role:"alert"});
  return [h("h1",{},"Ice timer"),h("section",{class:"card"},h("label",{class:"field inline"},h("span",{},"Minutes they told you"),inp),err,
      btn("Start the timer","go big wide",()=>{ const n=+inp.value.trim(); if(!(n>=1&&n<=120)){ err.textContent="Type the number of minutes they told you."; err.hidden=false; say(err.textContent,3); return; } S.iceMinutes=String(n); startIce(); })),
    h("p",{class:"soft"},"Wrap the ice in a clean towel. Never put it straight on your skin."),iced()>0&&h("p",{},h("strong",{},icedText()))];
}
const icedText=()=>`Iced today: ${iced()} time${iced()===1?"":"s"}`;
const iced=()=>db.iceLog.filter(x=>dayKey(x.at)===today()).length;
let iceLock; const stayAwake=()=>navigator.wakeLock?.request("screen").then(l=>iceLock=l,()=>{});
document.addEventListener("visibilitychange",()=>{ if(!document.hidden&&db.ice.until>Date.now()&&!busy()) stayAwake(); }); // the phone lets go of it whenever the app is left
function startIce(){ db.ice.until=Date.now()+S0()*60000; save(); stayAwake(); go("#/ice"); say(`Icing timer started. ${S0()} minutes.`,3); }
const S0=()=>+db.setup.iceMinutes, iceShare=ms=>Math.min(100,Math.max(0,ms/(S0()*600||1))), mmss=ms=>{ const s=Math.ceil(ms/1000); return `${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`; };

/* Everything that isn't the sling, the exercises or pain is one short line here, with its own page behind it. */
function medsLine(meds){
  if(!db.meds.length) return "None added"; const open=meds.filter(x=>!x.log), now=open.find(x=>minutesNow()>=minutesOf(x.time)), what=x=>`${clockOf(x.time)}, ${x.m.name}`;
  return now?h("b",{class:"now"},`${what(now)}: not marked yet`):open.length?`Next: ${what(open[0])}`:meds.length?"All marked for today":"Only when needed";
}
function todayPage(){
  const hr=new Date().getHours(), hi=(hr<12?"Good morning":hr<18?"Good afternoon":"Good evening")+(db.setup.name.trim()?", "+db.setup.name.trim():""), now=Date.now(), d=today();
  const open=unlocked(), due=open.map(ex=>({ex,...dueToday(ex,db.sessions,now)})), left=due.filter(x=>x.due), meds=doses(), notes=extras.openNotes().length, icing=db.ice.until-now;
  const appt=nextAppt(db.appts,now), when=appt&&nearDay(appt.date,now), ms=db.milestones.filter(m=>!m.done).sort((a,b)=>a.date.localeCompare(b.date)), next=ms.find(m=>m.date>d);
  const lines=[hi+".",db.setup.card.trim()&&"A note for you: "+db.setup.card.trim(),db.hold?"Exercises are paused. Call your surgeon or therapist.":!open.length?"All exercises are locked.":left.length?`Exercises left today: ${left.map(x=>`${motionOf(x.ex).name}, ${x.of-x.done} more time${x.of-x.done===1?"":"s"}`).join(". ")}.`:"No more exercises due today.",
    db.sling.on?"Keep your sling on, unless you were told to take it off.":"",...meds.filter(x=>!x.log).map(x=>`Medicine at ${clockOf(x.time)}: ${x.m.name}.`),appt?`Next appointment: ${niceDay(appt.date)}${appt.time?" at "+clockOf(appt.time):""}${appt.who?", "+appt.who:""}.`:"",when&&notes?`You wrote down ${notes} thing${notes===1?"":"s"} to ask or tell.`:""];
  const night=hr<5||hr>=18, height=night?19:21; // where the sun or moon sits
  return [h("section",{class:"sky "+(night?"dusk":hr<10?"dawn":"noon"),style:`--y:${height}%`},h("i",{class:"orb"}),h("i",{class:"hill"}),h("i",{class:"hill"}),h("h1",{},hi.split(/(?<=,) /).flatMap((t,i)=>[i?" ":"",h("span",{},t)])),h("div",{class:"row"},h("p",{class:"date"},nice(now)),btn([icon("speak"),"Read to me"],"slim",()=>say(lines.filter(Boolean).join(" "),3)))),
    saveFailed&&h("section",{class:"card alert"},head("warn","Nothing is being saved"),h("p",{},"This browser is blocking storage. Open the app in Chrome, not in a private or incognito tab.")),
    db.setup.card.trim()&&h("section",{class:"card note"},h("span",{class:"chip"},icon("heart")),h("p",{class:"quote"},db.setup.card.trim())),
    db.hold&&holdCard(), slingCard(), ...pastAppts(db.appts,now).map(a=>afterCard(a,refresh)), when&&visitCard(appt,when),
    ...ms.filter(m=>m.date<=d).map(m=>h("section",{class:"card careful"},head("flag",m.what),h("p",{},`Your ${m.by||"surgeon"} gave ${niceDay(m.date)} for this. Check with them before you change anything.`),h("a",{class:"btn wide",href:"#/milestones"},"Open milestones"))),
    h("section",{class:"card"},head("move","Exercises"),
      !open.length?h("div",{class:"stack"},h("p",{},"Each one opens after your surgeon or therapist clears it."),h("a",{class:"btn wide",href:"#/setup"},"Enter what they cleared"))
      :h("div",{class:"stack"},due.filter(x=>x.on).map(x=>h("div",{class:"exrow"},fig(x.ex,216),h("div",{},h("h3",{},motionOf(x.ex).name),h("p",{class:"soft"},`${Math.min(x.done,x.of)} of ${x.of} done today`)))),
        !db.hold&&(left.length?btn("Start","go big wide",()=>begin(left.map(x=>x.ex))):h("p",{},"Nothing more is due today. Rest is part of the plan.")))),
    h("section",{class:"card"},head("pulse","Pain"),h("p",{},painLine()),h("a",{class:"btn wide",href:"#/pain"},"Log my pain")),
    h("div",{class:"group"},setup.rowLink("#/meds","pill","Medicine",medsLine(meds)),
      setup.rowLink("#/ice","ice","Ice timer",icing>0?h("b",{class:"now",id:"iceLeft"},mmss(icing)):iced()?icedText():db.setup.iceMinutes?`${db.setup.iceMinutes} minutes`:"Not set yet"),
      !when&&setup.rowLink("#/appts","cal","Next appointment",appt?nice(appt.date+"T12:00")+(appt.time?", "+clockOf(appt.time):""):"None added"),
      setup.rowLink("#/notes","ask","Things to ask or tell",notes?`${notes} written down`:"Write one down"),
      next&&setup.rowLink("#/milestones","flag",next.what,nice(next.date+"T12:00")),
      db.sessions.length>0&&now-db.lastBackup>14*864e5&&setup.rowLink("#/backup","save","Make a backup","Phones can erase saved data"))];
}

/* ---------------------------------------------------------------- exercises */
/* The therapist's numbers, as entered. */
export const specs=(p,daily=true)=>{ const l=limitOf(p), tile=(n,t,c="")=>h("div",{class:c},h("b",{},n)," ",t); return h("div",{class:"specs"},tile(p.reps,+p.reps===1?"repeat":"repeats"),tile(p.sets,+p.sets===1?"set":"sets"),daily&&tile(p.perDay,+p.perDay===1?"time a day":"times a day"),l!=null&&h("div",{class:"cap"},"Stay under ",h("b",{},l+"°"))); };
export const fromThem=t=>h("div",{class:"fromthem"},icon("ask"),h("p",{class:"quote"},h("strong",{},"From your therapist: "),t));
function exercisesPage(){
  const open=unlocked(), shut=db.exercises.filter(x=>!open.includes(x));
  return [h("h1",{},"Exercises"),db.hold&&holdCard(),
    ...open.map(ex=>{ const x=dueToday(ex,db.sessions,Date.now()), m=motionOf(ex); return h("section",{class:"card ex"},h("div",{class:"exrow"},fig(ex),h("div",{},h("h2",{},m.name),h("p",{class:"soft"},`${armLine(ex.plan)}, ${ex.plan.type}`))),specs(ex.plan),
      !db.hold&&(x.due?btn("Start","go big wide",()=>begin([ex])):h("p",{class:"okline"},x.on&&bigTick(),x.on?`Done for today: ${x.done} of ${x.of}`:"Not planned for today")),
      h("details",{},h("summary",{},ex.plan.notes?"Therapist's note and details":"Details"),h("div",{class:"stack"},ex.plan.notes&&fromThem(ex.plan.notes),h("p",{},m.cue),x.due&&h("p",{},`${x.done} of ${x.of} done today.`),h("p",{class:"soft"},`Cleared by your ${ex.plan.by} on ${niceDay(ex.plan.date)}.`),
        aloud("Read this to me",`${m.name}. ${m.cue} ${planText(ex)} ${ex.plan.notes}`)))); }),
    !open.length&&h("section",{class:"card"},head("lock","All locked for now"),h("p",{},"When your surgeon or therapist clears an exercise, enter it in Setup.")),
    shut.length>0&&h("h2",{class:"grouphead"},"Locked"),shut.length>0&&h("div",{class:"group"},shut.map(ex=>setup.rowLink("#/plan/"+ex.id,"lock",motionOf(ex).name,ex.locked?"Has to be cleared again":"Missing details"))),
    h("div",{class:"group"},setup.rowLink("#/setup","setup","Setup"),setup.rowLink("#/check","cam","Check the camera"))];
}

/* ---------------------------------------------------------------- before: the pain check */
function begin(list){
  if(db.hold) return go("#/exercises");
  const past=pastAppts(db.appts,Date.now())[0]; if(past){ ask(route,h("h1",{},"Before you start"),afterCard(past,()=>begin(list))); return say(`You had an appointment on ${niceDay(past.date)}. Did they change anything?`,3); }
  askPain("before",(n,feel)=>checked(list,n,feel),route);
}
function askPain(when,done,back=null){
  const q=when==="before"?"How is your pain right now?":"How is your pain now?";
  const feel=n=>{ const t="How does that compare with your usual?"; ask(()=>askPain(when,done,back),h("h1",{},t),h("p",{class:"soft"},`You said ${n} out of 10.`),
    h("div",{class:"stack"},btn("About the same, or better","go big wide",()=>done(n,"usual")),btn("Clearly worse than usual","stop big wide",()=>done(n,"worse")),btn("It's a sharp pain","stop big wide",()=>done(n,"sharp")))); say(t+" About the same or better, clearly worse, or a sharp pain?",3); };
  ask(back,h("h1",{},q),h("p",{},"0 is no pain. 10 is the worst you can imagine."),h("div",{class:"painpad"},[...Array(11)].map((_,n)=>btn(String(n),"",()=>feel(n),{style:`--heat:hsl(${150-15*n} 62% 44%)`})))); say(q+" Zero is no pain. Ten is the worst you can imagine.",3);
}
function checked(list,n,feel){
  const why=painStop({n,feel,usual:usualPain(db.sessions)});
  if(why){ db.sessions.push({at:Date.now(),mins:0,results:[],pain:{before:{n,feel},after:null,during:null}}); return stopFor(why); }
  const start=()=>startSession(list,{pain:{n,feel}},ended);
  if(db.setup.voiceIn!=null) return start();
  const pick=v=>{ db.setup.voiceIn=v; save(); start(); };
  ask(()=>begin(list),h("h1",{},"Start and pause by voice?"),h("p",{},"Say “go” to start and “stop” to pause. The big buttons always work too."),
    h("div",{class:"stack"},btn("Yes, use my voice","go big wide",()=>pick(true)),btn("No, just the buttons","big wide",()=>pick(false))),h("p",{class:"soft"},"The microphone is listened to on this device only. Nothing is recorded or sent.")); say("Would you like to start and pause by voice?",3);
}
function stopFor(why){
  db.hold={at:Date.now(),why}; note("Exercises paused: "+why); save();
  ask(null,h("h1",{},"Stop for now"),h("section",{class:"card alert"},h("p",{},why),h("p",{class:"big"},h("strong",{},"Rest your arm, and call your surgeon or therapist.")),...callButtons(),!callButtons().length&&h("p",{},"Their number is on your surgery paperwork.")),
    h("p",{},"Exercises stay paused until they say you can carry on."),h("div",{class:"dock"},btn("Back to Today","big",()=>go("#/today"))));
  say("Stop for now. Rest your arm, and call your surgeon or therapist. Exercises stay paused until they say you can carry on.",4);
}
/* ---------------------------------------------------------------- after */
function ended(r){
  const results=r.results.filter(x=>x.sets.some(s=>s.reps>0||s.overs>0)||x.ended==="pain"||x.ended==="limit");
  if(!results.length&&!r.stop&&!r.broke) return go("#/today");
  const s={at:r.t0,mins:Math.max(1,Math.round((Date.now()-r.t0)/60000)),results,pain:{before:r.pain,after:null,during:r.stop}}; db.sessions.push(s); save(); // saved now, in case the next questions are skipped
  if(r.stop) return stopFor(r.stop);
  askPain("after",(n,feel)=>{ s.pain.after={n,feel}; save(); const why=painStop({n,feel,before:r.pain.n,usual:usualPain(db.sessions)}); if(why) return stopFor(why); finished(s,r); });
}
function finished(s,r){
  const past=s.results.filter(x=>x.ended==="limit"||x.sets.some(y=>y.overs>0)).map(x=>x.name);
  const ice=+db.setup.iceMinutes>0;
  ask(null,past.length||r.broke?h("h1",{},"Done for now"):h("section",{class:"finale"},settling(),h("h1",{},"Done for now")),r.broke&&h("section",{class:"card careful"},h("p",{},"The app had a problem and stopped early. What you did was saved.")),
    db.sling.on&&h("section",{class:"card sling"},head("sling","Put your sling back on")),
    s.results.length>0&&h("section",{class:"card divided"},s.results.map(x=>{ const did=x.sets.reduce((a,y)=>a+y.reps,0), all=x.asked.reps*x.asked.sets; return h("div",{class:"donerow"},did>=all&&!past.includes(x.name)&&bigTick(),h("strong",{},x.name),h("span",{},`${did} of ${all}`)); }),h("div",{class:"donerow"},h("strong",{},"Pain"),h("span",{},`${s.pain.before.n} before, ${s.pain.after.n} after`))),
    past.length>0&&h("section",{class:"card careful"},h("p",{},`${past.join(" and ")}: the camera saw your arm pass the limit. Tell your therapist.`)),
    h("div",{class:"dock pair"},ice&&btn([icon("ice"),`Ice, ${db.setup.iceMinutes} min`],"",startIce),btn([icon("ask"),"Write a note"],ice?"":"wide",()=>go("#/notes")),btn("Finish","go big",()=>go("#/today"))));
  say("Done for now."+(db.sling.on?" Put your sling back on.":"")+(past.length?" Your arm passed the limit today, so tell your therapist.":""),3);
}
function okayPage(){
  if(!db.hold) return [h("h1",{},"Exercises aren't paused"),h("a",{class:"btn wide",href:"#/today"},"Back to Today")];
  const d={by:"",date:""}, err=h("p",{class:"err",hidden:true,role:"alert"}), from=dayKey(db.hold.at);
  ask(goUp,h("h1",{},"Who said you can carry on?"),h("p",{class:"soft"},`Paused on ${niceDay(from)}. ${db.hold.why}`),setup.choice("",[["surgeon","My surgeon"],["therapist","My therapist"]],()=>d.by,v=>d.by=v),
    h("label",{class:"field"},h("span",{},"The date they said so"),h("input",{type:"date",id:"okDate",min:from,max:today(),onchange:e=>d.date=e.target.value})),h("p",{class:"soft"},"If the plan changed too, update it in Setup."),
    h("div",{class:"dock"},err,btn("Open the exercises again","go big",()=>{ const bad=!d.by?"Choose who said it.":!d.date?"Enter the date.":d.date<from||d.date>today()?"The date has to be between the pause and today.":""; if(bad){ err.textContent=bad; err.hidden=false; say(bad,3); return; }
      note(`Cleared to carry on by ${d.by}, ${d.date}, after: ${db.hold.why}`); db.hold=null; save(); go("#/exercises"); })));
}

/* ---------------------------------------------------------------- limits and privacy */
function aboutPage(){
  return [h("h1",{},"What this app can't do"),h("section",{class:"card"},h("ul",{},LIMITS.map(t=>h("li",{},t)))),h("section",{class:"card"},head("lock","Your privacy"),h("p",{},"Camera pictures and sound are used on this device and dropped right away. They are never recorded or sent. What you type stays in this browser. There is no account."))];
}

/* ---------------------------------------------------------------- reminders, while the app is open */
const snoozed={};
function showAlert(ic,title,body,...buttons){ const a=$("alert"); a.replaceChildren(h("div",{class:"coverbox"},h("div",{class:"medal "+(ic==="pill"?"pill-ic":"")},icon(ic)),h("h1",{},title),body&&h("p",{class:"big"},body),h("div",{class:"dock"},buttons))); a.hidden=false; a.querySelector("button")?.focus(); }
const closeAlert=()=>{ $("alert").hidden=true; const b=document.body.dataset; if(!busy()&&b.step==null&&["today","ice","meds"].includes(b.page)) refresh(); };
function tick(){
  const left=db.ice.until-Date.now(), el=$("iceLeft"); if(el&&left>0){ el.textContent=mmss(left); if($("iceBar")) $("iceBar").style.width=iceShare(left)+"%"; }
  if(db.ice.until&&left<=0&&!busy()&&$("alert").hidden){ if(takeIn()) return; db.ice.until=0; db.iceLog.push({at:Date.now()}); save(); iceLock?.release().catch(()=>{}); alarm(); say("Time's up. Take the ice off, and check your skin.",3); showAlert("ice","Take the ice off","Check your skin.",btn("OK","go big",closeAlert)); return; }
  if(busy()||!$("alert").hidden) return;
  if(dayKey(drawn)!==today()) catchUp();
  const x=doses().find(x=>{ const late=minutesNow()-minutesOf(x.time), k=today()+x.m.id+x.time; return !x.log&&late>=0&&late<=60&&Date.now()>(snoozed[k]||0); }); if(!x||takeIn()) return; // marked in another copy? look again
  const k=today()+x.m.id+x.time; snoozed[k]=Date.now()+10*60000; alarm(); setTimeout(()=>say(`It's ${clock(Date.now())}. Medicine time: ${x.m.name}.`,3),1100);
  showAlert("pill",x.m.name,[`Set for ${clockOf(x.time)}.`,x.m.note].filter(Boolean).join(" "),btn("I've taken it","go big",()=>{ markDose(x,"taken"); closeAlert(); }),btn("Remind me in 10 minutes","",closeAlert),btn("Skip this one","",()=>{ markDose(x,"skipped"); closeAlert(); }));
}
setInterval(tick,1000);

/* Chrome offers this only when the app can be installed and isn't yet. */
export let install=null; addEventListener("beforeinstallprompt",e=>{ e.preventDefault(); install=e; if(location.hash==="#/more") route(); }); addEventListener("appinstalled",()=>{ install=null; });

if("serviceWorker" in navigator&&location.protocol==="https:") navigator.serviceWorker.register("sw.js").catch(()=>{});
route(); opening();
if(["localhost","127.0.0.1"].includes(location.hostname)) window.app={get db(){ return db; },get run(){ return run; },begin,route,save};
