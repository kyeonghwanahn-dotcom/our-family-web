import {createClient} from '@supabase/supabase-js';
import {calendarToday} from '../../../lib/google-ical';

export const dynamic='force-dynamic';
export const runtime='nodejs';
const reply=(body:object,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
type GoogleEvent={summary?:string;status?:string;visibility?:string;start?:{date?:string;dateTime?:string};end?:{date?:string;dateTime?:string}};

function privateCalendarUrl(value:string){
 const url=new URL(value);
 // Only the official private Google calendar feed is accepted. Avoid requests
 // to arbitrary URLs and never redirect the secret to another host.
 if(url.protocol!=='https:'||url.hostname!=='calendar.google.com'||url.username||url.password||url.port||url.search||url.hash||!/^\/calendar\/ical\/[^/]+\/private-[^/]+\/basic\.ics$/.test(url.pathname))throw Error('invalid calendar URL');
 return url;
}
async function fetchFeed(value:string){
 const url=privateCalendarUrl(value),r=await fetch(url,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!r.ok||!r.body)throw Error('calendar feed unavailable');
 const max=10*1024*1024,declared=Number(r.headers.get('content-length')||0);if(declared>max)throw Error('calendar feed too large');
 const reader=r.body.getReader(),decoder=new TextDecoder();let bytes=0,body='';
 try{for(;;){const item=await reader.read();if(item.done)break;bytes+=item.value.byteLength;if(bytes>max)throw Error('calendar feed too large');body+=decoder.decode(item.value,{stream:true})}body+=decoder.decode();return body}finally{await reader.cancel().catch(()=>{})}
}
export async function GET(req:Request){
 try{
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,token=req.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if(!url||!key)return reply({error:'가족 회원 인증 설정을 확인해 주세요.'},503);
  if(!token)return reply({error:'다시 로그인해 주세요.'},401);
  const db=createClient(url,key,{global:{headers:{Authorization:'Bearer '+token}},auth:{persistSession:false,autoRefreshToken:false}});
  const user=await db.auth.getUser(token);if(user.error||!user.data.user)return reply({error:'로그인이 필요합니다.'},401);
  const auth=await db.rpc('family_is_member');if(auth.error||auth.data!==true)return reply({error:'승인된 가족 회원만 볼 수 있습니다.'},403);

  const clientId=process.env.GOOGLE_CALENDAR_CLIENT_ID,secret=process.env.GOOGLE_CALENDAR_CLIENT_SECRET,refresh=process.env.GOOGLE_CALENDAR_REFRESH_TOKEN;
  const privateUrl=process.env.GOOGLE_CALENDAR_ICAL_URL,configuredZone=process.env.GOOGLE_CALENDAR_TIME_ZONE;
  const timezone=configuredZone||'Asia/Seoul';

  // Preserve the full Google Calendar API OAuth flow if already configured.
  // Otherwise support a single server-only read-only Google iCal feed secret.
  if(!clientId||!secret||!refresh){
   if(!privateUrl)return reply({configured:false,timezone,items:[]});
   try{
    const raw=await fetchFeed(privateUrl);
    const parsed=calendarToday(raw,new Date(),configuredZone);
    return reply({configured:true,...parsed});
   }catch{
    // Do not include the private URL, response, raw calendar, or underlying
    // exception because those can expose the account or secret.
    return reply({error:'비공개 Google 캘린더를 불러오지 못했습니다. 관리자 연결 설정 또는 반복 일정 형식을 확인해 주세요.'},502);
   }
  }

  const credentials=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:clientId,client_secret:secret,refresh_token:refresh,grant_type:'refresh_token'}),cache:'no-store'});
  if(!credentials.ok)return reply({error:'Google 캘린더 인증을 관리자에게 확인해 주세요.'},502);
  const {access_token}=await credentials.json();if(typeof access_token!=='string')return reply({error:'Google 캘린더 인증에 실패했습니다.'},502);
  const now=new Date(),dayFormat=new Intl.DateTimeFormat('sv-SE',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'}),today=dayFormat.format(now),day=(s:string)=>dayFormat.format(new Date(s));
  const id=encodeURIComponent(process.env.GOOGLE_CALENDAR_ID||'primary');
  const params=new URLSearchParams({timeMin:new Date(+now-48*3600000).toISOString(),timeMax:new Date(+now+48*3600000).toISOString(),timeZone:timezone,singleEvents:'true',orderBy:'startTime',maxResults:'250',fields:'nextPageToken,items(summary,status,visibility,start,end)'});
  const events:GoogleEvent[]=[];
  for(let n=0;n<12;n++){
   const r=await fetch('https://www.googleapis.com/calendar/v3/calendars/'+id+'/events?'+params,{headers:{Authorization:'Bearer '+access_token},cache:'no-store'});
   if(!r.ok)return reply({error:'Google 캘린더 일정을 불러오지 못했습니다. 읽기 권한을 확인해 주세요.'},502);
   const body=await r.json();if(Array.isArray(body.items))events.push(...body.items);if(!body.nextPageToken)break;params.set('pageToken',body.nextPageToken);
  }
  const items=events.flatMap(e=>{
   if(e.status==='cancelled')return [];
   const allDay=!!e.start?.date,start=e.start?.date||e.start?.dateTime,end=e.end?.date||e.end?.dateTime;if(!start||!end)return [];
   const s=allDay?start:day(start),last=allDay?end:day(new Date(new Date(end).getTime()-1).toISOString());
   if(s>today||(allDay?last<=today:last<today))return [];
   const status=allDay?'종일':+now<new Date(start).getTime()?'예정':+now>=new Date(end).getTime()?'완료':'진행 중';
   return [{title:e.visibility==='private'||e.visibility==='confidential'?'비공개 일정':(e.summary||'제목 없는 일정').slice(0,180),start,end,allDay,status}];
  });
  return reply({configured:true,today,timezone,items});
 }catch{return reply({error:'Google 캘린더 연결에 실패했습니다. 잠시 후 다시 시도해 주세요.'},502)}
}
