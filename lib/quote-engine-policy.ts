export const quoteDomains = {
  AN:'خدمات و مطالعات حیوانی',HP:'بافت‌شناسی',CEL:'خدمات سلولی',
  MO:'مولکولی و بیان ژن',WB:'خدمات پروتئینی',BIO:'بیوشیمی',
  EL:'ELISA و بیومارکرها',MIC:'میکروبیولوژی',OTHER:'سایر خدمات و آزمایش‌ها',
} as const;
export type Domain=keyof typeof quoteDomains;
export type Service={code:string;title:string;english?:string;aliases?:string[];domain:Domain;unit:string;rate:number|null;source:string;description?:string;validFrom?:string;validTo?:string;steps?:string;formula?:string;sample?:string;notes?:string};
export type Line={code:string;title:string;domain:Domain;unit:string;quantity:number|null;rate:number|null;notes:string};
export type Rule={aliases:string[];codes:string[];notes:string};
export const memoryNames=['تعرفه‌های مصوب','شرح کامل خدمات','زنجیره اجرایی تکنیک‌ها','فرمول‌های محاسباتی','قوانین علمی و مالی','قالب رسمی پیش‌فاکتور','توضیحات و شرایط پرداخت','پیش‌فاکتورهای تأییدشده قبلی','اصطلاحات و مترادف‌های علمی','اصلاحات و یادگیری تأییدشده'];
export const defaultPayment='۶۰٪ پیش‌پرداخت ظرف ۴۸ ساعت کاری و ۴۰٪ مانده طبق قرارداد.';
export const approvedCatalogSha='718c19a976ef6ed8bac8c164f94fc4dca669c0e7fd3f58bb0adbb7be7d4910eb';
export const approvedCatalogUrl='https://drive.google.com/file/d/1SqR-XlHo5Y62GYy2fcpwQ8f_dr0q-iGt/view';
export const approvedCatalogDownload='https://drive.google.com/uc?export=download&id=1SqR-XlHo5Y62GYy2fcpwQ8f_dr0q-iGt';
export const approvedTemplateDownload='https://drive.google.com/uc?export=download&id=1xRbM61x-BcuRgXh2I5Ktdoo-wTqWG-I6';
export const approvedTemplateUrl='https://drive.google.com/drive/folders/1bJ1kD5708jotkIxTQE5gp084KOcWBkP6';

export const normalizeQuoteText=(s:string)=>s.normalize('NFKC').toLowerCase()
  .replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)-(c>='۰'?1776:1632)))
  .replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\u200c\u200d]/g,' ').replace(/\s+/g,' ').trim();
const normalizedWords=(s:string)=>normalizeQuoteText(s).replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const has=(text:string,word:string)=>!!normalizedWords(word)&&text.includes(' '+normalizedWords(word)+' ');

export function catalogServices(data:unknown):Service[]{
  const rows=(data as {services?:any[]})?.services;
  if(!Array.isArray(rows)||rows.length<1||rows.length>3000)throw Error('کاتالوگ مصوب معتبر نیست.');
  const used=new Set<string>();
  return rows.map(row=>{
    if(!['AN','HP','CEL','MO','WB','EL'].includes(row.source_bank)||
      !new RegExp('^'+row.source_bank+'-\\d{3}$').test(row.code)||used.has(row.code)||
      typeof row.title!=='string'||typeof row.unit!=='string')throw Error('ردیف تکراری یا نامعتبر در کاتالوگ.');
    used.add(row.code);
    const rial=Number.isSafeInteger(row.rate_toman)&&row.rate_toman>0&&row.rate_toman<=9000000000000
      &&row.eligible_auto===true&&String(row.status).startsWith('مصوب')?row.rate_toman*10:null;
    return {code:row.code,title:row.title,unit:row.unit||'خدمت',domain:row.source_bank,
      rate:rial,source:approvedCatalogUrl,description:String(row.status||'')};
  });
}
export function lineFrom(service:Service,quantity:number|null=null,notes=''):Line{
  return {code:service.code,title:service.title,domain:service.domain,unit:service.unit,quantity,rate:service.rate,notes};
}

export function sampleQuote(){
 const lines:Line[]=[{code:'DEMO-01',title:'آماده‌سازی نمونه آزمایشگاهی',domain:'HP',unit:'نمونه',quantity:2,rate:8000000,notes:'ردیف نمونه برای نمایش قالب'}];
 return {client:'پژوهشگر نمونه',caseTitle:'عنوان پروژه نمونه',lines,totals:quoteTotals(lines,0,0,false),payment:defaultPayment,
  notes:'نمونه نمایشی است. اطلاعات واریز فقط در پیش‌فاکتور رسمی درج می‌شود.'};
}

export function matchQuote(request:string,services:Service[],rules:Rule[]){
  const text=' '+normalizedWords(request)+' ';
  const clauses=request.split(/[\n؛.!؟]/).filter(s=>!/(انجام شده|قبلا انجام|قبلاً انجام|بدون|نیازی نیست)/.test(normalizeQuoteText(s)));
  const positive=' '+normalizedWords(clauses.join(' '))+' ';
  const selected=new Set<string>();
  for(const service of services){
    if([service.code,service.title,service.english||'',...(service.aliases||[])].some(term=>has(positive,term)))selected.add(service.code);
  }
  for(const rule of rules){
    if(rule.aliases.some(term=>has(positive,term)))for(const code of rule.codes)selected.add(code);
  }
  const warnings:string[]=[];
  const normalized=normalizeQuoteText(request);
  const numberOf=(pattern:RegExp)=>{const count=Number(normalized.match(pattern)?.[1]);return Number.isSafeInteger(count)&&count>0&&count<=100000?count:null;};
  const samples=numberOf(/(?:مجموع نمونه(?: ها)?|تعداد کل نمونه|تعداد نمونه)\s*[:=]\s*(\d+)/);
  const groups=numberOf(/تعداد گروه\s*[:=]\s*(\d+)/);
  const perGroup=numberOf(/نمونه در هر گروه\s*[:=]\s*(\d+)/);
  const sampleTotal=samples??(groups&&perGroup?groups*perGroup:null);
  const targets=(normalizeQuoteText(request.replace(/\n/g,'؛')).match(/(?:^|؛)\s*ژن های هدف\s*[:=]\s*([^؛.]+)/)?.[1]||'').split(/[,،]/).map(g=>g.trim()).filter(g=>/^[a-z0-9_-]{1,30}$/i.test(g));
  const reference=normalized.match(/ژن مرجع\s*[:=]\s*([a-z0-9_-]+)/)?.[1];
  const uniqueGenes=new Set([...targets,...(reference?[reference]:[])]);
  const explicitPrimerLength=numberOf(/طول هر جفت پرایمر\s*[:=]\s*(\d+)/);
  const primers=explicitPrimerLength??48;
  const reactions=numberOf(/تعداد واکنش\s*[:=]\s*(\d+)/);
  const finishedCodes=new Set(request.split(/[\n؛.!؟]/).filter(s=>!clauses.includes(s)).flatMap(s=>s.toUpperCase().match(/\b(?:AN|HP|CEL|MO|WB|EL)-\d{3}\b|\bOTH-[A-Z0-9-]+\b/g)||[]));
  const quantities=new Map<string,number|null>();
  function chain(items:[string,number|null][]){
    for(const [code,qty] of items)if(!finishedCodes.has(code)&&services.some(s=>s.code===code)){
      selected.add(code);quantities.set(code,qty);
    }
  }
  if(/\b(qpcr|real time pcr|real time)\b/.test(positive)||positive.includes('بیان ژن')){
    const ffpe=/\bffpe\b/.test(text),rna=/\brna\b/.test(positive);
    chain([
      ...(ffpe||rna?[[ffpe?'MO-008':'MO-006',sampleTotal] as [string,number|null]]:[]),
      ['MO-015',sampleTotal],['MO-020',uniqueGenes.size||null],
      ['MO-027',uniqueGenes.size&&primers?uniqueGenes.size*primers:null],
      ...(/\bsybr\b/.test(positive)?[['MO-042',reactions] as [string,number|null]]:[]),
      ['MO-068',new Set(targets).size||null],['MO-074',1],
    ]);
    if(!reference)warnings.push('ژن مرجع را از پرونده بررسی کنید. نام و تعداد آن خودکار فرض نشده است.');
    if(!explicitPrimerLength)warnings.push('برای هر جفت پرایمر، مقدار اولیهٔ ۴۸ نوکلئوتید از نمونه‌های پیش‌فاکتور در نظر گرفته شد. طول واقعی را پیش از ثبت کنترل کنید.');
    warnings.push('زنجیرهٔ PCR: شرایط نمونه، نوع واکنش و مراحل قبلاً انجام‌شده را با ردیف‌های پیشنهادی تطبیق دهید.');
  }
  if(/\bihc\b/.test(positive)||positive.includes('ایمونوهیستوشیمی')){
    const slides=numberOf(/تعداد لام\s*[:=]\s*(\d+)/);
    const markers=numberOf(/تعداد مارکر\s*[:=]\s*(\d+)/);
    chain([['HP-002',sampleTotal],
      ...(/\b(fresh|frozen|fixed)\b/.test(text)&&!/\bffpe\b/.test(text)?[['HP-001',sampleTotal] as [string,number|null]]:[]),
      ['HP-007',slides],
      ...(/\bdab\b/.test(positive)&&markers===1?[['HP-060',slides] as [string,number|null]]:[]),
      ...(/\bimagej\b/.test(positive)?[['HP-087',numberOf(/تعداد تصویر\s*[:=]\s*(\d+)/)] as [string,number|null]]:[]),
      ...(/\bprism\b/.test(positive)?[['HP-099',1] as [string,number|null]]:[]),['HP-101',1]]);
    warnings.push('زنجیرهٔ IHC: لام آماده، مارکر، رنگ‌آمیزی و تصویربرداری را با وضعیت نمونه تطبیق دهید.');
  }
  for(const code of finishedCodes)selected.delete(code);
  const specimen=request.match(/\b(Fresh|Frozen|Fixed|FFPE)\b/i)?.[1];
  const context=[sampleTotal?'مجموع نمونه: '+sampleTotal:'',specimen?'وضعیت نمونه: '+specimen:'',
    targets.length?'ژن‌ها: '+[...new Set(targets)].join('، '):'',reference?'ژن مرجع: '+reference:''].filter(Boolean).join(' · ');
  if(!selected.size)warnings.push('خدمت مطابق قواعد پیدا نشد. از بانک خدمات انتخاب کنید.');
  const rows=services.filter(service=>selected.has(service.code)).map(s=>lineFrom(s,quantities.get(s.code)??null,
    [context,...rules.filter(rule=>rule.codes.includes(s.code)&&rule.aliases.some(term=>has(positive,term))).map(rule=>rule.notes)].filter(Boolean).join(' · ')));
  if(rows.some(row=>row.rate===null))warnings.push('بعضی ردیف‌ها تعرفهٔ معتبر ندارند و نیازمند بررسی‌اند.');
  return {rows,warnings};
}
export function quoteTotals(lines:Line[],discount:number,bps:number,fullPayment:boolean){
  if(!Number.isSafeInteger(discount)||discount<0||!Number.isInteger(bps)||bps<0||bps>10000)throw Error('تخفیف یا نرخ مالیات معتبر نیست.');
  const groups:Partial<Record<Domain,bigint>>={};
  let subtotal=BigInt(0);
  let incomplete=0;
  const rowTotals=lines.map(row=>{
    if(row.quantity===null||row.rate===null){incomplete++;return null;}
    if(!Number.isSafeInteger(row.quantity)||row.quantity<1||row.quantity>10000000||
      !Number.isSafeInteger(row.rate)||row.rate<1)throw Error('تعداد و بهای واحد باید عدد صحیح مثبت باشند.');
    const total=BigInt(row.quantity)*BigInt(row.rate);
    subtotal+=total;groups[row.domain]=(groups[row.domain]||BigInt(0))+total;return Number(total);
  });
  const d=fullPayment?(subtotal+BigInt(5))/BigInt(10):BigInt(discount);
  if(d>subtotal)throw Error('تخفیف بیشتر از مبلغ خدمات است.');
  const net=subtotal-d;
  const vat=(net*BigInt(bps)+BigInt(5000))/BigInt(10000);
  const total=net+vat;
  if(subtotal>BigInt(900000000000000)||total>BigInt(900000000000000))throw Error('مبلغ سند از محدودهٔ مجاز بیشتر است.');
  return {rowTotals,groups:Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,Number(v)])),subtotal:Number(subtotal),discount:Number(d),vat:Number(vat),total:Number(total),incomplete};
}
