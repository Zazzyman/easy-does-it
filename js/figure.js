/* The moving figure. Mirror view: the person's right arm is on the right when facing the camera.
   It shows the shape of the movement only. It always stays well under the limit, and moves small when no limit is set. */
import {rad, clamp, WARN_BEFORE} from "./logic.js";
const BODY="#3B5550", FAR="#93A8A2", ARM="#D98A00", LINE="#B9C7C2", STOP="#B3261E";
const ease=p=>p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2;
export function cycle(ms,period=5600){ const p=(ms%period)/period; return p<.12?0:p<.44?ease((p-.12)/.32):p<.56?1:p<.9?ease(1-(p-.56)/.34):0; }
const USUAL={raiseFront:60,raiseSide:55,raiseLying:60,tableSlide:60,wallSlide:80,elbowBend:90,turnOut:30,pendulum:14};

export function figure(cv,id,side,p,{limit=null,type=""}={}){
  const c=cv.getContext("2d"), k=cv.width/200; c.setTransform(k,0,0,k,0,0); c.clearRect(0,0,200,210);
  const L=(pts,w,col,dash)=>{ c.lineWidth=w; c.strokeStyle=col; c.lineCap=c.lineJoin="round"; c.setLineDash(dash||[]); c.beginPath(); pts.forEach((a,i)=>i?c.lineTo(a[0],a[1]):c.moveTo(a[0],a[1])); c.stroke(); c.setLineDash([]); };
  const dot=(x,y,r,col)=>{ c.fillStyle=col; c.beginPath(); c.arc(x,y,r,0,7); c.fill(); };
  const go=(x,y,len,a)=>[x+len*Math.sin(rad(a)), y+len*Math.cos(rad(a))]; // 0 is straight down, 90 is toward the right edge
  const joint=(a,b,l1,l2,bend)=>{ const dx=b[0]-a[0],dy=b[1]-a[1],d=clamp(Math.hypot(dx,dy),1,l1+l2-.1),t=Math.atan2(dy,dx)+bend*Math.acos(clamp((l1*l1+d*d-l2*l2)/(2*l1*d),-1,1)); return [a[0]+l1*Math.cos(t),a[1]+l1*Math.sin(t)]; };
  const amp=limit==null?(USUAL[id]||0)*.6:clamp(limit-WARN_BEFORE-6,4,USUAL[id]||60), helped=type==="passive"||type==="assisted";
  const ray=(x,y,len,a)=>{ if(limit!=null) L([go(x,y,14,a),go(x,y,len,a)],2.5,STOP,[5,5]); };
  c.save();
  const flip=["raiseSide","turnOut","wrist","hand"].includes(id)?side==="left":side!=="left"; // side views face left for the right arm
  if(flip&&id!=="bladeSqueeze"&&id!=="custom"){ c.translate(200,0); c.scale(-1,1); }
  const ground=()=>L([[14,200],[186,200]],3,LINE);
  const standSide=()=>{ ground(); L([[96,126],[92,162],[90,196],[100,197]],13,FAR); L([[100,126],[104,162],[102,196],[113,197]],13,BODY); L([[100,74],[100,124]],30,BODY); dot(105,38,14,BODY); L([[117,40],[121,42]],5,BODY); };

  if(id==="raiseSide"){
    ground(); L([[90,128],[88,162],[86,196]],13,BODY); L([[110,128],[112,162],[114,196]],13,BODY);
    L([[100,72],[100,124]],34,BODY); dot(100,38,14,BODY); L([[80,68],[70,96],[72,122]],10,BODY);
    const a=8+(amp-8)*p; ray(120,68,74,(limit??0)-WARN_BEFORE);
    L([[120,68],go(120,68,30,a),go(120,68,58,a)],10,ARM);
    if(helped){ const w=go(120,68,54,a); L([[w[0]+9*Math.cos(rad(a))-9,w[1]+9],[w[0]+9,w[1]+11]],7,FAR); }
  }else if(id==="raiseFront"){
    const a=6+(amp-6)*p, w=go(100,76,58,a);
    if(helped) { const e=joint([94,78],w,34,34,1); L([[94,78],e,w],8,FAR); }
    standSide(); ray(100,76,76,(limit??0)-WARN_BEFORE); L([[100,76],go(100,76,30,a),w],10,ARM);
    if(helped) dot(w[0],w[1]+6,6,FAR);
  }else if(id==="elbowBend"){
    standSide(); const a=10+(amp-10)*p; ray(100,106,44,(limit??0)-WARN_BEFORE); L([[100,76],[100,106],go(100,106,30,a)],10,ARM);
    if(helped){ const w=go(100,106,30,a); dot(w[0],w[1]+6,6,FAR); }
  }else if(id==="raiseLying"){
    L([[10,170],[190,170]],8,LINE); L([[112,154],[186,156]],14,BODY); L([[62,152],[112,152]],26,BODY); dot(30,148,14,BODY);
    const a=4+(amp-4)*p, q=(len,t)=>[58+len*Math.cos(rad(t)),142-len*Math.sin(rad(t))], w=q(58,a);
    if(helped){ L([[62,144],joint([62,144],w,34,34,-1),w],8,FAR); }
    if(limit!=null) L([q(14,limit-WARN_BEFORE),q(76,limit-WARN_BEFORE)],2.5,STOP,[5,5]);
    L([[58,142],q(30,a),w],10,ARM); if(helped) dot(w[0]+4,w[1],6,FAR);
  }else if(id==="tableSlide"){
    ground(); const t=p*(limit==null?.6:clamp((limit-WARN_BEFORE-20)/70,.1,1)), lean=5+22*t, sh=go(70,134,-56,-lean), hd=go(70,134,-88,-lean-3);
    L([[106,128],[192,128]],7,LINE); L([[178,128],[178,198]],6,LINE); L([[44,138],[44,198]],6,LINE); L([[38,144],[86,144]],7,LINE); L([[86,144],[86,198]],6,LINE);
    L([[70,136],[106,142],[106,194],[118,196]],13,BODY); L([sh,[70,130]],28,BODY); dot(hd[0],hd[1],14,BODY);
    const h=[124+34*t,121]; if(helped) L([[sh[0]-4,sh[1]+4],joint(sh,[h[0]+4,h[1]-4],33,35,1),[h[0]+4,h[1]-4]],8,FAR);
    L([sh,joint(sh,h,33,35,1),h],10,ARM);
  }else if(id==="wallSlide"){
    standSide(); L([[160,14],[160,200]],6,LINE); const h=[153,112-(limit==null?26:clamp((limit-WARN_BEFORE-40)*.8,4,56))*p]; L([[100,76],joint([100,76],h,34,34,1),h],10,ARM);
  }else if(id==="pendulum"){
    ground(); L([[148,122],[194,122]],7,LINE); L([[182,122],[182,198]],6,LINE);
    L([[62,116],[60,156],[54,196],[66,198]],13,FAR); L([[62,116],[70,156],[74,196],[86,198]],13,BODY);
    L([[110,86],[132,104],[154,117]],9,FAR); L([[66,110],[106,84]],28,BODY); dot(132,70,14,BODY);
    const a=amp*(2*p-1); L([[104,90],go(104,90,30,a),go(104,90,58,a)],10,ARM);
  }else if(id==="turnOut"){
    // seen from above, facing up the screen
    L([[72,120],[128,120]],34,BODY); dot(100,116,17,FAR); L([[62,122],[60,96],[78,82]],10,BODY);
    const a=180-amp*p; if(limit!=null){ const w=180-(limit-WARN_BEFORE); L([go(140,122,14,w),go(140,122,74,w)],2.5,STOP,[5,5]); }
    L([[140,122],go(140,122,56,a)],11,ARM); dot(140,122,8,ARM);
    c.save(); if(flip){ c.translate(200,0); c.scale(-1,1); } c.fillStyle=BODY; c.font="700 13px Atkinson, sans-serif"; c.textAlign="center"; c.fillText("Seen from above",100,186); c.restore();
  }else if(id==="hand"){
    c.translate(100,112); L([[0,50],[0,86]],38,BODY); L([[-18,10],[18,10],[18,40],[-18,40],[-18,10]],26,ARM);
    [-24,-8,8,24].forEach((x,i)=>{ const n=[44,56,54,42][i]*(1-.72*p); L([[x,-2],[x*(1+.25*(1-p)),-2-n]],13,ARM); });
    L([[-28,34],[-28-26*(1-p)+4*p,14+8*p]],14,ARM);
  }else if(id==="wrist"){
    L([[14,140],[120,140]],7,LINE); L([[24,122],[112,122]],24,BODY); const a=90-34*(2*p-1); L([[118,122],go(118,122,34,a),go(118,122,58,a)],18,ARM);
  }else if(id==="bladeSqueeze"){
    L([[100,84],[100,150]],70,BODY); dot(100,30,17,BODY); L([[54,74],[42,112],[44,150]],13,BODY); L([[146,74],[158,112],[156,150]],13,BODY);
    const d=8*p; for(const s of [-1,1]){ const x=100+s*(24-d); L([[x+s*10,72],[x-s*8,78],[x+s*2,112],[x+s*10,72]],6,ARM); }
  }else{
    // a clipboard: follow the therapist's own sheet
    L([[56,40],[144,40],[144,184],[56,184],[56,40]],8,BODY); L([[84,38],[116,38]],16,FAR);
    for(let i=0;i<4;i++) L([[74,78+i*26],[126-(i%2)*16,78+i*26]],6,i===Math.floor(p*3.99)?ARM:LINE);
  }
  c.restore();
}
/* Every <canvas data-motion> on the page moves. */
setInterval(()=>{ if(document.hidden) return; const p=cycle(performance.now());
  document.querySelectorAll("canvas[data-motion]").forEach(cv=>{ if(cv.offsetParent!==null||cv.closest("#session")) figure(cv,cv.dataset.motion,cv.dataset.side,p,{limit:cv.dataset.limit?+cv.dataset.limit:null,type:cv.dataset.type}); });
},50);
