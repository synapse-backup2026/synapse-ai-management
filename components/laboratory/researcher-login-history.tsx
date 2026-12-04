'use client';

import {useState} from 'react';
import type {readResearcherLoginHistory} from '../../lib/researcher-login-history';
import styles from './laboratory-center.module.css';

type Result=Awaited<ReturnType<typeof readResearcherLoginHistory>>;
type Active=Extract<Result,{status:'active'}>;
const tehran=new Intl.DateTimeFormat('fa-IR',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Tehran'});
const methods={password:'رمز عبور',email_code:'کد ایمیلی',sms_code:'کد پیامکی',activation:'فعال‌سازی حساب'} as const;

export default function ResearcherLoginHistory({projectId}:{projectId:string}){
 const [result,setResult]=useState<Result|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 async function load(before?:string){
  setBusy(true);setError('');
  try{
   const query=new URLSearchParams({view:'researcher-login-history',id:projectId});
   if(before)query.set('before',before);
   const response=await fetch('/api/lab-operations?'+query,{cache:'no-store'});
   const payload=await response.json() as Result & {error?:string};
   if(!response.ok)throw Error(payload.error||'دریافت تاریخچهٔ ورود انجام نشد.');
   const incoming:Result=payload;
   setResult(previous=>before&&previous?.status==='active'&&incoming.status==='active'&&previous.email===incoming.email
    ?{...incoming,history:[...previous.history,...incoming.history]}:incoming);
  }catch(cause){setError(cause instanceof Error?cause.message:'دریافت تاریخچهٔ ورود انجام نشد.');}
  finally{setBusy(false);}
 }
 return <details className={styles.caseInline}>
  <summary>وضعیت ثبت‌نام و تاریخچهٔ ورود پژوهشگر</summary>
  <p>زمان‌ها به وقت تهران هستند. تاریخچه شامل ورودهای موفق ثبت‌شده پس از فعال‌شدن این قابلیت است.</p>
  <button type="button" className="secondary" disabled={busy} onClick={()=>void load()}>
   {busy?'در حال دریافت…':result?'به‌روزرسانی':'نمایش وضعیت و تاریخچه'}
  </button>
  {error&&<p role="alert">{error}</p>}
  {result&&<div aria-live="polite">
   {result.status==='ambiguous'?<p>بیش از یک حساب به پرونده مرتبط است. ابتدا اتصال پرونده را بررسی کنید.</p>:
    result.status==='unlinked'?<p>پرونده هنوز به حساب پژوهشگر متصل نشده است.</p>:
    <>
     {result.email&&<p>ایمیل ورود <bdi>{result.email}</bdi></p>}
     <p>وضعیت ثبت‌نام <strong>{result.status==='active'?'حساب فعال':result.status==='inactive'?'فعال‌سازی کامل نشده':'با این ایمیل حسابی ثبت نشده'}</strong></p>
     {'registeredAt' in result&&<p>زمان ثبت‌نام <strong>{tehran.format(result.registeredAt)}</strong></p>}
     {result.status==='active'&&<SuccessfulLogins result={result} busy={busy} load={load}/>}
    </>}
  </div>}
 </details>;
}

function SuccessfulLogins({result,busy,load}:{result:Active;busy:boolean;load:(before:string)=>Promise<void>}){
 return <>
  <p>آخرین ورود موفق <strong>{result.lastLogin===null?'هنوز ثبت نشده':tehran.format(result.lastLogin)}</strong></p>
  {result.history.length>0&&<div className={styles.table}>
   <table><thead><tr><th>زمان ورود</th><th>روش ورود</th></tr></thead>
    <tbody>{result.history.map(login=><tr key={login.id}>
     <td><time dateTime={new Date(login.at).toISOString()}>{tehran.format(login.at)}</time></td><td>{methods[login.method]}</td>
    </tr>)}</tbody>
   </table>
  </div>}
  {result.next&&<button type="button" className="secondary" disabled={busy} onClick={()=>void load(result.next!)}>ورودهای قدیمی‌تر</button>}
 </>;
}
