import type {ReactNode} from 'react';
import Link from 'next/link';
import {CalendarDays, ChevronDown, Globe, Inbox, Mail, MessageSquare, MessageSquareText, Clock, Phone, Send, Trash2} from 'lucide-react';
import {communicationChannels} from '../../lib/communication-policy';

type Folder='inbox'|'sent'|'trash';
type Props={folder:Folder;channel:string;owner:boolean;dateLabel:string;calendar:ReactNode;counts?:Record<string,number>|null;followup:string;onNavigate?:()=>void};
const incoming=[
 {id:'phone',label:'تماس‌های ورودی',icon:Phone,count:'phone'},
 {id:'portal',label:'تیکت‌های ورودی',icon:MessageSquare,count:'portal'},
 {id:'website-forms',label:'ورودی‌های سایت',icon:Globe,count:'website'},
 {id:'gmail',label:'ایمیل‌های دریافتی',icon:Mail,count:'gmail'},
];
const outgoing=[
 {id:'gmail',label:'ایمیل‌های ارسالی',icon:Mail,count:'sent_gmail'},
 {id:'sms',label:'پیامک‌های ارسالی',icon:MessageSquareText,count:'sent_sms'},
 {id:'website',label:'تیکت‌های ارسالی',icon:MessageSquare,count:'sent_website'},
 {id:'phone',label:'تماس‌های خروجی',icon:Phone,count:'sent_phone'},
];

const otherSources=communicationChannels.filter(({id})=>!['phone','website','gmail'].includes(id));

export function ReceptionMailbox({folder,channel,owner,dateLabel,calendar,counts,followup,onNavigate}:Props){
 const otherSelected=folder==='inbox'&&(channel==='other'||otherSources.some(source=>source.id===channel));
 const badge=(key:string)=><small className="reception-folder-count">{counts?Number(counts[key]||0).toLocaleString('fa-IR'):'—'}</small>;
 function folderUrl(target:Folder,source='',filter=''){
  const query=new URLSearchParams();
  if(target==='sent')query.set('direction','outbound');
  if(target==='trash')query.set('archive','1');
  if(source)query.set('channel',source);
  if(filter)query.set('followup',filter);
  return '/operations'+(query.size?'?'+query.toString():'');
 }
 const sourceLinks=(target:Folder,sources:typeof incoming)=>sources.map(({id,label,icon:Icon,count})=><Link onClick={onNavigate} key={id}
   href={folderUrl(target,id)} aria-current={folder===target&&channel===id?'page':undefined}>
   <Icon size={15}/><span>{label}</span>{badge(count)}
 </Link>);
 return <aside className="reception-mailbox" dir="rtl">
  <details className="ops-reception-calendar">
   <summary><CalendarDays size={16}/> <span>تاریخ</span><small>{dateLabel}</small></summary>
   {calendar}
  </details>
  <nav aria-label="صندوق پیام‌ها">
   <Link onClick={onNavigate} href={folderUrl('inbox')} aria-current={folder==='inbox'&&!channel&&!followup?'page':undefined}><Inbox size={18}/><strong>کل ورودی‌ها</strong>{badge('inbox')}</Link>
   <div className="reception-mailbox-sources reception-incoming-sources">
    {sourceLinks('inbox',incoming)}
    <Link onClick={onNavigate} href={folderUrl('inbox','','unanswered')} aria-current={folder==='inbox'&&followup==='unanswered'?'page':undefined} className="reception-needs-reply"><Clock size={15}/><span>نیازمند پاسخ</span>{badge('unanswered')}</Link>
    <details key={folder+':'+channel} className="reception-other-sources" open={otherSelected}>
     <summary data-selected={otherSelected}><MessageSquareText size={15}/><span>سایر منابع</span>{badge('other')}<ChevronDown size={13} className="reception-sources-chevron" aria-hidden="true"/></summary>
     <div className="reception-other-links">
      <Link onClick={onNavigate} href={folderUrl('inbox','other')} aria-current={folder==='inbox'&&channel==='other'?'page':undefined}><Inbox size={13}/><span>همهٔ سایر منابع</span></Link>
      {otherSources.map(source=><Link key={source.id} onClick={onNavigate} href={folderUrl('inbox',source.id)} aria-current={folder==='inbox'&&channel===source.id?'page':undefined}><MessageSquare size={13}/><span>{source.name}</span></Link>)}
     </div>
    </details>
   </div>
   <Link onClick={onNavigate} href={folderUrl('sent')} aria-current={folder==='sent'&&!channel?'page':undefined}><Send size={18}/><strong>کل ارسال‌ها</strong>{badge('sent')}</Link>
   <div className="reception-mailbox-sources">{sourceLinks('sent',outgoing)}</div>
   {owner&&<Link onClick={onNavigate} href={folderUrl('trash')} aria-current={folder==='trash'?'page':undefined}><Trash2 size={18}/><strong>حذف‌شده‌ها</strong>{badge('trash')}</Link>}
  </nav>
 </aside>;
}
