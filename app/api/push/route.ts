import {createClient} from '@supabase/supabase-js';
import {authorize,publicVapid,validTarget,sendPush,type Target} from '../../../lib/push-server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=60;
const SITE='Hello, Our Days!';
const MEMBER_TABLE='family_members';
const FAMILY=true;
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
function db(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)throw Error('Missing Supabase server config');
 return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
}
export async function GET(){
 try{db();if(!process.env.PUSH_WEBHOOK_SECRET||!process.env.PUSH_VAPID_SUBJECT)throw Error('Missing configuration');return json({publicKey:publicVapid()})}
 catch{return json({error:'관리자의 푸시 서버 설정이 아직 완료되지 않았습니다.'},503)}
}
export async function POST(req:Request){
 try{
  const body=await req.json();
  const client=db(),header=req.headers.get('authorization');
  if(body.action==='event'){
   if(!authorize(header))return json({error:'Unauthorized'},401);
   if(!['post','comment','personal'].includes(body.kind)||typeof body.actor!=='string'||typeof body.id!=='string'||!/^[0-9a-f-]{36}$/i.test(body.actor)||!/^[0-9a-f-]{36}$/i.test(body.id))return json({error:'Invalid event'},400);
   // Legacy comments already generate recipient-specific notifications in the database.
   if(body.kind==='comment')return json({sent:0,ignored:'personal-comment-notification'});
   const {data,error}=body.kind==='personal'
    ?await client.rpc('family_personal_push_targets',{p_actor:body.actor,p_notification:body.id})
    :await client.rpc('site_push_targets',{p_actor:body.actor});
   if(error)throw error;
   const targets=(data||[]) as Target[];
   const message=JSON.stringify({post:body.kind==='post'?body.id:null,title:SITE,body:body.kind==='post'?'새 게시글이 등록되었습니다.':'내 글 또는 댓글에 새로운 반응이 있습니다. 홈페이지 나의 알림에서 확인하세요.',tag:body.kind+'-'+body.id});
   let sent=0,failed=0;
   // Limit concurrent push requests and remove stale browser subscriptions.
   for(let i=0;i<targets.length;i+=30){
    await Promise.all(targets.slice(i,i+30).map(async t=>{
     if(!validTarget(t)){failed++;return}
     try{
      const status=await sendPush(t,message);
      if(status>=200&&status<300)sent++;
      else if(status===404||status===410){await client.from('site_push_subscriptions').delete().eq('endpoint',t.endpoint);failed++}
      else failed++;
     }catch{failed++}
    }));
   }
   return json({sent,failed});
  }
  if(!header?.startsWith('Bearer '))return json({error:'로그인 후 이용하세요.'},401);
  const {data:{user},error:authError}=await client.auth.getUser(header.slice(7));
  if(authError||!user)return json({error:'로그인이 필요합니다.'},401);
  if(body.action==='unsubscribe'){
   if(typeof body.endpoint!=='string'||body.endpoint.length>2048)return json({error:'Invalid endpoint'},400);
   const {error}=await client.from('site_push_subscriptions').delete().eq('endpoint',body.endpoint).eq('user_id',user.id);
   if(error)throw error;return json({ok:true});
  }
  if(body.action!=='subscribe'||!validTarget(body.subscription))return json({error:'지원되는 브라우저에서 알림을 허용해 주세요.'},400);
  let q=client.from(MEMBER_TABLE).select('id').eq('id',user.id);
  if(FAMILY)q=q.eq('status','approved');
  const {data:member,error:memberError}=await q.maybeSingle();
  if(memberError||!member)return json({error:'가입이 승인된 회원만 알림을 설정할 수 있습니다.'},403);
  const t=body.subscription as Target;
  const {error}=await client.from('site_push_subscriptions').upsert({endpoint:t.endpoint,user_id:user.id,p256dh:t.p256dh,auth:t.auth,updated_at:new Date().toISOString()},{onConflict:'endpoint'});
  if(error)throw error;return json({ok:true});
 }catch{return json({error:'알림 서버 설정 또는 요청 처리에 실패했습니다.'},500)}
}
