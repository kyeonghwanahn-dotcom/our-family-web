import {createClient} from '@supabase/supabase-js';

export const dynamic='force-dynamic';
const table='family_ship_location_note';
const bucket='family-ship-location';
const reply=(body:object,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
function failure(stage:string,problem?:{code?:string;statusCode?:string|number;status?:number},message='위치 설명 저장소에 연결하지 못했습니다. 관리자에게 문의해 주세요.'){
 // Never log tokens, keys, or private location notes.
 console.error('[family ship location]',stage,problem?.code||problem?.statusCode||problem?.status||'unknown');
 return reply({error:message},503);
}
function dbFailure(stage:string,problem:{code?:string}){
 if(problem.code==='42P01'||problem.code==='PGRST205'||problem.code==='PGRST204')
  return failure(stage,problem,'위치 설명용 SQL을 가족 홈페이지 Supabase에서 실행해 주세요.');
 if(problem.code==='42501')
  return failure(stage,problem,'위치 설명 저장 권한을 확인해 주세요. 업데이트 SQL을 다시 실행할 수 있습니다.');
 return failure(stage,problem);
}
async function handle(req:Request,write:boolean){
 try{
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if(!url||!key)return reply({error:'서버의 Supabase URL 및 anon key 설정을 확인해 주세요.'},503);
  const token=req.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if(!token)return reply({error:'다시 로그인해 주세요.'},401);
  // The signed-in user's JWT is used for DB operations, so RLS remains enforced.
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:'Bearer '+token}}});
  const {data:{user},error}=await db.auth.getUser(token);
  if(error||!user)return reply({error:'다시 로그인해 주세요.'},401);
  const member=await db.from('family_members').select('status,role').eq('id',user.id).maybeSingle();
  if(member.error)return dbFailure('membership',member.error);
  if(member.data?.status!=='approved'||(write&&member.data.role!=='admin'))
   return reply({error:write?'승인된 관리자만 위치 설명을 수정할 수 있습니다.':'승인된 가족 회원만 조회할 수 있습니다.'},403);
  if(write){
   const input=await req.json().catch(()=>null);
   if(typeof input?.note!=='string'||Array.from(input.note).length>500||input.note.includes('\u0000'))
    return reply({error:'위치 설명은 500자 이내로 입력해 주세요.'},400);
   const note=input.note.trim();
   const saved=await db.from(table).upsert({id:1,note,updated_at:new Date().toISOString()},{onConflict:'id'}).select('note').single();
   if(saved.error)return dbFailure('write',saved.error);
   return reply({note:saved.data.note});
  }
  const stored=await db.from(table).select('note').eq('id',1).maybeSingle();
  if(stored.error)return dbFailure('read',stored.error);
  // An intentionally empty note is also a saved value. Never restore an older value over it.
  if(stored.data)return reply({note:stored.data.note});
  // The previous ZIP saved its note to private Storage. Read it only until the first DB save.
  // New writes never use Storage or require a service role key.
  const legacyKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(legacyKey){
   try{
    const legacy=createClient(url,legacyKey,{auth:{persistSession:false,autoRefreshToken:false}});
    const info=await legacy.storage.getBucket(bucket);
    if(info.data&&!info.data.public){
     const previous=await legacy.storage.from(bucket).download('description.json');
     if(previous.data&&!previous.error){
      const parsed=JSON.parse(await previous.data.text());
      if(typeof parsed.note==='string')return reply({note:parsed.note});
     }
    }
   }catch{console.warn('[family ship location] legacy read unavailable')}
  }
  return reply({note:''});
 }catch{return failure('request')}
}
export function GET(req:Request){return handle(req,false)}
export function PUT(req:Request){return handle(req,true)}
