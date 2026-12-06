type Reference={code:string;tariff_id:string;unit:string;domain:string;title:string};
type Cell={str:string;x:number;y:number};
type PdfLine={text:string;description?:string;quantity?:string;notes?:string;amount?:string};
const normalize=(text:string)=>text.replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)-(d>='۰'?1776:1632)));
const codePattern=/\b[A-Z]{2,6}-\d{2,5}(?:-[A-Z0-9]+)?\b/g;

export function matchCaseInvoiceRows<T extends Reference>(lines:(string|PdfLine)[],catalog:T[]){
 const unmatched=new Set<string>(),matches=new Map<string,{ref:T;quantity:string;notes:string;amount:string}>();
 for(const entry of lines){
  const row=typeof entry==='string'?{text:entry}:entry;
  const line=normalize(row.text);
  const codes=new Set(line.toUpperCase().match(codePattern)||[]);
  const title=normalize(row.description||'').trim();
  const refs=catalog.filter(service=>codes.size?codes.has(service.code.toUpperCase()):!!title&&normalize(service.title).trim()===title);
  if(!codes.size&&!refs.length)continue;
  if(refs.length!==1){for(const code of codes)unmatched.add(code);continue;}
  const ref=refs[0];
  const unit=ref.unit.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const found=line.match(/تعداد\s*[:：]?\s*(\d{1,6})(?![\d.,٫٬])/)
   ||(unit&&line.match(new RegExp('(?:^|\\s)(\\d{1,6})\\s+'+unit+'(?:\\s|$)')));
  const quantity=Number(row.quantity?normalize(row.quantity).replace(/[,٬]/g,''):found?.[1]||0);
  const previous=matches.get(ref.tariff_id);
  if(previous){previous.quantity='';previous.amount='';continue;}
  matches.set(ref.tariff_id,{ref,quantity:Number.isInteger(quantity)&&quantity>0&&quantity<=100000?String(quantity):'',notes:row.notes||'',amount:row.amount||''});
 }
 return {rows:[...matches.values()],unmatched:[...unmatched].slice(0,100)};
}

export function invoiceTableLines(page:Cell[]):PdfLine[]{
 const groups=new Map<number,Cell[]>();
 for(const cell of page){
  const y=Math.round(cell.y/3),list=groups.get(y)||[];
  list.push(cell);groups.set(y,list);
 }
 const rows=[...groups.values()];
 const header=rows.find(row=>row.some(cell=>/تعداد|\bqty\b/i.test(cell.str))&&row.some(cell=>/خدمت|service/i.test(cell.str)));
 if(!header)return rows.map(row=>({text:row.map(cell=>cell.str).join(' ')}));
 const columns=[...header].sort((a,b)=>a.x-b.x);
 const field=(cells:Cell[],pattern:RegExp)=>{
  const marker=columns.find(c=>pattern.test(c.str));
  if(!marker)return '';
  return cells.filter(cell=>columns.reduce((closest,col)=>Math.abs(cell.x-col.x)<Math.abs(cell.x-closest.x)?col:closest)===marker)
   .map(cell=>cell.str.trim()).join(' ').trim();
 };
 return rows.map(row=>({text:row.map(cell=>cell.str).join(' '),quantity:field(row,/تعداد|\bqty\b/i),
  description:field(row,/شرح خدمت|service description/i),notes:field(row,/توضیحات|details|notes/i),amount:field(row,/مبلغ کل|جمع ردیف|line total/i)}));
}

export async function readCaseInvoicePdf<T extends Reference>(file:Blob,catalog:T[]){
 if(file.size>12*1024*1024)throw Error('حجم PDF حداکثر ۱۲ مگابایت است.');
 const {getDocumentProxy,extractTextItems}=await import('unpdf');
 const doc=await getDocumentProxy(await file.arrayBuffer(),{maxImageSize:4_194_304});
 try{
  if(doc.numPages>30)throw Error('حداکثر ۳۰ صفحه برای استخراج یک‌جا مجاز است.');
  const {items}=await extractTextItems(doc);
  const lines=items.flatMap(invoiceTableLines);
  if(!lines.some(line=>line.text.trim()))throw Error('متن قابل استخراج نیست. ردیف‌های فایل اسکن‌شده را از بانک مرجع تطبیق دهید.');
  return matchCaseInvoiceRows(lines,catalog);
 }finally{await doc.loadingTask.destroy();}
}
