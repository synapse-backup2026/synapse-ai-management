'use client';

import {useEffect,useRef,useState} from 'react';
import {Send} from 'lucide-react';
import Link from 'next/link';
import './operations-email-composer.css';

export type EmailTarget={id?:string;email?:string;subject?:string;body?:string;draftId?:string};

type Settings={from?:string;to?:string;subject?:string;mode?:string;ready:boolean;notice?:string;senders?:{id:string;address:string}[]};

export default function OperationsEmailComposer({target,onClose,onSent}:{target:EmailTarget;onClose:()=>void;onSent:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 const key=useRef('');
 const [settings,setSettings]=useState<Settings>();
 const [error,setError]=useState('');
 const [copyStatus,setCopyStatus]=useState('');
 const [busy,setBusy]=useState(false);
 const [result,setResult]=useState<{recorded:boolean;emailId:string}>();
 useEffect(()=>{
  dialog.current?.showModal();
  const controller=new AbortController();
  fetch('/api/operations/email'+(target.id?'?request_id='+encodeURIComponent(target.id):''),{signal:controller.signal,cache:'no-store'}).then(async response=>{
   const data=await response.json() as Settings & {error?:string};
   if(!response.ok)throw new Error(data.error||'تنظیمات ارسال دریافت نشد.');
   setSettings(data);
  }).catch(e=>{if(!controller.signal.aborted)setError(e.message);});
  return ()=>controller.abort();
 },[target.id]);
 return <dialog ref={dialog} className="modal ops-email-composer" dir="rtl" aria-labelledby="ops-email-title" onCancel={event=>{event.preventDefault();if(!busy)onClose();}}>
  <div className="modal-heading"><h2 id="ops-email-title">{target.id?'ارسال پاسخ ایمیلی':'ارسال پیام جدید'}</h2><button type="button" className="secondary" onClick={onClose} disabled={busy}>بستن</button></div>
  {result?<div role="status"><p>سرویس ایمیل پیام را پذیرفت.</p>{result.recorded&&<Link href="/operations?direction=outbound" onClick={onClose}>مشاهدهٔ ارتباطات خروجی</Link>}{!result.recorded&&<p>ثبت در سابقه سامانه ناموفق بود. شناسه پیام <bdi>{result.emailId}</bdi></p>}</div>:
   <form onSubmit={async event=>{
    event.preventDefault();
    if(busy||!settings?.ready)return;
    const fields=new FormData(event.currentTarget);
    if(!key.current)key.current=crypto.randomUUID();
    fields.set('key',key.current);
    if(target.id)fields.set('request_id',target.id);
    if(target.draftId)fields.set('reply_id',target.draftId);
    for(const file of fields.getAll('files'))if(file instanceof File&&file.size===0)fields.delete('files');
    setBusy(true);setError('');
    try{
     const response=await fetch('/api/operations/email',{method:'POST',body:fields});
     const data=await response.json() as {ok?:boolean;error?:string;recorded?:boolean;emailId?:string};
     if(!response.ok||!data.ok||!data.emailId){if(response.status<500)key.current='';throw new Error(data.error||'ارسال انجام نشد.');}
     setResult({recorded:!!data.recorded,emailId:data.emailId});
     if(data.recorded)onSent();
    }catch(e){setError(e instanceof Error?e.message:'ارسال انجام نشد.');}
    finally{setBusy(false);}
   }}>
    <fieldset disabled={busy}>
     <div className="form-grid">
      <label>از{settings?.mode==='phone'?<select name="sender_id" dir="ltr" defaultValue={settings.senders?.length===1?settings.senders[0].id:''} required>
       <option value="">انتخاب فرستندهٔ مجاز</option>{settings.senders?.map(item=><option key={item.id} value={item.id}>{item.address}</option>)}
      </select>:<input dir="ltr" value={settings?.from||''} readOnly/>}</label>
      <label>به{target.id&&settings?.mode!=='phone'?
       <input type="email" name="to" dir="ltr" value={settings?.to||''} readOnly required/>:
       <input type="email" multiple={!target.id} name="to" dir="ltr" defaultValue={target.email||''} required/>}</label>
      {!target.id&&<><label>رونوشت (CC)<input type="email" multiple name="cc" dir="ltr" placeholder="با کاما جدا کنید"/></label>
      <label>رونوشت پنهان (BCC)<input type="email" multiple name="bcc" dir="ltr" placeholder="با کاما جدا کنید"/></label></>}
     </div>
     <label>موضوع{settings?.mode==='gmail'?<input name="subject" dir="auto" value={settings.subject||''} readOnly/>:
      <input name="subject" defaultValue={target.subject||''} maxLength={240} required/>}</label>
     <label>متن پیام<textarea name="body" rows={7} maxLength={12000} defaultValue={target.body||''} required/></label>
     <label>پیوست<input name="files" type="file" multiple accept=".pdf,.docx,.xlsx,.csv,.txt,.png,.jpg,.jpeg,.webp"/><small>حداکثر ۵ فایل و در مجموع ۸ مگابایت</small></label>
     {!settings?.ready&&<button type="button" className="secondary" onClick={async event=>{
      const form=event.currentTarget.form;
      if(!form)return;
      const fields=new FormData(form);
      const text=[String(fields.get('subject')||''),String(fields.get('body')||'')].filter(value=>value.trim()).join('\n\n');
      if(!text){setCopyStatus('ابتدا موضوع یا متن پیام را بنویسید.');return;}
      try{await navigator.clipboard.writeText(text);setCopyStatus('متن پیام کپی شد.');}
      catch{setCopyStatus('کپی انجام نشد. متن را از کادر پیام انتخاب کنید.');}
     }}>کپی متن پیام</button>}
     {copyStatus&&<p role="status">{copyStatus}</p>}
     <button className="primary" disabled={!settings?.ready||busy}><Send size={16}/> {busy?'در حال ارسال…':'ارسال ایمیل'}</button>
    </fieldset>
   </form>}
  {settings&&!settings.ready&&<p role="status">{settings.notice||'ابتدا فرستندهٔ سایت را فعال کنید.'}</p>}
  {error&&<p className="error-banner" role="alert">{error}</p>}
 </dialog>;
}
