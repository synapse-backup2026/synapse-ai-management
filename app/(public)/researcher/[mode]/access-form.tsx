'use client';

import Link from 'next/link';
import {GraduationCap} from 'lucide-react';
import {useEffect,useState,type FormEvent} from 'react';
import styles from '../../public.module.css';

type Mode='register'|'login'|'recover'|'password'|'account';
type Status={sms:boolean; registration:boolean; recovery:boolean};
const titles={register:'ثبت‌نام پژوهشگران',login:'ورود به پنل پژوهشی',recover:'فراموشی رمز عبور',password:'تعیین رمز عبور',account:'حساب پژوهشگری'};
const resendDelay=60;

export default function AccessForm({mode,status,activation,loggedOut,passwordChanged}:{mode:Mode;status:Status;activation:boolean;loggedOut:boolean;passwordChanged?:boolean}){
 const [step,setStep]=useState(0),[busy,setBusy]=useState(false);
 const [challenge,setChallenge]=useState(''),[proof,setProof]=useState(''),[values,setValues]=useState<Record<string,string>>({});
 const [accepted,setAccepted]=useState(false),[done,setDone]=useState(''),[error,setError]=useState('');
 const [visible,setVisible]=useState(false),[remaining,setRemaining]=useState(0);
 useEffect(()=>{
  if(!remaining)return;
  const timer=setTimeout(()=>setRemaining(remaining-1),1000);
  return ()=>clearTimeout(timer);
 },[remaining]);
 useEffect(()=>{
  if(mode==='login'){
   let email:string|null=null;
   try{email=sessionStorage.getItem('synapse-registration-email');if(email)sessionStorage.removeItem('synapse-registration-email');}catch{/* Login remains available without prefill. */}
   if(email){
    setValues({phone:email});setStep(1);
   }
  }
  if(mode!=='password')return;
  setProof(location.hash.slice(1));
 },[mode]);
 const field=(id:string,label:string,options:{required?:boolean;type?:string;autoComplete?:string;direction?:'ltr'|'rtl';max?:number;min?:number;numeric?:boolean}={})=><label>{label}
  <input name={id} type={options.type??'text'} autoComplete={options.autoComplete} dir={options.direction} required={options.required} inputMode={options.numeric?'numeric':undefined} minLength={options.min} maxLength={options.max??160} value={values[id]??''} onChange={event=>setValues({...values,[id]:event.target.value})}/>
 </label>;
 const phone=()=>field('phone','شماره موبایل *',{required:true,type:'tel',autoComplete:'tel',direction:'ltr',max:40});
 const code=()=>field('code',mode==='register'?'کد ۶ رقمی ایمیل *':'کد تأیید پیامکی *',{required:true,autoComplete:'one-time-code',direction:'ltr',min:6,max:6,numeric:true});
 function suggestPassword(){
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const password=Array.from(crypto.getRandomValues(new Uint8Array(20)),byte=>alphabet[byte&63]).join('');
  setValues(current=>({...current,password,confirmation:password}));
  setVisible(true);
 }
 async function request(action:string){
  const {password,confirmation: _confirmation,...details}=values;
  const credentials=action==='login'||action==='password'||action==='complete-registration'?{password}:{};
  const response=await fetch('/api/researcher/access',{method:'POST',signal:AbortSignal.timeout(25000),headers:{'Content-Type':'application/json'},body:JSON.stringify({...details,...credentials,action,challenge,channel:mode==='register'?'email':undefined,accepted,token:proof})});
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
    if(step===0){
     if(values.password!==values.confirmation)throw Error('رمز عبور و تکرار آن یکسان نیستند.');
     const result=await request('register-code');
     if(!result.challenge)throw Error('شناسهٔ کد تأیید دریافت نشد.');
     setChallenge(result.challenge);setRemaining(resendDelay);setStep(1);setVisible(false);
    }else{
     await request('complete-registration');
     const email=values.email;
     setValues({});
     try{sessionStorage.setItem('synapse-registration-email',email);}catch{/* Login remains available without prefill. */}
     window.location.replace('/researcher/login');
    }
   }else if(mode==='login'){
    if(!step)setStep(1);
    else{await request('login');window.location.replace('/researcher/account');}
   }else if(mode==='recover'){
    await request('recover');
    setDone('اگر حسابی با این ایمیل ثبت شده باشد، پیوند تعیین رمز ارسال می‌شود.');
   }else if(mode==='password'){
    if(activation&&!challenge)setChallenge((await request('activate-code')).challenge??'');
    else if((await request('password')).signedIn){window.location.replace('/researcher/account');}
    else{history.replaceState(null,'',location.pathname+location.search);setDone('رمز عبور ثبت شد. اکنون می‌توانید وارد شوید.');}
   }else{
    await request('logout');window.location.replace('/researcher/login?loggedOut=1');
   }
  }catch(cause){setError(cause instanceof Error&&cause.name==='TimeoutError'?'پاسخ سرویس طول کشید. دوباره تلاش کنید.':cause instanceof Error?cause.message:'عملیات انجام نشد.');}
  finally{setBusy(false);}
 }
 if(mode==='account')return <form onSubmit={submit} className={styles.panelLogout}><button type="submit" disabled={busy}>{busy?'در حال خروج…':'خروج از حساب'}</button>{error&&<p role="alert">{error}</p>}</form>;
 return <section className={styles.card}>
  <h1>{mode==='login'&&<GraduationCap aria-hidden="true"/>} {titles[mode]}</h1>
  {mode==='login'&&passwordChanged&&<p role="status">رمز عبور تغییر کرد. با رمز جدید وارد شوید.</p>}
  {mode==='login'&&loggedOut&&<p role="status">از حساب پژوهشگری خارج شدید.</p>}
  {mode==='login'&&step===1&&<p>ورود به حساب <bdi>{values.phone}</bdi></p>}
  {mode==='register'&&!status.registration&&<p>ثبت‌نام پس از فعال‌سازی سرویس ایمیل در دسترس است.</p>}
  {mode==='recover'&&!status.recovery&&<p>بازیابی ایمیلی هنوز فعال نیست.</p>}

  {done?<p role="status">{done}</p>:<form onSubmit={submit}>
   {mode==='register'&&step===0&&<>
    <div className={styles.nameFields}>{field('firstName','نام *',{required:true,autoComplete:'given-name',max:80})}{field('lastName','نام خانوادگی *',{required:true,autoComplete:'family-name',max:80})}</div>
    {field('email','ایمیل *',{required:true,type:'email',autoComplete:'email',direction:'ltr',max:254})}{phone()}
    <div className={styles.nameFields}>
     {field('password','رمز عبور *',{required:true,type:visible?'text':'password',autoComplete:'new-password',direction:'ltr',min:12,max:128})}
     {field('confirmation','تکرار رمز عبور *',{required:true,type:visible?'text':'password',autoComplete:'new-password',direction:'ltr',min:12,max:128})}
    </div>
    <p>حداقل ۱۲ نویسه</p>
    <div className={styles.methods}>
     <button type="button" disabled={busy} onClick={suggestPassword}>پیشنهاد رمز قوی</button>
     <button type="button" aria-pressed={visible} onClick={()=>setVisible(!visible)}>{visible?'پنهان کردن رمز':'نمایش رمز'}</button>
    </div>
    <label className={styles.check}><input type="checkbox" checked={accepted} required onChange={event=>setAccepted(event.target.checked)}/> شرایط استفاده و حریم خصوصی را می‌پذیرم.</label>
   </>}
   {mode==='register'&&step===1&&<>
    <h2>تأیید ایمیل</h2>
    <p>کد ۶ رقمی ارسال‌شده به <bdi>{values.email}</bdi> را وارد کنید. کد تا ۱۵ دقیقه معتبر است.</p>
    {code()}
    <div className={styles.methods}>
     <button type="button" disabled={busy||remaining>0} onClick={async()=>{
      setBusy(true);setError('');
      try{
       const result=await request('register-code');
       if(!result.challenge)throw Error('شناسهٔ کد تأیید دریافت نشد.');
       setChallenge(result.challenge);setRemaining(resendDelay);setValues(current=>({...current,code:''}));
      }catch(cause){setError(cause instanceof Error?cause.message:'ارسال مجدد انجام نشد.');}
      finally{setBusy(false);}
     }}>{remaining>0?'ارسال مجدد تا '+remaining.toLocaleString('fa-IR')+' ثانیه':'ارسال دوباره کد'}</button>
     <button type="button" disabled={busy} onClick={()=>{setStep(0);setChallenge('');setError('');setValues(current=>({...current,code:''}));}}>ویرایش اطلاعات</button>
    </div>
   </>}
   {mode==='login'&&(!step?field('phone','ایمیل یا شماره موبایل *',{required:true,autoComplete:'username',direction:'ltr',max:254}):<>
    <input type="hidden" name="username" autoComplete="username" value={values.phone}/>
    {field('password','رمز عبور *',{required:true,type:'password',autoComplete:'current-password',direction:'ltr',max:128})}
    <button type="button" disabled={busy} onClick={()=>{setStep(0);setError('');setValues(current=>({...current,password:''}));}}>تغییر ایمیل یا شماره موبایل</button>
   </>)}
   {mode==='recover'&&field('email','ایمیل پژوهشگر *',{required:true,type:'email',autoComplete:'email',direction:'ltr',max:254})}
   {mode==='password'&&<>
    {activation&&phone()}{activation&&challenge&&code()}
    {(!activation||challenge)&&field('password','رمز جدید، حداقل ۱۲ نویسه *',{required:true,type:'password',autoComplete:'new-password',max:128})}
   </>}
   <button type="submit" disabled={busy||mode==='register'&&!status.registration||mode==='recover'&&!status.recovery||mode==='password'&&(!proof||activation&&!status.sms)}>
    {busy?'در حال انجام…':mode==='register'?step?'تأیید ایمیل':'ثبت اطلاعات و ادامه':mode==='recover'?'ارسال پیوند بازیابی':mode==='password'?activation&&!challenge?'دریافت کد تأیید':'ثبت رمز عبور':step?'ورود به سامانه':'ادامه'}
   </button>
  </form>}
  {error&&<p role="alert">{error}</p>}
  {<div className={styles.cardLinks}>
   {mode==='login'?<><Link href="/researcher/recover">فراموشی رمز عبور</Link><Link href="/researcher/register">ایجاد حساب پژوهشگری</Link></>:<Link href="/researcher/login">ورود به پنل پژوهشی</Link>}
   <Link href="/">صفحه اصلی</Link>
  </div>}
 </section>;
}
