import {pettyWorkspace} from './petty-workflow';
import {bankWorkbook} from './bank-reports';
import {financialPDF} from './financial-report';
import {bankToman} from './bank-money';
import {PettyError} from './petty-server';
import {currentExpenseStatus} from './current-expense-policy';

export async function exportPetty(u: any,q: URLSearchParams) {
  const model=await pettyWorkspace(u,q);
  const format=q.get('format');
  if(format!=='xlsx'&&format!=='pdf')throw new PettyError('قالب گزارش معتبر نیست.');
  const title='SYNAPSE — هزینه‌های جاری مرکز (تنخواه)';
  const columns=['شناسه','صندوق','ماه مالی','تاریخ','نوع عملیات','سرفصل','شرح','طرف حساب',
    'مبلغ درخواست (تومان)','تأیید مدیریت','شماره سند','بدهکار (تومان)','بستانکار (تومان)',
    'مانده (تومان)','وضعیت','فاکتور','فیش'];
  const values=model.entries.map(entry=>{
    const docs=model.files.filter((file: any)=>file.entry_id===entry.id);
    return [
      entry.id,model.funds.find((fund: any)=>fund.id===entry.fund_id)?.title||'سابقه تعیین‌تکلیف‌نشده',
      entry.period,entry.date,entry.meta.request_kind||entry.kind,entry.category,entry.description,
      entry.meta.vendor||'',bankToman(entry.amount_rial),entry.meta.management_approval?'تأیید شده':'',
      entry.meta.receipt_number||entry.source_raw?.document||'',bankToman(entry.movement?.debit??0),
      bankToman(entry.movement?.credit??0),entry.movement?.balance==null?'':bankToman(entry.movement.balance),
      currentExpenseStatus[entry.status]||entry.status,docs.find(file=>file.slot==='invoice')?.file_name||'',
      docs.find(file=>file.slot==='receipt')?.file_name||'',
    ];
  });
  const filters=Object.entries(model.filters).filter(([,v])=>v).map(([k,v])=>k+'='+v).join('، ');
  if(format==='xlsx')return {
    bytes:bankWorkbook([[title],['فیلترهای گزارش',filters],['زمان تهیه',model.updated_at],columns,...values]),
    mime:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',extension:'xlsx',
  };
  return {
    bytes:await financialPDF([{text:title,size:16},{text:'فیلترهای گزارش '+filters},{text:'زمان تهیه '+model.updated_at},
      ...values.flatMap(v=>[{text:v[1]+' — '+v[6]},{text:'ماه '+v[2]+' / تاریخ '+v[3]},
        {text:'مبلغ '+v[8]+' تومان / '+v[14]},{text:'مانده '+(v[13]||'—')+' تومان'}])]),
    mime:'application/pdf',extension:'pdf',
  };
}
