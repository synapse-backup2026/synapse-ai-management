'use client';

import {useEffect,useRef,useState,type FormEvent} from 'react';
import PersianDateInput from '../../../../components/finance/persian-date-input';
import {centerDay} from '../../../../lib/laboratory-case-policy';
import {handoverPlaces,handoverTemperatures,handoverUnits,type Handover,type SavedHandover} from '../../../../lib/researcher-handover-policy';
import css from './dashboard-home.module.css';

const stages=[['delivery','تحویل نمونه به پژوهشکده'],['return','عودت نمونه به محقق']] as const;
const persianDate=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{dateStyle:'short',timeZone:'Asia/Tehran'});
const quantityFormat=new Intl.NumberFormat('fa-IR',{maximumFractionDigits:8});

function SelectField({label,name,options,change}:{label:string;name:string;options:string[];change?:(value:string)=>void}){
 return <label>{label}<select name={name} defaultValue="" required onChange={event=>change?.(event.target.value)}>
  <option value="">انتخاب کنید</option>{options.map(option=><option key={option}>{option}</option>)}
 </select></label>;
}

export default function ResearcherHandovers({caseId,projectId,labs}:{caseId:string;projectId:string;labs:string[]}){
 const endpoint='/api/researcher/handovers?'+new URLSearchParams({case:caseId,project:projectId});
 const [saved,setSaved]=useState<SavedHandover[]|null>(null);
 const [writable,setWritable]=useState(false);
 const [loadError,setLoadError]=useState(false);
 const [storageMode,setStorageMode]=useState('');
 const [dates,setDates]=useState({delivery:'',return:''});
 const [busy,setBusy]=useState<Handover['stage']|null>(null);
 const [message,setMessage]=useState('');
 const [error,setError]=useState('');
 const attempt=useRef<{id:string;payload:string}|null>(null);
 const storageForm=useRef<HTMLFormElement>(null);
 const places=[...new Set([...handoverPlaces,...labs])];
 useEffect(()=>{
  const controller=new AbortController();
  fetch(endpoint,{signal:controller.signal,cache:'no-store'}).then(async response=>{
   if(!response.ok)throw Error();
   const data=await response.json() as {rows:SavedHandover[];writable:boolean};
   if(controller.signal.aborted)return;
   setSaved(data.rows);
   setWritable(data.writable);
  }).catch(()=>{if(!controller.signal.aborted)setLoadError(true)});
  return ()=>controller.abort();
 },[endpoint]);

 async function submit(event:FormEvent<HTMLFormElement>,stage:Handover['stage']){
  event.preventDefault();
  if(busy)return;
  const form=event.currentTarget;
  const storage=storageForm.current;
  if(!storage?.reportValidity())return;
  setMessage('');
  setError('');
  let date:string;
  try{date=centerDay(dates[stage]);if(!date)throw Error()}catch{setError('تاریخ شمسی معتبر انتخاب کنید.');return}
  const payload=JSON.stringify({...Object.fromEntries(new FormData(storage)),...Object.fromEntries(new FormData(form)),stage,date});
  if(attempt.current?.payload!==payload)attempt.current={id:crypto.randomUUID(),payload};
  setBusy(stage);
  try{
   const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':attempt.current.id},body:payload});
   if(!response.ok){
    const result=await response.json() as {detail?:string};
    setError(result.detail||'ثبت گزارش انجام نشد.');
    return;
   }
   const data=await response.json() as SavedHandover;
   setSaved(previous=>[data,...(previous||[]).filter(row=>row.id!==data.id)]);
   attempt.current=null;
   form.reset();
   setDates(previous=>({...previous,[stage]:''}));
   setMessage(stage==='delivery'?'گزارش تحویل به پژوهشکده ذخیره شد.':'گزارش عودت به محقق ذخیره شد.');
  }catch{setError('ارتباط برقرار نشد. دوباره تلاش کنید.')}
  finally{setBusy(null)}
 }

 if(loadError)return <p role="alert">بارگذاری گزارش‌های تحویل و عودت انجام نشد.</p>;
 if(!saved)return <p role="status">در حال بارگذاری گزارش‌های نمونه…</p>;
 return <section className={css.manualCustody}>
  <h3>گزارش تحویل و عودت نمونه</h3>
  <p>این گزارش با عنوان «ثبت پژوهشگر» در پروندهٔ شما ذخیره می‌شود. تأیید تحویل و تغییر موجودی با پذیرش پژوهشکده است.</p>
  {!writable&&<p>این پرونده بسته است. گزارش‌های ذخیره‌شده در ادامه قابل مشاهده‌اند.</p>}
  {writable&&<form ref={storageForm} className={css.sampleStorageEntry} onSubmit={event=>event.preventDefault()}>
   <label>کد / شناسهٔ نمونه<input name="sampleCode" required maxLength={180}/></label>
   <SelectField label="دمای نگهداری" name="storageMode" options={handoverTemperatures} change={setStorageMode}/>
   <SelectField label="محل نگهداری" name="location" options={places}/>
   <label>شماره یا جزئیات محل<input name="storageDetails" maxLength={900} placeholder="مثلاً کمد ۴۴، قفسهٔ ۲"/></label>
   <label>دمای دیگر (درجه سانتی‌گراد)<input name="temperature" type="number" step="0.01" min="-273.15" max="500" required={storageMode==='سایر'}/></label>
  </form>}
  {stages.map(([stage,title])=>{
   const rows=saved.filter(row=>row.stage===stage);
   return <section className={css.custodyModule} key={stage} data-tone={stage==='delivery'?'amber':'green'}>
    <h4>{title}</h4>
    {writable&&<form className={css.handoverEntry} onSubmit={event=>void submit(event,stage)}>
     <label>نام تحویل‌دهنده<input name="from" required maxLength={180}/></label>
     <label>نام تحویل‌گیرنده<input name="to" required maxLength={180}/></label>
     <div><span>تاریخ {stage==='delivery'?'تحویل':'عودت'}</span><PersianDateInput value={dates[stage]} onChange={(value:string)=>setDates(previous=>({...previous,[stage]:value}))} label={'تاریخ '+(stage==='delivery'?'تحویل':'عودت')} required/></div>
     <label>ساعت (تهران)<input name="clock" type="time" required/></label>
     <label>مقدار<input name="quantity" type="number" min="0.001" max="1000000000" step="0.001" required/></label>
     <SelectField label="انتخاب واحد" name="unit" options={handoverUnits}/>
     <label>وضعیت تحویل<input name="condition" required maxLength={500}/></label>
     <button type="submit" disabled={busy!==null}>{busy===stage?'در حال ثبت…':stage==='delivery'?'ثبت تحویل':'ثبت عودت'}</button>
    </form>}
    {rows.length>0&&<div className={css.handoverLog}><table>
     <thead><tr>{['کد نمونه','نام تحویل‌دهنده','نام تحویل‌گیرنده','تاریخ و ساعت تهران','مقدار و واحد','وضعیت تحویل','دمای نگهداری و محل'].map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
     <tbody>{rows.map(row=><tr key={row.id}><td>{row.sampleCode}</td><td>{row.from}</td><td>{row.to}</td>
      <td>{persianDate.format(new Date(row.date+'T12:00:00Z'))} · <bdi>{row.clock}</bdi></td><td>{quantityFormat.format(row.quantity)} {row.unit}</td><td>{row.condition}</td>
      <td>{[row.storageMode,row.temperature&&row.temperature+' °C',row.location,row.storageDetails].filter(Boolean).join(' · ')}</td></tr>)}</tbody>
    </table></div>}
   </section>;
  })}
  {error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
 </section>;
}
