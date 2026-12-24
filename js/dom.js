/* Small helpers for building the page. Text always goes in as text, never as HTML. */
import {icon} from "./icons.js";
export function h(tag,attrs={},...kids){
  const e=document.createElement(tag);
  for(const [k,v] of Object.entries(attrs)){ if(k.startsWith("on")) e.addEventListener(k.slice(2),v); else if(v===true) e.setAttribute(k,""); else if(v!==false&&v!=null) e.setAttribute(k,v); }
  e.append(...kids.flat(3).filter(k=>k!=null&&k!==false&&k!=="")); return e;
}
export const btn = (text,cls,fn,attrs={}) => h("button",{type:"button",class:"btn "+(cls||""),onclick:fn,...attrs},text);
export const head = (ic,title) => h("div",{class:"head"},h("span",{class:"chip"},icon(ic)),h("h2",{},title));
export const link = (text,href) => h("a",{href,target:"_blank",rel:"noopener noreferrer"},text);
export const nice = t => new Date(t).toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric"});
export const niceDay = s => s ? new Date(s+"T12:00").toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric",year:"numeric"}) : "";
export const clock = t => new Date(t).toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"}).replace(/\s/g,"\u00a0");
export const clockOf = hm => { const [a,b]=hm.split(":").map(Number); return clock(new Date(2000,0,1,a,b)); };
