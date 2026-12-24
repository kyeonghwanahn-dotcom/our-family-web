'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Music,Volume2,VolumeX,Settings2,ChevronUp,ChevronDown,Trash2,Plus} from 'lucide-react';
import {supabase} from '../lib/supabase';
const readableError=(err:unknown,fallback:string)=>err&&typeof err==='object'&&'message' in err?String(err.message):fallback;
import './family-bgm.css';

const BUCKET='family-background-music', TABLE='family_bgm_settings';
const LIMIT=6*1024*1024;
type Track={id:string;title:string;path:string};
type Config={id:number;enabled:boolean;tracks:Track[];revision:number};

const getPref=(key:string)=>{try{return localStorage.getItem(key)}catch{return null}};
const setPref=(key:string,value:string)=>{try{localStorage.setItem(key,value)}catch{}};


export function useBackgroundMusic(approved:boolean){
  const [config,setConfig]=useState<Config|null>(null),[error,setError]=useState('');
  useEffect(()=>{
    if(!approved||!supabase){setConfig(null);setError('');return;}
    const client=supabase;let active=true,running=false;
    async function refresh(){
      if(!active||running)return;running=true;
      try{
        const {data,error:err}=await client.from(TABLE).select('id,enabled,tracks,revision').eq('id',1).single();
        if(err)throw err;
        if(active){setConfig(prev=>prev&&prev.revision>data.revision?prev:data as Config);setError('');}
      }catch{if(active)setError('배경음악 설정을 불러올 수 없습니다. SQL 설치 여부를 확인하세요.');}
      finally{running=false;}
    }
    void refresh();
    const timer=window.setInterval(refresh,30000);
    document.addEventListener('visibilitychange',refresh);
    return()=>{active=false;clearInterval(timer);document.removeEventListener('visibilitychange',refresh)};
  },[approved]);
  return {config,setConfig,error};
}

export function BackgroundMusic({config}:{config:Config|null}){
  const audio=useRef<HTMLAudioElement>(null),want=useRef(true),[playing,setPlaying]=useState(false),[volume,setVolume]=useState(.12),[trackId,setTrackId]=useState(''),[open,setOpen]=useState(false),[initialized,setInitialized]=useState(false),[message,setMessage]=useState('');
  const tracks=(config?.tracks||[]).map(t=>t.path==='builtin'?{...t,title:'환희의 송가 · Gentle Orchestra'}:t);
  const track=tracks.find(t=>t.id===trackId)||tracks[0];
  const [signed,setSigned]=useState<{path:string;url:string}|null>(null);
  const path=config?.enabled&&track?track.path:'';
  const src=path==='builtin'?'/bgm/ode-to-joy-orchestra.mp3':signed?.path===path?signed.url:'';
  useEffect(()=>{
    if(!path||path==='builtin'||!supabase){setSigned(null);return;}
    const client=supabase;let live=true;setSigned(null);
    const load=async()=>{const {data,error}=await client.storage.from(BUCKET).createSignedUrl(path,3600);if(live){if(error)setMessage('음원을 불러올 수 없습니다.');else if(data?.signedUrl)setSigned({path,url:data.signedUrl});}};
    void load();const timer=setInterval(load,50*60*1000);return()=>{live=false;clearInterval(timer)};
  },[path]);
  useEffect(()=>{const pause=()=>{want.current=false;audio.current?.pause();};window.addEventListener('family-media-play',pause);return()=>window.removeEventListener('family-media-play',pause)},[]);
  useEffect(()=>{
    want.current=getPref('family-bgm-enabled')!=='off';
    const stored=getPref('family-bgm-volume');
    if(stored!==null&&Number.isFinite(Number(stored)))setVolume(Math.min(1,Math.max(0,Number(stored))));
    setInitialized(true);
  },[]);
  useEffect(()=>{if(audio.current)audio.current.volume=volume},[volume]);
  function play(){const el=audio.current;if(!el||!src||!want.current)return;void el.play().catch(()=>{/* A first user gesture may be required. */});}
  useEffect(()=>{
    if(!initialized||!src){audio.current?.pause();return;}
    setMessage('');
    if(want.current)play();
    // Retry from a real first interaction, but never override explicit OFF.
    function unlock(e:Event){
      if(!want.current||!src||!audio.current?.paused|| (e.target instanceof Element&&e.target.closest('.bgm-widget')))return;
      if(e instanceof KeyboardEvent&&e.key!=='Enter'&&e.key!==' ')return;
      play();
    }
    document.addEventListener('click',unlock,true);
    document.addEventListener('keydown',unlock,true);
    return()=>{document.removeEventListener('click',unlock,true);document.removeEventListener('keydown',unlock,true)};
  },[src,initialized]);
  function toggle(){
    const el=audio.current;if(!el||!src)return;
    if(!el.paused){want.current=false;setPref('family-bgm-enabled','off');el.pause();}
    else{want.current=true;setPref('family-bgm-enabled','on');setMessage('');play();}
  }
  function next(){if(!tracks.length)return;const i=tracks.findIndex(t=>t.id===track?.id);setTrackId(tracks[(i+1)%tracks.length].id);}
  return <div className="bgm-widget">
    <audio ref={audio} src={src||undefined} preload="none" loop={tracks.length===1} onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onEnded={next} onError={()=>{setPlaying(false);if(src)setMessage('음원을 재생할 수 없습니다.');}}/>
    {src&&<><button type="button" className={'bgm-toggle '+(playing?'bgm-playing':'')} onClick={toggle} aria-label={playing?'배경음악 끄기':'배경음악 켜기'} aria-pressed={playing} title={track?.title}>{playing?<Volume2 size={15}/>:<VolumeX size={15}/>} BGM {playing?'ON':'OFF'}</button>
    <button type="button" className="bgm-settings" onClick={()=>setOpen(!open)} aria-expanded={open} aria-label="배경음악 볼륨 설정"><Settings2 size={15}/></button>
    {open&&<div className="bgm-pop"><strong><Music size={15}/> {track?.title}</strong><label>볼륨 <span>{Math.round(volume*100)}%</span><input type="range" min="0" max="100" value={Math.round(volume*100)} onChange={e=>{const v=Number(e.target.value)/100;setVolume(v);setPref('family-bgm-volume',String(v));}}/></label>{tracks.length>1&&<button className="secondary" type="button" onClick={next}>다음 곡</button>}<small>{message||'모바일에서는 기기 볼륨 버튼으로 조절할 수 있습니다.'}</small></div>}</>}
  </div>;
}

type Draft=Track&{file?:File};
export function AdminMusic({config,onChange,error}:{config:Config|null;onChange:(c:Config)=>void;error:string}){
  const [tracks,setTracks]=useState<Draft[]>([]),[enabled,setEnabled]=useState(true),[revision,setRevision]=useState<number|null>(null),[busy,setBusy]=useState(false),[status,setStatus]=useState('');
  useEffect(()=>{if(config&&revision===null){setTracks(config.tracks);setEnabled(config.enabled);setRevision(config.revision);}},[config,revision]);
  function reset(){if(config){setTracks(config.tracks);setEnabled(config.enabled);setRevision(config.revision);setStatus('');}}
  function valid(file:File){if(!/\.mp3$/i.test(file.name)||file.size===0||file.size>LIMIT){setStatus('MP3 파일만 가능하며 크기는 곡당 6MB 이하입니다.');return false;}return true}
  function add(files:FileList|null){if(!files)return;const list=Array.from(files);if(tracks.length+list.length>10){setStatus('최대 10곡까지 등록할 수 있습니다.');return;}if(!list.every(valid))return;setTracks(prev=>[...prev,...list.map(file=>({id:crypto.randomUUID(),title:file.name.replace(/\.mp3$/i,'').slice(0,80),path:'',file}))]);setStatus('저장하면 등록됩니다.');}
  function move(i:number,to:number){setTracks(prev=>{const next=[...prev];[next[i],next[to]]=[next[to],next[i]];return next;});}
  async function save(e:FormEvent){
    e.preventDefault();if(!supabase||!config||busy||revision===null)return;
    if(tracks.some(t=>!t.title.trim())){setStatus('모든 곡의 제목을 입력하세요.');return;}
    if(config.revision!==revision){setStatus('다른 관리자가 설정을 변경했습니다. 최신 설정을 불러온 뒤 다시 수정해 주세요.');return;}
    const client=supabase;const newPaths:string[]=[];let commitStarted=false;
    setBusy(true);setStatus('저장 중…');
    try{
      const next:Track[]=[];
      for(const t of tracks){
        let path=t.path;
        if(t.file){
          path='tracks/'+crypto.randomUUID()+'.mp3';
          const {error}=await client.storage.from(BUCKET).upload(path,t.file,{contentType:'audio/mpeg',upsert:false,cacheControl:'3600'});
          if(error)throw error;newPaths.push(path);
        }
        next.push({id:t.id,title:t.title.trim(),path});
      }
      commitStarted=true;
      const {data,error:err}=await client.from(TABLE).update({enabled,tracks:next,revision:revision+1}).eq('id',1).eq('revision',revision).select('id,enabled,tracks,revision').maybeSingle();
      if(err)throw err;
      if(!data){
        commitStarted=false;
        throw new Error('설정이 변경되었거나 관리자 권한이 없습니다. 최신 설정을 다시 불러오세요.');
      }
      const old=config.tracks.map(t=>t.path).filter(p=>p!=='builtin'&&!next.some(t=>t.path===p));
      onChange(data as Config);setTracks(next);setRevision(data.revision);setStatus('배경음악 설정을 저장했습니다.');
      // Unique uploaded filenames avoid stale caches and replace only after settings commit.
      if(old.length){const result=await client.storage.from(BUCKET).remove(old);if(result.error)setStatus('저장 완료. 이전 음원 파일 정리는 관리자 확인이 필요합니다.');}
    }catch(err){
      if(!commitStarted&&newPaths.length)await client.storage.from(BUCKET).remove(newPaths);
      setStatus(readableError(err,'저장하지 못했습니다.')+(commitStarted?' 저장 결과가 불확실하면 새로고침 후 확인하세요.':''));
    }finally{setBusy(false);}
  }
  return <section className="bgm-admin"><h3><Music size={17}/> 배경음악 관리</h3>
    {!supabase?<p className="demo-info">실제 음원 업로드는 Supabase 연결 후 사용할 수 있습니다.</p>:error&&!config?<p className="media-error">{error}</p>:!config?<p>불러오는 중…</p>:<form onSubmit={save} className="form">
      <fieldset disabled={busy} className="bgm-fieldset"><label className="bgm-enabled"><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/> 홈페이지 배경음악 사용</label>
      <p className="stats-explanation">MP3 · 곡당 6MB · 최대 10곡. 위에서부터 순서대로 반복 재생됩니다. 사용 권한이 있는 음원만 등록하세요.</p>
      {tracks.map((t,i)=><div className="bgm-track" key={t.id}>
        <label>곡 제목<input value={t.title} maxLength={80} required onChange={e=>setTracks(prev=>prev.map(x=>x.id===t.id?{...x,title:e.target.value}:x))}/></label>
        <div className="bgm-track-actions"><button type="button" className="secondary" disabled={i===0} onClick={()=>move(i,i-1)} aria-label="위로 이동"><ChevronUp size={16}/></button><button type="button" className="secondary" disabled={i===tracks.length-1} onClick={()=>move(i,i+1)} aria-label="아래로 이동"><ChevronDown size={16}/></button><label className="bgm-replace">음원 교체<input type="file" accept=".mp3,audio/mpeg" onChange={e=>{const f=e.target.files?.[0];if(f&&valid(f))setTracks(prev=>prev.map(x=>x.id===t.id?{...x,file:f}:x));e.target.value='';}}/></label><button type="button" className="secondary" aria-label="곡 삭제" onClick={()=>setTracks(prev=>prev.filter(x=>x.id!==t.id))}><Trash2 size={15}/></button></div>
        <small>{t.file?'업로드 예정: '+t.file.name:t.path==='builtin'?'기본 연주곡':'등록된 음원'}</small>
      </div>)}
      <label className="bgm-add"><Plus size={16}/> MP3 추가<input type="file" multiple accept=".mp3,audio/mpeg" onChange={e=>{add(e.target.files);e.target.value='';}}/></label>
      </fieldset><div className="bgm-save"><button className="primary" disabled={busy}>{busy?'저장 중…':'설정 저장'}</button><button type="button" className="secondary" disabled={busy} onClick={reset}>최신 설정 불러오기</button></div>
      {status&&<p role="status" className="stats-explanation">{status}</p>}
      {config.revision!==revision&&<p className="media-error">새 설정이 도착했습니다. 최신 설정을 불러오세요.</p>}
    </form>}
  </section>;
}
