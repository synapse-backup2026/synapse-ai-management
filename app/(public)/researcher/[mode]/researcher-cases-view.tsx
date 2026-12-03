'use client';

import {useState,type ReactNode} from 'react';
import Link from 'next/link';
import ResearcherCalendar from './researcher-calendar';
import {Archive,CheckCircle2,Clock,FolderOpen,PauseCircle,PlayCircle} from 'lucide-react';
import type {readResearcherCases} from '../../../../lib/researcher-cases';
import dashboard from './dashboard-home.module.css';
import styles from '../../public.module.css';

type Case=Awaited<ReturnType<typeof readResearcherCases>>[number];
const categories:Record<string,string>={raw:'داده‌های خام',images:'تصاویر و میکروگراف‌ها',spreadsheet:'Excel / CSV',graphpad:'GraphPad Prism',analysis:'تحلیل آماری و نمودارها',report:'گزارش نهایی PDF / Word',other:'سایر مستندات'};
const summaries=[
 ['همه پرونده‌ها',FolderOpen],['آماده اجرا',PlayCircle],['در حال اجرا',Clock],['متوقف‌شده',PauseCircle],['در آستانه اتمام',CheckCircle2],['اتمام‌یافته',Archive],
] as const;
const tabs=['خلاصه پرونده','خدمات سفارش و آزمایشگاهی','مدیریت نمونه‌ها','پرداخت‌ها و هزینه‌ها','داده‌ها و نتایج'];
const fa=new Intl.NumberFormat('fa-IR');
const persian=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{dateStyle:'short',timeZone:'Asia/Tehran'});
const gregorian=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'});
const clock=new Intl.DateTimeFormat('fa-IR',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Tehran'});
const stamp=(value:string)=>/^\d{4}-\d{2}-\d{2}$/.test(value)?new Date(value+'T12:00:00Z'):new Date(value);
const day=(value:string)=>Number.isFinite(+stamp(value))?persian.format(stamp(value)):'—';
const hour=(value:string)=>value.includes('T')&&Number.isFinite(+stamp(value))?clock.format(stamp(value)):'—';
const money=(value:number|null|undefined)=>value==null?'—':fa.format(value)+' ریال';
const normalize=(value:string)=>value.replace(/[۰-۹٠-٩]/g,d=>String('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩'.indexOf(d)%10)).trim().toLowerCase();
const included=(values:string[],search:string)=>normalize(values.join(' ')).includes(normalize(search));
const payState=(item:Case)=>{
 const finances=item.projects.map((project:any)=>project.finance);
 if(!finances.length||finances.some((f:any)=>f.balance==null))return 'تعیین نشده';
 if(finances.every((f:any)=>f.balance===0))return 'تسویه‌شده';
 return finances.some((f:any)=>f.paid>0)?'پرداخت بخشی':'در انتظار پرداخت';
};
const runState=(item:Case)=>{
 if(!item.projects.length)return 'در انتظار بررسی';
 if(item.projects.every((p:any)=>p.state==='done'))return 'اتمام‌یافته';
 if(item.projects.some((p:any)=>p.state==='doing'))return 'در حال اجرا';
 if(item.projects.some((p:any)=>p.state==='blocked'))return 'متوقف‌شده';
 if(item.state==='ready')return 'در آستانه اتمام';
 if(['پرداخت بخشی','در انتظار پرداخت'].includes(payState(item)))return 'در انتظار پرداخت';
 if(!item.projects.some((p:any)=>p.samples.some((s:any)=>s.kind==='تحویل از محقق')))return 'در انتظار ارسال نمونه';
 return 'آماده اجرا';
};

function Table({heads,rows,empty='موردی ثبت نشده است.'}:{heads:string[];rows:ReactNode[][];empty?:string}){
 if(!rows.length)return <p>{empty}</p>;
 return <div className={styles.researcherTable}><table><thead><tr>{heads.map(h=><th key={h} scope="col">{h}</th>)}</tr></thead>
  <tbody>{rows.map((row,index)=><tr key={index}>{row.map((cell,n)=><td key={n}>{cell}</td>)}</tr>)}</tbody></table></div>;
}
function Fields({items}:{items:[string,ReactNode][]}){
 return <dl className={dashboard.caseFields}>{items.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value||'—'}</dd></div>)}</dl>;
}

export default function ResearcherCasesView({cases}:{cases:Case[]}){
 const [active,setActive]=useState<Case|null>(null);
 const [tab,setTab]=useState(0);
 const [projectIndex,setProjectIndex]=useState(0);
 const [category,setCategory]=useState('');
 const [status,setStatus]=useState('همه پرونده‌ها');
 const [date,setDate]=useState('');
 const [filters,setFilters]=useState({query:'',name:'',reference:'',title:''});
 const registrationDates=cases.flatMap(item=>Number.isFinite(+stamp(item.created))?[gregorian.format(stamp(item.created))]:[]);
 const project=active?.projects[projectIndex];
 const finance=project?.finance;
 const visible=cases.filter(item=>(status===summaries[0][0]||runState(item)===status)
  &&(!date||Number.isFinite(+stamp(item.created))&&gregorian.format(stamp(item.created))===date)
  &&included([item.name,item.title,item.reference,item.id,...item.projects.flatMap((p:any)=>[p.title,p.finance.number])],filters.query)
  &&included([item.name],filters.name)&&included([item.reference,item.id],filters.reference)
  &&included([item.title,...item.projects.map((p:any)=>p.title)],filters.title));
 function open(item:Case,section:number){
  setActive(item);setTab(section);setProjectIndex(0);setCategory('');
 }
 return <div className={dashboard.caseWorkspace}>
  <h1>مدیریت یکپارچه پرونده‌ها و پروژه‌ها</h1>
  {!active?<><section className={dashboard.panel}>
   <div className={dashboard.caseFilters}><div><div className={dashboard.caseFields}>{summaries.map(([label,Icon])=><button type="button" key={label} aria-pressed={status===label} onClick={()=>setStatus(label)}>
    <Icon size={17} aria-hidden="true"/> {label} · {fa.format(cases.filter(c=>label===summaries[0][0]||runState(c)===label).length)}
   </button>)}</div>
   <div className={dashboard.caseControls}><label>جستجوی پرونده<input type="search" value={filters.query} onChange={event=>setFilters({...filters,query:event.target.value})}/></label>
   </div>
   <details><summary>فیلترهای تکمیلی</summary><div className={dashboard.caseControls}>
    {([['name','نام محقق'],['reference','شماره پرونده'],['title','عنوان پروژه']] as const).map(([field,label])=><label key={field}>{label}<input type="search" value={filters[field]} onChange={event=>setFilters({...filters,[field]:event.target.value})}/></label>)}
    <button type="button" onClick={()=>{setDate('');setStatus(summaries[0][0]);setFilters({query:'',name:'',reference:'',title:''})}}>پاک‌کردن فیلترها</button>
   </div></details></div>
   <section aria-label="تقویم تاریخ ثبت"><h2>تقویم ثبت پرونده‌ها</h2><ResearcherCalendar dateFilter={{value:date,dates:registrationDates,onChange:setDate}}/></section></div>
  </section>
  <section className={dashboard.panel}><h2>پرونده‌های ثبت‌شده · {fa.format(visible.length)}</h2>
   <Table heads={['شماره پرونده','شماره فاکتور','نام محقق','عنوان پژوهش','آزمایشگاه‌ها','وضعیت نمونه','وضعیت اجرا','وضعیت پرداخت','مهلت اولین پرداخت','عملیات']} rows={visible.map(item=>[
    <span id={'record-'+item.id} key={item.id}><bdi>{item.reference||item.id}</bdi></span>,
    item.projects.map((p:any)=>p.finance.number).filter(Boolean).join('، ')||'—',item.name,item.title,
    [...new Set(item.projects.flatMap((p:any)=>p.labs))].join('، ')||'—',
    item.projects.some((p:any)=>p.samples.length)?'گردش ثبت‌شده':'ثبت نشده',runState(item),payState(item),
    day(item.projects.map((p:any)=>p.finance.due).filter(Boolean).sort()[0]||''),
    <div className={dashboard.caseControls} key="actions"><button type="button" onClick={()=>open(item,0)}>مشاهدهٔ جزئیات</button><button type="button" onClick={()=>open(item,3)}>پرداخت آنلاین</button></div>,
   ])} empty="پرونده‌ای با این فیلترها پیدا نشد."/>
  </section></>:<>
   <section className={dashboard.panel}><button type="button" onClick={()=>{setActive(null);setTab(0)}}>بازگشت به فهرست</button>
    <h2>{active.title}</h2><p>پروندهٔ <bdi>{active.reference||active.id}</bdi></p>
    {!!active.projects.length&&<label>پروژه و فاکتور<select value={projectIndex} onChange={event=>{setProjectIndex(Number(event.target.value));setCategory('')}}>{active.projects.map((p:any,index:number)=><option value={index} key={p.id}>{p.title} · {p.finance.number||'بدون فاکتور'}</option>)}</select></label>}
   </section>
   <nav className={dashboard.caseControls} aria-label="جزئیات پرونده">{tabs.map((name,index)=><button type="button" key={name} aria-pressed={tab===index} onClick={()=>setTab(index)}>{name}</button>)}</nav>
   <section className={dashboard.panel}>
    {tab===0?<><Fields items={[[ 'پژوهشگر',active.name],['ایمیل',active.email],['موبایل',active.phone],['نشانی',project?.address],['پذیرشگر',project?.receptionist],['مسئول پرونده',project?.responsible],['فاکتور',finance?.number],['وضعیت اجرا',runState(active)]]}/>{active.description&&<p className={styles.researcherDescription}>{active.description}</p>}</>:
     tab===1?<Table heads={['خدمت سفارش‌شده','آزمایشگاه','تعداد','واحد']} rows={(project?.services||[]).map((s:any)=>[s.name,s.lab,fa.format(s.quantity),s.unit])}/>:
     tab===2?<><Table heads={['مرحله','تحویل‌دهنده','تحویل‌گیرنده','تاریخ','ساعت','نوع نمونه','مقدار']} rows={(project?.samples||[]).map((s:any)=>[s.kind,s.from,s.to,day(s.at),hour(s.at),s.name,fa.format(s.quantity)+' '+s.unit])}/><Link href="/researcher/account?section=samples">رفتن به ثبت نمونه‌ها</Link></>:
     tab===3?<><Fields items={[[ 'مبلغ کل',money(finance?.total)],['مالیات و عوارض ثبت‌شده',money(finance?.tax)],['مجموع وصول‌شده',money(finance?.paid)],['مانده',money(finance?.balance)],['درصد مانده',finance?.total&&finance.balance!=null?fa.format(Math.round(finance.balance/finance.total*100))+'٪':'—'],['وضعیت',payState({...active,projects:project?[project]:[]})],['تعداد پرداخت‌ها',fa.format((finance?.receipts||[]).filter((r:any)=>r.kind==='receipt').length)]]}/>
      <Table heads={['نوع','شرح','تاریخ','ساعت','مبلغ','شماره پیگیری']} rows={(finance?.receipts||[]).map((r:any)=>[r.kind==='refund'?'استرداد':'دریافت',r.description,day(r.paid_at),hour(r.paid_at),money(Number(r.amount_rial)),r.reference])}/>
      <p>درگاه پرداخت آنلاین هنوز متصل نیست. <Link href="/researcher/account?section=support">پیگیری پرداخت از پشتیبانی</Link></p>
     </>:<>
      <h2>داده‌ها و نتایج · فاکتور {finance?.number||'—'}</h2>
      <div className={dashboard.caseControls}><button type="button" aria-pressed={category===''} onClick={()=>setCategory('')}>همهٔ پیوست‌ها</button>{Object.entries(categories).map(([key,label])=><button key={key} type="button" aria-pressed={category===key} onClick={()=>setCategory(key)}>{label}</button>)}</div>
      <Table heads={['نام پیوست','دسته','تاریخ انتشار','دریافت']} rows={(project?.files||[]).filter((f:any)=>!category||f.section===category).map((f:any)=>[f.name,categories[f.section],day(f.date),
       <a key={f.id} href={'/api/researcher/results?'+new URLSearchParams({project:project.id,file:f.id})}>دانلود پیوست</a>])} empty="پیوست منتشرشده‌ای در این دسته وجود ندارد."/>
     </>}
   </section>
  </>}
 </div>;
}
