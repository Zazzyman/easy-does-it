/* The moving figure. Mirror view: the person's right arm is on the right when facing the camera.
   It shows the shape of the movement only. It always stays well under the limit, and moves small when no limit is set. */
import {rad, clamp, WARN_BEFORE} from "./logic.js";
const SHIRT="#3F7061", PANTS="#2B4A41", SHOE="#18302A", SKIN="#D3DED7", HAIR="#8CA298", FAR="#A5B8AF", FARSHIRT="#86A096", ARM="#F0A21E", WOOD="#D9C39C", WOOD2="#BFA47A", SEAT="#9FB3AA", STOP="#B3261E";
const ease=p=>p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2;
export function cycle(ms,period=5600){ const p=(ms%period)/period; return p<.12?0:p<.44?ease((p-.12)/.32):p<.56?1:p<.9?ease(1-(p-.56)/.34):0; }
const USUAL={raiseFront:60,raiseSide:55,raiseLying:60,tableSlide:60,wallSlide:80,elbowBend:90,turnOut:30,pendulum:14};

/* Each body layer is drawn flat on a spare canvas, then lit as one shape, so no joins show. */
const spare=()=>document.createElement("canvas"), A=spare(), B=spare(), a2=A.getContext("2d"), b2=B.getContext("2d");
function lit(c,k,paint,{glow="",light=.42,shade=.3}={}){
  const W=c.canvas.width, H=c.canvas.height; if(A.width!==W||A.height!==H){ A.width=B.width=W; A.height=B.height=H; }
  const same=c.getTransform(); a2.setTransform(1,0,0,1,0,0); a2.globalCompositeOperation="source-over"; a2.globalAlpha=1; a2.clearRect(0,0,W,H); a2.setTransform(same); a2.save(); paint(a2); a2.restore();
  const edge=(dx,dy,col,al)=>{ for(const s of [1,2]){ b2.setTransform(1,0,0,1,0,0); b2.globalCompositeOperation="copy"; b2.drawImage(A,0,0); b2.globalCompositeOperation="destination-out"; b2.drawImage(A,dx*k*s,dy*k*s); b2.globalCompositeOperation="source-in"; b2.fillStyle=col; b2.fillRect(0,0,W,H);
    a2.setTransform(1,0,0,1,0,0); a2.globalCompositeOperation="source-atop"; a2.globalAlpha=al/s; a2.drawImage(B,0,0); } };
  edge(-1.7,-1.1,"#0B1F1A",shade); edge(1.5,1.2,"#FFFFFF",light);
  a2.globalAlpha=1; const g=a2.createLinearGradient(W*.2,0,W*.75,H); g.addColorStop(0,"rgba(255,255,255,.14)"); g.addColorStop(.5,"rgba(255,255,255,0)"); g.addColorStop(1,"rgba(6,24,19,.2)"); a2.fillStyle=g; a2.fillRect(0,0,W,H);
  c.save(); c.setTransform(1,0,0,1,0,0); if(glow){ c.shadowColor=glow; c.shadowBlur=9*k; } c.drawImage(A,0,0); c.restore();
}
const disc=(c,x,y,r)=>{ c.beginPath(); c.arc(x,y,r,0,7); c.fill(); };
/* A limb: circles joined by tapering sides. */
function limb(c,pts,rs,col){
  c.fillStyle=col; pts.forEach((p,i)=>{ disc(c,p[0],p[1],rs[i]); if(!i) return; const q=pts[i-1], r0=rs[i-1], r1=rs[i], dx=p[0]-q[0], dy=p[1]-q[1], d=Math.hypot(dx,dy); if(d<=Math.abs(r0-r1)+.01) return;
    const t=Math.atan2(dy,dx), o=Math.acos((r0-r1)/d); c.beginPath(); for(const [z,r,s] of [[q,r0,1],[p,r1,1],[p,r1,-1],[q,r0,-1]]) c.lineTo(z[0]+r*Math.cos(t+s*o),z[1]+r*Math.sin(t+s*o)); c.closePath(); c.fill(); });
}
const bez=(c,col,d)=>{ c.fillStyle=col; c.fill(new Path2D(d)); };
/* Heads: tilt 0 is upright; look 1 is a side view facing right, 0 is facing us, -1 is seen from behind. */
function head(c,x,y,tilt=0,look=0){
  c.save(); c.translate(x,y); c.rotate(tilt); const side=look===1;
  c.fillStyle=SKIN; if(side) bez(c,SKIN,"M11 -2C12 0 14.6 2.6 14 3.6C13.6 4.4 12.2 4.2 12 5C12 8 11 13 5 13.6C1 14 -5 11 -9 6L-10 -8L8 -10Z"); c.beginPath(); c.ellipse(side?-.5:0,-1,11.4,13.6,0,0,7); c.fill(); if(!side){ disc(c,-11.2,1,2.4); disc(c,11.2,1,2.4); }
  c.fillStyle=HAIR; c.beginPath();
  if(look===-1) c.ellipse(0,-2.6,12,13,0,0,7); else if(side){ c.moveTo(9.4,-9); c.bezierCurveTo(5,-18.5,-12.5,-18,-13,-2); c.bezierCurveTo(-13,3,-11,7,-8.4,7.4); c.bezierCurveTo(-7,3,-5.4,0,-3,-1.6); c.bezierCurveTo(-1,-6,4,-8,9.4,-9); }
  else{ c.moveTo(-12,-1); c.bezierCurveTo(-13.5,-19.5,13.5,-19.5,12,-1); c.bezierCurveTo(10.6,-6.6,7,-9,0,-9); c.bezierCurveTo(-7,-9,-10.6,-6.6,-12,-1); }
  c.closePath(); c.fill(); if(side) { c.fillStyle="#BCCAC2"; c.beginPath(); c.ellipse(-3.2,1.6,2,3,.2,0,7); c.fill(); } c.restore();
}

export function figure(cv,id,side,p,{limit=null,type=""}={}){
  const c=cv.getContext("2d"), k=cv.width/200; c.setTransform(k,0,0,k,0,0); c.clearRect(0,0,200,210);
  const L=(pts,w,col,dash)=>{ c.lineWidth=w; c.strokeStyle=col; c.lineCap=c.lineJoin="round"; c.setLineDash(dash||[]); c.beginPath(); pts.forEach((a,i)=>i?c.lineTo(a[0],a[1]):c.moveTo(a[0],a[1])); c.stroke(); c.setLineDash([]); };
  const go=(x,y,len,a)=>[x+len*Math.sin(rad(a)), y+len*Math.cos(rad(a))]; // 0 is straight down, 90 is toward the right edge
  const joint=(a,b,l1,l2,bend)=>{ const dx=b[0]-a[0],dy=b[1]-a[1],d=clamp(Math.hypot(dx,dy),1,l1+l2-.1),t=Math.atan2(dy,dx)+bend*Math.acos(clamp((l1*l1+d*d-l2*l2)/(2*l1*d),-1,1)); return [a[0]+l1*Math.cos(t),a[1]+l1*Math.sin(t)]; };
  const amp=limit==null?(USUAL[id]||0)*.6:clamp(limit-WARN_BEFORE-6,4,USUAL[id]||60), helped=type==="passive"||type==="assisted";
  /* The stop line, at the early-warning angle, with a soft red "not here" area past it. t0 and turn say how angles run in this view. */
  const stopAt=(x,y,r0,r1,at,theta)=>{ if(limit==null) return; const t=theta(at), t2=theta(at+26), g=c.createRadialGradient(x,y,r0,x,y,r1); g.addColorStop(0,"rgba(179,38,30,.04)"); g.addColorStop(1,"rgba(179,38,30,.17)");
    c.fillStyle=g; c.beginPath(); c.arc(x,y,r1,t,t2,theta(1)<theta(0)); c.arc(x,y,r0,t2,t,theta(1)>theta(0)); c.closePath(); c.fill(); L([[x+r0*Math.cos(t),y+r0*Math.sin(t)],[x+r1*Math.cos(t),y+r1*Math.sin(t)]],2.6,STOP,[5,5.4]); };
  const down=a=>rad(90-a), ray=(x,y,len,a)=>stopAt(x,y,14,len,a,down);
  /* A faint arc under the hand: the path the figure takes. */
  const path=(x,y,r,a0,a1,theta=down)=>{ c.beginPath(); c.arc(x,y,r,theta(a0),theta(a1),theta(a1)<theta(a0)); c.lineWidth=2.2; c.lineCap="round"; c.strokeStyle="rgba(202,128,8,.34)"; c.stroke(); };
  const shadow=(x,y,rx,ry=5,al=.26)=>{ c.save(); c.translate(x,y); c.scale(1,ry/rx); const g=c.createRadialGradient(0,0,0,0,0,rx); g.addColorStop(0,`rgba(13,36,29,${al})`); g.addColorStop(1,"rgba(13,36,29,0)"); c.fillStyle=g; disc(c,0,0,rx); c.restore(); };
  const arm=(pts,o={})=>lit(c,k,q=>{ limb(q,pts,o.r||[7.2,5.9,4.7],o.col||ARM); if(o.hand!==false){ const a=pts.at(-1), b=pts.at(-2), d=Math.hypot(a[0]-b[0],a[1]-b[1])||1; limb(q,[a,[a[0]+(a[0]-b[0])/d*6.4,a[1]+(a[1]-b[1])/d*6.4]],[4.9,4.2],o.col||ARM); } },o.far?{light:.22,shade:.2}:{glow:"rgba(240,162,30,.42)",light:.5,shade:.24});
  const other=pts=>arm(pts,{col:FAR,far:true,r:[6.4,5.3,4.3]});
  const grip=(x,y,r=0)=>lit(c,k,q=>{ q.translate(x,y); q.rotate(r); limb(q,[[-4.6,0],[4.6,0]],[4.6,4.6],SKIN); },{shade:.26});
  const board=(x,y,w,ht,r,c1=WOOD,c2=WOOD2)=>{ const g=c.createLinearGradient(0,y,0,y+ht); g.addColorStop(0,c1); g.addColorStop(1,c2); c.fillStyle=g; c.beginPath(); c.roundRect(x,y,w,ht,r); c.fill(); };

  c.save();
  const flip=["raiseSide","turnOut","wrist","hand"].includes(id)?side==="left":side!=="left"; // side views face left for the right arm
  if(flip&&id!=="bladeSqueeze"&&id!=="custom"&&id!=="bust"){ c.translate(200,0); c.scale(-1,1); }
  const standSide=()=>{ shadow(103,198,52); lit(c,k,q=>{ limb(q,[[97,124],[93,160],[90,189]],[9.4,7,4.8],"#3D6156"); limb(q,[[90,195],[99,197]],[4,3.2],SHOE); },{light:.16});
    lit(c,k,q=>{ limb(q,[[102,124],[105,160],[101,189]],[10.6,7.8,5.2],PANTS); limb(q,[[100.5,194.6],[112,197]],[4.6,3.4],SHOE); limb(q,[[101,60],[104,46]],[6,5.6],SKIN); bez(q,SHIRT,"M96 57C87 62 84 78 87 96C88 106 86 116 86 127C90 131 110 131 114 127C114 114 113 107 114.6 97C117.6 82 115 64 106 57C103 55.4 99 55.4 96 57Z"); head(q,105,33,0,1); }); };

  if(id==="raiseSide"){
    shadow(101,198,50); const a=8+(amp-8)*p;
    lit(c,k,q=>{ for(const s of [-1,1]){ limb(q,[[100+9*s,124],[100+11.4*s,160],[100+13*s,189]],[10,7.4,5],PANTS); limb(q,[[100+13.4*s,194],[100+17*s,196.6]],[4.4,3.8],SHOE); }
      limb(q,[[100,60],[100,46]],[6,5.6],SKIN); limb(q,[[79,68],[71.6,95],[72.6,119]],[6.6,5.4,4.4],SKIN); limb(q,[[72.7,120],[73.2,126]],[4.6,4],SKIN); limb(q,[[79,68],[74.4,85]],[7.6,6.8],SHIRT);
      bez(q,SHIRT,"M91 56C83 58.4 74 60 72.6 70C73 80 80.6 88 82.4 102C83 112 81.6 119 81.4 127C88 131 112 131 118.6 127C118.4 119 117 112 117.6 102C119.4 88 127 80 127.4 70C126 60 117 58.4 109 56C104 59 96 59 91 56Z"); head(q,100,33); });
    ray(120,68,78,(limit??0)-WARN_BEFORE); path(120,68,71,8,amp);
    const w=go(120,68,58,a); arm([[120,68],go(120,68,30,a),w]);
    if(helped){ const v=go(120,68,48,a), x=v[0]+2, y=v[1]+6; const g=c.createLinearGradient(x,y,x+24,y+34); g.addColorStop(0,FAR); g.addColorStop(1,"rgba(165,184,175,0)"); lit(c,k,q=>limb(q,[[x,y],[x+22,y+32]],[4.6,6.6],g),{light:.22,shade:.2}); grip(x,y-1,rad(-12)); } // someone else, or something, carries the weight
  }else if(id==="raiseFront"){
    const a=6+(amp-6)*p, w=go(100,76,58,a);
    if(helped){ const e=joint([94,78],w,34,34,1); other([[94,78],e,w]); }
    standSide(); ray(100,76,80,(limit??0)-WARN_BEFORE); path(100,76,71,6,amp); arm([[100,76],go(100,76,30,a),w]);
    if(helped) grip(w[0],w[1]+5,rad(90-a));
  }else if(id==="elbowBend"){
    standSide(); const a=10+(amp-10)*p; ray(100,106,52,(limit??0)-WARN_BEFORE); path(100,106,43,10,amp); const w=go(100,106,30,a); arm([[100,76],[100,106],w]);
    if(helped) grip(w[0],w[1]+5,rad(90-a));
  }else if(id==="raiseLying"){
    shadow(100,200,92,5,.2); board(24,176,7,22,3,WOOD2,"#A68B62"); board(170,176,7,22,3,WOOD2,"#A68B62"); board(8,166,184,12,6); board(12,160,176,9,4.5,"#B9CAC1",SEAT);
    lit(c,k,q=>{ q.fillStyle="#E9EFEB"; q.beginPath(); q.roundRect(14,152,36,10,5); q.fill(); },{shade:.2});
    const a=4+(amp-4)*p, q=(len,t)=>[58+len*Math.cos(rad(t)),142-len*Math.sin(rad(t))], w=q(58,a), up=t=>-rad(t);
    if(helped) other([[62,144],joint([62,144],w,34,34,-1),w]);
    lit(c,k,z=>{ limb(z,[[112,150],[150,153],[182,155]],[10,7.4,5],PANTS); limb(z,[[186,154],[187.4,145]],[4.4,3.6],SHOE); limb(z,[[40,149],[52,149]],[5.6,6],SKIN); limb(z,[[58,149],[84,148.6],[111,150]],[12.4,12.6,10.8],SHIRT); head(z,28,146,-Math.PI/2+.12,1); });
    stopAt(58,142,14,80,(limit??0)-WARN_BEFORE,up); path(58,142,71,4,amp,up); arm([[58,142],q(30,a),w]); if(helped) grip(w[0]+4,w[1]+1,-rad(a));
  }else if(id==="tableSlide"){
    const t=p*(limit==null?.6:clamp((limit-WARN_BEFORE-20)/70,.1,1)), lean=5+22*t, sh=go(70,134,-56,-lean), hd=go(70,134,-88,-lean-3);
    shadow(76,199,46); shadow(168,199,30,4,.18); board(175,130,6,68,3,WOOD2,"#A68B62"); board(41,146,6,52,3,"#8DA29A","#768C83"); board(84,146,6,52,3,"#8DA29A","#768C83"); board(36,144,54,8,4,"#B4C5BC",SEAT);
    const h=[124+34*t,121]; if(helped) other([[sh[0]-4,sh[1]+4],joint(sh,[h[0]+4,h[1]-4],33,35,1),[h[0]+2,h[1]-3]]);
    lit(c,k,q=>{ limb(q,[[70,134],[106,140],[107,189]],[11,8.4,5.2],PANTS); limb(q,[[107,194.6],[118,197]],[4.6,3.4],SHOE); const n=go(70,134,-64,-lean-2); limb(q,[[sh[0],sh[1]-2],n,[hd[0]-1,hd[1]+8]],[6.4,5.8,5.4],SKIN); const mid=go(70,134,-28,-lean); limb(q,[[70,131],mid,[sh[0]-1,sh[1]+3]],[13.2,12.8,11.6],SHIRT); head(q,hd[0],hd[1],rad(lean*.7),1); });
    board(101,125,92,8,4); c.fillStyle="#F6FAF7"; c.beginPath(); c.roundRect(h[0]-9,h[1]+1.4,26,3.4,1.7); c.fill();
    arm([sh,joint(sh,h,33,35,1),h]);
  }else if(id==="wallSlide"){
    const g=c.createLinearGradient(158,0,182,0); g.addColorStop(0,"#C6D5CC"); g.addColorStop(1,"rgba(198,213,204,0)"); c.fillStyle=g; c.fillRect(158,10,26,188); c.fillStyle="#9DB2A8"; c.fillRect(156.6,10,2.6,188);
    standSide(); const h=[150,112-(limit==null?26:clamp((limit-WARN_BEFORE-40)*.8,4,56))*p]; arm([[100,76],joint([100,76],h,34,34,1),h],{hand:false}); lit(c,k,q=>limb(q,[[h[0]+1,h[1]+2],[h[0]+2,h[1]-7]],[4.6,3.6],ARM));
  }else if(id==="pendulum"){
    shadow(70,199,48); shadow(176,199,24,4,.18); board(179,128,6,70,3,WOOD2,"#A68B62");
    lit(c,k,q=>{ limb(q,[[62,114],[59,156],[54,189]],[9.6,7.2,4.8],"#3D6156"); limb(q,[[54,194.6],[65,197]],[4,3.2],SHOE); },{light:.16});
    other([[110,86],[131,104],[151,117]]); board(144,120,52,8,4);
    lit(c,k,q=>{ limb(q,[[62,114],[71,156],[75,189]],[11,8,5.2],PANTS); limb(q,[[75,194.6],[87,197]],[4.6,3.4],SHOE); limb(q,[[111,80],[122,74]],[6,5.6],SKIN); limb(q,[[64,109],[84,95],[106,84]],[12.6,13,11.8],SHIRT); head(q,133,68,rad(58),1); });
    path(104,90,71,-amp,amp); const a=amp*(2*p-1); arm([[104,90],go(104,90,30,a),go(104,90,58,a)]);
  }else if(id==="turnOut"){
    // seen from above, facing up the screen
    shadow(100,130,74,26,.16); lit(c,k,q=>{ limb(q,[[62,122],[57,99],[78,83]],[7,5.8,4.6],SKIN); limb(q,[[62,122],[58.6,108]],[8,7.2],SHIRT); limb(q,[[66,121],[100,123],[134,121]],[14.4,17.4,14.4],SHIRT); });
    const up=a=>rad(a-90), a=180-amp*p; stopAt(140,122,14,78,(limit??0)-WARN_BEFORE,up); path(140,122,69,0,amp,up);
    arm([[140,122],go(140,122,28,a),go(140,122,56,a)],{r:[7.6,6,4.8]});
    lit(c,k,q=>{ q.fillStyle=SKIN; q.beginPath(); q.ellipse(100,109,11,13,0,0,7); q.fill(); disc(q,100,95.6,2.6); q.fillStyle=HAIR; q.beginPath(); q.ellipse(100,113.4,13,14.2,0,0,7); q.fill(); });
    c.save(); if(flip){ c.translate(200,0); c.scale(-1,1); } c.fillStyle="#3E564E"; c.font="700 13px Atkinson, sans-serif"; c.textAlign="center"; if(cv.width>200) c.fillText("Seen from above",100,186); c.restore();
  }else if(id==="hand"){
    c.translate(100,112); shadow(0,88,42,8,.16); lit(c,k,q=>{ limb(q,[[0,54],[0,90]],[15,18],SKIN); limb(q,[[0,78],[0,92]],[19.6,21],SHIRT); });
    lit(c,k,q=>{ [-24,-8,8,24].forEach((x,i)=>{ const n=[44,56,54,42][i]*(1-.72*p), y=[2,-3,-3,2][i]; limb(q,[[x*.96,y+6],[x*(1+.13*(1-p)),y-n*.5],[x*(1+.25*(1-p)),y-n]],[8,7.2,6],ARM); }); q.fillStyle=ARM; q.beginPath(); q.roundRect(-32,-8,64,62,24); q.fill(); limb(q,[[-24,36],[-30-12*(1-p),24+4*p],[-28-26*(1-p)+14*p,12+10*p]],[9,8,6.4],ARM); },{glow:"rgba(240,162,30,.42)",light:.5,shade:.24});
  }else if(id==="wrist"){
    shadow(70,199,60,4,.18); board(26,140,7,58,3,WOOD2,"#A68B62"); board(8,136,116,9,4.5); const a=90-34*(2*p-1), w=go(118,122,34,a);
    path(118,122,69,56,124); lit(c,k,q=>{ limb(q,[[24,121],[72,122],[112,122]],[13.6,12,9],SKIN); limb(q,[[16,121],[50,121.6]],[15,14.2],SHIRT); });
    lit(c,k,q=>{ limb(q,[[116,122],go(118,122,22,a),w,go(118,122,57,a)],[9.4,10.6,8,5.4],ARM); const th=go(118,122,30,a+42); limb(q,[go(118,122,12,a+20),th],[5.6,4.2],ARM); },{glow:"rgba(240,162,30,.42)",light:.5,shade:.24});
  }else if(id==="bladeSqueeze"){
    const d=8*p; lit(c,k,q=>{ limb(q,[[100,66],[100,46]],[9.6,8.4],SKIN); for(const s of [-1,1]){ limb(q,[[100+(43-d*.4)*s,82],[100+(56-d)*s,120],[100+(53-d)*s,158]],[11.6,9.4,7.6],SKIN); limb(q,[[100+(43-d*.4)*s,82],[100+(51-d*.8)*s,108]],[13,11.8],SHIRT); }
      bez(q,SHIRT,"M86 60C70 64 48 66 45 84C46 104 62 122 64 146C65 160 63 176 62 196L138 196C137 176 135 160 136 146C138 122 154 104 155 84C152 66 130 64 114 60C106 65 94 65 86 60Z"); q.save(); q.translate(100,32); q.scale(1.32,1.32); head(q,0,0,0,-1); q.restore(); });
    L([[100,84],[100,172]],1.6,"rgba(11,31,26,.2)");
    lit(c,k,q=>{ for(const s of [-1,1]){ q.save(); q.translate(100+s*(27-d),102); q.scale(s,1); q.rotate(-.05*p); q.globalAlpha=.94; bez(q,ARM,"M-9 -24C-4 -29 12 -28 15 -22C16 -14 6 8 1 24C-1 29 -6 28 -7.6 23C-10 8 -12 -10 -9 -24Z"); q.restore(); } },{glow:"rgba(240,162,30,.34)",light:.44,shade:.22});
  }else if(id==="bust"){
    // which shoulder: left is on the left, so it matches the button's own side
    const s=side==="left"?-1:1, on=.5+.5*p; lit(c,k,q=>{ limb(q,[[100,92],[100,70]],[13,11.6],SKIN); bez(q,SHIRT,"M82 88C62 95 38 96 30 122C25 146 24 176 22 210L178 210C176 176 175 146 170 122C162 96 138 95 118 88C108 97 92 97 82 88Z"); q.save(); q.translate(100,46); q.scale(1.95,1.95); head(q,0,0,0,-1); q.restore(); });
    const x=100+s*58, g=c.createRadialGradient(x,118,0,x,118,44); g.addColorStop(0,`rgba(255,196,84,${.95*on})`); g.addColorStop(.35,`rgba(240,162,30,${.6*on})`); g.addColorStop(1,"rgba(240,162,30,0)"); c.fillStyle=g; disc(c,x,118,44); c.fillStyle="#FFF3D8"; disc(c,x,118,6); c.strokeStyle="#FFF3D8"; c.lineWidth=2.4; c.beginPath(); c.arc(x,118,13+3*p,0,7); c.stroke();
  }else{
    // a clipboard: follow the therapist's own sheet
    shadow(100,196,58,6,.2); lit(c,k,q=>{ q.fillStyle=WOOD; q.beginPath(); q.roundRect(48,30,104,160,12); q.fill(); },{light:.5}); c.fillStyle="#FFFFFF"; c.beginPath(); c.roundRect(58,46,84,134,6); c.fill(); lit(c,k,q=>{ q.fillStyle="#6F877D"; q.beginPath(); q.roundRect(78,22,44,18,7); q.fill(); });
    for(let i=0;i<4;i++){ const on=i===Math.floor(p*3.99), y=70+i*28; c.fillStyle=on?ARM:"#D5E0DA"; c.beginPath(); c.roundRect(68,y-6,12,12,4); c.fill(); L([[90,y],[130-(i%2)*14,y]],5,on?ARM:"#D5E0DA"); }
  }
  c.restore();
}
/* Every <canvas data-motion> on the page moves. Ones scrolled out of sight, or behind a running session, wait.
   On a weak device the pictures are drawn smaller and less often, so the page itself stays quick. */
let last=0, cost=0, small=false; const session=document.getElementById("session");
function turn(now){
  requestAnimationFrame(turn); if(document.hidden||now-last<clamp(cost*3,30,160)) return; last=now; const began=performance.now(); const p=cycle(now), busy=session&&!session.hidden;
  document.querySelectorAll("canvas[data-motion]").forEach(cv=>{ if(busy!==!!cv.closest("#session")) return; const r=cv.getBoundingClientRect(); if(!r.width||cv.drawn&&(r.bottom<-40||r.top>innerHeight+40)) return; cv.drawn=true; if(small&&!cv.small){ cv.small=true; cv.width=Math.round(cv.width*.55); cv.height=Math.round(cv.height*.55); } figure(cv,cv.dataset.motion,cv.dataset.side,p,{limit:cv.dataset.limit?+cv.dataset.limit:null,type:cv.dataset.type}); });
  cost+=(performance.now()-began-cost)*.2; if(cost>18) small=true;
}
if(typeof requestAnimationFrame==="function") requestAnimationFrame(turn);
