'use client';

import {Fragment,useMemo,useState} from 'react';
import {receiptsForDocument} from '../../lib/invoice-allocations';
import {incomingISO} from '../../lib/incoming-dates';
import PersianDateInput from './persian-date-input';
import styles from './invoice-receipt-register.module.css';

const fa=new Intl.NumberFormat('fa-IR');
const percent=new Intl.NumberFormat('fa-IR',{style:'percent',maximumFractionDigits:1});
const dateFormat=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{dateStyle:'short',timeZone:'UTC'});
const normalize=(value:unknown)=>String(value??'').toLowerCase().replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)-(c<'۰'?1632:1776))).replace(/ي/g,'ی').replace(/ك/g,'ک').trim();

function formatMoneyInput(event:React.FocusEvent<HTMLInputElement>){
 const input=event.currentTarget;
 const value=normalize(input.value).replace(/[,٬]/g,'');
 if(/^\d+$/.test(value)&&Number.isSafeInteger(Number(value)))input.value=fa.format(Number(value));
}
function dateValue(value:string) {
 const raw=normalize(value);
 const timestamp=raw.match(/^\d{4}-\d{2}-\d{2}(?=t| |$)/)?.[0];
 let iso=timestamp;
 if(!iso&&/^\d{2,4}\/\d{1,2}\/\d{1,2}$/.test(raw)){
  try{iso=incomingISO(raw.replace(/^(\d{2})\//,'13$1/'));}catch{return null;}
 }
 const date=iso?new Date(iso+'T12:00:00Z'):null;
 return date&&Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===iso?date:null;
}
function paymentDate(value:string){const date=dateValue(value);return date?dateFormat.format(date):value||'—'}

type Entry={entry_key:string;id?:string;revision?:number;invoice_number:string;document_id:string;expected_document_revision?:number;paid_at:string;amount:string;account:string;reference:string;installment_stage:number|'settlement';declared_status:string;receipt_details:{customer:string;phone:string;invoice_total_rial:number}};
const stageLabel=(stage:number|string)=>stage==='settlement'?'تسویه':'پرداخت '+fa.format(Number(stage));

export default function InvoiceReceiptRegister({data,busy,onSave,onVoid}:{data:any;busy:boolean;onVoid:(id:string,revision:number,reason:string,historical?:boolean)=>Promise<unknown>;onSave:(entry:Entry)=>Promise<unknown>}) {
 const [view,setView]=useState<'invoice'|'payment'>('invoice');
 const [editing,setEditing]=useState('');
 const [entryKey,setEntryKey]=useState('');
 const [invoiceNumber,setInvoiceNumber]=useState('');
 const [historicalEdit,setHistoricalEdit]=useState<any>(null);
 const [documentId,setDocumentId]=useState('');
 const [formError,setFormError]=useState('');
 const [paymentDay,setPaymentDay]=useState('');
 const paymentMetadata=useMemo(()=>new Map<string,any>(data.events.filter((event:any)=>event.action==='transaction-reported').map((event:any)=>[event.entity_id,event.body])),[data.events]);

 const rows=useMemo(()=>data.documents.filter((doc:any)=>doc.kind==='invoice'&&doc.status==='issued').map((doc:any)=>{
  const receipts=receiptsForDocument(data.transactions,data.events,doc.id)
   .filter(t=>t.kind==='receipt'&&t.status!=='void')
   .sort((a,b)=>(dateValue(a.paid_at)?.getTime()??0)-(dateValue(b.paid_at)?.getTime()??0)||String(a.created_at||'').localeCompare(String(b.created_at||''))||String(a.id).localeCompare(String(b.id)));
  const total=doc.totals.total*10;
  let cumulative=0;
  const payments=receipts.map((receipt,index)=>{
   if(receipt.status==='verified')cumulative+=receipt.amount_rial;
   const date=dateValue(receipt.paid_at);
   return {...receipt,details:paymentMetadata.get(receipt.id)?.receipt_details,declared:paymentMetadata.get(receipt.id)?.declared_status,index:index+1,sortDate:date?.getTime()??0,
    kind:paymentMetadata.get(receipt.id)?.installment_stage!==undefined?stageLabel(paymentMetadata.get(receipt.id).installment_stage):receipt.status==='verified'&&total>0&&cumulative-receipt.amount_rial<total&&cumulative>=total&&doc.paid_rial>=total?'تسویه':index===0?'پیش‌پرداخت اولیه':'پرداخت '+fa.format(index+1)};
  });
  return {doc,total,paid:Number(doc.paid_rial),payments};
 }),[data,paymentMetadata]);
 const historicalGroups=new Map<string,any>();
 for(const tx of data.historicalReceipts||[]){
  const code=normalize(tx.invoice_number);
  const group=historicalGroups.get(code)||{doc:{id:'historical:'+code,number:tx.invoice_number,payload:{client:tx.receipt_details.customer,contact:tx.receipt_details.phone},created_at:tx.created_at},historical:true,total:tx.receipt_details.invoice_total_rial,paid:0,payments:[]};
  const sortDate=dateValue(tx.paid_at)?.getTime()??0;
  group.payments.push({...tx,historical:true,declared:tx.declared_status,details:tx.receipt_details,kind:stageLabel(tx.installment_stage),sortDate});
  group.payments.sort((a:any,b:any)=>a.sortDate-b.sortDate||a.created_at.localeCompare(b.created_at));
  group.total=group.payments.at(-1).receipt_details.invoice_total_rial;
  group.paid+=Number(tx.amount_rial);
  historicalGroups.set(code,group);
 }
 const registerRows=[...rows,...historicalGroups.values()];
 const allPayments=registerRows.flatMap((row:any)=>row.payments.map((payment:any)=>({row,payment})));
 const accounts=[...new Set<string>(allPayments.map(({payment}:any)=>payment.account).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fa'));
 const visiblePayments=allPayments.sort((a:any,b:any)=>a.payment.sortDate-b.payment.sortDate||String(a.payment.created_at).localeCompare(String(b.payment.created_at)));
 const visibleInvoices=registerRows.slice().sort((a:any,b:any)=>String(a.doc.issued_at||a.doc.created_at||'').localeCompare(String(b.doc.issued_at||b.doc.created_at||'')));
 const canVoid=data.user.manager;
 const editAction=(payment:any)=>canVoid&&payment.historical&&<button type="button" disabled={busy} onClick={()=>{setHistoricalEdit(payment);setInvoiceNumber(payment.invoice_number);setDocumentId('');setPaymentDay(paymentDate(payment.paid_at));setFormError('');setEditing(payment.id);}}>ویرایش</button>;
 const voidAction=(payment:any)=>canVoid&&(payment.historical||data.user.approve)&&<button type="button" disabled={busy} onClick={()=>{const reason=window.prompt('دلیل ابطال واریز را بنویسید.');if(reason?.trim())void onVoid(payment.id,payment.revision,reason.trim(),payment.historical);}}>ابطال</button>;
 const selected=rows.find((row:any)=>row.doc.id===documentId);
 const columns=Array.from({length:Math.max(8,...visibleInvoices.map((row:any)=>row.payments.length))},(_,index)=>index);
 const nextStage=(selected?.payments.length??historicalGroups.get(normalize(invoiceNumber))?.payments.length??0)+1;
 const editor=<form key={editing} onSubmit={async event=>{
  event.preventDefault();
  const fields=new FormData(event.currentTarget);
  const date=dateValue(paymentDay);
  const totalText=normalize(fields.get('invoice_total')).replace(/[,٬]/g,'');
  const declaredTotal=Number(totalText);
  if(!/^\d+$/.test(totalText)||!Number.isSafeInteger(declaredTotal)){setFormError('مبلغ کل فاکتور را به ریال و با عدد صحیح وارد کنید.');return;}
  if(!date){setFormError('تاریخ معتبر وارد کنید.');return;}
  setFormError('');
  const stage=String(fields.get('stage'));
  const result=await onSave({entry_key:entryKey,id:historicalEdit?.id,revision:historicalEdit?.revision,invoice_number:invoiceNumber.trim(),document_id:historicalEdit?'':documentId,expected_document_revision:selected?.doc.revision,paid_at:date.toISOString().slice(0,10),amount:normalize(fields.get('amount')).replace(/[,٬]/g,''),account:String(fields.get('account')).trim(),reference:String(fields.get('reference')).trim(),installment_stage:stage==='settlement'?'settlement':Number(stage),declared_status:String(fields.get('status')),receipt_details:{customer:String(fields.get('customer')).trim(),phone:String(fields.get('phone')).trim(),invoice_total_rial:declaredTotal}});
  if(result)setEditing('');
 }}>
  <div className={styles.scroll}><table className={styles.editorTable}><thead><tr>{['شماره فاکتور','نام مشتری','تلفن','مبلغ کل فاکتور','تاریخ واریز','مبلغ واریز (ریال)','مرحله پرداخت','حساب بانکی','شناسه بانکی','وضعیت اعلامی','ثبت'].map(label=><th scope="col" key={label}>{label}</th>)}</tr></thead>
  <tbody><tr>
   <td><input list="receipt-invoices" aria-label="شماره فاکتور" required value={invoiceNumber} onChange={event=>{setInvoiceNumber(event.target.value);if(!historicalEdit)setDocumentId(rows.find((row:any)=>normalize(row.doc.number)===normalize(event.target.value))?.doc.id||'')}}/><datalist id="receipt-invoices">{rows.map((row:any)=><option key={row.doc.id} value={row.doc.number}>{row.doc.payload.client}</option>)}</datalist></td>
   <td><input key={'customer'+documentId} aria-label="نام مشتری" name="customer" defaultValue={historicalEdit?.details.customer||selected?.doc.payload.client||''} required maxLength={240}/></td>
   <td><input key={'phone'+documentId} aria-label="تلفن" name="phone" type="tel" defaultValue={historicalEdit?.details.phone||selected?.doc.payload.contact||''} maxLength={180}/></td>
   <td><input key={'total'+documentId} aria-label="مبلغ کل فاکتور به ریال" name="invoice_total" inputMode="numeric" defaultValue={historicalEdit?fa.format(historicalEdit.details.invoice_total_rial):selected?fa.format(selected.total):''} onBlur={formatMoneyInput} required/></td>
   <td className={styles.dateCell}><PersianDateInput label="تاریخ واریز" value={paymentDay} onChange={setPaymentDay} required/></td>
   <td><input aria-label="مبلغ واریز به ریال" name="amount" defaultValue={historicalEdit?fa.format(historicalEdit.amount_rial):''} inputMode="numeric" onBlur={formatMoneyInput} required/></td>
   <td><select key={documentId} aria-label="مرحله پرداخت" name="stage" defaultValue={historicalEdit?.installment_stage??nextStage}>{Array.from({length:Math.max(8,nextStage,typeof historicalEdit?.installment_stage==='number'?Math.min(100,historicalEdit.installment_stage):0)},(_,i)=><option key={i} value={i+1}>{stageLabel(i+1)}</option>)}<option value="settlement">تسویه</option></select></td>
   <td><input aria-label="حساب بانکی" name="account" defaultValue={historicalEdit?.account||''} list="receipt-accounts" required={!!documentId}/><datalist id="receipt-accounts">{accounts.map(account=><option key={account} value={account}/>)}</datalist></td>
   <td><input aria-label="شناسه بانکی" name="reference" defaultValue={historicalEdit?.reference||''}/></td>
   <td><select aria-label="وضعیت اعلامی" name="status" defaultValue={historicalEdit?.declared||'open'}><option value="open">بدهکار</option><option value="settled">تسویه</option></select></td>
   <td><button disabled={busy}>ثبت</button> <button type="button" onClick={()=>setEditing('')} disabled={busy}>لغو</button></td>
  </tr></tbody></table></div>
  {formError&&<p role="alert">{formError}</p>}
 </form>;
 return <section className={styles.register} aria-label="دفتر واریزی پژوهشگران">
  <div className={styles.tabs}>
   <button type="button" aria-pressed={view==='invoice'} onClick={()=>setView('invoice')}>پرداخت‌های کل مشتریان</button>
   <button type="button" aria-pressed={view==='payment'} onClick={()=>setView('payment')}>پرداخت‌های روزانه مشتریان</button>
  </div>
  <div className={styles.filters}>
   {!editing&&<button type="button" onClick={()=>{setHistoricalEdit(null);setInvoiceNumber('');setDocumentId('');setFormError('');setPaymentDay('');setEntryKey(crypto.randomUUID());setEditing('new')}}>افزودن واریز</button>}
  </div>
  {editing&&editor}
  <div className={styles.scroll} tabIndex={0} aria-label="جدول واریزی‌ها">
   {view==='invoice'?<table><thead><tr>{['ردیف','نام مشتری','تلفن','شماره فاکتور','مبلغ فاکتور (ریال)',...columns.flatMap(n=>['تاریخ پرداخت '+fa.format(n+1),'مبلغ پرداخت '+fa.format(n+1)]),'ثبت واریز','مجموع واریز','درصد واریز','مانده بدهی','تسویه'].map(h=><th scope="col" key={h}>{h==='درصد واریز'?<span className={styles.percentHeader} aria-label="درصد واریز"><span aria-hidden="true">٪</span><span>واریز</span></span>:h}</th>)}</tr></thead><tbody>
    {visibleInvoices.map(({doc,total,paid,payments,historical}:any,i:number)=>{
     const settled=total>0&&paid>=total;
     return <tr key={doc.id}><td>{fa.format(i+1)}</td><td>{doc.payload.client}</td><td><bdi>{doc.payload.contact||'—'}</bdi></td><td><bdi>{doc.number}</bdi>{historical&&<small>سابقه دستی</small>}</td><td>{fa.format(total)}</td>
      {columns.map(n=>{const p=payments[n];return <Fragment key={n}><td>{p?paymentDate(p.paid_at):'—'}</td><td>{p?fa.format(p.amount_rial):'—'}{p?.status==='reported'&&!p.historical&&<small>منتظر تأیید</small>}{p&&editAction(p)}{p&&voidAction(p)}</td></Fragment>})}
      <td><button type="button" onClick={()=>{setHistoricalEdit(null);setInvoiceNumber(doc.number);setDocumentId(historical?'':doc.id);setFormError('');setPaymentDay('');setEntryKey(crypto.randomUUID());setEditing(doc.id)}}>افزودن</button></td>
      <td>{fa.format(paid)}</td><td>{total>0?percent.format(paid/total):'—'}</td><td>{fa.format(Math.max(0,total-paid))}{paid>total&&<small>مازاد {fa.format(paid-total)}</small>}</td>
      <td>{settled?<span className={styles.settled}>تسویه</span>:<span className={styles.open}>بدهکار</span>}</td></tr>;
    })}
   </tbody></table>:<table><thead><tr>{['ردیف','مشتری','فاکتور','مبلغ فاکتور','تاریخ واریز','مبلغ واریز','مرحله پرداخت','٪ از فاکتور','محل پرداخت','وضعیت اعلامی','تأیید بانکی',...(canVoid?['مدیریت']:[])].map(h=><th scope="col" key={h}>{h}</th>)}</tr></thead><tbody>
    {visiblePayments.map(({row,payment}:any,i:number)=><tr key={row.doc.id+':'+payment.id}><td>{fa.format(i+1)}</td><td>{payment.details?.customer||row.doc.payload.client}{payment.details?.phone&&<small><bdi>{payment.details.phone}</bdi></small>}</td><td><bdi>{row.doc.number}</bdi></td><td>{fa.format(row.total)}{payment.details&&payment.details.invoice_total_rial!==row.total&&<small>مبلغ اعلامی {fa.format(payment.details.invoice_total_rial)}</small>}</td><td>{paymentDate(payment.paid_at)}</td><td>{fa.format(payment.amount_rial)}</td><td>{payment.kind}</td><td>{row.total>0?percent.format(payment.amount_rial/row.total):'—'}</td><td>{payment.account||'—'}</td><td>{payment.declared?(payment.declared==='settled'?'تسویه':'بدهکار'):row.total>0&&row.paid>=row.total?'تسویه':'بدهکار'}</td><td>{payment.historical?'سابقه دستی':payment.status==='verified'?'تأییدشده':'منتظر تأیید'}</td>{canVoid&&<td>{editAction(payment)}{voidAction(payment)}</td>}</tr>)}
   </tbody></table>}
   {!(view==='invoice'?visibleInvoices:visiblePayments).length&&<p className={styles.empty}>هنوز واریزی یا فاکتوری برای نمایش ثبت نشده است.</p>}
  </div>
 </section>;
}
