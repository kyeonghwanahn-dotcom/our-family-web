import {createClient} from '@supabase/supabase-js';

export const dynamic='force-dynamic';
const bucket='family-ship-location';
const file='description.json';
const reply=(body:object,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
const failed=()=>reply({error:'위치 설명을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.'},503);
async function handle(req:Request,write:boolean){
 try{
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!key)return reply({error:'서버의 Supabase 설정을 확인해 주세요.'},503);
  const token=req.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if(!token)return reply({},401);
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:{user},error}=await db.auth.getUser(token);
  if(error||!user)return reply({},401);
  const member=await db.from('family_members').select('status,role').eq('id',user.id).maybeSingle();
  if(member.error)return failed();
  if(member.data?.status!=='approved'||(write&&member.data.role!=='admin'))return reply({},403);
  let note='';
  if(write){
   const input=await req.json().catch(()=>null);
   if(typeof input?.note!=='string'||input.note.length>120)return reply({error:'120자 이내로 입력해 주세요.'},400);
   note=input.note.trim();
  }
  const info=await db.storage.getBucket(bucket);
  if(info.error){
   if(!/not found|does not exist/i.test(info.error.message))return failed();
   if(!write)return reply({note});
   const created=await db.storage.createBucket(bucket,{public:false,allowedMimeTypes:['application/json'],fileSizeLimit:4096});
   if(created.error)return failed();
  }else if(!info.data||info.data.public)return failed();
  const storage=db.storage.from(bucket);
  if(write){
   const result=await storage.upload(file,Buffer.from(JSON.stringify({note})),{contentType:'application/json',cacheControl:'0',upsert:true});
   return result.error?failed():reply({note});
  }
  const result=await storage.download(file);
  if(result.error)return /not found|does not exist/i.test(result.error.message)?reply({note}):failed();
  const saved=JSON.parse(await result.data.text());
  return typeof saved.note==='string'?reply({note:saved.note}):failed();
 }catch{return failed()}
}
export function GET(req:Request){return handle(req,false)}
export function PUT(req:Request){return handle(req,true)}
