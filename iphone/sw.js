// Only cache this dashboard and its local assets. Never cache imports or other sites.
const root=new URL('./',self.location.href);
const prefix='pulse-phone:'+root.pathname+':';
const version=prefix+'0.11.0';
const home=new URL('index.html',root).href;
const files=['manifest.webmanifest','pulse-180.png','pulse-192.png','pulse-512.png'].map(path=>new URL(path,root).href);
async function storeApp(cache){
 const response=await fetch(root.href,{cache:'no-store'});
 if(!response.ok||response.redirected||!response.headers.get('content-type')?.includes('text/html'))throw Error('No dashboard');
 const html=await response.clone().text();
 if(!html.includes('name="apple-mobile-web-app-title" content="PULSE"')||!html.includes('id="unit"'))throw Error('Unexpected response');
 await cache.put(home,response);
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
 const app=req.mode==='navigate'&&(url.pathname===root.pathname||url.pathname===new URL(home).pathname);
 if(!app&&!files.includes(url.href))return;
 const opened=caches.open(version);
 // A saved Home Screen launch paints immediately, even without reception.
 e.respondWith(opened.then(async cache=>(await cache.match(app?home:url.href))||fetch(req)));
 if(app)e.waitUntil(opened.then(storeApp).catch(()=>{}));
});
