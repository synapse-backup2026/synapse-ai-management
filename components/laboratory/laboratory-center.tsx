'use client';
import ArchiveListAction,{ArchiveSelection,archiveProject} from '../workspace/archive-list-action';
import {readCaseInvoicePdf} from '../../lib/case-invoice-pdf';
import LabOrdersWorkspace,{LabOrderMetrics,LabTitle} from './lab-orders-workspace';
import CaseCommunications,{CaseInternalConversation} from './case-communications';
import {memberResponsibility, responsibilityForAccount} from '../../lib/organizational-logins';
import {Component,useEffect,useRef,useState} from 'react';
import {ArrowLeft,ChevronDown,FileText,Filter,FolderOpen,Search,ClipboardList,Package,Wallet,MessagesSquare,FolderArchive} from 'lucide-react';
import ServiceSelector from './service-selector';
import imagingReferences from '../../lib/shared-imaging-references.json';
const imagingCodes=new Set(imagingReferences.references.map(r=>r.code));
import PersianDateInput from '../finance/persian-date-input';
import {TicketCalendar} from '../operations/ticket-v3-controls';
import ResearcherSampleFormFrame from '../../app/(workspace)/sample-intake/researcher-sample-form-frame';
import {tehranDay,midnightUTC,validDay} from '../../lib/operations-date-filter';
import {incomingISO} from '../../lib/incoming-dates';
import styles from './laboratory-center.module.css';
import {caseStates,laboratoryTabs,datasetStates,inquirySubjects,ticketTargets,compatibleSampleUnits,sampleUnits} from '../../lib/laboratory-center-policy';
import {caseHonorific,caseHonorifics} from '../../lib/laboratory-case-policy';
import {projectKinds,projectPriorities,projectResponsibilityTypes,selectableProjectResponsibilities,projectApproverTypes,projectExecutionStatuses,projectBlockerReasons,projectGroup} from '../../lib/research-case-metadata';
import MotherExecutionPanel from './mother-execution-panel';
import ResearcherLoginHistory from './researcher-login-history';
const day=(s:string)=>s?new Date(s+'T12:00:00Z').toLocaleDateString('fa-IR',{timeZone:'Asia/Tehran'}):'تعیین نشده';
const fa=(v:any)=>Number(v||0).toLocaleString('fa-IR');
const jobLabel=(j:any)=>j.status==='received'&&(!j.readiness?.has_execution_permit||!(j.quantity>0))?'پیش‌ارجاع / منتظر مجوز اجرا':jobStatus[j.status];
const jobStatus:Record<string,string>={received:'ابلاغ سفارش',doing:'در حال اجرا',paused:'متوقف / نیازمند بررسی',ready:'گزارش آماده',delivered:'تحویل‌شده'};const priorityText:Record<string,string>={normal:'عادی',high:'مهم',urgent:'فوری'};const ticketState:Record<string,string>={open:'باز',waiting:'منتظر پاسخ',closed:'بسته'};const time=(s:string)=>s?new Date(s).toLocaleString('fa-IR',{timeZone:'Asia/Tehran'}):'—';
function Field({label,name,type='text',value,required=false,...rest}:any){return <label>{label}<input aria-label={label} name={name} type={type} defaultValue={value} required={required} {...rest}/></label>}
function Area({label,name,value='',...rest}:any){return <label className={styles.wide}>{label}<textarea aria-label={label} name={name} defaultValue={value} rows={3} {...rest}/></label>}
function Select({label,name,options,blank=true,...rest}:any){return <label>{label}<select aria-label={label} name={name} {...rest}>{blank&&<option value="">انتخاب کنید</option>}{options.map((o:any)=><option key={typeof o==='string'?o:o.id} value={typeof o==='string'?o:o.id}>{typeof o==='string'?o:o.title}</option>)}</select></label>}
function LabDate({label,value,onChange,required=false}:any){const format=(iso:string)=>!iso?'':(()=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-US-u-ca-persian',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'UTC'}).formatToParts(new Date(iso+'T12:00:00Z')).map(p=>[p.type,p.value]));return p.year+'/'+p.month+'/'+p.day})();const [text,setText]=useState(format(value)),[error,setError]=useState(''),root=useRef<HTMLDivElement|null>(null);useEffect(()=>{root.current?.querySelector('input')?.setCustomValidity(error)},[error]);return <div ref={root}><label>{label}</label><PersianDateInput required={required} label={label} value={text} onChange={(v:string)=>{setText(v);setError('');try{onChange(v?incomingISO(v.replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)))):'')}catch{setError('تاریخ شمسی معتبر انتخاب کنید.');onChange('')}}}/>{error&&<small role="alert">{error}</small>}</div>}
function CaseProjectDates({start='',due=''}:{start?:string;due?:string}){
 const [from,setFrom]=useState(start),[to,setTo]=useState(due);
 return <><LabDate label="تاریخ شروع" value={from} onChange={setFrom}/>
  <LabDate label="موعد اجرای پروژه" value={to} onChange={setTo}/>
  <input type="hidden" name="project_start" value={from}/><input type="hidden" name="project_due" value={to}/></>;
}
function Modal({title,close,children,caseView=false,summaryView=false}:any){const pane=useRef<HTMLElement|null>(null);useEffect(()=>{const before=document.activeElement as HTMLElement;pane.current?.querySelector<HTMLButtonElement>('button')?.focus();const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();close()}if(e.key==='Tab'){const els=Array.from(pane.current?.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),summary')||[]).filter(e=>e.getClientRects().length);const first=els[0],last=els.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}}};document.addEventListener('keydown',key);return()=>{document.removeEventListener('keydown',key);before?.focus()};},[]);return <div className={styles.dialog+(caseView?' '+styles.caseDialog:summaryView?' '+styles.summaryDialog:'')} role="dialog" aria-modal="true" aria-label={title} onMouseDown={e=>{if(e.target===e.currentTarget)close()}}><article ref={pane}><header className={styles.heading}><h2>{title}</h2><button type="button" className="secondary" onClick={close}>{caseView?'بازگشت به فهرست':'بستن'}</button></header>{children}</article></div>}
function Table({heads,rows,showLabels=false}:any){return <div className={styles.table}><table><thead><tr>{heads.map((h:string)=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.length?rows.map((r:any,i:number)=><tr key={i}>{r.map((v:any,n:number)=><td key={n} data-label={showLabels?heads[n]:undefined}>{v??'—'}</td>)}</tr>):<tr><td colSpan={heads.length}>موردی ثبت نشده است.</td></tr>}</tbody></table></div>}
function Form({title,children,send,button='ثبت و ذخیره',disabled=false,resetOnSuccess=false,compact=false,id}:any){const [key,setKey]=useState(()=>crypto.randomUUID()),[busy,setBusy]=useState(false),[error,setError]=useState('');return <form id={id} className={compact?styles.compactCaseForm:"panel"} onSubmit={async e=>{e.preventDefault();if(busy||disabled)return;const form=e.currentTarget,fd=new FormData(form),b:any=Object.fromEntries(fd);setBusy(true);setError('');try{await send({...b,key});if(resetOnSuccess)form.reset();setKey(crypto.randomUUID());}catch(e:any){setError(e.message)}finally{setBusy(false)}}}>{title&&<h3>{title}</h3>}<fieldset disabled={busy}><div className={styles.grid}>{children}</div>{error&&<p className="error-banner" role="alert">{error}</p>}<button disabled={disabled} className="primary">{busy?'در حال ذخیره…':button}</button></fieldset></form>}
function ServiceLines({catalog,value,change}:any){return <div className={styles.wide}>{value.map((v:any,i:number)=><div className={styles.grid} key={i}><label>خدمت موجود<select value={v.tariff_id||''} onChange={e=>{const s=catalog.find((s:any)=>s.tariff_id===e.target.value);if(s)change(value.map((x:any,n:number)=>n===i?{...x,tariff_id:s.tariff_id,description:s.title,unit:s.unit}:x));}}><option value="">شرح خدمت / نیازمند تطبیق</option>{catalog.map((s:any)=><option key={s.tariff_id} value={s.tariff_id}>{s.code} — {s.title}</option>)}</select></label><label>شرح کار<input required maxLength={240} value={v.description} onChange={e=>change(value.map((x:any,n:number)=>n===i?{...x,description:e.target.value}:x))}/></label><label>تعداد یا حجم کار<input type="number" required min="1" max="100000" value={v.quantity} onChange={e=>change(value.map((x:any,n:number)=>n===i?{...x,quantity:Number(e.target.value)}:x))}/></label><label>واحد<input required value={v.unit} onChange={e=>change(value.map((x:any,n:number)=>n===i?{...x,unit:e.target.value}:x))}/></label></div>)}<button type="button" className="secondary" onClick={()=>change([...value,{description:'',quantity:1,unit:'خدمت'}])}>+ افزودن خدمت</button></div>}
const caseMonth = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
 year: 'numeric', month: 'long', timeZone: 'Asia/Tehran',
});
function RegisteredCaseHistory({cases,openCase}:{cases:any[];openCase:(id:string)=>void}){
 const groups=new Map<string,any[]>();
 for(const record of [...cases].filter(record=>!record.archived&&record.review_state!=='draft').sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||'')))){
  const date=new Date(record.created_at||'');
  const month=Number.isFinite(date.getTime())?caseMonth.format(date):'تاریخ ثبت نامشخص';
  const group=groups.get(month)??[];
  group.push(record);
  groups.set(month,group);
 }
 return <section className="panel lab-assignment" aria-label="پرونده‌های ثبت‌شده">
  <h2>پرونده‌های ثبت‌شده</h2>
  {!groups.size&&<p>پرونده‌ای برای نمایش وجود ندارد.</p>}
  {[...groups].map(([month,records],index)=><details key={month} open={index===0}>
   <summary>{month} · {fa(records.length)} پرونده</summary>
   <Table heads={['شماره فاکتور','عنوان پرونده','وضعیت','جزئیات']} rows={records.map(record=>[
    record.invoice_number,record.title,record.status,
    <button type="button" className="secondary" aria-label={'باز کردن '+record.title} onClick={()=>openCase(record.id)}>باز کردن پرونده</button>,
   ])}/>
  </details>)}
 </section>;
}
function CaseCreate({data,send,done,draft}:any){const initial=draft?.draft_form||{},[f,setF]=useState<any>({invoice_number:data.operation?.reference||'',customer_name:data.operation?.client_name||'',customer_phone:data.operation?.phone||'',customer_email:data.operation?.email||'',title:'',project_kind:'research',priority:'normal',responsibility_type:'',responsibility_person:'',approver_type:'',execution_status:'pending_management',blocker_reason:'none',project_start:'',project_due:'',...initial}),[busy,setBusy]=useState(false),[error,setError]=useState(''),[key,setKey]=useState(()=>crypto.randomUUID());const update=(name:string,value:any)=>setF({...f,[name]:value}),field=(name:string,label:string,type='text',required=false)=><label>{label}<input aria-label={label} name={name} type={type} required={required} readOnly={name==='invoice_number'&&!!draft?.invoice_number} value={f[name]||''} onChange={e=>update(name,e.target.value)}/></label>;
 const title=f.title||'مطالعات آزمایشگاهی';
 return <form className={'panel lab-case-form '+styles.initialCaseForm} onSubmit={async e=>{
  e.preventDefault();if(busy)return;
  const fd=new FormData(e.currentTarget);setBusy(true);setError('');
  try{
   const action=draft||(e.nativeEvent as SubmitEvent).submitter?.getAttribute('value')==='draft'?'case_draft_save':'case_initial_register';
   const r=await send({...f,key,title,action,...(draft?{id:draft.id,revision:draft.revision}:{}),
    ...(data.operation?{operation_id:data.operation.id,operation_revision:data.operation.revision,
     identity_confirmed:fd.get('identity_confirmed')==='yes',identity_reason:fd.get('identity_reason')}:{})});
   setKey(crypto.randomUUID());await done(r.id);
  }catch(e:any){setError(e.message)}finally{setBusy(false)}
 }}>
 <h2>{draft?'ویرایش اطلاعات اولیه':'ثبت پرونده جدید'}</h2>
 <p className="hint">ثبت اولیه مستقل از مجوز شروع اجرا، تأیید پرداخت و پذیرش نمونه است. خدمات را از تب فاکتور خدمات تکمیل کنید.</p>
 <fieldset disabled={busy}><div className={styles.grid}>{field('invoice_number','شماره فاکتور مرجع','text',true)}{field('customer_name','نام محقق','text',true)}<Select label="عنوان خطاب (اختیاری)" options={caseHonorifics} value={f.customer_honorific||''} onChange={(e:any)=>update('customer_honorific',e.target.value)}/>{field('customer_phone','شماره تماس','tel',true)}{field('customer_email','ایمیل','email',true)}{field('organization','دانشگاه یا سازمان')}<label>عنوان پرونده<input aria-label="عنوان پرونده" value={title} required onChange={e=>update('title',e.target.value)}/></label>{data.operation&&<><label><input type="checkbox" name="identity_confirmed" value="yes" required/>هویت محقق و شماره فاکتور این درخواست را با پرونده تطبیق داده‌ام</label><Area label="مدرک تطبیق هویت و فاکتور" name="identity_reason" required minLength={10}/></>}</div><section className="lab-case-project-meta" aria-label="اطلاعات مدیریتی پروژه"><h3>اطلاعات مدیریتی پروژه</h3><div className={styles.grid}>
<label>نوع پروژه<select value={f.project_kind||'research'} onChange={e=>update('project_kind',e.target.value)}>{projectKinds.map(x=><option key={x.id} value={x.id}>{x.title}</option>)}</select></label>
<label>اولویت<select value={f.priority||'normal'} onChange={e=>update('priority',e.target.value)}>{projectPriorities.map(x=><option key={x.id} value={x.id}>{x.title}</option>)}</select></label>
<label>مسئول پرونده<select value={f.responsibility_type||''} onChange={e=>setF({...f,responsibility_type:e.target.value,responsibility_person:''})}><option value="">انتخاب مسئولیت</option>{selectableProjectResponsibilities.map(x=><option key={x.id} value={x.id}>{x.title}</option>)}</select></label>
{f.responsibility_type&&<label>فرد مسئول<select value={f.responsibility_person||''} onChange={e=>update('responsibility_person',e.target.value)}><option value="">انتخاب از افراد مجاز</option>{data.members.filter(memberResponsibility).map((m:any)=><option key={m.id} value={m.id}>{memberResponsibility(m)}</option>)}</select></label>}
<label>تأییدکننده نهایی<select value={f.approver_type||''} onChange={e=>update('approver_type',e.target.value)}><option value="">انتخاب تأییدکننده</option>{projectApproverTypes.map(x=><option key={x.id} value={x.id}>{x.title}</option>)}</select></label>
</div><h3>وضعیت و موانع اجرا</h3><div className={styles.grid}>
<label>وضعیت اجرا<select value={f.execution_status||'pending_management'} onChange={e=>update('execution_status',e.target.value)}>{projectExecutionStatuses.map(x=><option key={x.id} value={x.id}>{x.title}</option>)}</select></label>
<label>دلیل عدم شروع یا توقف<select value={f.blocker_reason||'none'} onChange={e=>update('blocker_reason',e.target.value)}>{projectBlockerReasons.map(x=><option key={x.id} value={x.id}>{x.title}</option>)}</select></label>
</div></section>
 <section><h3>زمان‌بندی (هجری شمسی، تهران)</h3><div className={styles.grid}>
 <LabDate label="تاریخ شروع" value={f.project_start||''} onChange={(v:string)=>update('project_start',v)}/>
 <LabDate label="موعد اجرای پروژه" value={f.project_due||''} onChange={(v:string)=>update('project_due',v)}/>
 </div></section>
 <div className={styles.grid}><label>شرح پروژه<textarea rows={3} value={f.description||''} onChange={e=>update('description',e.target.value)}/></label>
 <label>توضیحات تکمیلی<textarea rows={3} value={f.notes||''} onChange={e=>update('notes',e.target.value)}/></label></div>
 {error&&<p className="error-banner" role="alert">{error}</p>}
 <div className={styles.actions}><button type="submit" className="primary">{busy?'در حال ذخیره…':draft?'ذخیره اطلاعات':'ثبت اولیه پرونده'}</button>
 {!draft&&<button type="submit" value="draft" formNoValidate className="secondary">ذخیره پیش‌نویس</button>}</div></fieldset></form>
}
function OperationLaboratoryEntry({data,send,openCase}:any){const op=data.operation;if(op.linked_project_id)return <section className="panel"><h2>پرونده متصل به درخواست پذیرش</h2><p>{op.title} · {op.reference}</p><button className="primary" onClick={()=>openCase(op.linked_project_id)}>مشاهده پرونده مادر همین درخواست</button>{data.resources.can_intake&&<a className="primary" href={'/sample-intake?id='+encodeURIComponent(op.linked_project_id)}>پذیرش سه‌مرحله‌ای نمونه همین پرونده</a>}</section>;return <><p className={styles.notice}>این درخواست هنوز به پرونده آزمایشگاهی متصل نیست. ابتدا پرونده موجود را پس از تطبیق هویت انتخاب کنید؛ تنها اگر پرونده وجود ندارد ثبت جدید انجام دهید. اتصال، مجوز اجرا یا تأیید دریافت نمونه نیست.</p><Form title="اتصال به پرونده مادر موجود" button="ثبت ارتباط و مشاهده پرونده" send={async(b:any)=>{const r=await send({...b,action:'case_link_operation',operation_id:op.id,operation_revision:op.revision,identity_confirmed:b.identity_confirmed==='yes'});await openCase(r.id);}}><Select label="پرونده مادر موجود" name="id" required options={data.cases.map((c:any)=>({id:c.id,title:c.invoice_number+' — '+c.customer.name+' — '+c.title}))}/><Field label="تأیید شماره فاکتور پرونده مقصد" name="confirm_invoice" required/><label><input type="checkbox" required name="identity_confirmed" value="yes"/>هویت محقق و شماره فاکتور را تطبیق داده‌ام</label><Area label="مدرک تطبیق هویت و فاکتور" name="identity_reason" required minLength={10}/></Form><details><summary>پرونده موجود نیست — ثبت پرونده جدید همین درخواست</summary><CaseCreate data={data} send={send} done={openCase}/></details></>}
const casePeriod = new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-latn',{year:'numeric',month:'2-digit',timeZone:'Asia/Tehran'});
function CustomerCaseChart({cases}:{cases:any[]}) {
 const [mode,setMode]=useState<'month'|'year'>('month');
 const periods=new Map<string,number[]>();
 const series=['در حال اجرا','تکمیل‌شده','دارای دریافت','تسویه‌شده'];
 for(const record of cases){
  if(record.archived)continue;
  const date=new Date(record.created_at);
  if(!Number.isFinite(date.getTime()))continue;
  const parts=casePeriod.formatToParts(date);
  const year=parts.find(part=>part.type==='year')?.value;
  const month=parts.find(part=>part.type==='month')?.value;
  const key=mode==='year'?year:year+'/'+month;
  if(!key)continue;
  const counts=periods.get(key)??[0,0,0,0];
  const stage=projectGroup(record.status,record.research_project?.blocker_reason);
  if(stage==='running')counts[0]++;
  if(stage==='completed')counts[1]++;
  if(record.financial?.received>0)counts[2]++;
  if(record.financial?.total>0&&record.financial.received>=record.financial.total)counts[3]++;
  periods.set(key,counts);
 }
 const financial=cases.some(record=>record.financial);
 const colors=['#2563a7','#08755a','#8850a3','#a95b10'];
 return <section className={styles.referrals}>
  <div className={styles.referralHeader}><div><h2>وضعیت پرونده‌های مشتریان</h2><small>دوره بر اساس تاریخ ثبت پرونده است.</small></div>
   <label>دوره گزارش<select value={mode} onChange={event=>setMode(event.target.value==='year'?'year':'month')}><option value="month">ماه شمسی</option><option value="year">سال شمسی</option></select></label>
  </div>
  {[...periods].sort(([a],[b])=>b.localeCompare(a)).slice(0,12).map(([period,counts])=><article key={period} className={styles.referralCase}>
   <strong>{period.replace(/\d+/g,digits=>fa(Number(digits)))}</strong>
   <ul>{series.slice(0,financial?4:2).map((name,index)=><li key={name}>
    <span>{name} · {fa(counts[index])}</span><progress aria-label={name} value={counts[index]} max={Math.max(1,...counts)} style={{accentColor:colors[index]}}/>
   </li>)}</ul>
  </article>)}
  {!periods.size&&<p>پرونده‌ای برای این گزارش وجود ندارد.</p>}
 </section>;
}

function LabReferrals({jobs,data,compact,showAll,openCase,openJob,openSample}:any) {
 const [query,setQuery]=useState('');
 const groups=new Map<string,any[]>();
 for(const job of jobs){
  if(!job.project_id)continue;
  const list=groups.get(job.project_id)??[];
  list.push(job);
  groups.set(job.project_id,list);
 }
 const samples=data.sampleReferrals??[];
 const cases=[...groups].map(([id,orders])=>{
  const record=data.cases.find((item:any)=>item.id===id);
  const labIds=new Set(orders.map(order=>order.laboratory_id));
  return {id,record,orders,invoice:record?.invoice_number||orders[0].reference,
   forms:samples.filter((form:any)=>form.projectId===id&&labIds.has(form.labId)),
   inventory:data.inventory.filter((item:any)=>item.project_id===id&&item.destinations?.some((lab:string)=>labIds.has(lab)))};
 });
 const linked=new Set(cases.flatMap(entry=>entry.forms.map((form:any)=>form.id)));
 const unmatched=samples.filter((form:any)=>!linked.has(form.id));
 const digits=(value:string)=>value.trim().toLowerCase().replace(/[۰-۹٠-٩]/g,digit=>String(digit.charCodeAt(0)-(digit<'۰'?1632:1776)));
 const search=digits(query);
 const formMatches=(form:any)=>digits([form.invoice,form.laboratory,...form.items.flatMap((item:any)=>[item.code,item.name])].join(' ')).includes(search);
 const visible=cases.filter(entry=>!search||digits([entry.record?.code,entry.record?.title,entry.invoice,...entry.orders.map(job=>job.work_code)].join(' ')).includes(search)||entry.forms.some(formMatches));
 const formCard=(form:any)=><li key={form.id}>
  <b>{form.laboratory}</b> · فاکتور <bdi>{form.invoice}</bdi>
  <small>{form.items.map((item:any)=>[item.code,item.name].filter(Boolean).join(' — ')).filter(Boolean).join('، ')||fa(form.items.length)+' نمونه'}</small>
 </li>;
 return <section className={styles.referrals}>
  <div className={styles.referralHeader}><h2>پرونده‌ها و نمونه‌های ارجاعی</h2>{compact&&<button type="button" className="secondary" onClick={showAll}>نمایش همه</button>}</div>
  <div className={styles.referralStats}>
   <div><strong>{fa(cases.length)}</strong> پرونده دارای سفارش</div>
   <div><strong>{fa(samples.length)}</strong> فرم نمونه ارجاعی</div>
   <div><strong>{fa(unmatched.length)}</strong> فرم بدون اتصال در این حوزه</div>
  </div>
  {!compact&&<label>جست‌وجوی پرونده یا نمونه<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="شماره فاکتور، پرونده، سفارش یا کد نمونه"/></label>}
  {!visible.length&&<p>پرونده ارجاع‌شده‌ای در این فهرست نیست.</p>}
  {(compact?visible.slice(0,3):visible).map(entry=><article className={styles.referralCase} key={entry.id}>
   <div className={styles.referralHeader}>
    <div><h3>{entry.record?.title||'پرونده '+(entry.record?.code||entry.invoice)}</h3><small>{entry.record?.code} · فاکتور <bdi>{entry.invoice||'—'}</bdi></small></div>
    {entry.record&&<button type="button" className="secondary" onClick={()=>openCase(entry.id)}>جزئیات پرونده</button>}
   </div>
   <ul>{entry.orders.map(order=><li key={order.id}>
    <div><b>{order.service}</b><small>{order.laboratory_name} · {jobLabel(order)} · <bdi>{order.work_code}</bdi></small></div>
    <button type="button" className="secondary" onClick={()=>openJob(order.id)}>پیگیری سفارش</button>
   </li>)}</ul>
   <details><summary>نمونه‌های مرتبط · {fa(entry.forms.length)} فرم ارجاعی و {fa(entry.inventory.length)} قلم پرونده</summary>
    <ul>{entry.forms.map(formCard)}{entry.inventory.map((item:any)=><li key={item.id}><button type="button" className="secondary" onClick={()=>openSample(item.id)}>{item.name||item.title||item.code||'مشاهده قلم پرونده'}</button><small>{item.status}</small></li>)}</ul>
   </details>
  </article>)}
  {!compact&&unmatched.length>0&&<details open><summary>فرم‌های نمونه بدون اتصال در این حوزه</summary><ul>{unmatched.filter(formMatches).map(formCard)}</ul></details>}
 </section>;
}

const caseStages=[
 {id:'preparing',title:'آماده اجرا',color:'#e4b54e'},
 {id:'running',title:'در حال اجرا',color:'#5297df'},
 {id:'finishing',title:'نزدیک به اتمام',color:'#ea9950'},
 {id:'completed',title:'تکمیل‌شده',color:'#45ad87'},
 {id:'paused',title:'متوقف‌شده',color:'#de7785'},
];
const caseSampleOptions=[
 {id:'unregistered',title:'ارسال نشده'},{id:'stock',title:'دریافت شده'},
 {id:'pending',title:'نیازمند تکمیل'},{id:'not-needed',title:'بدون نیاز به نمونه'},
];
const caseFinanceOptions=[
 {id:'unpaid',title:'بدون پرداخت'},{id:'under',title:'کمتر از حد نصاب شروع'},
 {id:'balance',title:'دارای مانده بدهی'},{id:'settled',title:'تسویه کامل'},
];
const caseOrders=[
 {id:'new',title:'جدیدترین'},{id:'old',title:'قدیمی‌ترین'},
 {id:'finishing',title:'نزدیک به اتمام'},{id:'payment',title:'بیشترین درصد پرداخت'},
];
const stageOf=(c:any)=>projectGroup(c.status,c.research_project?.blocker_reason);
const paymentPercent=(c:any)=>c.financial?.total>0?Math.max(0,Math.min(100,100*c.financial.received/c.financial.total)):null;
function inPaymentRange(c:any,min:number|undefined,max:number|undefined){
 if(min==null&&max==null)return true;
 const percent=paymentPercent(c);
 return percent!==null&&percent>=(min??0)&&percent<=(max??100);
}
function matchesCaseFinance(c:any,filter:string){
 const f=c.financial;
 if(!f||!(f.total>0))return false;
 if(f.received>=f.total)return filter==='settled';
 if(f.received<=0)return filter==='unpaid';
 if(f.received<f.minimum)return filter==='under';
 return filter==='balance';
}
function CaseChoices({title,options,values,onChange,single=false}:{
 title:string;options:readonly {id:string;title:string}[];values:string[];onChange:(values:string[])=>void;single?:boolean;
}){
 return <fieldset className={styles.caseChoices}><legend>{title}</legend><div>
 {options.map(({id,title:label})=><button type="button" className="secondary" key={id}
  aria-pressed={values.includes(id)} onClick={()=>onChange(single?[id]:values.includes(id)?values.filter(value=>value!==id):[...values,id])}>{label}</button>)}
 </div></fieldset>;
}

export default function LaboratoryCenter({initialData,initialQuery={}}:any){const [data,setData]=useState(initialData),[tab,setTab]=useState(0),[labStage,setLabStage]=useState('all'),[q,setQ]=useState(''),[state,setState]=useState(''),[caseStagesFilter,setCaseStagesFilter]=useState<string[]>(initialQuery.stage==='running'?['running']:[]),[casePage,setCasePage]=useState(1),[casePageSize,setCasePageSize]=useState(20),[caseSort,setCaseSort]=useState('new'),[summaryId,setSummaryId]=useState(''),[person,setPerson]=useState(''),[category,setCategory]=useState(''),[serviceSubgroup,setServiceSubgroup]=useState(''),[imagingShared,setImagingShared]=useState(false),[priority,setPriority]=useState(''),[date,setDate]=useState(''),[extra,setExtra]=useState<any>({}),[archived,setArchived]=useState(false),[pickedCases,setPickedCases]=useState<Record<string,number>>({}),[sampleJob,setSampleJob]=useState(''),[storage,setStorage]=useState(''),[modal,setModal]=useState<any>(null),[selected,setSelected]=useState<any>(null),[caseDetailTab,setCaseDetailTab]=useState(initialQuery.caseTab==='samples'?3:0),[note,setNote]=useState(''),[error,setError]=useState('');const memberName=(id:string)=>responsibilityForAccount(id,data.members);const caseAssignee=(record:any)=>{
 const member=data.members.find((m:any)=>m.id===record.assignee);
 return member?.role_code&&member.role_code!=='research_specialist'?memberName(record.assignee):'مشاور ارشد پژوهشی';
 };const domain=data.domains.find((d:any)=>d.id===initialQuery.domain),newPage=initialQuery.view==='new';
 useEffect(()=>{if(initialQuery.id)void openCase(initialQuery.id);},[initialQuery.id]);
 async function refresh(){const r=await fetch('/api/laboratory-center?'+new URLSearchParams(initialQuery),{cache:'no-store'}),d:any=await r.json();if(!r.ok)throw Error(d.error);setData(d);return d;}
 async function send(b:any){setError('');const r=await fetch('/api/laboratory-center',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}),d:any=await r.json();if(!r.ok)throw Error(d.error);await refresh();setNote(d.awaiting_management?'ثبت شد؛ در انتظار مجوز مدیریت.':d.replayed?'قبلاً ثبت شده؛ تکرار نشد.':'ذخیره شد.'+(d.id?' شناسه: '+d.id:''));return d;}
 async function openCase(id:string){try{const r=await fetch('/api/lab-operations?view=mother&id='+encodeURIComponent(id),{cache:'no-store'}),d:any=await r.json();if(!r.ok)throw Error(d.error);setSummaryId('');setSelected(d);setModal({kind:'case',id});return d.selected;}catch(e:any){setError(e.message)}}
 const openLabCase=(id:string)=>window.location.assign('/laboratories?id='+encodeURIComponent(id));
 const normalized=(v:string)=>v.toLowerCase().replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)-(c>='۰'?1776:1632)));const contains=(v:any)=>normalized(JSON.stringify(v)).includes(normalized(q));const entityArchived=(kind:string,id:string,pid:string)=>{const c=data.cases.find((c:any)=>c.id===pid);return !!c?.archived||c?.archived_entities?.some((e:any)=>e.kind===kind&&e.id===id)};const scopedJobs=data.jobs.filter((j:any)=>(!domain||j.domain===domain.id)&&!entityArchived('job',j.id,j.project_id)),jobs=scopedJobs.filter((j:any)=>contains([j.reference,j.client,j.service,j.work_code])&&(!state||j.status===state)&&(!person||j.assignee===person)&&(!date||j.due===date));const items=data.inventory.filter((i:any)=>(!domain||i.domain_ids.includes(domain.id))&&!entityArchived('item',i.id,i.project_id)&&(!sampleJob||i.job_ids?.includes(sampleJob))&&(!storage||Object.values(i.storage_by_location||{}).some((v:any)=>String(v.storage||'').includes(storage)))&&contains([i.invoice_number,i.id,i.name,i.shipments,i.storage_by_location])&&(!state||state==='pending'&&Object.values(i.pending||{}).some((x:any)=>x>0)||state==='stock'&&Object.values(i.stock||{}).some((x:any)=>x>0)));const relevantCaseRoles=new Set(['management','executive_director','research_manager','research_specialist','customer_manager','scientific_manager']);const caseRoleOptions=[...new Map(data.members.filter((m:any)=>relevantCaseRoles.has(m.role_code)).map((m:any)=>[m.role_code,{id:m.role_code,title:m.role_title||m.role_code}])).values()];const caseServiceMatches=(c:any,query:string)=>[...(c.assignments||[]).flatMap((a:any)=>a.services||[]),...data.jobs.filter((j:any)=>j.project_id===c.id).flatMap((j:any)=>j.services||[])].some((svc:any)=>normalized([svc.description,svc.code,svc.tariff_id,svc.unit].join(' ')).includes(normalized(query)));const caseHasResult=(c:any,kind:string)=>data.records.some((r:any)=>r.kind===kind&&data.jobs.some((j:any)=>j.id===r.job_id&&j.project_id===c.id));const caseSuppliers=(c:any)=>new Set(data.inventory.filter((i:any)=>i.project_id===c.id).map((i:any)=>i.intake?.supplier).filter(Boolean));const caseSampleStatus=(c:any)=>{
 const status=caseInventoryStatus(data.inventory.filter((i:any)=>i.project_id===c.id&&!c.archived_entities?.some((e:any)=>e.kind==='item'&&e.id===i.id)));
 if(status!=='unregistered')return status;
 const orders=scopedJobs.filter((j:any)=>j.project_id===c.id);
 return orders.length&&orders.every((j:any)=>j.readiness?.sample_required===false)?'not-needed':status;
 };const caseResultStatus=(c:any)=>{if(data.jobs.some((j:any)=>j.project_id===c.id&&['ready','delivered'].includes(j.status)))return 'ready';if(caseHasResult(c,'result'))return 'result';if(caseHasResult(c,'result_draft'))return 'result_draft';return 'none'};const listedCases=data.cases.filter((c:any)=>archived?!!c.archived:!c.archived);const cases=data.cases.filter((c:any)=>(archived?!!c.archived:!c.archived)&&contains([c.code,c.legacyCode,c.invoice_number,c.draft_form?.invoice_number,c.title,c.customer?.name,c.customer?.phone,c.customer?.email])&&(!state||c.status===state)&&(!caseStagesFilter.length||caseStagesFilter.includes(stageOf(c)))&&(!extra.domains?.length||extra.domains.some((id:string)=>c.domains.includes(id)))&&(!extra.role||data.members.some((m:any)=>m.id===c.assignee&&m.role_code===extra.role))&&(!extra.supplier||caseSuppliers(c).has(extra.supplier))&&(!extra.from||c.created_at&&tehranDay(new Date(c.created_at))>=extra.from)&&(!extra.to||c.created_at&&tehranDay(new Date(c.created_at))<=extra.to)&&(!extra.service||caseServiceMatches(c,extra.service))&&(!extra.approval||String(c.management_approved)===extra.approval)&&(!extra.due||c.research_project?.project_due===extra.due||data.jobs.some((j:any)=>j.project_id===c.id&&j.due===extra.due))&&(!extra.samples?.length||extra.samples.includes(caseSampleStatus(c)))&&(!extra.finance?.length||extra.finance.some((id:string)=>matchesCaseFinance(c,id)))&&inPaymentRange(c,extra.min,extra.max)&&(!extra.result||caseResultStatus(c)===extra.result)).sort((a:any,b:any)=>{
 const newest=String(b.created_at||'').localeCompare(String(a.created_at||''))||String(a.id).localeCompare(String(b.id));
 if(caseSort==='old')return -newest;
 if(caseSort==='payment')return (paymentPercent(b)??-1)-(paymentPercent(a)??-1)||newest;
 if(caseSort==='finishing')return Number(stageOf(b)==='finishing')-Number(stageOf(a)==='finishing')
  ||(a.research_project?.project_due||'9999').localeCompare(b.research_project?.project_due||'9999')||newest;
 return newest;
 });const tickets=data.tickets.filter((t:any)=>(!domain||t.domain===domain.id)&&t.kind===(tab===3?'inquiry':'ticket')&&contains(t)&&(!state||t.status===state)&&(!person||t.target===person)&&(!priority||t.priority===priority));
 const latestDatasets=[...new Map(data.records.filter((r:any)=>r.kind==='result_draft'&&!entityArchived('draft',r.id,data.jobs.find((j:any)=>j.id===r.job_id)?.project_id)&&scopedJobs.some((j:any)=>j.id===r.job_id)).map((r:any)=>[r.payload.dataset_id,r])).values()] as any[];const stats=(values:any)=><div className={styles.stats}>{values.map(([n,t,action]:any)=>action?<button type="button" key={t} className={styles.stat} onClick={action}><strong>{fa(n)}</strong>{t}</button>:<article key={t} className={styles.stat}><strong>{fa(n)}</strong>{t}</article>)}</div>;const search=<label>جست‌وجو<input aria-label="جست‌وجو" placeholder="شماره پرونده، فاکتور، نام محقق، موبایل یا ایمیل" value={q} onChange={e=>setQ(e.target.value)}/></label>;const chooseTab=(n:number)=>{setTab(n);setSampleJob('');setStorage('');setQ('');setState('');setPerson('');setDate('');setCategory('');setServiceSubgroup('');setImagingShared(false);setPriority('')};const ticketButton=(kind='ticket')=><button className="primary" onClick={()=>setModal({kind:'ticket-new',type:kind})}>{kind==='inquiry'?'استعلام جدید':'تیکت جدید'}</button>;
 const totalPages=Math.max(1,Math.ceil(cases.length/casePageSize));
 const currentPage=Math.min(casePage,totalPages);
 const pageStart=(currentPage-1)*casePageSize;
 const pageCases=cases.slice(pageStart,pageStart+casePageSize);
 const stageCounts=Object.fromEntries(caseStages.map(({id})=>[id,listedCases.filter((c:any)=>stageOf(c)===id).length]));
 const chosenCase=data.cases.find((c:any)=>c.id===summaryId);
 const setCaseFilter=(key:string,value:any)=>{setExtra((current:any)=>({...current,[key]:value}));setCasePage(1);};
 const resetCaseFilters=()=>{setExtra({});setState('');setCaseStagesFilter([]);setCaseSort('new');setQ('');setCasePage(1);};
 const toggleStage=(id:string)=>{setCaseStagesFilter(previous=>previous.includes(id)?previous.filter(value=>value!==id):[...previous,id]);setCasePage(1);};
 const changePayment=(key:'min'|'max',value:number)=>{
  const bounded=key==='min'?Math.max(0,Math.min(extra.max??100,value)):Math.min(100,Math.max(extra.min??0,value));
  setCaseFilter(key,bounded===(key==='min'?0:100)?undefined:bounded);
 };
 const sampleLabel=(c:any)=>caseSampleOptions.find(s=>s.id===caseSampleStatus(c))?.title||'—';
 const activeChips=[
  ...caseStages.filter(x=>caseStagesFilter.includes(x.id)).map(x=>[x.title,()=>toggleStage(x.id)] as const),
  ...([['domains',data.domains],['samples',caseSampleOptions],['finance',caseFinanceOptions]] as const).flatMap(([key,options])=>
   options.filter((x:any)=>extra[key]?.includes(x.id)).map((x:any)=>[x.title,()=>setCaseFilter(key,extra[key].filter((id:string)=>id!==x.id))] as const)),
  ...[['role','مسئول'],['approval','مجوز مدیریت'],['service','خدمت'],['supplier','تأمین نمونه'],['result','وضعیت نتیجه'],['due','موعد'],['from','ثبت از'],['to','ثبت تا']].filter(([key])=>extra[key]).map(([key,title])=>[title,()=>setCaseFilter(key,'')] as const),
  ...(state?[[state,()=>{setState('');setCasePage(1);}] as const]:[]),
  ...(caseSort!=='new'?[[caseOrders.find(x=>x.id===caseSort)!.title,()=>{setCaseSort('new');setCasePage(1);}] as const]:[]),
  ...(extra.min!=null||extra.max!=null?[[fa(extra.min??0)+' تا '+fa(extra.max??100)+'٪',()=>{setExtra((current:any)=>({...current,min:undefined,max:undefined}));setCasePage(1);}] as const]:[]),
 ];
 const closeNested=()=>selected?.selected?.id?setModal({kind:'case',id:selected.selected.id}):setModal(null);
 return <main className={styles.center+(!domain&&!newPage&&!initialQuery.operation?' '+styles.caseListPage:'')}><header className={styles.heading+(!domain&&!newPage?' '+styles.caseHeading:'')}><div>{domain?<LabTitle domain={domain}/>:<><h1>مدیریت یکپارچه پرونده‌ها و پروژه‌ها</h1><p>اجرای عملیات پژوهشی / مرجع واحد پرونده و پروژه</p></>}</div></header>{note&&<p className={styles.notice} role="status">{note}</p>}{error&&<p className="error-banner" role="alert">{error}</p>}
 {!domain&&!newPage&&!initialQuery.operation&&!!data.senior_reports?.length&&<SeniorConsolidationDesk reports={data.senior_reports} send={send}/>}
 {initialQuery.operation&&data.operation?<OperationLaboratoryEntry data={data} send={send} openCase={openCase}/>:newPage&&!domain?<><CaseCreate data={data} send={send} done={openCase}/><RegisteredCaseHistory cases={data.cases} openCase={openCase}/></>:!domain?<><section className={styles.caseControls} aria-label="جست‌وجو و فیلتر پرونده‌ها">

 <details className={styles.advancedCases}><summary><Filter size={17}/> فیلترهای پیشرفته <ChevronDown size={16}/></summary>
  <div className={styles.filterBody}>
   <div className={styles.filterTop}><strong>نتیجهٔ جست‌وجو: {fa(cases.length)} پرونده</strong><button className="secondary" type="button" onClick={resetCaseFilters}>پاک‌سازی فیلترها</button></div>
   <div className={styles.filterMatrix}>
    <CaseChoices title="وضعیت اجرا" options={caseStages} values={caseStagesFilter} onChange={values=>{setCaseStagesFilter(values);setCasePage(1)}}/>
    <CaseChoices title="آزمایشگاه‌ها" options={data.domains} values={extra.domains||[]} onChange={values=>setCaseFilter('domains',values)}/>
    <CaseChoices title="وضعیت نمونه" options={caseSampleOptions} values={extra.samples||[]} onChange={values=>setCaseFilter('samples',values)}/>
    {data.user.can_filter_finance&&<CaseChoices title="وضعیت مالی" options={caseFinanceOptions} values={extra.finance||[]} onChange={values=>setCaseFilter('finance',values)}/>}
    <CaseChoices title="ترتیب نمایش" options={data.user.can_filter_finance?caseOrders:caseOrders.filter(o=>o.id!=='payment')} single values={[caseSort]} onChange={([value])=>{setCaseSort(value);setCasePage(1)}}/>
    {data.user.can_filter_finance&&<fieldset className={styles.caseChoices}><legend>درصد پرداخت تأییدشدهٔ فاکتور</legend>
     <div className={styles.paymentBounds}>
      <label>حداقل (%)<input type="number" min="0" max={extra.max??100} value={extra.min??0} onChange={e=>changePayment('min',Number(e.target.value))}/></label>
      <label>حداکثر (%)<input type="number" min={extra.min??0} max="100" value={extra.max??100} onChange={e=>changePayment('max',Number(e.target.value))}/></label>
     </div>
     <div className={styles.paymentTrack} style={{background:`linear-gradient(to left,#e0e8f4 ${extra.min??0}%,#8169db ${extra.min??0}%,#8169db ${extra.max??100}%,#e0e8f4 ${extra.max??100}%)`}}><span>۵۰٪</span></div>
     <div className={styles.paymentBounds}>
      <input type="range" aria-label="حداقل درصد پرداخت" min="0" max="100" value={extra.min??0} onChange={e=>changePayment('min',Number(e.target.value))}/>
      <input type="range" aria-label="حداکثر درصد پرداخت" min="0" max="100" value={extra.max??100} onChange={e=>changePayment('max',Number(e.target.value))}/>
     </div>
    </fieldset>}
   </div>
   <div className={styles.caseAdditional}>
    <div className="lab-filter-grid"><Select label="وضعیت دقیق پرونده" value={state} onChange={(e:any)=>{setState(e.target.value);setCasePage(1)}} options={data.case_states||caseStates}/><Select label="مسئول پیگیری پرونده" value={extra.role||''} onChange={(e:any)=>setCaseFilter('role',e.target.value)} options={caseRoleOptions}/><Select label="مجوز مدیریت" value={extra.approval||''} onChange={(e:any)=>setCaseFilter('approval',e.target.value)} options={[{id:'true',title:'تأییدشده'},{id:'false',title:'در انتظار تصمیم'}]}/><label>جست‌وجوی خدمت آزمایشگاهی<input placeholder="مانند پردازش بافتی، ELISA یا کد خدمت" value={extra.service||''} onChange={e=>setCaseFilter('service',e.target.value)}/></label><Select label="تأمین نمونه توسط" value={extra.supplier||''} onChange={(e:any)=>setCaseFilter('supplier',e.target.value)} options={[{id:'مشتری',title:'تأمین توسط محقق / پژوهشگر'},{id:'پژوهشکده SYNAPSE',title:'تأمین توسط پژوهشکده'},{id:'مجری مورد تأیید پژوهشکده',title:'تأمین توسط مجری مورد تأیید'}]}/><Select label="وضعیت نتیجه آزمایشگاه" value={extra.result||''} onChange={(e:any)=>setCaseFilter('result',e.target.value)} options={[{id:'none',title:'بدون نتیجه ثبت‌شده'},{id:'result_draft',title:'پیش‌نویس داده یا نتیجه'},{id:'result',title:'گزارش مجری ثبت‌شده'},{id:'ready',title:'نتیجه آماده یا تحویل‌شده'}]}/><LabDate label="موعد اجرای پروژه" key={extra.due||''} value={extra.due||''} onChange={(due:string)=>setCaseFilter('due',due)}/><div className="lab-case-date-pair"><LabDate label="تاریخ ایجاد از" key={'from:'+ (extra.from||'')} value={extra.from||''} onChange={(from:string)=>setCaseFilter('from',from)}/><LabDate label="تاریخ ایجاد تا" key={'to:'+ (extra.to||'')} value={extra.to||''} onChange={(to:string)=>setCaseFilter('to',to)}/></div></div>
    <aside className={styles.caseCalendar}><h2>تقویم سبد پرونده‌ها</h2><TicketCalendar monthPicker
     selected={extra.from&&extra.from===extra.to?extra.from:''}
     markedDays={listedCases.filter((c:any)=>c.created_at).map((c:any)=>tehranDay(new Date(c.created_at)))}
     onDay={v=>{setExtra((current:any)=>({...current,from:v,to:v}));setCasePage(1)}}
     onAll={()=>{setExtra((current:any)=>({...current,from:'',to:''}));setCasePage(1)}}/></aside>
   </div>
  </div>
 </details>
 <label className={styles.caseSearch}><Search size={18}/><input aria-label="جست‌وجوی پرونده‌ها" placeholder="شماره پرونده، فاکتور، نام محقق، موبایل یا ایمیل" value={q} onChange={e=>{setQ(e.target.value);setCasePage(1)}}/></label>
 {data.user.can_create&&<a className="primary" data-case-create href="/laboratories?view=new">+ ثبت پرونده پروژه‌های جدید</a>}
 {activeChips.length>0&&<div className={styles.caseChips} aria-label="فیلترهای فعال">{activeChips.map(([label,remove],index)=><button type="button" className="secondary" key={label+index} onClick={remove} aria-label={'حذف فیلتر '+label}>{label} ×</button>)}</div>}
</section>
<section className={styles.caseMetrics} aria-label="نمای کلی پرونده‌ها">
 <div className={styles.caseStatStrip}>
  <button type="button" aria-pressed={!caseStagesFilter.length} onClick={()=>{setCaseStagesFilter([]);setState('');setCasePage(1)}}><b>{fa(listedCases.length)}</b> کل پرونده‌ها</button>
  {caseStages.map(({id,title,color})=><button type="button" key={id} style={{borderInlineStartColor:color}}
   aria-pressed={caseStagesFilter.includes(id)} onClick={()=>{setState('');toggleStage(id)}}><b>{fa(stageCounts[id])}</b> {title}</button>)}
 </div>

</section>
{data.user.can_review_referrals&&<LaboratoryReferralAudit send={send}/>}
<section className={styles.registeredCases}>
 <h2 className={styles.caseListTitle}><FolderOpen size={19}/> پرونده‌های ثبت‌شده <small>({fa(cases.length)} مورد)</small></h2>
 {data.user.can_archive&&<label className="lab-case-archive-toggle"><input type="checkbox" checked={archived} onChange={e=>{setArchived(e.target.checked);setPickedCases({});setCasePage(1)}}/>فقط پرونده‌های بایگانی‌شده را نشان بده</label>}
 {data.user.can_archive&&!archived&&<ArchiveSelection rows={cases} picked={pickedCases} setPicked={setPickedCases} archive={archiveProject} after={refresh}/>}
 <div className={styles.caseTableScroll}><table className={styles.caseTable}>
  <thead><tr>{data.user.can_archive&&!archived&&<th scope="col">انتخاب پرونده</th>}<th scope="col">شماره پرونده / نام محقق</th><th scope="col">شماره فاکتور / خلاصه پرونده</th><th scope="col">وضعیت نمونه</th><th scope="col">مسئول پرونده</th><th scope="col">وضعیت اجرا</th><th scope="col">ورود</th></tr></thead>
  <tbody>{pageCases.length?pageCases.map((c:any)=><tr key={c.id} data-selected={Object.hasOwn(pickedCases,c.id)} onClick={()=>{setError('');setSummaryId(c.id)}}>
   {data.user.can_archive&&!archived&&<td onClick={e=>e.stopPropagation()}><input type="checkbox" aria-label={'انتخاب پرونده '+c.code} checked={Object.hasOwn(pickedCases,c.id)} onChange={e=>{
    const checked=e.target.checked;setPickedCases(previous=>{const next={...previous};if(checked)next[c.id]=c.revision;else delete next[c.id];return next});
   }}/></td>}
   <td><button type="button" className={styles.caseSubject} onClick={e=>{e.stopPropagation();setError('');setSummaryId(c.id)}} aria-label={'خلاصه پرونده '+c.code}><bdi>{c.code}</bdi><small>{c.customer?.name||'—'}</small></button></td>
   <td><button type="button" className={styles.caseSummaryButton} onClick={e=>{e.stopPropagation();setError('');setSummaryId(c.id)}}>
    <FileText size={15}/><bdi>{c.invoice_number||c.draft_form?.invoice_number||'—'}</bdi><span>خلاصه پرونده</span>
   </button></td>
   <td><span className={styles.caseBadge} data-tone={caseSampleStatus(c)}>{sampleLabel(c)}</span></td>
   <td>{caseAssignee(c)}</td>
   <td><span className={styles.caseBadge} data-tone={stageOf(c)} title={c.status}>{compactExecutionStatus(c.status)}</span></td>
   <td><button type="button" className="secondary" aria-label={'ورود به پرونده '+c.code} onClick={e=>{e.stopPropagation();void openCase(c.id)}}><ArrowLeft size={17}/></button></td>
  </tr>):<tr><td colSpan={data.user.can_archive&&!archived?7:6}>پرونده‌ای با این فیلترها پیدا نشد.</td></tr>}</tbody>
 </table></div>
 <nav className={styles.casePagination} aria-label="صفحه‌بندی پرونده‌ها">
  <span>{cases.length?`نمایش ${fa(pageStart+1)} تا ${fa(Math.min(pageStart+casePageSize,cases.length))} از ${fa(cases.length)}`:'۰ پرونده'}</span>
  <button className="secondary" type="button" disabled={currentPage<=1} onClick={()=>setCasePage(currentPage-1)}>صفحهٔ قبل</button>
  <span>{fa(currentPage)} از {fa(totalPages)}</span>
  <button className="secondary" type="button" disabled={currentPage>=totalPages} onClick={()=>setCasePage(currentPage+1)}>صفحهٔ بعد</button>
  <label>ردیف در صفحه <select value={casePageSize} onChange={e=>{setCasePageSize(Number(e.target.value));setCasePage(1)}}>{[20,50,100].map(size=><option key={size} value={size}>{fa(size)}</option>)}</select></label>
 </nav>
</section>
</>:<>
 <LabOrderMetrics jobs={scopedJobs} stage={labStage} onSelect={(value:string)=>{chooseTab(0);setLabStage(value)}}/>
 <nav className={styles.tabs} aria-label="بخش‌های آزمایشگاه">{[[0,'سفارش‌های آزمایشگاه'],[4,'مدیریت نمونه‌ها'],[5,'مستندات و نتایج'],[1,'بانک خدمات تخصصی'],[6,'مکاتبات']].map(([id,label])=><button key={id} type="button" className={tab===id?'primary':'secondary'} aria-pressed={tab===id} onClick={()=>chooseTab(Number(id))}>{label}</button>)}</nav>
 {tab===0&&<LabOrdersWorkspace key={labStage} jobs={scopedJobs} cases={data.cases} stage={labStage} setStage={setLabStage}
  onJob={(id:string)=>setModal({kind:'job',id})} onCase={openLabCase}/>}
 {tab===1&&<><p className={styles.notice}>{data.catalog_status}</p>{domain.id==='microbiology'&&<p className={styles.notice}>۴۲ خدمت میکروبیولوژی فعلاً پیشنهادی و در انتظار تأیید مسئول فنی و تعرفه هستند؛ ثبت درخواست علمی به معنای مجوز اجرا یا صدور فاکتور نیست.</p>}<div className={styles.actions}>{search}{!data.user.laboratory&&['cell-molecular','histology'].includes(domain.id)&&<button type="button" className="secondary" aria-pressed={imagingShared} onClick={()=>{setImagingShared(!imagingShared);setCategory('');setServiceSubgroup('')}}>{imagingShared?'بازگشت به بانک خدمات این آزمایشگاه':'نمای مشترک تصویربرداری (۳۰ ارجاع)'}</button>}{!imagingShared&&<Select label={['cell-molecular','protein-biochemistry'].includes(domain.id)?'بخش تخصصی':'گروه خدمت'} value={category} onChange={(e:any)=>{setCategory(e.target.value);setServiceSubgroup('')}} options={[...new Set(data.services.filter((s:any)=>s.domain===domain.id).map((s:any)=>s.category))]}/>}{!imagingShared&&<Select label="زیرگروه علمی" value={serviceSubgroup} onChange={(e:any)=>setServiceSubgroup(e.target.value)} options={[...new Set(data.services.filter((s:any)=>s.domain===domain.id&&(!category||s.category===category)).map((s:any)=>s.subcategory).filter(Boolean))]}/>}</div><Table heads={['عنوان کامل خدمت','کد','گروه','واحد','وضعیت']} rows={data.services.filter((s:any)=>(imagingShared?imagingCodes.has(s.code):s.domain===domain.id)&&contains(s)&&(!category||s.category===category)&&(!serviceSubgroup||s.subcategory===serviceSubgroup)).map((s:any)=>[<button className="secondary" onClick={()=>setModal({kind:'service',service:s})}>{s.title}</button>,<bdi className="lab-code">{s.code}</bdi>,(imagingShared?(s.domain==='histology'?'پاتولوژی و هیستولوژی':'خدمات سلولی'):s.category),s.unit,s.status])}/></>}
 {(tab===3||tab===6)&&<>{ticketButton(tab===3?'inquiry':'ticket')}{tab===6&&<button className="secondary" onClick={()=>chooseTab(3)}>استعلام خدمات</button>}{tab===3&&<button className="secondary" onClick={()=>chooseTab(6)}>بازگشت به مکاتبات</button>}<p className={styles.notice}>{tab===3?'استعلام برای پرسش تخصصی درباره امکان انجام خدمت، نمونه، روش یا زمان‌بندی است. پاسخ در همین تیکت پیگیری می‌شود.':'مکاتبات و تیکت‌های این آزمایشگاه در کارتابل مرکزی پیگیری می‌شوند؛ برای پیام تازه «تیکت جدید» را انتخاب کنید.'}</p><div className={styles.actions}>{search}<Select label="اولویت" value={priority} onChange={(e:any)=>setPriority(e.target.value)} options={[{id:'normal',title:'عادی'},{id:'high',title:'مهم'},{id:'urgent',title:'فوری'}]}/><Select label="گیرنده" value={person} onChange={(e:any)=>setPerson(e.target.value)} options={Object.keys(ticketTargets)}/><Select label="وضعیت" value={state} onChange={(e:any)=>setState(e.target.value)} options={[{id:'open',title:'باز'},{id:'waiting',title:'منتظر پاسخ'},{id:'closed',title:'بسته'}]}/></div><Table heads={['شماره','موضوع','پرونده','فرستنده','گیرنده','اولویت','وضعیت','آخرین پیام','آخرین فعالیت']} rows={tickets.map((t:any)=>[<button className="secondary" onClick={()=>setModal({kind:'ticket',id:t.id})}>{t.id.slice(-10)}</button>,t.title,data.cases.find((c:any)=>c.id===t.project_id)?.invoice_number,memberName(t.created_by),t.target,priorityText[t.priority],ticketState[t.status],data.messages.filter((m:any)=>m.request_id===t.id).at(-1)?.body,time(t.updated_at)])}/>{tab===3&&data.legacy_inquiries.length>0&&<details><summary>استعلام‌های پیشین — محفوظ</summary>{data.legacy_inquiries.map((i:any)=><p key={i.id}>{i.title} · {i.status} · {i.reply_notes}</p>)}</details>}</>}
 {tab===4&&<><details><summary>فرم‌های نمونه و ارجاع‌های مرتبط</summary>
  <LabReferrals jobs={scopedJobs} data={data} openCase={openLabCase}
   openJob={(id:string)=>setModal({kind:'job',id})} openSample={(id:string)=>setModal({kind:'sample',id})}/>
 </details>{sampleJob&&<p className={styles.notice}>نمای نمونه‌های سفارش انتخاب‌شده <button className="secondary" onClick={()=>{setSampleJob('');setQ('')}}>نمایش همه نمونه‌های همین آزمایشگاه</button></p>}<div className={styles.actions}>{search}<label>محل نگهداری<input value={storage} onChange={e=>setStorage(e.target.value)} placeholder="محل یا دستگاه ثبت‌شده"/></label><Select label="وضعیت موجودی" value={state} onChange={(e:any)=>setState(e.target.value)} options={[{id:'pending',title:'منتظر دریافت'},{id:'stock',title:'موجودی باقی‌مانده'}]}/></div><Table heads={['شماره فاکتور','شناسه نمونه','نوع نمونه','محموله','پذیرفته‌شده','تحویل داخلی','باقی‌مانده','وضعیت','محل نگهداری','جزئیات']} rows={items.map((i:any)=>[i.invoice_number,i.id,i.intake?.sample_type||i.item_type,i.shipments.map((s:any)=>s.number||s.id.slice(-8)).join('، '),i.intake?.review_history?.reduce((n:number,h:any)=>n+Number(h.accepted||0),0)||0,i.events.filter((e:any)=>e.stage==='receive').reduce((n:number,e:any)=>n+e.quantity,0),Object.values(i.stock||{}).reduce((n:number,v:any)=>n+v,0),Object.values(i.issues||{}).some(Boolean)?'مغایرت':'ثبت‌شده',Object.values(i.storage_by_location||{}).map((v:any)=>v.storage).join('، ')||i.storage,<button className="secondary" onClick={()=>setModal({kind:'sample',id:i.id})}>جزئیات</button>])}/></>}
 {tab===5&&<LabResultsDesk data={data} jobs={scopedJobs}
  openDataset={(id:string,section?:string)=>setModal({kind:'dataset',id,assetSection:section})}/>}

 </>}
 {chosenCase&&!modal&&<Modal summaryView title={'خلاصه پرونده — '+chosenCase.code} close={()=>setSummaryId('')}>
  <div className={styles.summarySections}>
   <section><h3>{chosenCase.title}</h3>{chosenCase.description&&<p>{chosenCase.description}</p>}
    <dl><dt>زمان ثبت</dt><dd>{time(chosenCase.created_at)}</dd><dt>آخرین به‌روزرسانی</dt><dd>{time(chosenCase.updated_at)}</dd>
     <dt>مسئول پرونده</dt><dd>{memberName(chosenCase.assignee)||'بدون مسئول'}</dd><dt>وضعیت اجرا</dt><dd>{chosenCase.status}</dd>
     <dt>موعد پروژه</dt><dd>{day(chosenCase.research_project?.project_due)}</dd></dl>
   </section>
   <section><h3>آزمایشگاه‌های مرتبط</h3><div className={styles.casePills}>{chosenCase.domains.length?chosenCase.domains.map((id:string)=><span key={id}>{data.domains.find((d:any)=>d.id===id)?.title||id}</span>):'—'}</div></section>
   <section><h3>اطلاعات نمونه</h3><p>{sampleLabel(chosenCase)}</p>
    <ul>{data.inventory.filter((item:any)=>item.project_id===chosenCase.id&&!chosenCase.archived_entities?.some((e:any)=>e.kind==='item'&&e.id===item.id)).map((item:any)=><li key={item.id}>{[item.name||item.intake?.sample_type||item.item_type,item.total!=null?fa(item.total):'',item.unit].filter(Boolean).join(' · ')}</li>)}</ul>
   </section>
   <section><h3>اطلاعات محقق</h3><p>{[chosenCase.customer?.name,chosenCase.customer?.organization].filter(Boolean).join(' · ')||'—'}</p>
    {!data.user.laboratory&&<p><bdi>{chosenCase.customer?.phone}</bdi> <bdi>{chosenCase.customer?.email}</bdi></p>}
   </section>
   <section><h3>اطلاعات مالی</h3><p>شماره فاکتور <bdi>{chosenCase.invoice_number||chosenCase.draft_form?.invoice_number||'—'}</bdi></p>
    {chosenCase.financial&&<><dl><dt>مبلغ کل (ریال)</dt><dd>{fa(chosenCase.financial.total)}</dd><dt>پرداخت تأییدشده (ریال)</dt><dd>{fa(chosenCase.financial.received)}</dd>
     <dt>مانده تأییدشده (ریال)</dt><dd>{fa(Math.max(0,chosenCase.financial.total-chosenCase.financial.received))}</dd></dl>
     {paymentPercent(chosenCase)!==null&&<progress aria-label="درصد پرداخت تأییدشده" max={100} value={paymentPercent(chosenCase)!}/>}</>}
   </section>
   {chosenCase.research_project&&<section><h3>سایر اطلاعات پرونده</h3><dl>
    <dt>نوع پروژه</dt><dd>{projectKinds.find(x=>x.id===chosenCase.research_project.project_kind)?.title||'—'}</dd>
    <dt>اولویت</dt><dd>{projectPriorities.find(x=>x.id===chosenCase.research_project.priority)?.title||'—'}</dd>
    <dt>نوع مسئولیت</dt><dd>{projectResponsibilityTypes.find(x=>x.id===chosenCase.research_project.responsibility_type)?.title||'—'}</dd>
    <dt>تأییدکننده</dt><dd>{projectApproverTypes.find(x=>x.id===chosenCase.research_project.approver_type)?.title||'—'}</dd>
   </dl></section>}
  </div>
  {error&&<p className="error-banner" role="alert">{error}</p>}
  <div className={styles.summaryActions}>
   <button type="button" className="primary" onClick={()=>void openCase(chosenCase.id)}>ورود به پرونده کامل <ArrowLeft size={17}/></button>
   {data.user.can_archive&&!chosenCase.archived&&<ArchiveListAction compact rows={[chosenCase]} archive={archiveProject} after={async()=>{await refresh();setSummaryId('')}}/>}
   {data.user.can_archive&&chosenCase.archived&&<details><summary>بازیابی</summary><Form button="بازیابی پرونده" send={(b:any)=>send({...b,action:'case_restore',id:chosenCase.id,revision:chosenCase.revision})}><Field name="reason" label="علت بازگردانی" minLength={5} required/></Form></details>}

  </div>
 </Modal>}
 {modal?.kind==='case'&&selected&&<CaseDetail data={data} selected={selected} send={send} openCase={openCase} close={()=>{setModal(null);setSelected(null);setCaseDetailTab(0)}} setModal={setModal} refresh={refresh} initialTab={caseDetailTab} onTabChange={setCaseDetailTab}/>}
 {modal?.kind==='service'&&<Modal title={modal.service.title} close={()=>setModal(null)}>{Object.entries({code:'کد خدمت',description:'شرح مرجع',method:'روش اجرا',sample_type:'نمونه موردنیاز',requirements:'الزامات',output:'خروجی',source:'مرجع مصوب',version:'نسخه مرجع'}).map(([k,label])=><p key={k}><b>{label}: </b>{modal.service[k]}</p>)}{modal.service.metadata_missing?.length>0&&<p className={styles.notice}>مرجع تعرفه موجود این مشخصات علمی را ندارد؛ تکمیل آن نیازمند سند مصوب مسئول علمی است. اطلاعاتی حدس زده نشده است.</p>}<button className="primary" onClick={()=>setModal({kind:'ticket-new',type:'inquiry',service:modal.service})}>درخواست بررسی تخصصی</button><h3>سابقه بررسی همین خدمت</h3>{data.tickets.filter((t:any)=>t.service_id===modal.service.tariff_id).map((t:any)=><p key={t.id}><button className="secondary" onClick={()=>setModal({kind:'ticket',id:t.id})}>{t.title}</button> · {ticketState[t.status]}</p>)}</Modal>}
 {modal?.kind==='job'&&<Modal title="جزئیات سفارش کار" close={closeNested}>{(()=>{const j=data.jobs.find((j:any)=>j.id===modal.id);return <>{j.project_id&&<a className="secondary" href={'/laboratories?id='+encodeURIComponent(j.project_id)}>بازگشت به پرونده مادر</a>}<p>پرونده {j.project_id||'هنوز متصل نشده'} · فاکتور {j.reference} · {j.client} · {j.assignee}</p><h3>{j.service}</h3><p>{j.instructions}</p><Table heads={['کد خدمت','خدمت','تعداد','واحد','توضیحات علمی']} rows={(j.services.length?j.services:[{description:j.service,quantity:j.quantity,unit:'واحد در شرح سفارش'}]).map((s:any)=>[s.tariff_id?.split(':').at(-1)||'—',s.description,s.quantity,s.unit,s.notes||'—'])}/><p>وضعیت {jobLabel(j)} · پیشرفت {fa(j.progress)}٪ · موعد {day(j.due)} · {j.progress_notes}</p><JobAcceptance job={j} user={data.user} memberName={memberName} refresh={refresh}/>{j.can_execute&&<><Form title="ثبت پیشرفت" disabled={!j.readiness?.accepted_current||!j.readiness?.has_execution_permit} send={async(b:any)=>{const r=await fetch('/api/laboratories',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...b,action:'progress',job_id:j.id,revision:j.revision,work_version:j.work_version,progress:Number(b.progress)})}),d:any=await r.json();if(!r.ok)throw Error(d.error);await refresh()}}><Field label="پیشرفت" name="progress" type="number" min={0} max={100} required/><Select label="وضعیت اجرا" name="status" required options={[{id:'doing',title:'در حال اجرا'},{id:'paused',title:'متوقف / نیازمند بررسی'},{id:'ready',title:'گزارش آماده'}]}/><Area label="توضیحات مجری" name="progress_notes" required/></Form></>}<div className={styles.actions}><button className="secondary" onClick={()=>{chooseTab(4);setModal(null);setQ(j.reference);setSampleJob(j.id)}}>مشاهده نمونه‌ها</button><button className="secondary" onClick={()=>setModal({kind:'dataset',id:j.id})}>ثبت داده و نتیجه</button><button className="secondary" onClick={()=>setModal({kind:'ticket-new',type:'ticket',job:j})}>ایجاد تیکت مرتبط</button></div></>})()}</Modal>}
 {modal?.kind==='sample'&&<SampleDetail item={data.inventory.find((i:any)=>i.id===modal.id)} data={data} close={closeNested} send={send}/>}
 {modal?.kind==='dataset'&&<DatasetEditor key={modal.id+String(modal.assetSection||'')} assetSection={modal.assetSection} job={data.jobs.find((j:any)=>j.id===modal.id)} data={data} close={closeNested} send={send}/>}
 {modal?.kind==='case-internal'&&<CaseInternalConversation id={modal.id} close={closeNested}/>}
 {modal?.kind==='ticket-new'&&<TicketComposer data={data} modal={modal} domain={domain} send={send} done={(id:string)=>setModal({kind:'ticket',id})} close={closeNested}/>}
 {modal?.kind==='ticket'&&<TicketConversation data={data} id={modal.id} send={send} refresh={refresh} close={closeNested}/>}
 </main>;
}
function compactCaseTitle(record:any){
 const generated=['مطالعات آزمایشگاهی',record.customer?.name,record.invoice_number||record.draft_form?.invoice_number].filter(Boolean).join(' — ');
 return record.title===generated?'مطالعات آزمایشگاهی':record.title;
}
function caseInventoryStatus(items:any[]){
 if(items.some(i=>Object.values(i.pending||{}).some(value=>Number(value)>0)||Object.values(i.issues||{}).some(Boolean)||Number(i.stock?.quarantine)>0))return 'pending';
 return items.some(i=>i.total>0||Object.values(i.stock||{}).some(value=>Number(value)>0))?'stock':'unregistered';
}
const sampleStatusLabels:Record<string,string>={unregistered:'ارسال نشده',pending:'ناقص',stock:'نمونه دریافت‌شده'};
const caseTabDefinitions=[
 ['اطلاعات پرونده',FileText],['فاکتور خدمات',ClipboardList],['فرم‌های ثبت نمونه',ClipboardList],
 ['گردش و نگهداری نمونه',Package],['امور مالی پرونده',Wallet],
 ['مستندات و نتایج',FolderArchive],['ارتباطات پرونده',MessagesSquare],
] as const;
function compactExecutionStatus(status:string){
 return /دریافت نمونه|دریافت اقلام|منتظر نمونه/.test(status)?'منتظر نمونه':status;
}
function CaseDetail({data,selected,send,openCase,close,setModal,refresh,initialTab=0,onTabChange}:any){const p=selected.selected,c=data.cases.find((c:any)=>c.id===p.id),tab=initialTab,setTab=onTabChange,jobs=data.jobs.filter((j:any)=>j.project_id===p.id),items=data.inventory.filter((i:any)=>i.project_id===p.id),records=data.records.filter((r:any)=>jobs.some((j:any)=>j.id===r.job_id));if(!c)return <Modal title="پرونده" close={close}><p>پرونده در دسترس نیست؛ فهرست را بازخوانی کنید.</p></Modal>;const act=(b:any)=>send({key:crypto.randomUUID(),...b,id:p.id,revision:b.revision??p.revision}).then(async(result:any)=>{const latest=await openCase(p.id);return {...result,caseRevision:latest?.revision}});const contact=c.customer||{};
 async function sendMother(body:any){
  const response=await fetch('/api/lab-operations?view=mother',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,id:p.id,revision:p.revision})});
  const result:any=await response.json();
  if(!response.ok)throw Error(result.error||'پیوست ذخیره نشد.');
  await refresh();await openCase(p.id);
  return result;
 }

 const person=[caseHonorific(contact.honorific)||({female:'سرکار خانم',male:'جناب آقای'} as Record<string,string>)[contact.gender],contact.name].filter(Boolean).join(' ')||'پیش‌نویس بدون محقق';
 return <Modal caseView title={c.code+' · '+person} close={close}>
 <nav className={styles.caseTabs} aria-label="بخش‌های پرونده مادر">{caseTabDefinitions.map(([t,Icon],n)=><button type="button" key={t} aria-pressed={tab===n} onClick={()=>setTab(n)}><Icon size={16}/> {t}</button>)}</nav>{c.archived&&<p className={styles.notice}>پرونده بایگانی است؛ سوابق و مدارک حذف نشده‌اند. {c.archived.reason}</p>}
 {tab===0&&<section className={styles.caseModule}><h3>اطلاعات پرونده</h3>
 <dl className={styles.caseInfo}>{[
  ['عنوان پروژه',compactCaseTitle(c)],['شماره فاکتور',c.invoice_number],['وضعیت اجرا',compactExecutionStatus(c.status)],['زمان ثبت',time(c.created_at)],
  ['تلفن',!data.user.laboratory&&contact.phone],['ایمیل',!data.user.laboratory&&contact.email],['سازمان',!data.user.laboratory&&contact.organization],
  ['آزمایشگاه‌ها',c.domains.map((id:string)=>data.domains.find((d:any)=>d.id===id)?.title).filter(Boolean).join('، ')],
 ].filter(([,value])=>value).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
{data.user.manager&&!data.user.laboratory&&<details className={styles.caseInline}>
  <summary>اتصال پرونده به پنل پژوهشگر</summary>
  {p.researcher_portal?<><p>دسترسی برای <bdi>{p.researcher_portal.email}</bdi> ثبت شده است. پرونده پس از ورود با همین ایمیل دیده می‌شود.</p>
   <Form button="لغو اتصال" send={(body:any)=>{
    if(window.confirm('دسترسی این حساب به پرونده لغو شود؟'))return sendMother({...body,action:'mother_researcher_access_clear'});
   }}/></>:!c.archived&&<Form button="ثبت اتصال پرونده" send={(body:any)=>sendMother({...body,action:'mother_researcher_access_reserve'})}>
   <p>اتصال همین حالا ثبت می‌شود. پژوهشگر با حساب موجود یا پس از ثبت‌نام و تأیید این ایمیل، پرونده را در پنلش می‌بیند.</p>
   <Field label="ایمیل ورود پژوهشگر" name="email" type="email" value={contact.email||''} required/>
   <label><input type="checkbox" name="confirmed" required/> تأیید می‌کنم این ایمیل متعلق به صاحب پرونده است.</label>
  </Form>}
 </details>}{data.user.manager&&!data.user.laboratory&&<ResearcherLoginHistory key={p.id+':'+p.revision} projectId={p.id}/>}<dl className={styles.caseInfo}>{[
 ['نوع پروژه',projectKinds.find(x=>x.id===c.research_project?.project_kind)?.title],
 ['اولویت',projectPriorities.find(x=>x.id===c.research_project?.priority)?.title],
 ['تأییدکننده نهایی',projectApproverTypes.find(x=>x.id===c.research_project?.approver_type)?.title],
 ['مسئول منتخب',c.research_project?.responsibility_person&&responsibilityForAccount(c.research_project.responsibility_person,data.members)],
 ['وضعیت برنامه‌ریزی',projectExecutionStatuses.find(x=>x.id===c.research_project?.execution_status)?.title],
 ['علت عدم شروع یا توقف',projectBlockerReasons.find(x=>x.id===c.research_project?.blocker_reason)?.title],
 ['تاریخ شروع',day(c.research_project?.project_start)],['موعد اجرای پروژه',day(c.research_project?.project_due)],
 ['شرح پروژه',c.description],['توضیحات تکمیلی',c.draft_form?.notes||c.notes]
 ].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value||'—'}</dd></div>)}</dl>{!c.archived&&p.can_edit&&['draft','changes'].includes(c.review_state)?<details><summary>ویرایش اطلاعات پرونده</summary><CaseCreate data={data} send={send} done={openCase} draft={{...c,revision:p.revision,draft_form:c.draft_form||{invoice_number:c.invoice_number,customer_name:c.customer.name,customer_honorific:c.customer.honorific,customer_phone:c.customer.phone,customer_email:c.customer.email,organization:c.customer.organization,title:c.title,description:c.description,assignments:c.assignments}}}/></details>:<>{!c.management_approved&&!c.archived&&data.user.manager&&<Form title="درخواست اصلاح یا رد مستند" button="ثبت درخواست" send={(b:any)=>act({...b,action:'case_review'})}><Select label="تصمیم" name="decision" required options={[{id:'changes',title:'بازگرداندن برای اصلاح'},{id:'reject',title:'رد با ثبت دلیل'}]}/><Field label="دلیل درخواست" name="reason" required minLength={5} maxLength={4000}/></Form>}{p.can_edit&&!c.archived&&!data.user.laboratory&&!['draft','changes'].includes(c.review_state)&&<details><summary>ویرایش اطلاعات مدیریتی پرونده موجود</summary><p className="hint">این فیلدها برنامه مدیریتی را ثبت می‌کنند و وضعیت واقعی آزمایشگاه یا مجوز اجرا را تغییر نمی‌دهند. تغییرات در تاریخچه پرونده ثبت می‌شود.</p><Form title="اطلاعات مدیریت پروژه" button="ذخیره اطلاعات مدیریتی" send={(b:any)=>act({...b,action:'case_project_metadata_update'})}><Select label="نوع پروژه" name="project_kind" blank={false} defaultValue={c.research_project?.project_kind||'research'} options={projectKinds}/><Select label="اولویت" name="priority" blank={false} defaultValue={c.research_project?.priority||'normal'} options={projectPriorities}/><Select label="نوع مسئولیت" name="responsibility_type" defaultValue={c.research_project?.responsibility_type||''} options={selectableProjectResponsibilities}/><Select label="فرد مسئول" name="responsibility_person" defaultValue={c.research_project?.responsibility_person||''} options={data.members.filter(memberResponsibility).map((m:any)=>({id:m.id,title:memberResponsibility(m)!}))}/><Select label="نوع تأییدکننده پیشنهادی" name="approver_type" defaultValue={c.research_project?.approver_type||''} options={projectApproverTypes}/><Select label="وضعیت برنامه‌ریزی (مستقل از اجرای واقعی)" name="execution_status" blank={false} defaultValue={c.research_project?.execution_status||'pending_management'} options={projectExecutionStatuses}/><Select label="دلیل مانع" name="blocker_reason" blank={false} defaultValue={c.research_project?.blocker_reason||'none'} options={projectBlockerReasons}/><CaseProjectDates start={c.research_project?.project_start} due={c.research_project?.project_due}/></Form></details>}{p.can_edit&&!c.archived&&<details><summary>ویرایش عنوان خطاب و توضیحات</summary><Form button="ذخیره تغییرات" send={(b:any)=>act({...b,action:'case_update'})}><Select label="عنوان خطاب (اختیاری)" name="customer_honorific" options={caseHonorifics} defaultValue={caseHonorific(contact.honorific)}/><Area label="شرح پروژه" name="description" value={c.description}/><Area label="توضیحات تکمیلی" name="notes" value={c.notes}/></Form></details>}</>}<p className="hint">اقدام بعدی: {c.can_approve?'بررسی مدیریت و ارجاع':c.status==='پیش‌نویس'?'تکمیل مشخصات و خدمات':!items.length?'ثبت اعلام و دریافت واقعی نمونه از پذیرش':'پیگیری سفارش‌های همین پرونده'}</p></section>}
{tab===1&&<CaseServiceInvoice key={p.id} data={data} project={p} record={c} jobs={jobs} act={act} sendMother={sendMother}
  openJob={(id:string)=>setModal({kind:'job',id})} refresh={()=>openCase(p.id)}/>}
  {tab===2&&<section className={styles.caseModule}><h3>فرم‌های ثبت نمونه</h3>
  {!data.user.laboratory&&<ResearcherSampleFormFrame projectId={p.id} caseCode={c.code}/>}
 </section>}
 {tab===3&&<CaseSampleBoundary key={p.id}><CaseSampleBoard project={p} record={c} items={items} data={data} resources={selected.resources} send={act} sendMother={sendMother}/></CaseSampleBoundary>}
 {tab===4&&<section className={styles.caseModule}><h3>امور مالی پرونده | فاکتور {c.invoice_number||'—'}</h3>{data.user.laboratory?<p>اطلاعات مالی برای حساب آزمایشگاه قابل دسترسی نیست.</p>:<CaseFinance project={p} resources={selected.resources} send={sendMother} refresh={()=>openCase(p.id)}/>}</section>}
 {tab===5&&<CaseResults project={p} record={c} jobs={jobs} records={records} data={data} act={act}
  sendMother={sendMother} openDataset={(id:string,assetSection?:string)=>setModal({kind:'dataset',id,assetSection})} refresh={()=>openCase(p.id)}/>}
{tab===6&&<CaseCommunications projectId={p.id} code={c.code} invoice={c.invoice_number} contact={contact}
 openInternal={(id:string)=>setModal({kind:data.user.laboratory?'ticket':'case-internal',id})}/>}
</Modal>}
const rialDigits=(value:string)=>value.replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)-(d>='۰'?1776:1632))).replace(/[٬,\s]/g,'');
function RialInput({label,value,change}:{label:string;value:string;change:(value:string)=>void}){
 return <input aria-label={label} dir="ltr" inputMode="numeric"
  value={value.replace(/\B(?=(\d{3})+(?!\d))/g,'٬')}
  onChange={event=>{const digits=rialDigits(event.target.value);if(/^\d{0,15}$/.test(digits))change(digits)}}/>;
}
function CaseServiceInvoice({data,project,record,jobs,act,sendMother,openJob,refresh}:any){
 const editable=project.can_edit&&!record.archived&&!record.management_approved&&!['rejected','reject'].includes(record.review_state)&&!data.user.laboratory;
 const draft=['draft','changes'].includes(record.review_state);
 const form=record.draft_form||{};
 const [assignments,setAssignments]=useState<any[]>(form.assignments||record.assignments||[]);
 const [invoice,setInvoice]=useState<any>(null),[imported,setImported]=useState<any>(null);
 const [suggestions,setSuggestions]=useState<any[]>([]),[unmatched,setUnmatched]=useState<string[]>([]),[orderUnmatched,setOrderUnmatched]=useState<string[]>([]);
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [overrides,setOverrides]=useState<Record<string,string>>({});
 const [priceLine,setPriceLine]=useState(''),[priceValue,setPriceValue]=useState(''),[priceQuantity,setPriceQuantity]=useState(''),[tax,setTax]=useState('0');
 const number=record.invoice_number||form.invoice_number||'';
 const catalog=new Map<string,any>(data.services.map((service:any)=>[service.tariff_id,service]));
 const request=async(key:string,value:string,signal?:AbortSignal)=>{
  const response=await fetch('/api/laboratory-center?'+new URLSearchParams({[key]:value}),{cache:'no-store',signal});
  const result:any=await response.json();if(!response.ok)throw Error(result.error);return result;
 };
 const merge=(incoming:any[])=>setAssignments(previous=>{
  const next=previous.map(a=>({...a,services:[...a.services]}));
  for(const entry of incoming){
   let group=next.find(item=>item.domain===entry.domain);
   if(!group){group={...entry,services:[]};next.push(group);}
   for(const service of entry.services)if(!group.services.some((s:any)=>s.tariff_id===service.tariff_id))group.services.push(service);
  }
  return next;
 });
 const matchOrder=(rows:any[])=>{
  const pending:string[]=[],entries:any[]=[];
  for(const row of rows){
   const name=String(row.name||'').trim().toLowerCase();
   const matches=data.services.filter((s:any)=>[s.code,s.title,s.english_title].some(v=>v&&String(v).trim().toLowerCase()===name));
   const service=matches.length===1?matches[0]:null;
   const quantity=Number(row.quantity);
   if(!service||!Number.isSafeInteger(quantity)||quantity<1||quantity>100000||row.unit!==service.unit){pending.push(row.name);continue;}
   entries.push({domain:service.domain,laboratory_id:'',instructions:'',due:'',services:[{
    tariff_id:service.tariff_id,description:service.title,unit:service.unit,quantity,notes:row.notes||''
   }]});
  }
  merge(entries);setOrderUnmatched(pending);
 };
 useEffect(()=>{
  if(data.user.laboratory)return;
  const controller=new AbortController();
  if(data.user.can_filter_finance&&number)void request('linked_case_invoice',record.id,controller.signal).then(setInvoice)
   .catch(e=>{if(e.name!=='AbortError')setError(e.message)});
  if(editable&&record.operation_ids?.length)void request('case_researcher_orders',record.id,controller.signal).then(matchOrder)
   .catch(e=>{if(e.name!=='AbortError')setError(e.message)});
  return ()=>controller.abort();
 },[record.id]);
 const run=async(action:()=>Promise<unknown>)=>{if(busy)return;setBusy(true);setError('');try{await action()}catch(e:any){setError(e.message)}finally{setBusy(false)}};
 const eligibleLabs=(domain:any)=>data.resources.laboratories.filter((l:any)=>l.status==='active'&&domain.areas.some((area:string)=>l.areas.includes(area)));
 const update=(domain:string,delta:any)=>setAssignments(current=>current.map(a=>a.domain===domain?{...a,...delta}:a));
 const write=(finalize:boolean)=>run(async()=>{
  if(mayPrice&&!totalReady)throw Error('برای ثبت مبلغ نهایی، تعرفه یا مبلغ معتبر تمام ردیف‌ها لازم است.');
  const due=record.research_project?.project_due||form.project_due||'';
  const lines=assignments.map(a=>{const domain=data.domains.find((x:any)=>x.id===a.domain),labs=eligibleLabs(domain);
   return {...a,laboratory_id:a.laboratory_id||(labs.length===1?labs[0].id:''),due:due||a.due||''};
  });
  if(finalize&&!due)throw Error('موعد پروژه را در اطلاعات پرونده ثبت کنید.');
  const saved=await act({...((finalize&&draft)?{...form,invoice_number:number}:{}),assignments:lines,action:finalize&&draft?'case_finalize':'case_services_save'});
  if(mayPrice){
   if(saved.caseRevision==null)throw Error('سفارش ثبت شد؛ برای ثبت مبلغ مالی، پرونده را بازخوانی کنید.');
   await act({action:'case_invoice_draft',revision:saved.caseRevision,tax_bps:Number(tax),prices:pricedRows.map(({group,service,index})=>priceOf(group,service,index))});
   setInvoice(await request('linked_case_invoice',record.id));
  }

 });
 const readPdf=async(source:Blob|(()=>Promise<Blob>))=>{
  const file=typeof source==='function'?await source():source;
  setSuggestions([]);setUnmatched([]);
  const {rows,unmatched}=await readCaseInvoicePdf(file,data.services);
  merge(rows.filter(row=>row.quantity).map(({ref,quantity})=>({
   domain:ref.domain,laboratory_id:'',instructions:'',due:'',services:[{tariff_id:ref.tariff_id,description:ref.title,unit:ref.unit,quantity:Number(quantity),notes:''}]
  })));
  setSuggestions(rows.filter(row=>!row.quantity));setUnmatched(unmatched);

 };
 const heads=['ردیف','کد خدمت','شرح خدمات','توضیحات','تعداد','واحد','مبلغ واحد (ریال)','مبلغ کل (ریال)','عملیات'];
 const money=(value:number|null|undefined)=>value==null?'—':fa(value);
 const actualGroups=[...data.domains.map((d:any)=>({id:d.id,title:d.title})),{id:'',title:'ردیف‌های نیازمند تطبیق با آزمایشگاه'}]
  .map(g=>({...g,lines:(invoice?.lines||[]).filter((l:any)=>l.domain===g.id)})).filter(g=>g.lines.length);
 const pricedRows=assignments.flatMap(a=>a.services.map((service:any,index:number)=>({group:a,service,index})));
 function suggestedAmount(service:any){
  const exact=data.service_rates?.[service.tariff_id];
  if(exact!=null)return {value:exact,estimate:false};
  return {value:null,estimate:false};
 }
 const rowKey=(group:any,service:any,index:number)=>group.domain+':'+(service.tariff_id||index);
 const priceOf=(group:any,service:any,index:number)=>{
  const entered=overrides[rowKey(group,service,index)];
  return entered===undefined?suggestedAmount(service).value:entered===''?null:Number(entered);
 };
 const previewTotals=pricedRows.map(({group,service,index})=>{
  const price=priceOf(group,service,index);
  return price==null||!Number.isSafeInteger(price*service.quantity)||service.quantity<=0?null:price*service.quantity;
 });
 const partialTotal=previewTotals.reduce<number>((sum,value)=>sum+(value??0),0);
 const totalReady=previewTotals.length>0&&previewTotals.every(value=>value!==null)&&Number.isSafeInteger(partialTotal);
 const taxPreview=tax===''?null:Math.round((partialTotal/10)*Number(tax)/10000)*10;
 const mayPrice=data.user.manager&&data.user.can_filter_finance&&!project.invoice_id&&!record.archived&&record.record_status!=='done';
 return <section className={styles.caseModule}>
  <h3>فاکتور خدمات {number&&<bdi>{number}</bdi>}</h3>
  {data.user.can_filter_finance&&<a className="button secondary" href={'/finance/pricing?case='+encodeURIComponent(record.id)}>برآورد مالی و پیش‌فاکتور این پرونده</a>}
  {!data.user.laboratory&&<CaseResultAttachment project={project} invoice title="PDF فاکتور پژوهشگر" refresh={refresh} afterUpload={editable?(file:File)=>run(()=>readPdf(file)):undefined}/>}
  {!!(suggestions.length||unmatched.length)&&<p role="status" className={styles.notice}>ردیف‌های نیازمند بازبینی PDF در بخش «افزودن خدمات» قرار گرفتند.</p>}
  {editable&&<details className={styles.invoicePicker}><summary>+ افزودن خدمات</summary>
   <div className={styles.actions}>{data.user.can_filter_finance&&<button type="button" className="secondary" disabled={busy||!number} onClick={()=>void run(async()=>setImported(await request('case_invoice',number)))}>خواندن ردیف‌های فاکتور مرجع</button>}
    {record.operation_ids?.length>0&&<button type="button" className="secondary" disabled={busy} onClick={()=>void run(async()=>matchOrder(await request('case_researcher_orders',record.id)))}>خواندن سفارش‌های ثبتی محقق</button>}
    <label>استخراج ردیف‌ها از PDF<input type="file" accept=".pdf,application/pdf" disabled={busy} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void run(()=>readPdf(file))}}/></label>
    {(project.documents||[]).filter((file:any)=>file.kind==='invoice'&&file.can_download).map((file:any)=><button key={file.id}
     type="button" className="secondary" disabled={busy} onClick={()=>void run(()=>readPdf(async()=>{
      const response=await fetch('/api/lab-operations?view=mother&file='+encodeURIComponent(file.id),{cache:'no-store'});
      if(!response.ok)throw Error('خواندن PDF پیوست‌شده ممکن نشد.');
      return response.blob();
     }))}>استخراج از {file.file_name}</button>)}
   </div>
   {imported&&<div><p>{fa(imported.lineCount)} ردیف فاکتور {imported.number}</p><button className="secondary" type="button" onClick={()=>merge(imported.assignments)}>افزودن ردیف‌های منطبق</button>
    {!project.invoice_id&&<button className="secondary" type="button" disabled={busy} onClick={()=>void run(()=>sendMother({action:'mother_link_invoice',invoice_id:imported.id,key:crypto.randomUUID()}))}>اتصال سند موجود به پرونده</button>}
    {!!imported.unmatched.length&&<ul>{imported.unmatched.map((l:any)=><li key={l.row}>بازبینی ردیف {fa(l.row)} · {l.description}</li>)}</ul>}</div>}
   {suggestions.length>0&&<div><p>کدهای منطبق از PDF. تعداد را با اصل سند تطبیق دهید.</p>
    {suggestions.map((s,i)=><label key={s.ref.tariff_id}>{s.ref.code} · {s.ref.title}<small>{s.text}</small>
     <input aria-label={'تعداد '+s.ref.code} type="number" min={1} max={100000} value={s.quantity}
      onChange={e=>setSuggestions(current=>current.map((x,j)=>j===i?{...x,quantity:e.target.value}:x))}/></label>)}
    <button className="secondary" type="button" disabled={!suggestions.some(s=>Number.isSafeInteger(Number(s.quantity))&&Number(s.quantity)>0&&Number(s.quantity)<=100000)}
     onClick={()=>{merge(suggestions.filter(s=>Number.isSafeInteger(Number(s.quantity))&&Number(s.quantity)>0&&Number(s.quantity)<=100000).map(({ref,quantity})=>({
      domain:ref.domain,laboratory_id:'',instructions:'',due:'',services:[{tariff_id:ref.tariff_id,description:ref.title,unit:ref.unit,quantity:Number(quantity),notes:''}]
     })));setSuggestions(current=>current.filter(s=>!Number.isSafeInteger(Number(s.quantity))||Number(s.quantity)<1||Number(s.quantity)>100000));}}>افزودن ردیف‌های بازبینی‌شده</button></div>}
   {!!unmatched.length&&<details><summary>متن PDF برای بازبینی و تطبیق دستی</summary><ul>{unmatched.map((line,i)=><li key={i}>{line}</li>)}</ul></details>}
   {!!orderUnmatched.length&&<details open><summary>موارد سفارش پژوهشگر نیازمند تطبیق دستی</summary><ul>{orderUnmatched.map((line,i)=><li key={i}>{line}</li>)}</ul></details>}
   <div className="lab-domain-choices">{data.domains.map((domain:any)=><label key={domain.id}>
    <input type="checkbox" checked={assignments.some(a=>a.domain===domain.id)} onChange={e=>{
     if(e.target.checked)setAssignments(current=>[...current,{domain:domain.id,laboratory_id:'',instructions:'',due:'',services:[]}]);
     else setAssignments(current=>current.filter(a=>a.domain!==domain.id));
    }}/>{domain.title}</label>)}</div>
   {assignments.map(a=>{const domain=data.domains.find((d:any)=>d.id===a.domain);return domain&&<ServiceSelector key={a.domain}
    collapsed showSelected={false} catalog={data.services.filter((service:any)=>service.domain===a.domain)} value={a.services}
    change={(services:any[])=>update(a.domain,{services})}/>;})}
  </details>}
  {assignments.map(a=>{
   const domain=data.domains.find((d:any)=>d.id===a.domain);if(!domain)return null;
   const labs=eligibleLabs(domain);
   const prices=a.services.map((s:any,i:number)=>{const amount=priceOf(a,s,i);return amount==null?null:amount*s.quantity});
   return <section className={styles.invoiceLab} key={a.domain}><h4>{domain.title}</h4>
    {editable?<div className={styles.grid}><Select label="مجری مجاز آزمایشگاه" options={labs.map((l:any)=>({id:l.id,title:l.name}))}
     value={a.laboratory_id||(labs.length===1?labs[0].id:'')} onChange={(e:any)=>update(a.domain,{laboratory_id:e.target.value})}/>
     <label>شرح تکمیلی اجرا<textarea rows={2} value={a.instructions||''} onChange={e=>update(a.domain,{instructions:e.target.value})}/></label></div>:
     <p>مجری {data.resources.laboratories.find((l:any)=>l.id===a.laboratory_id)?.name||'—'} · موعد {day(a.due)}</p>}
    <Table heads={heads} rows={a.services.map((s:any,i:number)=>{
     const change=(delta:any)=>update(a.domain,{services:a.services.map((line:any,j:number)=>i===j?{...line,...delta}:line)});
     return [fa(i+1),<bdi>{catalog.get(s.tariff_id)?.code||s.tariff_id||'—'}</bdi>,s.description,
      editable?<input aria-label={'توضیحات '+s.description} value={s.notes||''} onChange={e=>change({notes:e.target.value})}/>:s.notes,
      editable?<input aria-label={'تعداد '+s.description} type="number" min={1} max={100000} value={s.quantity} onChange={e=>change({quantity:Number(e.target.value)})}/>:fa(s.quantity),
      s.unit,mayPrice?<div><RialInput label={'مبلغ واحد ریالی '+s.description} value={overrides[rowKey(a,s,i)]??String(suggestedAmount(s).value??'')}
       change={value=>setOverrides(current=>({...current,[rowKey(a,s,i)]:value}))}/>
       {priceOf(a,s,i)===null&&<small>تعرفه معتبر موجود نیست؛ مبلغ را بررسی کنید.</small>}</div>:money(priceOf(a,s,i)),money(prices[i]),
      editable?<button type="button" className="secondary" onClick={()=>update(a.domain,{services:a.services.filter((_:any,j:number)=>i!==j)})}>حذف از انتخاب</button>:'—'];
    })}/>
    {prices.length>0&&prices.every((value:any)=>value!==null)&&<p>جمع برآورد خدمات آزمایشگاه: {fa(prices.reduce((a:number,b:any)=>a+b,0))} ریال</p>}
   </section>;
  })}
  {editable&&assignments.length>0&&<button type="button" className="primary" disabled={busy} onClick={()=>void write(draft)}>تأیید سفارش</button>}
  {record.can_approve&&data.user.manager&&!record.archived&&<button type="button" className="secondary" disabled={busy} onClick={()=>void run(()=>act({action:'case_approve',key:crypto.randomUUID()}))}>تأیید مدیریت</button>}
  {invoice?<section className={styles.invoiceLab}><h4>سند مالی متصل · {invoice.number}</h4>
   {actualGroups.map(g=><section key={g.id}><h5>{g.title}</h5>
    <Table heads={heads} rows={g.lines.map((line:any,i:number)=>[fa(i+1),line.code||'—',line.description,line.notes,priceLine===line.id?<input aria-label="تعداد ردیف سند" type="number" min={1} max={100000} value={priceQuantity} onChange={e=>setPriceQuantity(e.target.value)}/>:fa(line.quantity),line.unit,
     priceLine===line.id?<RialInput label="مبلغ واحد ریالی" value={priceValue} change={setPriceValue}/>:fa(line.price),
     (priceLine===line.id?fa(Number(priceValue)*Number(priceQuantity)*line.repeats):fa(line.price*line.quantity)),data.user.manager&&invoice.editablePrice&&!record.archived&&record.record_status!=='done'&&(priceLine===line.id?<button className="secondary" type="button" disabled={busy}
     onClick={()=>void run(async()=>{if(priceValue==='')throw Error('مبلغ را وارد کنید.');await act({action:'case_invoice_price',key:crypto.randomUUID(),invoice_revision:invoice.revision,line_id:line.id,price:Number(priceValue),quantity:Number(priceQuantity)});setInvoice(await request('linked_case_invoice',record.id));setPriceLine('');})}>ذخیره ردیف</button>:
     <button className="secondary" type="button" onClick={()=>{setPriceLine(line.id);setPriceValue(String(line.price));setPriceQuantity(String(line.units))}}>ویرایش ردیف</button>)])}/>
    <p>جمع ردیف‌های آزمایشگاه: {fa(g.lines.reduce((sum:number,line:any)=>sum+line.price*line.quantity,0))} ریال</p>
   </section>)}
   {data.user.manager&&invoice.editablePrice&&!record.archived&&record.record_status!=='done'&&<label>شمول ارزش افزوده
    <select value={String(invoice.totals.taxBps)} disabled={busy} onChange={event=>{
     const value=Number(event.target.value);
     void run(async()=>{await act({action:'case_invoice_tax',invoice_revision:invoice.revision,tax_bps:value});setInvoice(await request('linked_case_invoice',record.id));});
    }}><option value="0">بدون مالیات</option><option value="1000">مشمول ۱۰٪</option>
     {![0,1000].includes(invoice.totals.taxBps)&&<option value={invoice.totals.taxBps}>{fa(invoice.totals.taxBps/100)}٪</option>}
    </select></label>}
   <dl className={styles.caseBrief}><div><dt>جمع خدمات</dt><dd>{fa(invoice.totals.subtotal)} ریال</dd></div>
    {!!invoice.totals.discount&&<div><dt>تخفیف سند</dt><dd>{fa(invoice.totals.discount)} ریال</dd></div>}
    <div><dt>ارزش افزوده ({fa(invoice.totals.taxBps/100)}٪)</dt><dd>{fa(invoice.totals.tax)} ریال</dd></div>
    <div><dt>مبلغ نهایی فاکتور</dt><dd>{fa(invoice.totals.total)} ریال</dd></div></dl>
  </section>:mayPrice&&<section className={styles.invoiceLab}>
   <div className={styles.actions}><label>شمول ارزش افزوده<select value={tax} onChange={e=>setTax(e.target.value)}>
    <option value="">انتخاب کنید</option><option value="0">بدون مالیات</option><option value="1000">مشمول ۱۰٪</option>
   </select></label></div>
   <dl className={styles.caseBrief}><div><dt>{totalReady?'جمع خدمات':'جمع ردیف‌های دارای مبلغ'}</dt><dd>{fa(partialTotal)} ریال</dd></div>
    <div><dt>ارزش افزوده</dt><dd>{totalReady&&taxPreview!==null?fa(taxPreview)+' ریال':'—'}</dd></div>
    <div><dt>جمع نهایی با ارزش افزوده</dt><dd>{totalReady&&taxPreview!==null?fa(partialTotal+taxPreview)+' ریال':'—'}</dd></div></dl>
   {number&&pricedRows.length>0&&<button className="secondary" type="button" disabled={busy||!tax||!totalReady}
    onClick={()=>void run(async()=>{
     const saved=record.draft_form?.assignments||record.assignments||[];
     const signature=(rows:any[])=>JSON.stringify(rows.flatMap(a=>a.services.map((s:any)=>[a.domain,s.tariff_id||'',s.description,s.unit,s.quantity])));
     if(signature(saved)!==signature(assignments))throw Error('ابتدا تغییرات تعداد و خدمات را ذخیره کنید.');
     await act({action:'case_invoice_draft',tax_bps:Number(tax),prices:pricedRows.map(({group,service,index})=>priceOf(group,service,index))});
    })}>تهیه پیش‌نویس سند مالی</button>}
  </section>}
  {error&&<p className="error-banner" role="alert">{error}</p>}
  <Table heads={['سفارش','مجری','خدمت','وضعیت','موعد','اقدام']} rows={jobs.map((j:any)=>[j.work_code,j.laboratory_name,j.service,jobLabel(j),day(j.due),<button type="button" className="secondary" onClick={()=>openJob(j.id)}>مشاهده سفارش</button>])}/>
 </section>;
}
function JobAcceptance({job:j,user,memberName,refresh}:any){const [decision,setDecision]=useState('accepted'),blocked=j.readiness?.accept_blockers||[];return <section className="panel"><h3>پذیرش نسخه سفارش</h3><p>نسخه {fa(j.work_version)} · مسئول پیگیری: {memberName(j.assignee)} · مجری: {j.laboratory_name}</p><p>ثبت‌کننده اقدام: {user.name} ({user.email})؛ پذیرش، مسئول پیگیری سفارش را تغییر نمی‌دهد.</p>{j.readiness?.accepted_current?<p role="status">نسخه فعلی پذیرفته شده است · {memberName(j.accepted_by)} · {time(j.accepted_at)}</p>:<>{blocked.length>0&&<ul role="status">{blocked.map((v:string)=><li key={v}>{v}</li>)}</ul>}{j.can_execute&&j.quantity>0&&<Form button={decision==='accepted'?'پذیرش همین نسخه':'ثبت عدم پذیرش و دلیل'} disabled={decision==='accepted'&&blocked.length>0} send={async(b:any)=>{const r=await fetch('/api/laboratories',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...b,action:'job_accept',job_id:j.id,revision:j.revision,work_version:j.work_version,acceptance:decision})}),d:any=await r.json();if(!r.ok)throw Error(d.error);await refresh();}}><Select label="نتیجه بررسی نسخه" blank={false} value={decision} onChange={(e:any)=>setDecision(e.target.value)} options={[{id:'accepted',title:'پذیرش نسخه فعلی'},{id:'declined',title:'عدم پذیرش / درخواست اصلاح'}]}/><Area label="دلیل عدم پذیرش یا توضیحات" name="reason" required={decision==='declined'}/></Form>}</>}</section>}
function StorageForm({i,c,send,locations,name}:any){const [location,setLocation]=useState(locations[0]||'institute'),saved=i.storage_by_location?.[location]||{};const equipmentNames=['یخچال','فریزر'].flatMap(title=>Array.from({length:5},(_,index)=>title+' '+fa(index+1))).concat('کمد / قفسه','سایر');return <Form key={location+JSON.stringify(saved)} title="شرایط و محل نگهداری" send={(b:any)=>send({...b,action:'sample_storage',id:i.project_id,item_id:i.id,revision:c.revision})}><Select label="محل" name="location" blank={false} value={location} onChange={(e:any)=>setLocation(e.target.value)} required options={locations.map((id:string)=>({id,title:name(id)}))}/><Field label="محل دقیق نگهداری" name="storage" value={saved.storage||''} required/><Select label="گروه شرایط نگهداری" name="storage_mode" defaultValue={saved.mode||''} options={['دمای اتاق','یخچال، محدوده مناسب ثبت‌شده','فریزر منفی ۲۰ درجه','فریزر منفی ۸۰ درجه','شرایط اختصاصی','سایر شرایط مستند']}/><Field label="دمای واقعی، درجه سانتی‌گراد" name="temperature" value={saved.temperature||''} type="number" step="any"/><Field label="حداقل دمای مجاز پروتکل" name="temperature_min" value={saved.temperature_min||''} type="number" step="any"/><Field label="حداکثر دمای مجاز پروتکل" name="temperature_max" value={saved.temperature_max||''} type="number" step="any"/><Field label="ساختمان یا واحد" name="building" value={saved.positions?.building||''}/><Field label="یخچال، فریزر یا کمد" name="equipment" list={'lab-storage-options-'+i.id} value={saved.positions?.equipment||''}/><datalist id={'lab-storage-options-'+i.id}>{equipmentNames.map(title=><option key={title} value={title}/>)}</datalist><Field label="شماره فریزر" name="freezer" value={saved.positions?.freezer||''}/><Field label="قفسه" name="shelf" value={saved.positions?.shelf||''}/><Field label="جعبه" name="box" value={saved.positions?.box||''}/><Field label="موقعیت داخلی" name="position" value={saved.positions?.position||''}/><Area label="شرایط نگهداری و مرجع پروتکل" name="conditions" value={saved.conditions||''}/><p className={styles.wide}>انتخاب گروه دما، تأیید مناسب‌بودن آن نیست؛ شرایط از پروتکل معتبر همین نمونه خوانده شود.</p></Form>}
const handoverLabels:Record<string,string>={intake:'تحویل محقق به پذیرش',send:'ارسال برای تحویل داخلی',receive:'تحویل به آزمایشگاه',return_send:'ارسال عودت از آزمایشگاه',return_receive:'دریافت عودت در پذیرش',return_to_researcher:'عودت به محقق',consume:'مصرف',storage:'محل نگهداری',dispose:'امحای مستند'};
const handoverZone='Asia/Tehran';
const handoverDate=new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:handoverZone});
const handoverClock=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23',timeZone:handoverZone});
const handoverHistory=new Intl.DateTimeFormat('fa-IR',{dateStyle:'short',timeStyle:'medium',timeZone:handoverZone,hourCycle:'h23'});
function HandoverDateTime({disabled=false}:{disabled?:boolean}={}){
 const [now]=useState(()=>new Date());
 const [date,setDate]=useState(()=>handoverDate.format(now));
 return <>{disabled?<Field label="تاریخ تحویل" value={day(date)} disabled/>:<LabDate label="تاریخ تحویل" value={date} onChange={setDate} required/>}<input type="hidden" name="date" value={date}/><Field label="ساعت تحویل (تهران)" name="clock" type="time" step={1} value={handoverClock.format(now)} required disabled={disabled}/></>;
}
function caseHandoverTimestamp(date:string,clock:string){
 if(!validDay(date)||!/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(clock))throw new Error('تاریخ و ساعت تحویل را کامل کنید.');
 const [hours,minutes,seconds=0]=clock.split(':').map(Number);
 return new Date(midnightUTC(date)+1000*(hours*3600+minutes*60+seconds)).toISOString();
}
function SampleDetail({item:i,data,close,send}:any){const [tab,setTab]=useState(0);const c=data.cases.find((c:any)=>c.id===i.project_id),name=(id:string)=>id==='institute'?'پذیرش پژوهشکده':data.resources.laboratories.find((l:any)=>l.id===id)?.name||id,locations=data.user.laboratory?[data.user.laboratory_id]:['institute',...i.destinations];return <Modal title={'مدیریت نمونه — فاکتور '+i.invoice_number} close={close}><nav className={styles.tabs}>{['مشخصات نمونه','تحویل داخلی','نگهداری، مصرف و انتقال'].map((t,n)=><button key={t} className={tab===n?'primary':'secondary'} onClick={()=>setTab(n)}>{t}</button>)}</nav>{tab===0?<><p>پرونده {i.project_id} · شناسه {i.id}</p><p>{i.name} · {i.intake?.category} · {i.intake?.sample_type} · {i.total} {i.unit}</p><p>{i.intake?.supplier} · {i.intake?.preparation} · {i.intake?.transport}</p><p className={styles.notice}>تصمیم پذیرش اولیه و محموله در اینجا فقط خواندنی است.</p>{i.intake?.review_history?.map((h:any,n:number)=><p key={n}>{h.decision} · پذیرفته {h.accepted} از {h.received} · {h.name} · {h.at}</p>)}</>:<>{(data.user.can_coordinate||data.user.laboratory)&&<>{tab===2&&<StorageForm i={i} c={c} send={send} locations={locations} name={name}/>}<Form compact title={tab===1?'تحویل کامل، ناقص یا مغایرت داخلی':'مصرف و انتقال نمونه'} send={(b:any)=>send({...b,action:'sample_move',id:i.project_id,item_id:i.id,revision:c.revision,quantity:Number(b.quantity),destination:b.stage==='return_send'?'institute':b.destination,discrepancy:b.discrepancy==='yes'||['نامناسب','در انتظار تکمیل'].includes(b.delivery_status),at:caseHandoverTimestamp(b.date,b.clock)})}><Select label="نوع عملیات" name="stage" required options={tab===1?[{id:'send',title:'ارسال برای تحویل داخلی'},{id:'receive',title:'دریافت کامل یا ناقص'},{id:'return_send',title:'عودت آزمایشگاه به پذیرش'}]:[{id:'consume',title:'ثبت مصرف'},{id:'send',title:'انتقال به آزمایشگاه دیگر'}]}/><Select label="محل فعلی" name="location" required options={locations.map((id:string)=>({id,title:name(id)}))}/><Select label="مقصد انتقال" name="destination" options={data.resources.laboratories.filter((l:any)=>i.transfer_destinations.includes(l.id)).map((l:any)=>({id:l.id,title:l.name}))}/><Field label={'مقدار ('+i.unit+')'} name="quantity" type="number" min="0.001" step="0.001" required/><Field label="نام تحویل‌دهنده" name="from" required/><Field label="نام تحویل‌گیرنده" name="to" required/><HandoverDateTime/><Field label="شرایط و وضعیت ظاهری" name="condition" required/><Select label="وضعیت دریافت" name="delivery_status" options={['کامل','جزئی','نامناسب','در انتظار تکمیل']}/><Select label="مغایرت داخلی" name="discrepancy" required options={[{id:'no',title:'بدون مغایرت'},{id:'yes',title:'مغایرت / نیازمند بررسی'}]}/><Area label="توضیحات" name="notes"/></Form></>}{data.resources.can_intake&&!c.archived&&tab===1&&<Form title="دریافت عودت در پذیرش یا تحویل به محقق" send={(b:any)=>send({...b,action:'sample_move',id:i.project_id,item_id:i.id,revision:c.revision,location:'institute',quantity:Number(b.quantity),at:caseHandoverTimestamp(b.date,b.clock)})}>
 <Select label="مرحله عودت" name="stage" required options={[{id:'return_receive',title:'دریافت عودت آزمایشگاه در پذیرش'},{id:'return_to_researcher',title:'عودت به محقق'}]}/>
 <Field label="نام تحویل‌دهنده" name="from" required/><Field label="نام تحویل‌گیرنده" name="to" required/>
 <HandoverDateTime/><Field label={'مقدار ('+i.unit+')'} name="quantity" type="number" min="0.001" step="0.001" required/>
 <Field label="شرایط و وضعیت ظاهری" name="condition" required/><Area label="جزئیات و توضیحات" name="notes"/>
 </Form>}<Table heads={['محل','موجودی باقی‌مانده' ,'منتظر دریافت','محل نگهداری']} rows={locations.map((id:string)=>[name(id),i.stock?.[id]||0,i.pending?.[id]||0,i.storage_by_location?.[id]?.storage||'—'])}/>{Object.entries(i.storage_by_location||{}).map(([id,v]:any)=><p key={id}>{name(id)} · {v.mode} · {v.conditions} · دمای ثبت‌شده {v.temperature||'ثبت نشده'} · {Object.values(v.positions||{}).filter(Boolean).join(' / ')}</p>)}<p>برگه نمونه: <bdi>{i.sample_sheet_id||'—'}</bdi> · محموله: <bdi>{i.id}</bdi></p><h3>تاریخچه تمام تحویل‌ها</h3>{i.events.map((e:any,n:number)=><p key={n}>{time(e.at)} · {handoverLabels[e.stage]||e.stage} · {e.quantity} {i.unit} · {e.from} ← {e.to} · {e.condition} · {e.notes}</p>)}</>}</Modal>}
const resultSections=[
 ['raw','داده‌های خام'],['images','تصاویر و میکروگراف‌ها'],['spreadsheet','Excel / CSV'],['graphpad','GraphPad Prism'],
 ['analysis','تحلیل آماری و نمودارها'],['report','گزارش نهایی PDF / Word'],['other','سایر مستندات'],
] as const;
const storageTemperatures=['دمای محیط','۲۵ درجه سانتی‌گراد','۴ درجه سانتی‌گراد','منفی ۲۰ درجه سانتی‌گراد','منفی ۸۰ درجه سانتی‌گراد','منفی ۱۹۶ درجه سانتی‌گراد','سایر'];
const sampleLocations=['یخچال','فریزر'].flatMap(label=>Array.from({length:3},(_,index)=>label+' '+fa(index+1))).concat('کمد','قفسه','سایر');

class CaseSampleBoundary extends Component<{children:React.ReactNode},{failed:boolean}>{
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 render(){
  if(!this.state.failed)return this.props.children;
  return <section className={styles.caseModule}><h3>گردش و نگهداری نمونه</h3>
   <p role="alert">خواندن بخشی از سوابق نمونه ممکن نشد.</p>
   <button type="button" className="secondary" onClick={()=>this.setState({failed:false})}>تلاش دوباره</button>
  </section>;
 }
}
function CaseSampleBoard({project,record,items,data,resources,send,sendMother}:any){
 const archivedItems=Array.isArray(record.archived_entities)?record.archived_entities:[];
 const active=items.filter((row:any)=>row&&!archivedItems.some((entry:any)=>entry?.kind==='item'&&entry.id===row.id));
 const [sheets,setSheets]=useState<any[]>([]),[sheetId,setSheetId]=useState(''),[sheetError,setSheetError]=useState('');
 const [flow,setFlow]=useState(''),[showMovement,setShowMovement]=useState(false);
 useEffect(()=>{
  const controller=new AbortController();
  fetch('/api/sample-intake/researcher?'+new URLSearchParams({project:project.id}),{cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)])})
   .then(async response=>{if(!response.ok)throw Error('برگه‌های نمونه با دسترسی این حساب در دسترس نیستند.');return response.json()})
   .then((result:any)=>{const rows=Array.isArray(result.records)?result.records.filter((row:any)=>row&&typeof row.id==='string'):[];setSheets(rows);setSheetId(current=>current||rows[0]?.id||'')}).catch(error=>{if(error.name!=='AbortError')setSheetError(error.message)});
  return ()=>controller.abort();
 },[project.id]);
 const visibleItems=sheetId?active.filter((row:any)=>!row.sample_sheet_id||row.sample_sheet_id===sheetId):active;
 const [itemId,setItemId]=useState('');
 const [adding,setAdding]=useState(false);
 const item=adding?undefined:visibleItems.find((row:any)=>row.id===itemId)||visibleItems[0];
 const user=data.user;
 const [place,setPlace]=useState(user.laboratory_id||'institute');
 const [lab,setLab]=useState('');
 const [editEvent,setEditEvent]=useState('');
 const locked=!!record.archived||project.status==='done';
 const coordinator=user.can_coordinate||user.manager;
 const canIntake=resources?.can_intake&&!locked;
 const locationName=(id:string)=>id==='institute'?'پذیرش':(data.resources?.laboratories||[]).find((entry:any)=>entry.id===id)?.name||id;
 const labs=[...new Set<string>(Array.isArray(item?.destinations)?item.destinations:[])];
 const intakeLabs=[...new Set<string>(data.jobs.filter((job:any)=>job.project_id===project.id).map((job:any)=>job.laboratory_id).filter(Boolean))];
 const labOptions=item?(coordinator?[...new Set([...labs,...intakeLabs])]:labs):intakeLabs;
 const labId=labOptions.includes(lab)?lab:labOptions[0];
 const selectedPlace=place==='institute'||labs.includes(place)?place:(user.laboratory_id||'institute');
 const saved=item?.storage_by_location?.[selectedPlace];
 const remainder=item?.remainder_by_location?.[selectedPlace];
 const enteringStorage=!item&&canIntake&&project.can_edit;
 const canStore=!!item&&!locked&&(coordinator||user.laboratory||canIntake&&selectedPlace==='institute');
 const units=item?[...new Set([item.unit,...compatibleSampleUnits(item.unit).filter(unit=>unit!=='لیتر')])]:sampleUnits.filter(unit=>unit!=='لیتر');
 const movements=[
  {id:'intake',title:'تحویل از محقق به پذیرش',events:['intake'],actions:canIntake&&!item&&project.can_edit?['intake']:[]},
  {id:'out',title:'تحویل پذیرش به آزمایشگاه',events:['send','receive'],actions:!locked&&item&&labId?[
   ...(coordinator&&item.stock?.institute>0?['send']:[]),...((coordinator||user.laboratory)&&item.pending?.[labId]>0?['receive']:[])]:[]},
  {id:'back',title:'عودت آزمایشگاه به پذیرش',events:['return_send','return_receive'],actions:!locked&&item&&labId?[
   ...((coordinator||user.laboratory)&&item.stock?.[labId]>0?['return_send']:[]),...(canIntake&&item.pending?.institute>0?['return_receive']:[])]:[]},
  {id:'researcher',title:'عودت به محقق',events:['return_to_researcher'],actions:canIntake&&item?.stock?.institute>0?['return_to_researcher']:[]},
 ];
 const movement=async (body:any,actions:string[])=>{
  const stage=actions.length===1?actions[0]:body.stage;
  const details={...body,stage,at:caseHandoverTimestamp(body.date,body.clock),quantity:Number(body.quantity),discrepancy:body.discrepancy==='on'||['نامناسب','در انتظار تکمیل'].includes(body.delivery_status)};
  if(stage==='intake'){
   const initialStorage=body.storage_mode||body.equipment||body.storage||body.temperature||body.conditions?storagePayload(body):undefined;
   if(initialStorage&&(!body.storage_mode||!body.equipment))throw Error('برای ثبت محل نگهداری، دما و محل را انتخاب کنید.');
   const result=await sendMother({...details,initial_storage:initialStorage,action:'mother_item_add',name:body.sample_code,sample_sheet_id:sheetId,item_type:'sample',destinations:labId?[labId]:[]});
   setItemId(result.id);
   setAdding(false);
   setShowMovement(false);
   return;
  }
  const institute=['send','return_receive','return_to_researcher'].includes(stage);
  await send({...details,action:'sample_move',item_id:item.id,location:institute?'institute':labId,
   destination:stage==='send'?labId:stage==='return_send'?'institute':''});
  setShowMovement(false);
 };
 function storagePayload(body:any){
  const temperatures:Record<string,string>={'۲۵ درجه سانتی‌گراد':'25','۴ درجه سانتی‌گراد':'4','منفی ۲۰ درجه سانتی‌گراد':'-20','منفی ۸۰ درجه سانتی‌گراد':'-80','منفی ۱۰۶ درجه سانتی‌گراد':'-106','منفی ۱۹۶ درجه سانتی‌گراد':'-196','دمای محیط':'25'};
  if(body.storage_mode==='سایر'&&!String(body.temperature||'').trim())throw Error('دمای دیگر را وارد کنید.');
  return {storage_mode:body.storage_mode,equipment:body.equipment,conditions:body.conditions,storage:[body.equipment,body.storage].filter(Boolean).join(' · '),temperature:body.temperature||temperatures[body.storage_mode]||''};
 }
 const storageFields=(form?:string)=><>
  <Select label="دمای نگهداری (ثبت اطلاعات)" name="storage_mode" options={[...storageTemperatures,...(saved?.mode&&!storageTemperatures.includes(saved.mode)?[saved.mode]:[])]} defaultValue={saved?.mode||''} required={!form} disabled={!form&&!canStore} form={form}/>
  <Select label="محل نگهداری" name="equipment" options={[...sampleLocations,...(saved?.positions?.equipment&&!sampleLocations.includes(saved.positions.equipment)?[saved.positions.equipment]:[])]} defaultValue={saved?.positions?.equipment||''} required={!form} disabled={!form&&!canStore} form={form}/>
  <Field label="شماره یا جزئیات محل" name="storage" placeholder="مثلاً کمد ۴۴، قفسه ۲" value={saved?.storage?.includes(' · ')?saved.storage.split(' · ').slice(1).join(' · '):saved?.storage!==saved?.positions?.equipment?saved?.storage:''} disabled={!form&&!canStore} maxLength={900} form={form}/>
  <Field label="دمای دیگر (در صورت نیاز)" name="temperature" type="number" step="0.01" min="-273.15" max="500" value={saved&&!storageTemperatures.slice(1,6).includes(saved.mode)?saved.temperature:''} disabled={!form&&!canStore} form={form}/>
 </>;
 const unitChoice=(label:string,initial?:string)=><Select label={label} name="unit" options={units} defaultValue={initial||''} required/>;
 const currentFlow=movements.find(row=>row.id===flow&&row.actions.length)||movements.find(row=>row.actions.length);
 const sampleRows=sheets.find(sheet=>sheet.id===sheetId)?.sheet?.samples;
 const declared=Array.isArray(sampleRows)?sampleRows.filter(Boolean):[];
 const labelUnits=['میلی‌گرم','گرم','میکروگرم','میلی‌لیتر','میکرولیتر','تعداد سلول','قطعه / عدد'];
 const declaredUnit=labelUnits[declared[0]?.unit];
 const receivedLots=sheetId?active.filter((row:any)=>row.sample_sheet_id===sheetId):[];
 const measuredLots=receivedLots.flatMap((lot:any)=>(Array.isArray(lot.events)?lot.events:[]).filter((event:any)=>event?.stage==='intake').map((event:any)=>({value:event.entered_quantity??event.quantity,unit:event.entered_unit||lot.unit})));
 const comparable=declared.length>0&&declaredUnit&&declaredUnit!=='قطعه / عدد'&&declared.every((sample:any)=>labelUnits[sample.unit]===declaredUnit)&&measuredLots.every((entry:{unit:string})=>entry.unit===declaredUnit);
 const declaredTotal=declared.reduce((sum:number,sample:any)=>sum+Number(rialDigits(String(sample.count)))*Number(rialDigits(String(sample.amount))),0);
 const actualTotal=measuredLots.reduce((sum:number,entry:any)=>sum+Number(entry.value),0);
 const history=visibleItems.flatMap((lot:any)=>(Array.isArray(lot.events)?lot.events:[]).filter(Boolean).map((event:any)=>({lot,event}))).sort((a:any,b:any)=>String(b.event.at).localeCompare(String(a.event.at)));
 const caseSheets=sheets.map((sheet,index)=>({id:sheet.id,title:record.code+' · '+(sheet.sheet?.name||'برگه نمونه')+(sheets.length>1?' · نوبت '+fa(index+1):'')}));
 return <section className={styles.caseModule}>
  <h3>گردش و نگهداری نمونه | فاکتور {record.invoice_number||'—'}</h3>
  <div className={styles.sampleTools}>
   <Select label="شناسه برگه نمونه" options={caseSheets} value={sheetId} onChange={(e:any)=>{setSheetId(e.target.value);setItemId('');setLab('');setEditEvent('');setAdding(false);setShowMovement(false)}}/>
   {item&&<Select label="شناسه محموله یا نوبت تحویل" options={visibleItems.map((row:any)=>({id:row.id,title:row.name+' · '+record.code+' · نوبت '+fa(active.indexOf(row)+1)}))}
    blank={false} value={item.id} onChange={(e:any)=>{setItemId(e.target.value);setLab('');setEditEvent('')}}/>}
   {adding&&visibleItems.length>0&&<button type="button" className="secondary" onClick={()=>{setAdding(false);setLab('');setEditEvent('');setShowMovement(false)}}>بازگشت به محموله‌ها</button>}
  </div>
  {sheetError&&<p className="hint">{sheetError}</p>}
  {comparable&&Number.isFinite(declaredTotal)&&<p className="hint">مقدار مورد انتظار: {fa(declaredTotal)} {declaredUnit} · دریافت واقعی از محقق: {fa(actualTotal)} · باقی‌مانده: {fa(Math.max(0,declaredTotal-actualTotal))}</p>}
  {sheetId&&!comparable&&<p className="hint">مقایسه مقدار اظهارشده و دریافتی به واحد یکسان و مشخص نیاز دارد.</p>}
  <div className={styles.custodyDesk}><section className={styles.invoiceLab}><h4>اطلاعات نگهداری</h4>
   <div className={styles.sampleTools}>
    {item&&(user.laboratory?labs.length>1:labs.length>0)&&<Select label="موقعیت ثبت نگهداری و باقی‌مانده" options={(user.laboratory?labs:['institute',...labs]).map(id=>({id,title:locationName(id)}))}
     blank={false} value={selectedPlace} onChange={(e:any)=>setPlace(e.target.value)}/>}
   </div>
   {enteringStorage?<div className={styles.storageDraft}>{storageFields('case-custody-entry')}<Area label="توضیحات تکمیلی نگهداری" name="conditions" form="case-custody-entry"/></div>:
    item&&<Form compact button="ذخیره اطلاعات نگهداری" disabled={!canStore} key={item.id+selectedPlace+String(saved?.at)}
     send={(body:any)=>send({...storagePayload(body),key:body.key,action:'sample_storage',item_id:item.id,location:selectedPlace,remainder_quantity:Number(body.quantity),remainder_unit:body.unit})}>
     {storageFields()}<Area label="توضیحات تکمیلی نگهداری" name="conditions" value={saved?.conditions||remainder?.notes||''} disabled={!canStore}/>
    <div className={styles.custodyQuantity}><Field label="مقدار باقی‌مانده نمونه" name="quantity" type="number" min={0} step="0.001" required disabled={!canStore} value={remainder?.quantity??item.stock?.[selectedPlace]??0}/>
    {canStore?unitChoice('واحد باقی‌مانده',remainder?.unit||item.unit):<Field label="واحد باقی‌مانده" value={remainder?.unit||item.unit} readOnly/>}</div>

    </Form>}
  </section>
  <section className={styles.invoiceLab}><h4>ثبت گردش نمونه</h4>
   {canIntake&&project.can_edit&&<button type="button" className="primary" onClick={()=>{setAdding(true);setLab('');setPlace('institute');setFlow('intake');setShowMovement(true)}}>پذیرش و ثبت محموله</button>}
   {currentFlow&&currentFlow.id!=='intake'&&<button type="button" className="secondary" onClick={()=>setShowMovement(true)}>ثبت گردش نمونه</button>}
   {showMovement&&currentFlow&&<div className={styles.caseInline}>
    <div className={styles.sampleTools}>
     <Select label="نوع گردش" options={movements.filter(row=>row.actions.length).map(row=>({id:row.id,title:row.title}))}
      blank={false} value={currentFlow.id} onChange={(e:any)=>setFlow(e.target.value)}/>
     {labOptions.length>1&&<Select label="آزمایشگاه گردش" options={labOptions.map(id=>({id,title:locationName(id)}))} blank={false} value={labId} onChange={(e:any)=>setLab(e.target.value)}/>}
    </div>
    <Form compact id="case-custody-entry" key={(item?.id||'new')+labId+currentFlow.id}
     button="ثبت گردش" send={(body:any)=>movement(body,currentFlow.actions)}>
     {!item&&<Field label="عنوان محموله" name="sample_code" value={record.code} maxLength={180} required/>}
     {currentFlow.actions.length>1&&<Select label="مرحله تحویل" name="stage" options={currentFlow.actions.map(id=>({id,title:handoverLabels[id]}))} required/>}
     <Field label="نام تحویل‌دهنده" name="from" required maxLength={180}/>
     <Field label="نام تحویل‌گیرنده" name="to" required maxLength={180}/>
     <HandoverDateTime/>
     <Field label="مقدار تحویل واقعی" name="quantity" type="number" step="0.001" min="0.001" required/>
     {unitChoice('واحد',item?.unit)}
     <Select label="وضعیت تحویل" name="delivery_status" options={['کامل','جزئی','نامناسب','در انتظار تکمیل']} required/>
     <Field label="شرایط ظاهری تحویل" name="condition" required maxLength={2000}/>
     <Area label="توضیحات" name="notes"/>
     {currentFlow.actions.some(action=>action==='receive'||action==='return_receive')&&<label><input type="checkbox" name="discrepancy"/>ثبت مغایرت</label>}
    </Form>
   </div>}
  </section></div>
  <section className={styles.invoiceLab}><h4>سوابق گردش نمونه</h4>
   <Table heads={['برگه نمونه','نوبت تحویل / محموله','نوع گردش','تحویل‌دهنده','تحویل‌گیرنده','زمان تهران','مقدار / واحد','وضعیت','توضیحات']}
    rows={history.map(({lot,event}:any)=>[<bdi>{lot.sample_sheet_id?record.code:'—'}</bdi>,<span>{lot.name} · <bdi>{record.code}</bdi></span>,handoverLabels[event.stage]||event.stage,
     event.from,event.to,Number.isFinite(Date.parse(event.at))?handoverHistory.format(new Date(event.at)):time(event.at),
     fa(event.entered_quantity??event.quantity)+' '+(event.entered_unit||lot.unit),event.delivery_status||event.condition,
     <div>{event.notes||'—'}{!locked&&['intake','send','receive','return_send','return_receive','return_to_researcher'].includes(event.stage)&&(!event.from?.trim()||!event.to?.trim())&&
      (event.location==='institute'&&['intake','return_receive','return_to_researcher'].includes(event.stage)?canIntake:coordinator||user.laboratory&&event.location===user.laboratory_id)&&
      (editEvent===event.key?<Form button="ذخیره نام‌ها" send={async(body:any)=>{await send({...body,action:'sample_complete_handover',item_id:lot.id,event_key:event.key,location:event.location});setEditEvent('')}}>
       <Field label="نام تحویل‌دهنده" name="from" value={event.from} readOnly={!!event.from?.trim()} required maxLength={180}/>
       <Field label="نام تحویل‌گیرنده" name="to" value={event.to} readOnly={!!event.to?.trim()} required maxLength={180}/>
      </Form>:<button type="button" className="secondary" onClick={()=>setEditEvent(event.key)}>تکمیل نام طرفین</button>)}</div>])}/>
  </section>

   <p className="hint">موجودی ثبت‌شده در گردش ({locationName(selectedPlace)}): {fa(item.stock?.[selectedPlace])} {item.unit} · در مسیر تحویل: {fa(item.pending?.[selectedPlace])} {item.unit}{remainder?' · آخرین ثبت باقی‌مانده: '+time(remainder.at):''}</p>
 </section>
}
const resultAccept='.pdf,.doc,.docx,.xls,.xlsx,.xlsm,.csv,.tsv,.txt,.png,.jpg,.jpeg,.webp,.gif,.bmp,.tif,.tiff,.zip,.pptx,.pzfx,.prism,.pzf';
const resultTabs=[
 {title:'داده‌های خام (Raw Data)',sections:['raw']},
 {title:'تصاویر و میکروگراف‌ها',sections:['images']},
 {title:'فایل‌های Excel و GraphPad Prism',sections:['spreadsheet','graphpad']},
 {title:'تحلیل‌های آماری و نمودارها',sections:['analysis']},
 {title:'گزارش‌های علمی PDF و Word',sections:['report']},
 {title:'سایر مستندات',sections:['other']},
 {title:'گزارش تجمیعی نهایی',sections:[]},
];

function SeniorConsolidationDesk({reports,send}:any){
 return <section className={styles.caseModule} dir="rtl"><h3>بررسی گزارش‌های تجمیعی پرونده‌ها</h3>
  {reports.map((entry:any)=><details key={entry.id} className={styles.caseAttachment}>
   <summary>{entry.report.title} · {entry.number} · {entry.review?.decision==='approved'?'تأییدشده':entry.review?.decision==='changes'?'نیازمند اصلاح':'در انتظار بررسی'}</summary>
   <p>{entry.report.summary}</p>
   <div className={styles.actions}>
    {entry.report.file_id&&<a href={'/api/science/files?id='+encodeURIComponent(entry.report.file_id)+'&senior_review='+encodeURIComponent(entry.report_id)}>پیوست گزارش</a>}
    {entry.report.url&&<a href={entry.report.url} target="_blank" rel="noreferrer">مجموعه داده‌ها</a>}
   </div>
   {entry.review&&<p>{entry.author_name} · {time(entry.created_at)} · {entry.review.note}</p>}
   <Form compact button="ثبت تصمیم مدیر ارشد پژوهشی" send={(body:any)=>send({...body,action:'consolidation_review',id:entry.project_id,
    case_id:entry.id,science_revision:entry.revision,report_id:entry.report_id,stage:'senior'})}>
    <label>تصمیم<select name="decision"><option value="approved">تأییدشده</option><option value="changes">نیازمند اصلاح</option></select></label>
    <Area label="توضیحات بررسی" name="note" maxLength={4000} required/>
   </Form>
  </details>)}
 </section>;
}
function LaboratoryReferralAudit({send}:any){
 const [report,setReport]=useState<any>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function run(apply=false){
  if(busy)return;
  setBusy(true);setError('');
  try{
   if(apply)await send({action:'apply_laboratory_referral_audit',key:crypto.randomUUID(),
    fingerprint:report.fingerprint,caseCount:report.caseCount,serviceCount:report.serviceCount});
   const response=await fetch('/api/laboratory-center?referral_audit=1',{cache:'no-store'});
   const result:any=await response.json();
   if(!response.ok)throw Error(result.error);
   setReport(result);
  }catch(error:any){setError(error.message)}finally{setBusy(false)}
 }
 return <details className={styles.caseModule}><summary>تطبیق ارجاع‌های آزمایشگاهی</summary>
  <button className="secondary" type="button" disabled={busy} onClick={()=>void run()}>بررسی پرونده‌ها و خدمات</button>
  {error&&<p role="alert">{error}</p>}
  {report&&<>
   <p>{fa(report.caseCount)} پرونده · {fa(report.serviceCount)} ردیف خدمت · {fa(report.entries.filter((entry:any)=>entry.state==='ready').length)} ارجاع قابل بازیابی</p>
   <Table heads={['پرونده','حوزه','ردیف خدمت','وضعیت تطبیق']} rows={report.entries.filter((entry:any)=>entry.state!=='linked').map((entry:any)=>[
    entry.title,entry.domain||'—',fa(entry.count),entry.reason||'آماده بازیابی ارجاع مصوب'])}/>
   {report.can_apply&&report.entries.some((entry:any)=>entry.state==='ready')&&<button className="primary" type="button" disabled={busy} onClick={()=>void run(true)}>بازیابی ارجاع‌های مصوب</button>}
  </>}
 </details>;
}
function LabResultsDesk({data,jobs,openDataset}:any){
 const [active,setActive]=useState(0),[query,setQuery]=useState('');
 const selected=resultTabs[active],files=data.laboratoryDocuments||[];
 const drafts=data.records.filter((row:any)=>row.kind==='result_draft');
 const latest=new Map(drafts.map((row:any)=>[row.job_id,row]));
 return <section className={styles.caseModule}>
  <h2>مستندات و نتایج</h2>
  <nav className={styles.tabs} aria-label="دسته‌بندی مستندات">{resultTabs.map((tab,index)=><button type="button" className={active===index?'primary':'secondary'} aria-pressed={active===index}
   key={tab.title} onClick={()=>setActive(index)}>{index===6?'گزارش تجمیعی آزمایشگاه':tab.title}</button>)}</nav>
  <label>جست‌وجو<input value={query} onChange={event=>setQuery(event.target.value)} placeholder="عنوان، پرونده یا شماره سفارش"/></label>
  {selected.sections.length>0&&<Table heads={['پرونده','مستند پرونده','توضیحات','زمان ثبت','مشاهده']}
   rows={files.filter((file:any)=>selected.sections.includes(file.section)&&String(file.title||'').includes(query)).map((file:any)=>[
    data.cases.find((record:any)=>record.id===file.project_id)?.code,file.title,file.description,time(file.created_at),
    <a href={file.url||'/api/lab-operations?view=mother&file='+encodeURIComponent(file.id)} target="_blank" rel="noreferrer">مشاهده</a>])}/>}
  <Table heads={['پرونده','سفارش','خدمت','نمونه‌های مرتبط','وضعیت نتیجه','مشاهده']}
   rows={jobs.filter((job:any)=>[job.work_code,job.service,job.reference,data.cases.find((record:any)=>record.id===job.project_id)?.code].join(' ').includes(query))
    .map((job:any)=>{
     const draft:any=latest.get(job.id);
     return [data.cases.find((record:any)=>record.id===job.project_id)?.code,job.work_code,job.service,
      draft?.payload.dataset?.sample_ids?.length?fa(draft.payload.dataset.sample_ids.length):'—',datasetStates[draft?.payload.state]||'ثبت نشده',
      selected.sections.length>0?<div className={styles.actions}>{selected.sections.map(section=><button type="button" className="secondary" key={section} onClick={()=>openDataset(job.id,section)}>{resultSections.find(([id])=>id===section)?.[1]}</button>)}</div>:
       <button type="button" className="secondary" onClick={()=>openDataset(job.id)}>گزارش و تاریخچه</button>];
    })}/>
 </section>;
}
function CaseResults({project,record,jobs,records,data,act,openDataset,refresh,sendMother}:any){
 const [active,setActive]=useState(0);
 const scientific=data.science.filter((entry:any)=>entry.project_id===project.id);
 const laboratories=data.resources.laboratories;
 const documents=(project.documents||[]).filter((file:any)=>['result_attachment','result_link'].includes(file.kind)&&file.can_download);
 const labName=(id:string)=>laboratories.find((lab:any)=>lab.id===id)?.name||'—';
 const versions=records.flatMap((entry:any)=>{
  const dataset=entry.payload.dataset;
  if(!dataset)return [];
  const job=jobs.find((item:any)=>item.id===entry.job_id);
  const fields={job_id:entry.job_id,laboratory:job?.laboratory_id,author:entry.author_name,date:entry.created_at,status:datasetStates[entry.payload.state]};
  return [
   ...(dataset.assets||[]).map((asset:any)=>{
    const file=data.files.find((item:any)=>item.id===asset.id);
    return {...fields,id:entry.id+':'+asset.id,identity:asset.id,section:asset.section,title:file?.file_name||asset.description,
     notes:asset.description,size:file?.size,url:file?'/api/laboratories/files?id='+encodeURIComponent(file.id):''};
   }),
   ...Object.entries(dataset.section_urls||{}).filter(([,url])=>typeof url==='string'&&url.startsWith('https://')).map(([section,url])=>
    ({...fields,id:entry.id+':'+section,identity:entry.job_id+':'+section+':'+url,section,title:dataset.title||job?.work_code,url})),
  ];
 });
 const current=[...new Map<string,any>(versions.map((item:any)=>[item.identity,item])).values()];
 const selected=resultTabs[active];
 return <section className={styles.caseModule} dir="rtl">
  <h3>مستندات و نتایج</h3>
  <nav className={styles.tabs} aria-label="دسته‌بندی مستندات">{resultTabs.map((tab,index)=>{
   const count=index===6?scientific.filter((item:any)=>item.report).length:[...documents,...current].filter(item=>tab.sections.includes(item.section)).length;
   return <button key={tab.title} type="button" className={active===index?'primary':'secondary'} aria-pressed={active===index} onClick={()=>setActive(index)}>
    <FileText size={14} aria-hidden="true"/> {tab.title} ({fa(count)})</button>;
  })}</nav>
  {selected.sections.flatMap(section=>{
   const title=resultSections.find(([id])=>id===section)?.[1];
   const assets=current.filter(item=>item.section===section);
   return <section key={section}><h4>{title}</h4>
    <CaseResultAttachment project={project} section={section} title={title} refresh={refresh} manager={data.user.manager} laboratories={laboratories} sendMother={sendMother} canReview={data.user.can_coordinate}/>
    {!!assets.length&&<Table heads={['عنوان','آزمایشگاه','توضیحات','تاریخ ثبت','ثبت‌کننده','حجم','وضعیت بررسی','مشاهده']}
     rows={assets.map(item=>[item.title,labName(item.laboratory),item.notes||'—',time(item.date),item.author||'—',
      item.size?fa(item.size)+' بایت':'—',item.status||'در انتظار بررسی',item.url?<a href={item.url} target="_blank" rel="noreferrer">مشاهده</a>:'—'])}/>}
    {!!jobs.length&&<div className={styles.actions}>{jobs.map((job:any)=><button key={job.id} type="button" className="secondary"
     onClick={()=>openDataset(job.id,section)}>{job.work_code} · فایل یا لینک سفارش</button>)}</div>}
   </section>;
  })}
  <details><summary>نسخه‌ها و سوابق نتایج سفارش‌ها</summary>
   <CaseResultLetterhead project={project} refresh={refresh}/>
   <Table heads={['سفارش','عنوان','نسخه','وضعیت','زمان','مشاهده']} rows={records.map((item:any)=>[
    jobs.find((job:any)=>job.id===item.job_id)?.work_code,item.payload.title||item.payload.dataset?.title,item.payload.dataset_version||item.version,
    item.kind==='result'?'گزارش مجری؛ تأیید علمی مستقل':datasetStates[item.payload.state],time(item.updated_at),
    <button className="secondary" type="button" onClick={()=>openDataset(item.job_id)}>پرونده نتیجه</button>])}/>
  </details>
  <section className={styles.caseModule}>
   <h4>گزارش تجمیعی نهایی</h4>
   {data.user.can_coordinate&&!record.archived&&<details open={active===6}><summary>ثبت نسخه گزارش تجمیعی</summary>
    <Form compact button="ارسال گزارش تجمیعی برای بررسی علمی" send={async (body:any)=>{
     let fileId='';
     if(body.file instanceof File&&body.file.size){
      const scientificCase=await act({action:'consolidate',key:body.key});
      const form=new FormData();form.set('case_id',scientificCase.id);form.set('file',body.file);
      const response=await fetch('/api/science/files',{method:'POST',body:form});
      const result=await response.json() as {id:string,error?:string};if(!response.ok)throw Error(result.error);
      fileId=result.id;
     }
     if(!fileId&&!body.url)throw Error('پیوست گزارش یا لینک HTTPS لازم است.');
     await act({...body,action:'consolidate',file_id:fileId,file:undefined});
    }}>
     <Field label="عنوان گزارش نهایی" name="report_title" required maxLength={240}/>
     <Field label="پیوست گزارش" name="file" type="file" accept=".pdf,.doc,.docx"/>
     <Field label="لینک مجموعه کامل داده‌ها" name="url" type="url"/>
     <Area label="خلاصه گزارش و نتایج" name="summary" required maxLength={12000}/>
     <Area label="توضیحات تکمیلی" name="report_notes" maxLength={4000}/>
    </Form>
   </details>}
   <details><summary>گزارش فنی سفارش‌ها</summary>
    <Table heads={['سفارش','مسئول فنی ثبت‌شده','تاریخ','وضعیت']} rows={records.filter((item:any)=>item.payload.technical_signatory).map((item:any)=>[
     jobs.find((job:any)=>job.id===item.job_id)?.work_code,item.payload.technical_signatory,time(item.updated_at),'گزارش فنی ثبت‌شده'])}/>
   </details>
   {scientific.map((entry:any)=><article key={entry.id} className={styles.caseAttachment}>
    <a href="/work/science">{entry.number} · پرونده بررسی علمی</a>
    {entry.report&&<div><strong>{entry.report.title}</strong><p>{entry.report.summary}</p>
     {entry.report.file_id&&<a href={'/api/science/files?id='+encodeURIComponent(entry.report.file_id)}>پیوست گزارش</a>}
     {entry.report.url&&<a href={entry.report.url} target="_blank" rel="noreferrer"> مجموعه کامل داده‌ها</a>}</div>}
    {(entry.report_versions||[]).length>1&&<details><summary>نسخه‌های پیشین گزارش</summary>
     {entry.report_versions.filter((version:any)=>version.id!==entry.report?.id).map((version:any)=><article key={version.id}>
      <strong>{version.title} · نسخه {fa(version.version)}</strong><p>{version.author} · {time(version.date)}</p><p>{version.summary}</p>
      {version.file_id&&<a href={'/api/science/files?id='+encodeURIComponent(version.file_id)}>دریافت پیوست</a>}
      {version.url&&<a href={version.url} target="_blank" rel="noreferrer">مجموعه داده‌ها</a>}
     </article>)}
    </details>}
    {entry.report&&[['technical','تأیید مسئول فنی پروژه'],['senior','تأیید مدیر ارشد پژوهشی']].map(([stage,label])=>{
     const reviews=(entry.reviews||[]).filter((review:any)=>review.stage===stage);
     const current=reviews.findLast((review:any)=>review.report_id===entry.report.id);
     return <section key={stage}><h5>{label}</h5>
      <p>{current?.decision==='approved'?'تأییدشده':current?.decision==='changes'?'نیازمند اصلاح':'در انتظار بررسی'}</p>
      {!!reviews.length&&<details><summary>سوابق بررسی</summary>
       <Table heads={['نسخه','تصمیم','تأییدکننده','زمان','توضیحات']} rows={reviews.map((review:any)=>[
        fa(review.version),review.decision==='approved'?'تأییدشده':'نیازمند اصلاح',review.author,time(review.date),review.note])}/>
      </details>}
      {entry.review_stages?.includes(stage)&&!record.archived&&<details><summary>ثبت نظر بررسی</summary>
       <Form compact button="ثبت تصمیم" send={(body:any)=>act({...body,action:'consolidation_review',case_id:entry.id,science_revision:entry.revision,report_id:entry.report.id,stage})}>
        <label>تصمیم<select name="decision"><option value="approved">تأییدشده</option><option value="changes">نیازمند اصلاح</option></select></label>
        <Area label="توضیحات بررسی" name="note" maxLength={4000} required/>
       </Form>
      </details>}
     </section>;
    })}
    <p>تأیید نهایی علمی: {entry.approval_current?'تأییدشده':entry.approval?'نیازمند بازبینی':'در انتظار بررسی'}</p>
    {entry.approval&&<p>{entry.approval.actor} · {time(entry.approval.date)} · {entry.approval.note}</p>}
    {!!entry.blockers.length&&<p>{entry.blockers.join(' ')}</p>}
   </article>)}
  </section>
 </section>;
}
function CaseResultAttachment({project,section,title,refresh,manager,invoice=false,laboratories=[],sendMother,canReview=false,afterUpload}:any){
 const kind=invoice?'invoice':section?'result_attachment':'result_letterhead';
 const files=(project.documents||[]).filter((file:any)=>(file.kind===kind||section&&file.kind==='result_link')&&(!section||file.section===section)&&file.can_download);
 const canAttach=project.can_edit&&!project.archived&&project.status!=='done';
 if(!canAttach&&!files.length)return null;
 async function upload(body:any){
  const form=new FormData();
  form.set('id',project.id);
  form.set('revision',String(project.revision));
  form.set('kind',kind);
  if(section)form.set('section',section);
  form.set('file',body.file);
  for(const key of ['title','description','laboratory_id'])if(body[key])form.set(key,body[key]);
  if(body.share_researcher==='on')form.set('share_researcher','on');
  const response=await fetch('/api/lab-operations?view=mother',{method:'POST',body:form});
  const result=await response.json() as {error?:string};
  if(!response.ok)throw Error(result.error);
  await refresh();
  if(afterUpload)await afterUpload(body.file);
 }
 return <div className={styles.caseAttachment}>
  {canAttach&&<details><summary>{invoice?'بارگذاری PDF فاکتور':section?'پیوست فایل':'پیوست سربرگ سند'}</summary>
   <Form compact button="ذخیره پیوست" resetOnSuccess send={upload}>
    <Field label={title} name="file" type="file" accept={invoice?'.pdf':section?resultAccept:'.pdf,.docx,.png,.jpg,.jpeg,.webp'} required/>
    {section&&<><Field label="عنوان مستند" name="title" maxLength={240}/><label>آزمایشگاه<select name="laboratory_id"><option value="">انتخاب آزمایشگاه</option>{laboratories.map((lab:any)=><option key={lab.id} value={lab.id}>{lab.name}</option>)}</select></label><Area label="توضیحات مستند" name="description" maxLength={2000}/></>}
    {invoice&&<label><input type="checkbox" name="share_researcher" defaultChecked={!!project.researcher_portal}/> نمایش فایل برای پژوهشگر متصل به پرونده</label>}
    {section&&manager&&<label><input type="checkbox" name="share_researcher"/> انتشار این فایل برای پژوهشگر پرونده</label>}
   </Form>
  </details>}
  {canAttach&&section&&sendMother&&<details><summary>ثبت لینک خارجی</summary>
   <Form compact button="ذخیره لینک" resetOnSuccess send={(body:any)=>sendMother({...body,action:'mother_result_link',section})}>
    <Field label="عنوان مستند" name="title" maxLength={240} required/>
    <Field label="لینک Google Drive یا سرور پژوهشکده" name="url" type="url" maxLength={2048} required/>
    <label>آزمایشگاه<select name="laboratory_id"><option value="">انتخاب آزمایشگاه</option>{laboratories.map((lab:any)=><option key={lab.id} value={lab.id}>{lab.name}</option>)}</select></label>
    <Area label="توضیحات" name="description" maxLength={2000}/>
   </Form>
  </details>}
  {files.length>0&&(section?<Table heads={['عنوان','آزمایشگاه','توضیحات','تاریخ ثبت','ثبت‌کننده','حجم','وضعیت بررسی','مشاهده']}
   rows={files.map((file:any)=>{
    const reviews=file.reviews||[],latest=reviews.at(-1);
    return [file.title||file.file_name,laboratories.find((lab:any)=>lab.id===file.laboratory_id)?.name||'—',
     file.description||'—',time(file.created_at),file.created_by||'—',file.size?fa(file.size)+' بایت':'—',
     <details><summary>{latest?.decision==='approved'?'تأییدشده':latest?.decision==='changes'?'نیازمند اصلاح':'در انتظار بررسی'}</summary>
      {reviews.map((item:any,index:number)=><p key={index}>{item.actor} · {time(item.date)} · {item.decision==='approved'?'تأییدشده':'نیازمند اصلاح'} · {item.note}</p>)}
      {canReview&&!project.archived&&project.status!=='done'&&<Form compact button="ثبت بررسی" send={(body:any)=>sendMother({...body,action:'mother_result_review',document_id:file.id})}>
       <label>تصمیم<select name="decision"><option value="approved">تأییدشده</option><option value="changes">نیازمند اصلاح</option></select></label>
       <Area label="توضیحات بررسی" name="note" maxLength={4000} required/>
      </Form>}
     </details>,
     file.kind==='result_link'?<a href={file.url} target="_blank" rel="noreferrer">مشاهده</a>:
      <a href={'/api/lab-operations?view=mother&file='+encodeURIComponent(file.id)}>دریافت</a>];
   })}/>:
   <ul>{files.map((file:any)=><li key={file.id}><a href={'/api/lab-operations?view=mother&file='+encodeURIComponent(file.id)}>{file.file_name}</a></li>)}</ul>)}
 </div>;
}
function CaseResultLetterhead({project,refresh}:any){
 return <CaseResultAttachment project={project} title="سربرگ سند نتایج" refresh={refresh}/>;
}
function CaseFinance({project,resources,send,refresh}:any){
 const f=project.financial_summary;
 const total=typeof f?.total_rial==='number'?f.total_rial:project.case_invoice_rial??(project.invoice_amount?Number(project.invoice_amount)*10:null);
 const verified=typeof f?.verified_rial==='number'?f.verified_rial:0;
 const canManage=(resources.can_finance||project.can_edit)&&!resources.laboratory&&project.status!=='done'&&!project.archived;
 const amount=(value:number|null)=>value===null?'—':fa(value)+' ریال';
 const reported=(project.payments||[]).filter((p:any)=>p.status!=='void');
 const transactions=f?.receipts||[];
 const linkedProofs=new Set(transactions.map((payment:any)=>payment.file_id).filter(Boolean));
 const bankOptions=[...new Set<string>([...(project.payment_accounts||[]),...reported.map((row:any)=>row.bank),...transactions.map((row:any)=>row.account)].filter(Boolean))];
 const docs=project.documents||[];
 const paymentLabel=(index:number)=>'پرداخت '+fa(index+1);
 async function upload(paymentId:string,file:File,revision:number){
  const form=new FormData();
  form.set('id',project.id);
  form.set('revision',String(revision));
  form.set('kind','receipt');
  form.set('payment_id',paymentId);
  form.set('file',file);
  const response=await fetch('/api/lab-operations?view=mother',{method:'POST',body:form});
  const result:any=await response.json();
  if(!response.ok)throw Error(result.error);
 }
 const proofLink=(fileId:string)=>docs.some((file:any)=>file.id===fileId&&file.can_download)?<a href={'/api/lab-operations?view=mother&file='+encodeURIComponent(fileId)}>مشاهده سند</a>:'—';
 const needsDocument=project.invoice_id&&typeof f?.total_rial!=='number';
 const pending=typeof f?.reported_rial==='number'?f.reported_rial:
  reported.reduce((sum:number,payment:any)=>sum+(payment.status==='needs_correction'?0:Number(payment.amount)*10),0);
 const balance=total===null?null:Math.max(0,total-verified);
 const percent=total&&total>0?verified/total*100:0;
 const state=total===null?'نامشخص':verified<=0?'بدون پرداخت':percent<50?'کمتر از حد نصاب شروع':balance===0?'تسویه کامل':'دارای مانده بدهی';
 const [deposit,setDeposit]=useState(false),[paidAt,setPaidAt]=useState(''),[proof,setProof]=useState<File|null>(null);
 const [proofURL,setProofURL]=useState('');
 const submitted=useRef<{id:string,revision:number}|null>(null);
 useEffect(()=>{
  if(!proof){setProofURL('');return}
  const url=URL.createObjectURL(proof);setProofURL(url);
  return ()=>URL.revokeObjectURL(url);
 },[proof]);
 return <>
  <dl className={styles.caseBrief}><div><dt>مشتری</dt><dd>{project.customer?.name||'—'}</dd></div><div><dt>شماره فاکتور</dt><dd>{project.invoice_number||'—'}</dd></div><div><dt>تاریخ فاکتور</dt><dd>{day(project.invoice_date)}</dd></div></dl>
  <div className={styles.financeCards}>{[
   ['مبلغ کل فاکتور',needsDocument?'دسترسی محدود':amount(total)],['مجموع پرداخت‌های تأییدشده',needsDocument?'—':amount(verified)],
   ['مانده قابل پرداخت',needsDocument?'—':amount(balance)],['وضعیت تسویه',needsDocument?'نامشخص':state],
  ].map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
  {!needsDocument&&total!==null&&total>0&&<div className={styles.paymentProgress}>
   <strong>درصد پرداخت: {fa(Math.round(percent*10)/10)}٪</strong>
   <div><progress aria-label="درصد پرداخت تأییدشده" max={100} value={Math.min(100,percent)}/><span>۵۰٪</span></div>
   <small>مجوز شروع پروژه طبق گردش کار پرونده صادر می‌شود.</small>
  </div>}
  {!needsDocument&&pending>0&&<p role="status" className={styles.notice}>واریز در انتظار تأیید: {amount(pending)} · پرداخت تأییدشده: {amount(verified)}</p>}
  {canManage&&project.invoice_id&&<p><a href="/finance/receipts#customer-receipts">بررسی و تطبیق واریزها در امور مالی</a></p>}
  {canManage&&resources.can_finance&&!project.invoice_id&&<div className={styles.caseInline}><Form button="ذخیره مبلغ فاکتور" send={(body:any)=>send({...body,action:'mother_case_invoice_amount',amount:Number(body.amount)})}>
   <Field label="مبلغ کل فاکتور (ریال)" name="amount" type="number" value={total??''} required min={1} max={900000000000000}/>
  </Form></div>}
  <h4>سوابق پرداخت و اسناد مالی</h4>
  <div className={styles.caseSingleLine}><Table heads={['شماره فاکتور','تاریخ واریز','مبلغ واریز (ریال)','مرحله پرداخت','حساب بانکی','شناسه بانکی','وضعیت تأیید','سند پرداخت',...(resources.manager?['مدیریت']:[])]} rows={[
   ...transactions.map((payment:any,index:number)=>[project.invoice_number,day(payment.at?.slice(0,10)),fa(payment.amount_rial),payment.description||paymentLabel(index),payment.account||payment.bank||'—',payment.reference||'—',({verified:'تأییدشده',reported:'اعلام‌شده',void:'باطل‌شده'} as Record<string,string>)[payment.status]||payment.status,proofLink(payment.file_id),...(resources.manager?['—']:[])]),
   ...reported.flatMap((payment:any,index:number)=>{
    const proofs=docs.filter((doc:any)=>doc.payment_id===payment.id);
    if(proofs.some((doc:any)=>linkedProofs.has(doc.id)))return [];
    const file=proofs[0];
    return [[project.invoice_number,day(payment.paid_at),fa(payment.amount*10),payment.installment?paymentLabel(payment.installment-1):payment.notes||paymentLabel(index),payment.bank||'—',payment.reference||'—',payment.status==='needs_correction'?'نیازمند اصلاح':'ثبت اولیه برای تطبیق',
     file?proofLink(file.id):canManage?<details><summary>افزودن سند</summary><Form button="ذخیره سند" send={async (body:any)=>{await upload(payment.id,body.file,project.revision);await refresh();}}><Field label="فیش یا سند پرداخت" name="file" type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" required/></Form></details>:'—',...(resources.manager?[canManage&&!proofs.length?<><details><summary>ویرایش واریز</summary><Form compact send={(body:any)=>send({...body,action:'mother_payment_edit',payment_id:payment.id,amount:Number(body.amount)})}>
      <Field label="مبلغ (تومان)" name="amount" type="number" min={1} required value={payment.amount}/>
      <Field label="تاریخ واریز" name="paid_at" type="date" required value={payment.paid_at}/>
      <Field label="شماره پیگیری" name="reference" maxLength={180} value={payment.reference}/>
      <Field label="حساب بانکی" name="bank" maxLength={180} value={payment.bank}/>
      <Field label="شرح" name="notes" maxLength={4000} value={payment.notes}/>
     </Form></details><Form compact button="ابطال واریز" send={(body:any)=>{if(window.confirm('این اعلام واریز از مانده پرونده کنار گذاشته شود؟'))return send({...body,action:'mother_payment_void',payment_id:payment.id})}}/></>: '—']:[])]];
   }),
  ]}/></div>
  <CaseResultAttachment project={project} invoice title="PDF فاکتور" refresh={refresh}/>
  {docs.filter((doc:any)=>doc.can_download&&['other','receipt'].includes(doc.kind)).map((doc:any)=>
   <p key={doc.id}><a href={'/api/lab-operations?view=mother&file='+encodeURIComponent(doc.id)}>{doc.file_name}</a></p>)}
  {canManage&&!deposit&&<button className="primary" type="button" onClick={()=>setDeposit(true)}>ثبت واریز جدید</button>}
  {canManage&&deposit&&<Form compact button={submitted.current?'تکمیل ثبت پیوست':'ثبت واریز'} send={async (body:any)=>{
   if(proof&&(!proof.size||proof.size>25*1024*1024||!/[.](pdf|png|jpe?g|webp)$/i.test(proof.name)))throw Error('فیش غیرخالی PDF یا تصویر تا ۲۵ مگابایت انتخاب کنید.');
   if(!submitted.current){
    const rial=Number(body.amount);
    if(!paidAt||!Number.isSafeInteger(rial)||rial<=0||rial%10)throw Error('تاریخ شمسی و مبلغ ریال با مضرب ۱۰ وارد کنید.');
    const saved=await send({...body,action:'mother_payment_add',paid_at:paidAt,amount:rial/10,installment:Number(body.installment)});
    submitted.current=saved;
   }
   if(proof&&submitted.current){
    try{await upload(submitted.current.id,proof,Math.max(project.revision,submitted.current.revision||0));}
    catch(error:any){throw Error('واریز ثبت شد. ذخیره پیوست کامل نشد. '+error.message);}
   }
   await refresh();submitted.current=null;setDeposit(false);setProof(null);setPaidAt('');
  }}>
   <Field label="شماره فاکتور" value={project.invoice_number||''} readOnly/>
   <Field label="مبلغ کل فاکتور" value={needsDocument?'دسترسی محدود':amount(total)} readOnly/>
   <LabDate label="تاریخ واریز (شمسی)" value={paidAt} onChange={setPaidAt} required/>
   <Field label="مبلغ واریز (ریال)" name="amount" type="number" min={10} step={10} required/>
   <label>مرحله پرداخت<select name="installment" defaultValue={reported.length+1}>
    {Array.from({length:Math.max(12,reported.length+2)},(_,i)=><option key={i} value={i+1}>{paymentLabel(i)}</option>)}
   </select></label>
   <Field label="حساب بانکی" name="bank" list="case-bank-accounts" maxLength={180}/>
   <datalist id="case-bank-accounts">{bankOptions.map(bank=><option key={bank} value={bank}/>)}</datalist>
   <Field label="شناسه بانکی یا شماره پیگیری" name="reference" maxLength={180}/>
   <Field label="وضعیت اعلامی" value="اعلام واریز · در انتظار تأیید مالی" readOnly/>
   <Field label="شرح پرداخت" name="notes" maxLength={4000}/>
   <div className={styles.wide}><label>پیوست فیش واریزی<input key={proof?'selected':'empty'} type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" onChange={e=>{const file=e.target.files?.[0];if(file)setProof(file)}}/></label>
    {proof&&<div className={styles.actions}><a href={proofURL} target="_blank" rel="noreferrer">{proof.name}</a><button type="button" className="secondary" onClick={()=>setProof(null)}>حذف پیوست</button></div>}
    <button className="secondary" type="button" onClick={()=>{submitted.current=null;setDeposit(false);setProof(null);setPaidAt('')}}>لغو</button>
   </div>
  </Form>}
 </>;
}
function DatasetEditor({job:j,data,close,send,assetSection}:any){const history=data.records.filter((r:any)=>r.job_id===j.id&&r.kind==='result_draft'),latest=history.at(-1),[tab,setTab]=useState(0),[form,setForm]=useState<any>(()=>latest?.payload.dataset||{title:j.service,sample_ids:[],sample_count:0,assets:[]}),[draftId,setDraftId]=useState(latest?.id||''),[datasetId,setDatasetId]=useState(latest?.payload.dataset_id||''),[state,setState]=useState(latest?.payload.state||'draft'),[key,setKey]=useState(()=>crypto.randomUUID()),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[savedSnapshot,setSavedSnapshot]=useState(()=>latest?JSON.stringify({form:latest.payload.dataset,state:latest.payload.state}):'');const inputs=(fields:any)=>fields.map(([name,label,type]:any)=><label key={name}>{label}{type==='textarea'?<textarea value={form[name]||''} onChange={e=>setForm({...form,[name]:e.target.value})}/>:<input type={type||'text'} value={form[name]??''} onChange={e=>setForm({...form,[name]:e.target.value})}/>}</label>);async function save(next=state){setBusy(true);setError('');try{const r=await send({action:'dataset_save',job_id:j.id,job_revision:j.revision,work_version:j.work_version,key,dataset_id:datasetId,state:next,dataset:{...form,sample_count:Number(form.sample_count||0)}});setDraftId(r.id);setDatasetId(r.dataset_id||datasetId||r.id);setKey(crypto.randomUUID());setState(next);setSavedSnapshot(JSON.stringify({form,state:next}));setNotice('نسخه جدید ذخیره شد.');return r;}catch(e:any){setError(e.message);throw e;}finally{setBusy(false)}}async function upload(files:FileList|null,section:string){if(!files)return;setBusy(true);setError('');try{for(const f of Array.from(files)){const fd=new FormData();fd.set('job_id',j.id);fd.set('file',f);const r=await fetch('/api/laboratories/files',{method:'POST',body:fd}),d:any=await r.json();if(!r.ok)throw Error(d.error);setForm((old:any)=>({...old,assets:[...old.assets,{id:d.id,section,description:f.name}]}));}setNotice('فایل‌ها بارگذاری شدند؛ برای اتصال به نسخه گزارش ذخیره را بزنید.');}catch(e:any){setError(e.message)}finally{setBusy(false)}}const fileSection=(section:string,title:string)=><section><h3>{title}</h3><label>لینک HTTPS این بخش<input type="url" value={form.section_urls?.[section]||''} disabled={!j.can_execute||busy} onChange={e=>setForm({...form,section_urls:{...form.section_urls,[section]:e.target.value}})}/></label>{/^https:\/\//i.test(form.section_urls?.[section]||'')&&<a href={form.section_urls[section]} target="_blank" rel="noreferrer">باز کردن لینک</a>}<label>افزودن فایل<input type="file" multiple disabled={!j.can_execute||busy} onChange={e=>upload(e.target.files,section)}/></label>{form.assets.filter((a:any)=>a.section===section).map((a:any)=><div className={styles.files} key={a.id}><a href={'/api/laboratories/files?id='+encodeURIComponent(a.id)}>{data.files.find((f:any)=>f.id===a.id)?.file_name||a.description||'مشاهده فایل'}</a><label>توضیح فایل<input value={a.description} disabled={!j.can_execute} onChange={e=>setForm({...form,assets:form.assets.map((v:any)=>v.id===a.id?{...v,description:e.target.value}:v)})}/></label><small>{data.files.find((f:any)=>f.id===a.id)?.created_at}</small></div>)}</section>;
 const reasons=[...(j.readiness?.submit_blockers||[]),...(j.readiness?.draft_blockers||[])];if(!draftId)reasons.push('ابتدا پیش‌نویس را ذخیره کنید.');else if(savedSnapshot!==JSON.stringify({form,state}))reasons.push('تغییرات ذخیره‌نشده دارید؛ نسخه جدید را ذخیره کنید.');if(state!=='ready')reasons.push('وضعیت نسخه باید آماده تحویل باشد؛ دکمه آماده تحویل را بزنید.');if(!form.report_title||!form.report_method||!form.report_findings||!form.technical_signatory)reasons.push('عنوان گزارش، خلاصه روش، یافته‌ها و نام مسئول فنی گزارش لازم است.');if(!form.repository_url&&!form.section_urls?.report&&!form.assets.some((a:any)=>a.section==='report'))reasons.push('فایل گزارش یا لینک HTTPS مخزن داده لازم است.');if(latest&&draftId&&latest.id!==draftId)reasons.push('نسخه قدیمی باز است؛ آخرین نسخه را باز یا نسخه جدید ذخیره کنید.');
 return <Modal title={'پرونده نتیجه — '+j.work_code+' — فاکتور '+j.reference} close={close}>{assetSection&&fileSection(assetSection,resultSections.find(([id])=>id===assetSection)?.[1]||'مستندات نتیجه')}{j.project_id&&<a className="secondary" href={'/laboratories?id='+encodeURIComponent(j.project_id)}>بازگشت به پرونده مادر</a>}<p>{j.client} · {j.service} · مسئول {j.assignee}</p><nav className={styles.tabs}>{['اطلاعات اجرا','داده‌های خام','تصاویر و مستندات','تحلیل و خروجی','گزارش آزمایشگاه','تاریخچه و تحویل'].map((t,n)=><button key={t} className={tab===n?'primary':'secondary'} onClick={()=>setTab(n)}>{t}</button>)}</nav><fieldset disabled={!j.can_execute||busy}><div className={styles.grid}>{tab===0&&<>{inputs([['title','عنوان مجموعه داده'],['execution_date','تاریخ اجرا','date'],['method','روش آزمایش'],['equipment','دستگاه یا تجهیزات'],['conditions','شرایط اجرا','textarea'],['sample_count','تعداد نمونه بررسی‌شده','number'],['method_changes','تغییرات روش','textarea'],['limitations','محدودیت‌ها','textarea']])}<div><p>نمونه‌های همین سفارش</p>{data.inventory.filter((i:any)=>i.project_id===j.project_id&&i.destinations.includes(j.laboratory_id)).map((i:any)=><label key={i.id}><input type="checkbox" checked={form.sample_ids.includes(i.id)} onChange={e=>setForm({...form,sample_ids:e.target.checked?[...form.sample_ids,i.id]:form.sample_ids.filter((id:string)=>id!==i.id)})}/>{i.name} — {i.id}</label>)}</div></>}{tab===1&&<>{fileSection('raw','داده خام دستگاه، Excel، CSV و فایل‌های اصلی')}{inputs([['repository_url','لینک HTTPS مخزن داده','url']])}</>}{tab===2&&fileSection('images','تصاویر میکروسکوپی، رنگ‌آمیزی، دستگاه و نمونه')}{tab===3&&<>{fileSection('analysis','جداول، نمودارها و فایل‌های پردازش‌شده')}{inputs([['analysis','تحلیل و خروجی','textarea'],['findings','یافته‌های اصلی','textarea'],['exceptions','موارد استثنا','textarea']])}</>}{tab===4&&<>{inputs([['report_title','عنوان گزارش'],['report_method','خلاصه روش','textarea'],['report_findings','یافته‌ها','textarea'],['report_notes','توضیحات','textarea'],['report_limitations','محدودیت‌ها','textarea'],['technical_signatory','نام مسئول فنی گزارش مجری']])}{fileSection('report','فایل گزارش تخصصی')}<Select label="وضعیت تکمیل" value={state} onChange={(e:any)=>setState(e.target.value)} blank={false} options={Object.entries(datasetStates).map(([id,title])=>({id,title}))}/></>}{tab===5&&<><p>نسخه‌های قبلی قابل بازنویسی نیستند؛ هر ذخیره نسخه جدید است.</p>{history.map((r:any)=><article className="panel" key={r.id}><h3>نسخه {r.payload.dataset_version} · {datasetStates[r.payload.state]}</h3><p>{r.author_name} · {r.created_at}</p><button type="button" className="secondary" onClick={()=>{setForm(r.payload.dataset);setDatasetId(r.payload.dataset_id);setDraftId(r.id);setState(r.payload.state);setSavedSnapshot(JSON.stringify({form:r.payload.dataset,state:r.payload.state}));setNotice('نسخه قبلی برای مشاهده باز شد؛ ذخیره، نسخه جدید ایجاد می‌کند.')}}>مشاهده نسخه و فایل‌ها</button></article>)}<p>ارسال به هماهنگ‌کننده علمی، تأیید نهایی یا تحویل مشتری نیست.</p></>}</div></fieldset>{error&&<p role="alert" className="error-banner">{error}</p>}{notice&&<p role="status">{notice}</p>}{reasons.length>0&&<div className={styles.notice} role="status" id="dataset-submit-reasons"><b>پیش‌نیازهای ارسال به هماهنگ‌کننده علمی:</b><ul>{[...new Set(reasons)].map((v:string)=><li key={v}>{v}</li>)}</ul></div>}{j.can_execute&&<div className={styles.actions}><button disabled={busy} className="secondary" onClick={()=>{setDatasetId('');setDraftId('');setKey(crypto.randomUUID());setForm({title:j.service,sample_ids:[],sample_count:0,assets:[]});setState('draft');setNotice('مجموعه داده جدید؛ پس از تکمیل ذخیره کنید.')}}>مجموعه داده جدید</button><button disabled={busy||j.readiness?.draft_blockers?.length>0} className="secondary" onClick={()=>save('draft').catch(()=>{})}>ذخیره پیش‌نویس</button><button disabled={busy||j.readiness?.draft_blockers?.length>0} className="secondary" onClick={()=>save(state).catch(()=>{})}>ثبت نسخه جدید</button><button disabled={busy||j.readiness?.draft_blockers?.length>0} className="primary" onClick={()=>save('ready').catch(()=>{})}>آماده تحویل</button><button disabled={busy||reasons.length>0} aria-describedby="dataset-submit-reasons" className="primary" onClick={async()=>{setBusy(true);setError('');try{await send({action:'dataset_submit',job_id:j.id,draft_id:draftId,key:crypto.randomUUID()});setNotice('نسخه ذخیره‌شده به هماهنگ‌کننده علمی تحویل شد.')}catch(e:any){setError(e.message)}finally{setBusy(false)}}}>ارسال به هماهنگ‌کننده علمی</button></div>}</Modal>
}
function TicketComposer({data,modal,domain,send,done,close}:any){const [file,setFile]=useState<File|null>(null),[project,setProject]=useState(modal.project_id||modal.job?.project_id||''),[job,setJob]=useState(modal.job?.id||''),[search,setSearch]=useState(''),[due,setDue]=useState('');const cases=data.cases.filter((c:any)=>!c.archived&&JSON.stringify([c.title,c.invoice_number,c.customer.name,c.code]).toLowerCase().includes(search.toLowerCase()));const jobs=data.jobs.filter((j:any)=>!project||j.project_id===project);const subjects=['درخواست تکمیل نمونه','ابهام در شرح خدمات','درخواست اصلاح دستور اجرا','اعلام مانع اجرایی','درخواست بررسی علمی','اعلام آمادگی نتایج','درخواست بررسی و تأیید نتایج','سایر مکاتبات مرتبط'];return <Modal title={modal.type==='inquiry'?'استعلام خدمات':'تیکت جدید'} close={close}><Form button="ثبت و ارسال تیکت" send={async(b:any)=>{const r=await send({...b,action:'ticket_create',kind:modal.type,domain:domain?.id||'',job_id:job,project_id:project,service_id:modal.service?.tariff_id||'',due});if(file){const fd=new FormData();fd.set('ticket_id',r.id);if(r.communication_id)fd.set('message_id',r.communication_id);fd.set('file',file);const resp=await fetch('/api/laboratory-center/files',{method:'POST',body:fd}),d:any=await resp.json();if(!resp.ok)throw Error('تیکت ثبت شد، پیوست ذخیره نشد: '+d.error);}done(r.id);}}><Select label="گیرنده" name="target" required defaultValue={modal.type==='inquiry'?'مسئول فنی':''} options={domain?['پذیرش پژوهشکده','مسئول فنی','طراحی علمی','مدیریت']:Object.keys(ticketTargets)}/><Field label="موضوع" name="title" list={domain?'lab-subjects':undefined} value={modal.service?'بررسی تخصصی '+modal.service.title:''} required/>{domain&&<datalist id="lab-subjects">{subjects.map(subject=><option key={subject} value={subject}/>)}</datalist>}{modal.type==='inquiry'&&<Select label="موضوع استعلام" name="subject" required options={inquirySubjects}/>}<label>جست‌وجوی محقق، فاکتور یا پرونده<input value={search} onChange={e=>setSearch(e.target.value)}/></label><label>پرونده مرتبط<select value={project} onChange={e=>{setProject(e.target.value);setJob('')}}><option value="">تیکت عمومی، بدون پرونده</option>{data.cases.filter((c:any)=>cases.includes(c)||c.id===project).map((c:any)=><option key={c.id} value={c.id}>{c.invoice_number} — {c.customer.name} — {c.title}</option>)}</select></label><label>سفارش مرتبط<select value={job} onChange={e=>{const j=data.jobs.find((j:any)=>j.id===e.target.value);setJob(e.target.value);if(j?.project_id)setProject(j.project_id)}}><option value="">بدون سفارش</option>{jobs.map((j:any)=><option key={j.id} value={j.id}>{j.work_code} — {j.service}</option>)}</select></label><Select label="اولویت" name="priority" required defaultValue="normal" options={[{id:'normal',title:'عادی'},{id:'high',title:'مهم'},{id:'urgent',title:'فوری'}]}/><LabDate label="موعد پاسخ" value={due} onChange={setDue}/><Area label="شرح درخواست" name="body" value={modal.service?.title||''} required/><label>پیوست اختیاری<input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.tif,.tiff,.txt,.csv,.xlsx,.docx,.zip" onChange={e=>setFile(e.target.files?.[0]||null)}/></label><p className="hint">تیکت عمومی سفارش اجباری ندارد. تغییر پرونده، سفارش انتخاب‌شده قبلی را پاک می‌کند.</p></Form></Modal>}
function TicketConversation({data,id,send,refresh,close}:any){const [file,setFile]=useState<File|null>(null),t=data.tickets.find((t:any)=>t.id===id);if(!t)return <Modal title="تیکت ثبت‌شده" close={close}><button className="secondary" onClick={refresh}>بازخوانی گفتگو</button></Modal>;return <Modal title={t.title} close={close}><p>{t.id} · فرستنده {t.created_by} · گیرنده {t.target} · وضعیت {ticketState[t.status]} · اولویت {priorityText[t.priority]}</p>{data.messages.filter((m:any)=>m.request_id===id).map((m:any)=><article className={styles.message} key={m.id}><b>{m.sender||m.created_by}</b><p style={{whiteSpace:'pre-wrap'}}>{m.body}</p><small>{m.created_at}</small>{m.metadata.file_ids?.map((fid:string)=><p key={fid}><a href={'/api/laboratory-center/files?id='+encodeURIComponent(fid)}>{data.ticket_files.find((f:any)=>f.id===fid)?.file_name||'پیوست پیام'}</a></p>)}</article>)}<Form title="پاسخ در همان گفتگو" button="ارسال پاسخ" send={async(b:any)=>{const r=await send({...b,action:'ticket_reply',ticket_id:id});if(file){const fd=new FormData();fd.set('ticket_id',id);fd.set('message_id',r.communication_id||'');fd.set('file',file);const resp=await fetch('/api/laboratory-center/files',{method:'POST',body:fd}),d:any=await resp.json();if(!resp.ok)throw Error('پاسخ ثبت شد؛ پیوست: '+d.error);setFile(null);await refresh();}}}><Area label="متن پاسخ" name="body" required/><label>افزودن پیوست<input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.tif,.tiff,.txt,.csv,.xlsx,.docx,.zip" onChange={e=>setFile(e.target.files?.[0]||null)}/></label></Form><Form title="تغییر وضعیت" send={(b:any)=>send({...b,action:'ticket_state',ticket_id:id,revision:t.revision})}><Select label="وضعیت تیکت" name="state" required options={[{id:'open',title:'باز'},{id:'waiting',title:'منتظر پاسخ'},{id:'closed',title:'بسته'}]}/></Form></Modal>}
