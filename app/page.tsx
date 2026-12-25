'use client';
import {useReading,useHearts,Online} from './reading';
import {useEffect,useState,useRef,type FormEvent} from 'react';
import type {Session} from '@supabase/supabase-js';
import {createPortal} from 'react-dom';
import {House,Images,Video,Mail,NotebookPen,CalendarDays,Plane,Cake,MessageCircle,Heart,Menu,X,LockKeyhole,LogOut,UserRound,Plus,ArrowLeft,Send,ShieldCheck,Search,ChevronRight,Upload,Trash2,RefreshCw} from 'lucide-react';
import {supabase} from '../lib/supabase';
import {postYoutubeVideos,youtubeVideos} from '../lib/youtube';
import {YoutubePlayer} from './youtube-preview';
import {OrientedVideo} from './oriented-video';
import {useBackgroundMusic,BackgroundMusic,AdminMusic} from './background-music';
import {PushNotifications,disableDevicePush} from './push-notifications';
import {normalizeBoards,boardIcon,type FamilyBoard} from '../lib/boards';
import {BoardAdmin} from './board-admin';
import './family-colors.css';
import './our-days.css';
import {FamilyClocks,FamilyInbox,InboxButton,LatestComments,useFamilyDashboard,validOffset,type FamilyNotice,type RecentComment} from './family-dashboard';
const CACHE_SECONDS='2592000';
const variantPath=(path:string,size:400|1600)=>path+'.'+size+'.webp';
async function webp(file:Blob,max:400|1600):Promise<Blob>{
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();image.src=url;await image.decode();
  const scale=Math.min(1,max/Math.max(image.naturalWidth,image.naturalHeight));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
  canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('사진을 처리하지 못했습니다.');
  ctx.drawImage(image,0,0,canvas.width,canvas.height);
  let blob=await new Promise<Blob|null>(res=>canvas.toBlob(res,'image/webp',max===400?.70:.76));
  const limit=max===400?75*1024:550*1024;
  for(const quality of [.64,.53,.42]){if(!blob||blob.size<=limit)break;blob=await new Promise<Blob|null>(res=>canvas.toBlob(res,'image/webp',quality));}
  if(!blob||blob.type!=='image/webp')throw Error('WebP 압축을 지원하는 브라우저가 필요합니다.');
  return blob;
 }finally{URL.revokeObjectURL(url)}
}
const cache=new Map<string,{url:string;until:number}>();
const pending=new Map<string,Promise<string>>();
let generation=0,scope:string|null=null;
if(supabase)supabase.auth.onAuthStateChange((_event,session)=>{
 const id=session?.user.id||null;
 if(id!==scope){scope=id;generation++;cache.clear();pending.clear();}
});
async function signed(bucket:string,path:string){
 const key=bucket+'/'+path, now=Date.now();
 const hit=cache.get(key);if(hit&&hit.until>now)return hit.url;
 const request=pending.get(key);if(request)return request;
 const client=supabase;if(!client)return '';
 const g=generation;
 const p=(async()=>{
  const {data,error}=await client.storage.from(bucket).createSignedUrl(path,3600);
  const url=error?'':data?.signedUrl||'';
  if(g===generation&&url)cache.set(key,{url,until:now+55*60*1000});
  return g===generation?url:'';
 })();
 pending.set(key,p);
 try{return await p}finally{if(pending.get(key)===p)pending.delete(key)}
}
const MODE='photo-data-saver-v1';
function usePhotoSaving(){
 const [saving,setSaving]=useState(true);
 useEffect(()=>{
  const read=()=>{try{setSaving(localStorage.getItem(MODE)!=='0')}catch{}};
  read();window.addEventListener(MODE,read);return()=>window.removeEventListener(MODE,read);
 },[]);
 return [saving,(v:boolean)=>{setSaving(v);try{localStorage.setItem(MODE,v?'1':'0')}catch{}window.dispatchEvent(new Event(MODE))}] as const;
}
function PhotoSavingToggle(){
 const [saving,setSaving]=usePhotoSaving();
 return <label style={{display:'inline-flex',gap:5,alignItems:'center',justifyContent:'center',minHeight:32,margin:'2px 0 0',fontSize:11,fontWeight:400,color:'#64736d',cursor:'pointer'}}><input type="checkbox" style={{width:13,height:13,margin:0,flexShrink:0}} checked={saving} onChange={e=>setSaving(e.target.checked)}/> 사진 데이터 절약 모드 (기본 켜짐)</label>;
}
function OptimizedPhoto({bucket,variants,path,alt,thumbnail=false}:{bucket:string;variants:string;path:string;alt:string;thumbnail?:boolean}){
 const [saving]=usePhotoSaving();
 const [visible,setVisible]=useState(false),[url,setUrl]=useState(''),[failed,setFailed]=useState(false),[retry,setRetry]=useState(0),[fallback,setFallback]=useState(false);
 const [open,setOpen]=useState(false),[large,setLarge]=useState(''),[largeError,setLargeError]=useState(false),[largeRetry,setLargeRetry]=useState(0),[useOriginal,setUseOriginal]=useState(false);
 const root=useRef<HTMLDivElement>(null),closeBtn=useRef<HTMLButtonElement>(null),trigger=useRef<HTMLButtonElement>(null);
 const small=saving||thumbnail;
 useEffect(()=>{setOpen(false);setFallback(false);setUseOriginal(false)},[path,small]);
 useEffect(()=>{const el=root.current;if(!el)return;if(!('IntersectionObserver' in window)){setVisible(true);return}const ob=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){setVisible(true);ob.disconnect()}},{rootMargin:'100px'});ob.observe(el);return()=>ob.disconnect()},[]);
 useEffect(()=>{let live=true;setUrl('');setFailed(false);if(!visible)return;const load=async()=>{try{const canonical=!small&&path.endsWith('-opt.webp');let u=fallback||canonical?await signed(bucket,path):await signed(variants,variantPath(path,small?400:1600));if(!u)u=await signed(bucket,path);if(live){setUrl(u);setFailed(!u)}}catch{if(live)setFailed(true)}};void load();return()=>{live=false}},[bucket,variants,path,small,visible,fallback,retry]);
 useEffect(()=>{if(!open)return;let live=true;setLarge('');setLargeError(false);const load=async()=>{try{let u=useOriginal||path.endsWith('-opt.webp')?await signed(bucket,path):await signed(variants,variantPath(path,1600));if(!u)u=await signed(bucket,path);if(live){setLarge(u);setLargeError(!u)}}catch{if(live)setLargeError(true)}};void load();return()=>{live=false}},[open,path,bucket,variants,largeRetry,useOriginal]);
 useEffect(()=>{if(!open)return;closeBtn.current?.focus();const old=document.body.style.overflow;document.body.style.overflow='hidden';const key=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false);if(e.key==='Tab'&&!largeError){e.preventDefault();closeBtn.current?.focus()}};window.addEventListener('keydown',key);return()=>{window.removeEventListener('keydown',key);document.body.style.overflow=old;trigger.current?.focus()}},[open,largeError]);
 return <div ref={root} style={{minHeight:48,width:'100%',textAlign:'center'}}>
 {url&&!failed?<button ref={trigger} type="button" aria-label="사진 크게 보기" onClick={()=>{setUseOriginal(false);setOpen(true)}} style={{padding:0,border:0,background:'transparent',cursor:'zoom-in',maxWidth:'100%',display:'inline-flex',flexDirection:'column',alignItems:'center',gap:5}}><img src={url} alt={alt} loading="lazy" decoding="async" style={{width:'auto',maxWidth:'100%',maxHeight:thumbnail?210:340,height:'auto',objectFit:'contain',borderRadius:9}} onError={()=>{if(!fallback)setFallback(true);else setFailed(true)}}/><span style={{fontSize:11,color:'#5276a0'}}>사진 크게 보기</span></button>:failed?<div className="media-empty">사진을 불러오지 못했습니다. <button type="button" onClick={()=>{setFallback(false);setRetry(n=>n+1)}}>다시 시도</button></div>:<span>사진 불러오는 중…</span>}
 {open&&createPortal(<div role="dialog" aria-modal="true" aria-label="사진 확대 보기" onClick={()=>setOpen(false)} style={{position:'fixed',inset:0,zIndex:10000,background:'rgba(8,15,24,.94)',display:'flex',alignItems:'center',justifyContent:'center',padding:16,overscrollBehavior:'contain'}}><button type="button" ref={closeBtn} aria-label="확대 닫기" onClick={e=>{e.stopPropagation();setOpen(false)}} style={{position:'absolute',top:16,right:16,zIndex:1,border:0,borderRadius:30,background:'#fff',color:'#243b53',padding:12,display:'flex',cursor:'pointer'}}><X size={24}/></button>{large&&!largeError?<img onClick={e=>e.stopPropagation()} src={large} alt={alt} onError={()=>{if(!useOriginal)setUseOriginal(true);else setLargeError(true)}} style={{maxWidth:'100%',maxHeight:'calc(100dvh - 100px)',width:'auto',height:'auto',objectFit:'contain',borderRadius:6}}/>:largeError?<button type="button" onClick={e=>{e.stopPropagation();setUseOriginal(false);setLargeRetry(n=>n+1)}}>큰 사진 다시 불러오기</button>:<span style={{color:'#fff'}}>큰 사진 불러오는 중…</span>}</div>,document.body)}
 </div>;
}

const VARIANT_BUCKET='family-photo-variants';

type Member={id:string;nickname:string;email?:string;status:'pending'|'approved'|'blocked';role:'member'|'admin'};
type Attachment={path:string;type:'image'|'video'};
type Post={id:string;author_id:string;board:string;title:string;body:string;event_date:string|null;event_repeat?:boolean|null;event_time?:string|null;event_lunar_month?:number|null;event_lunar_day?:number|null;event_lunar_leap?:boolean;media_path:string|null;media_type:'image'|'video'|null;extra_media?:Attachment[];created_at:string;updated_at?:string};
const MAX_FILES=10;
const MIME_EXT:Record<string,string>={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif','video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov'};
const validFile=(f:File)=>Object.prototype.hasOwnProperty.call(MIME_EXT,f.type)&&f.size>0&&f.size<=50*1024*1024;
const fileKey=(f:File)=>JSON.stringify([f.name,f.size,f.type,f.lastModified]);
function postMedia(p:Post|null):Attachment[]{
 if(!p)return [];
 const first:Attachment[]=p.media_path&&p.media_type?[{path:p.media_path,type:p.media_type}]:[];
 const extras=Array.isArray(p.extra_media)?p.extra_media.filter(a=>a&&typeof a.path==='string'&&(a.type==='image'||a.type==='video')):[];
 const seen=new Set<string>();
 return [...first,...extras].filter(a=>{if(seen.has(a.path))return false;seen.add(a.path);return true});
}
function coverMedia(p:Post){const items=postMedia(p);return items.find(a=>a.type===(p.board==='video'?'video':'image'))||items[0];}
function LocalFilePreview({file}:{file:File}){
 const [url,setUrl]=useState('');
 useEffect(()=>{if(!file.type.startsWith('image/'))return;const link=URL.createObjectURL(file);setUrl(link);return()=>URL.revokeObjectURL(link)},[file]);
 return url?<img src={url} alt="" className="attachment-preview"/>:<Video size={28}/>;
}

const DATE_BOARDS=['calendar','anniversary','travel'];
const utcDay=(d:string)=>new Date(d+'T12:00:00Z');
const dayAt=(year:number,month:number,day:number)=>new Date(Date.UTC(year,month-1,day,12)).toISOString().slice(0,10);
const offsetDay=(date:string,n:number)=>{const d=utcDay(date);d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
const lunarFormatter=new Intl.DateTimeFormat('ko-KR-u-ca-dangi',{month:'numeric',day:'numeric',timeZone:'Asia/Seoul'});
const lunarCache=new Map<string,{month:number;day:number;leap:boolean}>();
function lunarDate(date:string){let x=lunarCache.get(date);if(!x){const parts=lunarFormatter.formatToParts(utcDay(date)),m=parts.find(p=>p.type==='month')?.value||'',d=parts.find(p=>p.type==='day')?.value||'';x={month:Number(m.match(/\d+/)?.[0]),day:Number(d.match(/\d+/)?.[0]),leap:/윤|bis|leap/i.test(m)};if(lunarCache.size>15000)lunarCache.clear();lunarCache.set(date,x)}return x}
function isLunar(p:Post){return !!p.event_lunar_month&&!!p.event_lunar_day}
function repeats(p:Post){return isLunar(p)||(p.event_repeat??p.board==='anniversary')}
function occurs(p:Post,date:string){if(isLunar(p)){const l=lunarDate(date);return l.month===p.event_lunar_month&&l.day===p.event_lunar_day&&l.leap===!!p.event_lunar_leap}return !!p.event_date&&(repeats(p)?p.event_date.slice(5)===date.slice(5):p.event_date===date)}
function nextLunar(month:number,day:number,leap:boolean,from:string){for(let i=0;i<366*20;i++){const date=offsetDay(from,i),l=lunarDate(date);if(l.month===month&&l.day===day&&l.leap===leap)return date}return null}
function eventLabel(p:Post){return (isLunar(p)?'음력 '+(p.event_lunar_leap?'윤':'')+p.event_lunar_month+'월 '+p.event_lunar_day+'일':repeats(p)?p.event_date?.slice(5).replace('-','월 ')+'일 (매년)':p.event_date||'')+(p.event_time?' '+p.event_time.slice(0,5):'')}
function upcomingEvents(posts:Post[],today:string,count=4){const list:{post:Post;date:string}[]=[];const events=posts.filter(p=>p.event_date||isLunar(p)),seen=new Set<string>();for(let i=0;i<=366&&list.length<count;i++){const date=offsetDay(today,i);for(const post of events){if(!seen.has(post.id)&&occurs(post,date)){seen.add(post.id);list.push({post,date});if(list.length>=count)break}}}return list}
function FamilyCalendar({posts,onOpen,onAdd,canCalendar,canAnniversary}:{posts:Post[];onOpen:(post:Post)=>void;onAdd:(board:string,date:string)=>void;canCalendar:boolean;canAnniversary:boolean}){
 const today=localDay();const [month,setMonth]=useState(today.slice(0,7)),[selected,setSelected]=useState(today);
 const [year,m]=month.split('-').map(Number),first=dayAt(year,m,1),start=offsetDay(first,-utcDay(first).getUTCDay());
 const monthChange=(n:number)=>{const date=dayAt(year,m+n,1);setMonth(date.slice(0,7));setSelected(date)};
 const events=posts.filter(p=>p.event_date||isLunar(p)),selectedEvents=events.filter(p=>occurs(p,selected)).sort((a,b)=>(a.event_time||'').localeCompare(b.event_time||''));
 const soon=events.flatMap(p=>[today,offsetDay(today,1)].filter(d=>occurs(p,d)).map(date=>({post:p,date})));
 return <section className="panel" style={{marginBottom:12,padding:'14px',minWidth:0}}><div className="section-head"><h2 style={{display:'flex',alignItems:'center',gap:7}}><CalendarDays size={19}/> 가족 공유 달력</h2><button type="button" className="secondary" onClick={()=>{setMonth(today.slice(0,7));setSelected(today)}}>오늘</button></div>
 {soon.length>0&&<div style={{borderRadius:9,padding:10,background:'#fff2d8',color:'#745523',fontSize:12,margin:'10px 0'}}><b>가족 일정 알림</b>{soon.map(({post,date})=><button type="button" key={post.id+date} onClick={()=>onOpen(post)} style={{display:'block',textAlign:'left',border:0,background:'transparent',color:'inherit',padding:'4px 0',cursor:'pointer'}}>{date===today?'오늘':'내일'} · {post.title}{post.event_time?' '+post.event_time.slice(0,5):''}</button>)}</div>}
 <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:10,margin:'12px 0'}}><button type="button" className="secondary" aria-label="이전 달" onClick={()=>monthChange(-1)}>‹</button><strong style={{fontSize:18}}>{year}년 {m}월</strong><button type="button" className="secondary" aria-label="다음 달" onClick={()=>monthChange(1)}>›</button></div>
 <div style={{display:'grid',gridTemplateColumns:'repeat(7,minmax(0,1fr))',gap:3}}>{['일','월','화','수','목','금','토'].map((d,i)=><span key={d} style={{fontSize:11,padding:'5px 0',textAlign:'center',color:i===0?'#b45362':i===6?'#426b9b':'#677383'}}>{d}</span>)}{Array.from({length:42},(_,i)=>{const date=offsetDay(start,i),outside=date.slice(0,7)!==month,items=events.filter(p=>occurs(p,date)),active=date===selected;return <button type="button" key={date} aria-label={date+' 일정 '+items.length+'개'} aria-pressed={active} onClick={()=>{setMonth(date.slice(0,7));setSelected(date)}} style={{display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'flex-start',gap:2,minHeight:48,minWidth:0,padding:'5px 1px',border:date===today?'1px solid #426b9b':'1px solid #e8e3dd',borderRadius:6,background:active?'#e5effa':outside?'#fafafa':'#fff',color:outside?'#a9a9a9':i%7===0?'#b45362':'#34495e',cursor:'pointer'}}><b style={{fontSize:12}}>{Number(date.slice(-2))}</b>{items.length>0&&<span style={{fontSize:9,lineHeight:1.3,background:'#e9f0fa',color:'#406483',borderRadius:5,padding:'2px 3px',whiteSpace:'nowrap'}}>{items.some(p=>p.board==='anniversary')?'♥ ':''}{items.length}건</span>}</button>})}</div>
 <div style={{marginTop:13,borderTop:'1px solid #e8e3dd',paddingTop:10}}><div style={{display:'flex',flexWrap:'wrap',gap:7,alignItems:'center',justifyContent:'space-between'}}><b>{selected===today?'오늘 · ':''}{selected.replace(/-/g,'.')} 일정</b><div style={{display:'flex',gap:6,flexWrap:'wrap'}}>{canCalendar&&<button type="button" className="secondary" onClick={()=>onAdd('calendar',selected)}><Plus size={13}/> 일정</button>}{canAnniversary&&<button type="button" className="secondary" onClick={()=>onAdd('anniversary',selected)}><Cake size={13}/> 기념일</button>}</div></div>{selectedEvents.length?selectedEvents.map(p=><button type="button" className="event" key={p.id} onClick={()=>onOpen(p)} style={{width:'100%',textAlign:'left',display:'flex',gap:10,alignItems:'center',marginTop:5}}><strong>{p.event_time?.slice(0,5)||'종일'}</strong><span>{p.board==='anniversary'?'♥ ':''}{p.title}{isLunar(p)?' · 음력':repeats(p)?' · 매년':''}</span></button>):<p className="muted" style={{fontSize:12}}>등록된 일정이 없습니다.</p>}</div></section>
}
type TodayGoogleItem={title:string;start:string;end:string;allDay:boolean;status:string};
function GoogleToday({token,admin}:{token:string;admin:boolean}){
 const [data,setData]=useState<{configured:boolean;timezone:string;today?:string;items:TodayGoogleItem[]}|null>(null),[error,setError]=useState(''),[reload,setReload]=useState(0);
 useEffect(()=>{let live=true;setData(null);setError('');const fetchToday=async()=>{try{const r=await fetch('/api/google-calendar',{headers:{Authorization:'Bearer '+token},cache:'no-store'});const value=await r.json();if(!r.ok)throw Error(value.error||'일정을 불러오지 못했습니다.');if(live){setData(value);setError('')}}catch(e){if(live){setData(null);setError(errText(e))}}};void fetchToday();const timer=setInterval(()=>void fetchToday(),60000);return()=>{live=false;clearInterval(timer)}},[token,reload]);
 const fmtTime=(s:string)=>new Date(s).toLocaleTimeString('ko-KR',{timeZone:data?.timezone||'Asia/Seoul',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 return <section className="panel" style={{marginBottom:12,padding:14}}><div className="section-head"><h2 style={{display:'flex',gap:7,alignItems:'center'}}><CalendarDays size={19}/> 아들의 오늘 일정</h2><button type="button" aria-label="일정 새로고침" className="secondary" onClick={()=>setReload(n=>n+1)}><RefreshCw size={14}/></button></div>{error?<p className="muted" role="status">{error}</p>:!data?<p className="muted">오늘 일정을 확인하는 중…</p>:!data.configured?<p className="muted">{admin?'Google 캘린더 연결 준비 완료 · 관리자 환경 설정 후 자동 표시됩니다.':'Google 캘린더 연동을 준비하고 있습니다.'}</p>:<><small className="muted">{data.today} · {data.timezone} · 1분마다 갱신</small>{data.items.length?data.items.map((item,i)=><div key={item.start+i} style={{display:'flex',alignItems:'center',gap:8,padding:'11px 0',borderBottom:'1px solid #eee',fontSize:13}}><time style={{minWidth:75,whiteSpace:'nowrap',fontVariantNumeric:'tabular-nums'}}>{item.allDay?'종일':fmtTime(item.start)+'–'+fmtTime(item.end)}</time><b style={{flex:1,minWidth:0,overflowWrap:'anywhere'}}>{item.title}</b><span style={{padding:'3px 6px',borderRadius:7,fontSize:11,whiteSpace:'nowrap',background:item.status==='진행 중'?'#d6eedf':'#edf0f4',color:item.status==='진행 중'?'#236742':'#53667c'}}>{item.status}</span></div>):<p className="muted">오늘 예정된 일정이 없습니다.</p>}</>}</section>
}


function LegacyPhotoTools(){
 const [running,setRunning]=useState(false),[status,setStatus]=useState('');const cancel=useRef(false);
 useEffect(()=>()=>{cancel.current=true},[]);
 async function build(){const client=supabase;if(!client||running)return;cancel.current=false;setRunning(true);setStatus('기존 사진 확인 중…');let created=0,skipped=0,failed=0;try{
  const paths=new Set<string>();for(let i=0;;i+=200){const {data,error}=await client.from('family_posts').select('media_path,media_type,extra_media').order('id').range(i,i+199);if(error)throw error;for(const row of data||[])for(const a of postMedia(row as Post))if(a.type==='image')paths.add(a.path);if(!data||data.length<200)break;if(cancel.current)return}
  let done=0;for(const path of paths){if(cancel.current)break;setStatus('기존 사진 확인 및 압축 '+(++done)+' / '+paths.size+' · 압축본 '+created+'개 생성');
   try{const sizes: (400|1600)[]=path.endsWith('-opt.webp')?[400]:[400,1600],missing:(400|1600)[]=[];for(const size of sizes){const check=await client.storage.from(VARIANT_BUCKET).createSignedUrl(variantPath(path,size),60);if(check.error||!check.data?.signedUrl)missing.push(size)}if(!missing.length){skipped++;continue}
    const {data:original,error}=await client.storage.from('family-media').download(path);if(error||!original)throw error||Error('사진 읽기 실패');
    for(const size of missing){if(cancel.current)break;const blob=await webp(original,size),result=await client.storage.from(VARIANT_BUCKET).upload(variantPath(path,size),blob,{contentType:'image/webp',upsert:false,cacheControl:CACHE_SECONDS});if(result.error){const check=await client.storage.from(VARIANT_BUCKET).createSignedUrl(variantPath(path,size),60);if(check.error||!check.data?.signedUrl)throw result.error}else created++;}
   }catch{failed++}
  }setStatus((cancel.current?'중지됨':'완료')+' · 압축본 '+created+'개 생성 · 기존 정상 사진 '+skipped+'장 · 처리 실패 '+failed+'장. 원본 사진은 변경하지 않았습니다.');
 }catch(e){setStatus('압축본 확인 실패: '+errText(e))}finally{setRunning(false)}}
 return <div style={{margin:'18px 0',border:'1px solid #e8e3dd',padding:13,borderRadius:10}}><h3 style={{marginTop:0}}>기존 사진 데이터 최적화</h3><p className="muted" style={{fontSize:12}}>압축본이 없는 이전 사진에만 작은 미리보기와 큰 확대용 사진을 생성합니다. 원본은 삭제하지 않습니다. 처음 실행은 사진 다운로드가 필요하므로 Wi-Fi 연결을 권장합니다.</p><div className="actions"><button type="button" className="secondary" disabled={running} onClick={()=>void build()}>{running?'압축 처리 중…':'기존 사진 압축본 생성'}</button>{running&&<button type="button" className="secondary" onClick={()=>{cancel.current=true}}>중지</button>}</div>{status&&<p role="status" style={{fontSize:12}}>{status}</p>}</div>
}

type Comment={id:string;post_id:string;author_id:string;parent_id:string|null;body:string;created_at:string};
type Like={post_id:string;member_id:string};
type Chat={id:string;author_id:string;body:string;created_at:string};
type Settings={id:number;family_name:string;son_gmt_offset_minutes?:number};
const localDay=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const fmt=(s:string)=>new Date(s).toLocaleString('sv-SE',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).replace(/-/g,'.');
const errText=(e:unknown)=>e&&typeof e==='object'&&'message' in e?String(e.message):String(e);
function SignedMedia({path,type,thumbnail=false}:{path:string,type:string|null;thumbnail?:boolean}){
 return type==='video'?<SignedVideo path={path} thumbnail={thumbnail}/>:<OptimizedPhoto bucket="family-media" variants={VARIANT_BUCKET} path={path} alt="가족이 공유한 사진" thumbnail={thumbnail}/>;
}
function SignedVideo({path,thumbnail=false}:{path:string;thumbnail?:boolean}){
 const [url,setUrl]=useState(''),[error,setError]=useState(false);
 useEffect(()=>{let live=true;setUrl('');setError(false);const get=async()=>{if(!supabase)return;const {data,error}=await supabase.storage.from('family-media').createSignedUrl(path,300);if(live){setUrl(data?.signedUrl||'');setError(!!error);}};void get();const timer=setInterval(get,240000);return()=>{live=false;clearInterval(timer);}},[path]);
 if(error)return <div className="media-empty">첨부파일을 불러올 권한이 없거나 파일이 삭제되었습니다.</div>;
 if(!url)return <div className="media-empty">첨부파일 불러오는 중…</div>;
 return <OrientedVideo key={path} src={url} mediaKey={path} thumbnail={thumbnail} onPlay={()=>window.dispatchEvent(new Event("family-media-play"))}/>;
}
function Brand(){return <div className="brand"><div className="brand-icon" style={{width:"clamp(36px,5vw,52px)",height:"clamp(36px,5vw,52px)",flexShrink:0,overflow:"hidden",borderRadius:13,background:"#f9edda"}}><img src="/family-yulchon-home-logo.webp" alt="" width={52} height={52} style={{width:"100%",height:"100%",objectFit:"cover",display:"block"}}/></div><div><strong>Our Family, Always</strong><small>멀리 있어도, 마음은 언제나 함께.</small></div></div>}
function Guest({session,member,refresh,onOut}:{session:Session|null;member:Member|null;refresh:()=>Promise<void>;onOut:()=>Promise<void>}){
 const [signup,setSignup]=useState(false),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[nickname,setNickname]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 async function submit(e:FormEvent){e.preventDefault();if(!supabase||busy)return;setBusy(true);setMessage('');try{
  if(signup){const {data,error}=await supabase.auth.signUp({email:email.trim(),password,options:{data:{nickname:nickname.trim()},emailRedirectTo:window.location.origin}});if(error)throw error;setMessage(data.session?'가입 완료. 바로 이용할 수 있습니다.':'이메일 인증 링크를 확인한 뒤 로그인해 주세요.');}
  else {const {error}=await supabase.auth.signInWithPassword({email:email.trim(),password});if(error)throw error;}
 }catch(e){setMessage(errText(e));}finally{setBusy(false)}}
 return <div className="guest"><header><Brand/><span className="private"><LockKeyhole size={14}/> 회원 전용 공간</span></header><div className="guest-layout"><section className="guest-hero"><div><h1>Our Family, Always</h1><p>멀리 있어도, 마음은 언제나 함께.</p></div></section><section className="guest-form"><div className="lock-circle"><LockKeyhole size={25}/></div>
 {!supabase?<><h2>가족 공간을 준비하고 있어요</h2><p>새 Supabase 프로젝트 연결 및 SQL 설정 후 실제 가입과 로그인이 활성화됩니다.</p><span className="notice">관리자 설정이 필요합니다.</span></>:session?<><h2>{member?.status==='blocked'?'접근이 제한되었습니다':'가족 확인 중입니다'}</h2><p>{member?.status==='blocked'?'관리자에게 문의해 주세요.':'이메일 인증이 완료되면 바로 게시판과 사진첩을 이용할 수 있습니다.'}</p><button className="primary" onClick={()=>void refresh()}><RefreshCw size={16}/> 가입 상태 확인</button><button className="quiet" onClick={()=>void onOut()}>로그아웃</button></>:<>
 <h2>{signup?'가족 회원가입':'다시 만나 반가워요'}</h2><p>{signup?'이메일을 인증하면 즉시 이용할 수 있습니다.':'가족 전용 계정으로 로그인해 주세요.'}</p><form onSubmit={submit} className="form">
 {signup&&<label>가족 이름 / 닉네임<input required maxLength={40} value={nickname} onChange={e=>setNickname(e.target.value)} placeholder="예: 아빠"/></label>}
 <label>이메일<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com"/></label>
 <label>비밀번호<input required type="password" minLength={8} autoComplete={signup?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="8자 이상"/></label>
 <button className="primary" disabled={busy}>{busy?'처리 중…':signup?'회원가입':'로그인'}</button></form><button className="quiet" onClick={()=>{setSignup(!signup);setMessage('')}}>{signup?'이미 계정이 있나요? 로그인':'처음이신가요? 가족 회원가입'}</button>{message&&<div role="status" className="notice">{message}</div>}</>}
 </section></div><footer>Our Family, Always · 가족의 기록은 로그인한 회원에게만 공개됩니다.</footer></div>
}

export default function Home(){
 const [session,setSession]=useState<Session|null>(null),[member,setMember]=useState<Member|null>(null),[checking,setChecking]=useState(true),[message,setMessage]=useState(''),[view,setView]=useState('home'),[mobile,setMobile]=useState(false);
 const [members,setMembers]=useState<Member[]>([]),[adminMembers,setAdminMembers]=useState<Member[]>([]),[posts,setPosts]=useState<Post[]>([]),[comments,setComments]=useState<Comment[]>([]),[likes,setLikes]=useState<Like[]>([]),[chats,setChats]=useState<Chat[]>([]),[settings,setSettings]=useState<Settings>({id:1,family_name:'Hello, Our Days!'});
 const [selected,setSelected]=useState<string|null>(null),[compose,setCompose]=useState(false),[editPost,setEditPost]=useState<Post|null>(null),[search,setSearch]=useState(''),[title,setTitle]=useState(''),[body,setBody]=useState(''),[board,setBoard]=useState('free'),[eventDate,setEventDate]=useState(''),[files,setFiles]=useState<File[]>([]),[removedPaths,setRemovedPaths]=useState<string[]>([]),[dragging,setDragging]=useState(false),[uploadProgress,setUploadProgress]=useState(''),[busy,setBusy]=useState(false);
 const [eventRepeat,setEventRepeat]=useState(false),[eventTime,setEventTime]=useState(''),[eventLunar,setEventLunar]=useState(false),[lunarMonth,setLunarMonth]=useState(1),[lunarDay,setLunarDay]=useState(1),[lunarLeap,setLunarLeap]=useState(false);
 const [commentText,setCommentText]=useState(''),[reply,setReply]=useState<string|null>(null),[chatText,setChatText]=useState(''),[familyName,setFamilyName]=useState('Hello, Our Days!');
 const me=session?.user.id,approved=member?.status==='approved',admin=approved&&member?.role==='admin',active=useRef<string|null>(null);
 const music=useBackgroundMusic(approved);
 const dashboard=useFamilyDashboard(me,approved);
 const [inboxOpen,setInboxOpen]=useState(false),[focusedPost,setFocusedPost]=useState<Post|null>(null),[focusedComments,setFocusedComments]=useState<Comment[]|null>(null),[commentTarget,setCommentTarget]=useState<string|null>(null);
 const openRequest=useRef(0);
 useEffect(()=>{setInboxOpen(false);setFocusedPost(null);setFocusedComments(null);setCommentTarget(null);openRequest.current++},[me,approved]);
 useEffect(()=>{if(!inboxOpen)return;const close=(e:KeyboardEvent)=>{if(e.key==='Escape')setInboxOpen(false)};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close)},[inboxOpen]);
 const [visitStats,setVisitStats]=useState<{today:number;total:number}|null>(null),[viewCounts,setViewCounts]=useState<Record<string,number>>({});
 const countView=(id:string)=>viewCounts[id]??0;
 useEffect(()=>{
  setVisitStats(null);setViewCounts({});
  if(!supabase||!me||!approved)return;
  const client=supabase;let live=true;
  const refresh=async()=>{
   const [visits,counts]=await Promise.all([client.rpc('family_record_visit'),client.from('family_view_totals').select('post_id,view_count').limit(1000)]);
   if(!live)return;
   if(!visits.error&&visits.data)setVisitStats(visits.data as {today:number;total:number});
   if(!counts.error&&counts.data)setViewCounts(Object.fromEntries(counts.data.map((r:{post_id:string;view_count:number})=>[r.post_id,Number(r.view_count)])));
  };void refresh();const timer=setInterval(()=>void refresh(),60000);
  return()=>{live=false;clearInterval(timer)};
 },[me,approved]);

 const [allBoards,setAllBoards]=useState<FamilyBoard[]>([]),[boardsLoaded,setBoardsLoaded]=useState(false);
 const boards=allBoards.filter(b=>b.active).map(b=>({...b,icon:boardIcon(b.id==='sea-news'||b.name==='바다에서 온 소식'?'sea':b.icon)}));
 const boardName=(id:string)=>allBoards.find(b=>b.id===id)?.name||'가족 이야기';
 const boardTone=(id:string)=>allBoards.find(b=>b.id===id)?.color||'blue';
 const activeBoardIds=new Set(boards.map(b=>b.id));
 async function refreshBoards(){
  if(!supabase||!me||!approved)return;
  const client=supabase,id=me;
  const {data,error}=await client.from('family_boards').select('id,name,color,icon,active,sort_order').order('sort_order');
  if(active.current!==id)return;
  if(error){setMessage('게시판 설정을 불러오지 못했습니다. Supabase 업데이트 SQL을 확인해 주세요.');return;}
  setAllBoards(normalizeBoards(data));setBoardsLoaded(true);
 }
 useEffect(()=>{if(!approved||!me){setAllBoards([]);setBoardsLoaded(false);return;}void refreshBoards();const timer=setInterval(()=>void refreshBoards(),15000);return()=>clearInterval(timer)},[approved,me]);
 function clear(){setAllBoards([]);setBoardsLoaded(false);setMember(null);setMembers([]);setAdminMembers([]);setPosts([]);setComments([]);setLikes([]);setChats([]);setSelected(null);setCompose(false);setEditPost(null);setTitle('');setBody('');setFiles([]);setRemovedPaths([]);setDragging(false);setCommentText('');setChatText('');setView('home');setSettings({id:1,family_name:'Hello, Our Days!'});}
 useEffect(()=>{if(!supabase){setChecking(false);return}const client=supabase;
  const {data:{subscription}}=client.auth.onAuthStateChange((_event,s)=>{if(active.current!==s?.user.id){active.current=s?.user.id||null;clear()}setSession(s);setChecking(false)});
  return()=>subscription.unsubscribe();
 },[]);
 async function refreshMember(register=false){
  if(!supabase||!me)return;const client=supabase,id=me;
  try {if(register){const {error}=await client.rpc('family_register');if(error)throw error;}
  const {data,error}=await client.from('family_members').select('id,nickname,status,role').eq('id',id).maybeSingle();if(error)throw error;
  if(active.current===id){setMember(data as Member|null);setMessage('');if(data?.status!=='approved'){setPosts([]);setComments([]);setLikes([]);setChats([]);setMembers([]);setAdminMembers([]);setSelected(null);setCompose(false);setFiles([]);setRemovedPaths([]);setDragging(false);}}}
  catch(e){if(active.current===id){setMember(null);setMessage(errText(e));}}
 }
 useEffect(()=>{if(!me)return;void refreshMember(true);const timer=setInterval(()=>void refreshMember(false),8000);return()=>clearInterval(timer)},[me]);
 async function refreshData(){
  if(!supabase||!me||!approved)return;const id=me,client=supabase;
  const results=await Promise.all([client.from('family_posts').select('*').order('created_at',{ascending:false}).limit(1000),client.from('family_comments').select('*').order('created_at',{ascending:false}).limit(5000),client.from('family_likes').select('post_id,member_id').limit(5000),client.from('family_members').select('id,nickname,status,role'),client.from('family_settings').select('id,family_name,son_gmt_offset_minutes').eq('id',1).maybeSingle()]);
  if(active.current!==id)return;const error=results.find(r=>r.error)?.error;if(error){setMessage(error.message);return}
  setPosts(results[0].data as Post[]);setComments((results[1].data as Comment[]).slice().reverse());setLikes(results[2].data as Like[]);setMembers(results[3].data as Member[]);
  if(results[4].data)setSettings(results[4].data as Settings);
 }
 async function refreshChat(){if(!supabase||!approved||!me)return;const {data,error}=await supabase.from('family_chat').select('*').order('created_at',{ascending:false}).limit(100);if(active.current===me&&!error)setChats((data as Chat[]).reverse());}
 async function refreshAdmin(){if(!supabase||!admin||!me)return;const {data,error}=await supabase.rpc('family_admin_members');if(active.current===me){if(error)setMessage(error.message);else setAdminMembers(data as Member[]);}}
 useEffect(()=>{if(!approved||!me)return;void refreshData();const timer=setInterval(()=>void refreshData(),15000);return()=>clearInterval(timer)},[approved,me]);
 useEffect(()=>{if(!approved||view!=='chat'||!me)return;void refreshChat();const timer=setInterval(()=>void refreshChat(),3000);return()=>clearInterval(timer)},[approved,view,me]);
 useEffect(()=>{if(view==='admin'&&admin){void refreshAdmin();setFamilyName(settings.family_name);}},[view,admin]);
 const who=(id:string)=>id===me?member?.nickname||'나':members.find(m=>m.id===id)?.nickname||'가족';
 const navigate=(v:string)=>{if(busy&&compose)return;openRequest.current++;setInboxOpen(false);setFocusedPost(null);setFocusedComments(null);setCommentTarget(null);setView(v);setSelected(null);setCompose(false);setSearch('');setMobile(false);setMessage('');setReply(null);};
 function startWrite(b?:string,p?:Post){if(busy)return;const target=p?.board||b||(activeBoardIds.has('free')?'free':boards[0]?.id);if(!target||!activeBoardIds.has(target)){setMessage('사용 가능한 게시판이 없습니다.');return;}setBoard(target);setTitle(p?.title||'');setBody(p?.body||'');setEventDate(p?.event_date||'');setEventRepeat(p?.event_repeat??target==='anniversary');setEventTime(p?.event_time?.slice(0,5)||'');setEventLunar(!!p&&isLunar(p));setLunarMonth(p?.event_lunar_month||1);setLunarDay(p?.event_lunar_day||1);setLunarLeap(!!p?.event_lunar_leap);setFiles([]);setRemovedPaths([]);setDragging(false);setUploadProgress('');setEditPost(p||null);setCompose(true);setMessage('');}
 const existingMedia=postMedia(editPost).filter(a=>!removedPaths.includes(a.path));
 function addFiles(incoming:File[]){
  if(busy||!incoming.length)return;
  if(incoming.some(f=>!validFile(f))){setMessage('JPG, PNG, WebP, GIF, MP4, WebM, MOV 파일을 선택해 주세요. 파일당 50MB 이하입니다.');return;}
  const known=new Set(files.map(fileKey));
  const added=incoming.filter(f=>{const key=fileKey(f);if(known.has(key))return false;known.add(key);return true});
  const next=[...files,...added];
  if(existingMedia.length+next.length>MAX_FILES){setMessage('기존 첨부파일과 합하여 최대 10개까지 첨부할 수 있습니다.');return;}
  if(existingMedia.filter(a=>a.type==='video').length+next.filter(f=>f.type.startsWith('video/')).length>1){setMessage('동영상은 게시글당 1개까지 첨부할 수 있습니다.');return;}
  setFiles(next);setMessage('');
 }
 async function save(e:FormEvent){
  e.preventDefault();if(!supabase||!approved||!me||busy)return;setBusy(true);setMessage('');setUploadProgress('');
  const client=supabase,uploaded:Attachment[]=[];
  let writeStarted=false,committed=false,definiteFailure=false;
  async function cleanup(items:Attachment[]){
   if(!items.length)return;
   const photos=items.filter(a=>a.type==='image').flatMap(a=>[variantPath(a.path,400),variantPath(a.path,1600)]);
   const results=await Promise.allSettled([client.storage.from('family-media').remove(items.map(a=>a.path)),...(photos.length?[client.storage.from(VARIANT_BUCKET).remove(photos)]:[])]);
   return results.some(r=>r.status==='rejected'||!!r.value.error);
  }
  try{
   if(!title.trim())throw new Error('제목을 입력해 주세요.');
   if(!activeBoardIds.has(board))throw new Error('현재 사용 가능한 게시판을 선택해 주세요.');
   const dateBoard=DATE_BOARDS.includes(board),lunar=dateBoard&&eventLunar;
   const actualDate=lunar?nextLunar(lunarMonth,lunarDay,lunarLeap,localDay()):dateBoard?eventDate:null;
   if((['calendar','anniversary'].includes(board)||lunar)&&!actualDate)throw new Error('날짜를 선택해 주세요. 해당 음력 날짜를 확인해 주세요.');
   if(files.some(f=>!validFile(f))||existingMedia.length+files.length>MAX_FILES)throw Error('첨부파일의 형식과 개수를 확인해 주세요.');
   const kinds=[...existingMedia.map(a=>a.type),...files.map(f=>f.type.startsWith('video/')?'video':'image')];
   if(kinds.filter(k=>k==='video').length>1)throw Error('동영상은 게시글당 1개까지 첨부할 수 있습니다.');
   if(board==='photo'&&!kinds.includes('image'))throw Error('사진첩에는 사진을 첨부해 주세요.');
   if(board==='video'&&!kinds.includes('video')&&!youtubeVideos(title+'\n'+body).length)throw Error('영상첩에는 영상 파일 또는 유튜브 링크를 첨부해 주세요.');
   for(const [i,file] of files.entries()){
    setUploadProgress('첨부파일 업로드 '+(i+1)+' / '+files.length);
    const kind:Attachment['type']=file.type.startsWith('video/')?'video':'image';
    const image=kind==='image',keepGif=file.type==='image/gif',blob=image&&!keepGif?await webp(file,1600):file;
    const path=me+'/'+crypto.randomUUID()+(image&&!keepGif?'-opt.webp':'.'+MIME_EXT[file.type]);
    const {error}=await client.storage.from('family-media').upload(path,blob,{contentType:image&&!keepGif?'image/webp':file.type,cacheControl:image?CACHE_SECONDS:'300'});
    if(error)throw error;
    uploaded.push({path,type:kind});
    if(image){
     const thumb=await webp(file,400);
     const result=await client.storage.from(VARIANT_BUCKET).upload(variantPath(path,400),thumb,{contentType:'image/webp',upsert:false,cacheControl:CACHE_SECONDS});
     if(result.error)throw result.error;
     if(keepGif){const large=await webp(file,1600);const v=await client.storage.from(VARIANT_BUCKET).upload(variantPath(path,1600),large,{contentType:'image/webp',upsert:false,cacheControl:CACHE_SECONDS});if(v.error)throw v.error;}
    }
   }
   if(active.current!==me)throw Error('로그인 상태가 변경되었습니다.');
   const all=[...existingMedia,...uploaded],first=all[0];
   const payload={board,title:title.trim(),body:body.trim(),event_date:actualDate||null,event_repeat:dateBoard?(lunar||eventRepeat):null,event_time:dateBoard&&eventTime?eventTime:null,event_lunar_month:lunar?lunarMonth:null,event_lunar_day:lunar?lunarDay:null,event_lunar_leap:lunar&&lunarLeap,media_path:first?.path||null,media_type:first?.type||null,extra_media:all.slice(1),updated_at:new Date().toISOString()};
   setUploadProgress('게시글 저장 중…');writeStarted=true;
   let query=editPost?client.from('family_posts').update(payload).eq('id',editPost.id):null;
   if(query&&editPost?.updated_at)query=query.eq('updated_at',editPost.updated_at);
   const result=query?await query.select('id').maybeSingle():await client.from('family_posts').insert({...payload,author_id:me}).select('id').single();
   if(result.error){definiteFailure=/^[0-9A-Z]{5}$/.test(result.error.code||'')&&!result.error.code.startsWith('08');throw result.error;}
   if(!result.data){definiteFailure=true;throw Error('게시글이 이미 변경되었습니다. 최신 글을 다시 열어 수정해 주세요.');}
   committed=true;
   const removed=postMedia(editPost).filter(a=>!all.some(b=>a.path===b.path));
   const cleanupFailed=await cleanup(removed);
   setCompose(false);setEditPost(null);setFiles([]);setRemovedPaths([]);setSelected(result.data.id);setView(board);await refreshData();
   if(cleanupFailed)setMessage('저장되었습니다. 일부 이전 첨부파일 정리는 관리자 확인이 필요합니다.');
  }catch(e){
   if(!committed&&(!writeStarted||definiteFailure))await cleanup(uploaded);
   setMessage(errText(e)+(writeStarted&&!definiteFailure&&!committed?' 저장 결과가 불확실합니다. 목록에서 저장 여부를 확인 후 다시 시도해 주세요.':committed?' 글은 저장되었습니다. 목록을 새로고침해 주세요.':''));
  }finally{setBusy(false);setUploadProgress('');}
 }
 async function removePost(p:Post){
  if(!supabase||busy||!confirm('이 게시글과 댓글을 삭제할까요?'))return;
  const client=supabase;setBusy(true);
  try{
   const {error}=await client.from('family_posts').delete().eq('id',p.id).select('id').single();
   if(error)throw error;
   const items=postMedia(p);
   const photos=items.filter(a=>a.type==='image').flatMap(a=>[variantPath(a.path,400),variantPath(a.path,1600)]);
   const results=await Promise.allSettled([...(items.length?[client.storage.from('family-media').remove(items.map(a=>a.path))]:[]),...(photos.length?[client.storage.from(VARIANT_BUCKET).remove(photos)]:[])]);
   setSelected(null);await refreshData();
   if(results.some(r=>r.status==='rejected'||!!r.value.error))setMessage('글은 삭제되었습니다. 일부 첨부파일 정리는 관리자 확인이 필요합니다.');
  }catch(e){setMessage(errText(e))}finally{setBusy(false)}
 }
 async function like(p:Post){if(!supabase||!me||busy)return;setBusy(true);const has=likes.some(l=>l.post_id===p.id&&l.member_id===me);const {error}=has?await supabase.from('family_likes').delete().eq('post_id',p.id).eq('member_id',me):await supabase.from('family_likes').insert({post_id:p.id,member_id:me});if(error)setMessage(error.message);await refreshData();setBusy(false)}
 async function addComment(e:FormEvent,p:Post){e.preventDefault();if(!supabase||!commentText.trim()||busy)return;setBusy(true);const {error}=await supabase.from('family_comments').insert({post_id:p.id,body:commentText.trim(),parent_id:reply});if(error)setMessage(error.message);else{setCommentText('');setReply(null);await refreshData()}setBusy(false)}
 async function sendChat(e:FormEvent){e.preventDefault();if(!supabase||!chatText.trim()||busy)return;setBusy(true);const {error}=await supabase.from('family_chat').insert({body:chatText.trim()});if(error)setMessage(error.message);else{setChatText('');await refreshChat()}setBusy(false)}
 async function setStatus(id:string,status:string){if(!supabase||!admin)return;const {error}=await supabase.rpc('family_set_status',{target:id,new_status:status});if(error)setMessage(error.message);else{await refreshAdmin();await refreshData()}}
 async function saveSettings(e:FormEvent){e.preventDefault();if(!supabase||!admin)return;const {error}=await supabase.from('family_settings').update({family_name:familyName.trim()||'Hello, Our Days!'}).eq('id',1);if(error)setMessage(error.message);else{setMessage('가족 설정을 저장했습니다.');await refreshData()}}
 async function out(){if(busy&&compose)return;await disableDevicePush();if(supabase)await supabase.auth.signOut();active.current=null;clear();setSession(null);}
 const current=posts.find(p=>p.id===selected&&activeBoardIds.has(p.board))||(focusedPost&&focusedPost.id===selected&&activeBoardIds.has(focusedPost.board)?focusedPost:undefined),filtered=posts.filter(p=>activeBoardIds.has(p.board)&&(view==='home'||p.board===view)&&(!search||[p.title,p.body,who(p.author_id)].join(' ').toLowerCase().includes(search.toLowerCase())));
 const datedPosts=posts.filter(p=>activeBoardIds.has(p.board)&&DATE_BOARDS.includes(p.board));
 const upcoming=upcomingEvents(datedPosts,localDay());
 const addDated=(b:string,d:string)=>{startWrite(b);setEventDate(d)};
 const calendarPanel=<FamilyCalendar posts={datedPosts} onOpen={openFromCalendar} onAdd={addDated} canCalendar={activeBoardIds.has('calendar')} canAnniversary={activeBoardIds.has('anniversary')}/>;
 function openFromCalendar(p:Post){open(p)}
 useEffect(()=>{if(boardsLoaded&&!['home','admin','chat'].includes(view)&&!allBoards.some(b=>b.id===view&&b.active)){setView('home');setSelected(null);setCompose(false);}},[boardsLoaded,allBoards,view]);
 async function setSonOffset(n:number){
  if(!supabase||!admin||!me||!validOffset(n))return false;
  const id=me,client=supabase;
  const {data,error}=await client.from('family_settings').update({son_gmt_offset_minutes:n}).eq('id',1).select('id,family_name,son_gmt_offset_minutes').single();
  if(active.current!==id)return false;
  if(error){setMessage('아들 현지 시간 저장 실패: '+error.message);return false;}
  setSettings(data as Settings);return true;
 }
 const open=(p:Post,targetComment?:string|null)=>{
  if(compose){setMessage('작성 중인 글을 먼저 저장하거나 취소해 주세요.');return;}
  openRequest.current++;setFocusedPost(p);setFocusedComments(null);setCommentTarget(targetComment||null);
  setInboxOpen(false);setCompose(false);setSelected(p.id);setView(p.board);setReply(null);setCommentText('');setMessage('');setMobile(false);
  if(supabase&&me&&approved){const id=me;void supabase.rpc('family_record_view',{pid:p.id}).then(({data,error})=>{if(!error&&data!==null&&active.current===id)setViewCounts(old=>({...old,[p.id]:Number(data)}))});}
 };
 async function jumpToPost(pid:string,cid?:string|null){
  if(!supabase||!me||!approved)return false;
  if(compose){setMessage('작성 중인 글을 먼저 저장하거나 취소한 뒤 알림을 열어 주세요.');return false;}
  const id=me,request=++openRequest.current;
  const p=posts.find(x=>x.id===pid);
  if(p&&activeBoardIds.has(p.board)){open(p,cid);return true;}
  const {data,error}=await supabase.from('family_posts').select('*').eq('id',pid).maybeSingle();
  if(active.current!==id||request!==openRequest.current)return false;
  if(error||!data||!activeBoardIds.has((data as Post).board)){setMessage('해당 글이 삭제되었거나 접근할 수 없습니다.');return false;}
  open(data as Post,cid);return true;
 }
 async function openNotification(n:FamilyNotice){
  if(await jumpToPost(n.post_id,n.comment_id)){if(!n.read_at)await dashboard.mark(n.id)}
 }
 async function openRecent(c:RecentComment){await jumpToPost(c.post_id,c.id)}
 const inboxProps={items:dashboard.notices,unread:dashboard.unread,loaded:dashboard.loaded,error:dashboard.noticeError,who,fmt,onOpen:openNotification,onAll:()=>dashboard.mark(null)};
 useEffect(()=>{
  if(!supabase||!approved||!me||!selected){setFocusedComments(null);return;}
  const client=supabase;let live=true;
  async function fetchComments(){const {data,error}=await client.from('family_comments').select('*').eq('post_id',selected).order('created_at',{ascending:true}).limit(5000);if(live&&!error)setFocusedComments((data||[]) as Comment[])}
  void fetchComments();const timer=setInterval(()=>void fetchComments(),5000);return()=>{live=false;clearInterval(timer)};
 },[selected,approved,me,comments]);
 const displayComments=focusedComments||comments;
 useEffect(()=>{
  if(!commentTarget||!selected)return;
  const el=document.getElementById('family-comment-'+commentTarget);
  if(!el)return;
  el.scrollIntoView({block:'center',behavior:'smooth'});el.classList.add('dash-target-comment');
  const timer=setTimeout(()=>{el.classList.remove('dash-target-comment');setCommentTarget(null)},3500);
  return()=>{clearTimeout(timer);el.classList.remove('dash-target-comment')};
 },[commentTarget,selected,displayComments]);
 function postRow(p:Post){return <button key={p.id} className="post-row" onClick={()=>open(p)}><span className={'post-board '+boardTone(p.board)}>{boardName(p.board)}</span><div><b>{p.title}</b><small>{who(p.author_id)} · {fmt(p.created_at)} {p.event_date?' · '+eventLabel(p):''}</small></div><span className="post-count"><span title="조회수">조회 {countView(p.id)}</span><Heart size={13}/>{likes.filter(l=>l.post_id===p.id).length}<MessageCircle size={13}/>{comments.filter(c=>c.post_id===p.id).length}</span><ChevronRight size={15}/></button>}
 function commentRow(c:Comment,level=0):React.ReactNode{return <div id={'family-comment-'+c.id} key={c.id} className={'comment'+(level?' child':'')}><div className="comment-head"><b>{who(c.author_id)}</b><small>{fmt(c.created_at)}</small></div><p>{c.body}</p>{heart(c.id)}<button className="text-link" onClick={()=>setReply(c.id)}>답글</button>{(c.author_id===me||admin)&&<button className="text-link" onClick={async()=>{if(supabase&&confirm('댓글을 삭제할까요?')){const {error}=await supabase.from('family_comments').delete().eq('id',c.id);if(error)setMessage(error.message);else await refreshData()}}}>삭제</button>}{level<6&&displayComments.filter(x=>x.parent_id===c.id).map(x=>commentRow(x,level+1))}</div>}
 const heart=useHearts(selected,me,setMessage);
 const goBack=useReading(!!approved&&boardsLoaded,view,selected,search,'recent',(b,i,q)=>{
 setCompose(false);setMobile(false);setInboxOpen(false);setFocusedPost(null);setFocusedComments(null);setReply(null);setCommentTarget(null);setSearch(q);setSelected(i);setView(b);
 if(i&&supabase){const user=active.current;void supabase.from('family_posts').select('*').eq('id',i).maybeSingle().then(({data,error})=>{if(user!==active.current||new URLSearchParams(location.search).get('post')!==i)return;if(data&&!error&&activeBoardIds.has(data.board)){setFocusedPost(data as Post);setView(data.board)}else{setSelected(null);setMessage('글을 찾을 수 없습니다.')}})}
 });
 if(checking)return <main className="loading"><Brand/><p>가족 공간을 확인하는 중…</p></main>;
 if(!session||!approved)return <><Guest session={session} member={member} refresh={()=>refreshMember(true)} onOut={out}/>{message&&<div className="global-notice" role="status">{message}</div>}</>;
 return <div className="site"><div className="family-utility-bar"><FamilyClocks offset={settings.son_gmt_offset_minutes??0} admin={admin} onOffset={setSonOffset}/><div className="family-visit-compact"><Online/><span>오늘 방문자 <b>{visitStats?visitStats.today.toLocaleString():'—'}</b></span><span>누적 방문자 <b>{visitStats?visitStats.total.toLocaleString():'—'}</b></span></div></div><header className="topbar"><button className="mobile-toggle icon-button" onClick={()=>setMobile(!mobile)} aria-label="메뉴 열기">{mobile?<X/>:<Menu/>}</button><button className="brand-button" onClick={()=>navigate('home')}><Brand/></button><span className="private"><LockKeyhole size={14}/> 회원 전용</span><BackgroundMusic config={music.config}/><div className="dash-inbox-wrap"><InboxButton open={inboxOpen} onToggle={()=>setInboxOpen(v=>!v)} unread={dashboard.unread}/>{inboxOpen&&<FamilyInbox {...inboxProps} header onClose={()=>setInboxOpen(false)}/>}</div><PushNotifications userId={member.id}/><div className="top-right"><span className="avatar"><UserRound size={17}/></span><b>{member.nickname}</b><button className="icon-button" onClick={()=>void out()} title="로그아웃"><LogOut size={18}/></button></div></header>
 <div className={'site-body'+(view==='home'&&!compose&&!current?' dashboard-home':'')}><aside className={'sidebar'+(mobile?' mobile-open':'')}><button className={'nav-item '+(view==='home'?'active':'')} onClick={()=>navigate('home')}><House size={19}/> 홈</button><div className="nav-label">우리의 일상</div>{boards.map(b=><button className={'nav-item board-nav tone-'+b.color+' '+(view===b.id?'active':'')} key={b.id} onClick={()=>navigate(b.id)}><b.icon size={18}/>{b.name}</button>)}<div className="nav-label">함께하기</div><button className={'nav-item '+(view==='chat'?'active':'')} onClick={()=>navigate('chat')}><MessageCircle size={19}/> 가족 채팅</button>{admin&&<button className={'nav-item admin-nav '+(view==='admin'?'active':'')} onClick={()=>navigate('admin')}><ShieldCheck size={19}/> 가족 관리</button>}<div className="sidebar-foot"><LockKeyhole size={14}/> 이메일 인증 회원만 이용할 수 있어요.</div></aside>
 <main className="main" data-tone={compose?boardTone(board):boardTone(current?.board||view)}>
 {message&&<div className="notice" role="status">{message}<button aria-label="닫기" onClick={()=>setMessage('')}><X size={16}/></button></div>}
 {compose?<section className="panel"><div className="section-head"><h2>{editPost?'글 수정':'새 이야기'}</h2><button className="icon-button" disabled={busy} onClick={()=>setCompose(false)}><X/></button></div><form className="form" onSubmit={save}><label>게시판<select value={board} onChange={e=>setBoard(e.target.value)}>{boards.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label><label>제목<input required maxLength={150} value={title} onChange={e=>setTitle(e.target.value)}/></label><label>내용 (유튜브 주소를 붙여 넣으면 자동 미리보기)<textarea rows={7} maxLength={20000} value={body} onChange={e=>setBody(e.target.value)}/></label>{DATE_BOARDS.includes(board)&&<div style={{border:'1px solid #e8e3dd',borderRadius:10,padding:12,display:'grid',gap:10}}><label>달력 기준<select value={eventLunar?'lunar':'solar'} onChange={e=>{setEventLunar(e.target.value==='lunar');if(e.target.value==='lunar')setEventRepeat(true)}}><option value="solar">양력</option><option value="lunar">음력 (매년 반복)</option></select></label>{eventLunar?<div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8}}><label>음력 월<select value={lunarMonth} onChange={e=>setLunarMonth(Number(e.target.value))}>{Array.from({length:12},(_,i)=><option key={i+1} value={i+1}>{i+1}월</option>)}</select></label><label>음력 일<select value={lunarDay} onChange={e=>setLunarDay(Number(e.target.value))}>{Array.from({length:30},(_,i)=><option key={i+1} value={i+1}>{i+1}일</option>)}</select></label><label style={{display:'flex',flexDirection:'row',alignItems:'center',gap:7}}><input style={{width:'auto'}} type="checkbox" checked={lunarLeap} onChange={e=>setLunarLeap(e.target.checked)}/> 윤달</label></div>:<><label>날짜<input type="date" value={eventDate} onChange={e=>setEventDate(e.target.value)}/></label><label style={{display:'flex',flexDirection:'row',alignItems:'center',gap:7}}><input style={{width:'auto'}} type="checkbox" checked={eventRepeat} onChange={e=>setEventRepeat(e.target.checked)}/> 매년 반복 (생일·결혼기념일)</label></>}<label>시간 (선택, 비워두면 종일)<input type="time" value={eventTime} onChange={e=>setEventTime(e.target.value)}/></label></div>}<div className="family-attachments">
 <div className={'family-dropzone'+(dragging?' is-dragging':'')+(busy?' is-disabled':'')} onDragOver={e=>{e.preventDefault();e.dataTransfer.dropEffect=busy?'none':'copy';if(!busy)setDragging(true)}} onDragLeave={e=>{if(!(e.relatedTarget instanceof Node)||!e.currentTarget.contains(e.relatedTarget))setDragging(false)}} onDrop={e=>{e.preventDefault();setDragging(false);addFiles(Array.from(e.dataTransfer.files))}}>
 <label className="family-file-pick"><Upload size={24}/><b>사진·영상 여러 개 선택</b><small>여기에 파일을 끌어다 놓거나 눌러서 선택하세요.</small><input disabled={busy} type="file" multiple accept={Object.keys(MIME_EXT).join(',')} onChange={e=>{addFiles(Array.from(e.target.files||[]));e.target.value=''}}/></label>
 </div><small className="attachment-count">{existingMedia.length+files.length} / {MAX_FILES}개 · 파일당 50MB · 사진 자동 압축 · 동영상 최대 1개</small>
 {(existingMedia.length+files.length)>0&&<ul className="attachment-list">{existingMedia.map((a,i)=><li key={a.path}><span className="attachment-preview existing-preview">{a.type==='image'?<Images size={22}/>:<Video size={22}/>}</span><span className="attachment-name">기존 {a.type==='image'?'사진':'동영상'} {i+1}</span><button type="button" className="secondary" disabled={busy} aria-label={'기존 첨부 '+(i+1)+' 제거'} onClick={()=>setRemovedPaths(old=>[...old,a.path])}><X size={16}/></button></li>)}{files.map((f,i)=><li key={fileKey(f)}><LocalFilePreview file={f}/><span className="attachment-name">{f.name}<small>{(f.size/1024/1024).toFixed(2)}MB</small></span><button type="button" className="secondary" disabled={busy} aria-label={f.name+' 제거'} onClick={()=>setFiles(old=>old.filter((_,j)=>j!==i))}><X size={16}/></button></li>)}</ul>}
 {removedPaths.length>0&&<button type="button" className="secondary" disabled={busy||postMedia(editPost).length+files.length>MAX_FILES||postMedia(editPost).filter(a=>a.type==='video').length+files.filter(f=>f.type.startsWith('video/')).length>1} onClick={()=>setRemovedPaths([])}>기존 첨부 제거 취소</button>}
 {uploadProgress&&<div role="status" aria-live="polite">{uploadProgress}</div>}
 </div><div className="actions"><button type="button" className="secondary" disabled={busy} onClick={()=>setCompose(false)}>취소</button><button className="primary" disabled={busy}>{busy?'저장 중…':'저장하기'}</button></div></form></section>:
 current?<section className="panel"><button className="text-link back" onClick={()=>goBack(()=>{setSelected(null);setReply(null);})}><ArrowLeft size={17}/> 목록</button><div className="post-detail"><span className={'post-board '+boardTone(current.board)}>{boardName(current.board)}</span><h1>{current.title}</h1><small>{who(current.author_id)} · {fmt(current.created_at)} {current.event_date&&' · '+eventLabel(current)} · 조회 {countView(current.id)}</small><p>{current.body}</p>{postYoutubeVideos(current).map(v=><YoutubePlayer key={v.id} video={v}/>)}{postMedia(current).length>0&&<div className="post-media"><div className="family-media-stack">{postMedia(current).map(a=><SignedMedia key={a.path} path={a.path} type={a.type}/>)}</div></div>}<div className="actions"><button className={'secondary '+(likes.some(l=>l.post_id===current.id&&l.member_id===me)?'liked':'')} disabled={busy} onClick={()=>void like(current)}><Heart size={17}/> 좋아요 {likes.filter(l=>l.post_id===current.id).length}</button>{current.author_id===me&&<button className="secondary" onClick={()=>startWrite(undefined,current)}>수정</button>}{(current.author_id===me||admin)&&<button className="secondary" onClick={()=>void removePost(current)}><Trash2 size={15}/> 삭제</button>}</div></div><h3>댓글 {displayComments.filter(c=>c.post_id===current.id).length}</h3>{displayComments.filter(c=>c.post_id===current.id&&!c.parent_id).map(c=>commentRow(c))}<form className="comment-form" onSubmit={e=>addComment(e,current)}>{reply&&<div className="reply-note">답글 작성 중 <button type="button" onClick={()=>setReply(null)}>취소</button></div>}<textarea required maxLength={3000} value={commentText} onChange={e=>setCommentText(e.target.value)} placeholder="따뜻한 댓글을 남겨 주세요."/><button className="primary" disabled={busy}><Send size={16}/> 등록</button></form></section>:
 view==='home'?<>
 <div className="hero"><div><h1>{['OUR FAMILY','Hello, Our Days!'].includes(settings.family_name)?'Our Family, Always':settings.family_name}</h1><p>멀리 있어도, 마음은 언제나 함께.</p><button className="hero-button" onClick={()=>startWrite()}><Plus size={17}/> 오늘의 순간 남기기</button></div></div>
 {calendarPanel}
 <GoogleToday token={session.access_token} admin={admin}/>
 <FamilyInbox {...inboxProps}/>
 <LatestComments items={dashboard.recent} who={who} fmt={fmt} onOpen={openRecent} loaded={dashboard.loaded} error={dashboard.recentError}/>
 <div className="section-head dash-board-heading"><h2>우리 가족의 최신 소식</h2></div>
 {!boardsLoaded&&<p className="muted">게시판을 불러오는 중입니다.</p>}
 <div className="dash-board-grid">
  {boards.map(b=>{const recent=dashboard.boardPosts.filter(p=>p.board===b.id).slice(0,5);return <section className={'dash-board tone-'+b.color} key={b.id}>
   <div className="dash-board-header"><button type="button" className="dash-board-name" onClick={()=>navigate(b.id)} title={b.name}><b.icon size={19}/><strong>{b.name}</strong></button><button type="button" className="dash-board-more" aria-label={b.name+' 전체보기'} title="게시판 전체보기" onClick={()=>navigate(b.id)}><Plus size={16}/></button></div>
   {dashboard.boardError?<p className="dash-empty">{dashboard.boardError}</p>:!dashboard.loaded?<p className="dash-empty">최신 글을 불러오는 중…</p>:recent.length?<div className="dash-board-posts">{recent.map(p=>{const age=Date.now()-new Date(p.created_at).getTime(),isNew=age>=0&&age<86400000;return <button type="button" className="dash-board-post" key={p.id} title={p.title+' · '+fmt(p.created_at)} onClick={()=>void jumpToPost(p.id)}><span>{p.title}</span>{isNew?<small className="dash-new">N</small>:<time>{new Date(p.created_at).toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul',month:'2-digit',day:'2-digit'}).replace('-','.')}</time>}</button>})}</div>:<button type="button" className="dash-board-empty" onClick={()=>startWrite(b.id)}>아직 글이 없어요. 첫 이야기 남기기</button>}
  </section>})}
 </div>
 </>:
 view==='chat'?<section className="panel chat-panel"><div className="section-head"><h2>가족 채팅</h2><span className="private"><LockKeyhole size={13}/> 비공개 · 자동 갱신</span></div><div className="chat-list">{!chats.length&&<div className="empty">오늘의 안부를 전해 보세요.</div>}{chats.map(c=><div className={'chat-message '+(c.author_id===me?'mine':'')} key={c.id}><small>{who(c.author_id)} · {fmt(c.created_at)}</small><p>{c.body}</p>{heart(c.id)}</div>)}</div><form className="chat-form" onSubmit={sendChat}><input required value={chatText} onChange={e=>setChatText(e.target.value)} maxLength={3000} placeholder="메시지 보내기"/><button className="primary" disabled={busy}><Send size={18}/> 전송</button></form></section>:
 view==='admin'&&admin?<section className="panel"><div className="section-head"><h2>가족 관리</h2><button className="secondary" onClick={()=>void refreshAdmin()}><RefreshCw size={15}/> 새로고침</button></div><p className="muted">이메일 인증을 마친 회원은 자동 가입됩니다. 필요하면 계정을 차단하거나 다시 허용할 수 있습니다.</p><div className="admin-list">{adminMembers.map(m=><div key={m.id}><div><b>{m.nickname}</b><small>{m.email} · {m.role==='admin'?'관리자':m.status==='approved'?'가입 완료':m.status==='blocked'?'차단됨':'가입 대기'}</small></div>{m.role!=='admin'&&<div className="actions"><button className="secondary" onClick={()=>void setStatus(m.id,'approved')}>허용</button><button className="secondary" onClick={()=>void setStatus(m.id,'blocked')}>차단</button></div>}</div>)}</div><h3>가족 홈페이지 설정</h3><form className="form" onSubmit={saveSettings}><label>홈페이지 이름<input required maxLength={60} value={familyName} onChange={e=>setFamilyName(e.target.value)}/></label><button className="primary">설정 저장</button></form><BoardAdmin boards={allBoards} onChange={refreshBoards}/><LegacyPhotoTools/><AdminMusic config={music.config} onChange={music.setConfig} error={music.error}/></section>:
 <><section className="panel"><div className="section-head"><h2>{boardName(view)}</h2><button className="primary" onClick={()=>startWrite(view)}><Plus size={16}/> 글쓰기</button></div><div className="search"><Search size={17}/><input placeholder="제목, 내용, 글쓴이 검색" value={search} onChange={e=>setSearch(e.target.value)}/></div>{filtered.length?(['photo','video'].includes(view)?<div className="gallery">{filtered.map(p=>{const cover=coverMedia(p);return <div className="gallery-card" key={p.id}>{cover&&<SignedMedia path={cover.path} type={cover.type} thumbnail/>}<button onClick={()=>open(p)}><b>{p.title}</b><small>{who(p.author_id)} · {fmt(p.created_at)} · 조회 {countView(p.id)}{postMedia(p).length>1?' · 첨부 '+postMedia(p).length+'개':''}</small></button></div>})}</div>:filtered.map(postRow)):<div className="empty"><NotebookPen size={28}/><p>아직 게시글이 없습니다.</p><button className="secondary" onClick={()=>startWrite(view)}>첫 오늘의 순간 남기기</button></div>}</section>{DATE_BOARDS.includes(view)&&calendarPanel}</>}
 </main><aside className="rightbar"><section className="side-card profile"><span className="avatar large"><UserRound size={26}/></span><b>{member.nickname}님, 반가워요.</b><small>오늘도 우리 가족과 함께</small><button className="secondary" onClick={()=>startWrite()}><Plus size={16}/> 새 글 작성</button></section><section className="side-card"><div className="section-head"><b>함께할 다음 순간</b><CalendarDays size={17}/></div>{upcoming.length?upcoming.map(({post:p,date})=><button className="event" key={p.id} onClick={()=>open(p)}><strong>{date===localDay()?'오늘':date.slice(5).replace('-','/')}</strong><span>{p.title}</span></button>):<small className="muted">등록된 일정이 없어요.</small>}<button className="text-link" onClick={()=>navigate('calendar')}>일정 모두 보기</button></section><section className="side-card"><b>가족 채팅</b><small>같은 순간을 나눠요.</small><button className="primary" onClick={()=>navigate('chat')}><MessageCircle size={17}/> 채팅방 입장</button></section></aside></div><footer><div>Our Family, Always · 함께하는 매일이 소중해요.</div><div><PhotoSavingToggle/></div></footer></div>
}
