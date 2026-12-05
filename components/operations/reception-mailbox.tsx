import type {ReactNode} from 'react';
import Link from 'next/link';
import {CalendarDays, Globe, Inbox, Mail, MessageSquare, Phone, Send, Trash2} from 'lucide-react';
import {communicationChannels} from '../../lib/communication-policy';

type Folder='inbox'|'sent'|'trash';
type Props={folder:Folder;channel:string;owner:boolean;dateLabel:string;calendar:ReactNode};
const incoming=[
 {id:'gmail', label:'ایمیل‌ها', icon:Mail},
 {id:'portal', label:'تیکت‌های پژوهشگر', icon:MessageSquare},
 {id:'phone', label:'تماس‌های ثبت‌شده', icon:Phone},
 {id:'website-forms', label:'فرم‌های سایت', icon:Globe},
];
const outgoing=[
 {id:'gmail', label:'ایمیل‌های ارسال‌شده', icon:Mail},
 {id:'website', label:'پاسخ‌های کارتابل', icon:MessageSquare},
];

export function ReceptionMailbox({folder,channel,owner,dateLabel,calendar}:Props){
 function folderUrl(target:Folder,source=''){
  const query=new URLSearchParams();
  if(target==='sent')query.set('direction','outbound');
  if(target==='trash')query.set('archive','1');
  if(source)query.set('channel',source);
  return '/operations'+(query.size?'?'+query.toString():'');
 }
 const sourceLinks=(target:Folder,sources:typeof incoming)=>sources.map(({id,label,icon:Icon})=><Link key={id}
   href={folderUrl(target,id)} aria-current={folder===target&&channel===id?'page':undefined}>
   <Icon size={15}/><span>{label}</span>
 </Link>);
 return <aside className="reception-mailbox" dir="rtl">
  <details className="ops-reception-calendar">
   <summary><CalendarDays size={16}/> <span>تاریخ</span><small>{dateLabel}</small></summary>
   {calendar}
  </details>
  <nav aria-label="صندوق پیام‌ها">
   <Link href={folderUrl('inbox')} aria-current={folder==='inbox'&&!channel?'page':undefined}><Inbox size={18}/><strong>کل ورودی‌ها</strong><small>Inbox</small></Link>
   <div className="reception-mailbox-sources">
    {sourceLinks('inbox',incoming)}
    <details open={folder==='inbox'&&!!channel&&!incoming.some(source=>source.id===channel)}>
     <summary>سایر منابع</summary>
     {sourceLinks('inbox',communicationChannels.filter(({id})=>!['gmail','phone','website'].includes(id)).map(({id,name})=>({id,label:name,icon:MessageSquare})))}
    </details>
   </div>
   <Link href={folderUrl('sent')} aria-current={folder==='sent'&&!channel?'page':undefined}><Send size={18}/><strong>ارسال‌شده‌ها</strong><small>Sent</small></Link>
   <div className="reception-mailbox-sources">{sourceLinks('sent',outgoing)}</div>
   {owner&&<Link href={folderUrl('trash')} aria-current={folder==='trash'?'page':undefined}><Trash2 size={18}/><strong>حذف‌شده‌ها</strong></Link>}
  </nav>
 </aside>;
}
