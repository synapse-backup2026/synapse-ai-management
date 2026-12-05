'use client';

import {useEffect,useRef} from 'react';
import {usePathname,useRouter,useSearchParams} from 'next/navigation';
import {ArrowRight,Globe} from 'lucide-react';
import styles from './portal-navigation.module.css';

const hasLegacyOperationsNav=(query:string)=>{
 const params=new URLSearchParams(query);
 return !!params.get('view')||params.get('direction')==='visit';
};
const staffPath=/^\/(?:dashboard|work|staff|manage|operations|finance|finance-print|laboratories|sample-intake|accounts|account|ai)(?:\/|$)/;
export const portalBackEvent='synapse:portal-back';
type PageNavigation={currentEntry?:{index:number};entries:()=>{index:number;url?:string}[];back:()=>unknown};

export default function PortalNavigation({portal}:{portal:'staff'|'researcher'}){
 const router=useRouter();
 const path=usePathname();
 const search=useSearchParams().toString();
 const current=path+(search?'?'+search:'');
 const previous=useRef<string[]>([]);
 const home=portal==='staff'?'/dashboard':'/researcher/account';
 const inside=(pathname:string)=>portal==='staff'?staffPath.test(pathname):pathname==='/researcher/account';
 useEffect(()=>{
  try{
   const key='synapse-workspace-history:'+portal;
   const stored=JSON.parse(sessionStorage.getItem(key)||'[]');
   const pages:string[]=Array.isArray(stored)?stored.filter(page=>typeof page==='string'&&page.startsWith('/')&&!page.startsWith('//')):[];
   const index=pages.lastIndexOf(current);
   previous.current=index<0?pages.slice(-24):pages.slice(0,index);
   sessionStorage.setItem(key,JSON.stringify([...previous.current,current]));
  }catch{previous.current=[]}
 },[current,portal]);

 function back(){
  if(!window.dispatchEvent(new CustomEvent(portalBackEvent,{cancelable:true})))return;
  const navigation=(window as Window&{navigation?:PageNavigation}).navigation;
  const entry=navigation?.entries().find(entry=>entry.index===(navigation.currentEntry?.index??0)-1);
  if(entry?.url){
   const url=new URL(entry.url);
   if(url.origin===location.origin&&inside(url.pathname)){navigation?.back();return}
  }
  const last=previous.current.at(-1);
  const target=last?new URL(last,location.origin):null;
  if(target?.origin===location.origin&&inside(target.pathname)){router.replace(target.pathname+target.search+target.hash);return}
  router.replace(home);
 }

 if(portal==='staff'&&path==='/operations'&&!hasLegacyOperationsNav(search))return null;
 return <nav className={styles.portalNavigation} aria-label="پیمایش کارتابل">
  <button type="button" onClick={back}><ArrowRight size={17} aria-hidden="true"/>صفحهٔ قبل</button>
  <a href="/"><Globe size={17} aria-hidden="true"/>صفحهٔ اصلی سایت</a>
 </nav>;
}
