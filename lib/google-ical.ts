/**
 * Read-only Google Calendar iCalendar integration. This module deliberately
 * returns only title, start/end, all-day and progress status. No attendee,
 * location, description, conference link or raw feed is returned to clients.
 */
type Field = {name:string; params:Record<string,string>; value:string};
type Event = {fields:Field[]};
type Wall = {day:number; h:number; m:number; s:number; zone:string; allDay:boolean};
export type TodayItem = {title:string;start:string;end:string;allDay:boolean;status:string};
const DAY=86400000;
const WEEKDAY:Record<string,number>={SU:0,MO:1,TU:2,WE:3,TH:4,FR:5,SA:6};
const formatters=new Map<string,Intl.DateTimeFormat>();
function formatter(zone:string){
 let f=formatters.get(zone);
 if(!f){f=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});formatters.set(zone,f)}
 return f;
}
function localParts(ms:number,zone:string){
 const parts:Record<string,string>={};for(const p of formatter(zone).formatToParts(new Date(ms)))if(p.type!=='literal')parts[p.type]=p.value;
 return {day:Math.floor(Date.UTC(+parts.year,+parts.month-1,+parts.day)/DAY),h:+parts.hour,m:+parts.minute,s:+parts.second};
}
function dayText(day:number){return new Date(day*DAY).toISOString().slice(0,10)}
function dateParts(day:number){const d=new Date(day*DAY);return {y:d.getUTCFullYear(),month:d.getUTCMonth()+1,dom:d.getUTCDate(),dow:d.getUTCDay()}}
function daysInMonth(y:number,m:number){return new Date(Date.UTC(y,m,0)).getUTCDate()}
function dayNum(y:number,m:number,d:number){return Math.floor(Date.UTC(y,m-1,d)/DAY)}
function wallEpoch(w:Wall){
 const naive=w.day*DAY+(w.h*3600+w.m*60+w.s)*1000;
 if(w.zone==='UTC')return naive;
 let actual=naive;
 // Solve the timezone offset with Intl; handles standard and daylight time.
 for(let i=0;i<4;i++){
  const q=localParts(actual,w.zone),display=q.day*DAY+(q.h*3600+q.m*60+q.s)*1000;
  const delta=naive-display;if(delta===0)return actual;actual+=delta;
 }
 // During a skipped local hour, match the forward normalization.
 return actual;
}
function readWall(value:string,params:Record<string,string>,defaultZone:string):Wall|null{
 const match=/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(value.trim());if(!match)return null;
 const y=+match[1],m=+match[2],d=+match[3],h=+(match[4]||0),min=+(match[5]||0),s=+(match[6]||0);
 if(y<1900||y>2200||m<1||m>12||d<1||d>daysInMonth(y,m)||h>23||min>59||s>59)return null;
 const zone=match[7]?'UTC':(params.TZID||defaultZone);
 try{formatter(zone)}catch{return null}
 return {day:dayNum(y,m,d),h,m:min,s,zone,allDay:!match[4]||params.VALUE==='DATE'};
}
function field(line:string):Field|null{
 // Locate a colon not enclosed by a quoted parameter.
 let quote=false,index=-1;for(let n=0;n<line.length;n++){if(line[n]==='"')quote=!quote;else if(line[n]===':'&&!quote){index=n;break}}
 if(index<0)return null;
 const parts=line.slice(0,index).split(';'),name=parts.shift()?.toUpperCase();if(!name)return null;
 const params:Record<string,string>={};for(const p of parts){const eq=p.indexOf('=');if(eq>0)params[p.slice(0,eq).toUpperCase()]=p.slice(eq+1).replace(/^"|"$/g,'')}
 return {name,params,value:line.slice(index+1)};
}
function textValue(str:string){return str.replace(/\\([nN,;\\])/g,(_m,c:string)=>c==='n'||c==='N'?' ':c).replace(/\s+/g,' ').trim()}
const get=(e:Event,n:string)=>e.fields.find(f=>f.name===n);
const getAll=(e:Event,n:string)=>e.fields.filter(f=>f.name===n);
function parseFeed(raw:string){
 const events:Event[]=[];let current:Event|null=null,depth=0,timezone='';
 for(const line of raw.replace(/\r?\n[ \t]/g,'').split(/\r?\n/)){
  const f=field(line);if(!f)continue;
  if(f.name==='BEGIN'){
   if(f.value==='VEVENT'){if(current)throw Error('invalid VEVENT');current={fields:[]};depth=1}
   else if(current)depth++;
   continue;
  }
  if(f.name==='END'){
   if(!current)continue;
   if(f.value==='VEVENT'&&depth===1){events.push(current);current=null;depth=0}else depth--;
   continue;
  }
  if(current&&depth===1){if(['UID','DTSTART','DTEND','DURATION','RRULE','RDATE','EXDATE','RECURRENCE-ID','STATUS','SUMMARY','CLASS','SEQUENCE'].includes(f.name))current.fields.push(f)}
  else if(!current&&f.name==='X-WR-TIMEZONE')timezone=textValue(f.value);
 }
 return {events,timezone};
}
function durationMs(str:string){
 const x=/^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(str);
 return x?((+(x[1]||0)*7+ +(x[2]||0))*24*3600+ +(x[3]||0)*3600+ +(x[4]||0)*60+ +(x[5]||0))*1000:0;
}
function eventLength(event:Event,start:Wall,zone:string){
 const ending=get(event,'DTEND'),end=ending&&readWall(ending.value,ending.params,zone);
 if(end)return start.allDay?Math.max(DAY,(end.day-start.day)*DAY):Math.max(0,wallEpoch(end)-wallEpoch(start));
 const dur=get(event,'DURATION');return dur?durationMs(dur.value):start.allDay?DAY:0;
}
function asSet(v:string|undefined){return v?.split(',').filter(Boolean)||[]}
function intList(v:string|undefined){return asSet(v).map(Number).filter(Number.isInteger)}
function parseRule(rule:string){
 const r:Record<string,string>={};for(const token of rule.split(';')){const i=token.indexOf('=');if(i>0)r[token.slice(0,i).toUpperCase()]=token.slice(i+1)}
 return r;
}
function weekdayMatch(day:number,token:string,yearMode:boolean){
 const match=/^([+-]?\d+)?(SU|MO|TU|WE|TH|FR|SA)$/.exec(token);if(!match)return false;
 const d=dateParts(day);if(WEEKDAY[match[2]]!==d.dow)return false;if(!match[1])return true;
 const ordinal=+match[1],first=yearMode?dayNum(d.y,1,1):dayNum(d.y,d.month,1),last=yearMode?dayNum(d.y+1,1,1)-1:dayNum(d.y,d.month+1,1)-1;
 return ordinal>0?Math.floor((day-first)/7)+1===ordinal:-(Math.floor((last-day)/7)+1)===ordinal;
}
function monthDayMatch(day:number,values:number[]){
 if(!values.length)return true;const d=dateParts(day),last=daysInMonth(d.y,d.month);
 return values.some(v=>v===d.dom||v<0&&last+v+1===d.dom);
}
function expandRule(start:Wall,raw:string,from:number,to:number){
 const r=parseRule(raw),freq=r.FREQ,interval=Math.max(1,Math.min(10000,Number(r.INTERVAL)||1)),count=r.COUNT?Math.max(0,Number(r.COUNT)||0):Infinity;
 if(!['DAILY','WEEKLY','MONTHLY','YEARLY'].includes(freq))throw Error('이 일정은 Google Calendar API 연동이 필요합니다.');
 // Google Calendar normally generates these four frequencies; reject uncommon
 // rules rather than returning an inaccurate schedule.
 if(r.BYWEEKNO||r.BYYEARDAY||r.BYHOUR||r.BYMINUTE||r.BYSECOND)throw Error('이 일정은 Google Calendar API 연동이 필요합니다.');
 const byMonth=intList(r.BYMONTH),byMonthDay=intList(r.BYMONTHDAY),byDay=asSet(r.BYDAY),positions=intList(r.BYSETPOS);
 if(byDay.some(v=>!/^([+-]?\d+)?(SU|MO|TU|WE|TH|FR|SA)$/.test(v)))throw Error('지원하지 않는 반복 규칙');
 const until=r.UNTIL?readWall(r.UNTIL,{},start.zone):null;
 const base=dateParts(start.day),weekStart=WEEKDAY[r.WKST||'MO']??1;
 let seen=0,result:Wall[]=[];
 function offer(candidates:number[]){
  const sorted=[...new Set(candidates)].sort((a,b)=>a-b);
  const chosen=positions.length?[...new Set(positions.map(p=>p>0?sorted[p-1]:sorted[sorted.length+p]).filter((p):p is number=>Number.isInteger(p)))].sort((a,b)=>a-b):sorted;
  for(const d of chosen){
   if(d<start.day)continue;
   const wall={...start,day:d};if(until&&(until.allDay?d>until.day:wallEpoch(wall)>wallEpoch(until)))return false;
   seen++;if(seen>count)return false;if(d>=from&&d<=to)result.push(wall);
  }
  return seen<count;
 }
 const matches=(d:number,ordinalYear=false)=>(!byMonth.length||byMonth.includes(dateParts(d).month))&&monthDayMatch(d,byMonthDay)&&(!byDay.length||byDay.some(token=>weekdayMatch(d,token,ordinalYear)));
 // Jump ahead only for unbounded COUNT rules; when COUNT is finite the
 // occurrences are counted from DTSTART, including those before today.
 if(freq==='DAILY'){
  const first=count===Infinity?Math.max(0,Math.floor((from-start.day)/interval)-1):0;
  for(let i=first;i<100000;i++){const d=start.day+i*interval;if(d>to)break;if(matches(d)&&!offer([d]))break}
 }else if(freq==='WEEKLY'){
  const anchor=start.day-(base.dow-weekStart+7)%7,step=interval*7,first=count===Infinity?Math.max(0,Math.floor((from-anchor)/step)-1):0;
  for(let i=first;i<20000;i++){const begin=anchor+i*step;if(begin>to)break;const days=Array.from({length:7},(_,n)=>begin+n).filter(d=>matches(d)&& (byDay.length||dateParts(d).dow===base.dow));if(!offer(days))break}
 }else if(freq==='MONTHLY'){
  const target=dateParts(from),diff=(target.y-base.y)*12+target.month-base.month,first=count===Infinity?Math.max(0,Math.floor(diff/interval)-1):0;
  for(let i=first;i<4000;i++){const monthIndex=base.month-1+i*interval,y=base.y+Math.floor(monthIndex/12),m=monthIndex%12+1,begin=dayNum(y,m,1);if(begin>to)break;
   const days=Array.from({length:daysInMonth(y,m)},(_,n)=>begin+n).filter(d=>matches(d)&&(byMonthDay.length||byDay.length||dateParts(d).dom===base.dom));if(!offer(days))break}
 }else{
  const first=count===Infinity?Math.max(0,Math.floor((dateParts(from).y-base.y)/interval)-1):0;
  for(let i=first;i<400;i++){const y=base.y+i*interval,begin=dayNum(y,1,1);if(begin>to)break;
   const months=byMonth.length?byMonth:byDay.length||byMonthDay.length?Array.from({length:12},(_,n)=>n+1):[base.month],days:number[]=[];
   for(const m of months.filter(m=>m>=1&&m<=12)){for(let dom=1;dom<=daysInMonth(y,m);dom++){const d=dayNum(y,m,dom);if(matches(d,!byMonth.length)&&(byMonthDay.length||byDay.length||dom===base.dom))days.push(d)}}
   if(!offer(days))break;
  }
 }
 return result;
}
function recurrenceKey(w:Wall){return w.allDay?'D:'+dayText(w.day):'T:'+wallEpoch(w)}
function parseList(fields:Field[],zone:string){return fields.flatMap(f=>f.value.split(',').map(v=>readWall(v,f.params,zone)).filter((w):w is Wall=>!!w))}
function validZone(z:string){try{formatter(z);return true}catch{return false}}
export function calendarToday(raw:string,now=new Date(),preferredZone?:string):{timezone:string;today:string;items:TodayItem[]}{
 if(!raw.includes('BEGIN:VCALENDAR'))throw Error('invalid calendar feed');
 const {events,timezone}=parseFeed(raw),zone=preferredZone&&validZone(preferredZone)?preferredZone:timezone&&validZone(timezone)?timezone:'Asia/Seoul';
 const local=localParts(+now,zone),today=dayText(local.day),begin=wallEpoch({day:local.day,h:0,m:0,s:0,zone,allDay:false}),end=wallEpoch({day:local.day+1,h:0,m:0,s:0,zone,allDay:false});
 const output:TodayItem[]=[],groups=new Map<string,Event[]>();
 for(const e of events){const uid=get(e,'UID')?.value||'event-'+groups.size,group=groups.get(uid)||[];group.push(e);groups.set(uid,group)}
 function add(event:Event,origin:Wall,len:number,fallback?:Event){
  if(get(event,'STATUS')?.value==='CANCELLED')return;
  const priv=(get(event,'CLASS')||fallback&&get(fallback,'CLASS'))?.value?.toUpperCase(),summary=(get(event,'SUMMARY')||fallback&&get(fallback,'SUMMARY'))?.value;
  const title=priv==='PRIVATE'||priv==='CONFIDENTIAL'?'비공개 일정':textValue(summary||'제목 없는 일정').slice(0,180);
  if(origin.allDay){const endDay=origin.day+Math.max(1,Math.round(len/DAY));if(origin.day>local.day||endDay<=local.day)return;output.push({title,start:dayText(origin.day),end:dayText(endDay),allDay:true,status:'종일'});return}
  const start=wallEpoch(origin),finish=start+len;if(start>=end||(len===0?start<begin:finish<=begin))return;
  output.push({title,start:new Date(start).toISOString(),end:new Date(finish).toISOString(),allDay:false,status:+now<start?'예정':+now>=finish?'완료':'진행 중'});
 }
 for(const group of groups.values()){
  const master=group.filter(e=>!get(e,'RECURRENCE-ID')).sort((a,b)=>Number(get(b,'SEQUENCE')?.value||0)-Number(get(a,'SEQUENCE')?.value||0))[0];
  if(!master||get(master,'STATUS')?.value==='CANCELLED'){
   for(const e of group.filter(e=>!!get(e,'RECURRENCE-ID'))){const f=get(e,'DTSTART'),w=f&&readWall(f.value,f.params,zone);if(w)add(e,w,eventLength(e,w,zone))}
   continue;
  }
  const sf=get(master,'DTSTART'),start=sf&&readWall(sf.value,sf.params,zone);if(!start)continue;
  const len=eventLength(master,start,zone),excludes=new Set(parseList(getAll(master,'EXDATE'),start.zone).map(recurrenceKey));
  const exceptions=new Map<string,Event>();
  for(const ex of group.filter(e=>get(e,'RECURRENCE-ID'))){
   const f=get(ex,'RECURRENCE-ID')!,w=readWall(f.value,f.params,start.zone);if(!w)continue;
   if(f.params.RANGE==='THISANDFUTURE')throw Error('이 반복 일정은 Google Calendar API 연동이 필요합니다.');
   exceptions.set(recurrenceKey(w),ex);
  }
  // Look at the current local day, enough preceding days for a multi-day
  // event, and adjoining days for differing timezone boundaries.
  const from=localParts(begin,start.zone).day-Math.ceil(len/DAY)-1,to=localParts(end,start.zone).day+1;
  const occurrences=new Map<string,Wall>([[recurrenceKey(start),start]]);
  for(const r of getAll(master,'RRULE'))for(const occ of expandRule(start,r.value,from,to))occurrences.set(recurrenceKey(occ),occ);
  for(const occ of parseList(getAll(master,'RDATE'),start.zone))occurrences.set(recurrenceKey(occ),occ);
  for(const [key,occ] of occurrences){if(excludes.has(key)||exceptions.has(key))continue;add(master,occ,len)}
  for(const ex of exceptions.values()){
   const f=get(ex,'DTSTART'),w=f&&readWall(f.value,f.params,start.zone);if(w)add(ex,w,get(ex,'DTEND')||get(ex,'DURATION')?eventLength(ex,w,start.zone):len,master);
  }
 }
 output.sort((a,b)=>Number(b.allDay)-Number(a.allDay)||a.start.localeCompare(b.start)||a.title.localeCompare(b.title));
 return {timezone:zone,today,items:output};
}
