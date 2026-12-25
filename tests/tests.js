/* Checks of the safety rules, with made-up body points. Open tests/tests.html through a local web server. */
import * as L from "../js/logic.js";
const out=[]; let group="";
const ok=(name,cond,info="")=>out.push({group,name,pass:!!cond,info:cond?"":String(info)});
const near=(a,b,t)=>Math.abs(a-b)<=t;

/* A made-up person, in picture units. a = true angle of the arm on `side`. view: front or side. */
export function person({view="front",side="right",a=5,turn=0,away=0,lean=0,wrong=false,elbow=null,elAway=4,toward=0,roll=0}={}){
  const o=side==="right"?"left":"right", W=960,H=720, T=200, sgn=side==="right"?-1:1, vis=away?.2:.95;
  const pt=(x,y,z=0,v=.95)=>{ const r=L.rad(roll),X=x-480,Y=y-360; return {x:(480+X*Math.cos(r)-Y*Math.sin(r))/W,y:(360+X*Math.sin(r)+Y*Math.cos(r))/H,z,visibility:v}; };
  const lm=[...Array(33)].map(()=>pt(480,300)), set=(i,p)=>lm[i]=p, idx=s=>s==="left"?0:1;
  const up=.8*T*(1-toward), fore=.65*T;
  if(view==="front"){
    const sx=s=>480+(s==="left"?1:-1)*70, hipx=s=>480+(s==="left"?1:-1)*45, shift=Math.sin(L.rad(lean))*T;
    for(const s of ["left","right"]){ set(11+idx(s),pt(sx(s)+shift,260)); set(23+idx(s),pt(hipx(s),460)); set(7+idx(s),pt(480+(s==="left"?1:-1)*22+shift,190)); set(13+idx(s),pt(sx(s)+shift,260+up)); set(15+idx(s),pt(sx(s)+shift,260+up+fore)); }
    set(0,pt(480+shift,200));
    const S={x:sx(side)+shift,y:260};
    if(elbow==null){ const E={x:S.x+sgn*up*Math.sin(L.rad(a)),y:S.y+up*Math.cos(L.rad(a))}; set(13+idx(side),pt(E.x,E.y,0,vis)); set(15+idx(side),pt(E.x+sgn*fore*Math.sin(L.rad(a)),E.y+fore*Math.cos(L.rad(a)),0,vis)); }
    else{ const E={x:S.x+sgn*up*Math.sin(L.rad(elAway)),y:S.y+up*Math.cos(L.rad(elAway))}; set(13+idx(side),pt(E.x,E.y,0,vis)); set(15+idx(side),pt(E.x+sgn*fore*Math.sin(L.rad(elbow)),E.y,0,vis)); }
  }else{
    const f=side==="right"?1:-1, z=wrong?.3:-.3; // facing the picture's right when the right side is nearest
    for(const s of ["left","right"]){ const q=s===side?z:-z; set(11+idx(s),pt(480+(s===side?4:-4),260,q)); set(23+idx(s),pt(480,460,q)); set(7+idx(s),pt(484,190,q)); set(13+idx(s),pt(480,260+up,q)); set(15+idx(s),pt(480,260+up+fore,q)); }
    set(0,pt(480+f*40,200)); const S={x:484,y:260}, E={x:S.x+f*up*Math.sin(L.rad(a)),y:S.y+up*Math.cos(L.rad(a))}; set(13+idx(side),pt(E.x,E.y,z,vis)); set(15+idx(side),pt(E.x+f*fore*Math.sin(L.rad(a+turn)),E.y+fore*Math.cos(L.rad(a+turn)),z,vis));
  }
  return {lm,W,H};
}
const m=id=>L.MOTIONS.find(x=>x.id===id);

export async function runTests(toPose){
  const pose=o=>{ const p=person(o); return toPose(p.lm,p.W,p.H); };
  const settle=(motion,side,o)=>{ const r=new L.AngleReader(m(motion),side); let x; for(let i=0;i<12;i++) x=r.read(pose({side,...o})); return x; };

  group="Reading angles";
  for(const side of ["right","left"]) for(const a of [10,45,90,120]){
    let r=settle("raiseSide",side,{view:"front",a}); ok(`${side} arm to the side at ${a}°`,r.ok&&near(r.a,a,1),JSON.stringify(r));
    r=settle("raiseFront",side,{view:"side",a}); ok(`${side} arm to the front at ${a}°`,r.ok&&near(r.a,a,3),JSON.stringify(r)); }
  let r=settle("raiseLying","right",{view:"side",a:60,roll:90}); ok("lying down reads the same",r.ok&&near(r.a,60,3),JSON.stringify(r));
  r=settle("raiseFront","right",{view:"side",a:50,roll:12}); ok("a tilted phone reads the same",r.ok&&near(r.a,50,3),JSON.stringify(r));
  for(const e of [0,20,40]) for(const side of ["right","left"]){ r=settle("turnOut",side,{elbow:e}); ok(`${side} forearm turned out ${e}° is not read low`,r.ok&&r.a>=e-1&&r.a<=e+8,JSON.stringify(r)); }
  r=settle("elbowBend","right",{view:"side",a:0,turn:70}); ok("elbow bend 70°",r.ok&&near(r.a,70,1),JSON.stringify(r));

  group="Refusing to guess";
  ok("nobody in view",L.MOTIONS.filter(x=>x.camera).every(x=>new L.AngleReader(x,"right").read(null).why==="nobody"));
  ok("front raise seen from the front is refused",settle("raiseFront","right",{view:"front",a:40}).why==="sideOn");
  ok("side raise seen from the side is refused",settle("raiseSide","right",{view:"side",a:40}).why==="faceMe");
  ok("wrong side toward the camera is refused",settle("raiseFront","right",{view:"side",a:40,wrong:true}).why==="otherSide");
  ok("hidden arm is refused",settle("raiseSide","right",{a:40,away:1}).why==="hidden");
  { const x=new L.AngleReader(m("raiseSide"),"right"); for(let i=0;i<12;i++) x.read(pose({a:10})); ok("arm pointing at the camera is refused",x.read(pose({a:10,toward:.55})).why==="towardMe"); }

  /* runs a movement through the same chain the app uses */
  const drive=(path,{limit=null,go=10,fps=20,noise=0,glitch=0}={})=>{ const s=new L.Smoother(), g=new L.LimitGuard(limit), c=new L.RepCounter({go}), log=[]; let t=0,k=0;
    for(const [to,ms] of path){ const from=drive.a??0; for(let e=0;e<ms;e+=1000/fps){ t+=1000/fps; k++; const x=from+(to-from)*(.5-.5*Math.cos(Math.PI*Math.min(1,e/ms))); let raw=x+noise*Math.sin(k*7.3); if(glitch&&k%25===0) raw+=glitch; s.update(raw,t); const ev=g.update(s.a,s.v,t); if(ev) log.push({ev,at:Math.round(x),t}); if(c.update(s.a)==="rep") log.push({ev:"rep",t}); } drive.a=to; }
    drive.a=undefined; return {log,guard:g,count:c}; };
  const reps=(peak,n,ms=1500)=>[[5,400],...Array.from({length:n},()=>[[peak,ms],[peak,300],[5,ms],[5,500]]).flat()];

  group="Counting";
  for(const p of [20,40,90,150]) ok(`10 repeats to ${p}° count as 10`,drive(reps(p,10)).count.reps===10,drive(reps(p,10)).count.reps);
  ok("small and big repeats count the same",drive([...reps(20,3),...reps(90,3),...reps(30,3)]).count.reps===9);
  ok("noise at rest counts nothing",drive([[5,20000]],{noise:3}).count.reps===0);
  ok("noisy repeats still count right",drive(reps(60,8),{noise:3}).count.reps===8,drive(reps(60,8),{noise:3}).count.reps);
  ok("counts right at 8 pictures a second",drive(reps(60,8,1800),{fps:8}).count.reps===8);
  { const path=[[0,200]]; for(let i=0;i<10;i++) path.push([14,700],[-14,1400],[0,700]); const n=drive(path,{go:6}).count.reps; ok("10 pendulum swings count as 10",n===10,n); }

  group="Limit warnings";
  { const d=drive(reps(60,5),{limit:90}); ok("no warning well under the limit",!d.log.some(x=>x.ev!=="rep"),JSON.stringify(d.log)); }
  { const d=drive(reps(85,3),{limit:90}), first=d.log.find(x=>x.ev==="near"); ok("warns before the limit, every time",d.guard.nears===3&&d.guard.overs===0&&first.at<=76,JSON.stringify(d.log)); }
  for(const ms of [800,1500,3000]){ const d=drive(reps(120,1,ms),{limit:90}), n=d.log.find(x=>x.ev==="near"), o=d.log.find(x=>x.ev==="over"); ok(`moving ${ms===800?"fast":ms===1500?"normally":"slowly"}: early warning comes first`,n&&o&&n.t<o.t&&n.at<=80,JSON.stringify(d.log)); }
  ok("passing the limit twice ends it",drive(reps(100,2),{limit:90}).log.some(x=>x.ev==="halt"));
  ok("staying past the limit ends it",drive([[5,300],[100,1500],[100,5000]],{limit:90}).log.some(x=>x.ev==="halt"));
  ok("one bad camera frame is ignored",!drive([[30,1000],[30,8000]],{limit:60,glitch:80}).log.length);
  ok("swinging backward counts against the limit too",drive([[0,200],[-40,900]],{limit:30,go:6}).log.some(x=>x.ev==="over"));
  ok("limit too small for the camera",!L.canWatch(20,5,10)&&!L.canWatch(15,0,10)&&L.canWatch(90,8,10)&&L.canWatch(null,8,10));

  group="Locks";
  const T="2030-03-10", good=()=>({by:"therapist",who:"",date:"2030-03-01",arm:"right",type:"passive",limit:"90",noLimit:false,noCam:false,reps:"10",sets:"2",perDay:"3",days:[0,1,2,3,4,5,6],notes:""}), bad=(c,x=m("raiseFront"),s="")=>L.planProblems({...good(),...c},x,T,s).length>0;
  ok("a new install has no exercises",L.fresh().exercises.length===0&&L.fresh().sling.on===true);
  ok("every box starts blank",Object.values(L.blankPlan()).every(v=>v===""||v===false||(Array.isArray(v)&&!v.length)));
  ok("a blank plan is locked",!L.isUnlocked({motion:"raiseFront",locked:false,plan:L.blankPlan()},T,""));
  ok("a full plan opens",L.isUnlocked({motion:"raiseFront",locked:false,plan:good()},T,""));
  ok("a locked one stays locked",!L.isUnlocked({motion:"raiseFront",locked:true,plan:good()},T,""));
  for(const [k,v] of [["by",""],["date",""],["date","2030-03-11"],["date","soon"],["arm",""],["type",""],["limit",""],["limit","0"],["limit","200"],["limit","9o"],["limit","-5"],["reps",""],["reps","0"],["sets",""],["perDay",""],["days",[]]]) ok(`${k} = ${JSON.stringify(v)} is refused`,bad({[k]:v}));
  ok("limit and no-limit together are refused",bad({noLimit:true})); ok("no limit must be ticked, then it opens",!bad({limit:"",noLimit:true})); ok("clearance before surgery is refused",bad({},m("raiseFront"),"2030-03-05"));
  ok("a changed limit is noticed",L.planChanged(good(),{...good(),limit:"100"})&&!L.planChanged(good(),{...good(),date:"2030-03-09"}));

  group="Pain";
  ok("sharp stops",L.painStop({n:1,feel:"sharp"})); ok("clearly worse stops",L.painStop({n:3,feel:"worse"})); ok("up 2 during stops",L.painStop({n:5,feel:"usual",before:3})); ok("up 1 does not",!L.painStop({n:4,feel:"usual",before:3}));
  ok("2 above usual stops",L.painStop({n:5,feel:"usual",usual:3})); ok("steady pain does not",!L.painStop({n:3,feel:"usual",usual:3,before:3})); ok("zero is a real answer",L.painStop({n:2,feel:"usual",before:0}));
  const ses=(n,did=1)=>({at:1,results:did?[{}]:[],pain:{before:{n}}}); ok("usual needs 3 answers",L.usualPain([ses(2),ses(2)])===null&&L.usualPain([ses(0),ses(2),ses(4)])===2);
  ok("a run of bad days doesn't raise usual",L.usualPain([ses(2),ses(2),ses(2),...Array(9).fill(ses(8,0))])===2);

  group="Due today";
  { const now=new Date(2030,2,10,15).getTime(), ex={id:"x",plan:{...good(),perDay:"2",days:[0]}}, s=t=>({at:t,results:[{ex:"x",sets:[{reps:3}]}]});
    ok("due until the number is done",L.dueToday(ex,[],now).due&&L.dueToday(ex,[s(now)],now).due&&!L.dueToday(ex,[s(now),s(now)],now).due); ok("yesterday doesn't count",L.dueToday(ex,[s(now-864e5)],now).done===0); ok("not due on other days",!L.dueToday({...ex,plan:{...ex.plan,days:[1]}},[],now).due); }

  group="Swings";
  for(const [name,f] of [["forward only",x=>12*Math.max(0,Math.sin(x))],["backward only",x=>-12*Math.max(0,Math.sin(x))],["both ways",x=>12*Math.sin(x)],["both ways, starting back",x=>-12*Math.sin(x)]]){
    const c=new L.RepCounter({go:6,swing:true}), at=[]; for(let x=0;x<=3*2*Math.PI;x+=.05) if(c.update(f(x))==="rep") at.push(x/2/Math.PI);
    ok(`three swings ${name} count as three, none late`,c.reps===3&&at.every((t,i)=>t<=i+1),JSON.stringify(at)); }

  group="Slow camera";
  { const run=(fps,ms,g=new L.PaceGuard(),t0=0)=>{ let last=null; for(let t=t0;t<=t0+ms;t+=1000/fps) last=g.update(true,t)||last; return last; };
    ok("a steady 10 pictures a second is fine",run(10,20000)===null); ok("3 a second stops the watching",run(3,20000)==="stop"); ok("a frozen camera stops the watching",(()=>{ const g=new L.PaceGuard(); let x=null; for(let t=0;t<7000;t+=60) x=g.update(false,t)||x; return x; })()==="stop");
    ok("one hiccup only warns",(()=>{ const g=new L.PaceGuard(), seen=[]; for(let t=0;t<20000;t+=100){ if(t>6000&&t<10000) continue; const x=g.update(true,t); if(x) seen.push(x); } return seen.length===1&&seen[0]==="warn"; })()); }

  ok("turning the camera off or on needs a new clearance",L.planChanged({...good()},{...good(),noCam:true})&&L.blankPlan().noCam===false);

  group="After an appointment";
  { const now=new Date(2030,2,10,15).getTime(), a=(date,time="",asked)=>({date,time,asked});
    ok("asks once it has passed",L.pastAppts([a("2030-03-09"),a("2030-03-10","14:00")],now).length===2); ok("not before it, and not twice",L.pastAppts([a("2030-03-10","16:00"),a("2030-03-10"),a("2030-03-09","",true)],now).length===0); }

  group="Voice words";
  ok("stop is easier to trigger than go",L.heard("stop",.82,false)&&!L.heard("go",.82,false)); { const g=new L.WordGate(); ok("one stray go does nothing",g.push("go",.99,0,false)===null); ok("go heard twice in a row counts",g.push("go",.99,300,false)==="go"); ok("a stop right after a go counts",g.push("stop",.9,600,false)==="stop"); ok("the same word isn't counted twice",g.push("stop",.99,900,false)===null); }
  ok("the app's own voice can't start anything",!L.heard("go",.999,true)); ok("other words do nothing",!L.heard("yes",1,false)&&!L.heard("up",1,false));

  group="Backup";
  { const d=L.fresh(); d.setup.side="left"; d.exercises.push({id:"raiseFront",motion:"raiseFront",name:"",locked:false,plan:good()}); d.sessions.push({at:5,mins:3,results:[{ex:"raiseFront",name:"n",sets:[{reps:3,peaks:[40],nears:0,overs:0,camera:true}]}],pain:{before:{n:1,feel:"usual"},after:null,during:null}}); d.hold={at:9,why:"w"};
    ok("comes back the same",JSON.stringify(L.merge(JSON.parse(JSON.stringify(d))))===JSON.stringify(d)); ok("rubbish is survived",[null,5,"x",[],{sessions:[1,null,{at:"x"}],exercises:[{}],setup:7,sling:{on:"no"}}].every(x=>L.merge(x).sling.on===true&&!L.merge(x).exercises.length&&!L.merge(x).sessions.length));
    ok("wrong files are refused",!L.looksLikeBackup({v:1,profile:{},sessions:[]})&&!L.looksLikeBackup(null)&&L.looksLikeBackup(d)); ok("missing lock means locked",L.merge({exercises:[{id:"raiseFront",motion:"raiseFront",plan:good()}]}).exercises[0].locked===true); }

  group="Open twice at once";
  { const at=n=>({at:n,results:[]}), base={setup:{name:"",text:1},sessions:[at(1),at(2)],notes:[{id:"a",at:1,text:"x"},{id:"b",at:2,text:"y"}],meds:[{id:"m",name:"One",note:"",times:["08:00"]}],hold:null}, copy=()=>structuredClone(base);
    let m=copy(), t=copy(), first=m.sessions[0]; t.sessions.push(at(4)); m.sessions.push(at(5)); L.blend(base,m,t); ok("sessions from both copies, in order",m.sessions.map(x=>x.at).join()==="1,2,4,5",JSON.stringify(m.sessions)); ok("records in use stay the same objects",m.sessions[0]===first);
    m=copy(); t=copy(); t.notes.shift(); m.notes.pop(); L.blend(base,m,t); ok("deleted in either copy stays deleted",m.notes.length===0,JSON.stringify(m.notes));
    m=copy(); t=copy(); t.notes.shift(); m.notes[0].text="changed"; L.blend(base,m,t); ok("deleted there but changed here is kept",m.notes.length===2);
    m=copy(); t=copy(); t.setup.name="There"; m.setup.text=2; t.meds[0].name="New"; m.meds[0].times=["09:00"]; L.blend(base,m,t); ok("settings and edits from both",m.setup.name==="There"&&m.setup.text===2&&m.meds[0].name==="New"&&m.meds[0].times.join()==="09:00",JSON.stringify(m));
    m=copy(); t=copy(); t.hold={at:9,why:"Sharp pain"}; L.blend(base,m,t); ok("a stop made in the other copy holds here too",m.hold?.why==="Sharp pain");
    m=copy(); t=copy(); t.setup.name="There"; m.setup.name="Here"; L.blend(base,m,t); ok("both changed the same thing: this copy's own stays",m.setup.name==="Here"); m=copy(); L.blend(base,m,copy()); ok("nothing new changes nothing",JSON.stringify(m)===JSON.stringify(base)); }

  group="Words the app says";
  { const src=(await Promise.all(["session","app","setup","progress","extras","limits"].map(f=>fetch(`../js/${f}.js`).then(r=>r.text())))).join("\n"), push=/\b(a little (more|further|higher)|push (it|through|yourself)|go (further|higher|deeper)|try harder|one more set|keep going|new record|personal best|best yet|streak|faster[.!]|higher[.!]|don't give up|no pain,? no gain)\b/i; const hit=src.match(push); ok("nothing pushes anyone to do more",!hit,hit&&hit[0]); }
  return out;
}
