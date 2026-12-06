import test from 'node:test';
import assert from 'node:assert/strict';
import {matchCaseInvoiceRows} from '../lib/case-invoice-pdf.ts';
const catalog=[{code:'HP-101',tariff_id:'HP:HP-101',unit:'نمونه',domain:'histology',title:'خدمت نمونه'}];
test('imports well-identified quantities and keeps prices or ambiguous rows for review',()=>{
 assert.equal(matchCaseInvoiceRows(['HP-101 تعداد: ۳ مبلغ ۱۲٬۰۰۰ ریال'],catalog).rows[0].quantity,'3');
 assert.equal(matchCaseInvoiceRows(['HP-101 ۱۲٬۰۰۰ ریال'],catalog).rows[0].quantity,'');
 assert.equal(matchCaseInvoiceRows(['HP-101 ۳ نمونه','HP-101 ۲ نمونه'],catalog).rows[0].quantity,'');
 assert.deepEqual(matchCaseInvoiceRows(['UNKNOWN'],catalog).unmatched,['UNKNOWN']);
});

test('extracts a service and its quantity from a real text PDF',async()=>{
 const {PDFDocument}=await import('pdf-lib');
 const {readCaseInvoicePdf}=await import('../lib/case-invoice-pdf.ts');
 const pdf=await PDFDocument.create();
 pdf.addPage().drawText('HP-101 3 specimen');
 const result=await readCaseInvoicePdf(new Blob([await pdf.save()]),[{...catalog[0],unit:'specimen'}]);
 assert.equal(result.rows[0].ref.tariff_id,'HP:HP-101');
 assert.equal(result.rows[0].quantity,'3');
});
