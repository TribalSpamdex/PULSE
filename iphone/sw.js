// Only cache this dashboard and its local assets. Never cache imports or other sites.
const root=new URL('./',self.location.href);
const prefix='pulse-phone:'+root.pathname+':';
const version=prefix+'0.23.0';
const home=new URL('index.html',root).href;
const files=['manifest.webmanifest','pulse-180.png','pulse-192.png','pulse-512.png'].map(path=>new URL(path,root).href);
async function storeApp(cache){
 const response=await fetch(root.href,{cache:'no-store'});
 if(!response.ok||response.redirected||!response.headers.get('content-type')?.includes('text/html'))throw Error('No dashboard');
 const html=await response.clone().text();
 if(!html.includes('name="apple-mobile-web-app-title" content="PULSE"')||!html.includes('id="unit"')||!html.includes('PULSE 0.23.')||!html.includes('</script></body></html>'))throw Error('Unexpected response');
 await cache.put(home,response.clone());
 return response;
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(version);
 await storeApp(cache);
 await Promise.allSettled(files.map(url=>cache.add(url)));
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==version)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 const req=e.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==root.origin)return;
 const app=req.mode==='navigate'&&(url.pathname===root.pathname||url.pathname===new URL(home).pathname||url.pathname===new URL('level.html',root).pathname);
 if(!app&&!files.includes(url.href))return;
 const opened=caches.open(version);
 if(!app){e.respondWith(opened.then(async cache=>(await cache.match(url.href))||fetch(req)));return}
 // Prefer the current dashboard. Use the saved copy if reception is poor.
 const fresh=opened.then(storeApp);
 e.waitUntil(fresh.then(()=>{},()=>{}));
 e.respondWith((async()=>{
  const fallback=await (await opened).match(home);
  if(!fallback)return fresh;
  let timer;
  try{
   return await Promise.race([fresh,new Promise(resolve=>{timer=setTimeout(()=>resolve(fallback),1800)})]);
  }catch{return fallback}finally{clearTimeout(timer)}
 })());
});
