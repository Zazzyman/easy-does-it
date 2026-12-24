/* Pages, the pain check before and after, and reminders while the app is open. */
import {motionOf, isUnlocked, limitOf, dueToday, dayKey, usualPain, painStop, other, pastAppts, cap} from "./logic.js";
import {db, save, saveFailed, note, keepData} from "./store.js";
import {say, hush, alarm} from "./voice.js";
import {h, btn, link, head, nice, niceDay, clock, clockOf} from "./dom.js";
import {icon} from "./icons.js";
import {mark, settling, opening, dial, tick as bigTick} from "./scenes.js";
import "./figure.js";
import {startSession, run, aimFigure, armLine, pause, hurts} from "./session.js";
import {EMERGENCY, CALL, LIMITS, SRC} from "./warnings.js";
import * as setup from "./setup.js";
import * as progress from "./progress.js";
import * as extras from "./extras.js";

const $=id=>document.getElementById(id), main=$("main");
export const today = () => dayKey(Date.now());
export const unlocked = () => db.exercises.filter(x=>isUnlocked(x,today(),db.setup.surgeryDate));
const busy = () => run&&!run.over;
const fig = (ex,w=312) => { const c=h("canvas",{width:w,height:Math.round(w*1.05),"aria-hidden":"true"}); aimFigure(c,ex); return c; };
export const aloud = (label,text) => btn([icon("speak"),label||"Read this to me"],"slim",()=>say(text,3));
let stay=false; // true while the same page is only being brought up to date
export const paint = (...kids) => { const b=document.body; delete b.dataset.page; delete b.dataset.first; main.replaceChildren(...kids.flat(3).filter(Boolean)); main.classList.remove("enter"); if(stay) return; scrollTo(0,0); void main.offsetWidth; main.classList.add("enter"); };
/* After a small tap, such as marking a medicine, the page stays where he was reading. */
export const refresh = () => { const y=scrollY; stay=true; try{ route(); }finally{ stay=false; } scrollTo(0,y); };
export const go = hash => { if(location.hash===hash) route(); else location.hash=hash; };
export function callButtons(){
  return ["surgeon","therapist","family"].map(k=>[k,db.setup[k]]).filter(([,p])=>p.phone).map(([k,p])=>h("a",{class:"btn go wide",href:"tel:"+p.phone.replace(/[^\d+*#,]/g,"")},icon("phone"),`Call ${p.name||(k==="family"?"family":"your "+k)}`));
}
export function planText(ex){ const p=ex.plan, l=limitOf(p); return `${armLine(p)}, ${p.type}. ${p.reps} times, ${p.sets} set${+p.sets===1?"":"s"}, ${p.perDay} time${+p.perDay===1?"":"s"} a day.${l!=null?` Stay under ${l}°.`:""}`; }

/* ---------------------------------------------------------------- routes */
const PAGES={today:todayPage, exercises:exercisesPage, help:helpPage, about:aboutPage, okay:okayPage, more:setup.more, setup:setup.setupPage, plan:setup.planPage, meds:setup.medsPage, milestones:setup.milestonesPage,
  appts:setup.apptsPage, sling:setup.slingPage, sound:setup.soundPage, backup:setup.backupPage, check:extras.checkPage, notes:extras.notesPage, you:extras.youPage, sheet:extras.sheetPage, pain:painPage, progress:progress.progressPage, report:progress.reportPage};
export function route(){
  const [,name="today",arg]=location.hash.split("/"); extras.leave(); extras.applySize(); document.body.dataset.free=other(db.setup.side||"right"); hush();
  const tab=["today","exercises","progress"].includes(name)?name:name==="report"?"progress":name==="help"?"":"more";
  document.querySelectorAll("nav.tabs a").forEach(a=>a.hash==="#/"+tab?a.setAttribute("aria-current","page"):a.removeAttribute("aria-current"));
  if((!db.setup.side||!db.setup.agreed)&&!["help","backup"].includes(name)) return welcome();
  paint((PAGES[name]||todayPage)(arg)); document.body.dataset.page=PAGES[name]?name:"today";
}
addEventListener("hashchange",()=>{ if(!busy()) route(); });
document.addEventListener("click",e=>{ const l=e.target.closest?.('a[href^="#/"]'); if(l&&l.hash===location.hash&&!busy()) route(); }); // tapping the tab you're on still leaves a question screen
$("bPause").onclick=()=>pause(); $("bHurt").onclick=hurts;
document.querySelectorAll("nav.tabs a").forEach(a=>a.prepend(icon(a.dataset.icon))); $("signs").prepend(icon("warn")); mark(document.querySelector("header.top canvas")); dial();
document.addEventListener("click",e=>{ if(e.target.closest?.(".btn,nav.tabs a,.card.link")) navigator.vibrate?.(9); }); // a small tick under the thumb

/* ---------------------------------------------------------------- first use */
function welcome(){
  if(!db.setup.side){
    const pick=s=>{ db.setup.side=s; save(); keepData(); route(); };
    paint(h("h1",{},"Which shoulder was operated on?"),h("p",{class:"big"},"The app puts its main buttons near your other hand."),
      h("div",{class:"sides"},["left","right"].map(s=>{ const c=h("canvas",{width:420,height:420,"aria-hidden":"true"}); Object.assign(c.dataset,{motion:"bust",side:s}); return btn([c,h("span",{},`${cap(s)} shoulder`)],"",()=>pick(s)); })),h("p",{class:"soft"},"The pictures show a person from behind, so left is on the left."),
      h("p",{class:"soft"},"Not sure? Check the surgery paperwork first. You can change this later in Setup."),
      h("a",{class:"btn wide",href:"#/backup"},"I have a backup to restore")); document.body.dataset.first="";
    return;
  }
  const text="Before you start. "+LIMITS.join(" ");
  paint(h("h1",{},"Before you start"),aloud("Read this to me",text),h("section",{class:"card"},h("ul",{class:"big"},LIMITS.map(t=>h("li",{},t)))),
    h("p",{},"Everything you enter stays on this device. Camera pictures are never recorded or sent anywhere."),
    btn("I understand","go big wide",()=>{ db.setup.agreed=Date.now(); save(); keepData(); go("#/today"); })); document.body.dataset.first="";
}

/* ---------------------------------------------------------------- today */
export function doses(){ // today's medicine times, as typed in
  const d=today(); return db.meds.flatMap(m=>m.times.filter(Boolean).map(time=>({m,time,log:db.medLog.find(l=>l.id===m.id&&l.day===d&&l.time===time)}))).sort((a,b)=>a.time.localeCompare(b.time)); }
const minutesNow=()=>{ const n=new Date(); return n.getHours()*60+n.getMinutes(); }, minutesOf=t=>{ const [a,b]=t.split(":").map(Number); return a*60+b; };
export function markDose(x,what){ db.medLog.push({id:x.m.id,day:today(),time:x.time,at:Date.now(),what}); save(); }
function doseRow(x){
  const late=!x.log&&minutesNow()-minutesOf(x.time)>60;
  return h("div",{class:"stack tight"},h("h3",{},`${clockOf(x.time)}: ${x.m.name}`),x.m.note&&h("p",{class:"soft quote"},x.m.note),
    x.log?h("div",{class:"row"},h("span",{class:"pill open"},`${x.log.what==="skipped"?"Skipped":"Taken"}, marked ${clock(x.log.at)}`),btn("Undo","slim",()=>{ db.medLog=db.medLog.filter(l=>l!==x.log); save(); refresh(); }))
      :h("div",{class:"stack tight"},late&&h("p",{},"Not marked yet. If you missed it, follow the label or ask your pharmacist."),btn("I've taken it","wide",()=>{ markDose(x,"taken"); refresh(); })));
}
/* A medicine taken only when needed: the app keeps the times, and gives no view on when the next one is safe. */
function needRow(m){
  const last=db.medLog.filter(l=>l.id===m.id).at(-1);
  return h("div",{class:"stack tight"},h("h3",{},m.name),m.note&&h("p",{class:"soft quote"},m.note),h("p",{},last?`Last marked: ${dayKey(last.at)===today()?"today":nice(last.at)}, ${clock(last.at)}.`:"Not marked yet."),
    btn("I'm taking it now","wide",()=>{ db.medLog.push({id:m.id,day:today(),time:"",at:Date.now(),what:"taken"}); save(); refresh(); }),last&&Date.now()-last.at<36e5&&btn("Undo the last one","slim",()=>{ db.medLog=db.medLog.filter(l=>l!==last); save(); refresh(); }),h("p",{class:"soft"},"Follow the label for how often. The app can't tell you when it's safe to take more."));
}
/* After an appointment the plan may be different, so this is asked on Today and again before any exercise. */
function afterCard(a,then){
  const done=what=>{ a.asked=true; note(`After the appointment on ${niceDay(a.date)}: ${what} changed.`); save(); };
  return h("section",{class:"card careful"},head("cal","Did they change anything?"),h("p",{class:"big"},`You had an appointment on ${niceDay(a.date)}${a.who?" with "+a.who:""}. If they changed an exercise, a limit or your sling, update it before you exercise again.`),
    btn("Something changed","go wide",()=>{ done("something"); go("#/setup"); say("Update what changed before you exercise again.",3); }),btn("Nothing changed","wide",()=>{ done("nothing"); then(); }));
}
function painLine(){ const s=db.sessions.filter(s=>s.pain?.before).at(-1); if(!s) return "Log it any time. It goes on your chart."; const a=s.pain.after||s.pain.before; return `Last answer: ${a.n} out of 10, ${dayKey(s.at)===today()?"today":nice(s.at)}.`; }
function painPage(){
  setTimeout(()=>askPain("before",(n,feel)=>{ const why=painStop({n,feel,usual:usualPain(db.sessions)}); db.sessions.push({at:Date.now(),mins:0,check:true,results:[],pain:{before:{n,feel},after:null,during:null}}); save(); if(why&&!db.hold) return stopFor(why);
    paint(h("h1",{},"Saved"),h("section",{class:"card"},h("p",{class:"okline"},bigTick(),`${n} out of 10.`)),db.hold&&holdCard(),btn("Back to today","go big wide",()=>go("#/today"))); say("Saved.",3); }),0);
  return [];
}
function holdCard(){
  return h("section",{class:"card alert"},head("warn","Exercises are paused"),h("p",{},`${db.hold.why} (${nice(db.hold.at)})`),h("p",{class:"big"},h("strong",{},"Call your surgeon or therapist before you exercise again.")),
    ...callButtons(),h("a",{class:"btn wide",href:"#/okay"},"They said I can carry on"));
}
function slingCard(){
  const s=db.sling; if(!s.on) return h("p",{class:"soft"},`Sling off: cleared by your ${s.offBy} on ${niceDay(s.offDate)}.`);
  const seen=s.checked&&dayKey(s.checked)===today();
  return h("section",{class:"card sling"},icon("sling"),h("h2",{},"Sling mode"),h("p",{class:"big"},"Keep your sling on, unless your surgeon or therapist told you to take it off."),
    seen?h("div",{class:"row"},h("p",{class:"okline"},bigTick(),`Checked at ${clock(s.checked)}.`),btn("Check again","slim",()=>{ s.checked=Date.now(); save(); refresh(); })):btn("My sling is on","go wide",()=>{ s.checked=Date.now(); save(); refresh(); }));
}
function iceCard(){
  const box=h("section",{class:"card",id:"ice"}), left=db.ice.until-Date.now(), S=db.setup;
  if(left>0) box.append(head("ice","Icing"),h("div",{class:"timer",id:"iceLeft"},mmss(left)),h("div",{class:"timebar","aria-hidden":"true"},h("i",{id:"iceBar",style:`width:${iceShare(left)}%`})),h("p",{},"Keep a clean towel between the ice and your skin. Keep this page open so you hear the chime."),btn("Stop the timer","wide",()=>{ db.ice.until=0; save(); refresh(); }));
  else{
    const inp=h("input",{class:"num",id:"iceMin",inputmode:"numeric",value:S.iceMinutes,"aria-label":"Minutes"}), err=h("p",{class:"err",hidden:true,role:"alert"});
    box.append(head("ice","Icing timer"),h("label",{class:"field"},h("span",{},"Minutes your surgeon or therapist told you"),inp),err,
      btn("Start the timer","go wide",()=>{ const n=+inp.value.trim(); if(!(n>=1&&n<=120)){ err.textContent="Type the number of minutes they told you."; err.hidden=false; say(err.textContent,3); return; }
        S.iceMinutes=String(n); startIce(); }),h("p",{class:"soft"},"Wrap the ice in a clean towel. Never put it straight on your skin."),...(iced()>0?[h("p",{},h("strong",{},`Iced today: ${iced()} time${iced()===1?"":"s"}.`))]:[]));
  }
  return box;
}
const iced=()=>db.iceLog.filter(x=>dayKey(x.at)===today()).length;
let iceLock; function startIce(){ db.ice.until=Date.now()+S0()*60000; save(); navigator.wakeLock?.request("screen").then(l=>iceLock=l,()=>{}); say(`Icing timer started. ${S0()} minutes.`,3); if(document.body.dataset.page==="today") return refresh(); go("#/today"); route(); }
const S0=()=>+db.setup.iceMinutes, iceShare=ms=>Math.min(100,Math.max(0,ms/(S0()*600||1))), mmss=ms=>{ const s=Math.ceil(ms/1000); return `${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`; };

function todayPage(){
  const hr=new Date().getHours(), hi=(hr<12?"Good morning":hr<18?"Good afternoon":"Good evening")+(db.setup.name.trim()?", "+db.setup.name.trim():""), now=Date.now(), d=today();
  const open=unlocked(), due=open.map(ex=>({ex,...dueToday(ex,db.sessions,now)})), left=due.filter(x=>x.due), meds=doses();
  const appt=db.appts.filter(a=>a.date>=d).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))[0], ms=db.milestones.filter(m=>!m.done).sort((a,b)=>a.date.localeCompare(b.date));
  const lines=[hi+".",db.setup.card.trim()&&"A note for you: "+db.setup.card.trim(),db.hold?"Exercises are paused. Call your surgeon or therapist.":!open.length?"All exercises are locked.":left.length?`Exercises left today: ${left.map(x=>`${motionOf(x.ex).name}, ${x.of-x.done} more time${x.of-x.done===1?"":"s"}`).join(". ")}.`:"No more exercises due today.",
    db.sling.on?"Keep your sling on, unless you were told to take it off.":"",...meds.filter(x=>!x.log).map(x=>`Medicine at ${clockOf(x.time)}: ${x.m.name}.`),appt?`Next appointment: ${niceDay(appt.date)}${appt.time?" at "+clockOf(appt.time):""}${appt.who?", "+appt.who:""}.`:""];
  const night=hr<5||hr>=18, height=night?27:hr<10?56:hr<15?26:52; // where the sun or moon sits
  return [h("section",{class:"sky "+(night?"dusk":hr<10?"dawn":"noon"),style:`--y:${height}%`},h("i",{class:"orb"}),h("i",{class:"hill"}),h("i",{class:"hill"}),h("h1",{},hi.split(/(?<=,) /).flatMap((t,i)=>[i?" ":"",h("span",{},t)])),h("p",{class:"date"},new Date().toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"})),aloud("Read today to me",lines.filter(Boolean).join(" "))),
    saveFailed&&h("section",{class:"card alert"},head("warn","Nothing is being saved"),h("p",{},"This browser is blocking storage. Open the app in Chrome, not in a private or incognito tab.")),
    db.setup.card.trim()&&h("section",{class:"card note"},h("span",{class:"chip"},icon("heart")),h("p",{class:"big quote"},db.setup.card.trim())),
    db.hold&&holdCard(), slingCard(), ...pastAppts(db.appts,now).map(a=>afterCard(a,refresh)),
    ...ms.filter(m=>m.date<=d).map(m=>h("section",{class:"card careful"},head("flag",m.what),h("p",{},`Your ${m.by||"surgeon"} gave ${niceDay(m.date)} for this. Check with them before you change anything.`),h("a",{class:"btn wide",href:"#/milestones"},"Open milestones"))),
    h("section",{class:"card"},head("move","Exercises"),
      !open.length?h("div",{class:"stack"},h("p",{class:"big"},"All exercises are locked. Each one opens only after your surgeon or therapist clears it."),h("a",{class:"btn wide",href:"#/setup"},"Enter what they cleared"))
      :h("div",{class:"stack divided"},due.filter(x=>x.on).map(x=>h("div",{class:"exrow"},fig(x.ex),h("div",{},h("h3",{},motionOf(x.ex).name),h("p",{},`${Math.min(x.done,x.of)} of ${x.of} done today`),x.of<=6&&h("div",{class:"pips","aria-hidden":"true"},[...Array(x.of)].map((_,i)=>h("i",{class:i<x.done?"on":""})))))),
        !db.hold&&(left.length?h("div",{style:"padding-top:16px"},btn(left.length===1?"Start":"Start these","go big wide",()=>begin(left.map(x=>x.ex)))):h("p",{class:"big"},"Nothing more is due today. Rest is part of the plan.")))),
    h("section",{class:"card"},head("pulse","Pain"),h("p",{},painLine()),h("a",{class:"btn wide",href:"#/pain"},"Log my pain now")),
    h("section",{class:"card"},head("pill","Medicine times"),db.meds.length?h("div",{class:"stack divided"},meds.map(doseRow),db.meds.filter(m=>!m.times.length).map(needRow)):h("p",{},"No times entered."),h("a",{class:"btn wide",href:"#/meds"},db.meds.length?"Change medicine times":"Add medicine times")),
    iceCard(),
    h("section",{class:"card"},head("cal","Next appointment"),appt?h("p",{class:"big"},h("strong",{},niceDay(appt.date)+(appt.time?", "+clockOf(appt.time):"")),h("br"),[appt.who,appt.where].filter(Boolean).join(", ")):h("p",{},"None entered."),h("a",{class:"btn wide",href:"#/appts"},appt?"All appointments":"Add an appointment"),
      h("a",{class:"btn wide",href:"#/notes"},extras.openNotes().length?`Things to ask or tell: ${extras.openNotes().length}`:"Write down a question")),
    ms.some(m=>m.date>d)&&h("section",{class:"card"},head("flag","Coming up"),...ms.filter(m=>m.date>d).slice(0,3).map(m=>h("p",{},h("strong",{},niceDay(m.date)+": "),m.what)),h("p",{class:"soft"},"Dates from your surgeon or therapist.")),
    db.sessions.length>0&&now-db.lastBackup>14*864e5&&h("a",{class:"card link",href:"#/backup"},h("span",{class:"chip"},icon("save")),h("span",{},h("strong",{},"Make a backup. "),"Phones can erase saved website data."))];
}

/* ---------------------------------------------------------------- exercises */
/* The therapist's numbers, as entered. */
export const specs=(p,daily=true)=>{ const l=limitOf(p), tile=(n,t,c="")=>h("div",{class:c},h("b",{},n)," ",t); return h("div",{class:"specs"},tile(p.reps,"repeats"),tile(p.sets,+p.sets===1?"set":"sets"),daily&&tile(p.perDay,+p.perDay===1?"time a day":"times a day"),l!=null&&h("div",{class:"cap"},"Stay under ",h("b",{},l+"°"))); };
export const fromThem=t=>h("div",{class:"fromthem"},icon("ask"),h("p",{class:"quote"},h("strong",{},"From your therapist: "),t));
function exercisesPage(){
  const open=unlocked(), shut=db.exercises.filter(x=>!open.includes(x));
  return [h("h1",{},"Exercises"),db.hold&&holdCard(),
    ...open.map(ex=>{ const x=dueToday(ex,db.sessions,Date.now()); return h("section",{class:"card ex"},h("div",{class:"stagebox"},fig(ex,560)),h("div",{class:"stack tight"},h("h2",{},motionOf(ex).name),h("p",{},`${armLine(ex.plan)}, ${ex.plan.type}.`)),specs(ex.plan),ex.plan.notes&&fromThem(ex.plan.notes),aloud("Read this to me",`${motionOf(ex).name}. ${motionOf(ex).cue} ${planText(ex)} ${ex.plan.notes}`),
      h("p",{class:"soft"},`Cleared by your ${ex.plan.by} on ${niceDay(ex.plan.date)}.`),
      !db.hold&&(x.due?btn("Start","go big wide",()=>begin([ex])):h("p",{class:"okline"},x.on&&bigTick(),x.on?`Done for today: ${x.done} of ${x.of}.`:"Not planned for today."))); }),
    ...shut.map(ex=>h("section",{class:"card"},h("h2",{},motionOf(ex).name),h("p",{},h("span",{class:"pill"},icon("lock"),"Locked")),h("p",{},ex.locked?"Someone locked this one. Your surgeon or therapist has to clear it again.":"This one is missing details."),h("a",{class:"btn wide",href:"#/plan/"+ex.id},"Open in Setup"))),
    !open.length&&h("section",{class:"card"},head("lock","Everything is locked"),h("p",{class:"big"},"That's how it should be until your surgeon or therapist clears an exercise. When they do, enter it in Setup with the date.")),
    h("div",{class:"group"},setup.rowLink("#/check","cam","Check the camera and voice"),setup.rowLink("#/setup","setup","Setup, for you and your therapist"))];
}

/* ---------------------------------------------------------------- before: warning signs and pain */
function begin(list){
  if(db.hold) return go("#/exercises");
  const past=pastAppts(db.appts,Date.now())[0]; if(past){ paint(h("h1",{},"Before you start"),afterCard(past,()=>begin(list))); return say(`You had an appointment on ${niceDay(past.date)}. Did they change anything?`,3); }
  const signs=[...EMERGENCY.map(x=>x[0]),"Fever, chills, or trouble with the wound","A numb, cold or discolored hand","A new pop, or suddenly not being able to move the arm"];
  paint(h("h1",{},"Any of these right now?"),h("section",{class:"card careful"},h("ul",{class:"big"},signs.map(t=>h("li",{},t)))),h("div",{class:"stack"},btn("No, none of these","go big wide",()=>askPain("before",(n,feel)=>checked(list,n,feel))),btn("Yes, or I'm not sure","stop big wide",()=>go("#/help"))));
  say("Before we start. Do you have any of these right now? "+signs.join(". ")+".",3);
}
function askPain(when,done){
  const q=when==="before"?"How is your pain right now?":"How is your pain now?";
  const feel=n=>{ const ask="How does that compare with your usual?"; paint(h("h1",{},ask),h("p",{class:"big soft"},`You said ${n} out of 10.`),
    h("div",{class:"stack"},btn("About the same, or better","go big wide",()=>done(n,"usual")),btn("Clearly worse than usual","stop big wide",()=>done(n,"worse")),btn("It's a sharp pain","stop big wide",()=>done(n,"sharp")))); say(ask+" About the same or better, clearly worse, or a sharp pain?",3); };
  paint(h("h1",{},q),h("p",{class:"big"},"0 is no pain. 10 is the worst you can imagine."),h("div",{class:"painpad"},[...Array(11)].map((_,n)=>btn(String(n),"",()=>feel(n),{style:`--heat:hsl(${150-15*n} 62% 44%)`})))); say(q+" Zero is no pain. Ten is the worst you can imagine.",3);
}
function checked(list,n,feel){
  const why=painStop({n,feel,usual:usualPain(db.sessions)});
  if(why){ db.sessions.push({at:Date.now(),mins:0,results:[],pain:{before:{n,feel},after:null,during:null}}); return stopFor(why); }
  const start=()=>startSession(list,{pain:{n,feel}},ended);
  if(db.setup.voiceIn!=null) return start();
  const pick=v=>{ db.setup.voiceIn=v; save(); start(); };
  paint(h("h1",{},"Start and pause by voice?"),h("p",{class:"big"},"You can say “go” to start and “stop” to pause. The big buttons always work too."),h("section",{class:"card"},head("speak","Private to this device"),h("p",{},"The microphone is listened to on this device only. Nothing is recorded or sent.")),
    h("div",{class:"stack"},btn("Yes, use my voice","go big wide",()=>pick(true)),btn("No, just the buttons","big wide",()=>pick(false)))); say("Would you like to start and pause by voice?",3);
}
function stopFor(why){
  db.hold={at:Date.now(),why}; note("Exercises paused: "+why); save();
  paint(h("h1",{},"Stop for now"),h("section",{class:"card alert"},h("span",{class:"chip"},icon("warn")),h("p",{class:"big"},why),h("p",{class:"big"},h("strong",{},"Rest your arm, and call your surgeon or therapist.")),...callButtons(),!callButtons().length&&h("p",{},"Their number is on your surgery paperwork.")),
    h("p",{class:"big"},"Exercises stay paused until they say you can carry on."),h("a",{class:"btn stop wide",href:"#/help"},"See the warning signs"),btn("Back to today","wide",()=>go("#/today")));
  say("Stop for now. Rest your arm, and call your surgeon or therapist. Exercises stay paused until they say you can carry on.",4);
}
/* ---------------------------------------------------------------- after */
function ended(r){
  const results=r.results.filter(x=>x.sets.some(s=>s.reps>0||s.overs>0)||x.ended==="pain"||x.ended==="limit");
  if(!results.length&&!r.stop&&!r.broke) return go("#/today")||route();
  const s={at:r.t0,mins:Math.max(1,Math.round((Date.now()-r.t0)/60000)),results,pain:{before:r.pain,after:null,during:r.stop}}; db.sessions.push(s); save(); // saved now, in case the next questions are skipped
  if(r.stop) return stopFor(r.stop);
  askPain("after",(n,feel)=>{ s.pain.after={n,feel}; save(); const why=painStop({n,feel,before:r.pain.n,usual:usualPain(db.sessions)}); if(why) return stopFor(why); finished(s,r); });
}
function finished(s,r){
  const past=s.results.filter(x=>x.ended==="limit"||x.sets.some(y=>y.overs>0)).map(x=>x.name);
  paint(past.length||r.broke?h("h1",{},"Done for now"):h("section",{class:"finale"},settling(),h("h1",{},"Done for now")),r.broke&&h("section",{class:"card careful"},h("p",{},"The app had a problem and stopped early. What you did was saved.")),
    s.results.length>0&&h("section",{class:"card divided"},s.results.map(x=>{ const did=x.sets.reduce((a,y)=>a+y.reps,0), all=x.asked.reps*x.asked.sets; return h("div",{class:"donerow"},did>=all&&!past.includes(x.name)&&bigTick(),h("strong",{},x.name+": "),h("span",{},`${did} of ${all}`)); })),
    past.length>0&&h("section",{class:"card careful"},h("p",{class:"big"},`${past.join(" and ")}: the camera saw your arm pass the limit. Tell your therapist.`)),
    db.sling.on&&h("section",{class:"card sling"},icon("sling"),h("h2",{},"Put your sling back on")),
    +db.setup.iceMinutes>0&&btn([icon("ice"),`Start the icing timer, ${db.setup.iceMinutes} minutes`],"wide",startIce),btn("Write a note for your therapist","wide",()=>go("#/notes")),btn("Finish","go big wide",()=>go("#/today")||route()));
  say("Done for now."+(db.sling.on?" Put your sling back on.":"")+(past.length?" Your arm passed the limit today, so tell your therapist.":""),3);
}
function okayPage(){
  if(!db.hold) return [h("h1",{},"Exercises aren't paused"),h("a",{class:"btn wide",href:"#/today"},"Back to today")];
  const d={by:"",date:""}, err=h("p",{class:"err",hidden:true,role:"alert"}), from=dayKey(db.hold.at);
  return [h("h1",{},"Who said you can carry on?"),h("p",{class:"big"},`Exercises were paused on ${niceDay(from)}. ${db.hold.why}`),setup.choice("",[["surgeon","My surgeon"],["therapist","My therapist"]],()=>d.by,v=>d.by=v),
    h("label",{class:"field"},h("span",{},"The date they said so"),h("input",{type:"date",id:"okDate",min:from,max:today(),onchange:e=>d.date=e.target.value})),err,
    btn("Open the exercises again","go big wide",()=>{ const bad=!d.by?"Choose who said it.":!d.date?"Enter the date.":d.date<from||d.date>today()?"The date has to be between the pause and today.":""; if(bad){ err.textContent=bad; err.hidden=false; say(bad,3); return; }
      note(`Cleared to carry on by ${d.by}, ${d.date}, after: ${db.hold.why}`); db.hold=null; save(); go("#/exercises"); }),h("p",{class:"soft"},"If the plan changed too, update it in Setup.")];
}

/* ---------------------------------------------------------------- warning signs, limits, sources */
const from=k=>h("span",{class:"src"}," ",k.map((x,i)=>[i?", ":"From ",SRC[x][0].split(":")[0]]));
function helpPage(){
  return [h("h1",{},"Warning signs"),h("section",{class:"card alert"},head("warn","Call 911 now"),h("ul",{class:"big"},EMERGENCY.map(([t])=>h("li",{},t))),h("p",{},"These can be signs of a blood clot in the lung or another emergency. Don't drive yourself."),h("a",{class:"btn stop solid big wide",href:"tel:911"},icon("phone"),"Call 911")),
    h("section",{class:"card careful"},head("phone","Call your surgeon right away"),h("ul",{},CALL.map(([t])=>h("li",{},t))),...callButtons(),!db.setup.surgeon.phone&&h("a",{class:"btn wide",href:"#/setup"},"Add their phone numbers")),
    aloud("Read this to me","Call 9 1 1 now for: "+EMERGENCY.map(x=>x[0]).join(". ")+". Call your surgeon right away for: "+CALL.map(x=>x[0]).join(" ")),
    h("p",{},"This list can't cover everything. Follow your surgeon's own paperwork first, and call if something feels wrong. Outside the US, call your local emergency number."),
    h("details",{class:"card"},h("summary",{},"Where each line comes from"),h("ul",{},[...EMERGENCY,...CALL].map(([t,k])=>h("li",{},t,h("br"),from(k)))),h("h3",{},"Pages"),h("ul",{},Object.values(SRC).map(([n,u])=>h("li",{},link(n,u)))))];
}
function aboutPage(){
  return [h("h1",{},"What this app can't do"),h("section",{class:"card"},h("ul",{class:"big"},LIMITS.map(t=>h("li",{},t)))),h("section",{class:"card"},head("lock","Your privacy"),h("p",{},"Camera pictures and sound are handled on this device and dropped right away. They are never recorded or sent. Everything you type stays in this browser. There is no account.")),
    h("section",{class:"card"},head("info","Sources for the warnings and wording"),h("ul",{},Object.values(SRC).map(([n,u])=>h("li",{},link(n,u)))),h("p",{class:"soft"},"They were used for warnings and wording only, never to choose an exercise or a number."))];
}

/* ---------------------------------------------------------------- reminders, while the app is open */
const snoozed={};
function showAlert(ic,title,body,...buttons){ const a=$("alert"); a.replaceChildren(h("div",{class:"coverbox"},h("div",{class:"medal "+(ic==="pill"?"pill-ic":"")},icon(ic)),h("h1",{},title),body&&h("p",{class:"big"},body),h("div",{class:"dock"},buttons))); a.hidden=false; a.querySelector("button")?.focus(); }
const closeAlert=()=>{ $("alert").hidden=true; if(!busy()&&/^#?\/?(today)?$/.test(location.hash.replace("#/",""))) route(); };
function tick(){
  const left=db.ice.until-Date.now(), el=$("iceLeft"); if(el&&left>0){ el.textContent=mmss(left); $("iceBar").style.width=iceShare(left)+"%"; }
  if(db.ice.until&&left<=0&&!busy()&&$("alert").hidden){ db.ice.until=0; db.iceLog.push({at:Date.now()}); save(); iceLock?.release().catch(()=>{}); alarm(); say("Time's up. Take the ice off, and check your skin.",3); showAlert("ice","Take the ice off","Check your skin.",btn("OK","go big",closeAlert)); return; }
  if(busy()||!$("alert").hidden) return;
  const x=doses().find(x=>{ const late=minutesNow()-minutesOf(x.time), k=today()+x.m.id+x.time; return !x.log&&late>=0&&late<=60&&Date.now()>(snoozed[k]||0); }); if(!x) return;
  const k=today()+x.m.id+x.time; snoozed[k]=Date.now()+10*60000; alarm(); setTimeout(()=>say(`It's ${clock(Date.now())}. Medicine time: ${x.m.name}.`,3),1100);
  showAlert("pill",x.m.name,[`Set for ${clockOf(x.time)}.`,x.m.note].filter(Boolean).join(" "),btn("I've taken it","go big",()=>{ markDose(x,"taken"); closeAlert(); }),btn("Remind me in 10 minutes","",closeAlert),btn("Skip this one","",()=>{ markDose(x,"skipped"); closeAlert(); }));
}
setInterval(tick,1000);

/* Chrome offers this only when the app can be installed and isn't yet. */
export let install=null; addEventListener("beforeinstallprompt",e=>{ e.preventDefault(); install=e; if(location.hash==="#/more") route(); }); addEventListener("appinstalled",()=>{ install=null; });

if("serviceWorker" in navigator&&location.protocol==="https:") navigator.serviceWorker.register("sw.js").catch(()=>{});
route(); opening();
if(["localhost","127.0.0.1"].includes(location.hostname)) window.app={get db(){ return db; },get run(){ return run; },begin,route,save};
