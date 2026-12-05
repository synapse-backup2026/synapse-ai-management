import {db} from './staff-server';
import {check} from './integration-store';
export const departmentAreas:Record<string,string>={'حیوانی':'مطالعات حیوانی','پاتولوژی':'بافت‌شناسی و پاتولوژی','سلولی':'تکنیک‌های سلولی','مولکولی':'مولکولی و پروتئینی','پروتئینی':'مولکولی و پروتئینی','بیوشیمی':'بیوشیمی','میکروبیولوژی':'میکروب‌شناسی','سایر خدمات آزمایشگاهی':'سایر خدمات تخصصی'};
export function motherJob(j:any){try{return JSON.parse(j.notes||'{}').mother_project||''}catch{return ''}}
export function custodyMovement(item:any,b:any,u:any){
 check(typeof b.key==='string'&&b.key.length>0&&b.key.length<=160,'شناسه درخواست پایدار لازم است.');const previous=(item.events||[]).find((e:any)=>e.key===b.key);if(previous){check(previous.quantity===b.quantity&&previous.stage===b.stage&&previous.location===b.location&&previous.destination===(b.destination||''),'شناسه تحویل به اطلاعات دیگری تعلق دارد.',409);return item;}
 check(['intake','send','receive','consume','dispose','return_send','return_receive','return_to_researcher'].includes(b.stage)&&typeof b.quantity==='number'&&Number.isFinite(b.quantity)&&b.quantity===Number(b.quantity.toFixed(3))&&b.quantity>0&&b.quantity<=100000&&(!['عدد','قطعه'].includes(item.unit)||Number.isSafeInteger(b.quantity)),'مرحله و تعداد معتبر وارد شود.');
 check(typeof b.from==='string'&&b.from.trim()&&b.from.length<=180&&typeof b.to==='string'&&b.to.trim()&&b.to.length<=180&&typeof b.condition==='string'&&b.condition.trim()&&b.condition.length<=2000,'طرفین تحویل و شرایط لازم است.');const time=Date.parse(b.at);check(Number.isFinite(time)&&/(Z|[+-]\d\d:\d\d)$/.test(b.at)&&time<=Date.now()+300000&&(!(item.events||[]).some((e:any)=>e.stage!=='storage')||time>=Date.parse(item.events.filter((e:any)=>e.stage!=='storage').at(-1).at)),'تاریخ و ساعت تحویل معتبر نیست.');
 const deliveryStatus=String(b.delivery_status||'');
 check(!deliveryStatus||['کامل','جزئی','نامناسب','در انتظار تکمیل'].includes(deliveryStatus),'وضعیت تحویل معتبر نیست.');
 const measured=(value:number)=>Number(value.toFixed(3));
 const stock={...(item.stock||{})},pending={...(item.pending||{})},issues={...(item.issues||{})},location=String(b.location||''),destination=String(b.destination||''),q=b.quantity;
 if(b.stage==='intake'){check(location==='institute','دریافت اولیه در پژوهشکده ثبت می‌شود.');stock.institute=measured((stock.institute||0)+q);}
 else if(b.stage==='send'){check(item.destinations.includes(destination)&&destination!==location&&(location==='institute'||item.destinations.includes(location)),'مقصد معتبر همین مورد انتخاب شود.');check((stock[location]||0)>=q,'موجودی کافی نیست.');stock[location]=measured(stock[location]-q);pending[destination]=measured((pending[destination]||0)+q);}
 else if(b.stage==='receive'){check(item.destinations.includes(location)&&(pending[location]||0)>=q,'تعداد در انتظار دریافت کافی نیست.');pending[location]=measured(pending[location]-q);stock[location]=measured((stock[location]||0)+q);issues[location]=b.discrepancy===true;}
 else if(b.stage==='return_send'){
  check(destination==='institute'&&item.destinations.includes(location),'عودت باید از آزمایشگاه همین نمونه به پذیرش باشد.');
  check((stock[location]||0)>=q,'موجودی کافی نیست.');
  stock[location]=measured(stock[location]-q);
  pending.institute=measured((pending.institute||0)+q);
 }
 else if(b.stage==='return_receive'){
  check(!u.laboratory&&location==='institute'&&(pending.institute||0)>=q,'مقدار در انتظار عودت به پذیرش کافی نیست.');
  pending.institute=measured(pending.institute-q);
  stock.institute=measured((stock.institute||0)+q);
  issues.institute=b.discrepancy===true;
 }
 else if(b.stage==='return_to_researcher'){
  check(!u.laboratory&&location==='institute'&&!issues.institute,'رفع مغایرت عودت پیش از تحویل لازم است.',409);
  check((stock.institute||0)>=q,'موجودی پذیرش کافی نیست.');
  stock.institute=measured(stock.institute-q);
 }
 else if(b.stage==='dispose'){check(u.manager&&(location==='institute'||item.destinations.includes(location))&&typeof b.evidence_url==='string'&&/^https:\/\//.test(b.evidence_url)&&typeof b.reason==='string'&&b.reason.trim(),'امحای مستند فقط با مدیریت و مدرک معتبر است.',403);check((stock[location]||0)>=q,'موجودی کافی نیست.');stock[location]=measured(stock[location]-q);}
 else {check(item.destinations.includes(location)&&(stock[location]||0)>=q,'موجودی دریافت‌شده کافی نیست.');stock[location]=measured(stock[location]-q);}
 return {...item,stock,pending,issues,total:measured((item.total||0)+(b.stage==='intake'?q:0)),storage:String(b.storage??item.storage??'').slice(0,1000),events:[...(item.events||[]),{key:b.key,stage:b.stage,quantity:q,location,destination,from:b.from.trim(),to:b.to.trim(),condition:b.condition.trim(),...(deliveryStatus?{delivery_status:deliveryStatus}:{}),at:new Date(time).toISOString(),actor:u.email,...(b.stage==='dispose'?{evidence_url:b.evidence_url,reason:b.reason}:{}),notes:String(b.notes||'').slice(0,4000)}]};
}
export async function jobMotherRecord(j:any){const id=motherJob(j);if(!id)return null;const r=await db().prepare("SELECT r.*,w.details FROM staff_records r JOIN staff_work_details w ON w.record_id=r.id WHERE r.id=? AND r.kind='project'").bind(id).first<any>();if(!r)return null;const m=JSON.parse(r.details||'{}').mother;return m?{r,m}:null;}
export async function motherSampleContext(j:any){const data=await jobMotherRecord(j);if(!data)return null;const items=(data.m.inventory||[]).filter((i:any)=>i.destinations.includes(j.laboratory_id));const ready=items.length>0&&items.every((i:any)=>i.work_versions?.[j.id]===j.work_version&&!i.issues?.[j.laboratory_id]&&!(i.pending?.[j.laboratory_id]>0)&&i.events.some((e:any)=>e.stage==='receive'&&e.location===j.laboratory_id));const closed=ready&&items.every((i:any)=>!(i.stock?.[j.laboratory_id]>0)&&!(i.pending?.[j.laboratory_id]>0));return {required:true,ready,closed,samples:items.map((i:any)=>({id:i.id,payload:{code:data.m.invoice_number,quantity:i.total,status:'received',item:i}})),basis:items.map((i:any)=>[i.id,i.total,i.work_versions?.[j.id],!!i.issues?.[j.laboratory_id],i.events.filter((e:any)=>e.stage==='receive'&&e.location===j.laboratory_id).map((e:any)=>[e.key,e.quantity,e.condition,e.at])])};}
export async function motherExecutionPermit(j:any){const data=await jobMotherRecord(j);if(!data||j.reference!==data.m.invoice_number)return null;const {r,m}=data;if(!m.dispatch_approval&&!m.documents?.some((f:any)=>f.kind==='invoice'))return null;
 const receipts=m.documents.filter((f:any)=>f.kind==='receipt'&&Number(f.amount)>0&&(!f.payment_id||m.payments?.some((p:any)=>p.id===f.payment_id&&p.status!=='needs_correction')));if(!receipts.length)return null;
 const sql="EXISTS(SELECT 1 FROM staff_records p JOIN staff_work_details w ON w.record_id=p.id JOIN finance_files f ON f.target_id=p.id AND f.context='evidence' WHERE p.id=? AND p.revision=? AND f.id=? AND f.content_hash=? AND COALESCE((SELECT json_extract(e.body,'$.status') FROM finance_events e WHERE e.entity_id=f.id AND e.action='receipt-review' ORDER BY e.created_at DESC,e.rowid DESC LIMIT 1),'pending') NOT IN ('mismatch','rejected') AND EXISTS(SELECT 1 FROM staff_events e WHERE e.record_id=p.id AND e.action='mother-receipt-finance' AND json_extract(e.body,'$.file_id')=f.id))";for(const receipt of receipts){const args=[r.id,r.revision,receipt.id,receipt.hash];if(await db().prepare('SELECT 1 ok WHERE '+sql).bind(...args).first())return {sql,args};}return null;
}
