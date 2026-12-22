const cacheName='mono-shell-v1'
const shell=['/offline.html','/mono-192.png','/mono-512.png','/mono-180.png']
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(shell)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('mono-shell-')&&key!==cacheName)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 const r=e.request,url=new URL(r.url)
 if(r.method!=='GET'||url.origin!==self.location.origin)return
 if(shell.includes(url.pathname)&&!url.search){
  e.respondWith(caches.open(cacheName).then(async c=>(await c.match(url.pathname))||fetch(r)))
 }else if(r.mode==='navigate'&&!url.pathname.startsWith('/auth/')){
  e.respondWith(fetch(r).catch(async()=> (await (await caches.open(cacheName)).match('/offline.html'))||Response.error()))
 }
})
self.addEventListener('push',e=>e.waitUntil(self.registration.showNotification('MONO',{
 body:'You have a new message.',tag:'mono-message',icon:'/mono-192.png',badge:'/mono-192.png'
})))
self.addEventListener('notificationclick',e=>{
 e.notification.close()
 e.waitUntil((async()=>{
  const open=await self.clients.matchAll({type:'window',includeUncontrolled:true})
  const chat=open.find(c=>new URL(c.url).pathname==='/chats')
  if(chat)return chat.focus()
  return self.clients.openWindow('/chats')
 })())
})
