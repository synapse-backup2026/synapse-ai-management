'use client';
import {useState} from 'react';
import {Eye,FlaskConical,Microscope,Beaker,PawPrint,Dna} from 'lucide-react';
import styles from './laboratory-center.module.css';

const icons={animal:PawPrint,histology:Microscope,'cell-molecular':Dna,'protein-biochemistry':Beaker,microbiology:FlaskConical};
const states=[['all','همه سفارش‌ها'],['samples','در انتظار نمونه'],['ready','آماده اجرا'],['doing','در حال اجرا'],['review','در انتظار بررسی نتایج'],['done','تکمیل‌شده'],['paused','متوقف‌شده'],['blocked','نیازمند اقدام']] as const;
const fa=(value:number)=>value.toLocaleString('fa-IR');
const normalize=(value:string)=>value.toLowerCase().replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)-(d>='۰'?1776:1632)));
export function labOrderStage(job:any){
 if(job.status==='paused')return 'paused';
 if(job.status==='delivered')return 'done';
 if(job.status==='ready')return 'review';
 if(job.status==='doing')return 'doing';
 if(job.readiness?.sample_ready===false)return 'samples';
 return job.readiness?.has_execution_permit&&job.readiness?.accepted_current?'ready':'blocked';
}

export function LabTitle({domain}:any){
 const Icon=icons[domain.id as keyof typeof icons]||FlaskConical;
 return <div className={styles.labTitle}><Icon size={28} aria-hidden="true"/><h1>{domain.title}</h1></div>;
}

export default function LabOrdersWorkspace({jobs,cases,stage,setStage,onJob,onCase}:any){
 const [query,setQuery]=useState(''),[page,setPage]=useState(1),[pageSize,setPageSize]=useState(15),[lab,setLab]=useState('');
 const byId=new Map<string,any>(cases.map((record:any)=>[record.id,record]));
 const labs=new Map<string,string>(jobs.map((j:any)=>[j.laboratory_id,j.laboratory_name]));
 const results=jobs.filter((j:any)=>(stage==='all'||labOrderStage(j)===stage)&&(!lab||j.laboratory_id===lab)
  &&normalize([byId.get(j.project_id)?.code,j.client,j.reference,j.work_code,j.service,...j.services.flatMap((s:any)=>[s.tariff_id,s.description])].join(' ')).includes(normalize(query.trim())));
 const total=Math.max(1,Math.ceil(results.length/pageSize)),current=Math.min(page,total),start=(current-1)*pageSize;
 return <section className={styles.caseModule}>
  <h2>سفارش‌های آزمایشگاه</h2>
  <div className={styles.actions}><label>جست‌وجو<input value={query} onChange={event=>{setQuery(event.target.value);setPage(1)}} placeholder="پرونده، پژوهشگر یا کد خدمت"/></label>
   <details><summary>فیلترهای پیشرفته</summary><div className={styles.actions}>
    <label>وضعیت<select value={stage} onChange={event=>{setStage(event.target.value);setPage(1)}}>{states.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
    {labs.size>1&&<label>آزمایشگاه<select value={lab} onChange={event=>{setLab(event.target.value);setPage(1)}}><option value="">همه موارد مجاز</option>{[...labs].map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>}
   </div></details>
  </div>
  <div className={styles.table}><table className={styles.labOrdersTable}>
   <thead><tr>{['پرونده و پژوهشگر','مرجع فاکتور','خدمات ارجاع‌شده','تعداد و واحد','وضعیت نمونه','وضعیت اجرا','موعد تحویل','پیشرفت','جزئیات'].map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
   <tbody>{results.slice(start,start+pageSize).map((job:any)=><tr key={job.id}>
    <td><bdi>{byId.get(job.project_id)?.code||job.work_code}</bdi><small>{job.client||'—'}</small></td>
    <td><bdi>{job.reference||'—'}</bdi></td><td>{job.services.length?job.services.map((s:any)=>s.description).join('، '):job.service}</td>
    <td>{(job.services.length?job.services:[job]).map((s:any)=>fa(s.quantity)+' '+(s.unit||'')).join('، ')}</td>
    <td>{job.readiness?.sample_required===false?'بدون نیاز':job.readiness?.sample_ready===true?'دریافت معتبر':job.readiness?.sample_ready===false?'منتظر دریافت یا تکمیل':'—'}</td>
    <td><span className={styles.caseBadge}>{states.find(([id])=>id===labOrderStage(job))?.[1]}</span></td>
    <td>{job.due?new Date(job.due+'T12:00:00Z').toLocaleDateString('fa-IR',{timeZone:'Asia/Tehran'}):'—'}</td>
    <td><progress max={100} value={job.progress||0} aria-label="پیشرفت سفارش"/><small>{fa(job.progress||0)}٪</small></td>
    <td><button type="button" className="secondary" aria-label={'مشاهده '+job.work_code} onClick={()=>onJob(job.id)}><Eye size={16}/></button></td>
   </tr>)}
   {!results.length&&<tr><td colSpan={9}>سفارشی مطابق فیلترهای فعلی پیدا نشد.</td></tr>}
   </tbody>
  </table></div>
  <nav className={styles.casePagination} aria-label="صفحه‌بندی سفارش‌ها">
   <button type="button" className="secondary" disabled={current===1} onClick={()=>setPage(current-1)}>قبلی</button>
   <span>{fa(current)} از {fa(total)} · {fa(results.length)} سفارش</span>
   <button type="button" className="secondary" disabled={current===total} onClick={()=>setPage(current+1)}>بعدی</button>
   <label>ردیف در صفحه <select value={pageSize} onChange={event=>{setPageSize(Number(event.target.value));setPage(1)}}>{[15,30,60].map(size=><option key={size} value={size}>{fa(size)}</option>)}</select></label>
  </nav>
  <details><summary>پرونده‌ها و فاکتورهای مرجع مرتبط</summary><div className={styles.actions}>
   {[...new Set<string>(jobs.map((j:any)=>j.project_id).filter(Boolean))].map(id=>byId.has(id)&&<button type="button" className="secondary" key={id} onClick={()=>onCase(id)}>{byId.get(id).code} · {byId.get(id).invoice_number||'—'}</button>)}
  </div></details>
 </section>;
}

export function LabOrderMetrics({jobs,stage,onSelect}:any){
 return <nav className={styles.labMetrics} aria-label="وضعیت سفارش‌ها">{states.slice(0,6).map(([id,label])=><button type="button" key={id} aria-pressed={id===stage} onClick={()=>onSelect(id)}>
  <strong>{fa(id==='all'?jobs.length:jobs.filter((job:any)=>labOrderStage(job)===id).length)}</strong>{label}
 </button>)}</nav>;
}
