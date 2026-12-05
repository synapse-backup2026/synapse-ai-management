import {organizationalCode} from './organizational-logins';
import {hasDataAccess} from './auth-policy';
import {unifiedRequiredAccess} from './unified-intake-routing';
import {accountingIntakeTopic,scientificIntakeIds,seniorResearchMayReview} from './unified-intake-taxonomy';
export const requestFamilies=[
 ['A01','ثبت سفارش و پذیرش','customer_manager'],['A02','مشاوره علمی پیش از سفارش','scientific_manager'],['A03','پیش‌فاکتور و فاکتور','finance_manager'],['A04','پرداخت‌ها و امور بانکی','finance_manager'],['A05','تحویل و پذیرش نمونه','customer_manager'],['A06','انتقال و جابه‌جایی نمونه','customer_manager'],['A07','پیگیری اجرای سفارش','customer_manager'],['A08','دریافت نتایج از آزمایشگاه','research_specialist'],['A09','تحویل نتیجه به مشتری','customer_manager'],['A10','مشاوره پس از نتیجه و رفع اشکال','research_manager'],['A11','اصلاح، تکمیل یا تغییر سفارش','scientific_manager'],['A12','لغو سفارش، شکایت و اختلاف','customer_manager'],['A13','درخواست‌های مستقیم آزمایشگاه','research_specialist'],['A14','مکاتبات و امور اداری','administration_manager'],['A15','منابع انسانی و درخواست کارکنان','administration_manager'],['A16','هزینه، تنخواه و تأمین خدمات','administration_manager'],['A17','فناوری اطلاعات و پشتیبانی','it_security_manager'],['A18','توسعه، همکاری و سایر ارتباطات','executive_director']
].map(([id,title,role])=>({id,title,role}));
export const requestStates:Record<string,string>={new:'جدید',identified:'شناسایی‌شده',incomplete:'نیازمند تکمیل اطلاعات',awaiting_assignment:'در انتظار انتصاب مسئول',routed:'ارجاع‌شده',doing:'در حال انجام',waiting_customer:'منتظر پاسخ مشتری',waiting_internal:'منتظر اقدام واحد داخلی',waiting_lab:'منتظر پاسخ آزمایشگاه یا پیمانکار',waiting_approval:'منتظر تأیید',ready:'آماده پاسخ یا تحویل',done:'انجام‌شده',closed:'بسته‌شده',reopened:'بازگشایی‌شده',exception:'نیازمند بررسی استثنا',triage:'نیازمند تعیین مسیر'};
export const partyKinds=['customer','employee','laboratory','contractor','institution','other'];
const patterns:[string,RegExp][]=[['A17',/مشکل.*(ورود|دسترسی|سامانه|سایت|ایمیل)|خطای.*(فرم|سامانه)|شبکه|رایانه|امنیت|خرابی/],['A15',/استخدام|رزومه|مصاحبه|پرسنل|مرخصی|گواهی.*کار|آموزش.*کارمند/],['A18',/پیشنهاد همکاری|همکاری صنعتی|جذب پروژه|قرارداد جدید|بازاریابی|مشارکت|توسعه فناوری|درخواست رسانه/],['A16',/تنخواه|ثبت هزینه|خرید|پرداخت داخلی|تسویه هزینه|تأمین.*(مواد|تجهیزات)/],['A12',/شکایت|اختلاف|لغو سفارش|انصراف|اعتراض/],['A04',/واریز|واریزی|پرداخت|رسید|بانکی|مانده.*(حساب|بدهی)|استرداد وجه/],['A12',/شکایت|اختلاف|لغو سفارش|انصراف|اعتراض/],['A10',/ایراد علمی|تفسیر|رفع اشکال.*نتیجه|اصلاح گزارش|بررسی مجدد|کیفیت نتیجه/],['A11',/افزودن.*(آزمایش|خدمت)|حذف خدمت|تغییر.*(دامنه|روش|خدمت)|تکرار آزمایش|اصلاح.*سفارش/],['A06',/باقی.?مانده نمونه|بازپس|انتقال نمونه|جابه.?جایی نمونه|نگهداری نمونه|نمونه مازاد/],['A05',/تحویل.*نمونه|پذیرش نمونه|ارسال نمونه|بسته.?بندی|نمونه.*(آسیب|کسری|نامناسب)/],['A03',/فاکتور|تعرفه|اصلاح مبلغ/],['A02',/مشاوره|طراحی مطالعه|انتخاب تکنیک|امکان.?سنجی|پروتکل/],['A07',/وضعیت.*(اجرا|آزمایش|سفارش)|پیگیری اجرا|تأخیر.*(آزمایش|آزمایشگاه|خدمت)|پیشرفت|اتمام.*پروژه/],['A09',/نتیجه نهایی|ارسال.*نتیجه|تحویل.*نتیجه|عدم دریافت.*نتیجه|پیگیری.*نتیجه/],['A14',/وزارت|بیمه|پارک.*فناوری|نامه|مکاتبه|جلسه|مصوبات/],['A01',/ثبت.*(سفارش|پروژه)|اطلاعات خدمات|مشخصات محقق|مدارک اولیه|درخواست.*سفارش/]];
export function classifyCommunication(b:any){const text=String(b.title||'')+' '+String(b.sourceBody||b.body||'')+' '+String(b.subtype||''),party=b.partyKind||'customer';let id=b.family||patterns.find(([,re])=>re.test(text))?.[0]||'A18';if(party==='laboratory'&&!b.family)id=/ارسال.*نتیجه|فایل خام|گزارش آزمایش|نتیجه.*آماده/.test(text)?'A08':'A13';if(party==='contractor'&&!b.family&&/تأخیر.*(اجرا|خدمت)/.test(text))id='A07';let family=requestFamilies.find(f=>f.id===id)||requestFamilies[17],role=family.role;
 if(id==='A03'&&/تخصصی|انتخاب.*خدمت|علمی|طراحی/.test(text))role='scientific_manager';
 if(id==='A07'&&party==='contractor')role='research_specialist';
 if(id==='A13')role=/پرداخت|مالی|فاکتور/.test(text)?'finance_manager':/ورود|سامانه|دسترسی|خطا/.test(text)?'it_security_manager':/علمی|روش|کیفیت|فنی|پروتکل/.test(text)?'research_manager':/مشتری|تحویل.*مشتری/.test(text)?'customer_manager':'research_specialist';
 const roles=new Set([role]);if(['A05','A06','A07'].includes(id)&&role==='customer_manager')roles.add('research_specialist');if(['A09','A11','A16'].includes(id))roles.add('finance_manager');if(id==='A09')roles.add('research_manager');if(id==='A11')roles.add('customer_manager');if(id==='A12')roles.add(/مالی|هزینه|استرداد/.test(text)?'finance_manager':/علمی|کیفیت/.test(text)?'research_manager':'executive_director');
 return {family:family.id,role,roles:[...roles],triage:family.id==='A18',sensitive:['A04','A15','A16'].includes(id)||/رمز|کد ورود|گردش حساب|محرمانه/.test(text),unsafe:/\.(exe|js|bat|cmd|scr|ps1)(\?|$)/i.test(JSON.stringify(b.attachments||[]))||/هرزنامه|اسپم|فیشینگ/.test(text)};
}
export function requestRouting(r:any){try{return typeof r.routing==='string'?JSON.parse(r.routing):r.routing||null}catch{return null}}
export function oversightCategories(u:any):string[]{
 const role=organizationalCode(u?.username||u?.organizationalUsername||'');
 if(role==='executive_director'&&hasDataAccess(u,'projects'))return [...scientificIntakeIds,'service_orders'];
 if(role==='finance_manager'&&hasDataAccess(u,'billing_ops'))return ['service_finance'];
 return [];
}
export function mayAccessIntakeCategory(u:any,category:string,topic?:string){
 const role=organizationalCode(u?.username||u?.organizationalUsername||'');
 if(role==='accountant'&&category==='service_finance'&&topic!==undefined&&topic!==accountingIntakeTopic)return false;
 return oversightCategories(u).includes(category)||hasDataAccess(u,unifiedRequiredAccess(category))||category==='service_projects'&&hasDataAccess(u,'operations');
}
export function mayReadIntakeWork(u:any,classification:{category?:string;topic?:string}|undefined){
 return !classification||classification.category!=='service_finance'
  ||organizationalCode(u?.username||u?.organizationalUsername||'')!=='accountant'
  ||classification.topic===accountingIntakeTopic;
}
export function mayReadRequest(u:any,r:any){if(!u||r?.archived_at)return false;const m=requestRouting(r);if(!m)return false;if(u.manager&&u.email==='ekramiihamid@gmail.com')return true;if(u.laboratory)return !!m.laboratoryId&&m.laboratoryId===u.laboratoryId&&(m.sourceLab===true||!!m.jobId);const role=organizationalCode(u.username||u.organizationalUsername||'');
 if(m.unifiedIntake){
  const senior=role==='research_manager'&&hasDataAccess(u,'research_supervision')&&seniorResearchMayReview(m.unifiedIntake.category);
  if(!senior&&!mayAccessIntakeCategory(u,m.unifiedIntake.category,m.unifiedIntake.topic||''))return false;
  return oversightCategories(u).includes(m.unifiedIntake.category)||senior||r.created_by===u.email||r.assignee===u.email||m.roles?.includes(role);
 }
 return r.created_by===u.email||m.roles?.includes(role)||(!m.sensitive&&m.ownerRole===role);}
export function requestLegacyCategory(family:string){return ['A03','A04'].includes(family)?'billing':['A08','A09','A10'].includes(family)?'results':['A14','A15','A16'].includes(family)?'internal':family==='A17'?'system':family==='A07'||family==='A13'?'projects':'customers'}

export function mayReadRequestSource(u:any,r:any){const m=requestRouting(r);if(!m)return true;if(u.manager&&u.email==='ekramiihamid@gmail.com')return true;const role=organizationalCode(u.username||u.organizationalUsername||'');if(m.unifiedIntake){
 const senior=role==='research_manager'&&hasDataAccess(u,'research_supervision')&&seniorResearchMayReview(m.unifiedIntake.category);
 return oversightCategories(u).includes(m.unifiedIntake.category)||senior||mayAccessIntakeCategory(u,m.unifiedIntake.category,m.unifiedIntake.topic||'')&&(r.created_by===u.email||r.assignee===u.email||(m.dataRoles||[m.ownerRole]).includes(role));
}return r.created_by===u.email||!m.sensitive||(m.dataRoles||[m.ownerRole]).includes(role);}
export function mayReplyToCommunication(user:any,request:any){
 return !!user&&!user.laboratory&&!request.archived_at&&mayReadRequest(user,request)&&mayReadRequestSource(user,request);
}
export function redactRequest(u:any,r:any){return mayReadRequestSource(u,r)?r:{...r,title:'اقدام مرتبط با درخواست '+r.id.slice(-8),source_body:'جزئیات محرمانه فقط در واحد مجاز نمایش داده می‌شود.',attachments:'[]',resolution:'',client_name:'',phone:'',email:'',intake_notes:''};}

export function ticketNoteVisible(u:any,e:any){if(e.action!=='internal-ticket-note')return true;if(u?.manager&&u.email==='ekramiihamid@gmail.com')return true;try{return JSON.parse(e.body).role===organizationalCode(u?.username||u?.organizationalUsername||'')}catch{return false}}

export function ticketCommunicationVisible(u:any,c:any){try{const m=JSON.parse(c.metadata||'{}');return u?.email==='ekramiihamid@gmail.com'||c.created_by===u?.email||!m.allowedRoles||m.allowedRoles.includes(organizationalCode(u?.username||u?.organizationalUsername||''))}catch{return false}}
