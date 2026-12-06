'use client';
import {Info} from 'lucide-react';
import {currentExpenseStatus} from '../../lib/current-expense-policy';
import styles from './petty-ledger.module.css';

export const toman = (rial: number | null | undefined) => rial == null ? '—' :
  (rial/10).toLocaleString('fa-IR', {maximumFractionDigits: 1});
export const fileUrl = (file: any, inline = false) => '/api/petty-cash/files?id='+
  encodeURIComponent(file.id)+(inline?'&inline=1':'');

const kinds: Record<string, string> = {
  expense:'هزینه', charge:'شارژ', return:'استرداد', issue:'مغایرت', request:'درخواست',
};
const headers = ['ردیف','تاریخ','نوع عملیات','سرفصل','شرح عملیات','فروشنده / طرف حساب','مبلغ درخواست',
  'تأیید مدیریت','شماره فاکتور / سند','بدهکار','بستانکار','مانده تنخواه','وضعیت','فاکتور','فیش','عملیات'];

export function entryStatus(row: any, legacyStates: Record<string,string>) {
  if(row.status==='approved'&&row.kind==='request'&&row.meta.request_kind==='charge')return 'دریافت‌شده';
  if(row.status==='approved'&&row.kind==='request'&&row.meta.request_kind==='return')return 'مستردشده';
  return row.meta.current_expense || row.meta.request_kind === 'charge' || row.meta.request_kind === 'return'
    ? currentExpenseStatus[row.status] || legacyStates[row.status] || row.status
    : legacyStates[row.status] || row.status;
}

export function PettyGuide() {
  return <section className={styles.guide}>
    <Info size={15}/>
    <div><b>راهنمای ثبت تنخواه</b>ابتدا درخواست هزینه را با مبلغ، سرفصل، شرح عملیات و طرف حساب ثبت کنید. پس از تأیید مدیریت، خرید یا پرداخت را انجام دهید و فاکتور و فیش پرداخت را پیوست کنید. در پایان ماه، اسناد و موجودی تنخواه را تطبیق داده و درخواست تسویه و بستن ماه را ثبت کنید.</div>
  </section>;
}

export function PettyStats({data}: {data: any}) {
  const funds = data.funds.filter((f: any) => !data.filters.fund || f.id === data.filters.fund);
  const commitment = funds.reduce((total: number,f: any) => total+(f.summary.committed_rial || 0),0);
  const total = (column: string) => funds.length
    ? funds.reduce((sum: number, f: any) => sum+(f.summary[column] ?? 0),0) : null;
  const metrics = [
    ['مانده قابل مصرف', data.available_rial, commitment ? 'تعهدات پرداخت‌نشده '+toman(commitment)+' تومان' : ''],
    ['مجموع هزینه‌ها',total('declared_rial'),''],
    ['مجموع شارژ تنخواه',funds.length ? total('deposited_rial')!+total('returned_rial')! : null,''],
    ['مبالغ مستردشده',total('returned_rial'),''],
  ] as const;
  return <section className={styles.stats} aria-label="شاخص‌های تنخواه">{metrics.map(([label, amount, hint]) =>
    <div key={label} className={styles.stat}>{label}<strong>{toman(amount)}{amount!=null?' تومان':''}</strong>
      {hint&&<small>{hint}</small>}</div>)}</section>;
}

export function PettyLedgerTable({data, controls, legacyStates, busy, onOpen, onApproval, onPreview}: any) {
  const files = new Map<string,any>();
  for (const file of data.files) {
    if (file.slot) files.set(file.entry_id+':'+file.slot,file);
  }
  const total = (column: 'debit' | 'credit') => data.entries.reduce(
    (sum: number,row: any) => sum+(row.movement?.[column] || 0),0);
  return <section className={styles.panel}>
    <div className={styles.sectionHeader}><h2>دفتر گردش تنخواه <small>· تومان</small></h2>{controls}</div>
    <div className={styles.scroll} tabIndex={0} aria-label="جدول قابل پیمایش گردش تنخواه">
      <table className={styles.ledger}>
        <thead>
          <tr className={styles.letters} aria-hidden="true">{headers.map((column,index)=>
            <td key={column} dir="ltr">{String.fromCharCode(65+index)}</td>)}</tr>
          <tr>{headers.map(column=><th key={column} scope="col">{column}</th>)}</tr>
        </thead>
        <tbody>
          {data.entries.map((row: any, i: number) => {
            const meta = row.meta;
            const canApprove = data.user.owner && row.status==='submitted' &&
              (meta.current_expense || meta.request_kind==='return' || meta.request_kind==='charge'&&meta.source_state==='approval');
            const type = row.kind==='charge' && row.amount_rial<0 ? 'return' : meta.request_kind || row.kind;
            const title = data.funds.find((f: any) => f.id===row.fund_id)?.title;
            return <tr key={row.id}>
              <td className={styles.number}>{(i+1).toLocaleString('fa-IR')}</td>
              <td className={styles.number}>{row.date}</td>
              <td>{kinds[type] || type}</td>
              <td title={row.category}>{row.category}</td>
              <td><span title={row.description}>{row.description}</span></td>
              <td><span title={meta.vendor || row.owner_name}>{meta.vendor || '—'}</span></td>
              <td className={styles.number}>{toman(Math.abs(row.amount_rial))}</td>
              <td><input className={styles.check} type="checkbox" checked={!!meta.management_approval}
                disabled={!canApprove || busy} aria-label={'تأیید مدیریت '+row.description}
                onChange={()=>onApproval(row)}/></td>
              <td>{meta.receipt_number || row.source_raw?.document || '—'}</td>
              <td className={styles.number}>{toman(row.movement?.debit || null)}</td>
              <td className={styles.number}>{toman(row.movement?.credit || null)}</td>
              <td className={styles.number}>{toman(row.movement?.balance)}</td>
              <td><span className={styles.status} data-state={row.status}>{entryStatus(row,legacyStates)}</span></td>
              {['invoice','receipt'].map(slot => {
                const file=files.get(row.id+':'+slot);
                return <td key={slot}>{file?<button type="button" className={styles.icon}
                  title={file.file_name} aria-label={'مشاهده '+file.file_name} onClick={()=>onPreview(file)}>
                  مشاهده</button>:'—'}</td>;
              })}
              <td><button className={styles.link} onClick={()=>onOpen(row.id)} title={title}>جزئیات</button></td>
            </tr>;
          })}
          {!data.entries.length&&<tr><td colSpan={16}>{Object.values(data.filters).some(Boolean)?'گردشی با این فیلترها پیدا نشد.':'هنوز گردش تنخواهی ثبت نشده است.'}</td></tr>}
        </tbody>
        <tfoot><tr><th colSpan={9} scope="row">جمع گردش نمایش‌داده‌شده</th>
          <td className={styles.number}>{toman(total('debit'))}</td><td className={styles.number}>{toman(total('credit'))}</td>
          <td className={styles.number} title="مانده قابل مصرف صندوق‌های انتخاب‌شده">{toman(data.available_rial)}</td><td colSpan={4}/></tr></tfoot>
      </table>
    </div>
  </section>;
}
