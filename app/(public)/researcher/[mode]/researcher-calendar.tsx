'use client';

import {useEffect,useState} from 'react';
import {ChevronLeft,ChevronRight} from 'lucide-react';
import styles from '../../public.module.css';

const dayMs=86400000;
const zone='Asia/Tehran';
const parts=new Intl.DateTimeFormat('en-u-ca-persian',{timeZone:zone,year:'numeric',month:'numeric',day:'numeric'});
const label=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{timeZone:zone,year:'numeric',month:'long'});
const weekday=new Intl.DateTimeFormat('en-US',{timeZone:zone,weekday:'short'});
const fullDate=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{timeZone:zone,dateStyle:'full'});
const clock=new Intl.DateTimeFormat('fa-IR',{timeZone:zone,timeStyle:'medium'});
const day=(date:number)=>Number(parts.formatToParts(date).find(part=>part.type==='day')?.value);
const start=(date:number)=>date-(day(date)-1)*dayMs;

export default function ResearcherCalendar({compact=false}:{compact?:boolean}){
 const [now,setNow]=useState(0);
 const [selected,setSelected]=useState(0);
 useEffect(()=>{
  const update=()=>setNow(Date.now());
  update();
  if(!compact)return;
  const shortcut=(event:KeyboardEvent)=>{
   if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){
    event.preventDefault();
    document.getElementById('researcher-search')?.focus();
   }
  };
  window.addEventListener('keydown',shortcut);
  const timer=setInterval(update,1000);
  return ()=>{
   clearInterval(timer);
   window.removeEventListener('keydown',shortcut);
  };
 },[compact]);
 if(compact)return <div className={styles.researcherClock}><span>◷ به وقت تهران</span><b dir="ltr">{now?clock.format(now):'—'}</b><small>{now?fullDate.format(now):''}</small></div>;
 if(!now)return <section className={styles.researcherCalendar} aria-label="تقویم شمسی"/>;
 const first=start(selected||now);
 const offset=['Sat','Sun','Mon','Tue','Wed','Thu','Fri'].indexOf(weekday.format(first));
 const dates=Array.from({length:31},(_,index)=>first+index*dayMs).filter((date,index)=>day(date)===index+1);
 return <section className={styles.researcherCalendar} aria-label="تقویم شمسی">
  <header><button type="button" aria-label="ماه بعد" onClick={()=>setSelected(first+dates.length*dayMs)}><ChevronRight size={17}/></button><strong>{label.format(first)}</strong><button type="button" aria-label="ماه قبل" onClick={()=>setSelected(first-dayMs)}><ChevronLeft size={17}/></button></header>
  <div>{['ش','ی','د','س','چ','پ','ج'].map(d=><span key={d}>{d}</span>)}{Array.from({length:offset},(_,i)=><span key={i}/>)}{dates.map(date=><span key={date} aria-current={parts.format(date)===parts.format(now)?'date':undefined}>{day(date).toLocaleString('fa-IR')}</span>)}</div>
 </section>;
}
