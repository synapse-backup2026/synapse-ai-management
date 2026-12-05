import Link from 'next/link';
import {ChevronDown,ClipboardCheck,FileSearch,FlaskConical,MessagesSquare,Plus} from 'lucide-react';
import {opsStatuses} from '../../lib/ops-policy';
import {tehranDay} from '../../lib/operations-date-filter';
import {scienceCounters,scienceGroups,scienceSources,type ScientificRow} from '../../lib/scientific-center-policy';
import styles from './scientific-center.module.css';

const route='/work/science';
const icons=[FileSearch,ClipboardCheck,FlaskConical,MessagesSquare];
const metrics=[['open','باز'],['new','جدید'],['action','نیازمند اقدام'],['waiting','در انتظار پاسخ'],['review','در انتظار بررسی']] as const;
const statuses={...opsStatuses,draft:'در حال بررسی',approved:'تأییدشده'};
const number=new Intl.NumberFormat('fa-IR');
const dates=new Intl.DateTimeFormat('fa-IR',{dateStyle:'short',timeZone:'Asia/Tehran'});
const labelDate=(value:string)=>value&&Number.isFinite(Date.parse(value))?dates.format(new Date(value)):'—';

export function ScientificCenter({rows,query,email,mayOpenCases,mayCreate}:{rows:ScientificRow[]|null;query:Record<string,string>;email:string;mayOpenCases:boolean;mayCreate:boolean}) {
 const group=scienceGroups.find(item=>item.id===query.category);
 const topic=group?.topics.find(item=>item.title===query.topic);
 const source=scienceSources.find(item=>item.id===query.source);
 const status=Object.hasOwn(statuses,query.status)?query.status:'';
 const ownership=query.owner==='mine'?'mine':'';
 const search=(typeof query.q==='string'?query.q:'').trim().slice(0,200);
 const operation=typeof query.operation==='string'?query.operation.slice(0,200):'';
 const today=tehranDay();
 const filtered=(rows??[]).filter(row=>
  (!operation||row.id===operation)&&(!group||row.category===group.id)&&(!topic||row.topic===topic.title)&&
  (!source||row.sources.includes(source.id))&&(!status||row.status===status)&&
  (!ownership||row.assignee===email)&&
  (!search||[row.id,row.title,row.client,row.reference,row.topic].some(value=>value.toLocaleLowerCase().includes(search.toLocaleLowerCase()))));
 const pageSize=25;
 const pages=Math.max(1,Math.ceil(filtered.length/pageSize));
 const page=Math.min(pages,Math.max(1,Number.parseInt(query.page,10)||1));
 function filterLink(changes:Record<string,string>) {
  const values={operation,category:group?.id||'',topic:topic?.title||'',source:source?.id||'',status,owner:ownership,q:search,...changes};
  const params=new URLSearchParams(Object.entries(values).filter(([,value])=>value));
  return route+(params.size?'?'+params:'');
 }
 const totals=rows?scienceCounters(rows,today):null;
 return <main className={styles.center} dir="rtl">
  <header className={styles.header}>
   <div><p lang="en" dir="ltr">Scientific Management Center</p><h1>مدیریت امور علمی</h1></div>
   {mayCreate&&<Link className={styles.primary} href={route+'?mode=cases&new=1'}><Plus size={18} aria-hidden="true"/> ثبت اقدام علمی</Link>}
  </header>
  {rows===null&&<div className={styles.error} role="alert">دریافت میز کار علمی ممکن نشد. <Link href={route}>تلاش دوباره</Link></div>}
  {totals&&<dl className={styles.metrics}>{metrics.map(([key,label])=><div key={key}><dt>{label}</dt><dd>{number.format(totals[key])}</dd></div>)}</dl>}
  <section aria-labelledby="scientific-groups">
   <h2 id="scientific-groups">حوزه‌های مشاوره</h2>
   <div className={styles.groups}>{scienceGroups.map((item,index)=>{
    const Icon=icons[index];
    const counts=rows?scienceCounters(rows.filter(row=>row.category===item.id),today):null;
    const active=group===item;
    return <div key={item.id} className={styles.group} data-active={active}>
     <Link className={styles.groupLink} aria-current={active?'true':undefined}
      href={filterLink({category:active?'':item.id,topic:''})}>
      <span className={styles.groupIcon}><Icon size={20} aria-hidden="true"/></span><strong>{item.title}</strong>
      {counts&&<dl>{metrics.map(([key,label])=><div key={key}><dt>{label}</dt><dd>{number.format(counts[key])}</dd></div>)}</dl>}
     </Link>
     <details className={styles.groupDetails} open={active}>
      <summary>
       <span>مشاهدهٔ زیرشاخه‌ها ({number.format(item.topics.length)})</span>
       <ChevronDown size={16} aria-hidden="true"/>
      </summary>
      <ul className={styles.groupTopics}>
       {item.topics.map(entry=><li key={entry.title}>
        <Link prefetch={false} aria-current={topic===entry?'true':undefined}
         href={filterLink({category:item.id,topic:topic===entry?'':entry.title})}>{entry.title}</Link>
       </li>)}
      </ul>
     </details>
    </div>;
   })}</div>
  </section>
  <section aria-labelledby="scientific-sources">
   <h2 id="scientific-sources">منابع عملیاتی</h2>
   <div className={styles.sources}>{scienceSources.map(item=><Link aria-current={source===item?'true':undefined} href={filterLink({source:source===item?'':item.id})} key={item.id}>{item.title}{'description' in item&&<small>{item.description}</small>}</Link>)}</div>
  </section>
  <section aria-labelledby="scientific-communication">
   <h2 id="scientific-communication">ارتباطات و هم‌اندیشی علمی</h2>
   <div className={styles.topics}>
    <Link href={filterLink({source:'ticket'})}>ارتباط پژوهشگران و مشاوران</Link>
    {mayOpenCases&&<Link href={route+'?mode=cases'}>پرونده‌ها و نظرهای تخصصی</Link>}
    <Link href={filterLink({status:'review'})}>بررسی و تأیید علمی</Link>
    <Link href={route}>تمام پرونده‌های قابل دسترسی</Link>
   </div>
  </section>
  <section className={styles.desk} aria-labelledby="scientific-desk">
   <h2 id="scientific-desk">میز کار علمی {rows&&<small>{number.format(filtered.length)} پرونده</small>}</h2>
   <form action={route} method="get" className={styles.filters}>
    {operation&&<input type="hidden" name="operation" value={operation}/>}
    {group&&<input type="hidden" name="category" value={group.id}/>}
    {topic&&<input type="hidden" name="topic" value={topic.title}/>}
    {source&&<input type="hidden" name="source" value={source.id}/>}
    <label>جست‌وجو<input name="q" maxLength={200} defaultValue={search} placeholder="عنوان، پژوهشگر یا شماره مرجع"/></label>
    <label>مسئول<select name="owner" defaultValue={ownership}><option value="">همه پرونده‌ها</option><option value="mine">پرونده‌های من</option></select></label>
    <label>وضعیت<select name="status" defaultValue={status}><option value="">همه وضعیت‌ها</option>{Object.entries(statuses).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
    <button className={styles.primary} type="submit">اعمال فیلتر</button>
   </form>
   {rows&&!filtered.length&&<p className={styles.empty}>پرونده‌ای مطابق فیلترهای انتخابی پیدا نشد.</p>}
   <ul className={styles.rows}>{filtered.slice((page-1)*pageSize,page*pageSize).map(row=><li key={row.id}>
    <div><strong>{row.title}</strong><p>{[row.client,row.reference,row.topic].filter(Boolean).join(' · ')}</p></div>
    <div><span className={styles.badge}>{statuses[row.status as keyof typeof statuses]||'ثبت‌شده'}</span><p>{row.role|| (row.assignee===email?'مسئولیت با شماست':'')}{row.due?' · مهلت '+labelDate(row.due):''}</p></div>
    <div><span>به‌روزرسانی</span><p>{labelDate(row.updated)}</p></div>
    <div className={styles.rowActions}>{row.caseUrl&&<Link href={row.caseUrl}>بررسی پرونده</Link>}{mayCreate&&!row.caseUrl&&row.ticketUrl&&scienceGroups.some(item=>item.id===row.category)&&<Link href={route+'?'+new URLSearchParams({mode:'cases',new:'1',operation:row.id})}>پیوند بررسی علمی</Link>}{row.ticketUrl&&<Link href={row.ticketUrl}>{row.sources.includes('ticket')?'باز کردن تیکت و پاسخ':'باز کردن درخواست'}</Link>}</div>
   </li>)}</ul>
   {pages>1&&<nav className={styles.topics} aria-label="صفحات میز کار">{page>1&&<Link href={filterLink({page:String(page-1)})}>صفحه قبل</Link>}<span>{number.format(page)} از {number.format(pages)}</span>{page<pages&&<Link href={filterLink({page:String(page+1)})}>صفحه بعد</Link>}</nav>}
  </section>
 </main>;
}
