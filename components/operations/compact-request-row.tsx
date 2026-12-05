import type {ReactNode} from 'react';
import Link from 'next/link';
import {FileText, Globe, Mail, MessageSquare, LayoutGrid, Phone} from 'lucide-react';
import {tehranDay} from '../../lib/operations-date-filter';
import './compact-request-row.css';

type Row = {
 title:string; source:string; channel?:string; responsibility?:string;
 registeredAt:string; due?:string; status:string; answered?:boolean;
 href?:string; onOpen?:()=>void; selection?:ReactNode; secondaryAction?:ReactNode;
};

const icons={gmail:Mail,phone:Phone,website:Globe,ticket:MessageSquare,portal:LayoutGrid};
const dates=new Intl.DateTimeFormat('fa-IR',{day:'numeric',month:'short',timeZone:'Asia/Tehran'});
function dayLabel(value?:string){
 if(!value)return '—';
 const parsed=new Date(value);
 return Number.isFinite(parsed.getTime())?dates.format(parsed):'—';
}

export function CompactRequestRow(row:Row){
 const Icon=icons[row.channel as keyof typeof icons]||FileText;
 const closed=/بسته|تکمیل|انجام‌شده|مختومه/.test(row.status);
 const overdue=!!row.due&&/^\d{4}-\d{2}-\d{2}$/.test(row.due)&&row.due<tehranDay()&&!closed;
 const reviewing=/بررسی|پیگیری|در حال/.test(row.status);
 const tone=row.answered?'answered':overdue?'overdue':reviewing?'review':row.answered===false&&!closed?'pending':'neutral';
 const status=row.status==='ارسال شد'?row.status:tone==='answered'?'پاسخ داده شد':tone==='overdue'?'موعد گذشته':tone==='review'?'در حال بررسی':tone==='pending'?'نیازمند پاسخ':row.status;
 const content=<>
  <span className="compact-request-origin" data-channel={row.channel} title={row.source}><Icon size={15} aria-hidden="true"/><span>{row.source}</span></span>
  <strong className="compact-request-title" dir="auto" title={row.title}>{row.title}</strong>
  <span className="compact-request-status" title={status===row.status?status:status+' · '+row.status}>{status}</span>
  <time title={row.registeredAt} dateTime={row.registeredAt}>{dayLabel(row.registeredAt)}</time>
  <span className="compact-request-responsibility" dir="auto" title={row.responsibility}>{row.responsibility||'—'}</span>
 </>;
 return <div dir="rtl" className="compact-request-row" data-tone={tone}>
  {row.href?<Link className="compact-request-open" href={row.href}>{content}</Link>:
   <button type="button" className="compact-request-open" onClick={row.onOpen}>{content}</button>}
  {row.selection||row.secondaryAction?<span className="compact-request-selection">{row.selection}{row.secondaryAction}</span>:null}
 </div>;
}

export function CompactRequestHeading({dateLabel='تاریخ ثبت'}:{dateLabel?:string}){
 return <div className="compact-request-heading" dir="rtl" aria-hidden="true">
  <div><span>منبع</span><span>عنوان</span><span>وضعیت</span><span>{dateLabel}</span><span>نام مسئول</span></div>
 </div>;
}

export function RequestMailboxLinks({active}:{active?:'inbox'|'sent'}){
 return <nav className="compact-mailbox-links" aria-label="صندوق پیام‌ها" dir="rtl">
  <Link className={active==='inbox'?'primary':'secondary'} aria-current={active==='inbox'?'page':undefined} href="/operations">ورودی‌ها</Link>
  <Link className={active==='sent'?'primary':'secondary'} aria-current={active==='sent'?'page':undefined} href="/operations?direction=outbound">ارسال‌شده‌ها</Link>
 </nav>;
}
