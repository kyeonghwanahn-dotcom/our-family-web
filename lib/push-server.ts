// RFC 8291 aes128gcm payloads and RFC 8292 VAPID, using Node built-ins.
import {createECDH,createHmac,createCipheriv,randomBytes,createPrivateKey,sign,timingSafeEqual} from 'node:crypto';
export type Target={endpoint:string;p256dh:string;auth:string;user_id?:string};
const from64=(s:string)=>Buffer.from(s,'base64url');
const enc=(b:Buffer)=>b.toString('base64url');
const hmac=(key:Buffer,data:Buffer)=>createHmac('sha256',key).update(data).digest();
const label=(s:string)=>Buffer.from(s+'\0','utf8');
const expand=(key:Buffer,info:Buffer,len:number)=>hmac(key,Buffer.concat([info,Buffer.from([1])])).subarray(0,len);
export function endpointAllowed(raw:string){
 if(typeof raw!=='string'||raw.length>2048)return false;
 try{
  const u=new URL(raw),h=u.hostname.toLowerCase();
  return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash&&(
   h==='fcm.googleapis.com'||h==='android.googleapis.com'||h==='web.push.apple.com'||h.endsWith('.push.apple.com')||
   h==='updates.push.services.mozilla.com'||h.endsWith('.push.services.mozilla.com')||h.endsWith('.notify.windows.com'));
 }catch{return false}
}
export function validTarget(t:Target){
 if(!t||!endpointAllowed(t.endpoint)||typeof t.p256dh!=='string'||typeof t.auth!=='string'||!/^[A-Za-z0-9_-]+$/.test(t.p256dh)||!/^[A-Za-z0-9_-]+$/.test(t.auth))return false;
 const p=from64(t.p256dh),a=from64(t.auth);
 if(p.length!==65||p[0]!==4||a.length!==16)return false;
 try{const e=createECDH('prime256v1');e.generateKeys();e.computeSecret(p);return true}catch{return false}
}
function vapidKey(){
 const raw=process.env.PUSH_VAPID_PRIVATE_KEY;
 if(!raw)throw Error('Missing private key');
 const ec=createECDH('prime256v1');ec.setPrivateKey(from64(raw));
 const priv=ec.getPrivateKey();return {pub:ec.getPublicKey(),priv:Buffer.concat([Buffer.alloc(32-priv.length),priv])};
}
export function publicVapid(){return enc(vapidKey().pub)}
export function authorize(header:string|null){
 const secret=process.env.PUSH_WEBHOOK_SECRET;
 if(!secret||!header)return false;
 const a=Buffer.from(header),b=Buffer.from('Bearer '+secret);
 return a.length===b.length&&timingSafeEqual(a,b);
}
function token(endpoint:string){
 const {pub,priv}=vapidKey(),aud=new URL(endpoint).origin;
 // A production site URL is a valid VAPID contact URI.
 const sub=process.env.PUSH_VAPID_SUBJECT||'mailto:admin@example.com';
 const header=enc(Buffer.from(JSON.stringify({typ:'JWT',alg:'ES256'})));
 const body=enc(Buffer.from(JSON.stringify({aud,exp:Math.floor(Date.now()/1000)+12*3600,sub})));
 const key=createPrivateKey({key:{kty:'EC',crv:'P-256',x:enc(pub.subarray(1,33)),y:enc(pub.subarray(33)),d:enc(priv)},format:'jwk'});
 const data=header+'.'+body;
 const signature=enc(sign('sha256',Buffer.from(data),{key,dsaEncoding:'ieee-p1363'}));
 return 'vapid t='+data+'.'+signature+', k='+enc(pub);
}
export function encryptPush(target:Target,payload:string){
 if(!validTarget(target))throw Error('Invalid subscription');
 const receiver=from64(target.p256dh),auth=from64(target.auth);
 const ep=createECDH('prime256v1');const sender=ep.generateKeys();
 const shared=ep.computeSecret(receiver),salt=randomBytes(16);
 const ikm=expand(hmac(auth,shared),Buffer.concat([label('WebPush: info'),receiver,sender]),32);
 const prk=hmac(salt,ikm);
 const cek=expand(prk,label('Content-Encoding: aes128gcm'),16);
 const nonce=expand(prk,label('Content-Encoding: nonce'),12);
 const clear=Buffer.concat([Buffer.from(payload),Buffer.from([2])]);
 if(clear.length>3994)throw Error('Payload too long');
 const cipher=createCipheriv('aes-128-gcm',cek,nonce);
 const encrypted=Buffer.concat([cipher.update(clear),cipher.final(),cipher.getAuthTag()]);
 const rs=Buffer.alloc(4);rs.writeUInt32BE(4096);
 return Buffer.concat([salt,rs,Buffer.from([sender.length]),sender,encrypted]);
}
export async function sendPush(target:Target,payload:string){
 const body=encryptPush(target,payload);
 const response=await fetch(target.endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(6000),headers:{
  Authorization:token(target.endpoint),'Content-Type':'application/octet-stream','Content-Encoding':'aes128gcm',TTL:'43200',Urgency:'normal'
 },body:new Uint8Array(body)});
 return response.status;
}
