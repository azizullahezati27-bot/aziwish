'use strict';
const CACHE_NAME='aziwish-shell-20261208-11';
const SHELL_ASSETS=[
 './','./index.html','./about.html','./notifications.html','./notification-badges.js','./auth.html','./contacts.html','./friends.html','./messages.html',
 './community.html','./culture.html','./market.html','./profile.html','./settings.html',
 './students.html','./communication.html','./live.html','./location.html','./voice-rooms.html',
 './help.html','./privacy.html','./terms.html','./manifest.json','./icon.svg',
 './interactions.css','./sections.css','./interactions.js','./app-preferences.js','./language.js',
 './auth-guard.js','./supabase-config.js','./messenger.js','./calls.js','./poetry.js'
];
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(SHELL_ASSETS)).catch(()=>{}).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('aziwish-shell-')&&key!==CACHE_NAME).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET')return;
 const url=new URL(request.url);
 if(url.origin!==self.location.origin)return;
 if(/\/(?:rest\/v1|auth\/v1|storage\/v1|functions\/v1)\//.test(url.pathname))return;
 if(request.mode==='navigate'){
  event.respondWith(fetch(request).then(response=>{
   if(response.ok){const copy=response.clone();caches.open(CACHE_NAME).then(cache=>cache.put(request,copy));}
   return response;
  }).catch(()=>caches.match(request).then(cached=>cached||caches.match('./index.html'))));
  return;
 }
 if(/\.(?:js|css|svg|png|jpe?g|webp|gif|avif|ico|woff2?|ttf|json)$/i.test(url.pathname)){
  event.respondWith(caches.open(CACHE_NAME).then(async cache=>{
   const cached=await cache.match(request,{ignoreSearch:true});
   const refresh=fetch(request).then(response=>{if(response.ok&&response.type==='basic'){cache.put(request,response.clone());cache.put(new Request(url.origin+url.pathname),response.clone());}return response}).catch(()=>cached);
   return cached||refresh;
  }));
 }
});
