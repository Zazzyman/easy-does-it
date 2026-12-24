/* One coached session. Rules it keeps:
   - it never asks for a bigger, faster or extra movement, and it ends each set at the prescribed number
   - when it can't see the arm properly it says so, and stops counting, instead of guessing
   - nothing starts by itself: every exercise and every set waits for "go" or a tap */
import {motionOf, limitOf, AngleReader, Smoother, RepCounter, LimitGuard, PaceGuard, canWatch, median, dist, clamp, rad, cap, WARN_BEFORE} from "./logic.js";
import {db} from "./store.js";
import {say, hush, talking, chime, warnTone, startEars, stopEars} from "./voice.js";
import {openCamera, closeCamera, loadTracker, look, video, cameraOn} from "./camera.js";
import {h, btn} from "./dom.js";
import {icon} from "./icons.js";
import {settling, flourish} from "./scenes.js";
import {specs, fromThem} from "./app.js";

const $=id=>document.getElementById(id);
const LOCAL=["localhost","127.0.0.1"].includes(location.hostname); // lets the tests stand in for the camera
const sim=()=>LOCAL&&window.simPose;
class Stopped extends Error{}
export let run=null;

/* a promise that also ends when the session is stopped */
const hold=fn=>new Promise((res,rej)=>{ const r=run; if(r.stopped) return rej(new Stopped());
  const cut=()=>{ r.cuts.delete(cut); rej(new Stopped()); }; r.cuts.add(cut); fn(v=>{ r.cuts.delete(cut); res(v); }); });
export function endNow(){ if(!run) return; run.stopped=true; run.paused=false; [...run.cuts].forEach(f=>f()); }
async function wait(ms){ let left=ms; while(left>0&&!run.skip){ await hold(r=>setTimeout(r,100)); if(!run.paused) left-=100; } }
async function speak(t){ await hold(r=>say(t,3).then(r)); while(run.paused) await hold(r=>setTimeout(r,120)); }

export async function startSession(list,{pain,camera=true},onEnd){
  const r=run={list,pain,camera,results:[],hurt:[],stop:null,paused:false,stopped:false,over:false,skip:false,cuts:new Set(),frame:null,pose:null,T:null,mark:null,goFn:null,endSet:null,partial:null,t0:Date.now()};
  $("session").hidden=false; document.body.style.overflow="hidden"; $("caption").textContent=""; level(null); readout("","",""); stage("figure",null);
  history.pushState({session:1},"");
  let lock; const relock=async()=>{ try{ if(!document.hidden) lock=await navigator.wakeLock?.request("screen"); }catch{} }; relock(); r.relock=relock;
  if(db.setup.voiceIn) startEars(w=>w==="go"?run?.goFn?.():pause()).then(()=>{ if(!r.over) $("mic").hidden=false; }).catch(e=>{ console.warn(e); r.noEars=true; });
  try{ for(let i=0;i<list.length;i++) await doExercise(list[i],i); }
  catch(e){ if(!(e instanceof Stopped)){ console.error(e); r.broke=true; } }
  try{ lock?.release(); }catch{}
  const cur=r.results.at(-1); // stopped partway: keep what was done, so it still counts and pain is still asked about
  if(cur&&r.partial){ cur.sets.push(r.partial()); r.partial=null; }
  if(cur&&!cur.ended) cur.ended=r.hurt.includes(cur.ex)?"pain":"stopped early";
  r.over=true; run=r; closeCamera(); stopEars(); $("mic").hidden=true; $("session").hidden=true; $("cover").hidden=true; document.body.style.overflow="";
  if(!r.stop) hush();
  onEnd(r);
}

/* ---- what is on the screen ---- */
function readout(which,count,of){ $("which").textContent=which; $("count").textContent=count; $("of").textContent=of; }
function stage(kind,ex){ $("view").hidden=kind!=="camera"; const f=$("bigfig"); f.hidden=kind!=="figure"||!ex; if(ex) aimFigure(f,ex); }
export function aimFigure(cv,ex){ const l=limitOf(ex.plan); Object.assign(cv.dataset,{motion:motionOf(ex).id,side:ex.plan.arm||db.setup.side||"right",type:ex.plan.type,limit:l??""}); }
/* The bubble level: between the lines there is room, past the line is far enough. */
const ZONES={ok:["Room to spare","ok"],near:["Far enough","near"],over:["Too far. Ease back.","over"],blind:["I can't see your arm","blind"]};
function level(room,zone="ok"){ const el=$("level"); el.hidden=room==null; if(room==null) return;
  $("bubble").style.left=(50+30*clamp(room,-.2,1.35))+"%"; el.className="level "+ZONES[zone][1]; $("zone").textContent=ZONES[zone][0]; }
function cover(cls,...kids){ const c=$("cover"); c.hidden=true; c.replaceChildren(h("div",{class:"coverbox "+cls},...kids)); void c.offsetWidth; c.hidden=false; c.scrollTop=0; }
const uncover=()=>{ $("cover").hidden=true; };
const sayGo=()=>db.setup.voiceIn&&!run.noEars?"Say go, or press the green button":"Press the green button";
export const armLine=p=>`${cap(p.arm)} arm`;
export const typeLine=t=>({passive:"Passive: the arm is moved for you",assisted:"Assisted: the arm gets help",active:"Active: the arm moves on its own"})[t]||"";
const times=n=>`${n} time${+n===1?"":"s"}`;

/* ---- one exercise ---- */
async function doExercise(ex,i){
  const m=motionOf(ex), p=ex.plan, limit=limitOf(p), sets=+p.sets, want=+p.reps;
  const res={ex:ex.id,name:m.name,motion:m.id,arm:p.arm,type:p.type,limit,asked:{reps:want,sets},sets:[],ended:""};
  run.skip=false; run.mark=null; let how=m.camera&&!p.noCam&&run.camera?"camera":"count"; stage("figure",ex); level(null); readout(armLine(p),"","");
  if(await ready(ex,m,p,how,i)==="skip") return;
  run.results.push(res);
  if(how==="camera"){ how=await cameraReady(ex,m,p); if(how==="skip"){ res.ended="skipped"; return; } }
  let reader=how==="camera"?new AngleReader(m,p.arm):null;
  for(let n=0;n<sets;n++){
    if(n>0&&await between(n,sets)==="skip"){ res.ended=run.hurt.includes(ex.id)?"pain":"stopped early"; break; }
    readout(`${armLine(p)}, set ${n+1} of ${sets}`,"0",`of ${want}`);
    let out;
    if(how==="camera"){
      stage("camera",ex); const seen=await findPerson(reader,m,p);
      if(seen!=="ok") how=seen;
      else{ out=await trackedSet(ex,m,p,reader);
        if(out.why){ if(out.reps) res.sets.push(out); how=await noCamera(out.why==="slow"?"The camera picture is too slow, or it stopped, so I can't watch your arm safely.":`Your limit is too close to where your arm rests for the camera to judge.`); if(out.reps){ if(how==="skip"){ res.ended="stopped early"; break; } continue; } } }
      if(how==="skip"){ res.ended="stopped early"; break; }
    }
    if(how==="count"&&(!out||out.why)){ stage("figure",ex); out=await countedSet(m,p,limit,want); }
    res.sets.push(out);
    if(run.skip){ res.ended=run.hurt.includes(ex.id)?"pain":"stopped early"; break; }
    if(out.halt){ res.ended="limit"; await limitCover(ex,limit,i); break; }
  }
  run.skip=false; run.mark=null; level(null);
  if(!res.ended){ res.ended="done"; if(!res.sets.some(s=>s.overs)) flourish(); chime([660,880,1047]); await speak(`${sets>1?`That's all ${sets} sets.`:"That's all of them."} Let your arm rest.`); }
}

const planLine=p=>`${times(p.reps)}, ${p.sets} set${+p.sets===1?"":"s"}`;
function ready(ex,m,p,how,i){
  const limit=limitOf(p), place=how==="count"?null:m.view==="front"?"Prop up the phone, face the screen, and step back until it sees you from head to hips.":`Prop up the phone and turn so your ${p.arm} shoulder points at the screen. It needs to see you from head to hips.`;
  return hold(done=>{
    const end=v=>{ run.goFn=null; uncover(); hush(); done(v); };
    const fig=h("canvas",{width:600,height:630,class:"readyfig","aria-hidden":"true"}); aimFigure(fig,ex);
    cover("ready",h("div",{class:"readystage"},fig),h("h1",{},m.name),limit!=null?h("p",{class:"limitline"},icon("warn"),h("span",{},`Stay under ${limit}° ${m.angleIs}.`)):m.camera&&h("p",{},"Your therapist gave no angle limit."),
        h("p",{class:"big"},h("strong",{},armLine(p)+". ")," "+typeLine(p.type)+"."),specs({...p,limit:"",noLimit:true},false),
        p.notes&&fromThem(p.notes), place&&h("p",{},place),
        how==="count"&&h("p",{},(p.noCam?"The camera is off for this one, so I'll count out loud.":"I can't see this one, so I'll count out loud.")+(limit!=null?" I can't warn you about your limit.":"")),
      h("div",{class:"dock pair"},btn("Start","go big",()=>end("go")),btn("Skip","",()=>end("skip")),btn("Finish for now","",endNow)));
    run.goFn=()=>end("go");
    say(`${i?"Next":"First"}: ${m.name}. ${armLine(p)}. ${m.cue} ${planLine(p)}. ${p.type==="passive"?"Keep the arm loose, and let it be moved for you. ":""}${p.notes?"Your therapist says: "+p.notes.trim().replace(/[.\s]+$/,"")+". ":""}${place||""} ${sayGo()} when you're ready.`,3);
  });
}
function between(n,sets){
  return hold(done=>{ const end=v=>{ run.goFn=run.endSet=null; uncover(); hush(); done(v); }; run.goFn=()=>end("go"); run.endSet=()=>end("skip"); run.mark=null; level(null);
    cover("mid",settling({calm:true}),h("h1",{},`Set ${n} of ${sets} done`),h("p",{class:"big"},"Rest as long as you like."),h("div",{class:"dock"},btn(`Start set ${n+1}`,"go big",()=>end("go")),btn("Leave this exercise","",()=>end("skip")),btn("That hurts","stop",hurts)));
    say(`Set ${n} done. Rest as long as you like. ${sayGo()} for the next set.`,3); });
}
/* The camera can't be used: say why, and let the person choose. */
function noCamera(msg){
  return hold(done=>{ const end=v=>{ uncover(); hush(); done(v); }; run.mark=null; level(null);
    cover("",h("h1",{},"The camera can't watch this one"),h("p",{class:"big"},msg),h("p",{class:"big"},"I can still count out loud, but I won't see your arm and I can't warn you about your limit."),
      h("div",{class:"dock"},btn("Count out loud","go",()=>end("count")),btn("Skip this exercise","",()=>end("skip")),btn("Finish for now","",endNow)));
    say(msg+" I can count out loud instead, but I can't warn you about your limit.",3); });
}
async function cameraReady(ex,m,p){
  if(sim()){ loop(); return "camera"; }
  try{
    if(!cameraOn()){ $("caption").textContent="Getting the camera ready."; say("Getting the camera ready.",2);
      try{ await openCamera(); }catch(e){ return await noCamera(e?.name==="NotAllowedError"?"The camera is blocked. To allow it, tap the icon beside the web address, then Permissions.":"I can't reach a camera. Another app may be using it."); }
      if(run.stopped){ closeCamera(); throw new Stopped(); } }
    await loadTracker(); loop(); return "camera";
  }catch(e){ if(e instanceof Stopped) throw e; console.error(e); return await noCamera("Body tracking didn't load."); }
}

/* ---- frames ---- */
function loop(){
  const r=run; if(r.looping) return; r.looping=true;
  const next=()=>{ let went=false; const f=()=>{ if(!went){ went=true; step(); } }; requestAnimationFrame(f); setTimeout(f,60); }; // the timer keeps it going if the browser slows its drawing
  const step=()=>{ if(r.over||r!==run) return; const now=performance.now(); let q;
    try{ q=sim()?window.simPose(now):look(now); }catch(e){ console.error(e); q=null; }
    r.fresh=q!==undefined; if(r.fresh) r.tReal=now; else if(now-(r.tReal??=now)>500) q=null; // a frozen picture counts as not seeing the arm
    if(q!==undefined){ const dt=r.tPrev==null?0:now-r.tPrev; r.tPrev=now; r.pose=q; if(q) r.T=r.T?r.T+(q.T-r.T)*.05:q.T; if(!r.paused&&r.frame) r.frame(now,q,dt); }
    if(!$("view").hidden) draw(); next(); };
  step();
}
function draw(){
  const cv=$("view"), box=cv.parentElement.getBoundingClientRect(), dpr=Math.min(2,devicePixelRatio||1), w=Math.round(box.width*dpr), ht=Math.round(box.height*dpr);
  if(cv.width!==w||cv.height!==ht){ cv.width=w; cv.height=ht; }
  const c=cv.getContext("2d"); c.setTransform(1,0,0,1,0,0); c.fillStyle="#081813"; c.fillRect(0,0,w,ht);
  const v=video(), q=run?.pose, W=q?.W||v.videoWidth, H=q?.H||v.videoHeight; if(!W) return;
  const k=Math.min(w/W,ht/H); c.setTransform(-k,0,0,k,w/2+W*k/2,ht/2-H*k/2); // mirrored, like a mirror on the wall
  if(cameraOn()&&v.readyState>=2) c.drawImage(v,0,0,W,H);
  const mk=run.mark; if(!q||!mk) return;
  const u=run.T||q.T, s=q[mk.side], line=(pts,lw,col,dash)=>{ c.lineCap=c.lineJoin="round"; c.lineWidth=lw; c.strokeStyle=col; c.setLineDash(dash||[]); c.beginPath(); pts.forEach((a,i)=>i?c.lineTo(a.x,a.y):c.moveTo(a.x,a.y)); c.stroke(); c.setLineDash([]); };
  if(mk.zone==="blind") return;
  if(mk.limit!=null&&mk.ray){ // the stop line, drawn at the early-warning angle and not at the limit itself
    const b=mk.view==="front"?{x:q.mh.x-q.ms.x,y:q.mh.y-q.ms.y}:{x:s.hip.x-s.sh.x,y:s.hip.y-s.sh.y}, L=Math.hypot(b.x,b.y)||1, d={x:b.x/L,y:b.y/L};
    let g=mk.view==="front"?s.out:(q.nose.x>q.ms.x?1:-1); if(Math.abs(d.x)>Math.abs(d.y)) g=d.x>0?1:-1;
    const a=rad(mk.limit-WARN_BEFORE), n={x:d.y*g,y:-d.x*g}, at=r=>({x:s.sh.x+r*(d.x*Math.cos(a)+n.x*Math.sin(a)),y:s.sh.y+r*(d.y*Math.cos(a)+n.y*Math.sin(a))});
    line([at(u*.25),at(u*1.35)],u*.05,"rgba(255,255,255,.9)"); line([at(u*.25),at(u*1.35)],u*.03,"#B3261E",[u*.09,u*.07]);
  }
  const col=mk.zone==="over"?"#E5483F":mk.zone==="near"?"#F2A600":"#D3E04B";
  line([s.sh,s.el,s.wr],u*.14,"rgba(8,24,19,.5)"); line([s.sh,s.el,s.wr],u*.08,col);
  for(const j of [s.sh,s.el,s.wr]) for(const [r,fill] of [[.085,"rgba(8,24,19,.75)"],[.062,"#FFFFFF"],[.036,col]]){ c.fillStyle=fill; c.beginPath(); c.arc(j.x,j.y,u*r,0,7); c.fill(); }
}

const WHY=(why,m,side)=>({
  frozen:"The camera picture has stopped. Let your arm rest.",
  nobody:"I can't see you yet. Step back until I can see you from head to hips.",
  hidden:`I can't see your ${side} arm well. Move back a little.`,
  faceMe:"Turn to face the screen.",
  sideOn:`Turn so your ${side} shoulder points at the screen.`,
  otherSide:`Turn the other way, so your ${side} shoulder is closest to the screen.`,
  towardMe:m.view==="front"?"Your arm is pointing at me, so I can't judge it. Bring it back to rest.":"I can't judge your arm from here. Turn so you are sideways to the screen.",
  elbow:"Keep your elbow bent, so I can see your forearm turn."})[why];

function findPerson(reader,m,p){
  let good=0,last=-1e9,t0=null,asked=false; run.mark=null; level(null);
  return hold(done0=>{ const done=v=>{ run.frame=run.endSet=null; done0(v); }; if(run.skip) return done("skip"); run.endSet=()=>done("skip");
    run.frame=(now,q,dt)=>{ t0??=now; if(asked) return; const r=reader.read(q);
    if(r.ok){ good+=dt; if(good>1200) done("ok"); return; }
    good=0; if(now-last>7000){ last=now; say(WHY(run.fresh?r.why:"frozen",m,p.arm),3); }
    if(now-t0>45000){ asked=true; noCamera("I can't get a clear view of your arm.").then(done,()=>{}); } }; });
}

/* ---- a set the camera watches ---- */
function trackedSet(ex,m,p,reader){
  const limit=limitOf(p), want=+p.reps, guard=new LimitGuard(limit), rc=new RepCounter({go:m.go,swing:m.swing}), sm=new Smoother(), pace=new PaceGuard();
  let rest=null, buf=[], t0=null, dark=0, blindSaid=false, lastTip=-1e9, tipAt={}, lean0=0, neck0=1, leanMs=0, fastMs=0, moved=0, eased=false, loose=false, lowSaid=false;
  const mark=run.mark={side:p.arm,limit,view:m.view,ray:!["elbowBend","turnOut","pendulum"].includes(m.id),zone:"ok"};
  return hold(done=>{
    const soFar=run.partial=()=>({reps:rc.reps,peaks:rc.peaks.map(Math.round),nears:guard.nears,overs:guard.overs,camera:true});
    const finish=x=>{ run.frame=run.endSet=run.mark=run.partial=null; done({...soFar(),...x}); };
    run.endSet=finish;
    run.frame=(now,q,dt)=>{
      t0??=now;
      if(!dt) pace.reset(now); const p1=pace.update(run.fresh,now);
      if(p1==="stop") return finish({why:"slow"});
      if(p1==="warn"&&rest!=null&&dark<700){ blindSaid=true; warnTone(); say(limit!=null?"The camera picture is slow, so I can't watch your limit well. Ease it back to rest.":"The camera picture is slow. Ease it back to rest.",4); }
      const tip=(k,text,gap=15000)=>{ if(talking()||now-lastTip<6000||now-(tipAt[k]??-1e9)<gap) return; lastTip=now; tipAt[k]=now; say(text,2); };
      const r=reader.read(q);
      if(!r.ok){
        dark+=dt; if(dark>350){ mark.zone="blind"; if(limit!=null) level(0,"blind"); }
        if(dark>700&&rc.out&&!blindSaid){ blindSaid=true; warnTone(); say(limit!=null?"I can't see your arm well, so I can't watch your limit. Ease it back to rest.":"I can't see your arm well. Ease it back to rest.",4); }
        else if(dark>1800&&!talking()) { const k=run.fresh?r.why:"frozen"; tip(k,WHY(k,m,p.arm),7000); };
        if(dark>15000){ dark=0; pause("I lost sight of your arm, so I paused."); }
        return;
      }
      if(dark>1500||dt>1000) sm.last=[]; dark=0; blindSaid=false; sm.update(r.a,now); const a=sm.a, v=sm.v, neck=dist(q[p.arm].ear,q[p.arm].sh)/q.T;
      const warnAt=limit==null?null:limit-WARN_BEFORE;

      if(rest==null){ // learn where the arm rests
        if(!buf.length) say("Let your arm rest, and hold still for a moment.",3);
        buf.push([a,q.lean,neck,now]); while(now-buf[0][3]>1000) buf.shift();
        const xs=buf.map(b=>b[0]), still=Math.max(...xs)-Math.min(...xs)<5, at=m.swing?0:median(xs); mark.zone="ok";
        if(now-t0<2200||(!still&&now-t0<9000)) return;
        if(!canWatch(limit,at,m.go)){ if(now-t0>14000) return finish({why:"cantwatch"}); if(!lowSaid){ lowSaid=true; say("Let your arm come all the way down to rest.",3); } return; }
        rest=at; lean0=median(buf.map(b=>b[1])); neck0=median(buf.map(b=>b[2]))||1; moved=now;
        say(`Ready. ${times(want)}, at your own pace.`,3); return;
      }

      const ev=guard.update(a,v,now); mark.zone=guard.zone;
      if(limit!=null) level((Math.abs(a)-Math.abs(rest))/Math.max(5,warnAt-Math.abs(rest)),guard.zone);
      if(ev){ moved=now; warnTone(); lastTip=now;
        if(ev==="near") say("That's far enough. Ease it back.",4);
        else if(ev==="over") say("Too far. Bring it back slowly.",4);
        else{ say((guard.overs>1?"Too far again.":"Still too far.")+" That's enough of this one. Let your arm rest.",4); return finish({halt:true}); } }

      const did=rc.update(a);
      if(did){ moved=now; eased=false; }
      if(did==="rep"){ $("count").textContent=rc.reps;
        if(rc.reps>=want){ say(String(rc.reps),1); return finish(); }
        say(want-rc.reps===1?`${rc.reps}. Last one.`:String(rc.reps),1); }

      // one short tip at a time, about how it is done and never about doing more
      fastMs=Math.abs(v)>90?fastMs+dt:0; if(fastMs>220) tip("fast","Slower. Nice and easy.",9000);
      leanMs=m.lean&&Math.abs(q.lean-lean0)>12?leanMs+dt:0; if(leanMs>600) tip("lean","Keep your body tall and still.");
      if(m.shrug&&rc.out&&neck<neck0*.65) tip("shrug","Keep that shoulder down, away from your ear.",20000);
      if(m.elbowIn){ const s=q[p.arm], away=Math.abs(Math.atan2((s.el.x-s.sh.x)*s.out,s.el.y-s.sh.y))*180/Math.PI; if(away>28) tip("elbow","Keep your elbow in by your side."); }
      if(p.type==="passive"&&!loose&&rc.reps>=Math.ceil(want/2)&&!rc.out){ loose=true; tip("loose","Keep the arm loose. Let it be moved for you."); }
      const idle=now-moved;
      if(idle>30000&&!eased){ eased=true; say(rc.out?"Ease it down whenever you're ready.":"Take your time.",2); }
      if(idle>90000){ moved=now; pause("You've been still for a while, so I paused."); }
    };
  });
}

/* ---- a set counted out loud, without the camera ---- */
async function countedSet(m,p,limit,want){
  let n=0; const soFar=run.partial=()=>({reps:n,peaks:[],nears:0,overs:0,camera:false}); run.endSet=()=>{}; level(null);
  await speak(`${limit!=null?`I can't see your arm, so please watch your own limit of ${limit} degrees. `:""}I'll count slowly. Go at your own pace, and skip any count you like.`);
  while(n<want&&!run.skip){ await wait(db.setup.pace*1000); if(run.skip) break; n++; $("count").textContent=n; say(want-n===1?`${n}. Last one.`:String(n),1); }
  await wait(900); run.endSet=run.partial=null; return soFar();
}

/* ---- pause, pain, stop ---- */
export function pause(msg){
  if(!run||run.over||run.paused||!$("cover").hidden) return; run.paused=true; run.tPrev=null;
  run.goFn=resume;
  cover("mid",settling({calm:true}),h("h1",{},"Paused"),h("p",{class:"big"},msg||"Let your arm rest."),
    h("div",{class:"dock pair"},btn("Carry on","go big",resume),btn("Skip this exercise","",()=>{ skipThis(); resume(); }),btn("Finish for now","",endNow),btn("That hurts","stop",()=>{ run.paused=false; hurts(); })));
  say(`${msg||"Paused."} Let your arm rest. ${sayGo()} to carry on.`,3);
}
function skipThis(){ run.skip=true; const f=run.endSet; run.endSet=null; run.afterPause=()=>f?.({}); }
function resume(){ if(!run?.paused) return; run.paused=false; run.tPrev=null; run.goFn=null; uncover(); hush(); const f=run.afterPause; run.afterPause=null; f?f():say("Carrying on.",2); }
export function hurts(){
  if(!run||run.over) return; const cur=run.results.at(-1); run.paused=true; run.goFn=null; hush(); chime([440,330]);
  if(cur&&!run.hurt.includes(cur.ex)) run.hurt.push(cur.ex);
  cover("",h("h1",{},"Stop. Let your arm rest."),h("p",{class:"big"},"Bring it down gently, with help from your other hand."),h("h2",{},"Is the pain sharp, or clearly worse than usual?"),
    h("div",{class:"dock"},btn("Yes","stop solid big",()=>{ run.stop="Sharp or clearly worse pain during an exercise."; endNow(); }),
      btn("No, it has eased","",()=>cover("",h("h1",{},"We'll leave that exercise"),h("p",{class:"big"},"It stays finished for this session."),h("div",{class:"dock"},btn("Finish for now","go big",endNow),
        run.list.indexOf(run.list.find(x=>x.id===cur?.ex))<run.list.length-1&&btn("Go to the next exercise","",()=>{ skipThis(); resume(); }))))));
  say("Stop. Let your arm rest. Is the pain sharp, or clearly worse than usual?",4);
}
function limitCover(ex,limit){
  return hold(done=>{ const end=()=>{ run.goFn=run.endSet=null; uncover(); done(); }; run.endSet=end;
    cover("",h("h1",{},"That's enough of this one"),h("p",{class:"big"},`The camera saw your arm past ${limit}° more than once, or for too long, so this exercise is finished for now.`),h("p",{class:"big"},"Tell your therapist. It's in your report."),
      h("div",{class:"dock"},btn("OK","go big",end),btn("Finish for now","",endNow),btn("That hurts","stop",hurts))); });
}
document.addEventListener("visibilitychange",()=>{ if(!run||run.over) return; if(document.hidden){ if($("cover").hidden) pause("The screen was off, so I paused."); } else run.relock?.(); });
addEventListener("popstate",()=>{ if(run&&!run.over){ history.pushState({session:1},""); pause(); } });
