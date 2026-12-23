import {runTests} from "./tests.js";
import {toPose} from "../js/camera.js";
const r=await runTests(toPose), bad=r.filter(x=>!x.pass); window.results={total:r.length,failed:bad};
document.getElementById("sum").textContent=bad.length?`${bad.length} of ${r.length} checks failed`:`All ${r.length} checks passed`;
let g=""; for(const x of r){ if(x.group!==g){ g=x.group; const h=document.createElement("h2"); h.textContent=g; out.append(h); } const p=document.createElement("div"); p.textContent=`${x.pass?"✓":"✗"} ${x.name} ${x.info}`; if(!x.pass) p.className="bad"; out.append(p); }
