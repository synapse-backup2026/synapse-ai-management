'use client';
import {useEffect,useRef,type ReactNode} from 'react';
import {Inbox,MailOpen,CalendarClock,Hourglass,ClockAlert,UserRoundX} from 'lucide-react';
import {useRouter} from 'next/navigation';
import {TicketCalendar} from './ticket-v3-controls';
import './ticket-dashboard.css';
type Kind='all'|'new'|'today'|'waiting'|'overdue'|'unassigned';
type Props={total:number;newCount:number;today:number;waiting:number;overdue:number;unassigned:number;active:Kind|'';desk?:boolean;onSelect:(id:Kind)=>void};
const cards=[
 {id:'all',title:'همه تیکت‌ها',Icon:Inbox},
 {id:'new',title:'جدید',Icon:MailOpen},
 {id:'today',title:'پیگیری امروز',Icon:CalendarClock},
 {id:'waiting',title:'منتظر پاسخ',Icon:Hourglass},
 {id:'overdue',title:'موعد گذشته',Icon:ClockAlert},
 {id:'unassigned',title:'بدون مسئول',Icon:UserRoundX},
] as const;
export default function TicketDashboard({total,newCount,today,waiting,overdue,unassigned,active,desk,onSelect}:Props){
 const counts={all:total,new:newCount,today,waiting,overdue,unassigned};
 return <section className="ticket-dashboard" aria-label="وضعیت کارتابل تیکت‌ها" dir="rtl">
  <div className="ticket-dashboard-cards">{cards.map(({id,title,Icon})=><button type="button" key={id} className={'ticket-dashboard-card ticket-card-'+id+(active===id?' is-current':'')} aria-pressed={active===id} onClick={()=>onSelect(id)}>
   <span className="ticket-dashboard-icon"><Icon size={18} aria-hidden="true"/></span>
   <span className="ticket-dashboard-label">{desk&&id==='overdue'?'نیازمند اقدام فوری':desk&&id==='unassigned'?'در انتظار بررسی':title}</span>
   <strong>{Number(counts[id]||0).toLocaleString('fa-IR')}</strong>
  </button>)}</div>
 </section>;
}

export function TicketOverviewFrame({children}:{children:ReactNode}){
 const frame=useRef<HTMLElement>(null);
 useEffect(()=>{
  const element=frame.current;
  if(!element)return;
  const resize=()=>{
   const height=window.innerHeight-Math.max(0,element.getBoundingClientRect().top);
   element.style.setProperty('--ticket-first-screen',element.clientWidth>=840?Math.max(0,Math.floor(height))+'px':'0px');
  };
  const observer=new ResizeObserver(resize);
  observer.observe(element);
  window.addEventListener('resize',resize);
  resize();
  return ()=>{observer.disconnect();window.removeEventListener('resize',resize);};
 },[]);
 return <section ref={frame} className="v3-first-screen" aria-label="نمای کلی تیکت و پشتیبانی">{children}</section>;
}

export function TicketDeskOverview({counts,active,day,filters,allDays,dateURL}:{
 counts:Record<Kind,number>;active:Kind;day:string;filters:Record<Kind,string>;allDays:string;dateURL:string;
}){
 const router=useRouter();
 return <div className="ticket-v3 ticket-desk-overview">
  <div className="v3-overview">
   <TicketDashboard desk total={counts.all} newCount={counts.new} today={counts.today} waiting={counts.waiting}
    overdue={counts.overdue} unassigned={counts.unassigned} active={active} onSelect={id=>router.push(filters[id],{scroll:false})}/>
   <TicketCalendar selected={day} onDay={value=>router.push(dateURL+value,{scroll:false})}
    onAll={()=>router.push(allDays,{scroll:false})}/>
  </div>
 </div>;
}
