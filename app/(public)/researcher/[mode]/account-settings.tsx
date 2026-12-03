'use client';

import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useState,type FormEvent} from 'react';
import {Camera,CheckCircle2,ChevronRight,KeyRound,Mail,Save,ShieldCheck} from 'lucide-react';
import type {researcherContact} from '../../../../lib/researcher-access';
import '../../../account/profile-app.css';
import styles from './account-settings.module.css';

type Contact=ReturnType<typeof researcherContact>;
type Notice={text:string;error?:boolean};
const profileUrl='/researcher/account?section=profile';
const passwordUrl='/researcher/account?section=password';

async function accountAction(action:string,data:Record<string,string>={}){
 const response=await fetch('/api/researcher/access',{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...data}),
 });
 const result=await response.json().catch(()=>({})) as {error?:string};
 if(!response.ok)throw new Error(result.error||'عملیات انجام نشد.');
}

function Message({notice}:{notice:Notice|null}){
 if(!notice)return null;
 return notice.error?<p className="profile-alert" role="alert">{notice.text}</p>:
  <p className="profile-success" role="status"><CheckCircle2 size={17} aria-hidden="true"/>{notice.text}</p>;
}

export function AccountMenuActions(){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 async function exit(switchAccount:boolean){
  setBusy(true);setMessage('');
  try{
   await accountAction('logout');
   location.replace(switchAccount?'/researcher/login':'/researcher/login?loggedOut=1');
  }catch(error){setMessage(error instanceof Error?error.message:'عملیات انجام نشد.');setBusy(false);}
 }
 return <>
  <Link href={passwordUrl}>تغییر رمز ورود</Link>
  <button type="button" disabled={busy} onClick={()=>exit(true)}>تعویض حساب کاربری</button>
  <button type="button" disabled={busy} onClick={()=>exit(false)}>خروج امن</button>
  {message&&<small role="alert">{message}</small>}
 </>;
}

async function prepareAvatar(file:File){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||!file.size||file.size>5*1024*1024)
  throw new Error('عکس JPG، PNG یا WebP تا ۵ مگابایت انتخاب کنید.');
 let bitmap:ImageBitmap;
 try{bitmap=await createImageBitmap(file)}catch{throw new Error('خواندن عکس انجام نشد.')}
 try{
  const canvas=document.createElement('canvas');
  const scale=Math.min(1,192/Math.max(bitmap.width,bitmap.height));
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));
  canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const context=canvas.getContext('2d');
  if(!context)throw new Error('آماده‌سازی عکس انجام نشد.');
  context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);
  context.drawImage(bitmap,0,0,canvas.width,canvas.height);
  return canvas.toDataURL('image/jpeg',.82);
 }finally{bitmap.close();}
}

export function AccountSettings({contact,email}:{contact:Contact;email:string}){
 const router=useRouter();
 const [displayName,setDisplayName]=useState(contact.displayName);
 const [avatar,setAvatar]=useState<string|undefined>();
 const [avatarBusy,setAvatarBusy]=useState(false),[busy,setBusy]=useState(false);
 const [profileNotice,setProfileNotice]=useState<Notice|null>(null),[avatarNotice,setAvatarNotice]=useState<Notice|null>(null);
 async function saveAvatar(file:File|null){
  setAvatarBusy(true);setAvatarNotice(null);
  try{
   const next=file?await prepareAvatar(file):'';
   await accountAction('profile-avatar',{avatar:next});
   setAvatar(next);
   setAvatarNotice({text:file?'تصویر حساب ذخیره شد.':'تصویر حساب حذف شد.'});
   router.refresh();
  }catch(error){setAvatarNotice({text:error instanceof Error?error.message:'ذخیرهٔ عکس انجام نشد.',error:true});}
  finally{setAvatarBusy(false);}
 }
 async function save(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const data=new FormData(event.currentTarget);
  setBusy(true);setProfileNotice(null);
  try{
   await accountAction('profile',Object.fromEntries(
    ['displayName','contactPhone','contactEmail','organization','field','bio'].map(key=>[key,String(data.get(key)??'')]),
   ));
   setProfileNotice({text:'تغییرات حساب ذخیره شد.'});router.refresh();
  }catch(error){setProfileNotice({text:error instanceof Error?error.message:'ذخیره انجام نشد.',error:true});}
  finally{setBusy(false);}
 }
 const picture=avatar??contact.avatar;
 return <section className={`synapse-profile-page ${styles.page}`} dir="rtl">
  <div className="profile-topline"><Link href="/researcher/account" className="profile-back"><ChevronRight size={16}/> بازگشت به کارتابل</Link></div>
  <header className="profile-heading"><h1>تنظیمات حساب</h1><p>تصویر حساب، مشخصات فردی و راه‌های ارتباطی خود را مدیریت کنید.</p></header>
  <div className={`profile-layout ${styles.layout}`}>
   <aside className="profile-card profile-identity" aria-label="حساب پژوهشگری">
    <div className="profile-avatar-wrap">
     {picture?<img className={styles.avatar} src={picture} alt="عکس نمایه" width={99} height={99}/>:
      <span className={styles.initial} aria-hidden="true">{Array.from(displayName.trim())[0]||'پ'}</span>}
    </div>
    <h2>{displayName.trim()||'پژوهشگر'}</h2>
    <p className="profile-role">حساب پژوهشگری</p>
    <label className="profile-upload"><Camera size={17} aria-hidden="true"/>
     {avatarBusy?'در حال ذخیرهٔ تصویر…':'انتخاب یا تغییر عکس'}
     <input type="file" aria-label="انتخاب تصویر پروفایل" accept="image/jpeg,image/png,image/webp" disabled={avatarBusy}
      onChange={event=>{const file=event.currentTarget.files?.[0];event.currentTarget.value='';if(file)void saveAvatar(file)}}/>
    </label>
    <small>JPG، PNG یا WebP، حداکثر ۵ مگابایت</small>
    {picture&&<button type="button" className={styles.textButton} disabled={avatarBusy} onClick={()=>saveAvatar(null)}>حذف عکس</button>}
    <Message notice={avatarNotice}/>
    <div className="profile-identity-divider"/>
    <div className="profile-email"><Mail size={15} aria-hidden="true"/><bdi>{email}</bdi></div>
    <p className="profile-permissions-note"><ShieldCheck size={15} aria-hidden="true"/> این ایمیل برای ورود و بازیابی حساب است.</p>
    <Link href={passwordUrl} className={`profile-password ${styles.passwordLink}`}><KeyRound size={15} aria-hidden="true"/> تغییر رمز عبور</Link>
   </aside>
   <section className="profile-card profile-fields">
    <h2>مشخصات فردی</h2>
    <form onSubmit={save}>
     <div className="profile-form-grid">
      <label>نام نمایشی<input name="displayName" autoComplete="name" value={displayName} required maxLength={100} onChange={event=>setDisplayName(event.target.value)}/></label>
      <label>شماره تماس<input type="tel" dir="ltr" name="contactPhone" autoComplete="tel" defaultValue={contact.contactPhone} required maxLength={40}/></label>
      <label>ایمیل ارتباطی<input type="email" dir="ltr" name="contactEmail" defaultValue={contact.contactEmail} required maxLength={254}/></label>
      <label>دانشگاه یا مؤسسه<input name="organization" autoComplete="organization" defaultValue={contact.organization} maxLength={160} placeholder="اختیاری"/></label>
     </div>
     <details className="profile-extra"><summary>اطلاعات تکمیلی (اختیاری)</summary>
      <label>حوزهٔ پژوهش<input name="field" defaultValue={contact.field} maxLength={160}/></label>
      <label>معرفی کوتاه<textarea name="bio" defaultValue={contact.bio} maxLength={1000} rows={3}/></label>
     </details>
     <Message notice={profileNotice}/>
     <div className="profile-actions"><button className="profile-save" type="submit" disabled={busy}><Save size={17} aria-hidden="true"/>{busy?'در حال ذخیره…':'ذخیره تغییرات'}</button></div>
    </form>
   </section>
  </div>
 </section>;
}

export function ResearcherPasswordSettings(){
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState<Notice|null>(null);
 async function save(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const data=new FormData(event.currentTarget);
  const currentPassword=String(data.get('currentPassword')??''),newPassword=String(data.get('newPassword')??'');
  if(newPassword!==data.get('confirmPassword')){
   setNotice({text:'رمز جدید و تکرار آن یکسان نیستند.',error:true});return;
  }
  setBusy(true);setNotice(null);
  try{
   await accountAction('change-password',{currentPassword,newPassword});
   location.replace('/researcher/login?passwordChanged=1');
  }catch(error){setNotice({text:error instanceof Error?error.message:'تغییر رمز انجام نشد.',error:true});setBusy(false);}
 }
 return <section className={`synapse-profile-page ${styles.page}`} dir="rtl">
  <Link href={profileUrl} className="profile-back"><ChevronRight size={16}/> بازگشت به تنظیمات حساب</Link>
  <div className={`profile-card profile-fields ${styles.passwordCard}`}>
   <KeyRound size={25} aria-hidden="true"/>
   <h1>تغییر رمز عبور</h1>
   <p>پس از ذخیره، با رمز جدید دوباره وارد کارتابل شوید.</p>
   <form onSubmit={save}>
    <div className={styles.passwordFields}>
     <label>رمز فعلی<input dir="ltr" type="password" autoComplete="current-password" name="currentPassword" maxLength={128} required/></label>
     <label>رمز جدید<input dir="ltr" type="password" autoComplete="new-password" name="newPassword" minLength={12} maxLength={128} required aria-describedby="researcher-password-length"/></label>
     <small id="researcher-password-length">حداقل ۱۲ نویسه</small>
     <label>تکرار رمز جدید<input dir="ltr" type="password" autoComplete="new-password" name="confirmPassword" minLength={12} maxLength={128} required/></label>
    </div>
    <Message notice={notice}/>
    <div className="profile-actions"><button className="profile-save" type="submit" disabled={busy}><Save size={17} aria-hidden="true"/>{busy?'در حال ذخیره…':'ذخیره و ورود دوباره'}</button></div>
   </form>
   <Link href="/researcher/recover" className={`profile-password ${styles.passwordLink}`}>رمز فعلی را فراموش کرده‌ام</Link>
  </div>
 </section>;
}
