'use client';
import {useState} from 'react';
import {ChevronLeft,ChevronRight,ShieldCheck,CalendarDays,FlaskConical,Settings,ChartNoAxesColumn,MessageCircle,Layers,Info,Search} from 'lucide-react';
import {intakeResponsibleRoles,responsibilityCategories,responsibilityTopics} from '../../lib/unified-intake-taxonomy';
import {incomingISO} from '../../lib/incoming-dates';
import {tehranDay,validDay} from '../../lib/operations-date-filter';
import './ticket-dashboard.css';
import {ticketSourceOptions} from '../../lib/ticket-sources-mapping';
const fa=(n:number)=>n.toLocaleString('fa-IR');
const dayShift=(s:string,n:number)=>{const d=new Date(s+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
const pf=new Intl.DateTimeFormat('en-u-ca-persian',{timeZone:'Asia/Tehran',year:'numeric',month:'numeric',day:'numeric'});
const parts=(s:string)=>Object.fromEntries(pf.formatToParts(new Date(s+'T12:00:00Z')).map(p=>[p.type,Number(p.value)]));
const monthStart=(s:string)=>dayShift(s,1-parts(s).day);
const monthTitle=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{timeZone:'Asia/Tehran',year:'numeric',month:'long'});
const persianMonths=['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
export function TicketCalendar({selected,onDay,onAll,monthPicker=false,markedDays=[]}:{selected:string;onDay:(v:string)=>void;onAll:()=>void;monthPicker?:boolean;markedDays?:string[]}){
 const today=tehranDay(),[month,setMonth]=useState(()=>monthStart(validDay(selected)?selected:today));
 const start=monthStart(month),p=parts(start),days:string[]=[];
 for(let i=0;i<32;i++){const d=dayShift(start,i),x=parts(d);if(x.month!==p.month||x.year!==p.year)break;days.push(d)}
 const chosenDate=(year:number,month:number)=>setMonth(incomingISO(year+'/'+month+'/1'));
 const currentYear=parts(today).year;
 const years=[...new Set([...Array.from({length:21},(_,i)=>currentYear-15+i),p.year])].sort((a,b)=>a-b);
 const blanks=(new Date(start+'T12:00:00Z').getUTCDay()+1)%7;
 return <section className="v3-calendar" dir="rtl" aria-label="تقویم شمسی تاریخ دریافت">
 <header><button type="button" aria-label="ماه قبل" onClick={()=>setMonth(monthStart(dayShift(start,-1)))}><ChevronRight size={16}/></button>{monthPicker?<div className="ops-calendar-month">
  <select aria-label="ماه تقویم" value={p.month} onChange={e=>chosenDate(p.year,Number(e.target.value))}>{persianMonths.map((label,i)=><option key={label} value={i+1}>{label}</option>)}</select>
  <select aria-label="سال تقویم" value={p.year} onChange={e=>chosenDate(Number(e.target.value),p.month)}>{years.map(year=><option key={year} value={year}>{fa(year)}</option>)}</select>
 </div>:<b><CalendarDays size={15}/>{monthTitle.format(new Date(start+'T12:00:00Z'))}</b>}<button type="button" aria-label="ماه بعد" onClick={()=>setMonth(monthStart(dayShift(start,days.length)))}><ChevronLeft size={16}/></button></header>
 <div className="v3-calendar-grid">{['ش','ی','د','س','چ','پ','ج'].map(d=><small key={d}>{d}</small>)}{Array.from({length:blanks},(_,i)=><span key={'blank'+i}/>)}{days.map(d=><button type="button" key={d} data-has-records={markedDays.includes(d)||undefined} aria-pressed={selected===d} aria-current={d===today?'date':undefined} aria-label={new Intl.DateTimeFormat('fa-IR',{dateStyle:'full',timeZone:'Asia/Tehran'}).format(new Date(d+'T12:00:00Z'))} onClick={()=>onDay(d)}>{fa(parts(d).day)}</button>)}</div>
 <footer>{!monthPicker&&<button type="button" onClick={()=>{setMonth(monthStart(today));onDay(today)}}>امروز</button>}<button type="button" onClick={onAll}>همه تاریخ‌ها</button></footer>
 </section>
}
export function RoleSidebar({selected,counts,onSelect}:{selected:string;counts:Record<string,number>|null;onSelect:(v:string)=>void}){
 const [expanded,setExpanded]=useState(false);
 return <aside className={'v3-role-sidebar'+(expanded?' expanded':'')} dir="rtl"><h2><ShieldCheck size={17}/>فیلتر تیکت‌ها براساس مسئولیت‌های سازمانی</h2><button type="button" className="v3-role-toggle" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>نمایش مسئولیت‌ها</button><div className="v3-role-options">{[{id:'',label:'همه مسئولیت‌ها'},...intakeResponsibleRoles,{id:'unclassified',label:'نیازمند تعیین حوزه'}].map(r=><button type="button" key={r.id} aria-pressed={selected===r.id} onClick={()=>onSelect(r.id)}><span>{r.label}</span><small>{counts?fa(counts[r.id||'all']??0):'—'}</small></button>)}</div></aside>
}
const researchAreas=[
 {id:'orders',label:'خدمات پژوهشی',Icon:FlaskConical,categories:['service_orders']},
 {id:'projects',label:'اجرای پروژه',Icon:Settings,categories:['service_projects']},
 {id:'results',label:'نتایج',Icon:ChartNoAxesColumn,categories:['service_results']},
 {id:'consultation',label:'مشاوره تخصصی',Icon:MessageCircle,categories:['consult_before','consult_change','consult_execution','consult_results']},
];

type AreaProps={
 role:string;category:string;topic:string;group:string;query:string;source:string;status:string;sort:string;statuses:Record<string,string>;
 onCategory:(v:string)=>void;onTopic:(v:string)=>void;onQuery:(v:string)=>void;onSource:(v:string)=>void;
 onStatus:(v:string)=>void;onSort:(v:string)=>void;onSearch:()=>void;
 onArea:(categories:string[],group:string)=>void;
};

export function ResponsibilityArea({role,category,topic,group,query,source,status,sort,statuses,onStatus,onSort,onCategory,onTopic,onQuery,onSource,onArea,onSearch}:AreaProps){
 const [expanded,setExpanded]=useState(false);
 const label=intakeResponsibleRoles.find(r=>r.id===role)?.label;
 const categories=responsibilityCategories(label?role:'director');
 const selected=categories.find(c=>c.id===category);
 const topics=selected?responsibilityTopics(label?role:'director',selected):[];
 const count=categories.reduce((n,c)=>n+responsibilityTopics(label?role:'director',c).length,0);
 return <section className="v3-responsibility" dir="rtl">
  <header className="v3-role-header"><h3><Layers size={15}/> {label?'حوزه مسئولیت '+label:role==='unclassified'?'نیازمند تعیین حوزه':'حوزه مسئولیت سازمانی'}</h3>
   <form className="v3-search-band" role="search" onSubmit={e=>{e.preventDefault();onSearch()}}><label className="v3-role-search"><input aria-label="جستجوی تیکت‌ها" placeholder="نام محقق / شماره فاکتور / موبایل / آدرس ایمیل" value={query} onChange={e=>onQuery(e.target.value)}/></label><button type="submit" aria-label="جستجو"><Search size={20}/></button></form>
   {label&&<button type="button" className="v3-role-description" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}><Info size={14}/>{expanded?'بستن شرح مسئولیت‌ها':'مشاهده شرح کامل مسئولیت‌ها'}</button>}
  </header>
  {role==='senior_research'&&<div className="v3-topics">{researchAreas.map(({id,label,Icon,categories:ids})=><button key={id} type="button" aria-pressed={ids.length===1?category===ids[0]:group==='consultation'&&!category} onClick={()=>onArea(ids,ids.length>1?'consultation':'')}><Icon size={14}/>{label}</button>)}</div>}
  <div className="v3-role-fields v3-five-filters">
   <select aria-label="دسته اصلی" value={category} onChange={e=>onCategory(e.target.value)}><option value="">دسته اصلی</option>{categories.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select>
   <select aria-label="موضوعات" disabled={!selected} value={topic} onChange={e=>onTopic(e.target.value)}><option value="">موضوعات</option>{topics.map(t=><option key={t.title} value={t.title}>{t.title}</option>)}</select>
   <select aria-label="وضعیت" value={status} onChange={e=>onStatus(e.target.value)}><option value="">همه وضعیت‌ها</option>{Object.entries(statuses).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select>
   <select aria-label="ترتیب پیام‌ها" value={sort} onChange={e=>onSort(e.target.value)}><option value="desc">ترتیب: جدیدترین دریافت</option><option value="asc">ترتیب: قدیمی‌ترین دریافت</option></select>
   <select aria-label="منبع تیکت" value={source} onChange={e=>onSource(e.target.value)}>{ticketSourceOptions.map(o=><option key={o.id} value={o.id}>{o.label}</option>)}</select>
  </div>
  <div className="v3-role-fields v3-role-utility">

   {label&&<small>{fa(count)} موضوع {role==='director'||role==='senior_research'?'تحت نظارت':'اجرایی'}</small>}
  </div>
  {expanded&&label&&<div className="v3-role-compact-description"><select aria-label="انتخاب موضوع از شرح کامل مسئولیت" value={selected&&topic?JSON.stringify([selected.id,topic]):''} onChange={e=>{
   if(!e.target.value){onCategory('');return;}
   const [id,title]=JSON.parse(e.target.value) as [string,string];
   onCategory(id);onTopic(title);
  }}><option value="">انتخاب از تمام موضوع‌های این مسئولیت</option>{categories.map(c=><optgroup key={c.id} label={c.title}>{responsibilityTopics(role,c).map(t=><option key={t.title} value={JSON.stringify([c.id,t.title])}>{t.title}</option>)}</optgroup>)}</select></div>}
 </section>;
}
