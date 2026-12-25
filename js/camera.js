/* Camera and body tracking. Each video frame is looked at in this browser and then dropped.
   There is no recording code in this app, and the page's security policy blocks sending data to any other site. */
import {deg, dist, median} from "./logic.js";
const DIR=new URL("vendor/pose/",document.baseURI).href;

let tracker=null, make=null, on="", tried=false, took=[];
export async function loadTracker(){
  if(tracker) return tracker;
  const v=await import(DIR+"vision_bundle.mjs"), files=await v.FilesetResolver.forVisionTasks(DIR.replace(/\/$/,""));
  make=delegate=>v.PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:DIR+"pose_landmarker_full.task",delegate},runningMode:"VIDEO",numPoses:1});
  try{ tracker=await make("GPU"); on="GPU"; }catch{ tracker=await make("CPU"); on="CPU"; tried=true; }
  return tracker;
}
/* On some phones the graphics chip is the slow way. If so, try the main processor once and keep it. */
function tune(ms){
  took.push(ms); if(took.length<24||tried) return; tried=true;
  if(on==="GPU"&&median(took.slice(8))>160) make("CPU").then(t=>{ const old=tracker; tracker=t; on="CPU"; old.close(); },()=>{});
}
/* The tracker works on a small picture anyway, and shrinking first is many times faster. */
const small=document.createElement("canvas"), pen=small.getContext("2d");
export function detect(src,W,H,now){
  const k=Math.min(1,480/Math.max(W,H)), w=Math.round(W*k), h=Math.round(H*k); if(small.width!==w||small.height!==h){ small.width=w; small.height=h; }
  pen.drawImage(src,0,0,w,h); const t=performance.now(), lm=tracker.detectForVideo(small,now).landmarks[0]; tune(performance.now()-t);
  return lm ? toPose(lm,W,H) : null;
}
export const video = () => document.getElementById("cam");
let stream=null, lastV=-1;
export const cameraOn = () => !!stream;
export async function openCamera(){
  if(stream) return;
  if(!navigator.mediaDevices?.getUserMedia) throw new Error("nocamera");
  stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:960},height:{ideal:720},facingMode:"user"},audio:false});
  video().srcObject=stream; await video().play();
}
export function closeCamera(){ stream?.getTracks().forEach(t=>t.stop()); stream=null; video().srcObject=null; lastV=-1; }

/* The video's clock keeps running when a camera freezes, so the picture itself is checked too. A live one is never exactly the same twice. */
const dots=document.createElement("canvas"); dots.width=48; dots.height=36; const eye=dots.getContext("2d",{willReadFrequently:true}); eye.imageSmoothingEnabled=false;
let print=0, checkedAt=-1e9, movedAt=-1e9;
function moving(v,now){
  if(now-checkedAt>=150){ checkedAt=now; eye.drawImage(v,0,0,48,36); const d=eye.getImageData(0,0,48,36).data; let n=0; for(let i=0;i<d.length;i++) n=(n*31+d[i])|0; if(n!==print){ print=n; movedAt=now; } }
  return now-movedAt<700;
}

/* Returns undefined when there is no new frame, null when nobody is in view, otherwise the body points. */
export function look(now){
  const v=video(); if(!tracker||!stream||v.readyState<2||v.currentTime===lastV) return undefined;
  lastV=v.currentTime; if(!moving(v,now)) return undefined; return detect(v,v.videoWidth,v.videoHeight,now);
}
export function toPose(lm,W,H){
  const g=i=>({x:lm[i].x*W, y:lm[i].y*H, z:lm[i].z, ok:(lm[i].visibility??1)>.5&&lm[i].x>-.02&&lm[i].x<1.02&&lm[i].y>-.02&&lm[i].y<1.02});
  const side=(o,out)=>({out,ear:g(7+o),sh:g(11+o),el:g(13+o),wr:g(15+o),hip:g(23+o)});
  const left=side(0,1), right=side(1,-1), mid=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
  const ms=mid(left.sh,right.sh), mh=mid(left.hip,right.hip);
  return {left,right,nose:g(0),ms,mh,T:dist(ms,mh)||1,lean:deg(Math.atan2(ms.x-mh.x,mh.y-ms.y)),W,H};
}
