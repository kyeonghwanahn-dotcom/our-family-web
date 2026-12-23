'use client';
import {useEffect,useState,useRef} from 'react';
import {RotateCw,Play,Pause,Volume2,VolumeX,Maximize} from 'lucide-react';

type Props={src:string;mediaKey:string;thumbnail?:boolean;onPlay?:()=>void;onError?:()=>void};
const time=(seconds:number)=>{const n=Math.max(0,Math.floor(Number.isFinite(seconds)?seconds:0));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')};
// Use the browser's presentation dimensions, including supported file rotation metadata.
// A manual correction handles videos whose pixels were actually recorded sideways.
export function OrientedVideo({src,mediaKey,thumbnail=false,onPlay,onError}:Props){
 const video=useRef<HTMLVideoElement>(null),root=useRef<HTMLDivElement>(null);
 const [angle,setAngle]=useState(0),[size,setSize]=useState({w:16,h:9});
 const [playing,setPlaying]=useState(false),[position,setPosition]=useState(0),[duration,setDuration]=useState(0),[muted,setMuted]=useState(false),[message,setMessage]=useState('');
 const [expanded,setExpanded]=useState(false);
 const key='video-orientation-v1:'+mediaKey;
 useEffect(()=>{let n=0;try{n=Number(localStorage.getItem(key));}catch{}setAngle([0,90,180,270].includes(n)?n:0);setSize({w:16,h:9});setPosition(0);setDuration(0);setPlaying(false);setMessage('');},[key]);
 useEffect(()=>{if(!expanded)return;const close=(e:KeyboardEvent)=>{if(e.key==='Escape')setExpanded(false)};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close)},[expanded]);
 const rotate=()=>{const next=(angle+90)%360;setAngle(next);try{localStorage.setItem(key,String(next))}catch{}};
 const sideways=angle===90||angle===270,ratio=sideways?size.h/size.w:size.w/size.h;
 const measure=()=>{const el=video.current;if(el&&el.videoWidth&&el.videoHeight){setSize({w:el.videoWidth,h:el.videoHeight});setDuration(Number.isFinite(el.duration)?el.duration:0)}};
 const toggle=()=>{const el=video.current;if(!el)return;if(el.paused){void el.play().catch(()=>setMessage('영상을 재생할 수 없습니다.'))}else el.pause()};
 const full=async()=>{if(expanded){setExpanded(false);return}if(root.current?.requestFullscreen){try{await root.current.requestFullscreen();return}catch{}}setExpanded(true)};
 const btn={display:'inline-flex',alignItems:'center',justifyContent:'center',gap:5,width:'auto',padding:'7px 9px',border:'1px solid #ccc',borderRadius:7,background:'#fff',color:'#333',fontSize:12,flexShrink:0,cursor:'pointer'} as const;
 return <div ref={root} style={{width:'100%',minWidth:0,margin:'0 auto 12px',...expanded?{position:'fixed',inset:0,zIndex:2000,background:'#151515',padding:12,display:'flex',flexDirection:'column',justifyContent:'center',boxSizing:'border-box'}:{}}}>
  <div style={{position:'relative',aspectRatio:String(ratio),width:'100%',maxWidth:expanded?'min(100%, calc('+100*ratio+'dvh - '+110*ratio+'px))':thumbnail?'min(100%, '+(240*ratio)+'px)':'min(100%, '+(620*ratio)+'px, '+(72*ratio)+'vh)',borderRadius:12,background:'#111',overflow:'hidden',margin:'0 auto'}}>
   <video ref={video} src={src} playsInline preload="metadata" controls={angle===0}
    aria-label="첨부 동영상"
    style={{position:'absolute',left:'50%',top:'50%',width:sideways?100/ratio+'%':'100%',height:sideways?100*ratio+'%':'100%',maxWidth:'none',maxHeight:'none',minWidth:0,minHeight:0,transform:'translate(-50%, -50%) rotate('+angle+'deg)',objectFit:'contain',aspectRatio:'auto',margin:0,borderRadius:0,display:'block'}}
    onLoadedMetadata={measure} onResize={measure} onDurationChange={measure}
    onPlay={()=>{setPlaying(true);onPlay?.()}} onPause={()=>setPlaying(false)} onEnded={()=>setPlaying(false)} onTimeUpdate={()=>setPosition(video.current?.currentTime||0)}
    onVolumeChange={()=>setMuted(!!video.current?.muted)} onError={()=>{setMessage('영상 파일을 재생할 수 없습니다.');onError?.()}} onClick={angle!==0?toggle:undefined}/>
   {angle!==0&&!playing&&<button type="button" aria-label="재생" onClick={toggle} style={{...btn,position:'absolute',top:'50%',left:'50%',transform:'translate(-50%,-50%)',borderRadius:999,width:56,height:56}}><Play fill="currentColor" size={24}/></button>}
  </div>
  <div style={{display:'flex',gap:6,alignItems:'center',justifyContent:'flex-end',flexWrap:'wrap',marginTop:7}}>
   {angle!==0&&<><button type="button" style={btn} onClick={toggle} aria-label={playing?'일시 정지':'재생'}>{playing?<Pause size={16}/>:<Play size={16}/>}</button><span style={{fontSize:11,color:expanded?'white':'inherit'}}>{time(position)} / {time(duration)}</span><input aria-label="영상 재생 위치" type="range" min={0} max={duration||1} step={0.1} value={Math.min(position,duration||1)} onChange={e=>{if(video.current)video.current.currentTime=Number(e.target.value)}} style={{flex:'1 1 80px',minWidth:60,width:80,margin:0}}/><button type="button" style={btn} aria-label={muted?'소리 켜기':'음소거'} onClick={()=>{if(video.current)video.current.muted=!video.current.muted}}>{muted?<VolumeX size={16}/>:<Volume2 size={16}/>}</button><button type="button" style={btn} onClick={()=>void full()} aria-label={expanded?'전체 화면 닫기':'전체 화면'}><Maximize size={16}/></button></>}
   <button type="button" style={btn} onClick={rotate} aria-label="영상 방향 90도 회전"><RotateCw size={15}/> 화면 회전{angle!==0?' '+angle+'°':''}</button>
   {expanded&&<button type="button" style={btn} onClick={()=>setExpanded(false)}>닫기</button>}
  </div>
  {message&&<p role="status" style={{fontSize:12,color:'#b44'}}>{message}</p>}
 </div>
}
