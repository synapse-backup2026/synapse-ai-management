'use client';

import {useEffect,useRef,useState} from 'react';
import {ResearcherSupportWizard} from './ResearcherSupportWizard';
import {SupportChallenge} from './SupportChallenge';
import {payBanner,payCards,payFooter} from './synapse-pay-art';
import styles from './researcher-portal.module.css';

type Access={session:string;email:string};

export function ResearcherPortal({siteKey,enabled}:{siteKey:string;enabled:boolean}){
 const root=useRef<HTMLElement>(null);
 const [email,setEmail]=useState('');
 const [code,setCode]=useState('');
 const [token,setToken]=useState('');
 const [version,setVersion]=useState(0);
 const [challenge,setChallenge]=useState('');
 const [access,setAccess]=useState<Access>();
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 useEffect(()=>{
  const element=root.current;
  if(!element||window.parent===window)return;
  const resize=()=>{for(const origin of ['https://synaptome.ir','https://www.synaptome.ir'])window.parent.postMessage({type:'synapse-support-height',height:Math.ceil(element.getBoundingClientRect().height)},origin);};
  const observer=new ResizeObserver(resize);observer.observe(element);resize();
  return ()=>observer.disconnect();
 },[]);
 async function submit(event:React.FormEvent){
  event.preventDefault();
  if(busy)return;
  setBusy(true);setError('');
  try{
   const response=await fetch('/api/ticket-support/public/access',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(challenge?{action:'verify',challenge,code:code.replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)-(d<'۰'?1632:1776)))}:{action:'send',email,turnstileToken:token})});
   const result=await response.json() as Partial<Access>&{challenge?:string;error?:string};
   if(!response.ok)throw new Error(result.error||'ورود انجام نشد.');
   if(result.challenge)setChallenge(result.challenge);
   if(result.session&&result.email)setAccess({session:result.session,email:result.email});
  }catch(failure){setError(failure instanceof Error?failure.message:'ورود انجام نشد.');}
  finally{setBusy(false);setToken('');setVersion(v=>v+1);}
 }
 return <main ref={root} dir="rtl" className={styles.portal}>
  {access?<><div className={styles.payBanner}><img src={payBanner} alt="سیناپس پی · فرصت‌های بیشتر، مسیر پژوهشی هموارتر"/></div><ResearcherSupportWizard publicSiteKey={siteKey} session={access.session} verifiedEmail={access.email} onPublicLogout={()=>{setAccess(undefined);setChallenge('');setCode('');}}/><footer className={styles.payClub}><h2>سطوح باشگاه پژوهشگران</h2><div>{payCards.map(([label,source])=><img key={label} src={source} alt={label} loading="lazy"/>)}</div><p>{payFooter}</p></footer></>:<>
   <section className={styles.login}>
    <strong dir="ltr" className={styles.logo}>SYNAPSE</strong>
    <h1>مرکز علمی پشتیبانی</h1>
    {enabled&&siteKey?<form onSubmit={submit}>
     {challenge?<><p>کد شش‌رقمی به <bdi>{email}</bdi> ارسال شد.</p><label>کد ورود<input dir="ltr" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={event=>setCode(event.target.value)} required/></label></>:
      <><label>ایمیل پژوهشگر<input dir="ltr" type="email" autoComplete="email" maxLength={254} value={email} onChange={event=>setEmail(event.target.value)} required/></label><SupportChallenge key={version} siteKey={siteKey} onToken={setToken}/></>}
     <button disabled={busy||(!challenge&&!token)}>{busy?'در حال پردازش…':challenge?'تأیید و ورود':'ارسال کد ورود'}</button>
     {challenge&&<button type="button" className={styles.back} disabled={busy} onClick={()=>{setChallenge('');setCode('');setError('');}}>تغییر ایمیل یا ارسال دوباره</button>}
     {error&&<p role="alert">{error}</p>}
    </form>:<p role="status">ورود ایمیلی پشتیبانی هنوز فعال نشده است.</p>}
   </section>
  </>}
 </main>;
}
