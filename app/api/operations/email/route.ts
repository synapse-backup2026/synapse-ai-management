import {createHash} from 'node:crypto';
import {identity,json} from '../../../../lib/staff-server';
import {hasDataAccess} from '../../../../lib/auth-policy';
import {requestOrigin} from '../../../../lib/request-origin';
import {check} from '../../../../lib/integration-store';
import {rateAllowed} from '../../../../lib/staff-auth';
import {authorizeOperationsEmailReply,dispatchCreate,dispatchWrite,operationsEmailReplyAccess,operationsGmailKeys} from '../../../../lib/dispatch-engine';

import {gmailOrigin,gmailReplyDetails,gmailSendingSources,sendGmail} from '../../../../lib/google-input';
import {operationsReplyChannel} from '../../../../lib/operations-reply-channel';

const maxBytes=8*1024*1024;
const requestLimit=maxBytes+128*1024;
const extensions=/\.(pdf|docx|xlsx|csv|txt|png|jpe?g|webp)$/i;
function sender(){return process.env.SYNAPSE_OPERATIONS_EMAIL_FROM?.trim()||''}
function allowed(u:any){return !!u&&!u.laboratory&&(u.manager||hasDataAccess(u,'customer_ops'))}
function ready(){return Boolean(sender()&&process.env.SYNAPSE_OPERATIONS_RESEND_KEY)}

async function replyMode(u:any,id:string){
 const {request}=await operationsEmailReplyAccess(u,id);
 const mode=operationsReplyChannel(request);
 check(mode&&mode!=='portal','پاسخ این تیکت از طریق کارتابل پژوهشگر ثبت می‌شود.',409);
 return {mode,request};
}

async function replyOrigin(u:any,id:string){
 const origin=await gmailOrigin(await operationsGmailKeys(u,id),true);
 check(origin,'صندوق دریافت‌کنندهٔ این ایمیل شناسایی نشد. منبع Gmail را در تنظیمات اتصال بررسی کنید.',409);
 return origin!;
}

async function phoneSenders(){
 return [
  ...(ready()?[{id:'organization',address:sender()}]:[]),
  ...(await gmailSendingSources()).map(s=>({id:s.id,address:s.address})),
 ];
}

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
  if(!id){
   check(allowed(u),'دسترسی ارسال پیام جدید ندارید.',403);
   return json({from:sender(),ready:ready()});
  }
  check(id.length<=160,'شناسه درخواست معتبر نیست.',400);
  const {mode,request}=await replyMode(u,id);
  if(mode==='gmail'){
   const origin=await replyOrigin(u,id);
   const original=await gmailReplyDetails(origin);
   return json({mode,from:origin.source.address,to:original.recipient,subject:original.subject,ready:origin.source.gmailSend===true,
    notice:'مالک سامانه باید همین صندوق Gmail را با مجوز ارسال دوباره متصل کند.'});
  }
  if(mode==='phone'){
   const senders=await phoneSenders();
   return json({mode,senders,ready:senders.length>0,notice:'ابتدا یک فرستندهٔ مجاز سازمانی یا صندوق Gmail دارای مجوز ارسال متصل کنید.'});
  }
  return json({mode,from:sender(),to:request.email,ready:ready()});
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
  let subject=String(form.get('subject')||'').trim();
  const body=String(form.get('body')||'').trim();
  const key=String(form.get('key')||''),requestId=String(form.get('request_id')||''),replyId=String(form.get('reply_id')||'');
  check(to.length&&new Set([...to,...cc,...bcc]).size<=10&&subject.length<=998&&!/[\r\n]/.test(subject)&&body&&body.length<=12000,'گیرنده، موضوع و متن معتبر لازم است.',400);
  check(/^[a-f0-9-]{36}$/i.test(key)&&requestId.length<=160&&replyId.length<=160,'شناسه ارسال معتبر نیست.',400);
  const files=form.getAll('files');
  check(files.length<=5&&files.every(f=>f instanceof File&&f.size>0&&f.name.length<=180&&extensions.test(f.name)&&!/[\r\n/\\]/.test(f.name)),'حداکثر پنج پیوست با فرمت مجاز انتخاب کنید.',400);
  const attachments=files as File[];
  check(attachments.reduce((n,f)=>n+f.size,0)<=maxBytes,'مجموع پیوست‌ها باید حداکثر ۸ مگابایت باشد.',413);
  let from=sender(),mailbox:Awaited<ReturnType<typeof gmailSendingSources>>[number]|undefined;
  let original:Awaited<ReturnType<typeof gmailReplyDetails>>|undefined;
  if(requestId){
   check(!cc.length&&!bcc.length&&to.length===1,'برای پاسخ فقط یک گیرنده مجاز است.',400);
   const {mode}=await replyMode(u,requestId);
   if(mode==='gmail'){
    const origin=await replyOrigin(u,requestId);
    mailbox=origin.source;
    original=await gmailReplyDetails(origin);
    subject=original.subject;
   }else if(mode==='phone'){
    const selected=String(form.get('sender_id')||'');
    if(selected!=='organization'){
     mailbox=(await gmailSendingSources()).find(s=>s.id===selected);
     check(mailbox,'فرستنده را از فهرست صندوق‌های مجاز انتخاب کنید.',400);
    }
   }
   await authorizeOperationsEmailReply(u,requestId,body,to,subject,replyId,attachments.length>0,original?.recipient);
  }else check(allowed(u),'دسترسی ارسال پیام جدید ندارید.',403);
  if(!original)check(subject&&subject.length<=240,'موضوع معتبر لازم است.',400);
  check(await rateAllowed('ops-email:'+u.email,30),'تعداد ارسال‌ها از حد مجاز گذشته است.',429);
  const providerKey=createHash('sha256').update(u.email+':'+key).digest('hex');
  let messageId:string,sourceUrl:string;
  if(mailbox){
   from=mailbox.address;
   const files=await Promise.all(attachments.map(async file=>({name:file.name,data:Buffer.from(await file.arrayBuffer())})));
   const fingerprint=createHash('sha256').update(JSON.stringify([requestId,mailbox.id,to,subject,body,original?.messageId,files.map(file=>[file.name,createHash('sha256').update(file.data).digest('hex')])])).digest('hex');
   const gmailId=await sendGmail(mailbox,{to:to[0],subject,body,files,key:providerKey,fingerprint,original});
   messageId='gmail:'+mailbox.id+':'+gmailId;
   sourceUrl='https://mail.google.com/mail/u/'+encodeURIComponent(mailbox.address)+'/#sent/'+gmailId;
  }else{
   check(ready(),'ابتدا فرستندهٔ سازمانی را در تنظیمات سرور فعال کنید.',503);
   const response=await fetch('https://api.resend.com/emails',{
    method:'POST',headers:{Authorization:'Bearer '+process.env.SYNAPSE_OPERATIONS_RESEND_KEY,'Content-Type':'application/json','Idempotency-Key':'operations/'+providerKey},
    body:JSON.stringify({from,to,cc,bcc,subject,text:body,attachments:await Promise.all(attachments.map(async f=>({filename:f.name,content:Buffer.from(await f.arrayBuffer()).toString('base64')})))}),
    signal:AbortSignal.timeout(15000),
   }).catch(()=>null);
   check(response?.status!==401&&response?.status!==403,'سرویس ارسال، کلید یا دامنهٔ فرستندهٔ سازمانی را نپذیرفت.',503);
   check(response?.status!==429,'سقف ارسال سرویس ایمیل پر شده است. کمی بعد دوباره تلاش کنید.',503);
   check(response?.ok,'ارسال از سرویس ایمیل تأیید نشد. دوباره با همین فرم تلاش کنید.',502);
   const provider=await response!.json() as {id?:string};
   check(typeof provider.id==='string'&&/^[a-z0-9-]{1,100}$/i.test(provider.id),'سرویس ایمیل شناسه معتبری برنگرداند.',502);
   messageId=provider.id!;
   sourceUrl='https://resend.com/emails/'+messageId;
  }
  let recorded=true;
  try{
   if(requestId)await dispatchWrite(u,{action:'dispatch_reply',id:requestId,channel:'gmail',body,recipient:to[0],delivery_status:'sent',message_id:messageId,sent_at:new Date().toISOString(),sourceUrl,replyId},{from});
   else await dispatchCreate(u,{title:subject,sourceBody:body,channel:'gmail',direction:'outbound',email:to[0],recipient:to.join(', '),sourceUrl,sourceKey:'ops-email:'+messageId,noContentMatch:true,sender:from,delivery_status:'sent',message_id:messageId},true);
  }catch{recorded=false;}
  return Response.json({ok:true,recorded,emailId:messageId},{headers:{'Cache-Control':'no-store'}});
 }catch(error){
  const failure=error as {status?:number;message?:string};
  return json({error:failure.status?failure.message:'ارسال ایمیل انجام نشد.'},failure.status||500);
 }
}
