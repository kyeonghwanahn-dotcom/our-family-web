export type YoutubeVideo = {id:string; shorts:boolean};
const validId = /^[A-Za-z0-9_-]{11}$/;
const hosts = new Set(['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com','youtube-nocookie.com','www.youtube-nocookie.com']);
export function parseYoutube(raw:string):YoutubeVideo|null {
  try {
    const value=raw.trim();
    const url=new URL(/^https?:\/\//i.test(value)?value:'https://'+value);
    if(!['https:','http:'].includes(url.protocol)||url.username||url.password||url.port)return null;
    const parts=url.pathname.split('/').filter(Boolean);
    const short=url.hostname==='youtu.be';
    if(!short&&!hosts.has(url.hostname))return null;
    const shorts=!short&&parts[0]==='shorts';
    const id=short?parts[0]:parts[0]==='watch'?url.searchParams.get('v'):['shorts','live','embed','v'].includes(parts[0])?parts[1]:null;
    return id&&validId.test(id)?{id,shorts}:null;
  }catch{return null;}
}
export function youtubeVideos(text:string,attachedId?:string|null):YoutubeVideo[]{
  const result=new Map<string,YoutubeVideo>();
  // Match full URL tokens, then validate the hostname; avoid lookalike domains.
  const urls=text.match(/(?:https?:\/\/[^\s<>"'`]+|(?<![\w@./:-])(?:www\.|m\.|music\.)?(?:youtube(?:-nocookie)?\.com|youtu\.be)\/[^\s<>"'`]+)/gi)||[];
  for(const raw of urls){
    const video=parseYoutube(raw.replace(/[)\]}>.,!?;:…。，、！？）】]+$/u,''));
    if(video){const old=result.get(video.id);result.set(video.id,{id:video.id,shorts:video.shorts||!!old?.shorts});}
  }
  if(attachedId&&validId.test(attachedId)&&!result.has(attachedId))result.set(attachedId,{id:attachedId,shorts:false});
  return [...result.values()];
}
export function postYoutubeVideos(post:{title:string;body:string;youtube_id?:string|null}):YoutubeVideo[]{
  const videos=youtubeVideos(post.title+'\n'+post.body,post.youtube_id);
  // An explicitly attached video takes priority in the list, without duplicating a body link.
  if(post.youtube_id){const i=videos.findIndex(v=>v.id===post.youtube_id);if(i>0)videos.unshift(...videos.splice(i,1));}
  return videos.slice(0,10);
}
export const youtubeWatchUrl=(video:YoutubeVideo)=>video.shorts?'https://www.youtube.com/shorts/'+video.id:'https://www.youtube.com/watch?v='+video.id;
