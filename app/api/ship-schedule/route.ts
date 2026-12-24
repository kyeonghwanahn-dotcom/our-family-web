import {createClient} from '@supabase/supabase-js';

export const dynamic='force-dynamic';
const bucket='family-ship-schedule';
const file='schedule.json';
const reply=(body:object,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
const failed=()=>reply({error:'선박 일정을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.'},503);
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
  let items:Entry[]=[];
  if(write){
   const input=await req.json().catch(()=>null);
   const parsed=parseItems(input?.items);
   if(!parsed)return reply({error:'날짜와 일정 내용을 확인해 주세요. 최대 100건, 각 120자까지 입력할 수 있습니다.'},400);
   items=parsed;
  }
  const info=await db.storage.getBucket(bucket);
  if(info.error){
   if(!/not found|does not exist/i.test(info.error.message))return failed();
   if(!write)return reply({items});
   const created=await db.storage.createBucket(bucket,{public:false,allowedMimeTypes:['application/json'],fileSizeLimit:65536});
   if(created.error)return failed();
  }else if(!info.data||info.data.public)return failed();
  const storage=db.storage.from(bucket);
  if(write){
   const result=await storage.upload(file,Buffer.from(JSON.stringify({items})),{contentType:'application/json',cacheControl:'0',upsert:true});
   return result.error?failed():reply({items});
  }
  const result=await storage.download(file);
  if(result.error)return /not found|does not exist/i.test(result.error.message)?reply({items}):failed();
  const saved=JSON.parse(await result.data.text());
  const parsed=parseItems(saved.items);
  return parsed?reply({items:parsed}):failed();
 }catch{return failed()}
}
export function GET(req:Request){return handle(req,false)}
export function PUT(req:Request){return handle(req,true)}
