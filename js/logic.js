/* The rules that keep this app safe, kept apart from screens and camera so they can be tested alone.
   See tests/. Nothing here ever suggests an exercise, a number, or doing more. */

export const deg = r => r*180/Math.PI, rad = d => d*Math.PI/180;
export const dist = (a,b) => Math.hypot(a.x-b.x, a.y-b.y);
export const clamp = (v,a,b) => Math.min(b, Math.max(a, v));
export const mean = a => a.length ? a.reduce((x,y)=>x+y,0)/a.length : 0;
export const median = a => { if(!a.length) return 0; const b=[...a].sort((x,y)=>x-y), m=b.length>>1; return b.length%2 ? b[m] : (b[m-1]+b[m])/2; };
export const other = s => s==="right" ? "left" : "right";
export const cap = s => s ? s[0].toUpperCase()+s.slice(1) : "";

/* How early the camera warns, in degrees before the limit the therapist entered.
   Published error of raw camera angles at the shoulder is about 11 to 14 degrees (see SOURCES.md), so 15. */
export const WARN_BEFORE = 15;
/* A rise of 2 points on the 0 to 10 scale is treated as "clearly up". Published meaningful change: 2.17 (SOURCES.md). */
export const PAIN_JUMP = 2;

/* ------------------------------------------------------------ reading an angle from body points */
const between = (a,b) => deg(Math.acos(clamp((a.x*b.x+a.y*b.y)/((Math.hypot(a.x,a.y)*Math.hypot(b.x,b.y))||1), -1, 1)));
const vec = (a,b) => ({x:b.x-a.x, y:b.y-a.y});

const armFromBody = (q,s,view) => between(view==="front" ? vec(q.ms,q.mh) : vec(s.sh,s.hip), vec(s.sh,s.el));
const elbowBend  = (q,s) => 180-between(vec(s.el,s.sh), vec(s.el,s.wr));
const armFromPlumb = (q,s) => { const v=vec(s.sh,s.wr); return deg(Math.atan2(v.x, v.y)); };
/* Forearm turning out, seen from the front. Forearm length is taken as 0.78 of the upper arm, which is on the short
   side for most people, so the estimate leans high and the warning comes early rather than late. */
function turnOut(q,s){
  const L=.78*dist(s.sh,s.el), f=vec(s.el,s.wr);
  if(f.y*f.y > .75*L*L) return null; // elbow not bent enough to judge
  return deg(Math.asin(clamp(f.x*s.out/Math.sqrt(L*L-f.y*f.y), -1, 1)));
}

/* Every movement the app knows how to follow. This is a parts list, not a plan: all of it starts locked.
   go = the smallest movement, in degrees, that counts as a repeat. */
export const MOTIONS = [
  {id:"raiseFront", name:"Arm raise to the front", camera:true, view:"side", needs:["sh","el","hip"], max:180, go:10,
   cue:"Arm comes up in front, then back down.", angleIs:"between the arm and the side of the body", read:(q,s)=>armFromBody(q,s,"side"), lean:true, shrug:true},
  {id:"raiseSide", name:"Arm raise to the side", camera:true, view:"front", needs:["sh","el","hip"], max:180, go:10,
   cue:"Arm comes out to the side, then back down.", angleIs:"between the arm and the side of the body", read:(q,s)=>armFromBody(q,s,"front"), lean:true, shrug:true},
  {id:"raiseLying", name:"Arm raise lying on your back", camera:true, view:"side", needs:["sh","el","hip"], max:180, go:10,
   cue:"Lying on your back, arm comes up, then back down.", angleIs:"between the arm and the side of the body", read:(q,s)=>armFromBody(q,s,"side"), rough:"The camera follows people less well when they are lying down."},
  {id:"elbowBend", name:"Elbow bend and straighten", camera:true, view:"side", needs:["sh","el","wr"], max:160, go:15,
   cue:"Bend the elbow, then straighten it.", angleIs:"of elbow bend, where a straight arm is 0", read:elbowBend},
  {id:"turnOut", name:"Forearm turn-out, elbow at your side", camera:true, view:"front", needs:["sh","el","wr"], max:90, go:10,
   cue:"Elbow stays at your side. Forearm turns out, then back in.", angleIs:"out from straight ahead, where straight ahead is 0", read:turnOut, elbowIn:true, rough:"From the front, this angle is a rougher guess than the others."},
  {id:"pendulum", name:"Pendulum", camera:true, view:"side", needs:["sh","el","wr"], max:90, go:6, swing:true,
   cue:"Lean on something solid with your other hand. Let the arm hang and swing.", angleIs:"of swing away from straight down", read:armFromPlumb},
  {id:"tableSlide", name:"Table slide", camera:true, view:"side", needs:["sh","el","hip"], max:180, go:10,
   cue:"Hand slides forward along the table, then back.", angleIs:"between the arm and the side of the body", read:(q,s)=>armFromBody(q,s,"side"), shrug:true},
  {id:"wallSlide", name:"Wall slide or wall walk", camera:true, view:"side", needs:["sh","el","hip"], max:180, go:10,
   cue:"Hand moves up the wall, then back down.", angleIs:"between the arm and the side of the body", read:(q,s)=>armFromBody(q,s,"side"), shrug:true},
  {id:"hand", name:"Open and close your hand", cue:"Open the hand wide, then close it gently."},
  {id:"bladeSqueeze", name:"Shoulder blade squeeze", cue:"Draw your shoulder blades together, then let them go."},
  {id:"wrist", name:"Wrist bends", cue:"Bend the wrist up, then down."},
].sort((a,b)=>a.name.localeCompare(b.name));
const byId = Object.fromEntries(MOTIONS.map(m=>[m.id,m]));
export const motionOf = ex => byId[ex.motion] || {id:"custom", name:ex.name||"Exercise from your therapist", cue:"Do this one the way your therapist showed you."};

/* Reads one angle per frame, and refuses to guess when the view is wrong. A wrong view reads too LOW, which is unsafe. */
export class AngleReader{
  constructor(motion,side){ this.m=motion; this.side=side; this.w=null; this.longest=0; this.okView=false; }
  read(q){
    if(!q) return {ok:false, why:"nobody"};
    const m=this.m, s=q[this.side], o=q[other(this.side)];
    if(!m.needs.every(k=>s[k].ok)) return {ok:false, why:"hidden"};
    const w=Math.abs(q.left.sh.x-q.right.sh.x)/q.T; this.w=this.w==null?w:this.w+(w-this.w)*.25;
    const edge=this.okView?.05:0;
    if(m.view==="front"){
      this.okView=this.w>.45-edge && q.left.sh.x>q.right.sh.x;
      if(!this.okView) return {ok:false, why:"faceMe"};
    }else{
      this.okView=this.w<.38+edge;
      if(!this.okView) return {ok:false, why:"sideOn"};
      if(s.sh.z!=null && o.sh.z!=null && s.sh.z>o.sh.z+.08) return {ok:false, why:"otherSide"};
    }
    const seen=dist(s.sh,s.el)/q.T; this.longest=Math.max(seen, this.longest*.9995);
    if(seen<.6*this.longest) return {ok:false, why:"towardMe"}; // arm points at the camera, so the picture flattens the angle
    const a=m.read(q,s);
    return a==null||!isFinite(a) ? {ok:false, why:"elbow"} : {ok:true, a};
  }
}

/* Takes the jitter out: middle of three readings, then a short running average. */
export class Smoother{
  constructor(){ this.last=[]; this.a=null; this.v=0; this.t=null; }
  update(raw,t){
    this.last.push(raw); if(this.last.length>3) this.last.shift();
    const x=median(this.last), dt=this.t==null?33:clamp(t-this.t,1,400); this.t=t;
    if(this.a==null){ this.a=x; return this; }
    const a=this.a+(x-this.a)*(1-Math.exp(-dt/80)), v=(a-this.a)/dt*1000;
    this.v+=(v-this.v)*(1-Math.exp(-dt/120)); this.a=a; return this;
  }
}

/* Counts out-and-back movements of any size. There is no target to reach, so a small one counts the same as a big one. */
export class RepCounter{
  /* swing: the movement can start in either direction, so the first way it goes is "out". */
  constructor({go=10,swing=false}={}){ this.go=go; this.swing=swing; this.sign=swing?0:1; this.start=null; this.far=0; this.out=false; this.low=null; this.peak=0; this.reps=0; this.peaks=[]; }
  update(raw){
    if(!this.sign){ this.start??=raw; if(Math.abs(raw-this.start)<=this.go) return null; this.sign=raw>this.start?1:-1; this.low=this.start*this.sign; }
    const a=raw*this.sign; this.far=Math.max(this.far,Math.abs(raw));
    if(this.low==null) this.low=a;
    if(!this.out){
      this.low=Math.min(this.low,a);
      if(a>this.low+this.go){ this.out=true; this.peak=a; return "start"; }
    }else{
      this.peak=Math.max(this.peak,a);
      if(a<this.low+Math.max(this.go*.6,.35*(this.peak-this.low))){ this.out=false; this.low=a; this.reps++; this.peaks.push(this.swing?this.far:this.peak); this.far=0; return "rep"; }
    }
    return null;
  }
}

/* Watches the limit. "near" comes early and looks a third of a second ahead, so the voice has time to speak.
   Passing the limit twice, or staying past it, ends the exercise. */
export class LimitGuard{
  constructor(limit,margin=WARN_BEFORE){ this.limit=limit; this.warn=limit==null?null:limit-margin; this.near=false; this.over=false; this.overMs=0; this.nears=0; this.overs=0; this.t=null; this.zone="ok"; }
  update(a,v,t){
    if(this.limit==null) return null;
    const dt=this.t==null?33:clamp(t-this.t,1,400); this.t=t;
    const x=Math.abs(a), ahead=x+clamp((a<0?-v:v)*.35,0,30); let ev=null;
    if(x>=this.limit){
      this.overMs+=dt;
      if(!this.over&&this.overMs>=90){ this.over=true; this.near=true; this.overs++; ev=this.overs>=2?"halt":"over"; }
      else if(this.over&&this.overMs>=3000){ this.overMs=-1e9; ev="halt"; }
    }else if(x<this.limit-5){ this.over=false; this.overMs=0; }
    if(!ev&&!this.near&&ahead>=this.warn){ this.near=true; this.nears++; ev="near"; }
    else if(this.near&&!this.over&&ahead<this.warn-8) this.near=false;
    this.zone=this.over?"over":this.near?"near":"ok";
    return ev;
  }
}
/* Watches how many pictures arrive. One bad stretch gets a warning, because phones hiccup. Two in a row means the camera can't be trusted. */
export const MIN_FPS = 5;
export class PaceGuard{
  constructor(span=3000){ this.span=span; this.reset(null); }
  reset(t){ this.at=t; this.n=0; this.bad=0; }
  update(fresh,t){
    if(this.at==null) this.at=t; if(fresh) this.n++;
    const ms=t-this.at; if(ms<this.span) return null;
    const slow=this.n/ms*1000<MIN_FPS; this.at=t; this.n=0; this.bad=slow?this.bad+1:0;
    return this.bad>=2?"stop":slow?"warn":null;
  }
}
/* If the limit is so small that the early warning would start at rest, the camera is no use and must say so. */
export const canWatch = (limit,rest,go) => limit==null || limit-WARN_BEFORE > Math.abs(rest)+go*.5;

/* ------------------------------------------------------------ the plan the therapist enters */
export const blankPlan = () => ({by:"", who:"", date:"", arm:"", type:"", limit:"", noLimit:false, noCam:false, reps:"", sets:"", perDay:"", days:[], notes:""});
const PLAN_FIELDS = ["arm","type","limit","noLimit","noCam","reps","sets","perDay","days","notes"];
export const planChanged = (a,b) => PLAN_FIELDS.some(k=>JSON.stringify(a[k])!==JSON.stringify(b[k]));
const whole = v => /^\d+$/.test(String(v).trim()) ? +v : NaN;
export const isDay = s => /^\d{4}-\d\d-\d\d$/.test(s||"") && !isNaN(new Date(s+"T12:00"));

export function planProblems(p,motion,today,surgeryDate){
  const out=[], bad=(field,msg)=>out.push({field,msg});
  if(!["surgeon","therapist"].includes(p.by)) bad("by","Who cleared this exercise: the surgeon or the therapist?");
  if(!isDay(p.date)) bad("date","What date was it cleared?");
  else if(p.date>today) bad("date","The clearance date is in the future. It stays locked until it has been cleared.");
  else if(isDay(surgeryDate)&&p.date<surgeryDate) bad("date","The clearance date is before the surgery date.");
  if(!["right","left"].includes(p.arm)) bad("arm","Which arm?");
  if(!["passive","assisted","active"].includes(p.type)) bad("type","Passive, assisted or active?");
  if(motion.camera){
    const n=whole(p.limit), has=String(p.limit).trim()!=="";
    if(has&&p.noLimit) bad("limit","There is an angle and also a tick for no limit. Keep only one.");
    else if(!has&&!p.noLimit) bad("limit","What is the largest angle allowed? If they said there is no limit, tick that box.");
    else if(has&&!(n>=1&&n<=motion.max)) bad("limit",`The angle must be a whole number from 1 to ${motion.max}.`);
  }
  if(!(whole(p.reps)>=1&&whole(p.reps)<=100)) bad("reps","How many repeats in a set?");
  if(!(whole(p.sets)>=1&&whole(p.sets)<=20)) bad("sets","How many sets?");
  if(!(whole(p.perDay)>=1&&whole(p.perDay)<=24)) bad("perDay","How many times a day?");
  if(!Array.isArray(p.days)||!p.days.length) bad("days","Which days of the week?");
  return out;
}
export const isUnlocked = (ex,today,surgeryDate) => !!ex && !ex.locked && !planProblems(ex.plan,motionOf(ex),today,surgeryDate).length;
export const limitOf = plan => String(plan.limit).trim()==="" ? null : +plan.limit;

/* ------------------------------------------------------------ dates and what is due */
export const dayKey = t => { const d=new Date(t); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };
export function dueToday(ex,sessions,now){
  const today=dayKey(now), of=+ex.plan.perDay||0, on=(ex.plan.days||[]).includes(new Date(now).getDay());
  const done=sessions.filter(s=>dayKey(s.at)===today).reduce((n,s)=>n+s.results.filter(r=>r.ex===ex.id&&r.sets.some(x=>x.reps>0)).length,0);
  return {on, of, done, due:on&&done<of};
}

/* ------------------------------------------------------------ pain */
/* "Usual" is pain before sessions that went ahead. Pain logged on its own, and days stopped for pain, are left out:
   counting them would raise "usual" after a bad day and make the app slower to stop. */
export function usualPain(sessions){
  const h=sessions.filter(s=>s.results.length).slice(-7).map(s=>s.pain?.before?.n).filter(n=>n!=null);
  return h.length>=3 ? median(h) : null;
}
/* Returns a reason to stop, or null. Any one of these is enough. */
export function painStop({n,feel,usual=null,before=null}){
  if(feel==="sharp") return "The pain is sharp.";
  if(feel==="worse") return "The pain is clearly worse than usual.";
  if(before!=null&&n>=before+PAIN_JUMP) return `Pain went from ${before} to ${n} during the exercises.`;
  if(usual!=null&&n>=usual+PAIN_JUMP) return `Pain is ${n}, and your usual lately is about ${usual}.`;
  return null;
}

/* Appointments that have passed and haven't been asked about. The plan may have changed there, so the app asks before the next exercise. */
const apptAt = a => new Date(`${a.date}T${a.time||"23:59"}`).getTime();
export const pastAppts = (appts,now) => appts.filter(a=>{ const d=apptAt(a); return !a.asked&&d<now&&now-d<30*864e5; });
export const nextAppt = (appts,now) => appts.filter(a=>apptAt(a)>=now).sort((a,b)=>apptAt(a)-apptAt(b))[0];
/* "today", "tomorrow", or nothing when it is further away */
export function nearDay(date,now){ const t=new Date(now); if(date===dayKey(t)) return "today"; t.setDate(t.getDate()+1); return date===dayKey(t)?"tomorrow":""; }

/* ------------------------------------------------------------ voice words */
/* "stop" is let through more easily than "go": missing a stop is worse than an unneeded pause. */
export const heard = (word,score,talkingOverIt) => word==="stop" ? score>=(talkingOverIt?.97:.7) : word==="go" ? !talkingOverIt&&score>=.92 : false;

/* Decides when a heard word counts. "stop" counts at once. "go" has to be heard twice in a row, because ordinary talk can sound like it. */
export class WordGate{
  constructor(){ this.goAt=-1e9; this.last=""; this.at=-1e9; }
  push(word,score,now,talkingOverIt){
    if(word==="go"&&score>=.8&&!talkingOverIt){ const twice=now-this.goAt<700; this.goAt=now; if(!twice) return null; }
    if(!heard(word,score,talkingOverIt)||now-this.at<1200&&(word==="go"||word===this.last)) return null; // a "stop" right after a "go" always counts
    this.at=now; this.last=word; return word;
  }
}

/* ------------------------------------------------------------ saved data */
export const fresh = () => ({v:1,
  setup:{side:"", agreed:0, surgeryDate:"", voiceOut:true, rate:.9, voiceName:"", voiceIn:null, pace:8, iceMinutes:"", name:"", card:"", text:1, intro:true,
    surgeon:{name:"",phone:""}, therapist:{name:"",phone:""}, family:{name:"",phone:""}},
  sling:{on:true, offBy:"", offDate:"", checked:0},
  exercises:[], sessions:[], history:[], hold:null, meds:[], medLog:[], appts:[], milestones:[], ice:{until:0}, iceLog:[], notes:[], lastBackup:0});

/* The app can be open twice on one phone, in the browser and from the home screen. This takes what the other copy saved into this one,
   piece by piece. "base" is what both started from. Records are matched by id and time, and whatever this copy changed itself is kept. */
const alike=(a,b)=>JSON.stringify(a)===JSON.stringify(b),plain=x=>!!x&&typeof x==="object"&&!Array.isArray(x),tagOf=x=>!plain(x)||(x.id==null&&x.at==null)?null:x.id==null?`|${x.at}|${x.text??""}`:`${x.id}|${x.at??""}`,records=l=>Array.isArray(l)&&l.every(x=>tagOf(x)!=null);
export function blend(base,mine,theirs){
  for(const k of new Set([...Object.keys(mine),...Object.keys(theirs)])){
    const b=base?.[k],m=mine[k],t=theirs[k]; if(alike(m,t)||alike(b,t)) continue;
    if(plain(m)&&plain(t)) blend(plain(b)?b:{},m,t);
    else if(records(m)&&records(t)&&(b==null||records(b))){
      const was=new Map((b||[]).map(x=>[tagOf(x),x])),its=new Map(t.map(x=>[tagOf(x),x])),had=new Map(m.map(x=>[tagOf(x),x]));
      for(let i=m.length-1;i>=0;i--){ const g=tagOf(m[i]); if(was.has(g)&&!its.has(g)&&alike(was.get(g),m[i])) m.splice(i,1); }
      for(const [g,x] of its){ if(had.has(g)) blend(was.get(g)||{},had.get(g),x); else if(!was.has(g)) m.push(x); }
      if(m.every(x=>x.at!=null)) m.sort((x,y)=>x.at-y.at);
    }
    else if(alike(m,b)){ if(t===undefined) delete mine[k]; else mine[k]=t; }
  }
  return mine;
}

/* Brings in a saved copy piece by piece, keeping only fields the app knows, each with the right type. */
export function merge(saved){
  const d=fresh(); if(!saved||typeof saved!=="object") return d;
  const same=(a,b)=>typeof a===typeof b&&Array.isArray(a)===Array.isArray(b);
  const fill=(to,from)=>{ if(from&&typeof from==="object") for(const k in to) if(k in from){
    if(to[k]&&typeof to[k]==="object"&&!Array.isArray(to[k])) fill(to[k],from[k]); else if(same(to[k],from[k])) to[k]=from[k]; } return to; };
  fill(d.setup,saved.setup); fill(d.sling,saved.sling); fill(d.ice,saved.ice);
  if(typeof saved.setup?.voiceIn==="boolean") d.setup.voiceIn=saved.setup.voiceIn;
  if(!["right","left"].includes(d.setup.side)) d.setup.side="";
  if(typeof saved.lastBackup==="number") d.lastBackup=saved.lastBackup;
  const list=(k,ok)=>{ if(Array.isArray(saved[k])) d[k]=saved[k].filter(x=>x&&typeof x==="object"&&ok(x)); };
  const str=(...v)=>v.every(x=>typeof x==="string");
  list("exercises",x=>str(x.id)&&(byId[x.motion]||x.motion==="custom"&&str(x.name)));
  d.exercises=d.exercises.map(x=>({id:x.id, motion:x.motion, name:String(x.name||""), locked:x.locked!==false, plan:fill(blankPlan(),x.plan)}));
  list("sessions",x=>typeof x.at==="number"&&Array.isArray(x.results)&&x.results.every(r=>r&&str(r.ex,r.name)&&Array.isArray(r.sets)&&r.sets.every(s=>s&&typeof s.reps==="number"&&Array.isArray(s.peaks))));
  list("history",x=>typeof x.at==="number"&&str(x.text));
  list("meds",x=>str(x.id,x.name)&&Array.isArray(x.times)&&x.times.every(t=>str(t)));
  list("medLog",x=>str(x.id,x.day,x.time)&&typeof x.at==="number");
  list("appts",x=>str(x.id,x.date)); list("milestones",x=>str(x.id,x.what,x.date));
  list("notes",x=>str(x.id,x.text)&&typeof x.at==="number"); list("iceLog",x=>typeof x.at==="number");
  if(saved.hold&&typeof saved.hold.at==="number"&&str(saved.hold.why)) d.hold={at:saved.hold.at, why:saved.hold.why};
  return d;
}
export const looksLikeBackup = j => !!j && j.v===1 && !!j.setup && !!j.sling && Array.isArray(j.exercises) && Array.isArray(j.sessions);

/* One appointment as a calendar file, with reminders the day before and two hours before. Times are the phone's own local time. */
export function calendarFile(a,now=new Date()){
  const esc=t=>String(t).replace(/[\\;,]/g,c=>"\\"+c).replace(/\s+/g," ").trim(), day=a.date.replace(/-/g,""), stamp=now.toISOString().replace(/[-:]|\.\d+/g,"");
  const alarm=t=>["BEGIN:VALARM","ACTION:DISPLAY","DESCRIPTION:Appointment",`TRIGGER:${t}`,"END:VALARM"];
  return ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Easy Does It//EN","BEGIN:VEVENT",`UID:${a.id||stamp}@easy-does-it.invalid`,`DTSTAMP:${stamp}`,...(a.time?[`DTSTART:${day}T${a.time.replace(":","")}00`,"DURATION:PT1H"]:[`DTSTART;VALUE=DATE:${day}`]),
    `SUMMARY:${esc(a.who?"Appointment with "+a.who:"Appointment")}`,...(a.where?[`LOCATION:${esc(a.where)}`]:[]),...alarm("-P1D"),...(a.time?alarm("-PT2H"):[]),"END:VEVENT","END:VCALENDAR",""].join("\r\n");
}
