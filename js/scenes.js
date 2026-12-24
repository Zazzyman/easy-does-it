/* The opening, the short scenes, and the glass vial they share.
   Everything here is only for looks. It never starts, counts, unlocks or changes anything, a tap always ends it,
   and someone who has asked their device for less movement doesn't see it move. */
import {icon} from "./icons.js";
import {h} from "./dom.js";

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), mix=(a,b,t)=>a+(b-a)*t;
const span=(t,a,b)=>clamp((t-a)/(b-a)), out=t=>1-Math.pow(1-t,3), io=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;

/* ---- the vial of a carpenter's level ---- */
export function vial(c,x,y,w,ht,{bubble=0,rot=0,open=1,lines=1,shine=0,alpha=1}={}){
  if(open<=0||alpha<=0) return;
  c.save(); c.translate(x,y); c.rotate(rot); c.globalAlpha*=alpha;
  const hh=Math.max(1.2,ht*open), r=hh/2, pill=(x0,y0,w0,h0)=>{ c.beginPath(); c.roundRect(x0,y0,w0,h0,Math.max(0,Math.min(w0,h0)/2)); };
  const v=(y0,y1,...stops)=>{ const g=c.createLinearGradient(0,y0,0,y1); stops.forEach(([p,col])=>g.addColorStop(p,col)); return g; };
  const rim=ht*.085*open;
  // metal collar
  pill(-w/2-rim,-r-rim,w+2*rim,hh+2*rim); c.fillStyle=v(-r-rim,r+rim,[0,"#FBFFF9"],[.22,"#C4D2C9"],[.5,"#6F867B"],[.78,"#3F574D"],[1,"#A9BCB1"]); c.fill();
  pill(-w/2,-r,w,hh); c.save(); c.clip();
  c.fillStyle=v(-r,r,[0,"#8FA31A"],[.1,"#C3D634"],[.34,"#E9F277"],[.62,"#CADC36"],[.88,"#97AC1A"],[1,"#6E8010"]); c.fillRect(-w/2,-r,w,hh);
  let g=c.createRadialGradient(0,r*.9,0,0,r*.9,w*.42); g.addColorStop(0,"rgba(255,255,196,.75)"); g.addColorStop(1,"rgba(255,255,196,0)"); c.fillStyle=g; c.fillRect(-w/2,-r,w,hh);
  if(shine>0){ g=c.createRadialGradient(0,0,0,0,0,w*.6); g.addColorStop(0,`rgba(255,255,225,${.75*shine})`); g.addColorStop(1,"rgba(255,255,225,0)"); c.fillStyle=g; c.fillRect(-w/2,-r,w,hh); }
  // the bubble floats a little high in the glass
  const bw=Math.min(w*.3,ht*1.02), bh=hh*.62, bx=bubble*(w/2-bw/2-ht*.16), by=-hh*.055;
  c.fillStyle="rgba(84,100,0,.28)"; c.beginPath(); c.ellipse(bx,by+hh*.07,bw/2,bh/2,0,0,7); c.fill();
  c.beginPath(); c.ellipse(bx,by,bw/2,bh/2,0,0,7); g=c.createRadialGradient(bx,by+bh*.12,bw*.04,bx,by,bw*.52); g.addColorStop(0,"rgba(250,255,214,.62)"); g.addColorStop(.7,"rgba(252,255,230,.86)"); g.addColorStop(1,"rgba(255,255,255,.98)"); c.fillStyle=g; c.fill();
  c.lineWidth=Math.max(.6,ht*.022); c.strokeStyle="rgba(76,92,0,.5)"; c.stroke();
  c.fillStyle="rgba(255,255,255,.95)"; c.beginPath(); c.ellipse(bx-bw*.17,by-bh*.23,bw*.15,bh*.1,-.3,0,7); c.fill();
  // the two marks
  if(lines>0){ const lx=bw*.5+ht*.17; c.fillStyle=`rgba(12,34,28,${.92*lines})`; const lw=Math.max(1.2,ht*.05); for(const s of [-1,1]) c.fillRect(s*lx-lw/2,-r,lw,hh); }
  // glass
  c.fillStyle=v(-r,-r*.2,[0,"rgba(255,255,255,.1)"],[.3,"rgba(255,255,255,.62)"],[1,"rgba(255,255,255,0)"]); pill(-w/2+r*.5,-r+hh*.07,w-r,hh*.27); c.fill();
  c.restore();
  pill(-w/2+.5,-r+.5,w-1,hh-1); c.lineWidth=Math.max(.8,ht*.03); c.strokeStyle="rgba(28,40,0,.45)"; c.stroke();
  c.restore();
}
const fit=(cv,w,ht,most=2)=>{ const d=Math.min(most,devicePixelRatio||1), W=Math.round(w*d), H=Math.round(ht*d); if(cv.width!==W||cv.height!==H){ cv.width=W; cv.height=H; } const c=cv.getContext("2d"); c.setTransform(d,0,0,d,0,0); c.clearRect(0,0,w,ht); return c; };

/* The small vial beside the app's name. */
export function mark(cv,w=54,ht=30){ vial(fit(cv,w,ht,4),w/2,ht/2,w-7,ht-11); }

/* A vial for a page or a rest screen: the bubble drifts in, settles, then barely moves. */
export function settling({calm=false,cls=""}={}){
  const cv=h("canvas",{class:"settle "+cls,"aria-hidden":"true"}), t0=performance.now(); let shown=false;
  const draw=()=>{ const b=cv.getBoundingClientRect(); if(!b.width) return; const w=cv.offsetWidth, ht=cv.offsetHeight, u=(performance.now()-t0)/1000, c=fit(cv,w,ht), s=still();
    const away=s?0:Math.exp(-1.7*u), idle=s?0:Math.sin(u*(calm?.8:.55))*(calm?.07:.02)*(1-away);
    vial(c,w/2,ht/2,w*.8,ht*.5,{bubble:.85*away*Math.cos(3.6*u)+idle,rot:-.05*away*Math.cos(2.8*u),shine:s?0:.5*Math.exp(-6*Math.pow(u-1.7,2))}); };
  const loop=()=>{ if(!cv.isConnected){ if(shown||performance.now()-t0>3000) return; }else{ shown=true; draw(); if(still()) return; } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  return cv;
}

/* ---- the opening ---- */
/* js/first.js decides, before anything is drawn, whether the opening plays; this draws it over the page, which is already working underneath. */
const root=document.documentElement;
export function opening(){
  const el=document.getElementById("opening"); if(!el) return;
  const end=()=>{ el.remove(); root.classList.remove("opening","arrive"); document.querySelector('meta[name="theme-color"]')?.setAttribute("content",getComputedStyle(root).getPropertyValue("--ground").trim()); };
  if(!root.classList.contains("opening")||still()||document.hidden) return end();
  const cv=el.querySelector("canvas"), name=el.querySelector(".openname"), logo=document.querySelector("header.top canvas");
  const t0=performance.now(), LEAVE=2500, DONE=3150; let gone=null, over=false;
  el.addEventListener("pointerdown",()=>{ gone??=performance.now(); });
  const finish=()=>{ if(!over){ over=true; end(); } }; setTimeout(finish,DONE+1500); // never left on screen, whatever happens
  const frame=now=>{
    if(over) return; let t=now-t0; if(gone!=null) t=Math.max(t,LEAVE+(now-gone)*1.6);
    const W=innerWidth, H=innerHeight, c=fit(cv,W,H), cx=W/2, cy=H*.44, w=Math.min(W*.66,430), ht=w*.235;
    const leave=io(span(t,LEAVE,DONE)), grow=out(span(t,430,980)), u=Math.max(0,(t-560)/1000);
    // backdrop: a dark workshop with one soft lamp
    c.globalAlpha=1-out(span(t,LEAVE+120,DONE)); let g=c.createRadialGradient(cx,cy-H*.06,0,cx,cy,Math.max(W,H)*.78); g.addColorStop(0,"#1B4639"); g.addColorStop(.5,"#0E2A22"); g.addColorStop(1,"#061410"); c.fillStyle=g; c.fillRect(0,0,W,H);
    // a level line of light crosses the screen
    const run=io(span(t,40,620)), fade=1-span(t,760,1500), again=span(t,1720,1900)*(1-span(t,2000,2500)), lit=Math.max(fade,again*.8)*(1-leave);
    if(lit>0){ const x1=mix(-W*.1,W*1.1,run); g=c.createLinearGradient(0,0,Math.max(1,x1),0); g.addColorStop(0,"rgba(211,224,75,0)"); g.addColorStop(again?.5:.98,`rgba(236,246,140,${.95*lit})`); g.addColorStop(1,"rgba(236,246,140,0)");
      c.globalAlpha=1; for(const [th,a] of [[16,.1],[6,.25],[1.8,1]]){ c.globalAlpha=a*lit; c.fillStyle=g; c.fillRect(0,cy-th/2,Math.max(1,x1),th); }
      if(run<1){ c.globalAlpha=lit; const s=c.createRadialGradient(x1,cy,0,x1,cy,60); s.addColorStop(0,"rgba(255,255,220,.95)"); s.addColorStop(.2,"rgba(226,238,110,.5)"); s.addColorStop(1,"rgba(211,224,75,0)"); c.fillStyle=s; c.fillRect(x1-60,cy-60,120,120); } }
    // the vial opens out of the line, rocks, and comes to rest
    if(grow>0){ c.globalAlpha=1; const L=logo?.getBoundingClientRect(), to=L&&L.width?{x:L.left+L.width/2,y:L.top+L.height/2,w:L.width-7,h:L.height-11}:{x:cx,y:cy,w,h:ht}, k=leave;
      const glow=grow*(1-k); g=c.createRadialGradient(cx,cy,0,cx,cy,w); g.addColorStop(0,`rgba(211,224,75,${.2*glow})`); g.addColorStop(1,"rgba(211,224,75,0)"); c.fillStyle=g; c.fillRect(cx-w,cy-w,2*w,2*w);
      vial(c,mix(cx,to.x,k),mix(cy,to.y,k)-Math.sin(k*Math.PI)*24,mix(w*mix(.72,1,grow),to.w,k),mix(ht,to.h,k),{open:grow,lines:span(t,900,1300),bubble:.92*Math.exp(-3.1*u)*Math.cos(5*u),rot:-.15*Math.exp(-2.7*u)*Math.cos(4.4*u),shine:again}); }
    name.style.opacity=1-out(span(t,LEAVE-60,LEAVE+260));
    if(t>=LEAVE+120&&!root.classList.contains("arrive")){ const m=document.getElementById("main"); m.classList.remove("enter"); void m.offsetWidth; m.classList.add("enter"); root.classList.add("arrive"); }
    if(t>=DONE) return finish(); requestAnimationFrame(frame);
  };
  name.style.top=`calc(${innerHeight*.44}px + ${Math.min(innerWidth*.66,430)*.235*.5+34}px)`; name.classList.add("play"); requestAnimationFrame(frame);
}

/* ---- short scenes on top of the page ---- */
let now=null;
function scene(cls,ms,...kids){
  now?.remove(); if(still()||document.hidden) return; const el=now=h("div",{class:"scene "+cls,"aria-hidden":"true"},...kids); document.body.append(el);
  const end=()=>{ el.classList.add("out"); setTimeout(()=>el.remove(),260); }; el.addEventListener("pointerdown",end); setTimeout(end,ms);
}
/* An exercise was just opened, after its clearance was typed in and confirmed. */
export function unlocked(name){
  const NS="http://www.w3.org/2000/svg", s=document.createElementNS(NS,"svg"); s.setAttribute("viewBox","0 0 120 120");
  for(const [cls,d] of [["halo","M60 6a54 54 0 1 0 .01 0z"],["shackle","M42 56V41a18 18 0 0 1 36 0v15"],["body","M39 54h42a9 9 0 0 1 9 9v24a9 9 0 0 1-9 9H39a9 9 0 0 1-9-9V63a9 9 0 0 1 9-9z"],["tick","M48 75l9 9 16-18"]]){ const p=document.createElementNS(NS,"path"); p.setAttribute("class",cls); p.setAttribute("d",d); s.append(p); }
  scene("unlock",1500,s,h("p",{},name));
}
const tick=()=>{ const NS="http://www.w3.org/2000/svg", s=document.createElementNS(NS,"svg"); s.setAttribute("viewBox","0 0 120 120"); s.setAttribute("class","bigtick"); s.setAttribute("aria-hidden","true"); for(const [c,d] of [["ring","M60 8a52 52 0 1 0 .01 0z"],["tick","M38 62l15 15 30-33"]]){ const p=document.createElementNS(NS,"path"); p.setAttribute("class",c); p.setAttribute("d",d); p.setAttribute("pathLength","1"); s.append(p); } return s; };
export {tick};
/* Shown over the camera picture for a moment, once a set or exercise has reached its prescribed number. */
export function flourish(){ const st=document.querySelector("#session .stage"); if(!st||still()) return; const f=h("div",{class:"flourish","aria-hidden":"true"},tick()); st.append(f); setTimeout(()=>f.remove(),2300); }

/* ---- the count dial: it only watches the numbers the session writes ---- */
export function dial(){
  const n=document.getElementById("count"), of=document.getElementById("of"), d=document.getElementById("dial"), arc=d?.querySelector(".arc"); if(!arc) return; let was="";
  const see=()=>{ const have=n.textContent, want=+(of.textContent.match(/\d+/)||[0])[0]; d.classList.toggle("empty",have===""); arc.style.strokeDashoffset=String(1-(want?clamp(+have/want):0)); if(have!==was&&+have>0){ d.classList.remove("beat"); void d.offsetWidth; d.classList.add("beat"); } was=have; };
  new MutationObserver(see).observe(d,{childList:true,subtree:true,characterData:true}); see();
}
