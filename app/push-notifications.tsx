'use client';
import {useEffect,useRef,useState} from 'react';
import {Bell,BellOff,Smartphone} from 'lucide-react';
import {supabase} from '../lib/supabase';
const ID='site-push-owner-v1';
const promptKey=(id:string)=>'family-push-intro-v2:'+id;
const supported=()=>typeof window!=='undefined'&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
const bytes=(key:string)=>Uint8Array.from(atob(key.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-key.length%4)%4)),c=>c.charCodeAt(0));
async function call(body:unknown){
 if(!supabase)throw Error('Supabase 연결이 필요합니다.');
 const {data:{session}}=await supabase.auth.getSession();
 if(!session)throw Error('로그인이 필요합니다.');
 const r=await fetch('/api/push',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token},body:JSON.stringify(body)});
 const data=await r.json();if(!r.ok)throw Error(data.error||'알림 서버에 연결할 수 없습니다.');return data;
}
async function register(){await navigator.serviceWorker.register('/push-sw.js');return navigator.serviceWorker.ready}
export async function disableDevicePush(){
 if(!supported())return;
 const registration=await navigator.serviceWorker.getRegistration('/');
 const sub=await registration?.pushManager.getSubscription();
 if(sub){
  try{await call({action:'unsubscribe',endpoint:sub.endpoint})}catch{}
  try{await sub.unsubscribe()}catch{}
 }
 try{localStorage.removeItem(ID)}catch{}
}
export function PushNotifications({userId,wide=false}:{userId:string;wide?:boolean}){
 const [on,setOn]=useState(false),[busy,setBusy]=useState(false),[open,setOpen]=useState(false),[note,setNote]=useState('');
 const reg=useRef<ServiceWorkerRegistration|null>(null);
 useEffect(()=>{
  let live=true;setOn(false);setOpen(false);setNote('');reg.current=null;
  const maybeOpen=()=>{
   if(!live)return;
   let seen=false;try{seen=localStorage.getItem(promptKey(userId))==='1'}catch{}
   if(!seen&&(!supported()||Notification.permission!=='denied'))setOpen(true);
  };
  if(supported()){
   void register().then(async r=>{
    if(!live)return;reg.current=r;const sub=await r.pushManager.getSubscription();
    if(!live)return;let own=false;
    try{own=!!sub&&Notification.permission==='granted'&&localStorage.getItem(ID)===userId}catch{}
    setOn(own);if(!own)maybeOpen();
   }).catch(maybeOpen);
   // Default permission can be prompted as soon as the member's page appears.
   if(Notification.permission==='default')maybeOpen();
  }else maybeOpen();
  return()=>{live=false}
 },[userId]);
 function dismiss(){
  try{localStorage.setItem(promptKey(userId),'1')}catch{}
  setOpen(false);
 }
 async function toggle(){
  setBusy(true);setNote('');
  try{localStorage.setItem(promptKey(userId),'1')}catch{}
  try{
   if(!supported()){setNote('아이폰은 iOS 16.4 이상에서 Safari 공유 → 홈 화면에 추가 후 앱으로 실행하세요. 갤럭시는 Chrome에서 열어 주세요.');return}
   if(on){await disableDevicePush();setOn(false);setNote('이 기기의 휴대폰 알림을 껐습니다.');return}
   const permission=await Notification.requestPermission();
   if(permission!=='granted'){setNote('브라우저 또는 휴대폰 설정에서 알림을 허용해 주세요.');return}
   const r=reg.current||await register();
   const cfg=await fetch('/api/push',{cache:'no-store'});const data=await cfg.json();
   if(!cfg.ok||!data.publicKey)throw Error(data.error||'관리자가 알림 서버 설정을 완료해야 합니다.');
   let sub=await r.pushManager.getSubscription();
   if(sub){
    const a=sub.options.applicationServerKey;
    if(!a||Array.from(new Uint8Array(a)).join(',')!==Array.from(bytes(data.publicKey)).join(',')){await sub.unsubscribe();sub=null}
   }
   if(!sub)sub=await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes(data.publicKey).buffer as ArrayBuffer});
   const j=sub.toJSON();await call({action:'subscribe',subscription:{endpoint:sub.endpoint,p256dh:j.keys?.p256dh,auth:j.keys?.auth}});
   try{localStorage.setItem(ID,userId)}catch{}
   setOn(true);setNote('이제 새 게시글 및 내 글·댓글의 새 반응에 휴대폰 알림이 도착합니다.');
  }catch(e){setNote(e instanceof Error?e.message:'알림을 설정하지 못했습니다.')}
  finally{setBusy(false)}
 }
 return <div style={{position:'relative',flexShrink:0}}>
  <button type="button" aria-label="휴대폰 알림 설정" title="휴대폰 알림 설정" onClick={()=>open?dismiss():setOpen(true)} style={{display:'inline-flex',alignItems:'center',justifyContent:wide?'flex-start':'center',width:wide?'100%':36,height:36,padding:5,gap:8,border:'1px solid #dedde5',borderRadius:9,background:on?'#e5f3e9':'transparent',color:'inherit'}}>{wide?(on?<Bell size={19}/>:<BellOff size={19}/>):<Smartphone size={19}/>} {wide&&<span>휴대폰 알림 {on?'ON':'OFF'}</span>}</button>
  {open&&<div style={{position:'fixed',top:86,right:10,width:'min(310px, calc(100vw - 20px))',padding:15,borderRadius:12,background:'#fff',color:'#29313c',border:'1px solid #ddd',boxShadow:'0 8px 24px #0002',zIndex:10000,textAlign:'left'}}>
   <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}><strong>{on?'휴대폰 알림':'가족 소식을 받아보세요'}</strong><button type="button" onClick={dismiss} aria-label="닫기">×</button></div>
   <p style={{fontSize:13,margin:'10px 0'}}>새 글과 내 글의 댓글·좋아요, 내 댓글의 답글을 앱을 닫아도 알려드립니다. 본인 활동이나 개인적인 게시글 내용은 알림에 표시하지 않습니다.</p>
   <button type="button" disabled={busy} onClick={()=>void toggle()} style={{padding:'10px 14px',background:'#344d77',color:'#fff',borderRadius:8,border:0,width:'100%',fontWeight:600}}>{busy?'설정 중…':on?'알림 끄기':'알림 받기'}</button>
   {!on&&<button type="button" disabled={busy} onClick={dismiss} style={{display:'block',margin:'10px auto 0',color:'#657183',fontSize:13}}>나중에 설정하기</button>}
   {note&&<p role="status" style={{fontSize:12,marginTop:10,lineHeight:1.5}}>{note}</p>}
  </div>}
 </div>
}
