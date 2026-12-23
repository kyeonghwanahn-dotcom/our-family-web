'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {Plus,FolderHeart,EyeOff,RotateCcw,Pencil,ChevronUp,ChevronDown} from 'lucide-react';
import {supabase} from '../lib/supabase';
import {boardColors,colorLabels,type FamilyBoard,type BoardColor} from '../lib/boards';

export function BoardAdmin({boards,onChange}:{boards:FamilyBoard[];onChange:()=>Promise<void>}){
 const [name,setName]=useState(''),[color,setColor]=useState<BoardColor>('blue'),[edit,setEdit]=useState<string|null>(null),[busy,setBusy]=useState(false),[status,setStatus]=useState('');
 useEffect(()=>{if(edit&&!boards.some(b=>b.id===edit)){setEdit(null);setName('');}},[boards,edit]);
 function reset(){setEdit(null);setName('');setColor('blue');}
 async function save(e:FormEvent){
  e.preventDefault();if(!supabase||busy||!name.trim())return;setBusy(true);setStatus('');
  try{
   const result=edit?await supabase.from('family_boards').update({name:name.trim(),color}).eq('id',edit).select('id').single():
    await supabase.from('family_boards').insert({name:name.trim(),color,icon:'custom',sort_order:Math.max(0,...boards.map(b=>b.sort_order))+10}).select('id').single();
   if(result.error)throw result.error;
   await onChange();reset();setStatus(edit?'게시판을 수정했습니다.':'게시판을 추가했습니다.');
  }catch(e){setStatus(e&&typeof e==='object'&&'message' in e?String(e.message):'저장하지 못했습니다.');}
  finally{setBusy(false)}
 }
 async function visibility(b:FamilyBoard){
  if(!supabase||busy)return;
  if(b.active&&!confirm('“'+b.name+'” 게시판을 숨길까요? 기존 글과 사진은 보존되며 복구할 수 있습니다.'))return;
  setBusy(true);setStatus('');
  try{const {error}=await supabase.from('family_boards').update({active:!b.active}).eq('id',b.id).select('id').single();if(error)throw error;await onChange();setStatus(b.active?'게시판을 숨겼습니다.':'게시판을 복구했습니다.');}
  catch(e){setStatus(e&&typeof e==='object'&&'message' in e?String(e.message):'처리하지 못했습니다.');}
  finally{setBusy(false)}
 }
 async function move(b:FamilyBoard,delta:number){
  if(!supabase||busy)return;const i=boards.findIndex(x=>x.id===b.id),next=boards[i+delta];if(!next)return;
  setBusy(true);setStatus('');
  try{const {error}=await supabase.rpc('family_move_board',{first_id:b.id,second_id:next.id});if(error)throw error;await onChange();}
  catch(e){setStatus(e&&typeof e==='object'&&'message' in e?String(e.message):'순서를 바꾸지 못했습니다.');}
  finally{setBusy(false)}
 }
 return <section className="board-admin"><h3><FolderHeart size={19}/> 게시판 관리</h3>
  <p className="muted">게시판을 추가하거나 숨기고, 이름·색상·순서를 수정하세요. 숨긴 게시판의 기존 글과 사진은 보존됩니다.</p>
  <form className="form" onSubmit={save}><label>게시판 이름<input required maxLength={50} value={name} onChange={e=>setName(e.target.value)} placeholder="예: 가족 소식"/></label><label>게시판 색상<select value={color} onChange={e=>setColor(e.target.value as BoardColor)}>{boardColors.map(c=><option value={c} key={c}>{colorLabels[c]}</option>)}</select></label><div className="actions"><button type="submit" className="primary" disabled={busy}><Plus size={16}/>{edit?'수정 저장':'게시판 추가'}</button>{edit&&<button type="button" className="secondary" onClick={reset}>취소</button>}</div></form>
  <div className="managed-boards">{boards.map((b,i)=><div className="managed-board" key={b.id}><div className="managed-board-title"><span className={'board-dot '+b.color}/><b>{b.name}</b><small>{b.active?'표시 중':'숨김'}</small></div><div className="managed-actions"><button className="secondary" disabled={busy||i===0} aria-label={b.name+' 위로 이동'} onClick={()=>void move(b,-1)}><ChevronUp size={16}/></button><button className="secondary" disabled={busy||i===boards.length-1} aria-label={b.name+' 아래로 이동'} onClick={()=>void move(b,1)}><ChevronDown size={16}/></button><button className="secondary" disabled={busy} onClick={()=>{setEdit(b.id);setName(b.name);setColor(b.color)}}><Pencil size={14}/>수정</button><button className={'secondary '+(b.active?'hide-board':'restore-board')} disabled={busy} onClick={()=>void visibility(b)}>{b.active?<><EyeOff size={14}/>숨기기</>:<><RotateCcw size={14}/>복구</>}</button></div></div>)}</div>
  {status&&<p className="notice" role="status">{status}</p>}
 </section>;
}
