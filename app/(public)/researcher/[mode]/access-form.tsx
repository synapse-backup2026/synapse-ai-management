'use client';

import Link from 'next/link';
import {GraduationCap} from 'lucide-react';
import {useEffect,useState,type FormEvent} from 'react';
import styles from '../../public.module.css';

type Mode='register'|'login'|'recover'|'password'|'account';
type Status={sms:boolean; registration:boolean; recovery:boolean};
const titles={register:'ثبت‌نام پژوهشگران',login:'ورود به پنل پژوهشی',recover:'فراموشی رمز عبور',password:'تعیین رمز عبور',account:'حساب پژوهشگری'};
const stepLabels=['اطلاعات هویتی','اطلاعات علمی','سوابق و تأیید'];
const activityOptions=['دانشجو','عضو هیئت علمی','پژوهشگر مستقل','شرکت یا مرکز تحقیقاتی'];

export default function AccessForm({mode,status,activation,loggedOut}:{mode:Mode;status:Status;activation:boolean;loggedOut:boolean}){
 const [step,setStep]=useState(0),[method,setMethod]=useState<'login'|'otp'>('login'),[busy,setBusy]=useState(false);
 const [challenge,setChallenge]=useState(''),[proof,setProof]=useState(''),[values,setValues]=useState<Record<string,string>>({});
 const [channel,setChannel]=useState<'email'|'sms'>('email');
 const [previous,setPrevious]=useState(false),[accepted,setAccepted]=useState(false),[done,setDone]=useState(''),[error,setError]=useState('');
 useEffect(()=>{
  if(mode!=='password')return;
  setProof(location.hash.slice(1));
  if(location.hash)history.replaceState(null,'',location.pathname+location.search);
 },[mode]);
 const field=(id:string,label:string,options:{required?:boolean;type?:string;autoComplete?:string;direction?:'ltr'|'rtl';max?:number}={})=><label>{label}
  <input name={id} type={options.type??'text'} autoComplete={options.autoComplete} dir={options.direction} required={options.required} maxLength={options.max??160} value={values[id]??''} onChange={event=>setValues({...values,[id]:event.target.value})}/>
 </label>;
 const phone=()=>field('phone','شماره موبایل *',{required:true,type:'tel',autoComplete:'tel',direction:'ltr',max:40});
 const code=()=>field('code',(mode==='register'&&channel==='email'||mode==='login'&&values.phone?.includes('@'))?'کد تأیید ایمیل *':'کد تأیید پیامکی *',{required:true,autoComplete:'one-time-code',direction:'ltr',max:6});
 async function request(action:string){
  const response=await fetch('/api/researcher/access',{method:'POST',signal:AbortSignal.timeout(25000),headers:{'Content-Type':'application/json'},body:JSON.stringify({...values,action,challenge,channel,previous,accepted,token:proof})});
  const data=await response.json().catch(()=>({})) as {challenge?:string;error?:string;signedIn?:boolean};
  if(!response.ok)throw Error(data.error||'سرویس پاسخ معتبر نداد. دوباره تلاش کنید.');
  return data;
 }
 async function submit(event:FormEvent){
  event.preventDefault();
  if(busy)return;
  setBusy(true);setError('');
  try{
   if(mode==='register'){
    if(step===0&&challenge){await request('verify-register-code');setStep(1);}
    else if(step===0)setChallenge((await request('register-code')).challenge??'');
    else if(step===1)setStep(2);
    else{await request('register');setDone('برای تأیید ایمیل و تعیین رمز، پیوند ارسال‌شده به ایمیل خود را باز کنید.');}
   }else if(mode==='login'){
    if(method==='otp'&&!challenge){
     const email=values.phone?.includes('@');
     const response=await request(email?'login-email-code':'login-code');
     if(!response.challenge)throw Error('شناسهٔ درخواست کد دریافت نشد.');
     setChallenge(response.challenge);
    }
    else{await request(method);window.location.replace('/researcher/account');}
   }else if(mode==='recover'){
    await request('recover');
    setDone('اگر حسابی با این ایمیل ثبت شده باشد، پیوند تعیین رمز ارسال می‌شود.');
   }else if(mode==='password'){
    if(activation&&!challenge)setChallenge((await request('activate-code')).challenge??'');
    else if((await request('password')).signedIn){window.location.replace('/researcher/account');}
    else{setDone('رمز عبور ثبت شد. اکنون می‌توانید وارد شوید.');}
   }else{
    await request('logout');window.location.replace('/researcher/login?loggedOut=1');
   }
  }catch(cause){setError(cause instanceof Error&&cause.name==='TimeoutError'?'پاسخ سرویس طول کشید. دوباره تلاش کنید.':cause instanceof Error?cause.message:'عملیات انجام نشد.');}
  finally{setBusy(false);}
 }
 if(mode==='account')return <form onSubmit={submit} className={styles.panelLogout}><button type="submit" disabled={busy}>{busy?'در حال خروج…':'خروج از حساب'}</button>{error&&<p role="alert">{error}</p>}</form>;
 return <section className={styles.card}>
  <h1>{mode==='login'&&<GraduationCap aria-hidden="true"/>} {titles[mode]}</h1>
  {mode==='login'&&loggedOut&&<p role="status">از حساب پژوهشگری خارج شدید.</p>}
  {mode==='login'&&<><p>ورود به حساب اختصاصی پژوهشگر</p><div className={styles.methods} aria-label="روش ورود">
   <button type="button" disabled={(!status.sms&&!status.registration)||busy} aria-pressed={method==='otp'} onClick={()=>{setMethod('otp');setChallenge('');setError('');}}>رمز یک‌بارمصرف</button>
   <button type="button" disabled={busy} aria-pressed={method==='login'} onClick={()=>{setMethod('login');setChallenge('');setError('');}}>رمز عبور</button>
  </div>{!status.sms&&<p>ورود پیامکی فعال نیست.{status.registration?' برای رمز یک‌بارمصرف از ایمیل استفاده کنید.':''}</p>}</>}
  {mode==='register'&&<div className={styles.steps}>{stepLabels.map((label,index)=><span key={label} aria-current={step===index?'step':undefined}>{(index+1).toLocaleString('fa-IR')} · {label}</span>)}</div>}
  {mode==='register'&&!status.registration&&<p>ثبت‌نام پس از فعال‌سازی سرویس ایمیل در دسترس است.</p>}
  {mode==='recover'&&!status.recovery&&<p>بازیابی ایمیلی هنوز فعال نیست.</p>}

  {done?<p role="status">{done}</p>:<form onSubmit={submit}>
   {mode==='register'&&step===0&&<>
    <div className={styles.nameFields}>{field('firstName','نام *',{required:true,autoComplete:'given-name',max:80})}{field('lastName','نام خانوادگی *',{required:true,autoComplete:'family-name',max:80})}</div>
    {phone()}{field('email','ایمیل پژوهشگر *',{required:true,type:'email',autoComplete:'email',direction:'ltr',max:254})}
    {status.sms&&<label>روش دریافت کد<select value={channel} disabled={!!challenge||busy} onChange={event=>setChannel(event.target.value==='sms'?'sms':'email')}><option value="email">ایمیل</option><option value="sms">پیامک</option></select></label>}
    {challenge&&<>{code()}<button type="button" disabled={busy} onClick={()=>{setChallenge('');setValues(current=>({...current,code:''}));setError('');}}>تغییر اطلاعات یا درخواست کد جدید</button></>}
   </>}
   {mode==='register'&&step===1&&<>
    <label>نوع فعالیت<select name="activity" value={values.activity??''} onChange={event=>setValues({...values,activity:event.target.value})}><option value="">اختیاری</option>{activityOptions.map(option=><option key={option}>{option}</option>)}</select></label>
    {field('degree','مقطع تحصیلی')}{field('organization','دانشگاه یا سازمان')}{field('field','رشته یا حوزه پژوهشی')}
   </>}
   {mode==='register'&&step===2&&<>
    <label className={styles.check}><input type="checkbox" checked={previous} onChange={event=>setPrevious(event.target.checked)}/> قبلاً از خدمات پژوهشکده استفاده کرده‌ام.</label>
    {previous&&field('reference','شماره فاکتور، کد سفارش یا کد نمونه (اختیاری)',{max:100})}
    <details><summary>شرایط استفاده و حریم خصوصی</summary><p>اطلاعات هویتی برای ایجاد حساب و بازیابی دسترسی، و کد سوابق برای بررسی تطبیق آن با پروندهٔ پژوهشی دریافت می‌شوند. اطلاعات و کد تأیید باید متعلق به خود پژوهشگر باشند. مشاهدهٔ سوابق به احراز مالکیت و بررسی تطبیق نیاز دارد.</p></details>
    <label className={styles.check}><input type="checkbox" checked={accepted} required onChange={event=>setAccepted(event.target.checked)}/> شرایط استفاده و حریم خصوصی را می‌پذیرم.</label>
   </>}
   {mode==='login'&&<>{method==='login'||status.registration?field('phone',method==='otp'&&!status.sms?'ایمیل پژوهشگر *':'ایمیل یا شماره موبایل *',{required:true,autoComplete:'username',direction:'ltr',max:254}):phone()}{method==='login'?field('password','رمز عبور *',{required:true,type:'password',autoComplete:'current-password',max:128}):challenge&&code()}</>}
   {mode==='login'&&method==='otp'&&challenge&&<button type="button" disabled={busy} onClick={()=>{setChallenge('');setValues(current=>({...current,code:''}));setError('');}}>تغییر مقصد یا درخواست کد جدید</button>}
   {mode==='recover'&&field('email','ایمیل پژوهشگر *',{required:true,type:'email',autoComplete:'email',direction:'ltr',max:254})}
   {mode==='password'&&<>
    {activation&&phone()}{activation&&challenge&&code()}
    {(!activation||challenge)&&field('password','رمز جدید، حداقل ۱۲ نویسه *',{required:true,type:'password',autoComplete:'new-password',max:128})}
   </>}
   <button type="submit" disabled={busy||mode==='register'&&!status.registration||mode==='recover'&&!status.recovery||mode==='password'&&(!proof||activation&&!status.sms)}>
    {busy?'در حال انجام…':mode==='register'?step===0?challenge?'تأیید کد':'دریافت کد تأیید':step===1?'ادامه':'ایجاد حساب پژوهشگری':mode==='recover'?'ارسال پیوند بازیابی':mode==='password'?activation&&!challenge?'دریافت کد تأیید':'ثبت رمز عبور':method==='otp'&&!challenge?'دریافت کد ورود':'ورود به سامانه'}
   </button>
   {mode==='register'&&step>0&&<button type="button" disabled={busy} onClick={()=>{setStep(step-1);setError('');}}>بازگشت</button>}
  </form>}
  {error&&<p role="alert">{error}</p>}
  {<div className={styles.cardLinks}>
   {mode==='login'?<><Link href="/researcher/recover">فراموشی رمز عبور</Link><Link href="/researcher/register">ایجاد حساب پژوهشگری</Link></>:<Link href="/researcher/login">ورود به پنل پژوهشی</Link>}
   <Link href="/">صفحه اصلی</Link>
  </div>}
 </section>;
}
