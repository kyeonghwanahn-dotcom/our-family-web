import type {Metadata, Viewport} from 'next';
import './globals.css';
export const metadata:Metadata={title:'OUR FAMILY · 우리 가족',description:'가족만 함께하는 비공개 사진첩과 추억 공간',robots:{index:false,follow:false},manifest:'/manifest.webmanifest',icons:{icon:'/icons/icon-192.png',apple:'/icons/icon-192.png'},appleWebApp:{capable:true,title:'OUR FAMILY',statusBarStyle:'default'}};
export const viewport:Viewport={themeColor:'#f5f1e9',width:'device-width',initialScale:1};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="ko"><body>{children}</body></html>}
