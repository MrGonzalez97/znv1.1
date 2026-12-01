/* Zombie-nvenidos 1.08 — recursos sincronizados con la versión local. */
const CACHE='zombie-nvenidos-v1.0.9-pwa';
const ASSETS=['./index.html','./instalar.html','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png'];
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('zombie-nvenidos-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET'||new URL(request.url).origin!==self.location.origin)return;
 const url=new URL(request.url);
 if(url.pathname==='/health')return;
 event.respondWith(fetch(request,{cache:'no-store'}).then(async response=>{
  if(response.ok){const cache=await caches.open(CACHE);cache.put(request,response.clone()).catch(()=>{});}
  return response;
 }).catch(async ()=>await caches.match(request)||await caches.match('./index.html')));
});
