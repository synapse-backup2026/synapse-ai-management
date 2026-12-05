import {createHash} from 'node:crypto';
import {identity,json} from '../../../../lib/staff-server';
import {hasDataAccess} from '../../../../lib/auth-policy';
import {requestOrigin} from '../../../../lib/request-origin';
import {check} from '../../../../lib/integration-store';
import {rateAllowed} from '../../../../lib/staff-auth';
import {authorizeOperationsEmailReply,dispatchCreate,dispatchWrite,operationsEmailReplyAccess,operationsGmailKeys} from '../../../../lib/dispatch-engine';

import {originalGmailMessage} from '../../../../lib/google-input';

const maxBytes=8*1024*1024;
const requestLimit=maxBytes+128*1024;
const extensions=/\.(pdf|docx|xlsx|csv|txt|png|jpe?g|webp)$/i;
function sender(){return process.env.SYNAPSE_OPERATIONS_EMAIL_FROM?.trim()||''}
function allowed(u:any){return !!u&&!u.laboratory&&(u.manager||hasDataAccess(u,'customer_ops'))}
function ready(){return Boolean(sender()&&process.env.SYNAPSE_OPERATIONS_RESEND_KEY)}

function recipients(value:FormDataEntryValue|null){
 const entries=String(value||'').split(/[,;،\s]+/).filter(Boolean);
 check(entries.length<=10&&entries.every(e=>e.length<=254&&/^[^\s@<>",;]+@[^\s@<>",;]+\.[a-z]{2,}$/i.test(e)),'آدرس ایمیل گیرنده، رونوشت یا رونوشت پنهان معتبر نیست.',400);
 return [...new Set(entries.map(e=>e.toLowerCase()))];
}

async function boundedForm(req:Request){
 check(Number(req.headers.get('content-length')||0)<=requestLimit,'حجم درخواست بیش از حد مجاز است.',413);
 const reader=req.body?.getReader();
 check(reader,'بدنهٔ فرم ارسال دریافت نشد.',400);
 const parts:Uint8Array[]=[];
 let total=0;
 while(true){
  const next=await reader!.read();
  if(next.done)break;
  total+=next.value.byteLength;
  if(total>requestLimit){await reader!.cancel();check(false,'حجم درخواست بیش از حد مجاز است.',413)}
  parts.push(next.value);
 }
 const body=new Uint8Array(total);
 let offset=0;
 for(const part of parts){body.set(part,offset);offset+=part.byteLength}
 try{return await new Response(body,{headers:{'Content-Type':req.headers.get('content-type')!}}).formData()}
 catch{check(false,'فرم ارسال ایمیل معتبر نیست.',400);throw Error('Malformed multipart request')}
}

export async function GET(req:Request){
 const u=await identity(),id=new URL(req.url).searchParams.get('request_id')||'';
 try{
  check(u&&!u.laboratory,'دسترسی ارسال ایمیل ندارید.',403);
  if(id){check(id.length<=160,'شناسه درخواست معتبر نیست.',400);await operationsEmailReplyAccess(u,id)}
  else check(allowed(u),'دسترسی ارسال پیام جدید ندارید.',403);
  return json({from:sender(),ready:ready()});
 }catch(error){
  const failure=error as {status?:number;message?:string};
  return json({error:failure.status?failure.message:'تنظیمات ایمیل در دسترس نیست.'},failure.status||500);
 }
}

export async function POST(req:Request){
 try{
  check(req.headers.get('origin')===requestOrigin(req)&&req.headers.get('content-type')?.startsWith('multipart/form-data'),'درخواست نامعتبر است.',403);
  const u=await identity();
  check(u&&!u.laboratory,'دسترسی ارسال ایمیل ندارید.',403);
  const form=await boundedForm(req);
  const to=recipients(form.get('to')),cc=recipients(form.get('cc')),bcc=recipients(form.get('bcc'));
  const subject=String(form.get('subject')||'').trim(),body=String(form.get('body')||'').trim();
  const key=String(form.get('key')||''),requestId=String(form.get('request_id')||''),replyId=String(form.get('reply_id')||'');
  check(to.length&&new Set([...to,...cc,...bcc]).size<=10&&subject&&subject.length<=240&&!/[\r\n]/.test(subject)&&body&&body.length<=12000,'گیرنده، موضوع و متن معتبر لازم است.',400);
  check(/^[a-f0-9-]{36}$/i.test(key)&&requestId.length<=160&&replyId.length<=160,'شناسه ارسال معتبر نیست.',400);
  const files=form.getAll('files');
  check(files.length<=5&&files.every(f=>f instanceof File&&f.size>0&&f.name.length<=180&&extensions.test(f.name)&&!/[\r\n/\\]/.test(f.name)),'حداکثر پنج پیوست با فرمت مجاز انتخاب کنید.',400);
  const attachments=files as File[];
  check(attachments.reduce((n,f)=>n+f.size,0)<=maxBytes,'مجموع پیوست‌ها باید حداکثر ۸ مگابایت باشد.',413);
  if(requestId){
   check(!cc.length&&!bcc.length,'پاسخ این پرونده فقط به ایمیل ثبت‌شدهٔ مخاطب ارسال می‌شود.',400);
   await authorizeOperationsEmailReply(u,requestId,body,to,subject,replyId,attachments.length>0);
  }else check(allowed(u),'دسترسی ارسال پیام جدید ندارید.',403);
  check(ready(),'ابتدا فرستندهٔ سازمانی را در تنظیمات سرور فعال کنید.',503);
  check(await rateAllowed('ops-email:'+u.email,30),'تعداد ارسال‌ها از حد مجاز گذشته است.',429);
  const original=requestId?await operationsGmailKeys(u,requestId).then(keys=>originalGmailMessage(keys,false)).catch(()=>null):null;
  const replyHeaders=original?.messageId?{'In-Reply-To':original.messageId,References:original.messageId}:undefined;
  const providerKey='operations/'+createHash('sha256').update(u.email+':'+key).digest('hex');
  const response=await fetch('https://api.resend.com/emails',{
   method:'POST',headers:{Authorization:'Bearer '+process.env.SYNAPSE_OPERATIONS_RESEND_KEY,'Content-Type':'application/json','Idempotency-Key':providerKey},
   body:JSON.stringify({from:sender(),to,cc,bcc,subject,text:body,headers:replyHeaders,attachments:await Promise.all(attachments.map(async f=>({filename:f.name,content:Buffer.from(await f.arrayBuffer()).toString('base64')})))}),
   signal:AbortSignal.timeout(15000),
  }).catch(()=>null);
  check(response?.status!==401&&response?.status!==403,'سرویس ارسال، کلید یا دامنهٔ فرستندهٔ سازمانی را نپذیرفت.',503);
  check(response?.status!==429,'سقف ارسال سرویس ایمیل پر شده است. کمی بعد دوباره تلاش کنید.',503);
  check(response?.ok,'ارسال از سرویس ایمیل تأیید نشد. دوباره با همین فرم تلاش کنید.',502);
  const provider=await response!.json() as {id?:string};
  check(typeof provider.id==='string'&&/^[a-z0-9-]{1,100}$/i.test(provider.id),'سرویس ایمیل شناسه معتبری برنگرداند.',502);
  const sourceUrl='https://resend.com/emails/'+provider.id;
  let recorded=true;
  try{
   if(requestId)await dispatchWrite(u,{action:'dispatch_reply',id:requestId,channel:'gmail',body,recipient:to[0],delivery_status:'sent',message_id:provider.id,sent_at:new Date().toISOString(),sourceUrl,replyId},{from:sender()});
   else await dispatchCreate(u,{title:subject,sourceBody:body,channel:'gmail',direction:'outbound',email:to[0],recipient:to.join(', '),sourceUrl,sourceKey:'ops-email:'+provider.id,noContentMatch:true,sender:sender(),delivery_status:'sent',message_id:provider.id},true);
  }catch{recorded=false;}
  return Response.json({ok:true,recorded,emailId:provider.id},{headers:{'Cache-Control':'no-store'}});
 }catch(error){
  const failure=error as {status?:number;message?:string};
  return json({error:failure.status?failure.message:'ارسال ایمیل انجام نشد.'},failure.status||500);
 }
}
