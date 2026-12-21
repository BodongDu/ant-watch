self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{
 let d={};try{d=e.data.json()}catch{}
 if(d.expires&&Date.now()>=d.expires*1000)return;
 const root=self.registration.scope;
 const symbol=['NBIS','LITE','NDX'].includes(d.symbol)?d.symbol:'ANT';
 e.waitUntil(self.registration.showNotification(d.title||'美股盯盘',{body:d.body||'打开查看行情',icon:root+'icon-192.png',tag:d.id||'stock',timestamp:(d.t||Date.now()/1000)*1000,data:{symbol}}))
});
self.addEventListener('notificationclick',e=>{
 e.notification.close();
 e.waitUntil((async()=>{
  const root=self.registration.scope;
  const symbol=['NBIS','LITE','NDX'].includes(e.notification.data?.symbol)?e.notification.data.symbol:'ANT';
  const url=root+'?v=9#'+symbol;
  for(const c of await self.clients.matchAll({type:'window',includeUncontrolled:true})){
   if(!c.url.startsWith(root))continue;
   try{const tab=await c.navigate(url);if(tab)return tab.focus()}catch{}
  }
  return self.clients.openWindow(url)
 })())
});
