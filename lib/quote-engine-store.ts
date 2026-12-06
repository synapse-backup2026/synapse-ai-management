import {Buffer} from 'node:buffer';
import microbiology from './microbiology-services-draft.json';
import {defaultQuoteFooter,quoteFooterForTax,quoteIbans} from './quote-footer';
import {readSheet} from 'read-excel-file/universal';
import {db} from './staff-server';
import {canQuote,canFinance,day,integer,str} from './finance-policy';
import {isPrimaryOwner} from './work-assignment-policy';
import {IntegrationError,check,stamp} from './integration-store';
import {digest} from './staff-auth';
import {readLinkedCaseInvoice,caseServiceDescriptions} from './laboratory-center';
import {motherProject,readMother,canMother} from './laboratory-mother';
import {resultResearcherAccount} from './researcher-cases';
import {sources} from './input-sources';
import {sendGmail} from './google-input';
import {financialToday} from './financial-calendar';
import {approvedCatalogUrl,approvedTemplateUrl,catalogServices,defaultPayment,matchQuote,quoteDomains,quoteTotals} from './quote-engine-policy';
import type {Line,Rule,Service} from './quote-engine-policy';

type Revision={kind:string;record_id:string;version:number;status:string;actor:string;payload:string;created_at:string};
const uid=/^[a-zA-Z0-9_-]{1,120}$/;
const email=/^[^\s@<>",;]+@[^\s@<>",;]+\.[a-z]{2,}$/i;
const validDomain=(d:unknown)=>typeof d==='string'&&Object.hasOwn(quoteDomains,d);
const requireQuote=(u:any)=>check(canQuote(u),'دسترسی برآورد مالی لازم است.',403);
const requirePresident=(u:any)=>check(isPrimaryOwner(u),'تأیید نهایی فقط با حساب رئیس پژوهشکده است.',403);
const latest=(kind:string,id:string)=>db().prepare('SELECT * FROM quote_engine_versions WHERE kind=? AND record_id=? ORDER BY version DESC LIMIT 1').bind(kind,id).first<Revision>();
const verified=(kind:string,id:string)=>db().prepare("SELECT * FROM quote_engine_versions WHERE kind=? AND record_id=? AND status='approved' ORDER BY version DESC LIMIT 1").bind(kind,id).first<Revision>();
const list=async(kind:string,status?:string)=>(await db().prepare(`SELECT q.* FROM quote_engine_versions q WHERE q.kind=? AND
  q.version=(SELECT MAX(v.version) FROM quote_engine_versions v WHERE v.kind=q.kind AND v.record_id=q.record_id ${status?'AND v.status=?':''})
  ORDER BY q.created_at DESC`).bind(...(status?[kind,status]:[kind])).all<Revision>()).results;

async function append(u:any,kind:string,id:string,version:number,status:string,payload:unknown){
  const r=await db().prepare("INSERT INTO quote_engine_versions(kind,record_id,version,status,actor,payload,created_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(kind,record_id,version) DO NOTHING")
    .bind(kind,id,version+1,status,u.email,JSON.stringify(payload),stamp()).run();
  check(r.meta.changes,'نسخه هم‌زمان تغییر کرده است. صفحه را تازه‌سازی کنید.',409);
  return {id,version:version+1,status};
}

async function catalog(){
  const bank=await verified('catalog','approved');
  const custom=(await list('service','approved')).map(row=>JSON.parse(row.payload) as Service);
  const today=financialToday();
  const base=(bank?JSON.parse(bank.payload).services:[]) as Service[];
  const valid=(s:Service)=>!s.validFrom||s.validFrom<=today&&(!s.validTo||s.validTo>=today);
  const reference:Service[]=microbiology.map(s=>({code:s.code,title:s.title,unit:'نیازمند بررسی',
    domain:'MIC',rate:null,source:'پیش‌نویس LAB08، بدون تعرفهٔ مصوب',description:'خدمت مرجع میکروبیولوژی'}));
  const descriptions=new Map(caseServiceDescriptions().map(entry=>[entry.tariff_id,entry]));
  const services=[...base,...custom,...reference].map(service=>{
    const prefix=service.domain==='MO'?'GE':service.domain;
    const source=descriptions.get(prefix+':'+service.code)||descriptions.get(service.domain+':'+service.code);
    const updated=source?{...service,title:source.title,description:source.description,english:source.english_title||service.english,
      aliases:[...new Set([...(service.aliases||[]),service.title])]}:service;
    return valid(updated)?updated:{...updated,rate:null};
  });
  return {services,version:bank?.version??0};
}

type Template={source:string;bank:string[]};
async function footerSettings(){
 const row=await verified('quote_footer','default');
 return {text:row?JSON.parse(row.payload).text:defaultQuoteFooter,version:row?.version??0};
}

async function template():Promise<Template|null>{
  const row=await verified('template','official');
  return row?JSON.parse(row.payload):null;
}
const parseQuote=(r:Revision)=>JSON.parse(r.payload);
async function ownedQuote(u:any,id:string){
  const row=await latest('quote',id);
  check(row&&(isPrimaryOwner(u)||parseQuote(row).creator===u.email),'پیش‌فاکتور پیدا نشد.',404);
  return row!;
}
async function caseSnapshot(u:any,id:string){
  const record=await motherProject(u,id);
  const mother=record.details.mother;
  check(!mother.archived,'پرونده فعال پیدا نشد.',404);
  const account=await resultResearcherAccount(record.id);
  const contact=account?await db().prepare('SELECT email FROM researcher_accounts WHERE id=?').bind(account).first<{email:string}>():null;
  return {id:record.id,title:record.title,client:mother.customer?.name||mother.customer_name||mother.researcher_name||mother.client_name||record.title,
    email:contact?.email||'',account};
}

export async function quoteDesk(u:any){
  requireQuote(u);
  const {services,version}=await catalog();
  const president=isPrimaryOwner(u);
  const rules=(await list('rule','approved')).map(r=>({id:r.record_id,version:r.version,...JSON.parse(r.payload)}));
  const pending=president?[...(await list('service')),...(await list('rule'))].filter(r=>r.status==='pending')
    .map(r=>({kind:r.kind,id:r.record_id,version:r.version,...JSON.parse(r.payload)})):[];
  const quotes=(await list('quote')).filter(r=>president||parseQuote(r).creator===u.email)
    .map(r=>({id:r.record_id,version:r.version,status:r.status,...parseQuote(r),bank:undefined}));
  const senders=president?(await sources()).filter(s=>s.method==='gmail_oauth'&&s.enabled&&s.gmailSend)
    .map(s=>({id:s.id,address:s.address})):[];
  const cases=canMother(u)||canFinance(u)?(await readMother(u,new URLSearchParams({all:'1'}))).projects
    .filter((record:any)=>!record.archived).map((record:any)=>({id:record.id,title:record.title,code:record.case_code,invoice:record.invoice_number})):[];
  return {services,version,rules,pending,quotes,senders,president,cases,footer:await footerSettings(),templateReady:!!await template()};
}

function text(value:unknown,label:string,max:number,required=false){
  check(str(value,max,required),label+' معتبر نیست.');
  return (value as string).trim();
}

function serviceProposal(b:any):Service{
  const code=text(b.code,'کد خدمت',40,true).toUpperCase();
  check(/^OTH-[A-Z0-9-]+$/.test(code),'کد خدمت باید با OTH- شروع شود.');
  const rate=b.rate===null?null:b.rate;
  check(rate===null||integer(rate,1)&&typeof b.validFrom==='string'&&!!b.validFrom&&day(b.validFrom),'تاریخ اعتبار برای تعرفه الزامی است.');
  const aliases=text(b.aliases||'','مترادف‌ها',1200).split(/[,،\n]/).map(s=>s.trim()).filter(Boolean);
  check(validDomain(b.domain),'حوزه آزمایشگاهی معتبر نیست.');
  return {code,domain:b.domain,title:text(b.title,'نام فارسی',240,true),english:text(b.english||'','نام انگلیسی',240),
    aliases,unit:text(b.unit,'واحد',80,true),description:text(b.description,'شرح خدمات',8000,true),
    rate,validFrom:text(b.validFrom||'','تاریخ اعتبار',10),source:text(b.source,'منبع',900,true),
    steps:text(b.steps||'','مراحل',8000),formula:text(b.formula||'','فرمول',2000),
    sample:text(b.sample||'','شرایط نمونه',2000),notes:text(b.notes||'','قوانین و حوزه',4000)};
}

async function draftLines(raw:unknown,manualPricing:boolean){
  const {services}=await catalog();
  check(Array.isArray(raw)&&raw.length>0&&raw.length<=200,'حداقل یک و حداکثر ۲۰۰ ردیف لازم است.');
  return (raw as Line[]).map((row):Line=>{
    const code=text(row.code,'شناسه',60,true);
    const service=services.find(s=>s.code===code);
    check(service||code.startsWith('MAN-'),'خدمت از بانک انتخاب نشده است.');
    check(validDomain(row.domain),'حوزه آزمایشگاهی معتبر نیست.');
    check(row.quantity===null||integer(row.quantity,1,10000000),'تعداد معتبر نیست.');
    check(row.rate===null||integer(row.rate,1),'نرخ معتبر نیست.');
    check(row.rate===null||service?.rate!=null||(manualPricing&&!service&&code.startsWith('MAN-')),'خدمت فاقد تعرفه باید ابتدا در بانک به تصویب برسد.');
    return {code,domain:service?.domain??row.domain,title:text(row.title,'شرح ردیف',500,true),
      unit:text(row.unit,'واحد',80,true),quantity:row.quantity,rate:row.rate,notes:text(row.notes||'','توضیحات ردیف',4000)};
  });
}

export async function writeQuoteEngine(u:any,b:any){
  requireQuote(u);
  if(b.action==='analyze'){
    const {services}=await catalog();
    const rules=(await list('rule','approved')).map(r=>JSON.parse(r.payload) as Rule);
    return matchQuote(text(b.request,'درخواست پژوهشگر',30000,true),services,rules);
  }
  if(b.action==='case'){
    const linked=await caseSnapshot(u,text(b.caseId,'شناسه پرونده',120,true));
    const invoice=await readLinkedCaseInvoice(u,linked.id);
    return {title:linked.title,recipientReady:email.test(linked.email),descriptions:(invoice?.lines||[]).map((line:any)=>line.description).filter(Boolean)};
  }
  if(b.action==='save_footer'){
    requirePresident(u);
    const footer=text(b.footer,'متن ثابت انتهای پیش‌فاکتور',16000,true);
    const current=await footerSettings();
    check(current.version===b.version,'نسخه متن ثابت تغییر کرده است. صفحه را تازه‌سازی کنید.',409);
    return append(u,'quote_footer','default',current.version,'approved',{text:footer});
  }
  if(b.action==='import_catalog'){
    requirePresident(u);
    const raw=typeof b.raw==='string'?b.raw:'';
    check(raw.length>0&&raw.length<=300000,'فایل JSON کاتالوگ معتبر لازم است.');
    let services:Service[];
    try{services=catalogServices(JSON.parse(raw.replace(/^\uFEFF/,'')));}
    catch(error){throw new IntegrationError(error instanceof Error?error.message:'کاتالوگ JSON معتبر نیست.');}
    const checksum=await digest(raw),current=await latest('catalog','approved');
    if(current&&JSON.parse(current.payload).checksum===checksum)return {version:current.version};
    return append(u,'catalog','approved',current?.version??0,'approved',{source:approvedCatalogUrl,checksum,services});
  }
  if(b.action==='import_template'){
    requirePresident(u);
    check(typeof b.base64==='string'&&b.base64.length>0&&b.base64.length<=400000,'فایل XLSX تا ۳۰۰ کیلوبایت انتخاب کنید.');
    const bytes=Buffer.from(b.base64,'base64');
    let cells:unknown[];
    try{cells=(await readSheet(new Uint8Array(bytes).buffer,1)).flat();}
    catch{throw new IntegrationError('فایل Excel خوانده نشد. یک فایل XLSX سالم انتخاب کنید.');}
    const bank=cells.filter((cell):cell is string=>typeof cell==='string'&&/اطلاعات واریز رسمی/.test(cell)&&/حساب/.test(cell)&&quoteIbans(cell).length===1);
    check(bank.length===1,'در برگه اول، یک ردیف «اطلاعات واریز رسمی» با نام صاحب حساب و شماره شبای معتبر درج کنید.');
    const current=await latest('template','official');
    if(current&&JSON.parse(current.payload).bank?.[0]===bank[0])return {version:current.version};
    return append(u,'template','official',current?.version??0,'approved',{source:approvedTemplateUrl,bank});
  }
  if(b.action==='propose_service'||b.action==='propose_rule'){
    const kind=b.action==='propose_service'?'service':'rule';
    const listItems=(value:unknown)=>text(value,'فهرست',1800,true).split(/[,،\n]/).map(x=>x.trim()).filter(Boolean);
    const payload=kind==='service'?serviceProposal(b):{aliases:listItems(b.aliases),codes:listItems(b.codes),
      notes:text(b.notes,'متن و توضیح قاعده',8000,true)};
    const id=kind==='service'?(payload as Service).code:crypto.randomUUID();
    check(!await latest(kind,id),'این کد قبلاً در حافظه ثبت شده است.',409);
    if(kind==='rule'){const {services}=await catalog();check((payload as Rule).codes.every(code=>services.some(s=>s.code===code)),'کد خدمت قاعده معتبر نیست.');}
    return append(u,kind,id,0,'pending',payload);
  }
  if(b.action==='approve_memory'){
    requirePresident(u);
    check(['rule','service'].includes(b.kind)&&uid.test(b.id),'شناسه حافظه معتبر نیست.');
    const current=await latest(b.kind,b.id);
    check(current?.version===b.version&&current?.status==='pending','نسخه قابل تأیید نیست.',409);
    return append(u,b.kind,b.id,b.version,'approved',JSON.parse(current!.payload));
  }

  check(uid.test(b.id)&&integer(b.version,0,1000000),'شناسه یا نسخه پیش‌فاکتور معتبر نیست.');
  const old=Number(b.version)>0?await ownedQuote(u,b.id):null;
  check(!old||old.version===b.version,'نسخهٔ پیش‌فاکتور تغییر کرده است.',409);
  if(b.action==='save'){
    check(!old||old.status==='draft','فقط پیش‌نویس قابل ویرایش است.',409);
    const linked=await caseSnapshot(u,text(b.caseId,'شناسه پرونده',120,true));
    const lines=await draftLines(b.lines,isPrimaryOwner(u));
    const discount=b.discount??0,bps=b.bps??0,fullPayment=b.fullPayment===true;
    check(!fullPayment||discount===0,'تخفیف تسویه کامل با تخفیف دستی ترکیب نمی‌شود.');
    const totals=quoteTotals(lines,discount,bps,false);
    const previous=old?parseQuote(old):null;
    const footerBase=previous?.footerBase??previous?.footer??(await footerSettings()).text;
    const footer=quoteFooterForTax(footerBase,bps);
    const saved=await append(u,'quote',b.id,b.version,'draft',{creator:old?parseQuote(old).creator:u.email,
      caseId:linked.id,caseTitle:linked.title,client:linked.client,recipientReady:email.test(linked.email),lines,discount,bps,fullPayment,totals,footerBase,footer,
      request:text(b.request||'','متن درخواست',30000),notes:text(b.notes||'','توضیحات',4000),
      payment:text(b.payment||defaultPayment,'شرایط پرداخت',4000,true)});
    return {...saved,recipientReady:email.test(linked.email),footer,footerBase};
  }
  if(b.action==='send'){
    requirePresident(u);
    check(old&&['draft','sending'].includes(old.status),'سند قابل ارسال نیست.',409);
    const data=parseQuote(old!);
    check(data.totals.incomplete===0,'تعداد یا تعرفهٔ بعضی ردیف‌ها ناقص است.');
    const linked=await caseSnapshot(u,data.caseId);
    check(email.test(linked.email),'پرونده به حساب پژوهشگر با ایمیل معتبر متصل نیست.');
    const approved=await template();
    check(approved,'قالب رسمی ابتدا باید به حافظهٔ موتور اضافه شود.',409);
    const footerIbans=quoteIbans(data.footer||'');
    const templateIbans=quoteIbans(approved!.bank.join(' '));
    check(!footerIbans.length||footerIbans.length===1&&templateIbans.includes(footerIbans[0]),
      'شماره شبای متن ثابت با قالب بانکی یکسان نیست. اطلاعات واریز را پیش از ارسال بررسی کنید.',409);
    const sender=(await sources()).find(s=>s.id===b.sender&&s.method==='gmail_oauth'&&s.enabled&&s.gmailSend);
    check(sender,'صندوق رسمی دارای مجوز ارسال را انتخاب کنید.',409);
    const snapshot=old!.status==='sending'?data:{...data,totals:quoteTotals(data.lines,data.discount,data.bps,data.fullPayment),bank:footerIbans.length?[]:approved!.bank,templateSource:approved!.source,
      senderId:sender!.id,recipient:linked.email,approvalAt:stamp(),approvedBy:u.email};
    check(snapshot.recipient===linked.email&&snapshot.senderId===sender!.id,'گیرنده یا صندوق ارسال تغییر کرده؛ وضعیت پیام قبلی بررسی شود.',409);
    const version=old!.status==='sending'?old!.version:(await append(u,'quote',b.id,b.version,'sending',snapshot)).version;
    const {quotePDF}=await import('./quote-engine-export');
    const result=await sendGmail(sender!,{to:linked.email,subject:'پیش‌فاکتور SYNAPSE — '+b.id,
      body:'پیش‌فاکتور تأییدشدهٔ پروندهٔ شما به پیوست ارسال شده است.',
      files:[{name:'SYNAPSE-Quote-'+b.id+'.pdf',data:Buffer.from(await quotePDF(b.id,snapshot,true))}],
      key:'quote-'+b.id+'-'+version,fingerprint:await digest(JSON.stringify(snapshot))});
    return append(u,'quote',b.id,version,'sent',{...snapshot,messageId:result.id,sentAt:stamp()});
  }
  throw new IntegrationError('عملیات معتبر نیست.');
}

export async function quoteForExport(u:any,id:string){
  requireQuote(u);
  const row=await ownedQuote(u,id);
  return {data:parseQuote(row),official:row.status==='sent'||row.status==='sending'};
}
