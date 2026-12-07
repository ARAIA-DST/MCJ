const scope = new URL(self.registration.scope);
const PREFIX = 'trw-executive-shell:' + encodeURIComponent(scope.pathname) + ':';
const CACHE = PREFIX + 'v1.0.1-integrated';
const shell = new URL('./index.html', scope).href;
const assets = ['./','./index.html','./manifest.json','./sw.js','../config.js'].map((path) => new URL(path,scope).href);
self.addEventListener('install',(event)=>{
  event.waitUntil(caches.open(CACHE).then((cache)=>cache.addAll(assets)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',(event)=>{
  event.waitUntil(caches.keys().then((keys)=>Promise.all(keys.filter((key)=>key.startsWith(PREFIX)&&key!==CACHE).map((key)=>caches.delete(key))))
    .then(()=>self.clients.claim()));
});
self.addEventListener('fetch',(event)=>{
  const request=event.request;
  const url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==scope.origin)return;
  const canonical=new URL(url.pathname,url.origin).href;
  const isShell=assets.includes(canonical);
  if(!isShell)return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try {
      const response=await fetch(request);
      if(response.ok) {
        try {await cache.put(canonical,response.clone());} catch (_) {}
      }
      return response;
    } catch (_) {
      return (await cache.match(canonical)) || (request.mode==='navigate' && await cache.match(shell)) || Response.error();
    }
  })());
});
