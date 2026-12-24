'use client';
import {useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {CalendarDays,X} from 'lucide-react';
import {supabase} from '../lib/supabase';

type Entry={date:string;text:string};
const samples=[
 {date:'2027-01-19',text:'중국 톈진 도착'},
 {date:'2027-01-23',text:'중국 출항'},
 {date:'2027-01-25',text:'여수 도착'}
];
const dateLabel=new Intl.DateTimeFormat('ko-KR',{year:'numeric',month:'long',day:'numeric',weekday:'short',timeZone:'UTC'});
async function schedule(items?:Entry[]):Promise<Entry[]>{
 const token=(await supabase?.auth.getSession())?.data.session?.access_token;
 if(!token)throw Error('다시 로그인해 주세요.');
 const res=await fetch('/api/ship-schedule',{
  method:items?'PUT':'GET',cache:'no-store',
  headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
  body:items?JSON.stringify({items}):undefined
 });
 const result=await res.json();
 if(!res.ok||!Array.isArray(result.items))throw Error(result.error||'로그인 및 가족 회원 권한을 확인해 주세요.');
 return result.items;
}
const button={fontSize:14,fontWeight:600,padding:'9px 13px',borderRadius:10,border:'1px solid #cbdeda',color:'#215956',background:'#fff',cursor:'pointer'};
const primary={...button,background:'#21665f',color:'white',borderColor:'#21665f'};
const row={display:'flex',alignItems:'center',gap:8,flexWrap:'wrap' as const};
const input={...button,fontSize:16,fontWeight:400,width:'100%',minWidth:0,boxSizing:'border-box' as const,cursor:'text',height:44};

export default function ShipSchedule({admin}:{admin:boolean}){
 const dialog=useRef<HTMLDialogElement|null>(null);
 const [opened,open]=useState(false);
 const [list,setList]=useState<Entry[]|null>(null);
 const [draft,setDraft]=useState<Entry[]|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const seq=useRef(0);
 async function load(){
  const id=++seq.current;
  setList(null);setError('');open(true);
  try{const data=await schedule();if(seq.current===id)setList(data)}
  catch(e){if(seq.current===id)setError(e instanceof Error?e.message:'일정을 불러오지 못했습니다.')}
 }
 function close(){
  if(busy)return;
  seq.current++;dialog.current?.close();open(false);setDraft(null);setList(null);
 }
 async function save(){
  if(!admin||!draft||busy)return;
  if(draft.some(i=>!i.text.trim())){setError('일정 내용을 입력해 주세요.');return}
  if(!draft.length&&list?.length&&!window.confirm('모든 일정을 삭제할까요?'))return;
  setBusy(true);setError('');
  try{setList(await schedule(draft));setDraft(null)}
  catch(e){setError(e instanceof Error?e.message:'저장하지 못했습니다. 다시 시도해 주세요.')}
  finally{setBusy(false)}
 }
 return <>
  <button type="button" aria-haspopup="dialog" onClick={()=>void load()} style={{...button,display:'inline-flex',alignItems:'center',gap:4,fontSize:12,padding:'6px 10px',background:'#eef5ff',borderColor:'#d0e1f5',color:'#26547d'}}>
   <CalendarDays size={14}/>선박 일정
  </button>
  {opened&&createPortal(<dialog ref={el=>{dialog.current=el;if(el&&!el.open)el.showModal()}} aria-labelledby="voyage-title"
   onCancel={e=>{e.preventDefault();close()}}
   style={{margin:'auto',width:'min(460px,92vw)',maxWidth:'92vw',maxHeight:'85dvh',padding:0,border:0,borderRadius:18,background:'#fff',color:'#203e49',boxShadow:'0 12px 60px #1235',overflowY:'auto',textAlign:'left',fontSize:15,lineHeight:1.5}}>
   <div style={{...row,justifyContent:'space-between',padding:'16px 18px',background:'#eff8f6',position:'sticky',top:0,zIndex:1}}>
    <h2 id="voyage-title" style={{...row,fontSize:19,fontWeight:700,margin:0}}><CalendarDays size={20}/>{draft?'선박 일정 편집':'선박 일정'}</h2>
    <button type="button" disabled={busy} aria-label="닫기" style={{...button,padding:7}} onClick={close}><X size={18}/></button>
   </div>
   <div style={{padding:18}}>
    {!list&&!error&&<p role="status">일정을 불러오는 중입니다.</p>}
    {list&&(!draft||!admin)&&<>
     {!list.length&&<p style={{padding:'14px 0'}}>아직 등록된 일정이 없습니다.</p>}
     {list.map((item,i)=><div key={i} style={{borderLeft:'3px solid #86c7b9',padding:'3px 14px',marginBottom:18}}>
      <time dateTime={item.date} style={{fontSize:14,color:'#286b63'}}>{dateLabel.format(new Date(item.date))}</time>
      <div style={{fontSize:18,fontWeight:650,overflowWrap:'anywhere'}}>{item.text}</div>
     </div>)}
     {admin&&<button type="button" style={primary} onClick={()=>setDraft(list.length?list:[{date:'',text:''}])}>{list.length?'일정 수정':'일정 추가'}</button>}
    </>}
    {draft&&admin&&<form onSubmit={e=>{e.preventDefault();void save()}}>
     <p style={{fontSize:14,marginBottom:12}}>저장하면 날짜순으로 가족에게 표시됩니다.</p>
     {!list?.length&&draft.every(x=>!x.date&&!x.text)&&<button type="button" style={button} disabled={busy} onClick={()=>setDraft(samples)}>예시 일정 3건 불러오기</button>}
     {draft.map((item,i)=><div key={i} style={{margin:'14px 0',display:'grid',gap:6,gridTemplateColumns:'minmax(0,1fr) auto'}}>
      <input style={input} type="date" min="0001-01-01" max="9999-12-31" aria-label={`일정 ${i+1} 날짜`} required disabled={busy} value={item.date} onChange={e=>setDraft(draft.map((x,j)=>j===i?{...x,date:e.target.value}:x))}/>
      <button type="button" style={{...button,color:'#a23e32'}} disabled={busy} onClick={()=>setDraft(draft.filter((_,j)=>i!==j))}>삭제</button>
      <input style={{...input,gridColumn:'1/-1'}} aria-label={`일정 ${i+1} 내용`} placeholder="예) 중국 톈진 도착" required maxLength={120} disabled={busy} value={item.text} onChange={e=>setDraft(draft.map((x,j)=>j===i?{...x,text:e.target.value}:x))}/>
     </div>)}
     <div style={row}>
      <button type="button" style={{...button,marginRight:'auto'}} disabled={busy||draft.length>=100} onClick={()=>setDraft([...draft,{date:'',text:''}])}>+ 일정 추가</button>
      <button type="button" style={button} disabled={busy} onClick={()=>{setDraft(null);setError('')}}>취소</button>
      <button type="submit" style={primary} disabled={busy}>{busy?'저장 중…':'저장'}</button>
     </div>
    </form>}
    {error&&<div role="alert" style={{color:'#993925',marginTop:10}}>{error} {!list&&<button type="button" style={button} onClick={()=>void load()}>다시 시도</button>}</div>}
   </div>
  </dialog>,document.body)}
 </>
}
