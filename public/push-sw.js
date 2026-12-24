/* Dedicated notification worker; does not intercept or cache site traffic. */
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('push',event=>{
 let data={};try{data=event.data?event.data.json():{}}catch{}
 event.waitUntil(self.registration.showNotification(typeof data.title==='string'?data.title:'Hello, Our Days!',{
  body:typeof data.body==='string'?data.body:'새로운 소식이 있습니다.',
  tag:typeof data.tag==='string'?data.tag:undefined,
  data:{post:/^[0-9a-f-]{36}$/i.test(data.post||'')?data.post:null}
 }));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil((async()=>{
  const post=event.notification.data?.post;const all=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  for(const client of all) if(new URL(client.url).origin===self.location.origin){await client.focus();if(post)client.postMessage({post});return}
  await self.clients.openWindow(post?'/?post='+encodeURIComponent(post):'/');
 })());
});
