import {bankWorkbook} from './bank-reports';
import {financialPDF} from './financial-report';
import {quoteDomains} from './quote-engine-policy';
import type {Line,Domain} from './quote-engine-policy';

const headings=['ردیف / No.','شرح خدمات / Service','توضیحات / Details','تعداد / Qty','واحد / Unit','بهای واحد / Unit price (IRR)','مبلغ کل / Total (IRR)'];
function documentRows(id:string,data:any,official:boolean){
  return [
    ['پژوهشکده سلول و بافت هوشمند | SYNAPSE'],
    [official?'پیش‌فاکتور مصوب / Approved quotation':'پیش‌نمایش پیش‌فاکتور / Draft quotation',id],
    ['محقق / Client',data.client],['عنوان پروژه / Project',data.caseTitle],['شماره مرجع / Reference',id],headings,
    ...data.lines.map((l:Line,i:number)=>[i+1,l.title,l.notes,l.quantity??'نیازمند بررسی',l.unit,l.rate??'نیازمند بررسی',data.totals.rowTotals[i]??'—']),
    ...Object.entries(data.totals.groups).map(([domain,amount])=>[quoteDomains[domain as Domain],amount]),
    ['جمع خدمات / Subtotal',data.totals.subtotal],['تخفیف / Discount',data.totals.discount],
    ['ارزش افزوده / VAT',data.totals.vat],['مبلغ نهایی ریال / Total IRR',data.totals.incomplete?'نیازمند بررسی':data.totals.total],
    ['شرایط پرداخت / Payment terms',data.payment],['توضیحات / Notes',data.notes],
    ...(typeof data.footer==='string'?data.footer.split(/\r?\n/).filter((line:string)=>line.trim()).map((line:string)=>[line]):[]),
    ...(official&&(data.bank||[]).length?[['اطلاعات واریز / Bank details'],...(data.bank as string[]).map(line=>[line])]:[]),
  ];
}
export const quoteWorkbook=(id:string,data:any,official:boolean)=>bankWorkbook(documentRows(id,data,official));
export const quotePDF=(id:string,data:any,official:boolean)=>financialPDF(
  documentRows(id,data,official).map((row:any[],i:number)=>({text:row.map(v=>String(v??'')).join('  |  '),size:i<2?14:9})),
  {accent:'green'},
);
