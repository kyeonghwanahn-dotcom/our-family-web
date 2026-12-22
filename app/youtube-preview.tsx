'use client';
import {useEffect,useRef,useState} from 'react';
import {Play,ExternalLink,Video} from 'lucide-react';
import {youtubeWatchUrl,type YoutubeVideo} from '../lib/youtube';
import './youtube-preview.css';

const titleCache=new Map<string,Promise<string|null>>();
function fetchTitle(id:string):Promise<string|null>{
  const cached=titleCache.get(id);if(cached)return cached;
  if(titleCache.size>=200){const first=titleCache.keys().next().value;if(first)titleCache.delete(first);}
  const task=fetch('/api/youtube-preview?id='+encodeURIComponent(id))
    .then(async r=>{if(!r.ok)throw new Error('metadata unavailable');const data=await r.json();return typeof data.title==='string'?data.title:null;})
    .catch(()=>{titleCache.delete(id);return null;});
  titleCache.set(id,task);return task;
}
function useVideoTitle(id:string){
  const ref=useRef<HTMLSpanElement>(null);
  const [value,setValue]=useState<{id:string;title:string|null}|null>(null);
  useEffect(()=>{
    let active=true;let observer:IntersectionObserver|undefined;
    const load=()=>{observer?.disconnect();void fetchTitle(id).then(title=>{if(active)setValue({id,title});});};
    if(typeof IntersectionObserver==='undefined'||!ref.current)load();
    else{observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))load();},{rootMargin:'180px'});observer.observe(ref.current);}
    return()=>{active=false;observer?.disconnect();};
  },[id]);
  return {ref,title:value?.id===id?value.title:null};
}
function Thumbnail({id}:{id:string}){
  const [attempt,setAttempt]=useState(0);
  return <span className="yt-thumb">
    {attempt<2?<img src={'https://i.ytimg.com/vi/'+id+'/'+(attempt===0?'hqdefault.jpg':'mqdefault.jpg')} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setAttempt(a=>a+1)}/>:<Video size={28} aria-hidden="true"/>}
    <span className="yt-playmark"><Play size={20} aria-hidden="true"/></span>
  </span>;
}
export function YoutubeListPreview({video,count=1}:{video:YoutubeVideo;count?:number}){
  const {ref,title}=useVideoTitle(video.id);
  return <span className="yt-list-preview" ref={ref}>
    <Thumbnail key={video.id} id={video.id}/>
    <span className="yt-list-copy"><span className="yt-kicker">{video.shorts?'YouTube Shorts':'YouTube'}{count>1?' · 영상 '+count+'개':''}</span><span className="yt-list-title">{title||'유튜브 영상 보기'}</span></span>
  </span>;
}
export function YoutubePlayer({video}:{video:YoutubeVideo}){
  const {ref,title}=useVideoTitle(video.id);
  const [playing,setPlaying]=useState(false);
  const label=title||(video.shorts?'유튜브 쇼츠':'유튜브 영상');
  return <div className={'yt-card '+(video.shorts?'yt-shorts':'')}>
    <span className="yt-card-heading" ref={ref}><span className="yt-kicker">{video.shorts?'YouTube Shorts':'YouTube'}</span><strong>{label}</strong></span>
    <div className="yt-screen">
      {playing?<iframe src={'https://www.youtube-nocookie.com/embed/'+video.id+'?autoplay=1&playsinline=1'} title={label} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/>:<button type="button" className="yt-start" aria-label={label+' 재생'} onClick={()=>{window.dispatchEvent(new Event("family-media-play"));setPlaying(true)}}><Thumbnail key={video.id} id={video.id}/></button>}
    </div>
    <a className="yt-external" href={youtubeWatchUrl(video)} target="_blank" rel="noopener noreferrer">유튜브에서 보기 <ExternalLink size={14}/></a>
  </div>;
}
