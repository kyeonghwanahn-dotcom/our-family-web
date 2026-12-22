// The upstream URL is constructed from a validated video ID only;
// arbitrary URLs and upstream HTML are never accepted or returned.
export async function GET(request:Request){
  const id=new URL(request.url).searchParams.get('id')||'';
  if(!/^[A-Za-z0-9_-]{11}$/.test(id))return Response.json({title:null},{status:400});
  const url=new URL('https://www.youtube.com/oembed');
  url.searchParams.set('url','https://www.youtube.com/watch?v='+id);
  url.searchParams.set('format','json');
  try{
    const response=await fetch(url,{next:{revalidate:86400},signal:AbortSignal.timeout(6000)});
    if(!response.ok)return Response.json({title:null},{headers:{'Cache-Control':'public, max-age=60, s-maxage=300'}});
    const data=await response.json();
    const title=typeof data.title==='string'?data.title.trim().slice(0,300):null;
    return Response.json({title:title||null},{headers:{'Cache-Control':'public, max-age=3600, s-maxage=86400, stale-while-revalidate=3600'}});
  }catch{return Response.json({title:null},{status:503,headers:{'Cache-Control':'no-store'}});}
}
