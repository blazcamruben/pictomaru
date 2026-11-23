// Solo cachear archivos estáticos conocidos. Nunca almacenar futuras respuestas privadas/API.
const CACHE="pictomaru-v24";
const ASSETS=["./","./index.html","./sw.js","./styles.css","./app.js","./communicator-extras.js","./manifest.webmanifest","./icon.svg","./games.html","./games.js","./games.css","./friends.html","./friends.js","./friends-dashboard.html","./friends-dashboard.js","./friends-dashboard.css","./my-world.html","./my-world.css","./my-world.js","./stories.html","./stories.js","./agenda.html","./agenda.css","./agenda.js","./backup.html","./backup.js","./steps.html","./steps.js","./help.html","./help.js","./diary.html","./diary.js","./accessibility.css","./accessibility.js","./simulator.html","./simulator.js","./professional.html","./professional.js","./progress-report.html","./progress-report.js","./voice.html","./voice.js","./quick-phrases.html","./quick-phrases.js","./checklist.html","./checklist.js","./focus.html","./focus.js","./breathing.html","./breathing.js","./choices.html","./choices.js","./timer.html","./timer.js","./update-config.js","./content-updater.js","./profiles.html","./profiles.js","./smart-communicator.js","./accessibility-advanced.html","./accessibility-advanced.js","./accessibility-input.js","./profile-storage.js","./resources.html","./resources.js","./routines.html","./routines.js","./adaptive-games.html","./adaptive-games.js","./situations.html","./situations.js"];
const allowed=new Set(ASSETS.map(path=>new URL(path,self.registration.scope).href));
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("pictomaru-")&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",event=>{
const req=event.request;
if(req.method!=="GET"||req.mode==="navigate"&&new URL(req.url).origin!==self.location.origin||!allowed.has(req.url))return;
event.respondWith(fetch(req).then(response=>{
if(response.ok&&response.type==="basic"){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put(req,copy)))}
return response
}).catch(()=>caches.match(req)));
});