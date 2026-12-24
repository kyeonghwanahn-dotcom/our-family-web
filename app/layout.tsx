import type {Metadata, Viewport} from 'next';
import './globals.css';

const title='Our Family, Always';
const description='멀리 있어도, 마음은 언제나 함께.';
function publicOrigin() {
  const configured=process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const vercel=process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  for(const value of [configured,vercel?'https://'+vercel:undefined,'https://our-family-web-q6aj.vercel.app']){
    if(!value) continue;
    try { const url=new URL(value); if(url.protocol==='https:'||url.protocol==='http:') return new URL(url.origin); } catch {}
  }
  return new URL('https://our-family-web-q6aj.vercel.app');
}
export const metadata:Metadata={
  metadataBase:publicOrigin(),
  title,
  description,
  robots:{index:false,follow:false},
  openGraph:{
    title,description,siteName:'Hello, Our Days!',type:'website',locale:'ko_KR',
    images:[{url:'/family-share.jpg',width:1672,height:941,alt:'황금빛 들판과 따뜻한 저녁 하늘 · Hello, Our Days!'}],
  },
  twitter:{card:'summary_large_image',title,description,images:['/family-share.jpg']},
  manifest:'/manifest.webmanifest',
  icons:{icon:'/icons/icon-192.png',apple:'/icons/icon-192.png'},
  appleWebApp:{capable:true,title:'Hello, Our Days!',statusBarStyle:'default'},
};
export const viewport:Viewport={themeColor:'#fff9f1',width:'device-width',initialScale:1};
export default function RootLayout({children}:{children:React.ReactNode}){
  return <html lang="ko"><body>{children}</body></html>;
}
