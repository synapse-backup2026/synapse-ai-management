'use client';
import {useEffect,useRef,useState} from 'react';
import {Eye} from 'lucide-react';
import {intakeResponsibleRoles,responsibilityByPosition,unifiedIntakeCategories} from '../../lib/unified-intake-taxonomy';
import CommunicationEngine from '../workspace/communication-engine';
import InternalTickets from '../communication/internal-tickets';
import styles from './laboratory-center.module.css';

const tabs=[['all','همه ارتباطات'],['ticket','تیکت‌های پژوهشگر'],['internal','مکاتبات داخلی'],['followup','سوابق تماس و پیگیری']] as const;
const channelLabels:Record<string,string>={website:'کارتابل',gmail:'ایمیل',phone:'تماس',manual:'ثبت دستی',whatsapp:'واتس‌اپ'};
const date=(value:string)=>value?new Date(value).toLocaleString('fa-IR',{timeZone:'Asia/Tehran'}):'—';
const local=(n:number)=>n.toLocaleString('fa-IR');

export function CaseInternalConversation({id,close}:any){
 return <InternalTickets initialTicket={id} onCloseFocused={close}/>;
}

export default function CaseCommunications({projectId,code,invoice,contact,openInternal}:any){
 const [data,setData]=useState<any>(null),[tab,setTab]=useState('all'),[kind,setKind]=useState(''),[category,setCategory]=useState(''),
  [opened,setOpened]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[limit,setLimit]=useState(20);
 const pending=useRef<{signature:string,key:string}|null>(null);
 async function load(signal?:AbortSignal){
  const response=await fetch('/api/laboratory-center?case_communications='+encodeURIComponent(projectId),{cache:'no-store',signal});
  const result=await response.json() as any;
  if(!response.ok)throw Error(result.error||'ارتباطات پرونده در دسترس نیست.');
  setData(result);
 }
 useEffect(()=>{
  const controller=new AbortController();
  void load(controller.signal).catch(e=>{if(e.name!=='AbortError')setError(e.message)});
  return ()=>controller.abort();
 },[projectId]);
 const entries=data?.entries||[],shown=entries.filter((entry:any)=>tab==='all'||entry.kind===tab);
 const selectedCategory=unifiedIntakeCategories.find(entry=>entry.id===category);
 const open=(entry:any)=>{
  if(entry.center)openInternal(entry.id);
  else if(entry.routed===false)window.location.assign('/operations?id='+encodeURIComponent(entry.id));
  else setOpened(entry.id);
 };
 async function submit(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(busy)return;
  const fields={...Object.fromEntries(new FormData(event.currentTarget)),action:'case_communication_create',project_id:projectId,kind,category,group:selectedCategory?.group};
  const signature=JSON.stringify(fields);
  if(pending.current?.signature!==signature)pending.current={signature,key:crypto.randomUUID()};
  setBusy(true);setError('');
  try{
   const response=await fetch('/api/laboratory-center',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...fields,key:pending.current.key})});
   const result=await response.json() as any;
   if(!response.ok)throw Error(result.error);
   pending.current=null;setKind('');setCategory('');
   await load();
   open({id:result.id,center:kind==='internal'});
  }catch(e:any){setError(e.message)}finally{setBusy(false)}
 }
 return <section className={styles.caseModule} dir="rtl">
  <h3>ارتباطات پرونده</h3>
  {error&&<p role="alert" className="error-banner">{error}</p>}
  {opened?<CommunicationEngine requestId={opened} requestUser={data?.viewer} onClose={()=>{setOpened('');void load().catch(e=>setError(e.message))}}
   onChanged={()=>void load().catch(e=>setError(e.message))}/>:<>
   <nav className={styles.tabs} aria-label="دسته‌بندی ارتباطات">{tabs.map(([id,label])=><button type="button" className={tab===id?'primary':'secondary'} aria-pressed={tab===id}
    key={id} onClick={()=>{setTab(id);setLimit(20)}}>{label} ({local(entries.filter((entry:any)=>id==='all'||entry.kind===id).length)})</button>)}</nav>
   {data?.can_create&&<div className={styles.actions}>{tabs.slice(1).map(([id])=><button type="button" className="secondary" key={id} aria-pressed={kind===id}
    onClick={()=>{setKind(id);setCategory('')}}>{id==='ticket'?'ثبت تیکت مرتبط':id==='internal'?'ثبت مکاتبه داخلی':'ثبت گزارش تماس'}</button>)}</div>}
   {kind&&<form key={kind} className={styles.caseCommunicationForm} onSubmit={submit}>
    <p>{code} · {contact.name||'—'}{invoice?' · فاکتور '+invoice:''}</p>
    <fieldset disabled={busy}>
     {kind==='internal'&&<label>گیرنده<select name="target" required defaultValue=""><option value="">انتخاب کنید</option>
      {intakeResponsibleRoles.map(role=>{
       const position=Object.keys(responsibilityByPosition).find(key=>responsibilityByPosition[key]===role.id);
       return <option key={role.id} value={position} disabled={position==='accountant'}>{role.label}</option>;
      })}</select></label>}
     {kind==='ticket'&&<>
      <label>دسته<select value={category} required onChange={event=>setCategory(event.target.value)}><option value="">انتخاب کنید</option>
       {unifiedIntakeCategories.map(entry=><option key={entry.id} value={entry.id}>{entry.title}</option>)}</select></label>
      <label>موضوع<select name="topic" key={category} required defaultValue=""><option value="">انتخاب کنید</option>
       {selectedCategory?.topics.map(topic=><option key={topic.title}>{topic.title}</option>)}</select></label>
     </>}
     <label>عنوان<input name="title" maxLength={240} required/></label>
     <label>شرح<textarea name="body" maxLength={12000} required rows={2}/></label>
     <div className={styles.actions}><button className="primary">{busy?'در حال ثبت…':'ثبت ارتباط'}</button>
      <button type="button" className="secondary" onClick={()=>setKind('')}>انصراف</button></div>
    </fieldset>
   </form>}
   <div className={styles.table}><table className={styles.caseCommunicationsTable}>
    <thead><tr>{['شماره','عنوان','نوع ارتباط','فرستنده','مسئول یا گیرنده','آخرین پاسخ','وضعیت','مشاهده'].map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
    <tbody>{shown.slice(0,limit).map((entry:any)=><tr key={entry.id} onClick={()=>open(entry)}>
     <td><bdi>{entry.code}</bdi></td><td>{entry.title}</td>
     <td>{entry.kind==='internal'?'داخلی':channelLabels[entry.channel]||'پیگیری'}</td>
     <td>{entry.sender||'—'}</td><td>{entry.recipient||'—'}</td><td>{date(entry.last_reply)}</td><td>{entry.status}</td>
     <td><button type="button" className="secondary" aria-label={'مشاهده '+entry.title} onClick={event=>{event.stopPropagation();open(entry)}}><Eye size={16}/></button></td>
    </tr>)}
    {!shown.length&&<tr><td colSpan={8}>{data?'ارتباطی در این دسته ثبت نشده است.':'در حال دریافت ارتباطات…'}</td></tr>}
    </tbody>
   </table></div>
   {limit<shown.length&&<button type="button" className="secondary" onClick={()=>setLimit(limit+20)}>نمایش بیشتر</button>}
  </>}
 </section>;
}
