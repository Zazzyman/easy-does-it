/* Everything is saved in this browser, on this device, under one key. Nothing is sent anywhere. */
import {fresh, merge, dayKey} from "./logic.js";
const KEY="easy-does-it-v1";
export let db=fresh();
export let saveFailed=false;
try{ db=merge(JSON.parse(localStorage.getItem(KEY))); }catch{ db=fresh(); }
export function save(){ try{ localStorage.setItem(KEY,JSON.stringify(db)); saveFailed=false; }catch{ saveFailed=true; } }
export function replace(next){ db=next; save(); }
/* Asks the browser not to clear this data when space runs low. It may say no, which is why backups matter. */
export async function keepData(){ try{ return await navigator.storage?.persist?.()??false; }catch{ return false; } }
export const newId = () => Date.now().toString(36)+Math.random().toString(36).slice(2,6);
export function note(text){ db.history.push({at:Date.now(),text}); }

export function download(name,text,type){
  const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([text],{type})); a.download=name;
  document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),8000);
}
export function backup(){ db.lastBackup=Date.now(); save(); download(`easy-does-it-backup-${dayKey(Date.now())}.json`,JSON.stringify(db),"application/json"); }
