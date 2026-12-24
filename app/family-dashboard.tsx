'use client';
import ShipLocation from './ship-location';
import {useEffect,useRef,useState} from 'react';
import {Bell,CheckCheck,Clock3,MessageCircle,Heart,ChevronDown,X} from 'lucide-react';
import {supabase} from '../lib/supabase';

export type FamilyNotice={id:string;kind:'heart'|'comment'|'reply'|'like';actor_id:string;post_id:string;comment_id:string|null;created_at:string;read_at:string|null;post_title:string};
export type BoardPostPreview={id:string;board:string;title:string;created_at:string};
export type RecentComment={id:string;post_id:string;author_id:string;body:string;created_at:string;post_title:string;board:string};
export const validOffset=(n:unknown):n is number=>typeof n==='number'&&Number.isInteger(n)&&n>=-720&&n<=840&&n%15===0;
const pad=(n:number)=>String(n).padStart(2,'0');
export function formatGmt(n:number){
 const offset=validOffset(n)?n:0,abs=Math.abs(offset);
 return 'GMT'+(offset<0?'−':'+')+pad(Math.floor(abs/60))+':'+pad(abs%60);
}
export function formatOffsetClock(t:number,offset:number){
 const d=new Date(t+(validOffset(offset)?offset:0)*60000);
 return d.getUTCFullYear()+'년 '+pad(d.getUTCMonth()+1)+'월 '+pad(d.getUTCDate())+'일 '+pad(d.getUTCHours())+':'+pad(d.getUTCMinutes())+':'+pad(d.getUTCSeconds());
}
// Retain a previously saved fractional offset until the administrator chooses a new hour.
const OFFSETS=Array.from({length:27},(_,i)=>-720+i*60);
const validHourlyOffset=(n:unknown):n is number=>validOffset(n)&&n%60===0;
export function FamilyClocks({offset,admin,onOffset}:{offset:number;admin:boolean;onOffset:(n:number)=>Promise<boolean>}){
 const [now,setNow]=useState<number|null>(null),[busy,setBusy]=useState(false);
 const zone=validOffset(offset)?offset:0;
 useEffect(()=>{const update=()=>setNow(Date.now());update();const timer=setInterval(update,250);document.addEventListener('visibilitychange',update);return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',update)}},[]);
 async function change(value:string){const n=Number(value);if(!validHourlyOffset(n)||busy||n===zone)return;setBusy(true);try{await onOffset(n)}finally{setBusy(false)}}
 return <div className="family-clocks">
  <div className="family-clock-line"><Clock3 size={14}/><b>한국</b><time>{now===null?'—':formatOffsetClock(now,540)}</time><span className="clock-zone">GMT+09:00</span></div>
  <div className="family-clock-line son-clock-line" style={{flexWrap:'wrap'}}><span aria-hidden="true">🚢</span><b>아들이 있는 곳</b><time>{now===null?'—':formatOffsetClock(now,zone)}</time>{admin?<label className="gmt-picker" title="아들이 있는 곳 GMT 변경"><select aria-label="아들이 있는 곳 GMT 시간대" value={zone} disabled={busy} onChange={e=>void change(e.target.value)}>{!validHourlyOffset(zone)&&<option value={zone} disabled>{formatGmt(zone)} (기존)</option>}{OFFSETS.map(o=><option key={o} value={o}>{formatGmt(o)}</option>)}</select></label>:<span className="clock-zone">{formatGmt(zone)}</span>}<ShipLocation admin={admin}/></div>
 </div>;
}

export function useFamilyDashboard(me:string|undefined,approved:boolean){
 const [notices,setNotices]=useState<FamilyNotice[]>([]),[recent,setRecent]=useState<RecentComment[]>([]),[boardPosts,setBoardPosts]=useState<BoardPostPreview[]>([]),[boardError,setBoardError]=useState(''),[unread,setUnread]=useState(0),[noticeError,setNoticeError]=useState(''),[recentError,setRecentError]=useState(''),[loaded,setLoaded]=useState(false);
 const refresher=useRef<()=>Promise<void>>(async()=>{});
 const identity=useRef<string|undefined>(undefined);
 const scope=approved?me:undefined;
 useEffect(()=>{
  setNotices([]);setRecent([]);setBoardPosts([]);setBoardError('');setUnread(0);setNoticeError('');setRecentError('');setLoaded(false);
  identity.current=scope;
  if(!scope||!supabase){refresher.current=async()=>{};return}
  const client=supabase;let live=true,seq=0;
  async function refresh(){
   const generation=++seq;
   try{
    const [inbox,count,comments,boards]=await Promise.all([
     client.rpc('family_my_notifications'),
     client.from('family_notifications').select('id',{count:'exact',head:true}).eq('recipient_id',scope).is('read_at',null),
     client.rpc('family_recent_comments'),client.rpc('family_recent_board_posts')
    ]);
    if(!live||generation!==seq)return;
    if(inbox.error||count.error)setNoticeError('개인 알림을 불러오지 못했습니다. 업데이트 SQL을 확인해 주세요.');
    else{setNotices((inbox.data||[]) as FamilyNotice[]);setUnread(count.count??0);setNoticeError('')}
    if(comments.error)setRecentError('최신 댓글을 불러오지 못했습니다.');
    else{setRecent((comments.data||[]) as RecentComment[]);setRecentError('')}
    if(boards.error)setBoardError('게시판별 최신 글을 불러오지 못했습니다.');else{setBoardPosts((boards.data||[]) as BoardPostPreview[]);setBoardError('')}
   }catch{if(live&&generation===seq){setNoticeError('알림을 불러오지 못했습니다.');setRecentError('최신 댓글을 불러오지 못했습니다.');setBoardError('게시판별 최신 글을 불러오지 못했습니다.')}}
   finally{if(live&&generation===seq)setLoaded(true)}
  }
  refresher.current=refresh;void refresh();const timer=setInterval(()=>void refresh(),10000);
  const focus=()=>{if(document.visibilityState==='visible')void refresh()};
  document.addEventListener('visibilitychange',focus);window.addEventListener('focus',focus);
  return()=>{live=false;refresher.current=async()=>{};document.removeEventListener('visibilitychange',focus);window.removeEventListener('focus',focus);clearInterval(timer)};
 },[scope]);
 async function mark(id:string|null){
  if(!supabase||!scope)return false;
  const {error}=await supabase.rpc('family_mark_notifications_read',{p_id:id});
  if(identity.current!==scope)return false;
  if(error){setNoticeError('읽음 상태를 저장하지 못했습니다. 다시 시도해 주세요.');return false}
  setNotices(old=>old.map(n=>(id===null||n.id===id)&&!n.read_at?{...n,read_at:new Date().toISOString()}:n));
  await refresher.current();return true;
 }
 // Suppress stale data during a member account switch.
 const current=identity.current===scope&&!!scope;
 return {notices:current?notices:[],recent:current?recent:[],boardPosts:current?boardPosts:[],boardError:current?boardError:'',unread:current?unread:0,noticeError:current?noticeError:'',recentError:current?recentError:'',loaded:current&&loaded,mark};
}
const label=(kind:FamilyNotice['kind'])=>kind==='heart'?'내 댓글에 좋아요를 눌렀습니다.':kind==='like'?'내 글에 좋아요를 눌렀습니다.':kind==='reply'?'내 댓글에 답글을 남겼습니다.':'내 글에 댓글을 남겼습니다.';
type InboxProps={items:FamilyNotice[];unread:number;loaded:boolean;error:string;who:(id:string)=>string;fmt:(s:string)=>string;onOpen:(notice:FamilyNotice)=>Promise<void>;onAll:()=>Promise<boolean>};
function InboxRows({items,who,fmt,onOpen,loaded,error}:InboxProps){
 if(error)return <p className="dash-empty" role="status">{error}</p>;
 if(!loaded)return <p className="dash-empty">알림을 불러오는 중…</p>;
 if(!items.length)return <p className="dash-empty">아직 알림이 없습니다.</p>;
 return <div className="dash-notice-list">{items.map(n=><button className={'dash-notice-row'+(!n.read_at?' unread':'')} type="button" key={n.id} onClick={()=>void onOpen(n)}>
   <span className={'dash-notice-icon '+(n.kind==='like'?'like':'')}>{n.kind==='like'?<Heart size={16}/>:<MessageCircle size={16}/>}</span>
   <span className="dash-notice-body"><span><b>{who(n.actor_id)}</b>님이 {label(n.kind)}</span><small>{n.post_title} · {fmt(n.created_at)}</small></span>
   {!n.read_at&&<span className="dash-unread-dot" aria-label="읽지 않은 알림"/>}
 </button>)}</div>;
}
function ReadAll({unread,onAll}:{unread:number;onAll:()=>Promise<boolean>}){
 const [busy,setBusy]=useState(false);
 return <button type="button" className="dash-text-action" disabled={!unread||busy} onClick={async()=>{setBusy(true);try{await onAll()}finally{setBusy(false)}}}><CheckCheck size={15}/> {busy?'처리 중…':'모두 읽음'}</button>;
}
export function FamilyInbox({onClose,header=false,...props}:InboxProps&{onClose?:()=>void;header?:boolean}){
 const [all,setAll]=useState(false);
 return <section className={header?'dash-inbox-pop':'panel dash-inbox'}>
 <div className="dash-section-head"><h2><Bell size={18}/> 나의 알림 {props.unread>0&&<span className="dash-unread-count">{props.unread>99?'99+':props.unread}</span>}</h2><div className="dash-head-actions"><ReadAll unread={props.unread} onAll={props.onAll}/>{header?<button className="icon-button" type="button" aria-label="알림 닫기" onClick={onClose}><X size={18}/></button>:props.items.length>3&&<button type="button" className="dash-text-action" onClick={()=>setAll(v=>!v)}>{all?'접기':'전체 보기'} <ChevronDown size={13}/></button>}</div></div>
 <InboxRows {...props} items={header||all?props.items:props.items.slice(0,3)}/>
 </section>;
}
export function InboxButton({open,onToggle,unread}:{open:boolean;onToggle:()=>void;unread:number}){
 return <button type="button" className="dash-inbox-button" onClick={onToggle} aria-label={'나의 알림, 읽지 않은 알림 '+unread+'개'} aria-expanded={open} title="나의 알림"><Bell size={19}/>{unread>0&&<span className="dash-inbox-badge">{unread>99?'99+':unread}</span>}</button>;
}
export function LatestComments({items,who,fmt,onOpen,loaded,error}:{items:RecentComment[];who:(id:string)=>string;fmt:(s:string)=>string;onOpen:(c:RecentComment)=>Promise<void>;loaded:boolean;error:string}){
 const [all,setAll]=useState(false);
 return <section className="panel dash-recent-comments"><div className="dash-section-head"><h2><MessageCircle size={18}/> 최신 댓글</h2>{items.length>5&&<button type="button" className="dash-text-action" onClick={()=>setAll(v=>!v)}>{all?'접기':'전체 보기'} <ChevronDown size={13}/></button>}</div>
 {error?<p className="dash-empty" role="status">{error}</p>:!loaded?<p className="dash-empty">댓글을 불러오는 중…</p>:items.length?<div className="dash-comment-list">{items.slice(0,all?30:5).map(c=><button type="button" className="dash-comment-row" key={c.id} onClick={()=>void onOpen(c)}><span className="dash-comment-avatar">{who(c.author_id).slice(0,1)}</span><span className="dash-comment-body"><span><b>{who(c.author_id)}</b> · {c.body}</span><small>{c.post_title}</small></span><time>{fmt(c.created_at)}</time></button>)}</div>:<p className="dash-empty">아직 댓글이 없습니다.</p>}
 </section>;
}
