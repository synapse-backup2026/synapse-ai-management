import {intakeDefaultResponsibility,responsibilityByPosition,unifiedIntakeCategories,type IntakeRoleId} from './unified-intake-taxonomy.ts';

const approvedPositions=Object.fromEntries(Object.entries(responsibilityByPosition).map(([position,role])=>[role,position])) as Record<IntakeRoleId,string>;
export function unifiedPosition(role:IntakeRoleId):string{
 return approvedPositions[role]||'unified_pending_'+role;
}
export const isUnifiedPendingPosition=(code:string)=>code.startsWith('unified_pending_');
export function verifiedUnifiedClassification(category:string,topic:string){
 const classification=intakeDefaultResponsibility(category,topic);
 if(!classification)throw new Error('دسته و موضوع مصوب معتبر نیست.');
 return {...classification,position:unifiedPosition(classification.role),version:2 as const};
}

const normalize=(text:string)=>text.normalize('NFKC').replace(/[يى]/g,'ی').replace(/ك/g,'ک')
 .replace(/[‌‍]/g,' ').replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim();
const catalog=unifiedIntakeCategories.flatMap(c=>c.topics.filter(t=>!t.title.startsWith('سایر ')).map(t=>({
 category:c.id,topic:t.title,phrase:normalize(t.title),
})));
const aliases=[
 ['service_results','زمان تحویل نتایج',/(?:زمان|تاریخ|موعد) (?:دریافت |آماده شدن |تحویل )?(?:نتیجه|نتایج)/],
 ['service_results','نحوه ارسال نتایج',/(?:ارسال|دریافت|تحویل|جواب) (?:نتیجه|نتایج|آزمایش)/],
 ['service_orders','اصلاح پیش‌فاکتور',/(?:اصلاح|تصحیح|ویرایش) (?:پیش ?)?فاکتور/],
 ['service_orders','ارسال پیش‌فاکتور',/(?:ارسال|دریافت|درخواست|صدور) پیش ?فاکتور/],
 ['service_finance','پرداخت‌ها و واریزی‌ها',/رسید (?:پرداخت|واریز)|واریز وجه|فیش واریزی|تسویه حساب/],
 ['service_it','ایراد فنی سایت',/(?:مشکل|خطا|ایراد) (?:ورود|دسترسی|سامانه|سایت)/],
 ['service_orders','تحویل نمونه یا مواد پروژه',/(?:تحویل|ارسال|پذیرش) نمونه/],
 ['service_projects','پیگیری پیشرفت پروژه',/پیگیری (?:وضعیت |پیشرفت )?(?:پروژه|اجرای پروژه|سفارش)/],
] as const;
function matchIntake(text:string){
 const normalized=normalize(text);
 const exact=catalog.filter(t=>(' '+normalized+' ').includes(' '+t.phrase+' ')).sort((a,b)=>b.phrase.length-a.phrase.length)[0];
 if(exact)return verifiedUnifiedClassification(exact.category,exact.topic);
 const alias=aliases.find(([, , pattern])=>pattern.test(normalized));
 return alias?verifiedUnifiedClassification(alias[0],alias[1]):null;
}
export function inferIntakeResponsibility(title:string,body:string){
 // Prefer the subject over the body so quoted payment details do not reroute a results request.
 const currentBody=body.split(/\n(?:\s*>|On .+ wrote:|[- ]*Original Message|From:)/i)[0];
 return matchIntake(title)||matchIntake(currentBody);
}
export function normalizeIranPhone(raw:string){
 const n=String(raw||'').replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)-(c>='۰'?1776:1632))).replace(/[\s()\-]/g,'');
 const local=n.startsWith('+98')?'0'+n.slice(3):n.startsWith('0098')?'0'+n.slice(4):n;
 return /^09[0-9]{9}$/.test(local)?local:'';
}
export function validPersianContactName(raw:string){
 const name=String(raw||'').trim().replace(/\s+/g,' ');
 return name.length<=160&&/^[\p{Script=Arabic}\u200c\s]+$/u.test(name)&&!/[^\p{L}\p{M}\u200c\s]/u.test(name)&&name.split(/\s+/).filter(Boolean).length>=2;
}
export function validOptionalEmail(raw:string){
 return !raw||raw.length<=200&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw.trim());
}

/** Existing access entitlements only: role labels do not bypass any record permission. */
export function unifiedRequiredAccess(category:string){
 return category==='service_finance'?'billing_ops':
 category==='service_admin'?'administration_ops':
 category==='service_it'?'security_ops':
 category==='service_results'?'results_ops':
 category.startsWith('consult_')?'projects':'operations';
}

/** Non-throwing catalog-only resolution for previews and triage.
 * Existing verifiedUnifiedClassification remains the strict write-path contract.
 */
export function resolveInitialResponsibility(categoryId:string,topicTitle:string){
 const classification=intakeDefaultResponsibility(categoryId,topicTitle);
 if(!classification)return {status:'needs_review' as const,categoryId,topicTitle,reason:'دسته یا موضوع مصوب معتبر نیست.'};
 return {status:'resolved' as const,roleId:classification.role,roleLabel:classification.label,categoryId,topicTitle};
}
