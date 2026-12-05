import {useEffect,useState} from 'react';
import {ResearcherOrderReport} from '../researcher-order-report';
import {storedResearcherOrderReport} from '../../lib/researcher-order-report';
import {OperationHistory} from './operation-history';
import Link from 'next/link';
import {Phone} from 'lucide-react';
import {communicationChannels} from '../../lib/communication-policy';
import {receiptDateLabel} from '../../lib/operations-date-filter';

type Message={id:string;direction:string;body:string;delivery_status:string;created_by:string;created_at:string;channel?:string;sender?:string;recipient?:string;files?:string[]};
type Event={id:string;action:string;body:string;actor:string;created_at:string};
export type ConversationTab='thread'|'files'|'history'|'followup';
type Props={
 tab?:ConversationTab;
 item:any; ready:boolean; sourceVisible:boolean; communications:Message[]; events:Event[];
 responsibility?:string; assignedTo:string; nameOf:(id:string)=>string; phoneHref:(number:string)=>string;
 canOpenLab:boolean; readOnly?:boolean; canDraft:boolean; busy:boolean; feedback:string; comment:string;
 sendLabel?:string; onSendResponse?:(draft?:{id:string;body:string})=>void; onComment:(text:string)=>void; onHistory:()=>void; onReply:(draft:boolean)=>Promise<void>;
};

const messageDate=new Intl.DateTimeFormat('fa-IR',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Tehran'});
function formatDate(value:string){
 const stamp=new Date(value);
 return Number.isFinite(stamp.getTime())?messageDate.format(stamp):'';
}

export default function OperationsConversation({item,ready,sourceVisible,communications,events,responsibility,assignedTo,nameOf,phoneHref,canOpenLab,readOnly,canDraft,busy,feedback,comment,onComment,onHistory,onReply,onSendResponse,sendLabel,tab}:Props){
 const [mail,setMail]=useState<{id:string;body:string;available:boolean}>();
 const gmail=!readOnly&&ready&&sourceVisible&&item.direction!=='outbound'&&(item.channel==='gmail'||item.source_type==='gmail');
 useEffect(()=>{
  if(!gmail)return;
  const controller=new AbortController();
  const id=item.id;
  fetch('/api/operations/original-message?id='+encodeURIComponent(id),{cache:'no-store',signal:controller.signal})
   .then(async response=>response.ok?await response.json() as {body:string;available:boolean}:{body:'',available:false})
   .then(result=>{if(!controller.signal.aborted)setMail({id,...result})})
   .catch(()=>{if(!controller.signal.aborted)setMail({id,body:'',available:false})});
  return ()=>controller.abort();
 },[gmail,item.id]);
 if(!ready)return <p role={feedback?'alert':'status'}>{feedback||'در حال دریافت پیام…'}</p>;
 if(!sourceVisible)return <p>متن این پیام فقط برای واحد مجاز قابل مشاهده است.</p>;

 const report=storedResearcherOrderReport(item.sourceLabels?.scientific_order);
 const savedOriginal=item.sourceBody?.trim();
 const matchingMail=mail?.id===item.id?mail:undefined;
 const original=matchingMail?.body||savedOriginal;
 const channel=communicationChannels.find(c=>c.id===item.channel)?.name;
 const contact=item.email||item.phone;
 const source=/^https?:\/\//i.test(item.sourceUrl||'')?item.sourceUrl:'';
 const phone=phoneHref(item.phone);
 const originalIndex=communications.findIndex(message=>message.direction===(item.direction||'inbound')&&message.body?.trim()===savedOriginal);
 const originalMessage=originalIndex>=0?communications[originalIndex]:null;
 const thread=[
  ...communications.filter((message,index)=>index!==originalIndex&&message.body?.trim()).map(message=>({
   id:message.id,
   body:message.body,
   kind:message.direction==='inbound'?'inbound':message.direction==='internal'?'internal':message.delivery_status==='draft'?'draft':message.delivery_status==='sent'?'sent':'outbound',
   actor:message.direction==='inbound'?item.clientName||'مخاطب':nameOf(message.created_by),
   at:message.created_at,
   delivery:message.delivery_status==='sent'?[message.channel==='website'?'کارتابل پژوهشگر':message.channel==='gmail'?'ایمیل':communicationChannels.find(c=>c.id===message.channel)?.name,message.sender,message.channel!=='website'?message.recipient:''].filter(Boolean).join(' · '):'',
   files:message.files||[],
  })),
  ...events.filter(event=>event.action==='comment'&&event.body?.trim()).map(event=>({id:event.id,body:event.body,kind:'internal',actor:nameOf(event.actor),at:event.created_at,delivery:'',files:[]})),
 ].sort((a,b)=>a.at.localeCompare(b.at));
 const kinds:Record<string,string>={inbound:'پیام مخاطب',internal:'یادداشت داخلی',draft:'پیش‌نویس پاسخ',sent:'پاسخ ارسال‌شده',outbound:'پاسخ ثبت‌شده'};
 const attachments=<>
  {item.attachments?.map((a:any,i:number)=><li key={'original-'+i}>{!readOnly&&a.id&&[1,2].includes(Number(item.sourceLabels?.ticket_v))?
   <a href={'/api/ticket-support/files?ticket_id='+encodeURIComponent(item.id)+'&file_id='+encodeURIComponent(a.id)}>{a.filename||'پیوست خصوصی'}</a>:
   a.filename||a.name||'پیوست'}</li>)}
  {communications.flatMap(message=>(message.files||[]).map((file,i)=><li key={message.id+'-'+i}>{file}</li>))}
 </>;
 if(tab==='history')return <OperationHistory events={events} expanded/>;
 if(tab==='files')return <section className="ops-conversation"><h3>پیوست‌های گفت‌وگو</h3>
  {item.attachments?.length||communications.some(message=>message.files?.length)?<ul className="ops-message-files">{attachments}</ul>:<p>پیوستی ثبت نشده است.</p>}
 </section>;
 if(tab==='followup')return null;
 return <div className="ops-conversation">
  {!tab&&<div className="ops-contact-bar">
   <strong dir="auto">{item.clientName||'مخاطب'}</strong>
   {phone?<a href={phone} dir="ltr"><Phone size={13}/>{item.phone}</a>:item.phone&&<bdi>{item.phone}</bdi>}
   {item.email&&<bdi>{item.email}</bdi>}
   {report.length>0&&item.tracking_code&&<span>کد پیگیری <bdi>{item.tracking_code}</bdi></span>}
   {item.reference&&<span>شماره سفارش <bdi>{item.reference}</bdi></span>}
   <span className="ops-conversation-role">{[...new Set([responsibility,assignedTo].filter(Boolean))].join(' · ')}</span>
  </div>}

  <div className="ops-thread" aria-label="گفتگوی پیام">
   <article className="ops-message" data-kind="original">
    <header><strong>{item.direction==='outbound'?'پیام ارسالی':'پیام اصلی'}</strong><small>{[channel,receiptDateLabel(item)].filter(Boolean).join(' · ')}</small></header>
    {original&&<p dir="auto">{original}</p>}
    {originalMessage?.direction==='outbound'&&originalMessage.recipient&&<small dir="auto">{originalMessage.sender} · {originalMessage.recipient}</small>}
    {!!originalMessage?.files?.length&&<ul className="ops-message-files">{originalMessage.files.map((file,i)=><li key={i}>{file}</li>)}</ul>}
    {report.length>0&&<ResearcherOrderReport rows={report}/>}
    {!original&&!report.length&&<p>متن پیام ثبت نشده است.</p>}
    {gmail&&!matchingMail&&<small role="status">در حال دریافت متن اصلی از Gmail…</small>}
    {gmail&&matchingMail&&!matchingMail.available&&<small>نسخهٔ ثبت‌شده نمایش داده می‌شود. در صورت ناقص بودن، منبع اصلی را باز کنید.</small>}
    {item.attachments?.length>0&&<ul className="ops-message-files">{item.attachments.map((a:any,i:number)=><li key={i}>{!readOnly&&a.id&&[1,2].includes(Number(item.sourceLabels?.ticket_v))?
     <a href={'/api/ticket-support/files?ticket_id='+encodeURIComponent(item.id)+'&file_id='+encodeURIComponent(a.id)}>{a.filename||'پیوست خصوصی'}</a>:
     a.filename||a.name||'پیوست'}</li>)}</ul>}
   </article>

   {thread.map(message=><article className="ops-message" data-kind={message.kind} key={message.id}>
    <header><strong>{kinds[message.kind]} · {message.actor}</strong><small>{formatDate(message.at)}</small></header>
    {message.delivery&&<small dir="auto">{message.delivery}</small>}
    <p dir="auto">{message.body}</p>
    {!!message.files.length&&<ul className="ops-message-files">{message.files.map((file,i)=><li key={i}>{file}</li>)}</ul>}
    {message.kind==='draft'&&onSendResponse&&<button type="button" className="secondary" disabled={busy}
     onClick={()=>onSendResponse({id:message.id,body:message.body})}>ارسال این پیش‌نویس</button>}
   </article>)}
  </div>

  {!readOnly&&<form className="ops-reply" onSubmit={e=>{e.preventDefault();void onReply(canDraft)}}>
   <div className="ops-reply-heading"><label htmlFor="ops-reply-body">{canDraft?'پاسخ جدید':'یادداشت داخلی'}</label>
    {onSendResponse&&<span>روش ارسال <b>{sendLabel?.includes('کارتابل')?'تیکت کارتابل':'ایمیل'}</b></span>}
   </div>
   <textarea id="ops-reply-body" required rows={3} maxLength={12000} value={comment} onChange={e=>onComment(e.target.value)}/>
   <div className="ops-reply-actions">
    {onSendResponse&&<button className="primary"  type="button" disabled={busy||sendLabel==='ارسال پاسخ به کارتابل پژوهشگر'&&!comment.trim()} onClick={()=>onSendResponse()}>{tab?'ارسال پاسخ':sendLabel}</button>}
    {tab&&onSendResponse&&!sendLabel?.includes('کارتابل')&&<button type="button" className="secondary" disabled={busy} onClick={()=>onSendResponse()}>پیوست ایمیل</button>}
    <button className={onSendResponse?'secondary':'primary'} disabled={busy||!comment.trim()}>{canDraft?'ذخیره پیش‌نویس پاسخ':'ثبت یادداشت داخلی'}</button>
    {canDraft&&<button className="secondary" type="button" disabled={busy||!comment.trim()} onClick={()=>void onReply(false)}>ثبت یادداشت داخلی</button>}

   </div>
   {feedback&&<p role="alert" className="error-banner">{feedback}</p>}
  </form>}
   <details className="ops-related-links"><summary>اطلاعات و لینک‌های مرتبط</summary><nav className="ops-message-links" aria-label="پیوندهای پیام">
    {source&&<a href={source} target="_blank" rel="noopener noreferrer">باز کردن منبع اصلی ↗</a>}
    {canOpenLab&&<Link href={'/laboratories?operation='+encodeURIComponent(item.id)}>پرونده آزمایشگاهی و پذیرش نمونه</Link>}
    {contact&&<Link onClick={onHistory} href={'/operations?view=history&contact='+encodeURIComponent(contact)}>سوابق همین مشتری</Link>}
   </nav></details>
  {!tab&&<OperationHistory events={events}/>}
 </div>;
}
