import {createClient} from '@supabase/supabase-js';

export const dynamic='force-dynamic';
const reply=(body:object,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
type Entry={date:string;text:string};
function parseItems(value:unknown):Entry[]|null{
 if(!Array.isArray(value)||value.length>100)return null;
 const list:Entry[]=[];
 for(const item of value){
  const date=item?.date;
  if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||date.startsWith('0000'))return null;
  const time=Date.parse(date);
  if(!Number.isFinite(time)||new Date(time).toISOString().slice(0,10)!==date)return null;
  if(typeof item.text!=='string'||!item.text.trim()||item.text.length>120)return null;
  list.push({date,text:item.text.trim()});
 }
 return list.sort((a,b)=>a.date.localeCompare(b.date));
}

async function handle(req:Request,write:boolean){
 const fail=(error:string,status=503)=>reply({error},status);
 try{
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if(!url||!key)return fail('가족 홈페이지의 Supabase 주소와 공개 키 설정을 확인해 주세요.');
  const token=req.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if(!token)return fail('다시 로그인해 주세요.',401);
  const db=createClient(url,key,{global:{headers:{Authorization:'Bearer '+token}},auth:{persistSession:false,autoRefreshToken:false}});
  const {data:{user},error}=await db.auth.getUser(token);
  if(error||!user)return fail('로그인 확인에 실패했습니다. 다시 로그인해 주세요.',401);
  const auth=await db.rpc(write?'family_is_admin':'family_is_member');
  if(auth.error)return fail('가족 회원 권한을 확인하지 못했습니다. ('+auth.error.code+')');
  if(auth.data!==true)return fail(write?'관리자만 일정을 수정할 수 있습니다.':'승인된 가족 회원만 볼 수 있습니다.',403);
  const settings=db.from('family_settings');
  let parsed:Entry[]|null=null;
  if(write){
   const input=await req.json().catch(()=>null);
   parsed=parseItems(input?.items);
   if(!parsed)return fail('날짜와 일정 내용을 확인해 주세요. 최대 100건, 각 120자까지 입력할 수 있습니다.',400);
  }
  const result=parsed
    ?await settings.update({ship_schedule:parsed}).eq('id',1).select('ship_schedule').maybeSingle()
    :await settings.select('ship_schedule').eq('id',1).maybeSingle();
  if(result.error){
   const code=result.error.code;
   if(code==='42703'||code==='PGRST204')return fail('가족 홈페이지 Supabase에서 선박 일정 v2 SQL을 실행해 주세요.');
   return fail('일정 '+(write?'저장':'조회')+' 실패 ('+(code||'연결 오류')+')');
  }
  if(!result.data)return fail('가족 설정 1번 행과 접근 권한을 확인해 주세요.');
  const items=parseItems(result.data.ship_schedule??[]);
  return items?reply({items}):fail('저장된 일정 형식을 확인해 주세요.');
 }catch{return fail('일정 서버 연결에 실패했습니다. 잠시 후 다시 시도해 주세요.')}
}
export function GET(req:Request){return handle(req,false)}
export function PUT(req:Request){return handle(req,true)}
