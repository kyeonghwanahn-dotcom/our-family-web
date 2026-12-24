import {createElement} from 'react';
import {MessageCircle,Images,Video,Mail,NotebookPen,CalendarDays,Plane,Cake,FolderHeart} from 'lucide-react';
export const boardColors=['blue','purple','peach','rose','sand','teal','sage'] as const;
export type BoardColor=typeof boardColors[number];
export type FamilyBoard={id:string;name:string;color:BoardColor;icon:string;active:boolean;sort_order:number};
export const colorLabels:Record<BoardColor,string>={blue:'파랑',purple:'보라',peach:'코랄',rose:'분홍',sand:'골드',teal:'청록',sage:'연두'};
const emojiIcon=(emoji:string)=>function EmojiIcon({size=24}:{size?:number|string}){
 return createElement('span',{'aria-hidden':true,style:{fontSize:typeof size==='number'?size+'px':size,lineHeight:1,display:'inline-flex',alignItems:'center',justifyContent:'center',flexShrink:0}},emoji);
};
const icons={free:MessageCircle,photo:Images,video:Video,letter:Mail,diary:NotebookPen,calendar:CalendarDays,travel:Plane,anniversary:Cake,yulchon:emojiIcon("🏡"),incheon:emojiIcon("🌊"),seoul:emojiIcon("🏙️"),sea:emojiIcon("🚢"),custom:FolderHeart};
export const boardIcon=(icon:string)=>icons[icon as keyof typeof icons]||FolderHeart;
export function normalizeBoards(rows:unknown):FamilyBoard[]{
 if(!Array.isArray(rows))return [];
 return rows.filter((r):r is FamilyBoard=>r&&typeof r.id==='string'&&typeof r.name==='string'&&typeof r.active==='boolean')
 .map(r=>({...r,color:boardColors.includes(r.color)?r.color:'blue',sort_order:Number(r.sort_order)||0}))
 .sort((a,b)=>a.sort_order-b.sort_order||a.name.localeCompare(b.name,'ko'));
}
