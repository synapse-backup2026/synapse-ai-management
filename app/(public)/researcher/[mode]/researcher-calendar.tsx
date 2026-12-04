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
const isoDate=new Intl.DateTimeFormat('sv-SE',{timeZone:zone});
type Event={id:string;title:string;date:string};
const start=(date:number)=>date-(day(date)-1)*dayMs;

export default function ResearcherCalendar({compact=false,events=[],dateFilter}:{compact?:boolean;events?:Event[]|null;dateFilter?:{value:string;dates:string[];onChange:(value:string)=>void}}){
 const [now,setNow]=useState(0);
 const [selected,setSelected]=useState(0);
 const [picked,setPicked]=useState<string|null>(null);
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
 const today=isoDate.format(now);
 const visible=(events??[]).filter(event=>picked?event.date===picked:event.date>=today);
 const marked=new Set(dateFilter?.dates??(events??[]).map(event=>event.date));
 const selectedDay=dateFilter?.value??picked;
 const choose=(value:string|null)=>{if(dateFilter)dateFilter.onChange(value||'');else setPicked(value)};
 const move=(date:number)=>{setSelected(date);choose(null)};
 const offset=['Sat','Sun','Mon','Tue','Wed','Thu','Fri'].indexOf(weekday.format(first));
 const dates=Array.from({length:31},(_,index)=>first+index*dayMs).filter((date,index)=>day(date)===index+1);
 return <section className={styles.researcherCalendar} data-case-calendar={dateFilter?true:undefined} aria-label="تقویم شمسی">
  <header>
   <button type="button" aria-label="سال قبل" onClick={()=>move(first-351*dayMs)}>«</button>
   <button type="button" aria-label="ماه قبل" onClick={()=>move(first-dayMs)}><ChevronRight size={17}/></button>
   <strong aria-live="polite">{label.format(first)}</strong>
   <button type="button" aria-label="ماه بعد" onClick={()=>move(first+dates.length*dayMs)}><ChevronLeft size={17}/></button>
   <button type="button" aria-label="سال بعد" onClick={()=>move(first+379*dayMs)}>»</button>
  </header>
  <div>{['ش','ی','د','س','چ','پ','ج'].map(d=><span key={d}>{d}</span>)}{Array.from({length:offset},(_,i)=><span key={i}/>)}{dates.map(date=>{
   const key=isoDate.format(date);
   return <button type="button" key={date} aria-label={fullDate.format(date)+(marked.has(key)?dateFilter?'، دارای پرونده':'، دارای موعد':'')}
    data-deadline={marked.has(key)||undefined} aria-current={key===today?'date':undefined} aria-pressed={key===selectedDay}
    onClick={()=>choose(key===selectedDay?null:key)}>{day(date).toLocaleString('fa-IR')}</button>;
  })}</div>
  {dateFilter?<footer><button type="button" onClick={()=>choose(null)}>همهٔ تاریخ‌ها</button></footer>:<footer>
   <h3>{picked?fullDate.format(new Date(picked+'T12:00:00Z')):'موعدهای پیش رو'}</h3>
   {picked&&<button type="button" onClick={()=>move(now)}>نمایش موعدهای پیش رو</button>}
   {events===null?<p role="status">بارگذاری موعدها انجام نشد.</p>:visible.length?<ul>{visible.map(event=>
    <li key={event.id}><a href={'/researcher/account?section=orders#record-'+encodeURIComponent(event.id)}>{event.title}</a>
     <small>{fullDate.format(new Date(event.date+'T12:00:00Z'))}</small></li>)}</ul>:<p>موعدی ثبت نشده است.</p>}
  </footer>}
 </section>;
}
