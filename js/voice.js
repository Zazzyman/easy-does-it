/* Speaking out loud, chimes, and listening for "go" and "stop".
   Listening runs on this device. The browser's own speech recognition is not used, because it can send audio to a server. */
import {WordGate} from "./logic.js";
import {db} from "./store.js";

/* ---- speaking ---- */
const can = "speechSynthesis" in window;
/* Voices that live on the device, so the words aren't sent to a server. Online voices are used only if there is no other. */
export const voices = () => { const v=can?speechSynthesis.getVoices().filter(v=>/^en/i.test(v.lang)):[], near=v.filter(x=>x.localService); return near.length?near:v; };
if(can) speechSynthesis.getVoices();
function pickVoice(){
  const v=voices(); return v.find(x=>x.name===db.setup.voiceName)||v.find(x=>/en.US/i.test(x.lang))||v[0];
}
let token=0, rankNow=0, textNow="", quietAt=0;
export const spoken=[]; // last lines, for the tests
/* rank: 1 count, 2 tip, 3 instruction, 4 safety. A lower rank never talks over a higher one. */
export function say(text,rank=3){
  if(rankNow>rank) return Promise.resolve(false);
  spoken.push({text,rank,at:performance.now()}); if(spoken.length>200) spoken.shift();
  const el=document.getElementById("caption"); if(el&&rank>1) el.textContent=text;
  const my=++token; rankNow=rank; textNow=text;
  return new Promise(res=>{
    let t; const end=()=>{ clearTimeout(t); if(my===token){ rankNow=0; textNow=""; quietAt=performance.now(); } res(my===token); };
    if(!can||!db.setup.voiceOut){ t=setTimeout(end,400+text.length*45); return; }
    const busy=speechSynthesis.speaking||speechSynthesis.pending; if(busy) speechSynthesis.cancel();
    const go=()=>{ if(my!==token) return res(false);
      const u=new SpeechSynthesisUtterance(text), v=pickVoice(); if(v){ u.voice=v; u.lang=v.lang; } u.rate=db.setup.rate;
      u.onend=u.onerror=end; speechSynthesis.speak(u); };
    t=setTimeout(end,1800+text.length*115/db.setup.rate); // some phones never report the end
    busy ? setTimeout(go,60) : go(); // Android drops a line spoken in the same instant as a cancel
  });
}
export function hush(){ token++; rankNow=0; textNow=""; if(can) speechSynthesis.cancel(); }
export const talking = () => rankNow>0;
const sayingCue = () => (textNow&&/\b(go|stop)/i.test(textNow)) || performance.now()-quietAt<500;

/* ---- chimes ---- */
let ac; // phones only allow sound after a tap
const wake=()=>{ try{ ac=ac||new AudioContext(); ac.resume(); }catch{} };
addEventListener("pointerdown",wake);
export function chime(notes=[660,880],type="sine",vol=.18){
  try{ wake(); notes.forEach((f,i)=>{ const o=ac.createOscillator(), g=ac.createGain(), t=ac.currentTime+i*.16; o.type=type; o.frequency.value=f;
    g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol,t+.02); g.gain.exponentialRampToValueAtTime(.001,t+.42); o.connect(g).connect(ac.destination); o.start(t); o.stop(t+.45); }); }catch{}
}
export const alarm = () => chime([523,659,784,1047,784,1047]);
export const warnTone = () => chime([330,262],"triangle",.35);

/* ---- listening for two words ---- */
const script = src => new Promise((ok,no)=>{ if(document.querySelector(`script[src="${src}"]`)) return ok(); const s=document.createElement("script"); s.src=src; s.onload=ok; s.onerror=()=>no(new Error("load "+src)); document.head.append(s); });
let ears=null, onWord=()=>{}, words=[]; const gate=new WordGate();
export const listening = () => !!ears?.isListening();
export const heardLog=[];
export async function startEars(fn){
  onWord=fn; if(listening()) return;
  if(!ears){
    window.regeneratorRuntime??=undefined; // TensorFlow sets this itself, and otherwise falls back to building code from text, which the security policy blocks
    await script("vendor/voice/tf.min.js"); await script("vendor/voice/speech-commands.min.js");
    const at=f=>new URL("vendor/voice/"+f,document.baseURI).href;
    const e=window.speechCommands.create("BROWSER_FFT",undefined,at("model.json"),at("metadata.json"));
    await e.ensureModelLoaded(); words=e.wordLabels(); ears=e;
  }
  /* echoCancellation stays off: on Android it can move the voice from the loudspeaker to the quiet earpiece. */
  await ears.listen(async r=>{
    let i=0; r.scores.forEach((s,j)=>{ if(s>r.scores[i]) i=j; });
    const w=words[i], s=r.scores[i], now=performance.now();
    if(w!=="go"&&w!=="stop") return;
    heardLog.push({w,s:+s.toFixed(3),now}); if(heardLog.length>50) heardLog.shift();
    if(gate.push(w,s,now,sayingCue())) onWord(w);
  },{probabilityThreshold:.7,overlapFactor:.7,invokeCallbackOnNoiseAndUnknown:false,audioTrackConstraints:{echoCancellation:false,noiseSuppression:false,autoGainControl:true}});
}
export async function stopEars(){ onWord=()=>{}; try{ if(listening()) await ears.stopListening(); }catch{} }
