'use client';

import {useState,type FormEvent} from 'react';
import {useRouter} from 'next/navigation';

type Contact={contactPhone:string;contactEmail:string;avatar:string};

async function accountAction(action:string,data:Record<string,string>={}){
 const response=await fetch('/api/researcher/access',{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...data}),
 });
 const result=await response.json() as {error?:string};
 if(!response.ok)throw new Error(result.error||'عملیات انجام نشد.');
}

export function AccountMenuActions(){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 async function run(action:'password-email'|'switch'|'logout'){
  setBusy(true);setMessage('');
  try{
   await accountAction(action==='switch'?'logout':action);
   if(action==='password-email')setMessage('پیوند تغییر رمز به ایمیل ورود ارسال شد.');
   else location.replace(action==='switch'?'/researcher/login':'/researcher/login?loggedOut=1');
  }catch(error){setMessage(error instanceof Error?error.message:'عملیات انجام نشد.');}
  finally{setBusy(false);}
 }
 return <>
  <button type="button" disabled={busy} onClick={()=>run('password-email')}>تغییر رمز ورود</button>
  <button type="button" disabled={busy} onClick={()=>run('switch')}>تعویض حساب کاربری</button>
  <button type="button" disabled={busy} onClick={()=>run('logout')}>خروج امن</button>
  {message&&<small role="status">{message}</small>}
 </>;
}

export function AccountSettings({contact,email}:{contact:Contact;email:string}){
 const router=useRouter();
 const [avatar,setAvatar]=useState<string|undefined>(),[preparing,setPreparing]=useState(false);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 async function choose(file?:File){
  if(!file)return;
  setMessage('');
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024){
   setMessage('عکس JPG، PNG یا WebP تا ۵ مگابایت انتخاب کنید.');return;
  }
  setPreparing(true);
  try{
   const bitmap=await createImageBitmap(file);
   try{
    const canvas=document.createElement('canvas');
    const scale=Math.min(1,192/Math.max(bitmap.width,bitmap.height));
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));
    canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    const context=canvas.getContext('2d');
    if(!context)throw new Error();
    context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);
    context.drawImage(bitmap,0,0,canvas.width,canvas.height);
    setAvatar(canvas.toDataURL('image/jpeg',.82));
   }finally{bitmap.close();}
  }catch{setMessage('خواندن عکس انجام نشد.');}
  finally{setPreparing(false);}
 }
 async function save(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const data=new FormData(event.currentTarget);
  setBusy(true);setMessage('');
  try{
   await accountAction('profile',{
    contactPhone:String(data.get('contactPhone')),contactEmail:String(data.get('contactEmail')),
    ...(avatar===undefined?{}:{avatar}),
   });
   setMessage('تنظیمات ذخیره شد.');router.refresh();
  }catch(error){setMessage(error instanceof Error?error.message:'ذخیره انجام نشد.');}
  finally{setBusy(false);}
 }
 const picture=avatar??contact.avatar;
 return <>
  <h1>تنظیمات حساب من</h1>
  <p>ایمیل ورود و بازیابی <bdi>{email}</bdi></p>
  <form onSubmit={save} style={{display:'grid',gap:'1rem',maxWidth:'30rem'}}>
   {picture&&<img src={picture} alt="عکس نمایه" width={80} height={80} style={{objectFit:'cover',borderRadius:'50%'}}/>}
   <label>عکس نمایه <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy||preparing} onChange={event=>choose(event.target.files?.[0])}/></label>
   {picture&&<button type="button" disabled={busy||preparing} onClick={()=>setAvatar('')}>حذف عکس</button>}
   <label>شماره تماس <input type="tel" dir="ltr" name="contactPhone" defaultValue={contact.contactPhone} required maxLength={40}/></label>
   <label>ایمیل ارتباطی <input type="email" dir="ltr" name="contactEmail" defaultValue={contact.contactEmail} required maxLength={254}/></label>
   <button type="submit" disabled={busy||preparing}>ذخیرهٔ تنظیمات</button>
   <p role="status">{message}</p>
  </form>
 </>;
}
