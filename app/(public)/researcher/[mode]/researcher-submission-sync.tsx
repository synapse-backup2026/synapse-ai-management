'use client';

import {useEffect} from 'react';
import {useRouter} from 'next/navigation';

export default function ResearcherSubmissionSync(){
 const router=useRouter();
 useEffect(()=>{
  const refresh=(event:MessageEvent)=>{
   const frame=document.querySelector<HTMLIFrameElement>('iframe[data-researcher-form]');
   if(frame&&event.origin===window.location.origin&&event.source===frame.contentWindow&&event.data==='synapse:researcher-submitted')router.refresh();
  };
  window.addEventListener('message',refresh);
  return ()=>window.removeEventListener('message',refresh);
 },[router]);
 return null;
}
