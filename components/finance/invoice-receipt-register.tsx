'use client';

import {Fragment,useMemo,useState} from 'react';
import {Check,Plus,X} from 'lucide-react';
import {receiptsForDocument} from '../../lib/invoice-allocations';
import {incomingISO} from '../../lib/incoming-dates';
import styles from './invoice-receipt-register.module.css';

const fa=new Intl.NumberFormat('fa-IR');
const percent=new Intl.NumberFormat('fa-IR',{style:'percent',maximumFractionDigits:1});
const dateFormat=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{dateStyle:'short',timeZone:'UTC'});
const monthFormat=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{year:'numeric',month:'long',timeZone:'UTC'});
const normalize=(value:unknown)=>String(value??'').toLowerCase().replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)-(c<'۰'?1632:1776))).replace(/ي/g,'ی').replace(/ك/g,'ک').trim();

function dateValue(value:string) {
 const raw=normalize(value);
 const timestamp=raw.match(/^\d{4}-\d{2}-\d{2}(?=t| |$)/)?.[0];
 let iso=timestamp;
 if(!iso&&/^\d{2,4}\/\d{1,2}\/\d{1,2}$/.test(raw)){
  try{iso=incomingISO(raw.replace(/^(\d{2})\//,'13$1/'));}catch{return null;}
 }
 const date=iso?new Date(iso+'T12:00:00Z'):null;
 return date&&Number.isFinite(date.getTime())?date:null;
}
function paymentDate(value:string){const date=dateValue(value);return date?dateFormat.format(date):value||'—'}

export default function InvoiceReceiptRegister({data,onAdd,onOpen}:{data:any;onAdd:(id:string)=>void;onOpen:(id:string)=>void}) {
 const [view,setView]=useState<'invoice'|'payment'>('invoice');
 const [query,setQuery]=useState('');
 const [month,setMonth]=useState('');
 const [bank,setBank]=useState('');
 const [dateOrder,setDateOrder]=useState('newest');
 const rows=useMemo(()=>data.documents.filter((doc:any)=>doc.kind==='invoice'&&doc.status==='issued').map((doc:any)=>{
  const receipts=receiptsForDocument(data.transactions,data.events,doc.id)
   .filter(t=>t.kind==='receipt'&&t.status!=='void')
   .sort((a,b)=>(dateValue(a.paid_at)?.getTime()??0)-(dateValue(b.paid_at)?.getTime()??0)||String(a.created_at||'').localeCompare(String(b.created_at||''))||String(a.id).localeCompare(String(b.id)));
  const total=doc.totals.total*10;
  let cumulative=0;
  const payments=receipts.map((receipt,index)=>{
   if(receipt.status==='verified')cumulative+=receipt.amount_rial;
   const date=dateValue(receipt.paid_at);
   return {...receipt,index:index+1,month:date?monthFormat.format(date):'تاریخ نامشخص',sortDate:date?.getTime()??0,
    kind:receipt.status==='verified'&&total>0&&cumulative-receipt.amount_rial<total&&cumulative>=total&&doc.paid_rial>=total?'تسویه':index===0?'پیش‌پرداخت اولیه':'پرداخت '+fa.format(index+1)};
  });
  return {doc,total,paid:Number(doc.paid_rial),payments};
 }),[data]);
 const matches=rows.filter(({doc}:any)=>[doc.number,doc.payload.client,doc.payload.contact].some(value=>normalize(value).includes(normalize(query))));
 const allPayments=matches.flatMap((row:any)=>row.payments.map((payment:any)=>({row,payment})));
 const periods=[...new Set<string>(allPayments.slice().sort((a:any,b:any)=>b.payment.sortDate-a.payment.sortDate).map(({payment}:any)=>payment.month))];
 const accounts=[...new Set<string>(allPayments.map(({payment}:any)=>payment.account).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fa'));
 const visiblePayments=allPayments.filter(({payment}:any)=>(!month||payment.month===month)&&(!bank||payment.account===bank))
  .sort((a:any,b:any)=>(dateOrder==='newest'?-1:1)*(a.payment.sortDate-b.payment.sortDate));
 const visibleInvoices=matches.slice().sort((a:any,b:any)=>(dateOrder==='newest'?-1:1)*String(a.doc.issued_at||a.doc.created_at||'').localeCompare(String(b.doc.issued_at||b.doc.created_at||'')));
 return <section className={styles.register} aria-label="دفتر واریزی پژوهشگران">
  <div className={styles.top}><div><h2>دفتر واریزی پژوهشگران</h2><p>مبالغ به ریال‌اند. جمع واریز پس از کسر استردادهای تأییدشده محاسبه می‌شود.</p></div>
   <div className={styles.tabs}><button type="button" aria-pressed={view==='invoice'} onClick={()=>setView('invoice')}>خلاصه فاکتورها</button><button type="button" aria-pressed={view==='payment'} onClick={()=>setView('payment')}>ریز واریزی‌ها</button></div>
  </div>
  <div className={styles.filters}>
   <label>جست‌وجو<input value={query} onChange={e=>{setQuery(e.target.value);setMonth('');setBank('')}} placeholder="نام مشتری، تلفن یا شماره فاکتور"/></label>
   {view==='payment'&&<><label>ماه و سال<select value={month} onChange={e=>setMonth(e.target.value)}><option value="">همه ماه‌ها</option>{periods.map(p=><option key={p}>{p}</option>)}</select></label>
   <label>محل پرداخت<select value={bank} onChange={e=>setBank(e.target.value)}><option value="">همه حساب‌ها</option>{accounts.map(a=><option key={a}>{a}</option>)}</select></label></>}
   <label>ترتیب تاریخ<select value={dateOrder} onChange={e=>setDateOrder(e.target.value)}><option value="newest">جدیدترین</option><option value="oldest">قدیمی‌ترین</option></select></label>
  </div>
  <div className={styles.scroll} tabIndex={0} aria-label="جدول واریزی‌ها">
   {view==='invoice'?<table><thead><tr>{['ردیف','نام مشتری','تلفن','شماره فاکتور','مبلغ فاکتور',...[1,2,3,4].flatMap(n=>['تاریخ پرداخت '+fa.format(n),'مبلغ پرداخت '+fa.format(n)]),'اقساط بیشتر','مجموع واریز','٪ واریز','مانده بدهی','تسویه'].map(h=><th scope="col" key={h}>{h}</th>)}</tr></thead><tbody>
    {visibleInvoices.map(({doc,total,paid,payments}:any,i:number)=>{
     const settled=total>0&&paid>=total;
     return <tr key={doc.id}><td>{fa.format(i+1)}</td><td>{doc.payload.client}</td><td><bdi>{doc.payload.contact||'—'}</bdi></td><td><button type="button" className={styles.invoice} onClick={()=>onOpen(doc.id)}><bdi>{doc.number}</bdi></button></td><td>{fa.format(total)}</td>
      {[0,1,2,3].map(n=>{const p=payments[n];return <Fragment key={n}><td>{p?paymentDate(p.paid_at):'—'}</td><td>{p?fa.format(p.amount_rial):'—'}{p?.status==='reported'&&<small>منتظر تأیید</small>}</td></Fragment>})}
      <td>{payments.length>4&&<details><summary>{fa.format(payments.length-4)} پرداخت دیگر</summary>{payments.slice(4).map((p:any)=><div key={p.id}>{paymentDate(p.paid_at)} · {fa.format(p.amount_rial)}{p.status==='reported'?' · منتظر تأیید':''}</div>)}</details>}<button type="button" className={styles.add} onClick={()=>onAdd(doc.id)}><Plus size={14}/> واریز</button></td>
      <td>{fa.format(paid)}</td><td>{total>0?percent.format(paid/total):'—'}</td><td>{fa.format(Math.max(0,total-paid))}{paid>total&&<small>مازاد {fa.format(paid-total)}</small>}</td>
      <td>{settled?<span className={styles.settled}><Check size={15}/> تسویه</span>:<span className={styles.open}><X size={15}/> باز</span>}</td></tr>;
    })}
   </tbody></table>:<table><thead><tr>{['ردیف','مشتری','فاکتور','مبلغ فاکتور','تاریخ واریز','مبلغ واریز','مرحله پرداخت','٪ از فاکتور','محل پرداخت','وضعیت'].map(h=><th scope="col" key={h}>{h}</th>)}</tr></thead><tbody>
    {visiblePayments.map(({row,payment}:any,i:number)=><tr key={row.doc.id+':'+payment.id}><td>{fa.format(i+1)}</td><td>{row.doc.payload.client}</td><td><button type="button" className={styles.invoice} onClick={()=>onOpen(row.doc.id)}><bdi>{row.doc.number}</bdi></button></td><td>{fa.format(row.total)}</td><td>{paymentDate(payment.paid_at)}</td><td>{fa.format(payment.amount_rial)}</td><td>{payment.kind}</td><td>{row.total>0?percent.format(payment.amount_rial/row.total):'—'}</td><td>{payment.account||'—'}</td><td>{payment.status==='verified'?'تأییدشده':'منتظر تأیید'}</td></tr>)}
   </tbody></table>}
   {!(view==='invoice'?visibleInvoices:visiblePayments).length&&<p className={styles.empty}>موردی مطابق فیلترها پیدا نشد.</p>}
  </div>
 </section>;
}
