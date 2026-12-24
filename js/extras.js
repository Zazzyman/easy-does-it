/* The camera and voice check, things to ask, name and text size, and the blank sheet for the therapist. */
import {MOTIONS, WARN_BEFORE, PAIN_JUMP} from "./logic.js";
import {db, save, newId} from "./store.js";
import {say, chime, startEars, stopEars} from "./voice.js";
import {openCamera, closeCamera, loadTracker, look, video, cameraOn} from "./camera.js";
import {h, btn, head, nice} from "./dom.js";
import {go, route, refresh} from "./app.js";
import {choice} from "./setup.js";

/* ---- check the camera and voice, without exercising ---- */
let stopCheck=null;
export const leave=()=>{ const f=stopCheck; stopCheck=null; f?.(); };
/* What to change so the camera can see enough. No arm movement is ever asked for here. */
export function framing(q){
  if(!q) return "I can't see you yet. Step back until I can see you from head to hips.";
  if(!q.nose.ok) return "I can't see your head. Step back, or tilt the phone up a little.";
  if(!q.left.hip.ok||!q.right.hip.ok) return "I can't see your hips. Step back, or tilt the phone down a little.";
  if(!q.left.sh.ok||!q.right.sh.ok) return "I can't see both shoulders. Turn to face the screen.";
  if(q.T<q.H*.14) return "You're a little far away. Come closer.";
  return "";
}
export function checkPage(){
  const view=h("canvas",{class:"checkview",hidden:true}), now=h("p",{class:"big now",role:"status"},""), list=h("ul",{class:"checks"}), seen={see:null,speed:null,go:null,stop:null};
  const row=(ok,text)=>h("li",{class:ok==null?"":ok?"yes":"no"},text), tell=t=>{ now.textContent=t; say(t,3); };
  const draw=()=>list.replaceChildren(row(seen.see,seen.see?"The camera sees you from head to hips":"The camera sees you from head to hips: not yet"),
    row(seen.speed==null?null:seen.speed>=5,seen.speed==null?"Camera speed: not checked yet":seen.speed>=10?"Camera speed: good":seen.speed>=5?"Camera speed: a little slow, but it works":"Camera speed: too slow. The app will count out loud instead."),
    row(seen.go,seen.go?"Heard “go”":"“Go”: not heard yet"),row(seen.stop,seen.stop?"Heard “stop”":"“Stop”: not heard yet")); draw();
  const camBtn=btn("Check the camera","go big wide",async()=>{
    camBtn.disabled=true; now.textContent="Getting the camera ready."; const before=stopCheck; let on=true, good=0, last=null, first=null, t0=null, frames=0, told="", toldAt=-1e9;
    stopCheck=()=>{ on=false; closeCamera(); before?.(); };
    const fail=t=>{ on=false; closeCamera(); camBtn.disabled=false; tell(t); };
    try{ await openCamera(); await loadTracker(); }catch(e){ if(on) fail(e?.name==="NotAllowedError"?"The camera is blocked. To allow it, tap the icon beside the web address, then Permissions.":"I can't reach the camera. Another app may be using it."); return; }
    if(!on) return closeCamera();
    view.hidden=false; view.scrollIntoView({block:"center"});
    const step=()=>{ if(!on||!cameraOn()) return; const t=performance.now(); let q; try{ q=look(t); }catch(e){ console.error(e); q=null; }
      if(q!==undefined){ paintView(view,q); first??=t; if(t0==null&&t-first>3000) t0=t; if(t0!=null) frames++; const why=framing(q), dt=last==null?0:Math.min(t-last,400); last=t; good=why?0:good+dt;
        if(seen.speed==null&&t0!=null&&t-t0>4000){ seen.speed=(frames-1)/(t-t0)*1000; draw(); }
        if(good>1500&&!seen.see){ seen.see=true; draw(); chime(); tell("I can see you from head to hips. This spot works, so remember where the phone is."); }
        else if(why&&!seen.see&&(why!==told&&t-toldAt>2500||t-toldAt>9000)){ told=why; toldAt=t; tell(why); } }
      let went=false; const f=()=>{ if(!went){ went=true; step(); } }; requestAnimationFrame(f); setTimeout(f,80); }; step(); });
  const useVoice=h("div",{}), micBtn=btn("Check the voice words","wide",async()=>{
    micBtn.disabled=true; now.textContent="Getting the microphone ready."; const before=stopCheck; let on=true; stopCheck=()=>{ on=false; stopEars(); before?.(); };
    const heardOne=w=>{ if(!on||seen[w]) return; seen[w]=true; draw(); chime();
      if(!seen.go||!seen.stop){ now.textContent=seen.go?"Now say “stop”.":"Now say “go”."; return; }
      now.textContent="Both words work."; stopEars(); micBtn.disabled=false;
      if(db.setup.voiceIn!==true) useVoice.replaceChildren(btn("Use my voice in exercises","go wide",()=>{ db.setup.voiceIn=true; save(); useVoice.replaceChildren(h("p",{},"Voice is on. You can change this in Voice and sound.")); })); };
    try{ await startEars(heardOne); if(!on) return stopEars(); now.textContent="Say “go”. Then say “stop”."; }
    catch(e){ console.warn(e); micBtn.disabled=false; if(on) tell("I can't reach the microphone. The big buttons always work."); } });
  return [h("h1",{},"Check the camera and voice"),h("p",{class:"big"},"Find a good spot before you exercise. You don't need to lift your arm, and your sling can stay on."),
    h("section",{class:"card"},head("cam","Where to put the phone"),h("ul",{},h("li",{},"Stand it on something steady, at about chest height."),h("li",{},"Put the light in front of you, not a bright window behind you."),h("li",{},"Clear the floor, so there is nothing to trip on when you step back."),h("li",{},"Step back until it can see you from your head to your hips."))),
    view,now,h("section",{class:"card"},list),camBtn,micBtn,useVoice,h("p",{class:"soft"},"Nothing is recorded or sent.")];
}
function paintView(cv,q){
  const v=video(), W=v.videoWidth, H=v.videoHeight; if(!W) return; const k=Math.min(1,900/Math.max(W,H)), w=Math.round(W*k), t=Math.round(H*k); if(cv.width!==w||cv.height!==t){ cv.width=w; cv.height=t; }
  const c=cv.getContext("2d"); c.setTransform(-k,0,0,k,w,0); c.drawImage(v,0,0,W,H); if(!q) return;
  for(const p of [q.nose,q.left.sh,q.right.sh,q.left.hip,q.right.hip]) if(p.ok) for(const [r,col] of [[.018,"rgba(8,24,19,.8)"],[.013,"#FFFFFF"],[.008,"#D3E04B"]]){ c.fillStyle=col; c.beginPath(); c.arc(p.x,p.y,W*r,0,7); c.fill(); }
}

/* ---- things to ask or tell ---- */
export const openNotes=()=>db.notes.filter(n=>!n.done);
export function notesPage(){
  const err=h("p",{class:"err",hidden:true,role:"alert"},"Write something first."), box=h("textarea",{id:"noteText"});
  return [h("h1",{},"Things to ask or tell"),h("p",{class:"big"},"Write them down when you think of them. They show up in the report for your therapist."),
    h("section",{class:"card"},h("label",{class:"field"},h("span",{},"Question or note"),h("small",{},"To talk instead of type, tap the microphone on your phone's keyboard. Your phone handles that part, not this app."),box),err,
      btn("Save","go big wide",()=>{ const t=box.value.trim(); if(!t){ err.hidden=false; return; } db.notes.push({id:newId(),at:Date.now(),text:t,done:false}); save(); route(); })),
    ...[...db.notes].reverse().map(n=>h("section",{class:"card"},h("p",{class:"big quote"},n.text),h("p",{class:"soft"},nice(n.at)),h("div",{class:"row"},btn(n.done?"Answered":"Mark as answered","slim",()=>{ n.done=!n.done; save(); refresh(); },{"aria-pressed":String(!!n.done)}),btn("Delete","stop slim",()=>{ db.notes=db.notes.filter(x=>x!==n); save(); route(); }))))];
}

/* ---- name, family note, text size ---- */
export const applySize=()=>{ document.documentElement.dataset.size=db.setup.text; };
export function youPage(){
  const S=db.setup, set=(k,v)=>{ S[k]=v; save(); };
  return [h("h1",{},"Name, note and text size"),h("p",{class:"big"},"All of this stays on this device."),
    h("section",{class:"card"},choice("How big should the words be?",[[1,"Big"],[2,"Bigger"],[3,"Biggest"]],()=>S.text,v=>{ set("text",v); applySize(); })),
    h("section",{class:"card"},h("label",{class:"field"},h("span",{},"First name"),h("small",{},"For the greeting and the report. You can leave this blank."),h("input",{type:"text",id:"youName",autocomplete:"off",value:S.name,oninput:e=>set("name",e.target.value)}))),
    h("section",{class:"card"},h("label",{class:"field"},h("span",{},"A note to show on the Today page"),h("small",{},"Family can leave a message here. It isn't part of the report."),h("textarea",{id:"youNote",oninput:e=>set("card",e.target.value)},S.card))),
    h("section",{class:"card"},choice("Play the short opening when the app starts?",[[true,"Yes"],[false,"No"]],()=>S.intro,v=>set("intro",v))),
    btn("Done","go big wide",()=>go("#/today"))];
}

/* ---- a blank plan to take to the appointment ---- */
export function sheetPage(){
  const box=t=>h("span",{class:"box"},t), blank=()=>h("td",{},"");
  const line=(...name)=>h("tr",{},h("td",{},...name),h("td",{},box("Yes")),h("td",{},box("L"),box("R")),h("td",{},box("Passive"),box("Assisted"),box("Active")),blank(),blank(),blank(),blank(),blank(),blank());
  return [h("div",{class:"stack noprint"},h("h1",{},"Blank plan sheet"),h("p",{class:"big"},"Print this and take it to your appointment. Your surgeon or therapist fills it in, then you copy it into Setup."),btn("Print or save as PDF","go wide",()=>window.print())),
    h("article",{class:"report sheet"},h("h1",{},"Home exercise plan, for the surgeon or therapist to fill in"),h("p",{},"Name: ____________________________   Surgery date: ______________   Shoulder:  ☐ Left  ☐ Right"),
      h("p",{},"The Easy Does It app coaches only what is written here, and only the exercises marked Yes. The list is in A to Z order and is not a recommendation. Anything left blank stays locked."),
      h("div",{class:"scroll"},h("table",{},h("thead",{},h("tr",{},["Exercise","Cleared?","Arm","How the arm moves","Largest angle allowed","Repeats","Sets","Times a day","Which days","Notes to read out loud"].map(t=>h("th",{},t)))),
        h("tbody",{},MOTIONS.map(m=>line(h("strong",{},m.name),h("br"),h("small",{},m.camera?`Angle: ${m.angleIs}`:"Counted out loud, no camera"))),line("Other: "),line("Other: ")))),
      h("p",{},"Cleared by: ____________________________    ☐ Surgeon  ☐ Physical therapist    Date: ______________    Phone: ____________________"),
      h("p",{},"Sling: ☐ Wear at all times except: ____________________________    Date it can come off, if known: ______________    Icing: ______ minutes, ______ times a day"),
      h("p",{},`How the app behaves: camera angles are estimates and can be off by 10 to 15 degrees or more. The voice says “far enough” about ${WARN_BEFORE} degrees before the largest angle. Passing it twice ends that exercise. Pain that is sharp, clearly worse, or up ${PAIN_JUMP} points or more stops the session and tells the person to call you. If you want no camera for an exercise, write it in the notes.`))];
}
