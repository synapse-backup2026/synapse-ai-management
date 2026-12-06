'use client';
import {useState} from 'react';
import {currentExpenseStatus} from '../../lib/current-expense-policy';
import {fileUrl,toman} from './petty-ledger-view';
import {financialToday} from '../../lib/financial-calendar';

export const expenseFileTypes='.pdf,.jpg,.jpeg,.png';

export function ExpenseDocuments({entry, files, busy, onUpload, onPreview}: any) {
  const request = entry.kind==='request';
  const canWrite = entry.can.new_write && (request
    ? ['submitted','authorized','correction','rejected'].includes(entry.status)
    : ['submitted','authorized','paid','accounting','correction','rejected'].includes(entry.status));
  return <div className="financial-form">
    {(request?['receipt']:['invoice','receipt']).map(slot => {
      const file = files.find((f: any)=>f.entry_id===entry.id&&f.slot===slot);
      const label = slot==='invoice'?'اسکن فاکتور خرید':'فیش واریزی یا رسید پرداخت';
      return <div key={slot}>
        <strong>{label}</strong>
        {file&&<div className="financial-actions">
          <button type="button" className="button secondary" onClick={()=>onPreview(file)}>{file.file_name}</button>
          <a className="button secondary" href={fileUrl(file)}>دریافت</a>
          {canWrite&&<button type="button" className="button secondary" disabled={busy}
            onClick={()=>onUpload(entry.id,slot,null)}>برداشتن پیوست</button>}
        </div>}
        {canWrite&&<label>{file?'جایگزینی':'بارگذاری'}<input type="file" accept={expenseFileTypes}
          disabled={busy} onChange={event=>{
            const chosen=event.currentTarget.files?.[0];
            event.currentTarget.value='';
            if(chosen) void onUpload(entry.id,slot,chosen);
          }}/></label>}
        {!canWrite&&!file&&<p>مدرکی ثبت نشده است.</p>}
      </div>;
    })}
  </div>;
}

export default function CurrentExpenseDetails({entry, owner, busy, onAction, onEdit}: any) {
  const [reason,setReason]=useState('');
  const meta=entry.meta;
  const writer=entry.can.new_write;
  return <>
    <p>{entry.date} · {toman(entry.amount_rial)} تومان · {currentExpenseStatus[entry.status]}</p>
    <p>طرف حساب {meta.vendor} · {meta.personal?'از محل منابع شخصی تنخواه‌دار':'از موجودی تنخواه'}</p>
    {meta.management_approval&&<p>تأیید مدیریت در {new Date(meta.management_approval.at).toLocaleString('fa-IR',{timeZone:'Asia/Tehran'})}</p>}
    {meta.paid_at&&<p>تاریخ پرداخت {new Date(meta.paid_at+'T12:00:00Z').toLocaleDateString('fa-IR',{timeZone:'Asia/Tehran'})}</p>}
    {meta.public_note&&<p>{meta.public_note}</p>}
    {writer&&!meta.paid_at&&['submitted','authorized','correction','rejected'].includes(entry.status)&&
      <button type="button" className="button secondary" disabled={busy} onClick={onEdit}>ویرایش درخواست</button>}
    {owner&&entry.status==='submitted'&&<form className="financial-form" onSubmit={event=>{
      event.preventDefault();void onAction('fund_expense_reject',{reason});
    }}>
      <label>دلیل رد درخواست<input required maxLength={4000} value={reason} onChange={e=>setReason(e.target.value)}/></label>
      <button type="submit" className="button secondary" disabled={busy}>رد درخواست</button>
    </form>}
    {writer&&entry.status==='authorized'&&<form className="financial-form" onSubmit={event=>{
      event.preventDefault();void onAction('fund_expense_pay',Object.fromEntries(new FormData(event.currentTarget)));
    }}>
      <label>تاریخ پرداخت<input name="paid_at" required type="date" defaultValue={financialToday()}/></label>
      <label>روش پرداخت<select name="method"><option value="bank">واریز بانکی</option>
        <option value="card">کارت‌خوان</option><option value="cash">نقدی</option></select></label>
      <button type="submit" className="button" disabled={busy}>ثبت پرداخت انجام‌شده</button>
    </form>}
    {writer&&meta.paid_at&&['paid','accounting','correction'].includes(entry.status)&&
      <form className="financial-form" onSubmit={event=>{
        event.preventDefault();
        const clicked=(event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement;
        void onAction('fund_expense_documents',{
          ...Object.fromEntries(new FormData(event.currentTarget)),submit:clicked?.value==='submit',
        });
      }}>
        <label>شماره فاکتور یا سند<input name="receipt_number" defaultValue={meta.receipt_number} maxLength={180}/></label>
        {meta.payment_method==='cash'&&<label>دلیل نبود فیش نقدی<input name="no_receipt_reason"
          defaultValue={meta.no_receipt_reason} maxLength={2000}/></label>}
        <button type="submit" className="button secondary" disabled={busy}>ذخیره مشخصات سند</button>
        {entry.status!=='accounting'&&<button type="submit" value="submit" className="button" disabled={busy}>ارسال به حسابداری</button>}
      </form>}
    {entry.can.new_accounting&&entry.status==='accounting'&&<>
      <button type="button" className="button" disabled={busy} onClick={()=>onAction('fund_expense_finalize')}>ثبت نهایی حسابداری</button>
      <form className="financial-form" onSubmit={event=>{
        event.preventDefault();void onAction('fund_expense_correct',{reason});
      }}>
        <label>شرح اصلاح لازم<input required maxLength={4000} value={reason} onChange={e=>setReason(e.target.value)}/></label>
        <button type="submit" className="button secondary" disabled={busy}>بازگشت برای اصلاح</button>
      </form>
    </>}
  </>;
}
