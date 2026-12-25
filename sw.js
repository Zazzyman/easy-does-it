/* Lets the app open without a connection. It only ever answers with this site's own files.
   Change VERSION with every release. The whole set of app files is swapped at once, so an update can never mix old and new safety code. */
const VERSION="11";
const APP="easy-app-"+VERSION, BIG="easy-vendor-1"; // the big files rarely change, so they keep a cache of their own
const FILES=["./","index.html","manifest.webmanifest","css/app.css","js/app.js","js/camera.js","js/dom.js","js/extras.js","js/figure.js","js/first.js","js/icons.js","js/limits.js","js/logic.js","js/progress.js","js/scenes.js","js/session.js","js/setup.js","js/store.js","js/voice.js",
  "icons/icon-192.png","icons/icon-512.png","icons/maskable-512.png","vendor/font/atkinson-400.woff2","vendor/font/atkinson-700.woff2"];
const HEAVY=["pose/vision_bundle.mjs","pose/vision_wasm_internal.js","pose/vision_wasm_internal.wasm","pose/pose_landmarker_full.task",
  "voice/tf.min.js","voice/speech-commands.min.js","voice/model.json","voice/metadata.json","voice/group1-shard1of2","voice/group1-shard2of2"].map(f=>"vendor/"+f);

/* An update that is ready within a few seconds of opening the app is used right away, by loading the page once more.
   A slower one waits until the app is next closed, so nothing is ever swapped while someone is in the middle of something. */
let quick=false;
addEventListener("install",e=>e.waitUntil((async()=>{
  const t0=Date.now(); await (await caches.open(APP)).addAll(FILES.map(f=>new Request(f,{cache:"reload"})));
  if(registration.active&&Date.now()-t0<6000){ quick=true; await skipWaiting(); }
  const big=await caches.open(BIG); // if one of these fails now, it is saved the first time it is used
  for(const f of HEAVY) if(!await big.match(f)) await big.add(f).catch(()=>{});
})()));
addEventListener("activate",e=>e.waitUntil((async()=>{
  for(const k of await caches.keys()) if(k.startsWith("easy-")&&k!==APP&&k!==BIG) await caches.delete(k);
  await clients.claim(); if(quick) for(const c of await clients.matchAll({type:"window"})) c.navigate(c.url).catch(()=>{}); // not waited for: the new page needs this worker to finish starting
})()));
addEventListener("fetch",e=>{
  const u=new URL(e.request.url); if(e.request.method!=="GET"||u.origin!==location.origin) return;
  e.respondWith((async()=>{
    const app=await caches.open(APP), hit=await app.match(e.request,{ignoreSearch:true}); if(hit) return hit;
    const big=await caches.open(BIG), had=await big.match(e.request,{ignoreSearch:true}); if(had) return had;
    const r=await fetch(e.request); if(r.ok&&HEAVY.some(f=>u.pathname.endsWith("/"+f))) big.put(e.request,r.clone()).catch(()=>{});
    return r;
  })());
});
