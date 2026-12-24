'use client';
import {useEffect,useState,useRef} from 'react';
import {MapPin,ExternalLink} from 'lucide-react';
import {supabase} from '../lib/supabase';

async function request(note?:string):Promise<string>{
 const token=(await supabase?.auth.getSession())?.data.session?.access_token;
 if(!token)throw Error('다시 로그인해 주세요.');
 const response=await fetch('/api/ship-location',{
  method:note===undefined?'GET':'PUT',cache:'no-store',
  headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
  body:note===undefined?undefined:JSON.stringify({note})
 });
 const data=await response.json();
 if(!response.ok||typeof data.note!=='string')throw Error(data.error||'로그인과 편집 권한을 확인해 주세요.');
 return data.note;
}
const button={fontSize:12,fontWeight:600,padding:'6px 10px',borderRadius:9,border:'1px solid #cbdeda',color:'#215956',background:'#fff',cursor:'pointer'};
export default function ShipLocation({admin}:{admin:boolean}){
 const [note,setNote]=useState(''),[draft,setDraft]=useState(''),[editing,edit]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false);
 const sequence=useRef(0);
 useEffect(()=>{
  if(editing)return;
  async function load(){
   if(document.hidden)return;
   const id=++sequence.current;
   try{const value=await request();if(id===sequence.current){setNote(value);setError('')}}
   catch(e){if(id===sequence.current)setError(e instanceof Error?e.message:'설명을 불러오지 못했습니다.')}
  }
  void load();
  const timer=setInterval(load,60000);
  document.addEventListener('visibilitychange',load);
  return()=>{sequence.current++;clearInterval(timer);document.removeEventListener('visibilitychange',load)};
 },[editing]);
 async function save(){
  if(!admin||busy)return;
  setBusy(true);setError('');setSaved(false);
  try{setNote(await request(draft));edit(false);setSaved(true)}
  catch(e){setError(e instanceof Error?e.message:'저장하지 못했습니다.')}
  finally{setBusy(false)}
 }
 return <div style={{display:'flex',alignItems:'center',gap:6,flexWrap:'wrap',minWidth:0,maxWidth:'100%',whiteSpace:'normal'}}>
  <a href="https://www.vesselfinder.com/?imo=9906922" target="_blank" rel="noopener noreferrer" aria-label="VesselFinder에서 선박 위치 보기 (새 창)" style={{...button,display:'inline-flex',alignItems:'center',gap:4,background:'#e5f4ee',textDecoration:'none'}}>
   <MapPin size={14}/>위치 보기<ExternalLink size={12}/>
  </a>
  {editing&&admin?<form style={{display:'flex',alignItems:'center',gap:5,flexWrap:'wrap',maxWidth:'100%'}} onSubmit={e=>{e.preventDefault();void save()}}>
   <input autoFocus aria-label="위치 설명" maxLength={500} placeholder="예) 파나마 운하를 지나 일본으로 항해 중" value={draft} disabled={busy} onChange={e=>setDraft(e.target.value)} style={{...button,fontSize:16,fontWeight:400,width:310,maxWidth:'100%',minWidth:0,boxSizing:'border-box',cursor:'text'}}/>
   <button style={{...button,background:'#22665f',color:'white'}} disabled={busy}>{busy?'저장 중…':'저장'}</button>
   <button type="button" style={button} disabled={busy} onClick={()=>{edit(false);setError('')}}>취소</button>
  </form>:<>
   {note&&<span style={{fontSize:13,overflowWrap:'anywhere',maxWidth:'min(100%, 32rem)',lineHeight:1.5}}>{note}</span>}
   {admin&&<button type="button" style={button} onClick={()=>{setDraft(note);setError('');setSaved(false);edit(true)}}>{note?'설명 수정':'설명 추가'}</button>}
  </>}
  {admin&&saved&&!editing&&!error&&<span role="status" style={{fontSize:12,color:'#22665f'}}>저장 완료</span>}
  {error&&<span role="alert" style={{color:'#9c412f'}}>{admin?error:'설명을 불러오지 못했습니다.'}</span>}
 </div>
}
