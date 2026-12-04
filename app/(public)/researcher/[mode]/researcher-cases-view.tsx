'use client';

import {useState,type ReactNode} from 'react';
import Link from 'next/link';
import ResearcherCalendar from './researcher-calendar';
import {Archive,CheckCircle2,Clock,FolderOpen,PauseCircle,PlayCircle} from 'lucide-react';
import {ResearcherOrderReport} from '../../../../components/researcher-order-report';
import type {readResearcherCases,readResearcherSampleRegistrations} from '../../../../lib/researcher-cases';
import dashboard from './dashboard-home.module.css';
import styles from '../../public.module.css';

type Case=Awaited<ReturnType<typeof readResearcherCases>>[number];
type SampleRegistration=Awaited<ReturnType<typeof readResearcherSampleRegistrations>>[number];
const custodyGroups=[
 ['intake','تحویل محقق به پذیرش'],['lab','تحویل پذیرش به آزمایشگاه'],
 ['return','عودت آزمایشگاه به پذیرش'],['researcher','تحویل نهایی به محقق'],
] as const;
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

function PaymentPreview({invoice,balance,onBack}:{invoice:string;balance:number|null;onBack:()=>void}){
 return <section className={dashboard.panel} aria-labelledby="case-payment-title">
  <button type="button" onClick={onBack}>بازگشت به پرداخت‌ها و هزینه‌ها</button>
  <h2 id="case-payment-title">پیش‌نمایش پرداخت آنلاین</h2>
  <Fields items={[[ 'شماره فاکتور',invoice||'صادر نشده'],['ماندهٔ قابل پرداخت',money(balance)],['وضعیت درگاه','در انتظار اتصال بانکی']]}/>
  <fieldset className={dashboard.checkoutPreview} disabled>
   <legend>اطلاعاتی که در درگاه بانک وارد می‌شود</legend>
   <label>شماره کارت<input readOnly placeholder="•••• •••• •••• ••••" dir="ltr"/></label>
   <label>تاریخ انقضا<input readOnly placeholder="•• / ••" dir="ltr"/></label>
   <label>CVV2<input readOnly placeholder="•••" dir="ltr"/></label>
   <label>رمز پویا<input readOnly placeholder="••••••" dir="ltr"/></label>
   <button type="button">ادامه در درگاه بانکی</button>
  </fieldset>
  <p>پس از فعال‌سازی، اطلاعات کارت در درگاه بانک وارد می‌شود و مبلغ پس از تأیید تراکنش در همین پرونده ثبت خواهد شد.</p>
 </section>;
}
export default function ResearcherCasesView({cases,sampleRegistrations}:{cases:Case[];sampleRegistrations:SampleRegistration[]|null}){
 const [active,setActive]=useState<Case|null>(null);
 const [tab,setTab]=useState(0);
 const [list,setList]=useState<'orders'|'samples'>('orders');
 const [checkout,setCheckout]=useState(false);
 const [projectIndex,setProjectIndex]=useState(0);
 const [category,setCategory]=useState('');
 const [status,setStatus]=useState('همه پرونده‌ها');
 const [date,setDate]=useState('');
 const [filters,setFilters]=useState({query:'',name:'',reference:'',title:''});
 const registrationDates=(list==='orders'?cases.map(item=>item.created):(sampleRegistrations||[]).map(item=>item.date))
  .flatMap(value=>Number.isFinite(+stamp(value))?[gregorian.format(stamp(value))]:[]);
 const sampleRows=(sampleRegistrations||[]).filter(item=>!date||Number.isFinite(+stamp(item.date))&&gregorian.format(stamp(item.date))===date);
 const project=active?.projects[projectIndex];
 const finance=project?.finance;
 const visible=cases.filter(item=>(status===summaries[0][0]||runState(item)===status)
  &&(!date||Number.isFinite(+stamp(item.created))&&gregorian.format(stamp(item.created))===date)
  &&included([item.name,item.title,item.reference,item.id,...item.projects.flatMap((p:any)=>[p.title,p.finance.number])],filters.query)
  &&included([item.name],filters.name)&&included([item.reference,item.id],filters.reference)
  &&included([item.title,...item.projects.map((p:any)=>p.title)],filters.title));
 function open(item:Case,section:number){
  setActive(item);setTab(section);setCheckout(false);setProjectIndex(0);setCategory('');
 }
 return <div className={dashboard.caseWorkspace}>
  <h1>مدیریت یکپارچه پرونده‌ها و پروژه‌ها</h1>
  {!active?<><nav className={dashboard.caseControls} aria-label="نوع ثبت">
   <button type="button" aria-pressed={list==='orders'} onClick={()=>{setList('orders');setDate('')}}>سفارش‌های خدمات پژوهشی</button>
   <button type="button" aria-pressed={list==='samples'} onClick={()=>{setList('samples');setDate('')}}>برگه‌های ثبت نمونه</button>
  </nav><section className={dashboard.panel}>
   <div className={dashboard.caseFilters}><div>{list==='orders'?<><div className={dashboard.caseFields}>{summaries.map(([label,Icon])=><button type="button" key={label} aria-pressed={status===label} onClick={()=>setStatus(label)}>
    <Icon size={17} aria-hidden="true"/> {label} · {fa.format(cases.filter(c=>label===summaries[0][0]||runState(c)===label).length)}
   </button>)}</div>
   <div className={dashboard.caseControls}><label>جستجوی پرونده<input type="search" value={filters.query} onChange={event=>setFilters({...filters,query:event.target.value})}/></label>
   </div>
   <details><summary>فیلترهای تکمیلی</summary><div className={dashboard.caseControls}>
    {([['name','نام محقق'],['reference','شماره پرونده'],['title','عنوان پروژه']] as const).map(([field,label])=><label key={field}>{label}<input type="search" value={filters[field]} onChange={event=>setFilters({...filters,[field]:event.target.value})}/></label>)}
    <button type="button" onClick={()=>{setDate('');setStatus(summaries[0][0]);setFilters({query:'',name:'',reference:'',title:''})}}>پاک‌کردن فیلترها</button>
   </div></details></>:<Link href="/researcher/account?section=samples">ثبت برگهٔ نمونهٔ جدید</Link>}</div>
   <section aria-label="تقویم تاریخ ثبت"><h2>{list==='orders'?'تقویم ثبت پرونده‌ها':'تقویم ثبت نمونه‌ها'}</h2><ResearcherCalendar dateFilter={{value:date,dates:registrationDates,onChange:setDate}}/></section></div>
  </section>
  {list==='samples'?<section className={dashboard.panel}><h2>برگه‌های ثبت نمونه</h2>
   {sampleRegistrations===null?<p role="alert">بارگذاری برگه‌های ثبت نمونه انجام نشد.</p>:<Table heads={['شناسهٔ برگه','شماره فاکتور','تاریخ ثبت','نمونه‌های ثبت‌شده']} rows={sampleRows.map(item=>[
    <bdi key={item.id}>{item.id}</bdi>,item.invoice||'—',day(item.date),
    <details key="samples"><summary>{fa.format(item.samples.length)} ردیف نمونه</summary>
     <ul>{item.samples.map((sample:any,index:number)=><li key={index}>{[sample.name||'نمونهٔ '+fa.format(index+1),sample.count?'تعداد '+sample.count:'',sample.amount?'مقدار '+sample.amount:''].filter(Boolean).join(' · ')}</li>)}</ul>
    </details>,
   ])} empty="برگهٔ نمونه‌ای برای نمایش وجود ندارد."/>}
  </section>:<section className={dashboard.panel}><h2>پرونده‌های ثبت‌شده · {fa.format(visible.length)}</h2>
   <Table heads={['شماره پرونده','شماره فاکتور','نام محقق','عنوان پژوهش','آزمایشگاه‌ها','وضعیت نمونه','وضعیت اجرا','وضعیت پرداخت','مهلت اولین پرداخت','عملیات']} rows={visible.map(item=>[
    <span id={'record-'+item.id} key={item.id}><bdi>{item.reference||item.id}</bdi></span>,
    item.projects.map((p:any)=>p.finance.number).filter(Boolean).join('، ')||'—',item.name,item.title,
    [...new Set(item.projects.flatMap((p:any)=>p.labs))].join('، ')||'—',
    item.projects.some((p:any)=>p.samples.length)?'گردش ثبت‌شده':'ثبت نشده',runState(item),payState(item),
    day(item.projects.map((p:any)=>p.finance.due).filter(Boolean).sort()[0]||''),
    <div className={dashboard.caseControls} key="actions"><button type="button" onClick={()=>open(item,0)}>مشاهدهٔ جزئیات</button></div>,
   ])} empty="پرونده‌ای با این فیلترها پیدا نشد."/>
  </section>}</>:checkout?<PaymentPreview invoice={finance?.number||''} balance={finance?.balance??null} onBack={()=>setCheckout(false)}/>:<>
   <section className={dashboard.panel}><button type="button" onClick={()=>{setActive(null);setTab(0)}}>بازگشت به فهرست</button>
    <h2>{active.title}</h2><p>پروندهٔ <bdi>{active.reference||active.id}</bdi></p>
    {!!active.projects.length&&<label>پروژه و فاکتور<select value={projectIndex} onChange={event=>{setProjectIndex(Number(event.target.value));setCategory('')}}>{active.projects.map((p:any,index:number)=><option value={index} key={p.id}>{p.title} · {p.finance.number||'بدون فاکتور'}</option>)}</select></label>}
   </section>
   <nav className={dashboard.caseControls} aria-label="جزئیات پرونده">{tabs.map((name,index)=><button type="button" key={name} aria-pressed={tab===index} onClick={()=>setTab(index)}>{name}</button>)}</nav>
   <section className={dashboard.panel}>
    {tab===0?<><Fields items={[[ 'پژوهشگر',active.name],['ایمیل',active.email],['موبایل',active.phone],['نشانی',project?.address],['پذیرشگر',project?.receptionist||'تعیین نشده'],['ثبت‌کنندهٔ پرونده',project?.registeredBy],['مسئول پرونده',project?.responsible||'تعیین نشده'],['مسئول پیگیری درخواست',active.intakeAssignee],['شماره فاکتور',finance?.number||'صادر نشده'],['وضعیت اجرا',runState(active)]]}/><h3>PDF فاکتور</h3>
     {project?.invoices?.length?<ul>{project.invoices.map((file:{id:string;name:string;date:string})=><li key={file.id}>
      <a href={'/api/researcher/results?'+new URLSearchParams({project:project.id,file:file.id,kind:'invoice'})}>{file.name}</a> · {day(file.date||'')}
     </li>)}</ul>:<p>PDF فاکتور هنوز در پرونده منتشر نشده است.</p>}{active.description&&<p className={styles.researcherDescription}>{active.description}</p>}</>:
     tab===1?<>{active.orderReport.length>0&&<ResearcherOrderReport rows={active.orderReport}/>}
      {!!project?.services.length&&<><h3>خدمات ارجاع‌شده به آزمایشگاه</h3><Table heads={['خدمت سفارش‌شده','آزمایشگاه','تعداد','واحد']} rows={project.services.map((service:any)=>[service.name,service.lab,fa.format(service.quantity),service.unit])}/></>}
      {!active.orderReport.length&&!project?.services.length&&<p>خدمتی برای این پرونده ثبت نشده است.</p>}
     </>:
     tab===2?<><h2>مدیریت نمونه‌ها</h2>{custodyGroups.map(([key,label])=><section className={dashboard.caseModule} key={key}><h3>{label}</h3>
      <Table heads={['عملیات','نمونه','تحویل‌دهنده','تحویل‌گیرنده','تاریخ','ساعت تهران','مقدار','وضعیت تحویل']} rows={(project?.samples||[]).filter((item:any)=>item.group===key)
       .map((item:any)=>[item.kind,item.name,item.from||'—',item.to||'—',day(item.at||''),hour(item.at||''),item.quantity==null?'—':fa.format(item.quantity)+' '+(item.unit||''),item.condition||'—'])}
       empty="تحویلی در این مرحله ثبت نشده است."/>
     </section>)}<Link href="/researcher/account?section=samples">رفتن به ثبت نمونه‌ها</Link></>:
     tab===3?<><h2>خلاصهٔ مالی و سوابق پرداخت</h2><Fields items={[[ 'شماره فاکتور',finance?.number||'صادر نشده'],['مبلغ کل فاکتور',money(finance?.total)],['مالیات و عوارض ثبت‌شده',money(finance?.tax)],['مجموع وصول‌شده',money(finance?.paid)],['مانده',money(finance?.balance)],['درصد مانده',finance?.total&&finance.balance!=null?fa.format(Math.round(finance.balance/finance.total*100))+'٪':'—'],['وضعیت',payState({...active,projects:project?[project]:[]})],['تعداد پرداخت‌ها',fa.format((finance?.receipts||[]).filter((r:any)=>r.kind==='receipt').length)]]}/>
      <h3>سوابق پرداخت و اسناد مالی</h3>
      <Table heads={['پژوهشگر','شماره فاکتور','شرح پرداخت','تاریخ واریز','مبلغ','وضعیت','شماره پیگیری']} rows={(finance?.receipts||[]).map((r:any)=>[active.name,finance.number,r.description||(r.kind==='refund'?'استرداد':'دریافت'),day(r.paid_at),money(Number(r.amount_rial)),'تأییدشده',r.reference||'—'])}/>
      <div className={dashboard.caseControls}><button type="button" onClick={()=>setCheckout(true)}>پرداخت آنلاین</button><Link href="/researcher/account?section=support">پیگیری پرداخت از پشتیبانی</Link></div>
     </>:<>
      <h2>داده‌ها و نتایج · فاکتور {finance?.number||'—'}</h2>
      <div className={dashboard.caseFields}><button type="button" aria-pressed={category===''} onClick={()=>setCategory('')}>همهٔ پیوست‌ها <small>{fa.format(project?.files.length||0)} فایل</small></button>
       {Object.entries(categories).map(([key,label])=><button key={key} type="button" aria-pressed={category===key} onClick={()=>setCategory(key)}>{label}<small>{fa.format((project?.files||[]).filter((file:any)=>file.section===key).length)} فایل</small></button>)}</div>
      <Table heads={['نام پیوست','دسته','تاریخ انتشار','دریافت']} rows={(project?.files||[]).filter((f:any)=>!category||f.section===category).map((f:any)=>[f.name,categories[f.section],day(f.date),
       <a key={f.id} href={'/api/researcher/results?'+new URLSearchParams({project:project.id,file:f.id})}>دانلود پیوست</a>])} empty="پیوست منتشرشده‌ای در این دسته وجود ندارد."/>
     </>}
   </section>
  </>}
 </div>;
}
