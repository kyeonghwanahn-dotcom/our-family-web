'use client';
import {useEffect,useState,useRef,type FormEvent} from 'react';
import type {Session} from '@supabase/supabase-js';
import {House,Images,Video,Mail,NotebookPen,CalendarDays,Plane,Cake,MessageCircle,Heart,Menu,X,LockKeyhole,LogOut,UserRound,Plus,ArrowLeft,Send,ShieldCheck,Search,ChevronRight,Upload,Trash2,RefreshCw} from 'lucide-react';
import {supabase} from '../lib/supabase';
import {postYoutubeVideos,youtubeVideos} from '../lib/youtube';
import {YoutubePlayer} from './youtube-preview';
import {useBackgroundMusic,BackgroundMusic,AdminMusic} from './background-music';
import {normalizeBoards,boardIcon,type FamilyBoard} from '../lib/boards';
import {BoardAdmin} from './board-admin';
import './family-colors.css';

type Member={id:string;nickname:string;email?:string;status:'pending'|'approved'|'blocked';role:'member'|'admin'};
type Post={id:string;author_id:string;board:string;title:string;body:string;event_date:string|null;media_path:string|null;media_type:'image'|'video'|null;created_at:string};
type Comment={id:string;post_id:string;author_id:string;parent_id:string|null;body:string;created_at:string};
type Like={post_id:string;member_id:string};
type Chat={id:string;author_id:string;body:string;created_at:string};
type Settings={id:number;family_name:string};
const localDay=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const fmt=(s:string)=>new Date(s).toLocaleString('sv-SE',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).replace(/-/g,'.');
const errText=(e:unknown)=>e&&typeof e==='object'&&'message' in e?String(e.message):String(e);
function SignedMedia({path,type}:{path:string,type:string|null}){
 const [url,setUrl]=useState(''),[error,setError]=useState(false);
 useEffect(()=>{let live=true;setUrl('');setError(false);const get=async()=>{if(!supabase)return;const {data,error}=await supabase.storage.from('family-media').createSignedUrl(path,300);if(live){setUrl(data?.signedUrl||'');setError(!!error);}};void get();const timer=setInterval(get,240000);return()=>{live=false;clearInterval(timer);}},[path]);
 if(error)return <div className="media-empty">첨부파일을 불러올 권한이 없거나 파일이 삭제되었습니다.</div>;
 if(!url)return <div className="media-empty">첨부파일 불러오는 중…</div>;
 return type==='video'?<video controls playsInline preload="metadata" src={url} onPlay={()=>window.dispatchEvent(new Event("family-media-play"))}/>:<img alt="가족이 공유한 사진" src={url}/>;
}
function Brand(){return <div className="brand"><div className="brand-icon"><House size={25}/><Heart size={12} className="tiny-heart" fill="currentColor"/></div><div><strong>OUR FAMILY</strong><small>우리 가족의 소중한 기록</small></div></div>}
function Guest({session,member,refresh,onOut}:{session:Session|null;member:Member|null;refresh:()=>Promise<void>;onOut:()=>Promise<void>}){
 const [signup,setSignup]=useState(false),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[nickname,setNickname]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 async function submit(e:FormEvent){e.preventDefault();if(!supabase||busy)return;setBusy(true);setMessage('');try{
  if(signup){const {data,error}=await supabase.auth.signUp({email:email.trim(),password,options:{data:{nickname:nickname.trim()},emailRedirectTo:window.location.origin}});if(error)throw error;setMessage(data.session?'가입 완료. 바로 이용할 수 있습니다.':'이메일 인증 링크를 확인한 뒤 로그인해 주세요.');}
  else {const {error}=await supabase.auth.signInWithPassword({email:email.trim(),password});if(error)throw error;}
 }catch(e){setMessage(errText(e));}finally{setBusy(false)}}
 return <div className="guest"><header><Brand/><span className="private"><LockKeyhole size={14}/> 회원 전용 공간</span></header><div className="guest-layout"><section className="guest-hero"><div><span className="hero-note">OUR LITTLE WORLD</span><h1>우리의 하루,<br/>함께 남기는 추억.</h1><p>멀리 있어도 언제나 마음은 한곳에.<br/>가족의 소중한 이야기를 이곳에 모아요.</p></div></section><section className="guest-form"><div className="lock-circle"><LockKeyhole size={25}/></div>
 {!supabase?<><h2>가족 공간을 준비하고 있어요</h2><p>새 Supabase 프로젝트 연결 및 SQL 설정 후 실제 가입과 로그인이 활성화됩니다.</p><span className="notice">관리자 설정이 필요합니다.</span></>:session?<><h2>{member?.status==='blocked'?'접근이 제한되었습니다':'가족 확인 중입니다'}</h2><p>{member?.status==='blocked'?'관리자에게 문의해 주세요.':'이메일 인증이 완료되면 바로 게시판과 사진첩을 이용할 수 있습니다.'}</p><button className="primary" onClick={()=>void refresh()}><RefreshCw size={16}/> 가입 상태 확인</button><button className="quiet" onClick={()=>void onOut()}>로그아웃</button></>:<>
 <h2>{signup?'가족 회원가입':'다시 만나 반가워요'}</h2><p>{signup?'이메일을 인증하면 즉시 이용할 수 있습니다.':'가족 전용 계정으로 로그인해 주세요.'}</p><form onSubmit={submit} className="form">
 {signup&&<label>가족 이름 / 닉네임<input required maxLength={40} value={nickname} onChange={e=>setNickname(e.target.value)} placeholder="예: 아빠"/></label>}
 <label>이메일<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com"/></label>
 <label>비밀번호<input required type="password" minLength={8} autoComplete={signup?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="8자 이상"/></label>
 <button className="primary" disabled={busy}>{busy?'처리 중…':signup?'회원가입':'로그인'}</button></form><button className="quiet" onClick={()=>{setSignup(!signup);setMessage('')}}>{signup?'이미 계정이 있나요? 로그인':'처음이신가요? 가족 회원가입'}</button>{message&&<div role="status" className="notice">{message}</div>}</>}
 </section></div><footer>OUR FAMILY · 가족의 기록은 로그인한 회원에게만 공개됩니다.</footer></div>
}

export default function Home(){
 const [session,setSession]=useState<Session|null>(null),[member,setMember]=useState<Member|null>(null),[checking,setChecking]=useState(true),[message,setMessage]=useState(''),[view,setView]=useState('home'),[mobile,setMobile]=useState(false);
 const [members,setMembers]=useState<Member[]>([]),[adminMembers,setAdminMembers]=useState<Member[]>([]),[posts,setPosts]=useState<Post[]>([]),[comments,setComments]=useState<Comment[]>([]),[likes,setLikes]=useState<Like[]>([]),[chats,setChats]=useState<Chat[]>([]),[settings,setSettings]=useState<Settings>({id:1,family_name:'OUR FAMILY'});
 const [selected,setSelected]=useState<string|null>(null),[compose,setCompose]=useState(false),[editPost,setEditPost]=useState<Post|null>(null),[search,setSearch]=useState(''),[title,setTitle]=useState(''),[body,setBody]=useState(''),[board,setBoard]=useState('free'),[eventDate,setEventDate]=useState(''),[file,setFile]=useState<File|null>(null),[removeMedia,setRemoveMedia]=useState(false),[busy,setBusy]=useState(false);
 const [commentText,setCommentText]=useState(''),[reply,setReply]=useState<string|null>(null),[chatText,setChatText]=useState(''),[familyName,setFamilyName]=useState('OUR FAMILY');
 const me=session?.user.id,approved=member?.status==='approved',admin=approved&&member?.role==='admin',active=useRef<string|null>(null);
 const music=useBackgroundMusic(approved);
 const [allBoards,setAllBoards]=useState<FamilyBoard[]>([]),[boardsLoaded,setBoardsLoaded]=useState(false);
 const boards=allBoards.filter(b=>b.active).map(b=>({...b,icon:boardIcon(b.icon)}));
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
 function clear(){setAllBoards([]);setBoardsLoaded(false);setMember(null);setMembers([]);setAdminMembers([]);setPosts([]);setComments([]);setLikes([]);setChats([]);setSelected(null);setCompose(false);setEditPost(null);setTitle('');setBody('');setFile(null);setCommentText('');setChatText('');setView('home');setSettings({id:1,family_name:'OUR FAMILY'});}
 useEffect(()=>{if(!supabase){setChecking(false);return}const client=supabase;
  const {data:{subscription}}=client.auth.onAuthStateChange((_event,s)=>{if(active.current!==s?.user.id){active.current=s?.user.id||null;clear()}setSession(s);setChecking(false)});
  return()=>subscription.unsubscribe();
 },[]);
 async function refreshMember(register=false){
  if(!supabase||!me)return;const client=supabase,id=me;
  try {if(register){const {error}=await client.rpc('family_register');if(error)throw error;}
  const {data,error}=await client.from('family_members').select('id,nickname,status,role').eq('id',id).maybeSingle();if(error)throw error;
  if(active.current===id){setMember(data as Member|null);setMessage('');if(data?.status!=='approved'){setPosts([]);setComments([]);setLikes([]);setChats([]);setMembers([]);setAdminMembers([]);setSelected(null);setCompose(false);setFile(null);}}}
  catch(e){if(active.current===id){setMember(null);setMessage(errText(e));}}
 }
 useEffect(()=>{if(!me)return;void refreshMember(true);const timer=setInterval(()=>void refreshMember(false),8000);return()=>clearInterval(timer)},[me]);
 async function refreshData(){
  if(!supabase||!me||!approved)return;const id=me,client=supabase;
  const results=await Promise.all([client.from('family_posts').select('*').order('created_at',{ascending:false}).limit(1000),client.from('family_comments').select('*').order('created_at',{ascending:true}).limit(5000),client.from('family_likes').select('post_id,member_id').limit(5000),client.from('family_members').select('id,nickname,status,role'),client.from('family_settings').select('id,family_name').eq('id',1).maybeSingle()]);
  if(active.current!==id)return;const error=results.find(r=>r.error)?.error;if(error){setMessage(error.message);return}
  setPosts(results[0].data as Post[]);setComments(results[1].data as Comment[]);setLikes(results[2].data as Like[]);setMembers(results[3].data as Member[]);
  if(results[4].data)setSettings(results[4].data as Settings);
 }
 async function refreshChat(){if(!supabase||!approved||!me)return;const {data,error}=await supabase.from('family_chat').select('*').order('created_at',{ascending:false}).limit(100);if(active.current===me&&!error)setChats((data as Chat[]).reverse());}
 async function refreshAdmin(){if(!supabase||!admin||!me)return;const {data,error}=await supabase.rpc('family_admin_members');if(active.current===me){if(error)setMessage(error.message);else setAdminMembers(data as Member[]);}}
 useEffect(()=>{if(!approved||!me)return;void refreshData();const timer=setInterval(()=>void refreshData(),15000);return()=>clearInterval(timer)},[approved,me]);
 useEffect(()=>{if(!approved||view!=='chat'||!me)return;void refreshChat();const timer=setInterval(()=>void refreshChat(),3000);return()=>clearInterval(timer)},[approved,view,me]);
 useEffect(()=>{if(view==='admin'&&admin){void refreshAdmin();setFamilyName(settings.family_name);}},[view,admin]);
 const who=(id:string)=>id===me?member?.nickname||'나':members.find(m=>m.id===id)?.nickname||'가족';
 const navigate=(v:string)=>{setView(v);setSelected(null);setCompose(false);setSearch('');setMobile(false);setMessage('');setReply(null);};
 function startWrite(b?:string,p?:Post){const target=p?.board||b||(activeBoardIds.has('free')?'free':boards[0]?.id);if(!target||!activeBoardIds.has(target)){setMessage('사용 가능한 게시판이 없습니다.');return;}setBoard(target);setTitle(p?.title||'');setBody(p?.body||'');setEventDate(p?.event_date||'');setFile(null);setRemoveMedia(false);setEditPost(p||null);setCompose(true);setMessage('');}
 async function save(e:FormEvent){
  e.preventDefault();if(!supabase||!approved||!me||busy)return;setBusy(true);setMessage('');
  const client=supabase;let uploaded:string|null=null;
  try{
   if(!title.trim())throw new Error('제목을 입력해 주세요.');
   if(!activeBoardIds.has(board))throw new Error('현재 사용 가능한 게시판을 선택해 주세요.');
   if(['calendar','anniversary'].includes(board)&&!eventDate)throw new Error('날짜를 선택해 주세요.');
   let path=removeMedia?null:editPost?.media_path||null,kind=removeMedia?null:editPost?.media_type||null;
   if(file){const allowed=['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime'];if(!allowed.includes(file.type)||file.size>50*1024*1024)throw new Error('지원되는 사진 또는 영상(50MB 이하)을 선택해 주세요.');
    const ext=({ 'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif','video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov'} as Record<string,string>)[file.type];
    path=me+'/'+crypto.randomUUID()+'.'+ext;const {error}=await client.storage.from('family-media').upload(path,file,{contentType:file.type});if(error)throw error;uploaded=path;kind=file.type.startsWith('video/')?'video':'image';
   }
   if(board==='photo'&&kind!=='image')throw new Error('사진첩에는 사진을 첨부해 주세요.');
   if(board==='video'&&kind!=='video'&&!youtubeVideos(title+'\n'+body).length)throw new Error('영상첩에는 영상 파일 또는 유튜브 링크를 첨부해 주세요.');
   const payload={board,title:title.trim(),body:body.trim(),event_date:eventDate||null,media_path:path,media_type:kind,updated_at:new Date().toISOString()};
   const result=editPost?await client.from('family_posts').update(payload).eq('id',editPost.id).select('id').single():await client.from('family_posts').insert({...payload,author_id:me}).select('id').single();
   if(result.error)throw result.error;
   uploaded=null;
   if(editPost?.media_path&&editPost.media_path!==path)await client.storage.from('family-media').remove([editPost.media_path]);
   setCompose(false);setSelected(result.data.id);setView(board);await refreshData();
  }catch(e){if(uploaded)await client.storage.from('family-media').remove([uploaded]);setMessage(errText(e));}
  finally{setBusy(false)}
 }
 async function removePost(p:Post){if(!supabase||!confirm('이 게시글과 댓글을 삭제할까요?'))return;const {error}=await supabase.from('family_posts').delete().eq('id',p.id).select('id').single();if(error){setMessage(error.message);return}if(p.media_path)await supabase.storage.from('family-media').remove([p.media_path]);setSelected(null);await refreshData()}
 async function like(p:Post){if(!supabase||!me||busy)return;setBusy(true);const has=likes.some(l=>l.post_id===p.id&&l.member_id===me);const {error}=has?await supabase.from('family_likes').delete().eq('post_id',p.id).eq('member_id',me):await supabase.from('family_likes').insert({post_id:p.id,member_id:me});if(error)setMessage(error.message);await refreshData();setBusy(false)}
 async function addComment(e:FormEvent,p:Post){e.preventDefault();if(!supabase||!commentText.trim()||busy)return;setBusy(true);const {error}=await supabase.from('family_comments').insert({post_id:p.id,body:commentText.trim(),parent_id:reply});if(error)setMessage(error.message);else{setCommentText('');setReply(null);await refreshData()}setBusy(false)}
 async function sendChat(e:FormEvent){e.preventDefault();if(!supabase||!chatText.trim()||busy)return;setBusy(true);const {error}=await supabase.from('family_chat').insert({body:chatText.trim()});if(error)setMessage(error.message);else{setChatText('');await refreshChat()}setBusy(false)}
 async function setStatus(id:string,status:string){if(!supabase||!admin)return;const {error}=await supabase.rpc('family_set_status',{target:id,new_status:status});if(error)setMessage(error.message);else{await refreshAdmin();await refreshData()}}
 async function saveSettings(e:FormEvent){e.preventDefault();if(!supabase||!admin)return;const {error}=await supabase.from('family_settings').update({family_name:familyName.trim()||'OUR FAMILY'}).eq('id',1);if(error)setMessage(error.message);else{setMessage('가족 설정을 저장했습니다.');await refreshData()}}
 async function out(){if(supabase)await supabase.auth.signOut();active.current=null;clear();setSession(null);}
 const current=posts.find(p=>p.id===selected&&activeBoardIds.has(p.board)),filtered=posts.filter(p=>activeBoardIds.has(p.board)&&(view==='home'||p.board===view)&&(!search||[p.title,p.body,who(p.author_id)].join(' ').toLowerCase().includes(search.toLowerCase())));
 const upcoming=posts.filter(p=>activeBoardIds.has(p.board)&&p.event_date&&p.event_date>=localDay()).sort((a,b)=>(a.event_date||'').localeCompare(b.event_date||'')).slice(0,4);
 useEffect(()=>{if(boardsLoaded&&!['home','admin','chat'].includes(view)&&!allBoards.some(b=>b.id===view&&b.active)){setView('home');setSelected(null);setCompose(false);}},[boardsLoaded,allBoards,view]);
 const open=(p:Post)=>{setSelected(p.id);setView(p.board);setReply(null);setCommentText('');setMessage('')};
 function postRow(p:Post){return <button key={p.id} className="post-row" onClick={()=>open(p)}><span className={'post-board '+boardTone(p.board)}>{boardName(p.board)}</span><div><b>{p.title}</b><small>{who(p.author_id)} · {fmt(p.created_at)} {p.event_date?' · '+p.event_date:''}</small></div><span className="post-count"><Heart size={13}/>{likes.filter(l=>l.post_id===p.id).length}<MessageCircle size={13}/>{comments.filter(c=>c.post_id===p.id).length}</span><ChevronRight size={15}/></button>}
 function commentRow(c:Comment,level=0):React.ReactNode{return <div key={c.id} className={'comment'+(level?' child':'')}><div className="comment-head"><b>{who(c.author_id)}</b><small>{fmt(c.created_at)}</small></div><p>{c.body}</p><button className="text-link" onClick={()=>setReply(c.id)}>답글</button>{(c.author_id===me||admin)&&<button className="text-link" onClick={async()=>{if(supabase&&confirm('댓글을 삭제할까요?')){const {error}=await supabase.from('family_comments').delete().eq('id',c.id);if(error)setMessage(error.message);else await refreshData()}}}>삭제</button>}{level<6&&comments.filter(x=>x.parent_id===c.id).map(x=>commentRow(x,level+1))}</div>}
 if(checking)return <main className="loading"><Brand/><p>가족 공간을 확인하는 중…</p></main>;
 if(!session||!approved)return <><Guest session={session} member={member} refresh={()=>refreshMember(true)} onOut={out}/>{message&&<div className="global-notice" role="status">{message}</div>}</>;
 return <div className="site"><header className="topbar"><button className="mobile-toggle icon-button" onClick={()=>setMobile(!mobile)} aria-label="메뉴 열기">{mobile?<X/>:<Menu/>}</button><button className="brand-button" onClick={()=>navigate('home')}><Brand/></button><span className="private"><LockKeyhole size={14}/> 회원 전용</span><BackgroundMusic config={music.config}/><div className="top-right"><span className="avatar"><UserRound size={17}/></span><b>{member.nickname}</b><button className="icon-button" onClick={()=>void out()} title="로그아웃"><LogOut size={18}/></button></div></header>
 <div className="site-body"><aside className={'sidebar'+(mobile?' mobile-open':'')}><button className={'nav-item '+(view==='home'?'active':'')} onClick={()=>navigate('home')}><House size={19}/> 홈</button><div className="nav-label">가족 공간</div>{boards.map(b=><button className={'nav-item board-nav tone-'+b.color+' '+(view===b.id?'active':'')} key={b.id} onClick={()=>navigate(b.id)}><b.icon size={18}/>{b.name}</button>)}<div className="nav-label">함께하기</div><button className={'nav-item '+(view==='chat'?'active':'')} onClick={()=>navigate('chat')}><MessageCircle size={19}/> 가족 채팅</button>{admin&&<button className={'nav-item admin-nav '+(view==='admin'?'active':'')} onClick={()=>navigate('admin')}><ShieldCheck size={19}/> 가족 관리</button>}<div className="sidebar-foot"><LockKeyhole size={14}/> 이메일 인증 회원만 이용할 수 있어요.</div></aside>
 <main className="main" data-tone={compose?boardTone(board):boardTone(current?.board||view)}>
 {message&&<div className="notice" role="status">{message}<button aria-label="닫기" onClick={()=>setMessage('')}><X size={16}/></button></div>}
 {compose?<section className="panel"><div className="section-head"><h2>{editPost?'글 수정':'새 이야기'}</h2><button className="icon-button" onClick={()=>setCompose(false)}><X/></button></div><form className="form" onSubmit={save}><label>게시판<select value={board} onChange={e=>setBoard(e.target.value)}>{boards.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label><label>제목<input required maxLength={150} value={title} onChange={e=>setTitle(e.target.value)}/></label><label>내용 (유튜브 주소를 붙여 넣으면 자동 미리보기)<textarea rows={7} maxLength={20000} value={body} onChange={e=>setBody(e.target.value)}/></label>{['calendar','anniversary','travel'].includes(board)&&<label>날짜<input type="date" value={eventDate} onChange={e=>setEventDate(e.target.value)}/></label>}<label className="upload"><Upload size={20}/> 사진·영상 첨부 (최대 50MB)<input type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime" onChange={e=>setFile(e.target.files?.[0]||null)}/></label>{editPost?.media_path&&<label className="check"><input type="checkbox" checked={removeMedia} onChange={e=>setRemoveMedia(e.target.checked)}/> 기존 첨부파일 제거</label>}<div className="actions"><button type="button" className="secondary" onClick={()=>setCompose(false)}>취소</button><button className="primary" disabled={busy}>{busy?'저장 중…':'저장하기'}</button></div></form></section>:
 current?<section className="panel"><button className="text-link back" onClick={()=>{setSelected(null);setReply(null);}}><ArrowLeft size={17}/> 목록</button><div className="post-detail"><span className={'post-board '+boardTone(current.board)}>{boardName(current.board)}</span><h1>{current.title}</h1><small>{who(current.author_id)} · {fmt(current.created_at)} {current.event_date&&' · '+current.event_date}</small><p>{current.body}</p>{postYoutubeVideos(current).map(v=><YoutubePlayer key={v.id} video={v}/>)}{current.media_path&&<div className="post-media"><SignedMedia path={current.media_path} type={current.media_type}/></div>}<div className="actions"><button className={'secondary '+(likes.some(l=>l.post_id===current.id&&l.member_id===me)?'liked':'')} disabled={busy} onClick={()=>void like(current)}><Heart size={17}/> 좋아요 {likes.filter(l=>l.post_id===current.id).length}</button>{current.author_id===me&&<button className="secondary" onClick={()=>startWrite(undefined,current)}>수정</button>}{(current.author_id===me||admin)&&<button className="secondary" onClick={()=>void removePost(current)}><Trash2 size={15}/> 삭제</button>}</div></div><h3>댓글 {comments.filter(c=>c.post_id===current.id).length}</h3>{comments.filter(c=>c.post_id===current.id&&!c.parent_id).map(c=>commentRow(c))}<form className="comment-form" onSubmit={e=>addComment(e,current)}>{reply&&<div className="reply-note">답글 작성 중 <button type="button" onClick={()=>setReply(null)}>취소</button></div>}<textarea required maxLength={3000} value={commentText} onChange={e=>setCommentText(e.target.value)} placeholder="따뜻한 댓글을 남겨 주세요."/><button className="primary" disabled={busy}><Send size={16}/> 등록</button></form></section>:
 view==='home'?<><div className="hero"><div><span className="hero-note">OUR LITTLE WORLD</span><h1>{settings.family_name==='OUR FAMILY'?'우리 가족의 하루':settings.family_name}</h1><p>오늘도 함께 쌓아가는 소중한 추억.</p><button className="hero-button" onClick={()=>startWrite()}><Plus size={17}/> 이야기 남기기</button></div></div><div className="section-head"><h2>우리 가족 공간</h2></div>{!boardsLoaded&&<p className="muted">게시판을 불러오는 중입니다.</p>}<div className="board-grid">{boards.map(b=><button className={'board-card tone-'+b.color} key={b.id} onClick={()=>navigate(b.id)}><span className={'board-icon '+b.color}><b.icon size={24}/></span><b>{b.name}</b><small>{posts.filter(p=>p.board===b.id).length}개 이야기</small><ChevronRight size={16}/></button>)}</div><section className="panel"><div className="section-head"><h2>최근 이야기</h2><button className="text-link" onClick={()=>navigate(boards[0]?.id||'home')}>게시판 <ChevronRight size={14}/></button></div>{filtered.length?filtered.slice(0,8).map(postRow):<div className="empty"><NotebookPen size={27}/><p>아직 이야기가 없어요. 첫 추억을 남겨 주세요.</p></div>}</section></>:
 view==='chat'?<section className="panel chat-panel"><div className="section-head"><h2>가족 채팅</h2><span className="private"><LockKeyhole size={13}/> 비공개 · 자동 갱신</span></div><div className="chat-list">{!chats.length&&<div className="empty">가족에게 먼저 인사해 보세요.</div>}{chats.map(c=><div className={'chat-message '+(c.author_id===me?'mine':'')} key={c.id}><small>{who(c.author_id)} · {fmt(c.created_at)}</small><p>{c.body}</p></div>)}</div><form className="chat-form" onSubmit={sendChat}><input required value={chatText} onChange={e=>setChatText(e.target.value)} maxLength={3000} placeholder="메시지 보내기"/><button className="primary" disabled={busy}><Send size={18}/> 전송</button></form></section>:
 view==='admin'&&admin?<section className="panel"><div className="section-head"><h2>가족 관리</h2><button className="secondary" onClick={()=>void refreshAdmin()}><RefreshCw size={15}/> 새로고침</button></div><p className="muted">이메일 인증을 마친 회원은 자동 가입됩니다. 필요하면 계정을 차단하거나 다시 허용할 수 있습니다.</p><div className="admin-list">{adminMembers.map(m=><div key={m.id}><div><b>{m.nickname}</b><small>{m.email} · {m.role==='admin'?'관리자':m.status==='approved'?'가입 완료':m.status==='blocked'?'차단됨':'가입 대기'}</small></div>{m.role!=='admin'&&<div className="actions"><button className="secondary" onClick={()=>void setStatus(m.id,'approved')}>허용</button><button className="secondary" onClick={()=>void setStatus(m.id,'blocked')}>차단</button></div>}</div>)}</div><h3>가족 홈페이지 설정</h3><form className="form" onSubmit={saveSettings}><label>홈페이지 이름<input required maxLength={60} value={familyName} onChange={e=>setFamilyName(e.target.value)}/></label><button className="primary">설정 저장</button></form><BoardAdmin boards={allBoards} onChange={refreshBoards}/><AdminMusic config={music.config} onChange={music.setConfig} error={music.error}/></section>:
 <section className="panel"><div className="section-head"><h2>{boardName(view)}</h2><button className="primary" onClick={()=>startWrite(view)}><Plus size={16}/> 글쓰기</button></div><div className="search"><Search size={17}/><input placeholder="제목, 내용, 글쓴이 검색" value={search} onChange={e=>setSearch(e.target.value)}/></div>{filtered.length?(['photo','video'].includes(view)?<div className="gallery">{filtered.map(p=><div className="gallery-card" key={p.id}>{p.media_path&&<SignedMedia path={p.media_path} type={p.media_type}/>}<button onClick={()=>open(p)}><b>{p.title}</b><small>{who(p.author_id)} · {fmt(p.created_at)}</small></button></div>)}</div>:filtered.map(postRow)):<div className="empty"><NotebookPen size={28}/><p>아직 게시글이 없습니다.</p><button className="secondary" onClick={()=>startWrite(view)}>첫 이야기 남기기</button></div>}</section>}
 </main><aside className="rightbar"><section className="side-card profile"><span className="avatar large"><UserRound size={26}/></span><b>{member.nickname}님, 반가워요.</b><small>우리 가족의 행복한 기록</small><button className="secondary" onClick={()=>startWrite()}><Plus size={16}/> 새 글 작성</button></section><section className="side-card"><div className="section-head"><b>다가오는 가족 일정</b><CalendarDays size={17}/></div>{upcoming.length?upcoming.map(p=><button className="event" key={p.id} onClick={()=>open(p)}><strong>{p.event_date?.slice(5).replace('-','/')}</strong><span>{p.title}</span></button>):<small className="muted">등록된 일정이 없어요.</small>}<button className="text-link" onClick={()=>navigate('calendar')}>일정 모두 보기</button></section><section className="side-card"><b>가족 채팅</b><small>멀리 있어도 함께 대화해요.</small><button className="primary" onClick={()=>navigate('chat')}><MessageCircle size={17}/> 채팅방 입장</button></section></aside></div><footer>OUR FAMILY · 사랑하는 가족의 기록</footer></div>
}
