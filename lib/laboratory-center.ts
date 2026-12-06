import {writeFinance} from './finance-write';
import {approvedTariffServices,quotationServiceCatalog} from './tariff-bank';
import {storedRequestedLaboratoryServices} from './researcher-order-report';
import {sampleStorageRecord} from './case-sample-storage';
import {canReceiveResearchSamples} from './researcher-sample-intake';
import {readLabReferrals} from './lab-referrals';
import {calculateDocument,canFinance,verifiedNetSQL} from './finance-policy';
import {accountingDocumentMeta,accountingQuoteCompany} from './accounting-policy';
import {caseAction,centerAssignments} from './laboratory-case-workflow';
import {organizationalCode} from './organizational-logins';
import {roleTitle} from './org-role-catalog';
import {normalizeResearchCaseMetadata} from './research-case-metadata';
import {caseHonorific,caseIdentity,centerCaseState,centerCaseStates} from './laboratory-case-policy';
import {laboratoryWriteGuard} from './laboratory-write-guard';
import {canDeleteData} from './deletion-policy';
import {laboratoryOperation, laboratoryOperationContext,linkLaboratoryOperation} from './laboratory-operation-link';
import {scienceContext} from './science-data';
import {canReadScience,canScienceApprove} from './science-policy';
import {writeScience} from './science-write';
import {resolveWorkflowOwner,workflowMember} from './workflow-core';
import {notification} from './work-server';
import {OWNER} from './staff-policy';
import {db} from './staff-server';
import {check,stamp} from './integration-store';
import {digest} from './staff-auth';
import {hasAccess} from './auth-policy';
import {canMother,readMother,writeMother,motherProject} from './laboratory-mother';
import {motherJobs,saveMotherAction} from './mother-workflow';
import {inquiryOnlyLabService,canCoordinate,canReadLabJob,canReadLabEvidence,canExecuteLabJob,executionJob} from './lab-execution-policy';
import {jobFinancialPermit} from './finance-data';
import {sampleContext} from './sample-custody';
import {custodyMovement,departmentAreas,motherExecutionPermit} from './mother-custody';
import {writeLabWorkspace} from './lab-execution-write';
import {dispatchCreate} from './dispatch-engine';
import {ticketCommunicationVisible,mayReadRequest,requestRouting} from './dispatch-policy';
import {laboratoryDomains,jobDomain,jobMetadata,caseStates,ticketTargets,datasetStates,cleanDataset,inquirySubjects,sampleQuantityInStockUnit} from './laboratory-center-policy';
import {tariffCSV} from './tariff-bank';
import animalReviewed from './animal-services-reviewed.json';
import pathologyReviewed from './pathology-services-reviewed.json';
import cellularReviewed from './cellular-services-reviewed.json';
import geneReviewed from './gene-expression-services-reviewed.json';
import westernReviewed from './western-services-reviewed.json';
import elisaReviewed from './elisa-services-reviewed.json';
import microbiologyDraft from './microbiology-services-draft.json';
const pathologyReviewedByCode=new Map(pathologyReviewed.map(row=>[row.code,row]));
const animalReviewedByCode=new Map(animalReviewed.map(row=>[row.code,row]));
import {readTariffBanks} from './shared-resources';
import {legacy} from './legacy';
import {consolidationReviewStages} from './consolidation-review-policy';
const parsed=(s:any)=>typeof s==='string'?JSON.parse(s):s,uid=()=>crypto.randomUUID();
const rows=async(sql:string,...args:any[])=>(await db().prepare(sql).bind(...args).all()).results as any[];
// A service reference is not a price approval. Keep the financial rate selector unchanged.
function catalog(includeLegacy=false){const result:any[]=[];for(const bank of readTariffBanks(legacy['tariffs-data.js'])){const [h,...rs]=tariffCSV(bank.catalog||'');if(!h)continue;const index=(patterns:string[])=>h.findIndex(x=>patterns.some(p=>x.includes(p))),code=h.findIndex(x=>['شناسه خدمت','کد'].includes(x)),title=h.findIndex(x=>['عنوان خدمت','خدمت','نام فارسی'].includes(x)),method=index(['روش']),english=index(['نام انگلیسی']),subgroup=index(['زیرگروه']),sample=index(['نوع نمونه','نمونه موردنیاز']),requirements=index(['الزامات','شرایط']),output=index(['خروجی']),category=index(['دسته','گروه','خانواده','بخش']),description=index(['توضیح']),unit=index(['واحد']),rateState=index(['وضعیت']);
 const domain=({AN:'animal',HP:'histology',CEL:'cell-molecular',GE:'cell-molecular',WB:'protein-biochemistry',EL:'protein-biochemistry'} as Record<string,string>)[bank.code];if(!domain||code<0||title<0)continue;
 for(const r of rs){if(!r[code]||!r[title]||(r[rateState]==='قاعده' && !(bank.code==='AN' && animalReviewedByCode.has(r[code]))))continue;const d={method:r[method]||'',sample_type:r[sample]||'',requirements:r[requirements]||'',output:r[output]||''};result.push({tariff_id:String(bank.code)+':'+r[code],code:r[code],title:(bank.code==='AN'&&animalReviewedByCode.get(r[code])?.title)||(bank.code==='HP'&&pathologyReviewedByCode.get(r[code])?.title)||r[title],english_title:r[english]||'',subcategory:r[subgroup]||'',description:(bank.code==='AN'&&animalReviewedByCode.get(r[code])?.title)||(bank.code==='HP'&&pathologyReviewedByCode.get(r[code])?.title)||r[description]||r[title],unit:r[unit]||'خدمت',domain,version:String(bank.updated||'snapshot-e3048ed'),source:bank.name,category:r[category]||'سایر',status:'ثبت‌شده در مرجع',metadata_missing:Object.keys(d).filter(k=>!d[k as keyof typeof d]),method:d.method||'در مرجع فعلی ثبت نشده',sample_type:d.sample_type||'در مرجع فعلی ثبت نشده',requirements:d.requirements||'در مرجع فعلی ثبت نشده',output:d.output||'در مرجع فعلی ثبت نشده'});}}
 const counts=new Map<string,number>();for(const r of result)counts.set(r.tariff_id,(counts.get(r.tariff_id)||0)+1);const existing=new Set(result.map(r=>r.tariff_id));for(const row of animalReviewed){const id='AN:'+row.code;if(existing.has(id))continue;result.push({tariff_id:id,code:row.code,title:row.title,description:row.title,unit:row.unit,domain:'animal',version:'reviewed-animal-203-2026-11-19',source:'Animal Master reviewed / '+row.sourceRow,category:row.group,status:row.tariffStatus,metadata_missing:['method','sample_type','requirements','output'],method:'در مرجع فعلی ثبت نشده',sample_type:'در مرجع فعلی ثبت نشده',requirements:'در مرجع فعلی ثبت نشده',output:'در مرجع فعلی ثبت نشده',tariff_review_required:true});}
 // Keep CEL and GE as two searchable scientific sub-catalogs under the existing combined laboratory.
 // The reviewed title does not approve an old/proposed tariff or prove execution capacity.
 const refs=[...cellularReviewed.map((r:any)=>({...r,subdivision:'cellular',area:'خدمات سلولی و کشت سلول'})),...geneReviewed.map((r:any)=>({...r,subdivision:'molecular',area:'ژنتیک و بیان ژن'}))];
 const ids=new Set(refs.map(r=>(r.code.startsWith('CEL-')?'CEL:':'GE:')+r.code));
 const prior=new Map(result.filter(x=>ids.has(x.tariff_id)).map(x=>[x.tariff_id,x]));
 const historicalMolecular=result.filter(r=>r.tariff_id.startsWith('GE:MO-'));const retained=result.filter(r=>!r.tariff_id.startsWith('GE:MO-')&&!ids.has(r.tariff_id)&&(counts.get(r.tariff_id)===1||!counts.has(r.tariff_id)));
 for(const r of refs){const id=(r.code.startsWith('CEL-')?'CEL:':'GE:')+r.code;const existing:any=prior.get(id)||{};
  retained.push({...existing,tariff_id:id,code:r.code,title:r.title,description:r.title,unit:r.unit,
   domain:'cell-molecular',subdivision:r.subdivision,subcategory:r.group,category:r.area,
   version:existing.version||'reviewed-cell-gene-2026-11-19',
   source:existing.source||'SYNAPSE reviewed CRM',status:r.rateStatus,
   tariff_review_required:r.rateStatus!=='مصوب',reference_code:r.reference||'',
   metadata_missing:existing.metadata_missing||['method','sample_type','requirements','output'],
   method:existing.method||'در مرجع فعلی ثبت نشده',sample_type:existing.sample_type||'در مرجع فعلی ثبت نشده',
   requirements:existing.requirements||'در مرجع فعلی ثبت نشده',output:existing.output||'در مرجع فعلی ثبت نشده'});
 }
 const oldById=new Map(retained.map((r:any)=>[r.tariff_id,r]));
 const wbEl=[...westernReviewed.map((r:any)=>({...r,subdivision:'western',area:'وسترن بلات و آزمایش‌های پروتئینی'})),...elisaReviewed.map((r:any)=>({...r,subdivision:'elisa',area:'ELISA و سنجش بیومارکرها'}))];
 const wbElIds=new Set(wbEl.map(r=>r.code.split('-')[0]+':'+r.code));
 const merged=retained.filter((r:any)=>!wbElIds.has(r.tariff_id));
 for(const r of wbEl){const id=r.code.split('-')[0]+':'+r.code;const old:any=oldById.get(id)||{};
  merged.push({...old,tariff_id:id,code:r.code,title:r.title,description:r.title,unit:r.unit||old.unit||'خدمت',
    domain:'protein-biochemistry',subdivision:r.subdivision,category:r.area,subcategory:r.group,
    version:old.version||'reviewed-wb-el-2026-11-19',source:old.source||'SYNAPSE reviewed CRM',
    status:r.rateStatus,tariff_review_required:r.requiresKitReview||r.rateStatus==='در خدمت پایه',
    reference_code:r.reference||'',invoice_status:r.invoiceStatus,
    metadata_missing:old.metadata_missing||['method','sample_type','requirements','output'],
    method:old.method||'در مرجع فعلی ثبت نشده',sample_type:old.sample_type||'در مرجع فعلی ثبت نشده',
    requirements:old.requirements||'در مرجع فعلی ثبت نشده',output:old.output||'در مرجع فعلی ثبت نشده'});
 }
 // MIC-001..MIC-042 are provisional research service references, not an approved price list.
 // Keep the microbiology domain's existing order intake, but clearly flag technical and financial approval.
 const micIds=new Set(microbiologyDraft.map(r=>r.code));
 const safe=merged.filter((r:any)=>!micIds.has(r.code));
 for(const r of microbiologyDraft){
  safe.push({tariff_id:'MIC:'+r.code,code:r.code,title:r.title,description:r.title,
   unit:r.unit,domain:'microbiology',subdivision:'microbiology',category:r.group,
   subcategory:'',version:'draft-lab08-2026-11-19',
   source:'LAB08 microbiology draft CRM; technical approval pending',
   status:'پیشنهادی / در انتظار تأیید مسئول فنی و تعرفه',
   tariff_review_required:true,finance_enabled:false,technical_approval:r.technicalApproval,
   related_code:r.relatedCode||'',validation_rule:r.validationRule,
   metadata_missing:['method','sample_type','requirements','output'],
   method:'در زمان بررسی فنی و ثبت سفارش تعیین شود',
   sample_type:'در زمان پذیرش نمونه تعیین شود',
   requirements:r.validationRule,output:'پس از تصویب دامنه خدمت تعیین شود'});
 }
 return includeLegacy?[...safe,...historicalMolecular]:safe;}
export function caseServiceDescriptions(){
 return catalog(true).map(({code,tariff_id,domain,title,description,english_title})=>({code,tariff_id,domain,title,description,english_title}));
}

export async function readCaseInvoiceServices(u:any, number:string, linkedId?:string){
 check((linkedId||canMother(u))&&canFinance(u),'خواندن ردیف‌های فاکتور نیازمند دسترسی مالی و ثبت پرونده است.',403);
 const normalized=number.trim().replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)-(c>='۰'?1776:1632)));
 check(normalized.length>0&&normalized.length<=120,'شماره فاکتور معتبر وارد کنید.');
 const documents=linkedId?await rows("SELECT id,number,payload,status,revision FROM finance_documents WHERE kind='invoice' AND status!='cancelled' AND id=?",linkedId):
  await rows("SELECT id,number,payload,status,revision FROM finance_documents WHERE kind='invoice' AND status='issued' AND lower(number)=lower(?)",normalized);
 const permitted=[];
 for(const doc of documents){
  const meta=await accountingDocumentMeta(doc.id);
  if(await accountingQuoteCompany(u,meta.company_id||''))permitted.push(doc);
 }
 check(permitted.length===1,permitted.length?'شماره فاکتور در بیش از یک سند مجاز تکرار شده است.':'فاکتور صادرشده و مجاز پیدا نشد.',permitted.length?409:404);
 const invoice=permitted[0], references=new Map(catalog().map(service=>[service.tariff_id,service]));
 const groups=new Map<string,Map<string,any>>();
 const unmatched:{row:number;description:string}[]=[];
 const lines=JSON.parse(invoice.payload).lines||[];
 for(const [index,line] of lines.entries()){
  const service=references.get(line.tariff_id);
  const quantity=line.quantity*(line.repeats??1);
  const group=service?groups.get(service.domain):undefined;
  const previous=group?.get(line.tariff_id);
  if(!service||!Number.isSafeInteger(quantity)||quantity<=0||quantity+(previous?.quantity??0)>100000){
   unmatched.push({row:index+1,description:String(line.description||'').slice(0,240)});
   continue;
  }
  const services=group??new Map();
  services.set(line.tariff_id,{tariff_id:line.tariff_id,description:service.title,unit:service.unit,quantity:quantity+(previous?.quantity??0),notes:''});
  groups.set(service.domain,services);
 }
 const document=JSON.parse(invoice.payload),totals=calculateDocument(document);
 return {id:invoice.id,number:invoice.number,lineCount:lines.length,unmatched,revision:invoice.revision,
  editablePrice:!!linkedId&&invoice.status==='draft'&&await accountingQuoteCompany(u,(await accountingDocumentMeta(invoice.id)).company_id||'','write'),
  totals:{subtotal:totals.subtotal*10,discount:totals.discount*10,tax:totals.tax*10,total:totals.total*10,taxBps:document.tax_bps||0},
  lines:lines.map((l:any)=>{const reference=references.get(l.tariff_id);return {id:l.id,domain:reference?.domain||'',code:reference?.code||String(l.rate_source||'').match(/^[A-Z]{2,6}-\d{2,5}/)?.[0]||'',description:l.description,unit:l.unit,quantity:Number(l.quantity)*Number(l.repeats??1),units:Number(l.quantity),repeats:Number(l.repeats??1),price:Number(l.unit_price)*10,notes:l.notes||''}}),
  assignments:[...groups].map(([domain,services])=>({domain,laboratory_id:'',instructions:'',due:'',services:[...services.values()]}))};
}

export async function readLinkedCaseInvoice(u:any,id:string){
 const r=await motherProject(u,id),m=r.details.mother;
 if(!m.invoice_id||!canFinance(u))return null;
 return readCaseInvoiceServices(u,m.invoice_number,m.invoice_id);
}
export async function readCaseResearcherOrders(u:any,id:string){
 const r=await motherProject(u,id);
 check(canMother(u),'دسترسی به سفارش‌های پژوهشگر مجاز نیست.',403);
 const result=[];
 for(const operationId of new Set<string>(r.details.mother.operation_ids||[])){
  try{
   const op=await laboratoryOperation(u,operationId);
   const labels=parsed(op.source_labels);
   if(labels.website_form==='research_order')result.push(...storedRequestedLaboratoryServices(labels.scientific_order));
  }catch(e:any){if(![403,404].includes(e.status))throw e;}
 }
 return result;
}

async function laboratoryReferralPlan(){
 const projects=await rows(`SELECT p.id,p.title,p.status,p.revision,w.details FROM staff_records p
  JOIN staff_work_details w ON w.record_id=p.id WHERE p.kind='project' AND json_type(w.details,'$.mother')='object'
  ORDER BY p.id`);
 const allJobs=await rows("SELECT id,laboratory_id,notes,area FROM laboratory_jobs ORDER BY id");
 const references=new Map(catalog(true).map(service=>[service.tariff_id,service]));
 const labs=new Map((await rows("SELECT id,areas FROM laboratories WHERE status='active'")).map(lab=>[lab.id,parsed(lab.areas)]));
 const entries:any[]=[];
 const active=projects.filter(project=>!parsed(project.details).mother.archived);
 for(const project of active){
  const mother=parsed(project.details).mother,assignments=mother.center_assignments||[];
  const linked=allJobs.filter(job=>jobMetadata(job).mother_project===project.id);
  if(!assignments.length){
   if(!linked.length)entries.push({project_id:project.id,title:project.title,state:'review',reason:'خدمت با شناسه مرجع ثبت نشده است.',count:0});
   else entries.push({project_id:project.id,title:project.title,state:'linked',reason:'',count:linked.reduce((sum,job)=>sum+jobMetadata(job).services.length,0)});
   continue;
  }
  for(const assignment of assignments){
   const existing=linked.filter(job=>jobDomain(job)?.id===assignment.domain||job.laboratory_id===assignment.laboratory_id&&
    jobMetadata(job).department===assignment.department);
   const services=assignment.services||[];
   const domain=laboratoryDomains.find(entry=>entry.id===assignment.domain);
   const valid=domain&&domain.departments.includes(assignment.department)
    &&labs.get(assignment.laboratory_id)?.some((area:string)=>domain.areas.includes(area))
    &&services.length>0&&services.every((service:any)=>references.get(service.tariff_id)?.domain===assignment.domain&&references.get(service.tariff_id)?.unit===service.unit);
   const same=existing.length===1&&existing[0].laboratory_id===assignment.laboratory_id&&services.length===jobMetadata(existing[0]).services.length
    &&services.every((service:any)=>jobMetadata(existing[0]).services.some((current:any)=>current.tariff_id===service.tariff_id&&current.quantity===service.quantity&&current.unit===service.unit));
   const state=same?'linked':existing.length||!valid||inquiryOnlyLabService(services)?'review':
    project.status==='done'?'historical':!mother.dispatch_approval?'pending':'ready';
   const reason=state==='review'?(existing.length?'تغییر یا تعارض در سفارش موجود؛ بررسی نسخه لازم است.':'کد خدمت یا شناسه آزمایشگاه نیازمند بررسی است.'):
    state==='pending'?'در انتظار تأیید مدیریت':state==='historical'?'پرونده تکمیل‌شده با سوابق محفوظ':'';
   entries.push({project_id:project.id,title:project.title,revision:project.revision,domain:assignment.domain,laboratory_id:assignment.laboratory_id,
    state,reason,count:services.length,assignment});
  }
 }
 const fingerprint=await digest(JSON.stringify(entries.map(({title,...entry})=>entry)));
 return {caseCount:active.length,serviceCount:entries.reduce((sum,entry)=>sum+entry.count,0),fingerprint,entries};
}

export async function readLaboratoryReferralAudit(user:any){
 check(user&&!user.laboratory&&(user.manager||canCoordinate(user)||hasAccess(user,'research_supervision')),'دسترسی بررسی ارجاع لازم است.',403);
 const plan=await laboratoryReferralPlan();
 return {...plan,can_apply:!!user.manager,entries:plan.entries.map(({assignment,...entry})=>entry)};
}

export async function readLaboratoryCenter(u:any,p:URLSearchParams){check(u&&(canMother(u)||canFinance(u)||u.laboratory||hasAccess(u,'mail')||canCoordinate(u)),'دسترسی ندارید.',403);const base=canMother(u)||canFinance(u)||u.laboratory?await readMother(u,new URLSearchParams({all:'1'})):{projects:[],resources:{},user:{}};const domain=p.get('domain');
 if(domain)check(laboratoryDomains.some(entry=>entry.id===domain),'آزمایشگاه معتبر نیست.',404);
 const allJobs=await rows('SELECT j.*,l.name laboratory_name,l.type laboratory_type,l.status laboratory_status FROM laboratory_jobs j JOIN laboratories l ON l.id=j.laboratory_id ORDER BY j.updated_at DESC');
 const jobs=allJobs.filter(j=>canReadLabJob(u,j)&&jobDomain(j)&&(!domain||jobDomain(j)?.id===domain));
 const scopedProjectIds=new Set(jobs.map(j=>jobMetadata(j).mother_project));
 const projectIds=new Set(base.projects.map((r:any)=>r.id).filter((id:string)=>!domain||scopedProjectIds.has(id)));
 const roots=projectIds.size?await rows('SELECT r.*,w.details FROM staff_records r JOIN staff_work_details w ON r.id=w.record_id WHERE r.id IN (SELECT value FROM json_each(?))',JSON.stringify([...projectIds])):[];

 const linkedInvoices=!domain&&canFinance(u)&&roots.length?await rows(`SELECT d.id,d.number,d.payload,${verifiedNetSQL('d.id')} paid_rial FROM finance_documents d
 WHERE d.kind='invoice' AND d.status='issued' AND d.id IN (SELECT value FROM json_each(?))`,JSON.stringify(roots.map(r=>parsed(r.details).mother.invoice_id).filter(Boolean))):[];
 const invoiceById=new Map(linkedInvoices.map(d=>[d.id,d]));
 const caseCodes=new Map(base.projects.map((p:any)=>[p.id,p.case_code]));
 const cases=roots.map(r=>{const m=parsed(r.details).mother,js=jobs.filter(j=>jobMetadata(j).mother_project===r.id);const invoice=invoiceById.get(m.invoice_id);const invoicePayload=invoice?parsed(invoice.payload):null;const financial=invoice?{id:invoice.id,number:invoice.number,received:Number(invoice.paid_rial),total:calculateDocument(invoicePayload).total*10,minimum:Number(invoicePayload.execution_min||0)*10}:null;const state=r.status==='done'?'تکمیل‌شده':!js.length?'منتظر ارجاع':js.some(j=>j.status==='doing')?'در حال اجرا':(domain||u.laboratory?'منتظر نمونه':m.waiting_reason||'منتظر نمونه');return {financial,record_status:r.status,created_at:r.created_at,review_state:m.review?.state||'',review:domain||u.laboratory?{}:m.review||{},has_assignments:!!m.center_assignments?.length,waiting_reason:domain||u.laboratory?'':m.waiting_reason||'',archived:m.archived||null,archived_entities:m.archived_entities||[],draft_form:domain||u.laboratory?undefined:m.draft_form,research_project:domain||u.laboratory?undefined:m.research_project||null,assignments:domain||u.laboratory?undefined:m.center_assignments||[],id:r.id,code:caseCodes.get(r.id)||'LC-'+r.id.slice(-10),legacyCode:'LC-'+r.id.slice(-10),title:r.title,invoice_number:m.invoice_number,customer:domain||u.laboratory?{name:js[0]?.client||''}:m.customer,assignee:r.assignee,revision:r.revision,updated_at:r.updated_at,status:state,description:domain||u.laboratory?'':m.description||'',notes:domain||u.laboratory?'':m.notes||'',domains:[...new Set(js.length?js.map(j=>jobDomain(j)?.id):(m.center_assignments||[]).map((a:any)=>a.domain))],can_approve:!!u.manager&&!!m.center_assignments?.length&&!m.dispatch_approval&&!m.center_assignments.some((a:any)=>inquiryOnlyLabService(a.services)),operation_ids:u.laboratory?[]:m.operation_ids||[],management_approved:!!m.dispatch_approval};});
 const authorizedDocumentLabs=new Map<string,Set<string>>();
 for(const job of jobs.filter(j=>canReadLabEvidence(u,j))){
  const projectId=jobMetadata(job).mother_project;
  if(!authorizedDocumentLabs.has(projectId))authorizedDocumentLabs.set(projectId,new Set());
  authorizedDocumentLabs.get(projectId)!.add(job.laboratory_id);
 }
 const laboratoryDocuments=domain?roots.flatMap(root=>{
  const allowed=authorizedDocumentLabs.get(root.id);
  return (parsed(root.details).mother.documents||[]).filter((file:any)=>['result_attachment','result_link'].includes(file.kind)&&allowed?.has(file.laboratory_id))
   .map((file:any)=>({id:file.id,project_id:root.id,laboratory_id:file.laboratory_id,title:file.title||file.file_name,section:file.section,
    description:file.description,created_at:file.created_at,url:file.kind==='result_link'?file.url:''}));
 }):[];
 const evidence=jobs.filter(j=>canReadLabEvidence(u,j)).map(j=>j.id),records=evidence.length?await rows("SELECT * FROM laboratory_records WHERE job_id IN (SELECT value FROM json_each(?)) AND kind IN ('result','result_draft') ORDER BY created_at,version",JSON.stringify(evidence)):[];const files=evidence.length?await rows('SELECT id,job_id,file_name,mime,size,created_at FROM laboratory_files WHERE job_id IN (SELECT value FROM json_each(?))',JSON.stringify(evidence)):[];
 const requests=(await rows("SELECT * FROM ops_items WHERE json_type(routing,'$.centerTicket')='object' ORDER BY updated_at DESC"))
  .filter(r=>{
   if(!mayReadRequest(u,r))return false;
   if(!domain)return true;
   const routing=requestRouting(r),ticket=routing?.centerTicket;
   return ticket?.domain===domain&&(!ticket.job_id||jobs.some(job=>job.id===ticket.job_id));
  });const reqIds=requests.map(r=>r.id);const messages=reqIds.length?await rows('SELECT * FROM ops_communications WHERE request_id IN (SELECT value FROM json_each(?)) ORDER BY created_at,rowid',JSON.stringify(reqIds)):[];
 const tasks=reqIds.length?await rows("SELECT r.id,json_extract(w.details,'$.dispatchRequest') request_id FROM staff_records r JOIN staff_work_details w ON w.record_id=r.id WHERE json_extract(w.details,'$.dispatchRequest') IN (SELECT value FROM json_each(?))",JSON.stringify(reqIds)):[];const ticketFiles=tasks.length?await rows('SELECT id,record_id,file_name,mime,size,created_by,created_at FROM staff_work_files WHERE record_id IN (SELECT value FROM json_each(?))',JSON.stringify(tasks.map(t=>t.id))):[];
 const inventory=roots.flatMap(r=>{const m=parsed(r.details).mother,js=jobs.filter(j=>jobMetadata(j).mother_project===r.id);
 const scope=new Set(js.map(job=>job.laboratory_id));return (m.inventory||[]).filter((i:any)=>(!u.laboratory||i.destinations.includes(u.laboratoryId))&&(!domain||i.destinations.some((id:string)=>scope.has(id)))).map((i:any)=>({...i,job_ids:js.filter(j=>i.intake?.job_id===j.id||Number(i.work_versions?.[j.id])===j.work_version).map(j=>j.id),project_id:r.id,invoice_number:m.invoice_number,project_title:r.title,customer_name:m.customer.name,transfer_destinations:[...new Set((domain||u.laboratory?js:allJobs.filter(j=>jobMetadata(j).mother_project===r.id)).map(j=>j.laboratory_id))],domain_ids:[...new Set(js.filter(j=>i.destinations.includes(j.laboratory_id)).map(j=>jobDomain(j)?.id))],...(domain&&!u.laboratory?{
  destinations:i.destinations.filter((id:string)=>scope.has(id)),
  stock:Object.fromEntries(Object.entries(i.stock||{}).filter(([id])=>id==='institute'||scope.has(id))),
  pending:Object.fromEntries(Object.entries(i.pending||{}).filter(([id])=>id==='institute'||scope.has(id))),
  storage_by_location:Object.fromEntries(Object.entries(i.storage_by_location||{}).filter(([id])=>id==='institute'||scope.has(id))),
  remainder_by_location:Object.fromEntries(Object.entries(i.remainder_by_location||{}).filter(([id])=>id==='institute'||scope.has(id))),
  events:(i.events||[]).filter((e:any)=>scope.has(e.location)||scope.has(e.destination)||e.stage==='intake'),
 }:{}),...(u.laboratory?{work_versions:undefined,destinations:[u.laboratoryId],stock:{[u.laboratoryId]:i.stock?.[u.laboratoryId]||0},pending:{[u.laboratoryId]:i.pending?.[u.laboratoryId]||0},storage_by_location:{[u.laboratoryId]:i.storage_by_location?.[u.laboratoryId]},remainder_by_location:{[u.laboratoryId]:i.remainder_by_location?.[u.laboratoryId]},events:(i.events||[]).filter((e:any)=>e.location===u.laboratoryId||e.destination===u.laboratoryId),intake:i.intake?{job_id:i.intake.job_id,category:i.intake.category,sample_type:i.intake.sample_type,preparation:i.intake.preparation,supplier:i.intake.supplier,transport:i.intake.transport,review_history:i.intake.review_history}:undefined}:{}),shipments:(m.shipments||[]).filter((s:any)=>s.lines.some((l:any)=>l.item_id===i.id)).map((s:any)=>({id:s.id,number:s.number,status:s.status}))}));});
 const safeJobs=await Promise.all(jobs.map(async j=>({...executionJob(j,{...u,manager:false}),client:j.client,assignee:j.assignee,project_id:jobMetadata(j).mother_project||'',domain:jobDomain(j)?.id,services:(jobMetadata(j).services||[]).map((s:any)=>({description:s.description,quantity:s.quantity,unit:s.unit,notes:s.notes||'',tariff_id:s.tariff_id})),can_execute:canExecuteLabJob(u,j),readiness:await jobReadiness(u,j,!!domain),accepted_by:j.accepted_by||''})));
 const isSeniorReviewer=consolidationReviewStages(u).includes('senior');
 const scienceRows=domain?[]:await rows("SELECT * FROM science_cases WHERE json_extract(payload,'$.review_mode')='laboratory_consolidation'");
 const science=await Promise.all(scienceRows.filter(c=>canReadScience(u,c)).map(async c=>{
  c.payload=parsed(c.payload);
  const x=await scienceContext(c);
  return {id:c.id,number:c.number,project_id:c.payload.project_id,revision:c.revision,status:c.status,blockers:x.blockers,approval_current:x.approval_current,report:x.report?{...x.report.payload,id:x.report.id}:null,
   report_versions:x.entries.filter(e=>e.kind==='report').map(e=>({id:e.id,title:e.payload.title,summary:e.payload.summary,url:e.payload.url,file_id:e.payload.file_id,version:e.target_version,author:e.author_name||e.actor,date:e.created_at})),
   approval:x.approval?{actor:x.approval.author_name||x.approval.actor,date:x.approval.created_at,note:x.approval.payload.note}:null,
   review_stages:consolidationReviewStages(u),reviews:x.entries.filter(e=>e.kind==='consolidation_review').map(e=>({...e.payload,author:e.author_name||e.actor,date:e.created_at,version:e.target_version}))};
 }));
 const senior_reports=!domain&&isSeniorReviewer&&!u.manager?await rows(`
  SELECT c.id,c.number,c.revision,p.id project_id,e.id report_id,e.payload,review.payload review,review.author_name,review.created_at
  FROM science_cases c
  JOIN staff_records p ON p.id=json_extract(c.payload,'$.project_id') AND p.kind='project' AND p.status!='done'
  JOIN staff_work_details w ON w.record_id=p.id AND json_extract(w.details,'$.mother.archived') IS NULL
  JOIN science_entries e ON e.id=(SELECT x.id FROM science_entries x WHERE x.case_id=c.id AND x.case_version=c.version AND x.kind='report' ORDER BY x.target_version DESC LIMIT 1)
  LEFT JOIN science_entries review ON review.id=(SELECT x.id FROM science_entries x WHERE x.case_id=c.id AND x.kind='consolidation_review' AND x.source_id=e.id AND json_extract(x.payload,'$.stage')='senior' ORDER BY x.rowid DESC LIMIT 1)
  WHERE json_extract(c.payload,'$.review_mode')='laboratory_consolidation'
  ORDER BY c.updated_at DESC`):[];

 for(const c of cases)c.status=centerCaseState(c,safeJobs.filter(j=>j.project_id===c.id),inventory.filter(i=>i.project_id===c.id),science);
 const serviceCatalog=catalog().filter(service=>!domain||service.domain===domain).map(service=>domain||u.laboratory?{
  tariff_id:service.tariff_id,code:service.code,title:service.title,english_title:service.english_title,description:service.description,
  method:service.method,sample_type:service.sample_type,requirements:service.requirements,output:service.output,
  unit:service.unit,domain:service.domain,category:service.category,subcategory:service.subcategory,
  metadata_missing:service.metadata_missing,status:inquiryOnlyLabService(service)?'قابل استعلام':'مرجع علمی',
 }:service);
 const rates=!domain&&canFinance(u)?Object.fromEntries(quotationServiceCatalog().filter(service=>service.approved&&service.unitPriceToman!=null).map(service=>[service.tariff_id,service.unitPriceToman!*10])):{};
 const principals=[...new Set([...cases.map(c=>c.assignee),...jobs.map(j=>j.assignee),...requests.map(r=>r.created_by)])];const memberRows=canMother(u)&&!u.laboratory?await rows('SELECT m.email id,m.name,a.username FROM staff_members m LEFT JOIN staff_accounts a ON a.member_id=m.email WHERE m.active=1 ORDER BY m.name'):principals.length?await rows('SELECT m.email id,m.name,a.username FROM staff_members m LEFT JOIN staff_accounts a ON a.member_id=m.email WHERE m.email IN (SELECT value FROM json_each(?))',JSON.stringify(principals)):[];const members=memberRows.map((m:any)=>{const role_code=m.id===OWNER?'management':organizationalCode(m.username||'')||'';return {id:m.id,name:m.name,role_code,role_title:role_code?roleTitle(role_code):''}});if(!members.some((m:any)=>m.id===OWNER))members.push({id:OWNER,name:'رئیس پژوهشکده',role_code:'management',role_title:'رئیس پژوهشکده'});return {service_rates:rates,sampleReferrals:await readLabReferrals(u,p.get('domain'),jobs),operation:p.get('operation')?await laboratoryOperationContext(u,p.get('operation')!):null,members,science,senior_reports:senior_reports.map(({payload,review,...entry})=>({...entry,report:parsed(payload),review:review?parsed(review):null})),user:{can_filter_finance:!domain&&canFinance(u),can_archive:canDeleteData(u),email:u.email,name:u.name,manager:!!u.manager,laboratory:!!u.laboratory,laboratory_id:u.laboratoryId||'',can_create:canMother(u),can_coordinate:canCoordinate(u),can_review_referrals:!u.laboratory&&(u.manager||canCoordinate(u)||hasAccess(u,'research_supervision'))},case_states:centerCaseStates,domains:laboratoryDomains,cases,jobs:safeJobs,inventory,records:records.map(r=>({...r,payload:parsed(r.payload)})),files,laboratoryDocuments,services:serviceCatalog,catalog_status:domain?'فهرست علمی از بانک مرجع سیناپس':'فهرست خدمات از مرجع موجود؛ نمایش خدمت تأیید تعرفه نیست. همگام‌سازی زنده Google Sheets در این صفحه فعال نیست.',resources:{...base.resources,catalog:undefined,order_options:undefined},tickets:requests.map(r=>({id:r.id,title:r.title,priority:r.priority,status:r.request_state==='closed'?'closed':r.request_state==='waiting_internal'?'waiting':'open',revision:r.revision,created_by:r.created_by,created_at:r.created_at,updated_at:r.updated_at,...requestRouting(r).centerTicket})),messages:messages.filter(m=>ticketCommunicationVisible(u,m)).map(m=>({...m,metadata:parsed(m.metadata)})),ticket_files:ticketFiles.map(f=>({...f,request_id:tasks.find(t=>t.id===f.record_id)?.request_id})),legacy_inquiries:(await rows('SELECT id,laboratory_id,title,area,scope,due,status,reply_notes FROM laboratory_inquiries')).filter(i=>u.manager||canCoordinate(u)||u.laboratory&&i.laboratory_id===u.laboratoryId)};
}
// Read-only reasons from the same permit and custody engines used by writes. No activation here.
async function jobReadiness(u:any,j:any,operationalOnly=false){
 const allowed=canExecuteLabJob(u,j)&&(!u.laboratory||u.laboratoryStatus==='active');
 const permit=!!(await jobFinancialPermit(j.id)||await motherExecutionPermit(j));
 const accept_blockers:string[]=[];
 if(!allowed)accept_blockers.push('این حساب مجوز اقدام اجرایی این سفارش را ندارد.');
 if(!(j.quantity>0))accept_blockers.push('پیش‌ارجاع است؛ دامنه و تعداد واقعی سفارش باید توسط عملیات تکمیل شود.');
 if(!permit)accept_blockers.push(operationalOnly||u.laboratory?'مجوز شروع عملیات ثبت نشده است.':'مجوز شروع اجرا یا رسید قابل‌انتساب معتبر ثبت نشده است؛ سفارش فعال نمی‌شود.');
 const submit_blockers=[...accept_blockers];
 if(j.acceptance!=='accepted'||j.accepted_version!==j.work_version)submit_blockers.push('نسخه فعلی سفارش هنوز توسط عامل مجاز پذیرفته نشده است.');
 let sample_required:boolean|undefined,sample_ready:boolean|undefined;
 if(allowed){const c=await sampleContext(j);sample_required=c.required;sample_ready=c.ready&&!c.samples.some((r:any)=>['returned','disposed'].includes(r.payload.status));if(!sample_ready)submit_blockers.push('دریافت معتبر نمونه یا رفع مغایرت همین آزمایشگاه و نسخه سفارش کامل نیست.');}
 const draft_blockers=allowed?[]:['این حساب مجوز ثبت داده این سفارش را ندارد.'];
 if(!jobMetadata(j).mother_project)draft_blockers.push('این سفارش هنوز به پرونده مادر متصل نیست؛ مسئول عملیات باید ارتباط معتبر پرونده را تکمیل کند.');
 return {sample_required,sample_ready,has_execution_permit:permit,accept_blockers,submit_blockers,draft_blockers,accepted_current:j.acceptance==='accepted'&&j.accepted_version===j.work_version};
}
async function jobFor(u:any,id:string,execute=false){const j=await db().prepare('SELECT * FROM laboratory_jobs WHERE id=?').bind(id).first<any>();check(j&&(execute?canExecuteLabJob(u,j):canReadLabJob(u,j)),'سفارش مجاز نیست.',403);if(execute)await laboratoryWriteGuard(j);return j;}
async function centerRequest(u:any,id:string){const r=await db().prepare('SELECT * FROM ops_items WHERE id=?').bind(id).first<any>();check(r&&requestRouting(r)?.centerTicket&&mayReadRequest(u,r),'تیکت مجاز نیست.',403);const pid=requestRouting(r).centerTicket.project_id;if(pid){const project=await motherProject(u,pid);check(!project.details.mother.archived&&!project.details.mother.archived_entities?.some((e:any)=>e.kind==='ticket'&&e.id===r.id),'پرونده یا تیکت بایگانی است؛ ابتدا بازیابی شود.',409);}return r;}
async function draft(u:any,b:any){const j=await jobFor(u,String(b.job_id||''),true),r=await motherProject(u,jobMetadata(j).mother_project),m=r.details.mother,d=cleanDataset(b.dataset||{});check(d.title&&Number.isSafeInteger(d.sample_count)&&d.sample_count>=0&&d.sample_count<=100000,'عنوان و تعداد معتبر لازم است.');for(const link of [d.repository_url,...Object.values(d.section_urls)].filter(Boolean)){
  let url:URL|undefined;try{url=new URL(String(link))}catch{}
  check(url?.protocol==='https:'&&!url.username&&!url.password,'لینک HTTPS معتبر لازم است.');
 }check(d.sample_ids.every((id:string)=>m.inventory?.some((i:any)=>i.id===id&&i.destinations.includes(j.laboratory_id))),'نمونه متعلق به همین سفارش نیست.');for(const a of d.assets){check(!m.archived_entities?.some((e:any)=>e.kind==='file'&&e.id===a.id),'فایل بایگانی است؛ ابتدا بازیابی یا فایل دیگری انتخاب شود.',409);check(['raw','images','spreadsheet','graphpad','analysis','report','other'].includes(a.section)&&await db().prepare('SELECT id FROM laboratory_files WHERE id=? AND job_id=? AND laboratory_id=?').bind(a.id,j.id,j.laboratory_id).first(),'فایل همین سفارش و بخش معتبر لازم است.');}check(Object.hasOwn(datasetStates,b.state),'وضعیت معتبر انتخاب شود.');const id='dataset:'+await digest(j.id+':'+b.key),prior=await db().prepare('SELECT * FROM laboratory_records WHERE id=?').bind(id).first<any>();if(prior){check(JSON.stringify(parsed(prior.payload).dataset)===JSON.stringify(d)&&parsed(prior.payload).state===b.state,'شناسه برای نسخه متفاوت استفاده شده است.',409);return {ok:true,id,replayed:true};}check(Number(b.job_revision)===j.revision&&Number(b.work_version)===j.work_version,'نسخه سفارش تغییر کرده است.',409);const datasetId=String(b.dataset_id||id),last=await db().prepare("SELECT * FROM laboratory_records WHERE job_id=? AND kind='result_draft' AND json_extract(payload,'$.dataset_id')=? ORDER BY version DESC LIMIT 1").bind(j.id,datasetId).first<any>();check(!b.dataset_id||last,'مجموعه داده پیدا نشد.',404);const v=await db().prepare("SELECT COALESCE(MAX(version),0)+1 n FROM laboratory_records WHERE job_id=? AND kind='result_draft'").bind(j.id).first<any>(),ts=stamp(),payload={dataset_id:datasetId,dataset_version:last?parsed(last.payload).dataset_version+1:1,work_version:j.work_version,laboratory_id:j.laboratory_id,state:b.state,dataset:d};await db().batch([db().prepare('UPDATE laboratory_jobs SET revision=revision+1,updated_at=? WHERE id=? AND revision=?').bind(ts,j.id,j.revision),db().prepare("INSERT INTO laboratory_records(id,job_id,kind,version,payload,author_name,created_by,created_at,updated_at) VALUES(?,CASE WHEN changes()=1 THEN ? ELSE NULL END,'result_draft',?,?,?,?,?,?)").bind(id,j.id,v.n,JSON.stringify(payload),u.name,u.email,ts,ts)]);return {ok:true,id,dataset_id:datasetId};}
export async function writeLaboratoryCenter(u:any,b:any,origin:string){check(u&&(u.manager||u.laboratory||canMother(u)||hasAccess(u,'mail')||['case_invoice_draft','case_invoice_price'].includes(b.action)&&canFinance(u)),'دسترسی ندارید.',403);check(!u.laboratory||u.laboratoryStatus==='active','مجری غیرفعال است.',403);check(typeof b.key==='string'&&b.key.length>0&&b.key.length<=160,'شناسه پایدار لازم است.');
 if(['case_draft_save','case_services_save','case_finalize','case_review','case_project_metadata_update','case_archive','case_restore','case_entity_archive','case_entity_restore'].includes(b.action)){if(b.action==='case_finalize'&&b.operation_id){const source=await laboratoryOperationContext(u,String(b.operation_id));check(!source.linked_project_id||source.linked_project_id===b.id,'درخواست به پرونده دیگری متصل است.',409);if(!source.linked_project_id){check(Number(b.operation_revision)===source.revision,'درخواست پذیرش تغییر کرده است؛ بازخوانی کنید.',409);check(b.identity_confirmed===true&&typeof b.identity_reason==='string'&&b.identity_reason.trim().length>=10&&b.identity_reason.length<=2000,'تطبیق مستند هویت و فاکتور لازم است.');}}const result=await caseAction(u,b,catalog(true),origin);if(b.action==='case_finalize'&&b.operation_id)await linkLaboratoryOperation(u,{...b,id:result!.id,confirm_invoice:b.invoice_number});return result;}
 if(b.action==='case_link_operation')return linkLaboratoryOperation(u,b);
 if(b.action==='apply_laboratory_referral_audit'){
  check(u.manager&&!u.laboratory,'تطبیق ارجاع با مدیریت است.',403);
  const plan=await laboratoryReferralPlan();
  check(plan.fingerprint===b.fingerprint&&plan.caseCount===b.caseCount&&plan.serviceCount===b.serviceCount,'تطبیق تغییر کرده؛ دوباره بررسی کنید.',409);
  let created=0;
  for(const entry of plan.entries.filter(entry=>entry.state==='ready')){
   const r=await motherProject(u,entry.project_id);
   if(!r.details.mother.dispatch_approval||r.details.mother.archived||r.status==='done')continue;
   const assignment=entry.assignment;
   const current=r.details.mother.center_assignments?.find((value:any)=>value.domain===entry.domain);
   if(JSON.stringify(current)!==JSON.stringify(assignment))continue;
   if((await motherJobs(r.id)).some(job=>jobDomain(job)?.id===entry.domain||
    job.laboratory_id===entry.laboratory_id&&jobMetadata(job).department===assignment.department))continue;
   const [verified]=await centerAssignments([assignment],catalog(true));
   const result=await writeMother(u,{action:'mother_job_create',id:r.id,revision:r.revision,key:'center-job:'+entry.domain,
    department:verified.department,laboratory_id:verified.laboratory_id,services:verified.services,due:verified.due},origin);
   const job=await jobFor(u,result.id);
   const notes=parsed(job.notes);
   if(!notes.center_domain){
    const contact=await resolveWorkflowOwner('research_manager');
    await db().prepare('UPDATE laboratory_jobs SET notes=?,instructions=?,scientific_contact=?,revision=revision+1,updated_at=? WHERE id=? AND revision=?')
     .bind(JSON.stringify({...notes,center_domain:entry.domain}),verified.instructions||job.instructions,contact.owner?.id||OWNER,stamp(),job.id,job.revision).run();
   }
   if(!result.replayed)created++;
  }
  return {ok:true,created};
 }
 if(b.action==='case_invoice_draft'){
  check(u.manager&&canFinance(u),'ثبت نهایی اقلام و مبالغ فاکتور با مدیریت است.',403);
  const r=await motherProject(u,String(b.id||'')),m=r.details.mother;
  check(!m.archived&&r.status!=='done'&&!m.invoice_id&&Number(b.revision)===r.revision,'نسخه جاری پرونده فعال و بدون سند متصل لازم است.',409);
  check(b.tax_bps===0||b.tax_bps===1000,'شمول مالیات را مشخص کنید.');
  check(m.invoice_number,'شماره فاکتور پیش از تهیه سند لازم است.');
  const existing=await rows("SELECT id,payload FROM finance_documents WHERE kind='invoice' AND status!='cancelled' AND lower(number)=lower(?)",m.invoice_number);
  check(!existing.length||existing.length===1&&parsed(existing[0].payload).project_id===r.id,'سند مالی موجود را از امور مالی به پرونده متصل کنید.',409);
  let invoiceId=existing[0]?.id;
  if(!invoiceId){
   const assignments=await centerAssignments(m.draft_form?.assignments||m.center_assignments,catalog(true));
   const allowedRates=new Set(quotationServiceCatalog().filter(service=>service.approved&&service.unitPriceToman!=null).map(service=>service.tariff_id));
   const approved=new Map(approvedTariffServices().filter(rate=>allowedRates.has(rate.tariff_id)).map(rate=>[rate.tariff_id,rate]));
   const serviceCount=assignments.reduce((sum,group)=>sum+group.services.length,0);
   check(b.prices===undefined||Array.isArray(b.prices)&&b.prices.length===serviceCount,'تعداد مبالغ و خدمات یکسان نیست.');
   let index=0;
   const lines=assignments.flatMap(group=>group.services.map((service:any)=>{
    const rate=approved.get(service.tariff_id),price=b.prices?.[index++];
    const accepted=rate&&rate.unit===service.unit?rate:null;
    const rial=price===undefined&&accepted?accepted.unitPriceToman*10:price;
    check(typeof rial==='number'&&Number.isSafeInteger(rial)&&rial>=0&&rial%10===0,'مبلغ ریالی هر خدمت باید معادل تومان کامل باشد.');
    if(accepted&&rial===accepted.unitPriceToman*10)return {id:crypto.randomUUID(),description:accepted.description,
     area:accepted.area,unit:accepted.unit,quantity:service.quantity,repeats:1,unit_price:accepted.unitPriceToman,
     tariff_id:accepted.tariff_id,tariff_version:accepted.version,rate_source:accepted.source};
    const code=String(service.tariff_id||'').split(':').at(-1)||'';
    return {id:crypto.randomUUID(),description:service.description,area:laboratoryDomains.find(d=>d.id===group.domain)?.title||'',
     unit:service.unit,quantity:service.quantity,repeats:1,unit_price:rial/10,
     rate_source:[code,'نرخ اختصاصی مالی'].filter(Boolean).join(' / ')};
   }));
   check(lines.length<=100,'پیش‌نویس مالی حداکثر ۱۰۰ ردیف دارد.');
   const result=await writeFinance(u,{action:'document_save',kind:'invoice',number:m.invoice_number,
    payload:{client:m.customer.name,contact:m.customer.phone,project_id:r.id,reference:m.invoice_number,tax_bps:b.tax_bps,lines}},origin);
   invoiceId=result.id;
  }
  return writeMother(u,{action:'mother_link_invoice',id:r.id,revision:r.revision,invoice_id:invoiceId,key:b.key},origin);
 }
 if(b.action==='case_invoice_tax'){
  check(u.manager&&canFinance(u),'ویرایش ارزش افزوده با مدیریت است.',403);
  const r=await motherProject(u,String(b.id||''));
  const m=r.details.mother;
  check(!m.archived&&r.status!=='done'&&m.invoice_id,'پرونده فعال و فاکتور متصل لازم است.',409);
  check(b.tax_bps===0||b.tax_bps===1000,'شمول مالیات را مشخص کنید.');
  const doc=await db().prepare("SELECT * FROM finance_documents WHERE id=? AND kind='invoice' AND status='draft'").bind(m.invoice_id).first<any>();
  check(doc&&Number(b.invoice_revision)===doc.revision,'فقط پیش‌نویس فاکتور با نسخه فعلی قابل ویرایش است.',409);
  const payload=parsed(doc.payload);
  if((payload.tax_bps||0)===b.tax_bps)return {ok:true,id:doc.id,replayed:true};
  return writeFinance(u,{action:'document_save',kind:'invoice',id:doc.id,revision:doc.revision,payload:{...payload,tax_bps:b.tax_bps}},origin);
 }
 if(b.action==='case_invoice_price'){
  check(u.manager&&canFinance(u),'ویرایش اقلام و مبالغ فاکتور با مدیریت است.',403);
  const r=await motherProject(u,String(b.id||'')),m=r.details.mother;
  check(!m.archived&&r.status!=='done'&&m.invoice_id,'پرونده فعال و فاکتور متصل لازم است.',409);
  const doc=await db().prepare("SELECT * FROM finance_documents WHERE id=? AND kind='invoice' AND status='draft'").bind(m.invoice_id).first<any>();
  check(doc&&Number(b.invoice_revision)===doc.revision,'فقط پیش‌نویس فاکتور متصل با نسخه فعلی قابل ویرایش است.',409);
  const value=Number(b.price);
  check(Number.isSafeInteger(value)&&value>=0&&value%10===0,'مبلغ ریالی باید معادل تومان کامل باشد.');
  const quantity=Number(b.quantity);
  check(Number.isSafeInteger(quantity)&&quantity>=1&&quantity<=100000,'تعداد ردیف نامعتبر است.');
  const payload=parsed(doc.payload);
  check(payload.lines.some((line:any)=>line.id===b.line_id),'ردیف فاکتور یافت نشد.',404);
  return writeFinance(u,{action:'document_save',kind:'invoice',id:doc.id,revision:doc.revision,
   payload:{...payload,lines:payload.lines.map((line:any)=>{
    if(line.id!==b.line_id)return line;
    if(line.unit_price===value/10)return {...line,quantity};
    const code=String(line.tariff_id||'').split(':').at(-1)||'';
    return {...line,quantity,unit_price:value/10,tariff_id:'',tariff_version:'',
     rate_source:[code,'نرخ اختصاصی مالی',line.rate_source].filter(Boolean).join(' / ')};
   })}},origin);
 }
 if(b.action==='case_initial_register'){
  check(canMother(u),'ثبت با پذیرش یا مسئول مجاز است.',403);
  const identity=caseIdentity(b),researchProject=normalizeResearchCaseMetadata(b);
  if(researchProject.responsibility_person&&researchProject.responsibility_person!==OWNER)
   check(await db().prepare('SELECT email FROM staff_members WHERE email=? AND active=1').bind(researchProject.responsibility_person).first(),'مسئول انتخاب‌شده کارمند فعال نیست.');
  if(b.operation_id){
   const source=await laboratoryOperationContext(u,String(b.operation_id));
   if(source.linked_project_id)return {ok:true,id:source.linked_project_id,replayed:true};
   check(Number(b.operation_revision)===source.revision&&b.identity_confirmed===true&&typeof b.identity_reason==='string'&&b.identity_reason.trim().length>=10&&b.identity_reason.length<=2000,'تطبیق مستند هویت و فاکتور لازم است.');
  }
  const form={...researchProject,invoice_number:identity.invoice,customer_name:identity.name,customer_phone:identity.phone,customer_email:identity.email,
   customer_honorific:caseHonorific(b.customer_honorific),organization:String(b.organization||'').slice(0,240),title:identity.title,
   description:String(b.description||'').slice(0,12000),notes:String(b.notes||'').slice(0,12000),assignments:[]};
  const created=await writeMother(u,{...form,action:'mother_create',department:'سایر خدمات آزمایشگاهی'},origin,
   {researchProject,honorific:form.customer_honorific,description:form.description,form});
  if(b.operation_id)await linkLaboratoryOperation(u,{...b,id:created.id,confirm_invoice:identity.invoice});
  return {ok:true,id:created.id,replayed:created.replayed};
 }
 if(b.action==='case_create'){
 if(b.operation_id){const source=await laboratoryOperationContext(u,String(b.operation_id));if(source.linked_project_id)return {ok:true,id:source.linked_project_id,replayed:true};check(Number(b.operation_revision)===source.revision,'درخواست پذیرش تغییر کرده است؛ بازخوانی کنید.',409);check(b.identity_confirmed===true&&typeof b.identity_reason==='string'&&b.identity_reason.trim().length>=10&&b.identity_reason.length<=2000,'تطبیق هویت و فاکتور با توضیح لازم است.');}
 check(canMother(u),'ثبت با پذیرش یا مسئول مجاز است.',403);check(!b.approve||u.manager,'مجوز شروع با مدیریت است.',403);const researchMeta=normalizeResearchCaseMetadata(b);if(researchMeta.responsibility_person&&researchMeta.responsibility_person!==OWNER)check(!!await db().prepare('SELECT email FROM staff_members WHERE email=? AND active=1').bind(researchMeta.responsibility_person).first(),'مسئول انتخاب‌شده کارمند فعال نیست.');const identity=caseIdentity(b);b={...b,title:identity.title};const assignments=await centerAssignments(b.assignments,catalog());
 const created=await writeMother(u,{...b,action:'mother_create',department:assignments[0].department,departments:[...new Set(assignments.map(a=>a.department))]},origin);let r=await motherProject(u,created.id);const fingerprint=JSON.stringify(assignments);if(r.details.mother.center_registration){check(r.details.mother.center_registration===fingerprint,'این فاکتور پرونده متفاوت دارد؛ همان پرونده را ویرایش کنید.',409);}else{check(!created.replayed,'پرونده فاکتور از قبل وجود دارد؛ پرونده جدید نسازید.',409);r.details.mother.customer.honorific=caseHonorific(b.customer_honorific);r.details.mother.center_registration=fingerprint;r.details.mother.center_assignments=assignments;r.details.mother.description=String(b.description||'').slice(0,12000);r.details.mother.research_project=researchMeta;r.details.mother.review={state:'submitted',by:u.email,at:stamp()};await saveMotherAction(u,r,[],'center-registered',b.key);}
 if(b.operation_id)await linkLaboratoryOperation(u,{...b,id:created.id,confirm_invoice:b.invoice_number});
 if(b.approve)return writeLaboratoryCenter(u,{action:'case_approve',id:created.id,key:b.key+':approve'},origin);return {ok:true,id:created.id,awaiting_management:true};
 }
 if(b.action==='case_approve'){check(u.manager,'مجوز شروع با مدیریت است.',403);let r=await motherProject(u,String(b.id));check(!r.details.mother.archived&&!['draft','changes','rejected','reject'].includes(r.details.mother.review?.state),'پرونده ابتدا تکمیل و برای تأیید ارسال شود.',409);const a=r.details.mother.center_assignments;check(a?.length,'ارجاع‌های پرونده ثبت نشده‌اند.',409);check(!a.some((x:any)=>inquiryOnlyLabService(x.services)),'خدمات MIC فعلاً فقط قابل استعلام‌اند؛ بدون تأیید فنی و مالی سفارش اجرایی ایجاد نمی‌شود.',409);if(!r.details.mother.dispatch_approval){r.details.mother.dispatch_approval={by:u.email,at:stamp()};await saveMotherAction(u,r,[],'dispatch-approved',b.key);}const ids=[];for(const x of a){r=await motherProject(u,r.id);const result=await writeMother(u,{action:'mother_job_create',id:r.id,revision:r.revision,key:'center-job:'+x.domain,department:x.department,laboratory_id:x.laboratory_id,services:x.services,due:x.due},origin);const j=await jobFor(u,result.id);const notes=parsed(j.notes);if(notes.center_domain!==x.domain){notes.center_domain=x.domain;const contact=await resolveWorkflowOwner('research_manager');await db().prepare('UPDATE laboratory_jobs SET notes=?,instructions=?,scientific_contact=?,revision=revision+1,updated_at=? WHERE id=? AND revision=?').bind(JSON.stringify(notes),x.instructions||j.instructions,contact.owner?.id||OWNER,stamp(),j.id,j.revision).run();}ids.push(j.id);}return {ok:true,id:r.id,jobs:ids};}
 if(b.action==='case_update'){const r=await motherProject(u,String(b.id));check(!r.details.mother.archived,'پرونده بایگانی است.',409);check(canMother(u)&&(u.manager||canCoordinate(u)||r.created_by===u.email||r.assignee===u.email)&&r.status!=='done','ویرایش پرونده مجاز نیست.',403);check(Number(b.revision)===r.revision,'نسخه تغییر کرده است.',409);check(!b.waiting_reason||caseStates.includes(b.waiting_reason),'وضعیت معتبر نیست.');r.details.mother.description=String(b.description||'').slice(0,12000);if(b.notes!==undefined)r.details.mother.notes=String(b.notes).slice(0,12000);if(b.customer_honorific!==undefined)r.details.mother.customer.honorific=caseHonorific(b.customer_honorific);if(b.waiting_reason!==undefined)r.details.mother.waiting_reason=b.waiting_reason||'';await saveMotherAction(u,r,[],'center-updated',b.key);return {ok:true};}
 if(['sample_storage','sample_move','sample_complete_handover','sample_remainder'].includes(b.action)){
 const r=await motherProject(u,String(b.id));
 const m=r.details.mother,item=m.inventory?.find((i:any)=>i.id===b.item_id);
 check(r.status!=='done'&&!m.archived&&!m.archived_entities?.some((entry:any)=>entry.kind==='item'&&entry.id===b.item_id),'پرونده یا نمونه بسته یا بایگانی است.',409);
 const location=String(b.location||'');
 check(item&&(u.laboratory?location===u.laboratoryId&&item.destinations.includes(location):location==='institute'||item.destinations.includes(location)),'نمونه یا محل مجاز نیست.',403);
 const completing=b.action==='sample_complete_handover';
 const existing=completing?item.events.find((event:any)=>event.key===b.event_key&&event.location===location&&['intake','send','receive','return_send','return_receive','return_to_researcher'].includes(event.stage)):null;
 if(completing)check(existing,'سابقه تحویل در این محل پیدا نشد.',404);
 const stage=completing?existing.stage:b.stage;
 const receptionStage=['intake','return_receive','return_to_researcher'].includes(stage);
 const locationUpdate=['sample_storage','sample_remainder'].includes(b.action);
 const canOperate=canCoordinate(u)||u.laboratory;
 const allowed=receptionStage?canReceiveResearchSamples(u):canOperate||locationUpdate&&location==='institute'&&canReceiveResearchSamples(u);
 check(allowed,'عملیات داخلی مجاز نیست.',403);
 const fingerprint=await digest(JSON.stringify(Object.fromEntries(Object.entries(b).filter(([k])=>k!=='revision'))));
 const prior=await db().prepare('SELECT body FROM staff_events WHERE id=?').bind('mother-action:'+await digest(r.id+':'+b.key)).first<any>();
 if(prior){check(parsed(prior.body).fingerprint===fingerprint,'شناسه برای عملیات متفاوت استفاده شده است.',409);return {ok:true,replayed:true};}
 check(Number(b.revision)===r.revision,'نسخه تغییر کرده است.',409);
 if(completing){
  const existingFrom=String(existing.from||'').trim(),existingTo=String(existing.to||'').trim();
  const from=existingFrom||String(typeof b.from==='string'?b.from:'').trim();
  const to=existingTo||String(typeof b.to==='string'?b.to:'').trim();
  check(from&&to&&from.length<=180&&to.length<=180,'نام تحویل‌دهنده و تحویل‌گیرنده را وارد کنید.');
  check(!existingFrom||!existingTo,'نام طرفین این تحویل قبلاً ثبت شده است.',409);
  const changes={...(!existingFrom?{from}:{}),...(!existingTo?{to}:{})};
  Object.assign(existing,changes);
  await saveMotherAction(u,r,[],'center-sample-handover-names',b.key,{fingerprint,item_id:item.id,event_key:existing.key,...changes});
  return {ok:true};
 }
 if(b.action==='sample_remainder'){
  const quantity=sampleQuantityInStockUnit(b.quantity,b.unit,item.unit);
  check(quantity!==null&&typeof b.storage==='string'&&b.storage.length<=1000&&
   (quantity===0||b.storage.trim())&&typeof b.notes==='string'&&b.notes.length<=4000,'مقدار، واحد و محل نگهداری معتبر وارد کنید.');
  const remainder={quantity:b.quantity,unit:b.unit,storage:b.storage.trim(),notes:b.notes.trim(),by:u.email,at:stamp()};
  item.remainder_by_location={...item.remainder_by_location,[location]:remainder};
  await saveMotherAction(u,r,[],'center-sample-remainder',b.key,{fingerprint,item_id:item.id,location,...remainder});
  return {ok:true};
 }
 if(b.action==='sample_storage'){const storage=sampleStorageRecord(b,u);item.storage_by_location||={};const prior=item.events.find((e:any)=>e.key===b.key);if(prior){check(item.storage_by_location[location]?.storage===b.storage,'شناسه متفاوت است.',409);return {ok:true,replayed:true};}if(b.remainder_quantity!==undefined){
  const quantity=sampleQuantityInStockUnit(b.remainder_quantity,b.remainder_unit,item.unit);
  check(quantity!==null,'مقدار و واحد باقی‌مانده معتبر نیست.');
  item.remainder_by_location={...item.remainder_by_location,[location]:{
   quantity:b.remainder_quantity,unit:b.remainder_unit,storage:storage.storage,notes:storage.conditions||'',by:u.email,at:stamp(),
  }};
 }item.storage_by_location[location]=storage;item.events.push({key:b.key,stage:'storage',quantity:0,location,at:stamp(),actor:u.email,notes:item.storage_by_location[location].storage});}
 else {check(['send','receive','consume','return_send','return_receive','return_to_researcher'].includes(b.stage),'پذیرش اولیه فقط در کارتابل پذیرش است.',403);if(b.stage==='return_send')check(!u.laboratory||location===u.laboratoryId,'عودت فقط در محدودهٔ همین آزمایشگاه مجاز است.',403);if(b.stage==='send'&&!item.destinations.includes(b.destination)){const target=(await motherJobs(r.id)).filter(j=>j.laboratory_id===b.destination);check(target.length,'مقصد باید سفارش همین پرونده داشته باشد.');item.destinations.push(b.destination);item.work_versions||={};for(const j of target)item.work_versions[j.id]=j.work_version;}const enteredUnit=typeof b.unit==='string'?b.unit:item.unit;
 const quantity=sampleQuantityInStockUnit(b.quantity,enteredUnit,item.unit);
 check(quantity!==null&&quantity>0,'مقدار یا واحد با موجودی نمونه سازگار نیست.');
 const moved=custodyMovement(item,{...b,quantity},u);
 if(moved!==item&&b.unit){Object.assign(moved.events.at(-1),{entered_quantity:b.quantity,entered_unit:enteredUnit});}m.inventory=m.inventory.map((i:any)=>i.id===item.id?moved:i);}
 await saveMotherAction(u,r,[],'center-'+b.action,b.key,{fingerprint});return {ok:true};}
 if(b.action==='dataset_save')return draft(u,b);
 if(b.action==='dataset_submit'){const j=await jobFor(u,String(b.job_id),true);await laboratoryWriteGuard(j,{kind:'draft',id:String(b.draft_id)});const r=await db().prepare("SELECT * FROM laboratory_records WHERE id=? AND job_id=? AND kind='result_draft'").bind(String(b.draft_id),j.id).first<any>();check(r,'نسخه داده پیدا نشد.',404);const p=parsed(r.payload),latest=await db().prepare("SELECT id FROM laboratory_records WHERE job_id=? AND kind='result_draft' AND json_extract(payload,'$.dataset_id')=? ORDER BY version DESC LIMIT 1").bind(j.id,p.dataset_id).first<any>();check(latest.id===r.id&&p.state==='ready'&&p.work_version===j.work_version,'آخرین نسخه آماده همین سفارش لازم است.',409);const d=p.dataset,report=d.assets.find((a:any)=>a.section==='report');check(d.report_title&&d.report_method&&d.report_findings&&d.technical_signatory&&(report||d.section_urls?.report||d.repository_url),'گزارش، روش، یافته‌ها، امضاکننده و فایل یا لینک لازم است.');const requestKey='dataset-release:'+r.id,old=await db().prepare("SELECT id FROM laboratory_records WHERE job_id=? AND kind='result' AND json_extract(payload,'$.request_key')=?").bind(j.id,requestKey).first<any>();if(old)return {ok:true,id:old.id,replayed:true};return writeLabWorkspace(u,{action:'result_create',job_id:j.id,revision:j.revision,work_version:j.work_version,kind:'report',title:d.report_title,url:d.section_urls?.report||d.repository_url,file_id:report?.id||'',technical_signatory:d.technical_signatory,notes:d.report_findings,request_key:requestKey,center_dataset_id:r.id},origin);}
 if(b.action==='consolidation_review'){
  check(consolidationReviewStages(u).includes(b.stage),'ثبت این بررسی برای شما مجاز نیست.',403);
  const c=await db().prepare('SELECT * FROM science_cases WHERE id=?').bind(String(b.case_id)).first<any>();
  const seniorOnly=b.stage==='senior'&&!canReadScience(u,c||{payload:{}});
  check(c&&(seniorOnly||canReadScience(u,c)),'دسترسی به پرونده علمی ندارید.',403);
  c.payload=parsed(c.payload);
  check(c.payload.project_id===b.id&&c.payload.review_mode==='laboratory_consolidation','گزارش متعلق به این پرونده نیست.',404);
  if(seniorOnly){
   const active=await db().prepare("SELECT p.id FROM staff_records p JOIN staff_work_details w ON w.record_id=p.id WHERE p.id=? AND p.kind='project' AND p.status!='done' AND json_extract(w.details,'$.mother.archived') IS NULL").bind(b.id).first();
   check(active,'پرونده فعال لازم است.',409);
  }else{
   const project=await motherProject(u,String(b.id));
   check(!project.details.mother.archived&&project.status!=='done','پرونده فعال لازم است.',409);
  }
  const {report}=await scienceContext(c);
  check(report&&report.id===b.report_id&&c.revision===Number(b.science_revision),'نسخه گزارش تغییر کرده است؛ بازخوانی کنید.',409);
  check(['approved','changes'].includes(b.decision)&&typeof b.note==='string'&&b.note.trim()&&b.note.length<=4000,'تصمیم و توضیحات لازم است.');
  const ts=stamp();
  const results=await db().batch([
   db().prepare('UPDATE science_cases SET revision=revision+1,updated_at=? WHERE id=? AND revision=?').bind(ts,c.id,c.revision),
   db().prepare("INSERT INTO science_entries(id,case_id,case_version,kind,source_id,target_version,payload,actor,author_name,created_at) SELECT ?,?,?,'consolidation_review',?,?,?,?,?,? WHERE changes()=1")
    .bind(uid(),c.id,c.version,report.id,report.target_version,JSON.stringify({stage:b.stage,decision:b.decision,note:b.note,report_id:report.id}),u.email,u.name||u.email,ts),
  ]);
  check(results[0].meta.changes===1,'نسخه گزارش تغییر کرده است؛ بازخوانی کنید.',409);
  return {ok:true,id:c.id};
 }
 if(b.action==='consolidate'){
 check(canCoordinate(u),'تجمیع با هماهنگ‌کننده علمی است.',403);const r=await motherProject(u,String(b.id)),jobs=await motherJobs(r.id);check(jobs.length&&jobs.every(j=>['ready','delivered'].includes(j.status)&&j.progress===100),'گزارش تمام سفارش‌ها باید آماده باشد.',409);const specialist=await resolveWorkflowOwner('research_specialist'),research=await resolveWorkflowOwner('research_manager'),reviewer=research.owner&&canScienceApprove(await workflowMember(research.owner.id))?research.owner.id:OWNER;check(specialist.owner,'هماهنگ‌کننده علمی انتصاب معتبر ندارد.',409);const id='lab-science:'+await digest(r.id),task='lab-consolidation:'+await digest(r.id),ts=stamp();let c=await db().prepare('SELECT * FROM science_cases WHERE id=?').bind(id).first<any>();if(!c){const payload={title:'گزارش تجمیعی '+r.title,client:r.details.mother.customer.name,reference:r.details.mother.invoice_number,project_id:r.id,review_mode:'laboratory_consolidation',assignee:specialist.owner!.id,reviewer,collaborators:[],job_ids:jobs.map(j=>j.id),task_completion:'final'};await db().batch([db().prepare("INSERT INTO staff_records(id,kind,title,body,assignee,reviewer,ref,created_by,updated_at) VALUES(?,'scientific',?,?,?,?,?,?,?)").bind(task,payload.title,'تجمیع گزارش تمام آزمایشگاه‌ها و یک تأیید نهایی مسئول فنی',payload.assignee,reviewer,r.id,u.email,ts),db().prepare('INSERT INTO staff_work_details(record_id,details) VALUES(?,?)').bind(task,JSON.stringify({progress:0,collaborators:[],science_case:id})),db().prepare('INSERT INTO science_cases(id,number,payload,source_task_id,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?)').bind(id,'SCI-LAB-'+id.slice(-12),JSON.stringify(payload),task,u.email,ts,ts),db().prepare('INSERT INTO science_versions(id,case_id,version,payload,actor,created_at) VALUES(?,?,1,?,?,?)').bind(uid(),id,JSON.stringify(payload),u.email,ts),db().prepare("INSERT INTO staff_events(id,record_id,actor,action,body,created_at) VALUES(?,?,?,'center-consolidation-created',?,?)").bind('center-consolidation:'+id,task,u.email,JSON.stringify({case_id:id}),ts),await notification('consolidation:'+id,task,payload.assignee,payload.title,'center-consolidation:'+id,ts)]);c=await db().prepare('SELECT * FROM science_cases WHERE id=?').bind(id).first<any>();}
 if(b.report_title){
  const summary=[b.summary,b.report_notes].filter(Boolean).join('\n\n');
  await writeScience(u,{action:'report_create',case_id:id,revision:c.revision,title:b.report_title,summary,url:b.url||'',file_id:b.file_id||''},origin);
  c=await db().prepare('SELECT * FROM science_cases WHERE id=?').bind(id).first<any>();
  await writeScience(u,{action:'submit',case_id:id,revision:c.revision},origin);
 }return {ok:true,id};
 }
 if(b.action==='ticket_create'||b.action==='ticket_reply'){
 let old:any=null,j:any=null;if(b.action==='ticket_reply')old=await centerRequest(u,String(b.ticket_id));else{check(Object.hasOwn(ticketTargets,b.target),'گیرنده معتبر انتخاب شود.');check(typeof b.title==='string'&&b.title.trim()&&b.title.length<=240,'موضوع لازم است.');if(b.kind==='inquiry')check(inquirySubjects.includes(b.subject),'موضوع استعلام معتبر نیست.');if(b.project_id)await motherProject(u,b.project_id);if(b.job_id){j=await jobFor(u,b.job_id);check(!b.project_id||jobMetadata(j).mother_project===b.project_id,'سفارش متعلق به این پرونده نیست.');}}
 check(typeof b.body==='string'&&b.body.trim()&&b.body.length<=16000,'متن معتبر لازم است.');const meta=old?requestRouting(old).centerTicket:{project_id:b.project_id||'',job_id:j?.id||'',domain:j?jobDomain(j)?.id||'':String(b.domain||''),kind:b.kind==='inquiry'?'inquiry':'ticket',service_id:catalog().some(s=>s.tariff_id===b.service_id)?b.service_id:'',subject:b.subject||'',target:b.target};const target=old?requestRouting(old).ownerRole:ticketTargets[b.target];const prior=await db().prepare('SELECT body FROM ops_communications WHERE source_key=?').bind('center-ticket:'+u.email+':'+b.key).first<any>();check(!prior||prior.body===b.body,'شناسه پیام برای متن دیگری استفاده شده است.',409);const out=await dispatchCreate(u,{title:old?.title||b.title,sourceBody:b.body,sourceKey:'center-ticket:'+u.email+':'+b.key,requestId:old?.id,channel:'manual',direction:'internal',partyKind:'employee',family:'A13',centerTicket:true,centerTarget:target,jobId:j?.id||'',laboratoryId:old?requestRouting(old).laboratoryId:j?.laboratory_id||u.laboratoryId||'',due:b.due||'',priority:b.priority||'normal',informational:!!old},true);if(old){const comm=out.communication_id||(await db().prepare('SELECT id FROM ops_communications WHERE source_key=?').bind('center-ticket:'+u.email+':'+b.key).first<any>())?.id,task=await db().prepare("SELECT r.id FROM staff_records r JOIN staff_work_details w ON w.record_id=r.id WHERE json_extract(w.details,'$.dispatchRequest')=? ORDER BY r.id LIMIT 1").bind(old.id).first<any>();if(task&&comm){const event='center-reply:'+comm,ts=stamp(),q=[db().prepare("INSERT OR IGNORE INTO staff_events(id,record_id,actor,action,body,created_at) VALUES(?,?,?,'center-ticket-reply',?,?)").bind(event,task.id,u.email,JSON.stringify({request_id:old.id,communication_id:comm}),ts)];for(const target of [...new Set([old.created_by,old.assignee])].filter(id=>id&&id!==u.email))q.push(await notification(event+':'+target,task.id,target,'پاسخ جدید: '+old.title,event,ts));await db().batch(q);}}if(!old){const req=await db().prepare('SELECT * FROM ops_items WHERE id=?').bind(out.id).first<any>(),routing=requestRouting(req);routing.centerTicket=meta;await db().prepare('UPDATE ops_items SET routing=? WHERE id=?').bind(JSON.stringify(routing),out.id).run();}return out;
 }
 if(b.action==='ticket_state'){const r=await centerRequest(u,String(b.ticket_id));check(['open','waiting','closed'].includes(b.state),'وضعیت معتبر نیست.');check(Number(b.revision)===r.revision,'نسخه تیکت تغییر کرده است.',409);const state=b.state==='closed'?'closed':b.state==='waiting'?'waiting_internal':'routed',ts=stamp();await db().batch([db().prepare('UPDATE ops_items SET request_state=?,status=?,revision=revision+1,updated_at=? WHERE id=? AND revision=?').bind(state,b.state==='closed'?'closed':b.state==='waiting'?'waiting':'open',ts,r.id,r.revision),db().prepare("INSERT INTO staff_events(id,record_id,actor,action,body,created_at) SELECT ?,?,?,'center-ticket-state',?,? WHERE changes()=1").bind(uid(),r.id,u.email,JSON.stringify({state}),ts)]);return {ok:true};}
 check(false,'عملیات معتبر نیست.');
}
