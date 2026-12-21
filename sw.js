self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{
 let d={};try{d=e.data.json()}catch{}
 const root=self.registration.scope;
 e.waitUntil(self.registration.showNotification(d.title||'ANT 盯盘',{body:d.body||'打开查看行情',icon:root+'icon-192.png',tag:d.id||'ant',timestamp:(d.t||Date.now()/1000)*1000,data:{url:root}}))
});
self.addEventListener('notificationclick',e=>{
 e.notification.close();
 e.waitUntil((async()=>{const root=self.registration.scope;for(const c of await self.clients.matchAll({type:'window',includeUncontrolled:true})){if(c.url.startsWith(root))return c.focus()}return self.clients.openWindow(root)})())
});
