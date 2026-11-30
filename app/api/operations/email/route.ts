import {createHash} from 'node:crypto';
import {identity,json} from '../../../../lib/staff-server';
import {hasDataAccess} from '../../../../lib/auth-policy';
import {requestOrigin} from '../../../../lib/request-origin';
import {check} from '../../../../lib/integration-store';
import {rateAllowed} from '../../../../lib/staff-auth';
import {authorizeOperationsEmailReply,dispatchCreate,dispatchWrite} from '../../../../lib/dispatch-engine';

const maxBytes=8*1024*1024;
const extensions=/\.(pdf|docx|xlsx|csv|txt|png|jpe?g|webp)$/i;
function sender(){return process.env.SYNAPSE_OPERATIONS_EMAIL_FROM?.trim()||''}
function allowed(u:any){return !!u&&!u.laboratory&&(u.manager||hasDataAccess(u,'customer_ops'))}
function ready(){return Boolean(sender()&&process.env.SYNAPSE_OPERATIONS_RESEND_KEY)}

function recipients(value:FormDataEntryValue|null){
 const entries=String(value||'').split(/[,;،\s]+/).filter(Boolean);
 check(entries.length<=10&&entries.every(e=>e.length<=254&&/^[^\s@<>",;]+@[^\s@<>",;]+\.[a-z]{2,}$/i.test(e)),'آدرس ایمیل گیرنده، رونوشت یا رونوشت پنهان معتبر نیست.',400);
 return [...new Set(entries.map(e=>e.toLowerCase()))];
}

export async function GET(){
 const u=await identity();
 if(!allowed(u))return json({error:'دسترسی ارسال ایمیل ندارید.'},403);
 return Response.json({from:sender(),ready:ready()},{headers:{'Cache-Control':'no-store'}});
}

export async function POST(req:Request){
 try{
  check(req.headers.get('origin')===requestOrigin(req)&&req.headers.get('content-type')?.startsWith('multipart/form-data'),'درخواست نامعتبر است.',403);
  const u=await identity();
  check(allowed(u),'دسترسی ارسال ایمیل ندارید.',403);
  check(ready(),'ابتدا فرستندهٔ سازمانی را در تنظیمات سرور فعال کنید.',503);
  const size=Number(req.headers.get('content-length'));
  check(Number.isFinite(size)&&size>0&&size<=maxBytes+128*1024,'حجم درخواست بیش از حد مجاز یا نامشخص است.',413);
  const form=await req.formData();
  const to=recipients(form.get('to')),cc=recipients(form.get('cc')),bcc=recipients(form.get('bcc'));
  const subject=String(form.get('subject')||'').trim(),body=String(form.get('body')||'').trim();
  const key=String(form.get('key')||''),requestId=String(form.get('request_id')||'');
  check(to.length&&new Set([...to,...cc,...bcc]).size<=10&&subject&&subject.length<=240&&!/[\r\n]/.test(subject)&&body&&body.length<=12000,'گیرنده، موضوع و متن معتبر لازم است.',400);
  check(/^[a-f0-9-]{36}$/i.test(key)&&requestId.length<=160,'شناسه ارسال معتبر نیست.',400);
  const files=form.getAll('files');
  check(files.length<=5&&files.every(f=>f instanceof File&&f.size>0&&f.name.length<=180&&extensions.test(f.name)&&!/[\r\n/\\]/.test(f.name)),'حداکثر پنج پیوست با فرمت مجاز انتخاب کنید.',400);
  const attachments=files as File[];
  check(attachments.reduce((n,f)=>n+f.size,0)<=maxBytes,'مجموع پیوست‌ها باید حداکثر ۸ مگابایت باشد.',413);
  if(requestId)await authorizeOperationsEmailReply(u,requestId,body,to,subject);
  check(await rateAllowed('ops-email:'+u.email,30),'تعداد ارسال‌ها از حد مجاز گذشته است.',429);
  const providerKey='operations/'+createHash('sha256').update(u.email+':'+key).digest('hex');
  const response=await fetch('https://api.resend.com/emails',{
   method:'POST',headers:{Authorization:'Bearer '+process.env.SYNAPSE_OPERATIONS_RESEND_KEY,'Content-Type':'application/json','Idempotency-Key':providerKey},
   body:JSON.stringify({from:sender(),to,cc,bcc,subject,text:body,attachments:await Promise.all(attachments.map(async f=>({filename:f.name,content:Buffer.from(await f.arrayBuffer()).toString('base64')})))}),
   signal:AbortSignal.timeout(15000),
  }).catch(()=>null);
  check(response?.ok,'ارسال از سرویس ایمیل تأیید نشد. دوباره با همین فرم تلاش کنید.',502);
  const provider=await response!.json() as {id?:string};
  check(typeof provider.id==='string'&&/^[a-z0-9-]{1,100}$/i.test(provider.id),'سرویس ایمیل شناسه معتبری برنگرداند.',502);
  const sourceUrl='https://resend.com/emails/'+provider.id;
  let recorded=true;
  try{
   if(requestId)await dispatchWrite(u,{action:'dispatch_reply',id:requestId,channel:'gmail',body,recipient:to[0],delivery_status:'sent',message_id:provider.id,sent_at:new Date().toISOString(),sourceUrl});
   else await dispatchCreate(u,{title:subject,sourceBody:body,channel:'gmail',direction:'outbound',email:to[0],recipient:to.join(', '),sourceUrl,sourceKey:'ops-email:'+provider.id});
  }catch{recorded=false;}
  return Response.json({ok:true,recorded,emailId:provider.id},{headers:{'Cache-Control':'no-store'}});
 }catch(error){
  const failure=error as {status?:number;message?:string};
  return json({error:failure.status?failure.message:'ارسال ایمیل انجام نشد.'},failure.status||500);
 }
}
