/* Everything is saved in this browser, on this device, under one key. Nothing is sent anywhere. */
import {fresh, merge, blend, dayKey} from "./logic.js";
const KEY="easy-does-it-v1";
export let db=fresh();
export let saveFailed=false;
let seen=null; // the saved text this copy last read or wrote
const read=()=>{ try{ return localStorage.getItem(KEY); }catch{ return seen; } }, open=t=>{ try{ return merge(JSON.parse(t)); }catch{ return null; } };
seen=read(); db=open(seen)||fresh();
/* If the app is open in another tab or from the home screen too, take in what was saved there. True when something new came in. */
export function takeIn(){
  const now=read(); if(now===seen||now==null) return false;
  const was=open(seen)||fresh(), its=open(now); seen=now; if(!its) return false;
  blend(was,db,its); return true;
}
export function save(){ takeIn(); try{ const t=JSON.stringify(db); localStorage.setItem(KEY,t); seen=t; saveFailed=false; }catch{ saveFailed=true; } }
export function replace(next){ db=next; seen=read(); save(); }
/* Asks the browser not to clear this data when space runs low. It may say no, which is why backups matter. */
export async function keepData(){ try{ return await navigator.storage?.persist?.()??false; }catch{ return false; } }
export const newId = () => Date.now().toString(36)+Math.random().toString(36).slice(2,6);
export function note(text){ db.history.push({at:Date.now(),text}); }

export function download(name,text,type){
  const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([text],{type})); a.download=name;
  document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),8000);
}
export function backup(){ db.lastBackup=Date.now(); save(); download(`easy-does-it-backup-${dayKey(Date.now())}.json`,JSON.stringify(db),"application/json"); }
