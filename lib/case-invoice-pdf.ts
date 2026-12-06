type Reference={code:string;tariff_id:string;unit:string;domain:string;title:string};
export function matchCaseInvoiceRows<T extends Reference>(lines:string[],catalog:T[]){
 const unmatched:string[]=[],matches=new Map<string,{ref:T;text:string;quantity:string}>();
 const normalize=(text:string)=>text.replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)-(d>='۰'?1776:1632)));
 for(const raw of lines){
  const line=normalize(raw);
  const codes=new Set(line.toUpperCase().match(/[A-Z]{2,6}-\d{2,5}/g)||[]);
  const refs=catalog.filter(service=>codes.has(service.code.toUpperCase()));
  if(refs.length!==1){unmatched.push(raw);continue;}
  const ref=refs[0];
  const unit=ref.unit.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const found=line.match(/تعداد\s*[:：]?\s*(\d{1,6})(?![\d.,٫٬])/)
   ||(unit&&line.match(new RegExp('(?:^|\\s)(\\d{1,6})\\s+'+unit+'(?:\\s|$)')));
  const quantity=found?Number(found[1]):0;
  const previous=matches.get(ref.tariff_id);
  if(previous){
   previous.quantity='';previous.text+=' / '+raw;continue;
  }
  matches.set(ref.tariff_id,{ref,text:raw,quantity:quantity>0&&quantity<=100000?String(quantity):''});
 }
 return {rows:[...matches.values()],unmatched:unmatched.slice(0,100)};
}

export async function readCaseInvoicePdf<T extends Reference>(file:Blob,catalog:T[]){
 if(file.size>12*1024*1024)throw Error('حجم PDF حداکثر ۱۲ مگابایت است.');
 const {getDocumentProxy,extractTextItems}=await import('unpdf');
 const doc=await getDocumentProxy(await file.arrayBuffer(),{maxImageSize:4_194_304});
 try{
  if(doc.numPages>30)throw Error('حداکثر ۳۰ صفحه برای استخراج یک‌جا مجاز است.');
  const {items}=await extractTextItems(doc);
  const lines=items.flatMap(page=>{
   const groups=new Map<number,string[]>();
   for(const item of page){
    const y=Math.round(item.y/3),list=groups.get(y)||[];
    list.push(item.str);
    groups.set(y,list);
   }
   return Array.from(groups.values(),line=>line.join(' ').trim()).filter(Boolean);
  });
  if(!lines.length)throw Error('متن قابل استخراج نیست. ردیف‌های فایل اسکن‌شده را از بانک مرجع تطبیق دهید.');
  return matchCaseInvoiceRows(lines,catalog);
 }finally{await doc.loadingTask.destroy();}
}
