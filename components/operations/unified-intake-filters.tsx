'use client';
import {Search,Filter} from 'lucide-react';
import {intakeResponsibleRoles,seniorResearchMayReview} from '../../lib/unified-intake-taxonomy';
import {requestGroupLabels,ticketDeskGroups} from '../../lib/scientific-center-policy';
import './operations-staff-filters.css';
type Props={
 compact?:boolean;hideChips?:boolean;seniorScope?:boolean;collapseFields?:boolean;toolbar?:boolean;
 query:string;setQuery:(s:string)=>void;
 group:string;setGroup:(s:string)=>void;
 category:string;setCategory:(s:string)=>void;
 topic:string;setTopic:(s:string)=>void;
 owner:string;setOwner:(s:string)=>void;
 status:string;setStatus:(s:string)=>void;followup?:string;followupOptions?:Record<string,string>;setFollowup?:(s:string)=>void;
 members:any[];counts?:Record<string,number>;
 reset:()=>void;
};
const statuses={open:'جدید',doing:'در حال پیگیری',waiting:'منتظر پاسخ',review:'در انتظار تأیید',awaiting_assignment:'در انتظار تعیین مسئول',closed:'بسته‌شده'};
export function UnifiedIntakeFilters({query,setQuery,group,setGroup,category,setCategory,topic,setTopic,owner,setOwner,status,setStatus,followup,followupOptions,setFollowup,members,counts,reset,compact=false,hideChips=false,seniorScope=false,collapseFields=false,toolbar=false}:Props){
 const categories=Object.entries(ticketDeskGroups).flatMap(([key,items])=>!group||key===group?items:[])
  .filter(c=>!seniorScope||c.categories.some(seniorResearchMayReview));
 const selected=categories.find(c=>c.id===category);
 const number=(n:number)=>Number(n||0).toLocaleString('fa-IR');
 const advanced=<>
  <div className="ops-staff-fields">
   <label>گروه درخواست<select value={group} onChange={e=>{setGroup(e.target.value);setCategory('');setTopic('')}}><option value="">همه گروه‌ها</option>{Object.entries(requestGroupLabels).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
   <label>دسته اصلی<select value={category} onChange={e=>{setCategory(e.target.value);setTopic('')}}><option value="">همه دسته‌ها</option>{!seniorScope&&<option value="unclassified">طبقه‌بندی نشده</option>}{categories.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></label>
   <label>موضوع<select disabled={!selected} value={topic} onChange={e=>setTopic(e.target.value)}><option value="">همه موضوعات</option>{selected?.topics.map(t=><option key={t.title} value={t.title}>{t.title}</option>)}</select></label>
   <label>مسئولیت سازمانی<select value={owner} onChange={e=>setOwner(e.target.value)}><option value="">همه مسئولیت‌ها</option><option value="unclassified">مسئولیت نامشخص</option>{intakeResponsibleRoles.map(r=><option key={r.id} value={r.id}>{r.label}</option>)}</select></label>
   <label>وضعیت<select value={followup&&followupOptions?'followup:'+followup:status} onChange={e=>{const value=e.target.value;if(value.startsWith('followup:')){setStatus('');setFollowup?.(value.slice(9))}else{setFollowup?.('');setStatus(value)}}}><option value="">همه وضعیت‌ها</option>{Object.entries(statuses).map(([value,label])=><option key={value} value={value}>{label}</option>)}{followupOptions&&<optgroup label="پیگیری">{Object.entries(followupOptions).filter(([key])=>key).map(([key,label])=><option key={key} value={'followup:'+key}>{label}</option>)}</optgroup>}</select></label>
  </div>
  {selected&&!toolbar&&<p className="hint" role="status">مسئولیت سازمانی: {topic?intakeResponsibleRoles.find(role=>role.id===selected.topics.find(entry=>entry.title===topic)?.role)?.label||'—':intakeResponsibleRoles.filter(r=>selected.topics.some(t=>t.role===r.id)).map(r=>r.label).join('، ')}</p>}
 </>;
 return <section dir="rtl" className={"ops-staff-filters"+(compact?" compact":"")} aria-label="فیلتر مشترک پذیرش و تیکت">
  {!toolbar&&!collapseFields&&<header><Filter size={17}/><div><strong>جست‌وجو و فیلتر ارتباطات</strong><small>دسته‌بندی سوابق قبلی نیز در فیلتر لحاظ می‌شود؛ موارد مبهم جداگانه قابل مشاهده‌اند.</small></div></header>}
  {!toolbar&&<label className="ops-staff-search"><Search size={18}/><input aria-label="جستجو بر اساس نام فاکتور موبایل و ایمیل" placeholder="نام محقق، فاکتور یا سفارش، موبایل یا ایمیل…" value={query} onChange={e=>setQuery(e.target.value)}/></label>}
  {collapseFields?<details className="v3-advanced-filters"><summary>فیلترهای بیشتر</summary>{advanced}</details>:advanced}
  {!hideChips&&<div className="ops-unified-chips" aria-label="دسته‌های قابل فیلتر">{categories.map(c=><button type="button" key={c.id} aria-pressed={category===c.id} className={category===c.id?'selected':''} onClick={()=>{setCategory(category===c.id?'':c.id);setTopic('')}}>{c.title} <small>{number(c.categories.reduce((total,id)=>total+(counts?.[id]||0),0))}</small></button>)}</div>}
  <div className="ops-staff-foot">{!toolbar&&<small>تعدادها فقط از رکوردهای ثبت‌شده و مجاز محاسبه می‌شوند.</small>}<button type="button" onClick={reset}>پاک‌کردن فیلترها</button></div>
 </section>;
}
