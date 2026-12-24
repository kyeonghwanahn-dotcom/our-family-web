'use client';
import {useState,useEffect,useRef} from 'react';
import {supabase} from '../lib/supabase';
import './updates.css';
export function useReading(ready:boolean,board:string,id:string|null,query:string,sort:string,restore:(b:string,i:string|null,q:string,s:string)=>void){
 const started=useRef(false),last=useRef(''),apply=useRef(restore);apply.current=restore;
 useEffect(()=>{
 if(!ready)return;
 const read=()=>{const q=new URLSearchParams(location.search),b=q.get('board')||'home',i=q.get('post'),search=q.get('search')||'',order=q.get('order')||'recent';
 last.current=JSON.stringify([b,i,search,order]);apply.current(b,i,search,order)};
 const save=()=>{if(history.state?.y!==scrollY)history.replaceState({...history.state,y:scrollY},'')};
 const pop=()=>{const y=history.state?.y||0;read();requestAnimationFrame(()=>requestAnimationFrame(()=>window.scrollTo(0,y)))};
 const push=(e:MessageEvent)=>{if(e.data?.post&&/^[0-9a-f-]{36}$/i.test(e.data.post)){save();history.pushState({...history.state,article:true,y:0},'','?post='+e.data.post);pop()}};
 history.scrollRestoration='manual';const saved=history.state?.y||0;read();started.current=false;
 let attempts=0;const retry=setInterval(()=>{if(++attempts>24||saved<=0){clearInterval(retry);return}if(document.documentElement.scrollHeight>=saved+innerHeight){window.scrollTo(0,saved);clearInterval(retry)}},100);
 const stop=()=>clearInterval(retry);window.addEventListener('pointerdown',stop,{once:true});window.addEventListener('wheel',stop,{once:true});
 window.addEventListener('popstate',pop);window.addEventListener('scroll',save,{passive:true});navigator.serviceWorker?.addEventListener('message',push);
 return()=>{stop();window.removeEventListener('pointerdown',stop);window.removeEventListener('wheel',stop);window.removeEventListener('popstate',pop);window.removeEventListener('scroll',save);navigator.serviceWorker?.removeEventListener('message',push);history.scrollRestoration='auto'};
 },[ready]);
 useEffect(()=>{if(!ready)return;if(!started.current){started.current=true;return}
 const key=JSON.stringify([board,id,query,sort]);if(key===last.current)return;
 const prev=JSON.parse(last.current),url=new URL(location.href);
 for(const [k,v] of Object.entries({board,post:id,search:query,order:sort}))if(v)url.searchParams.set(k,v);else url.searchParams.delete(k);
 const replace=!!prev[1]&&!id||prev[0]===board&&prev[1]===id&&prev[3]===sort;
 last.current=key;
 if(replace)history.replaceState({...history.state,article:false},'',url);else{history.pushState({...history.state,article:!!id,y:0},'',url);window.scrollTo(0,0)}
 },[ready,board,id,query,sort]);
 return (fallback:()=>void)=>{if(history.state?.article)history.back();else fallback()};
}
export function useHearts(post:string|null,uid:string|undefined,report:(s:string)=>void){
 const [rows,setRows]=useState<Record<string,{n:number;mine:boolean}>>({}),[busy,setBusy]=useState(false);
 const [rev,refresh]=useState(0);
 useEffect(()=>{setRows({});if(!post||!supabase)return;let live=true;const client=supabase;
 const read=async()=>{const {data,error}=await client.rpc('reader_heart_counts',{pid:post});if(!live||error)return;const next:typeof rows={};for(const r of data||[])next[r.cid]={n:Number(r.n),mine:r.mine};setRows(next)};
 void read();const t=setInterval(read,12000);return()=>{live=false;clearInterval(t)}},[post,uid,rev]);
 return (cid:string)=><button type="button" className="reader-heart" aria-pressed={!!rows[cid]?.mine} disabled={busy} onClick={async()=>{if(!uid||!supabase){report('로그인 후 좋아요를 누를 수 있습니다.');return}setBusy(true);try{const {error}=await supabase.rpc('reader_set_heart',{cid,wanted:!rows[cid]?.mine});if(error)report(error.message);else refresh(x=>x+1)}finally{setBusy(false)}}}>{rows[cid]?.mine?'♥':'♡'} 좋아요 {rows[cid]?.n||0}</button>
}
export function Online(){
 const [n,set]=useState<number|null>(null);
 useEffect(()=>{if(!supabase)return;const c=supabase;let live=true;const tick=async()=>{if(document.hidden)return;const {data,error}=await c.rpc('family_online_now');if(live)set(error?null:Number(data))};void tick();const t=setInterval(tick,30000);document.addEventListener('visibilitychange',tick);return()=>{live=false;clearInterval(t);document.removeEventListener('visibilitychange',tick)}},[]);
 return <span>현재 접속 <b>{n??'—'}</b>명</span>
}
