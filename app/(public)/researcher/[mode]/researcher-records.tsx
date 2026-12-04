import Link from 'next/link';
import {Archive,ClipboardList,FileText,Headset,MessagesSquare,Package,Wallet} from 'lucide-react';
import {readResearcherCases} from '../../../../lib/researcher-cases';
import {readResearcherCorrespondence} from '../../../../lib/researcher-correspondence';
import {ResearcherHistory} from './researcher-history';
import css from './dashboard-home.module.css';
import styles from '../../public.module.css';

const cards=[
 ['orders','سفارش‌های خدمات',ClipboardList,'blue'],['samples','برگه‌های نمونه',Package,'amber'],
 ['tickets','تیکت‌های پشتیبانی',Headset,'violet'],['messages','مکاتبات',MessagesSquare,'teal'],
 ['invoices','فاکتورها',FileText,'blue'],['payments','سوابق مالی',Wallet,'green'],
] as const;
const date=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{dateStyle:'medium',timeZone:'Asia/Tehran'});
const money=new Intl.NumberFormat('fa-IR');

export default async function ResearcherRecords({accountId,category}:{accountId:string;category?:string}){
 const selected=cards.find(([id])=>id===category)?.[0]||'orders';
 return <div className={css.caseWorkspace}>
  <h1 className={css.recordTitle}><Archive aria-hidden="true"/> سوابق اجرایی من</h1>
  <nav className={css.recordCards} aria-label="دسته‌بندی سوابق">{cards.map(([id,label,Icon,tone])=>
   <Link href={'/researcher/account?section=records&record='+id} key={id} data-tone={tone} aria-current={selected===id?'page':undefined}>
    <Icon aria-hidden="true"/><strong>{label}</strong>
   </Link>)}</nav>
  <section className={css.panel}>
   {selected==='orders'||selected==='samples'||selected==='tickets'
    ?<ResearcherHistory accountId={accountId} kind={selected==='orders'?'order':selected==='samples'?'sample':'ticket'} archive/>
    :<RecordDetails accountId={accountId} kind={selected}/>}
  </section>
 </div>;
}

async function RecordDetails({accountId,kind}:{accountId:string;kind:'messages'|'invoices'|'payments'}){
 try{
  if(kind==='messages'){
   const messages=await readResearcherCorrespondence(accountId);
   return <><h2>مکاتبات من و پژوهشکده</h2>{messages.length
    ?messages.map(message=><details className={css.caseModule} key={message.id}><summary>{message.title} · {message.direction==='inbound'?'پیام من':'پاسخ پژوهشکده'} · {date.format(new Date(message.created_at))}</summary>
     {message.tracking_code&&<p>کد پیگیری <bdi>{message.tracking_code}</bdi></p>}
     <p className={styles.researcherDescription}>{message.body}</p>
    </details>):<p>مکاتبه‌ای برای نمایش در حساب شما ثبت نشده است.</p>}</>;
  }
  const cases=await readResearcherCases(accountId);
  const projects=new Map<string,any>();
  for(const item of cases){
   for(const project of item.projects)projects.set(project.id,project);
  }
  const invoices=[...projects.values()].filter(project=>project.finance.number||project.invoices.length);
  return <><h2>{kind==='invoices'?'فاکتورها':'سوابق مالی'}</h2>{invoices.length?invoices.map(project=>
   <section key={project.id} className={css.caseModule}><h3>{project.title} · {project.finance.number||'فاکتور بدون شماره'}</h3>
    {kind==='invoices'?project.invoices.length?<ul>{project.invoices.map((file:{id:string;name:string})=>
     <li key={file.id}><a href={'/api/researcher/results?'+new URLSearchParams({project:project.id,file:file.id,kind:'invoice'})}>{file.name}</a></li>)}</ul>:<p>PDF فاکتور منتشر نشده است.</p>
    :<><p>ماندهٔ فاکتور {project.finance.balance==null?'تعیین نشده':money.format(project.finance.balance)+' ریال'}</p>
     {project.finance.receipts.length?<ul>{project.finance.receipts.map((receipt:any)=><li key={receipt.id}>{receipt.kind==='refund'?'استرداد':'دریافت'} · {money.format(Number(receipt.amount_rial))} ریال · {receipt.paid_at?date.format(new Date(receipt.paid_at)):'—'}{receipt.reference?' · '+receipt.reference:''} · {receipt.status==='verified'?'تأییدشده':receipt.status==='reported'?'در انتظار تأیید':'تأیید نشده'}</li>)}</ul>:<p>تراکنش تأییدشده‌ای ثبت نشده است.</p>}</>}
   </section>):<p>فاکتوری در پرونده‌های شما ثبت نشده است.</p>}</>;
 }catch(error){
  console.error('Unable to load researcher records',error);
  return <p role="alert">بارگذاری سوابق این بخش انجام نشد.</p>;
 }
}
