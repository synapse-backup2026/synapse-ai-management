import {answeredReplySQL} from './operations-reply-status';
import {operationsReplyChannel} from './operations-reply-channel';
import {responsibilityLabel} from './unified-intake-taxonomy';
import {isWebsiteFormId} from './ticket-sources-mapping';
import {validateManualAssignee,manualTaskTransfer,validRecordedManualAssignment} from './operations-manual-assignment';
import {verifiedUnifiedClassification,inferIntakeResponsibility,resolveStoredIntake,isUnifiedPendingPosition} from './unified-intake-routing';
import {workflowGraph,workflowFamily,workflowConflicts,workflowReady} from './workflow-records';
import {dispatchSchemaReady as dispatchReady} from './dispatch-schema';
import {sampleContext} from './sample-custody';
import {verifiedNetSQL} from './finance-policy';
export {dispatchSchemaReady as dispatchReady} from './dispatch-schema';
import {visible} from './staff-policy';
import {canReadLabJob} from './lab-execution-policy';
import {canFinance} from './finance-policy';
import {db,eventStmt} from './staff-server';
import {digest} from './staff-auth';
import {OWNER} from './staff-policy';
import {orgRoleCatalog} from './org-role-catalog';
import {organizationalCode,organizationalLogins} from './organizational-logins';
import {eligibleWorkflowMember,resolveWorkflowOwner,workflowMember,writeWorkflow} from './workflow-core';
import {notification} from './work-server';
import {operationPayments} from './finance-data';
import {scienceContext} from './science-data';
import {ticketCommunicationVisible,ticketNoteVisible,classifyCommunication,mayReadRequest,requestRouting,requestFamilies,requestStates,partyKinds,requestLegacyCategory,mayReadRequestSource,mayAccessIntakeCategory,redactRequest,mayReplyToCommunication} from './dispatch-policy';
import {workflowMust as must,WorkflowError} from './workflow-policy';
import {ticketDeskForCategory,ticketDesks} from './scientific-center-policy';
import {communicationChannels} from './communication-policy';
const now=()=>new Date().toISOString(),uid=()=>crypto.randomUUID(),short=(v:any,n=240)=>String(v??'').trim().slice(0,n),today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Dubai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const legacyState=(v:string)=>['closed','done'].includes(v)?'closed':v==='doing'?'doing':v.startsWith('waiting_')?'waiting':['ready','triage','exception','awaiting_assignment','incomplete'].includes(v)?'review':'open';
const phoneKey=(v:any)=>short(v,80).replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)-(c>='۰'?1776:1632))).replace(/[\s()\-]/g,'');
const date=(v:string)=>!v||/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
async function position(role:string,classification?:{category:string}):Promise<{id:string;member:string;missing:boolean;revision:number}>{
 const p=await db().prepare('SELECT * FROM workflow_positions WHERE code=? AND active=1').bind(role).first<any>();
 const resolved=p?await resolveWorkflowOwner(p.id):null;
 if(p&&classification&&resolved?.reason==='unassigned_position'&&resolved.assignment_revision==null&&organizationalLogins[role]){
  const candidates=await db().prepare('SELECT a.member_id FROM staff_accounts a JOIN staff_members m ON m.email=a.member_id WHERE a.username=? AND m.active=1 LIMIT 2').bind(organizationalLogins[role]).all<{member_id:string}>();
  if(candidates.results.length===1){
   const member=await workflowMember(candidates.results[0].member_id);
   if(eligibleWorkflowMember(member,p,'institute','')&&mayAccessIntakeCategory(member,classification.category)){
    return {id:p.id,member:member.email,missing:false,revision:0};
   }
  }
 }
 if(role==='accountant'&&classification&&!resolved?.owner)return position('finance_manager',classification);
 if(role==='customer_manager'&&classification?.category==='service_orders'&&!resolved?.owner)return position('executive_director',classification);
 return {id:p?.id||'',member:resolved?.owner?.id||OWNER,missing:!resolved?.owner,revision:resolved?.assignment_revision??0};
}
const suggestedTopics:Record<string,[string,string]>={
 A01:['service_orders','درخواست خدمات پژوهشی'], A02:['consult_before','سایر موارد'],
 A03:['service_orders','ارسال پیش‌فاکتور'], A04:['service_finance','پرداخت‌ها و واریزی‌ها'],
 A05:['service_orders','تحویل نمونه یا مواد پروژه'], A06:['consult_execution','مشاوره پذیرش نمونه'],
 A07:['service_projects','پیگیری پیشرفت پروژه'], A09:['service_results','نحوه ارسال نتایج'],
 A10:['consult_results','تفسیر نتایج'], A11:['consult_change','سایر موارد'],
 A14:['service_admin','سایر موارد'], A15:['service_admin','امور کارکنان'],
 A16:['service_admin','سایر موارد'], A17:['service_it','ایراد فنی سایت'],
};
function classifyIntake(title:string,body:string,family:string,sensitive:boolean){
 const classified=inferIntakeResponsibility(title,body);
 if(classified&&(!sensitive||['service_finance','service_admin','service_it'].includes(classified.category)||family==='A04'&&classified.category==='service_results'||classified.category==='service_orders'&&classified.topic.includes('پیش‌فاکتور')))return classified;
 const fallback=suggestedTopics[family]||(sensitive?['service_admin','سایر موارد']:['service_orders','سایر موارد']);
 return verifiedUnifiedClassification(fallback[0],fallback[1]);
}
async function eligibleIntakePosition(target:Awaited<ReturnType<typeof position>>, classification:any){
 if(!classification)return target;
 const member=target.missing?null:await workflowMember(target.member);
 if(member&&(member.manager||member.username)&&mayAccessIntakeCategory(member,classification.category))return target;
 return {...target,member:'',missing:true};
}
async function event(request:string,u:any,action:string,body:any,conditional=false){return conditional?db().prepare('INSERT INTO staff_events(id,record_id,actor,action,body,created_at) SELECT ?,?,?,?,?,? WHERE changes()=1').bind(uid(),request,u.email,action,JSON.stringify(body),now()):eventStmt(request,u.email,action,JSON.stringify(body))}
async function tasks(request:string){return (await db().prepare("SELECT r.*,w.details FROM staff_records r JOIN staff_work_details w ON w.record_id=r.id WHERE json_extract(w.details,'$.dispatchRequest')=?").bind(request).all()).results as any[]}
export async function taskStatements(id:string,m:any,u:any,title:string,body:string,due:string,priority:string){const q:any[]=[];for(const role of m.roles){const baseTarget=await position(role,m.unifiedIntake),target=await eligibleIntakePosition(baseTarget,m.unifiedIntake),tid='dispatch:'+id+':'+role,eid='dispatch-assigned:'+tid+':'+target.member+':'+(m.trigger||'initial');const permitted=!m.sensitive||(m.dataRoles||[m.ownerRole]).includes(role),taskTitle=permitted?title:'اقدام مرتبط با درخواست '+id.slice(-8);const content=!permitted?'درخواست مرتبط نیازمند اقدام این سمت است؛ جزئیات محرمانه فقط در بخش مجاز.':body;
 q.push(db().prepare("UPDATE staff_work_details SET details=json_set(details,'$.progress',0,'$.completedAt','') WHERE record_id=? AND EXISTS(SELECT 1 FROM staff_records WHERE id=? AND status='done')").bind(tid,tid),db().prepare("UPDATE staff_records SET status='todo',result='',revision=revision+1,updated_at=? WHERE id=? AND status='done'").bind(now(),tid),db().prepare("INSERT OR IGNORE INTO staff_records(id,kind,title,body,assignee,reviewer,due,priority,status,ref,source_url,created_by,updated_at) VALUES(?,'task',?,?,?,?,?,?,'todo',?,?,?,?)").bind(tid,taskTitle.slice(0,180),content.slice(0,12000),target.member,OWNER,due,priority,id,(m.unifiedIntake?'https://visionofresearch.co'+ticketDesks[ticketDeskForCategory(m.unifiedIntake.category)].path+'?operation=':'https://visionofresearch.co/operations?view=dispatch&id=')+encodeURIComponent(id),u.email,now()),db().prepare('INSERT OR IGNORE INTO staff_work_details(record_id,details) VALUES(?,?)').bind(tid,JSON.stringify({dispatchRequest:id,assigneePosition:role,assignmentRevision:target.revision,unifiedIntake:m.unifiedIntake||null,collaborators:[],progress:0,approvalRequired:false,scheduledDate:due,missingAssignment:target.missing,dispatchFamily:m.dispatchFamily||m.family})),db().prepare("INSERT OR IGNORE INTO staff_events(id,record_id,actor,action,body,created_at) VALUES(?,?,?,'dispatch-assigned',?,?)").bind(eid,tid,u.email,JSON.stringify({request:id,role,missingAssignment:target.missing,synthetic:!!m.synthetic}),now()),...(target.member?[await notification(eid,tid,target.member,'درخواست جدید: '+taskTitle,eid,now())]:[]));
 if(target.missing){const executive=await position('executive_director');q.push(await notification(eid+':owner',tid,OWNER,'در انتظار انتصاب مسئول '+(m.unifiedIntake?.label||responsibilityLabel(role)||'بدون مسئول مصوب'),eid,now()));if(!m.unifiedIntake)q.push(await notification(eid+':executive',tid,executive.member,'در انتظار انتصاب مسئول '+role,eid,now()));}
 }return q;}
function actorRole(u:any){return u.manager?'management':organizationalCode(u.username||u.organizationalUsername||'')}
function allowActor(u:any){must(u&&(u.manager||u.laboratory||actorRole(u)),'دسترسی به ثبت ارتباط ندارید.',403)}
async function attachReferences(u:any,b:any){let order:any=null,person:any=null,ambiguous=false;const q:any[]=[];
 if(b.orderId||b.reference){const matches=(await db().prepare('SELECT * FROM research_orders WHERE id=? OR code=?').bind(short(b.orderId,160),short(b.reference,160)).all()).results as any[];if(matches.length===1){order=matches[0];person=await db().prepare('SELECT * FROM research_people WHERE id=?').bind(order.researcher_id).first<any>();const email=short(b.email,240).toLowerCase(),phone=phoneKey(b.phone);if(b.partyKind==='customer'&&!u.manager&&person&&(email&&person.email!==email||phone&&person.phone!==phone)){order=null;person=null;ambiguous=true;}}else if(b.orderId||matches.length>1)ambiguous=true;}
 if(!order&&(b.email||b.phone)){const email=short(b.email,240).toLowerCase(),phone=phoneKey(b.phone);const people=(await db().prepare("SELECT * FROM research_people WHERE (?!='' AND lower(email)=?) OR (?!='' AND phone=?) LIMIT 3").bind(email,email,phone,phone).all()).results as any[];if(people.length===1)person=people[0];else if(people.length>1)ambiguous=true;}
 if(b.jobId){const j=await db().prepare('SELECT * FROM laboratory_jobs WHERE id=?').bind(short(b.jobId,160)).first<any>();must(j&&canReadLabJob(u,j)&&(!u.laboratory||j.laboratory_id===u.laboratoryId),'سفارش آزمایشگاه مجاز نیست.',403);const links=(await db().prepare("SELECT order_id FROM workflow_order_links WHERE target_type='lab_job' AND target_id=? AND retired_at=''").bind(j.id).all()).results as any[];if(!links.length&&await workflowReady()){const graph=await workflowGraph([{type:'lab_job',id:j.id}]),matches=await workflowConflicts(workflowFamily(graph));for(const order_id of [...new Set(matches.map(x=>x.order_id))])links.push({order_id});}if(links.length===1){const linked=await db().prepare('SELECT * FROM research_orders WHERE id=?').bind(links[0].order_id).first<any>();must(!order||order.id===linked?.id,'ارتباط سفارش متعارض است.',409);order=linked;}else if(links.length>1)ambiguous=true;}
 if(b.invoiceId&&canFinance(u)&&await workflowReady()){const graph=await workflowGraph([{type:'finance_document',id:short(b.invoiceId,160)}]),matches=await workflowConflicts(workflowFamily(graph)),ids=[...new Set(matches.map(x=>x.order_id))];if(ids.length===1){const linked=await db().prepare('SELECT * FROM research_orders WHERE id=?').bind(ids[0]).first<any>();if(!order||order.id===linked?.id)order=linked;else ambiguous=true;}else if(ids.length>1)ambiguous=true;}
 return {orderId:order?.id||'',researcherId:order?.researcher_id||person?.id||'',ambiguous,inheritedDue:order?.follow_up_date||'',queries:q};}
type SupportTicketDispatch={labels:Record<string,string|number>;fingerprint:string; onCreate?:(assignee:string)=>ReturnType<ReturnType<typeof db>['prepare']>};
export async function dispatchCreate(u:any,b:any,trusted=false,existingId='',ticket?:SupportTicketDispatch,caseProjectId?:string){
 if(!trusted||b.direction!=='outbound'||b.delivery_status!=='sent'||!b.sourceKey?.startsWith('ops-email:'))allowActor(u);
 must(await dispatchReady(),'Migration ارتباطات هنوز اعمال نشده است.',503);
 const title=short(b.title||b.subtype||'ارتباط نیازمند تکمیل',240),body=short(b.sourceBody??b.body,16000),party=u.laboratory?'laboratory':short(b.partyKind||'customer',30),direction=u.laboratory?'inbound':short(b.direction||'inbound',20),channel=short(b.channel||(b.sourceType==='gmail'?'gmail':b.sourceType==='incoming'?'phone':'manual'),30);
 must(partyKinds.includes(party)&&['inbound','outbound','internal','visit'].includes(direction)&&communicationChannels.some(c=>c.id===channel),'نوع طرف، جهت یا کانال نامعتبر است.');must(!b.due||date(String(b.due)),'موعد معتبر نیست.');
 const sourceKey=trusted?short(b.sourceKey,400):'manual:'+u.email+':'+short(b.sourceKey||uid(),280);
 const previousSubmission=async()=>{
  const replay=await db().prepare("SELECT id,request_id,body,channel,direction,json_extract(metadata,'$.ticket_fingerprint') AS ticket_fingerprint FROM ops_communications WHERE source_key=?").bind(sourceKey).first<any>();
  if(!replay)return;
  const old=await db().prepare('SELECT * FROM ops_items WHERE id=?').bind(replay.request_id).first<any>();
  const conflict='شناسه ثبت برای محتوای دیگری استفاده شده است؛ فرم جدید باز کنید.';
  if(ticket&&replay.ticket_fingerprint){
   must(old?.created_by===u.email&&replay.ticket_fingerprint===ticket.fingerprint,conflict,409);
  }else{
   must(trusted||replay.body===body&&replay.channel===channel&&replay.direction===direction,conflict,409);
   must(old&&(mayReadRequest(u,old)||trusted),'این شناسه متعلق به درخواست دیگری است.',409);
   if(ticket){
    const labels=JSON.parse(old.source_labels||'{}');
    must(labels?.ticket_topic_key===ticket.labels.ticket_topic_key,conflict,409);
   }
  }
  const routing=requestRouting(old);
  return {ok:true,id:old.id,replayed:true,communication_id:replay.id,family:routing?.family,owner_role:routing?.ownerRole,state:old.request_state};
 };
 const replay=await previousSubmission();if(replay)return replay;
 const c=classifyCommunication({...b,title,sourceBody:body,partyKind:party});
 const autoRoute=(!b.family||b.autoRoute===true)&&direction==='inbound'&&party==='customer'&&!c.unsafe&&!b.centerTicket&&['gmail','phone','website','manual','whatsapp','telegram','bale','rubika','instagram','linkedin'].includes(channel);
 const unified=b.unifiedCategory||b.unifiedTopic
  ?verifiedUnifiedClassification(String(b.unifiedCategory||''),String(b.unifiedTopic||''))
  :autoRoute?classifyIntake(title,body,c.family,c.sensitive):null;
 if(unified){
  const families:Record<string,string>={service_orders:'A01',service_projects:'A07',service_results:'A09',service_finance:'A04',service_admin:'A14',service_it:'A17',consult_before:'A02',consult_change:'A11',consult_execution:'A13',consult_results:'A10'};
  c.family=families[unified.category];c.role=unified.position;c.roles=[unified.position];c.triage=false;
  c.sensitive=c.sensitive||['service_finance','service_admin','service_it'].includes(unified.category);
 }if(trusted&&b.centerTicket===true&&['management','it_security_manager','research_manager','executive_director','research_specialist','customer_manager','finance_manager','scientific_manager','administration_manager'].includes(b.centerTarget)&&!c.unsafe){c.role=b.centerTarget;c.roles=[b.centerTarget];}const unverifiedContact=trusted&&channel==='website'&&b.websiteForm==='contact'&&u.email==='service:public-home-contact';const refs=unverifiedContact||ticket&&(ticket.labels.ticket_public===1||ticket.labels.researcher_sample_sheet_id)?{orderId:'',researcherId:'',ambiguous:false,inheritedDue:'',queries:[]}:await attachReferences(u,{...b,partyKind:party}),due=short(b.due||refs.inheritedDue,10),contact=short(b.email,240).toLowerCase()||phoneKey(b.phone),match=!ticket&&(!trusted||!b.noContentMatch)&&contact&&body?await digest(JSON.stringify([contact,c.family,refs.orderId||short(b.reference,160),title.replace(/\s/g,''),body.replace(/\s/g,''),short(b.callDate||b.sourceAt||now(),10)])):'';
 let old:any=existingId?await db().prepare('SELECT * FROM ops_items WHERE id=?').bind(existingId).first<any>():null;
 if(b.requestId){old=await db().prepare('SELECT * FROM ops_items WHERE id=?').bind(short(b.requestId,160)).first<any>();must(old&&(mayReadRequest(u,old)||trusted&&b.jobId&&requestRouting(old)?.jobId===b.jobId),'درخواست پیگیری مجاز نیست.',404);const prev=requestRouting(old);must(!refs.orderId||!prev?.orderId||refs.orderId===prev.orderId,'این ارتباط به سفارش دیگری تعلق دارد.',409);}
 if((!old||existingId&&!requestRouting(old)?.ownerRole)&&match){const found=await db().prepare("SELECT * FROM ops_items WHERE match_key=? LIMIT 1").bind(match).first<any>();if(found&&found.id!==existingId&&(trusted||mayReadRequest(u,found)))old=found;}
 const id=old?.id||(match?'request-'+match.slice(0,40):uid()),previous=requestRouting(old),initialPosition=await position(previous?.ownerRole||(c.unsafe?'executive_director':c.role),c.unsafe?undefined:previous?.ownerRole?previous.unifiedIntake:unified??undefined),main=await eligibleIntakePosition(initialPosition,previous?.ownerRole?previous.unifiedIntake:unified),m:any=previous?.ownerRole?previous:{family:c.family,ownerRole:c.role,roles:c.roles,partyKind:party,orderId:refs.orderId,researcherId:refs.researcherId,laboratoryId:u.laboratory?u.laboratoryId:short(b.laboratoryId,160),jobId:short(b.jobId,160),sampleId:short(b.sampleId,160),invoiceId:short(b.invoiceId,160),projectId:short(b.projectId,160),sourceLab:!!u.laboratory,sensitive:c.sensitive,dataRoles:c.sensitive?c.roles:[],matchReview:refs.ambiguous,synthetic:!!b.synthetic,attachmentReview:c.unsafe,unifiedIntake:unified};
 if(previous?.ownerRole&&!previous?.unifiedIntake&&!c.unsafe){const extra=c.family==='A18'&&!b.family?[m.ownerRole]:c.roles;m.roles=[...new Set([...m.roles,...extra])];}
 if(!old){
 if(caseProjectId)m.laboratoryProjectId=caseProjectId;
 if(b.sampleId){const sample=await db().prepare("SELECT * FROM laboratory_records WHERE id=? AND kind='sample'").bind(short(b.sampleId,160)).first<any>();const job=sample?await db().prepare('SELECT * FROM laboratory_jobs WHERE id=?').bind(sample.job_id).first<any>():null;if(!sample||!job||!canReadLabJob(u,job)||b.jobId&&sample.job_id!==b.jobId){m.sampleId='';m.matchReview=true;}else{m.jobId=sample.job_id;m.laboratoryId=job.laboratory_id;}}
 if(b.invoiceId){const invoice=await db().prepare('SELECT id FROM finance_documents WHERE id=?').bind(short(b.invoiceId,160)).first<any>();if(!invoice||!canFinance(u)){m.invoiceId='';m.matchReview=true;}}
 if(b.projectId){const project=await db().prepare("SELECT * FROM staff_records WHERE id=? AND kind='project'").bind(short(b.projectId,160)).first<any>();if(!project||!visible(project,u)){m.projectId='';m.matchReview=true;}}
 }
 if(c.unsafe){m.roles=['executive_director'];m.ownerRole='executive_director';m.attachmentReview=true;m.unifiedIntake=null;}
 const keepAssignee=!!old?.assignee&&!!previous?.ownerRole&&await validRecordedManualAssignment(old.id,previous.ownerRole,old.assignee);
 const assignee=keepAssignee?old.assignee:main.member;
 const state=old&&['closed','done'].includes(old.request_state)&&b.informational!==true?'reopened':old?.request_state|| (main.missing&&!keepAssignee?'awaiting_assignment':c.unsafe?'exception':m.matchReview?'exception':c.triage?'triage':!body||!due?'incomplete':'routed'),stamp=now(),priority=['normal','high','urgent'].includes(b.priority)?b.priority:'normal',eid='dispatch-received:'+sourceKey,comm=uid(),category=requestLegacyCategory(m.family);
 m.writeToken=comm;const q:any[]=[...refs.queries];
 if(!old&&ticket?.onCreate)q.push(ticket.onCreate(assignee));
 if(!old)q.push(db().prepare("INSERT OR IGNORE INTO ops_items(id,source_key,category,subtype,title,source_body,client_name,phone,email,reference,source_type,source_url,assignee,due,priority,payment_state,created_by,created_at,updated_at,direction,channel,visit_purpose,routing,request_state,match_key) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(id,'dispatch:'+id,category,b.subtype||requestFamilies.find(f=>f.id===m.family)?.title||'نیازمند بررسی',title,body,short(b.clientName||b.sender,160),short(b.phone,80),short(b.email,240),short(b.reference,160),channel==='gmail'?'gmail':channel==='phone'?'incoming':'manual',/^https:\/\//.test(b.sourceUrl||'')?short(b.sourceUrl,2000):'',main.member,due,priority,'unknown',u.email,stamp,stamp,direction,channel,short(b.visitPurpose,180),JSON.stringify(m),state,match));
 else q.push(db().prepare('UPDATE ops_items SET routing=?,request_state=?,status=?,assignee=?,due=CASE WHEN due=\'\' THEN ? ELSE due END,match_key=CASE WHEN match_key=\'\' THEN ? ELSE match_key END,revision=revision+1,updated_at=? WHERE id=? AND revision=?').bind(JSON.stringify(m),state,legacyState(state),assignee,due,match,stamp,id,old.revision));
 if(existingId&&id!==existingId)q.push(db().prepare("UPDATE ops_items SET routing=?,request_state='',status='closed',assignee=?,resolution=?,updated_at=? WHERE id=?").bind(JSON.stringify({aliasOf:id}),main.member,'این ارتباط در درخواست '+id+' پیگیری می‌شود؛ پرونده یا وظیفه موازی ساخته نشد.',stamp,existingId));
 const websiteForm=trusted&&channel==='website'&&isWebsiteFormId(b.websiteForm)?b.websiteForm:undefined;
 if(!old&&(unified||websiteForm||ticket))q.push(db().prepare('UPDATE ops_items SET source_labels=? WHERE id=?').bind(JSON.stringify({...unified?{intake_v:2,intake_group:unified.group,intake_category:unified.category,intake_topic:unified.topic,intake_role:unified.role}:{},...websiteForm?{website_form:websiteForm}:{},...ticket?.labels}),id));
 if(!old&&(ticket?.labels.ticket_researcher_form===1||typeof ticket?.labels.scientific_order==='string')){
  q.push(db().prepare('UPDATE researcher_ticket_counter SET number=number+1 WHERE singleton=1'));
  q.push(db().prepare('INSERT INTO researcher_ticket_receipts(ticket_id,number) VALUES(?,(SELECT number FROM researcher_ticket_counter WHERE singleton=1))').bind(id));
 }
 if(ticket&&!old)q.push(await event(id,u,'ticket-taxonomy-v2',{...ticket.labels,source_key:b.sourceKey,by:u.email}));
 if(!old)q.push(db().prepare("UPDATE ops_items SET organization=?,representative=?,request_type=?,client_kind=?,intake_notes=?,is_ticket=?,ticket_kind=?,intake_state=? WHERE id=?").bind(short(b.organization,200),short(b.representative,200),short(b.requestType||'unknown',40),short(b.clientKind||'unknown',40),short(b.intakeNotes,6000),b.isTicket&&channel!=='phone'?1:0,short(b.ticketKind||'support',40),short(b.intakeState||'unreviewed',40),id));
 const metadata={...(trusted&&channel==='gmail'?{gmail_mailbox:b.delivery?.mailbox||b.gmailMailbox,gmail_thread:b.delivery?.thread||b.gmailThread,sent_files:b.delivery?.files}:{}),...ticket?{ticket_fingerprint:ticket.fingerprint}:{},...websiteForm?{website_form:websiteForm}:{},allowedRoles:c.sensitive?c.roles:null,family:c.family,partyKind:party,title,reference:short(b.reference,160),sourceUrl:short(b.sourceUrl,2000),attachments:Array.isArray(b.attachments)?b.attachments.slice(0,30).map((a:any)=>({name:short(a.name||a.file_name,240),url:/^https:\/\//.test(a.url||'')?short(a.url,2000):'',review_required:true})):[],sourceLab:!!u.laboratory,laboratoryId:u.laboratoryId||(trusted&&b.centerTicket?short(b.laboratoryId,160):''),synthetic:!!b.synthetic};
 const providerSent=trusted&&direction==='outbound'&&sourceKey.startsWith('ops-email:')&&b.delivery_status==='sent'&&b.message_id;
 q.push(db().prepare('INSERT INTO ops_communications(id,request_id,source_key,direction,channel,sender,recipient,body,metadata,created_by,created_at,delivery_status,message_id) VALUES(?,CASE WHEN (SELECT json_extract(routing,\'$.writeToken\') FROM ops_items WHERE id=?)=? THEN ? ELSE NULL END,?,?,?,?,?,?,?,?,?,?,?)').bind(comm,id,comm,id,sourceKey,direction,channel,short(b.sender||b.email||u.name,240),short(b.recipient,240),body,JSON.stringify(metadata),u.email,(!providerSent&&direction==='inbound'&&typeof b.sourceAt==='string'&&b.sourceAt.length>10&&Number.isFinite(Date.parse(b.sourceAt)))?new Date(b.sourceAt).toISOString():stamp,providerSent?'sent':'received',providerSent?short(b.message_id,240):''),await event(id,u,providerSent?'dispatch-reply-sent':'dispatch-received',{communication:comm,sourceKey,family:m.family,synthetic:!!b.synthetic}));
 const informational=b.informational===true&&!!(old||refs.orderId)||!!old&&!!match&&old.match_key===match&&!b.requestId&&!['closed','done'].includes(old.request_state);if(!providerSent&&(!informational||!old&&!refs.orderId))q.push(...await taskStatements(id,{...m,trigger:sourceKey,dispatchFamily:c.family,roles:m.unifiedIntake?m.roles:old?(c.family==='A18'&&!b.family?[m.ownerRole]:c.roles):m.roles},u,title,body,due,priority));
 try{await db().batch(q)}catch(e){const duplicate=await previousSubmission();if(duplicate)return duplicate;if(/constraint|NOT NULL/i.test(String(e)))throw new WorkflowError('تعارض هم‌زمان؛ دوباره ثبت کنید.',409);throw e;}
 return {ok:true,id,communication_id:comm,replayed:!!old,family:m.family,owner_role:m.ownerRole,state,informational};
}
async function authorized(u:any,id:string){const r=await db().prepare('SELECT * FROM ops_items WHERE id=?').bind(id).first<any>();must(r&&mayReadRequest(u,r),'درخواست پیدا نشد یا دسترسی ندارید.',404);return r;}
export async function operationsGmailKeys(u:any,id:string){
 const request=await authorized(u,id);
 must(!u.laboratory&&mayReadRequestSource(u,request),'پیام در دسترس نیست.',404);
 if(request.direction!=='inbound'||(request.channel!=='gmail'&&request.source_type!=='gmail'))return [];
 const rows=(await db().prepare(`SELECT source_key,created_by,metadata FROM ops_communications
  WHERE request_id=? AND direction='inbound' AND channel='gmail' ORDER BY created_at,id`).bind(id).all<any>()).results;
 return [...new Set([request.source_key,...rows.filter(row=>ticketCommunicationVisible(u,row)).map(row=>row.source_key)])];
}
export async function operationsEmailReplyAccess(u:any,id:string){
 const request=await authorized(u,id),routing=requestRouting(request);
 must(mayReplyToCommunication(u,request),'دسترسی پاسخ‌گویی به این گفت‌وگو وجود ندارد.',403);
 return {request,routing};
}
export async function authorizeOperationsEmailReply(u:any,id:string,to:string[],gmailRecipient?:string){
 const {request}=await operationsEmailReplyAccess(u,id);
 const mode=operationsReplyChannel(request);
 must(mode&&mode!=='portal','پاسخ این تیکت در کارتابل پژوهشگر ثبت می‌شود.',409);
 const recipient=gmailRecipient??String(request.email||'').trim().toLowerCase();
 must(to.length===1&&(mode==='phone'||to[0]===recipient),'گیرنده با مخاطب ثبت‌شدهٔ پیام اصلی مطابقت ندارد.',400);
}
export async function deliveryAllowed(r:any,force=false){const m=requestRouting(r);if(!force&&m?.family!=='A09')return {ok:true,reasons:[]};const financial=(await operationPayments([r.id])).get(r.id);const science=(await db().prepare('SELECT * FROM science_cases WHERE source_operation_id=?').bind(r.id).all()).results as any[];if(m.orderId){const linked=(await db().prepare("SELECT c.* FROM science_cases c JOIN workflow_order_links l ON l.target_type='science_case' AND l.target_id=c.id WHERE l.order_id=? AND l.retired_at=''").bind(m.orderId).all()).results;for(const c of linked)if(!science.some(x=>x.id===c.id))science.push(c);}
 const c=science.length===1?{...science[0],payload:JSON.parse(science[0].payload)}:null,ctx=c?await scienceContext(c):null,valid=ctx?.approval_current;const document=financial?await db().prepare('SELECT id,kind,status,version,revision FROM finance_documents WHERE id=?').bind(financial.document_id).first<any>():null;const reasons=[];if(!financial||financial.balance_rial!==0||document?.kind!=='invoice'||document?.status!=='issued')reasons.push('تسویه مالی معتبر فاکتور صادرشده همین ارتباط موجود نیست.');if(!valid)reasons.push('تأیید علمی معتبر نسخه جاری موجود نیست.');return {ok:reasons.length===0,reasons,release:valid&&document&&financial?{case_id:c.id,case_version:c.version,case_revision:c.revision,report_id:ctx.report.id,report_version:ctx.report.target_version,report_title:ctx.report.payload.title,report_file_id:ctx.report.payload.file_id||'',report_url:ctx.report.payload.url||'',approval_id:ctx.approval.id,document_id:document.id,document_version:document.version,document_revision:document.revision,total_rial:financial.total_rial,jobs:ctx.jobs.map(j=>({id:j.id,revision:j.revision}))}:null};}
export async function approvedDelivery(u:any,id:string){const r=await authorized(u,id);must(!u.laboratory&&requestRouting(r)?.family==='A09'&&(u.manager||actorRole(u)===requestRouting(r)?.ownerRole),'دسترسی به گزارش قابل تحویل ندارید.',403);const gate=await deliveryAllowed(r);must(gate.ok&&gate.release,gate.reasons.join(' '),409);return {request:r,...gate};}
async function deliveryPresentation(u:any,r:any){const gate=await deliveryAllowed(r);return {ok:gate.ok,reasons:gate.reasons,report:gate.release&&gate.ok&&(u.manager||actorRole(u)===requestRouting(r)?.ownerRole)?{title:gate.release.report_title,version:gate.release.report_version,url:gate.release.report_file_id?'/api/science/files?delivery_request='+encodeURIComponent(r.id):gate.release.report_url}:null};}

export async function dispatchWrite(u:any,b:any,provider?:{from:string;mailbox?:string;thread?:string;files?:string[]}){const action=String(b.action);if(!['dispatch_reply','dispatch_portal_reply'].includes(action))allowActor(u);if(action==='dispatch_create')return dispatchCreate(u,b);if(action==='dispatch_policy'){must(u.manager&&u.email===OWNER,'فقط مالک مجاز است.',403);must(Number.isInteger(b.escalate_days)&&b.escalate_days>=1&&b.escalate_days<=365,'مهلت هشدار مدیریتی معتبر نیست.');await db().batch([db().prepare("INSERT INTO staff_auth_settings(id,value) VALUES('ops_followup_policy',?) ON CONFLICT(id) DO UPDATE SET value=excluded.value").bind(JSON.stringify({escalate_days:b.escalate_days})),await event('dispatch-policy',u,'dispatch-policy',b)]);return {ok:true};}
 const r=await authorized(u,short(b.id,160)),m=requestRouting(r)||{},role=actorRole(u);
 if(!['dispatch_reply','dispatch_portal_reply'].includes(action))must(m.ownerRole,'این درخواست هنوز مسیریابی نشده است.',409);
 if(action==='dispatch_review_source'){
  must(u.manager&&u.email===OWNER||role==='it_security_manager'||role==='executive_director'&&m.ownerRole===role,'بررسی منبع با مسئول مجاز است.',403);must(short(b.reason,2000),'نتیجه بررسی و قرنطینه منبع را ثبت کنید.');
  await db().batch([db().prepare('UPDATE ops_items SET routing=?,revision=revision+1,updated_at=? WHERE id=?').bind(JSON.stringify({...m,attachmentReview:false,quarantined:true,sourceReviewedBy:u.email}),now(),r.id),await event(r.id,u,'dispatch-source-reviewed',{reason:short(b.reason,2000),quarantined:true,files_executed:false})]);return {ok:true};
 }
 if(action==='dispatch_open_case'){
  must(u.manager&&u.email===OWNER,'تشکیل پرونده مرکزی با اختیار مدیریت موجود انجام می‌شود.',403);must(m.family==='A01'&&!m.orderId&&!m.matchReview&&b.confirm_identity===true,'ابتدا هویت محقق و نیاز واقعی به پرونده جدید تأیید شود.',409);must(r.client_name&&(r.email||r.phone)&&r.due,'نام، راه تماس و موعد برای پرونده مرکزی لازم است.',409);
  let researcher=m.researcherId;if(!researcher){const person=await writeWorkflow(u,{action:'researcher_save',create_key:'dispatch-person:'+r.id,name:r.client_name,phone:r.phone,email:r.email,organization:r.organization||''});researcher=person.id;}
  const p=await position(m.ownerRole),order=await writeWorkflow(u,{action:'order_save',create_key:'dispatch-order:'+r.id,researcher_id:researcher,title:r.title,current_position_id:p.id,scope_type:'institute',scope_id:'',next_action:'بررسی درخواست ثبت سفارش',follow_up_date:r.due,status:'awaiting_order_confirmation'});
  await writeWorkflow(u,{action:'order_link',order_id:order.id,revision:order.revision,target_type:'operation',target_id:r.id,reason:'اتصال درخواست پذیرش تأییدشده به پرونده مرکزی'});
  await db().batch([db().prepare('UPDATE ops_items SET routing=?,updated_at=?,revision=revision+1 WHERE id=?').bind(JSON.stringify({...m,orderId:order.id,researcherId:researcher}),now(),r.id),await event(r.id,u,'dispatch-case-linked',{order_id:order.id,researcher_id:researcher})]);return {ok:true,id:r.id,order_id:order.id};
 }
 if(action==='dispatch_portal_reply'){
  await operationsEmailReplyAccess(u,r.id);
  must(operationsReplyChannel(r)==='portal','این درخواست به کارتابل پژوهشگر متصل نیست.',409);
  const accountId=JSON.parse(r.source_labels).researcher_account_id;
  const text=String(b.body??'').trim(),key=String(b.key||'');
  must(text&&text.length<=12000&&/^[a-f0-9-]{36}$/i.test(key),'متن یا شناسه پاسخ معتبر نیست.');
  must(await db().prepare('SELECT id FROM researcher_accounts WHERE id=?').bind(accountId).first(),'حساب پژوهشگر پیدا نشد.',409);
  const messageId='portal:'+await digest(r.id+':'+u.email+':'+key);
  const communication=uid();
  const [written]=await db().batch([db().prepare(`INSERT INTO ops_communications
   (id,request_id,source_key,direction,channel,sender,recipient,body,metadata,delivery_status,message_id,created_by,created_at)
   VALUES(?,?,?,'outbound','website',?,?,?,?, 'sent',?,?,?) ON CONFLICT(source_key) DO NOTHING`)
   .bind(communication,r.id,messageId,u.email,'researcher:'+accountId,text,JSON.stringify({portal_account_id:accountId}),messageId,u.email,now()),
   await event(r.id,u,'dispatch-reply-sent',{id:communication,channel:'website'},true)]);
  if(!written.meta.changes){
   const prior=await db().prepare('SELECT body FROM ops_communications WHERE source_key=? AND request_id=?').bind(messageId,r.id).first<{body:string}>();
   must(prior?.body===text,'شناسه پاسخ قبلاً برای متن دیگری استفاده شده است.',409);
  }
  return {ok:true,delivery_status:'sent'};
 }
 if(action==='dispatch_reply'){
  must(mayReplyToCommunication(u,r),'دسترسی پاسخ‌گویی به این گفت‌وگو وجود ندارد.',403);
  must(communicationChannels.some(c=>c.id===(b.channel||r.channel)),'کانال پاسخ معتبر نیست.');
  const text=short(b.body,12000);must(text,'متن پاسخ لازم است.');
  const sent=b.delivery_status==='sent';
  let release:any=null;
  if(sent){
   must(b.message_id&&b.sent_at&&Number.isFinite(Date.parse(b.sent_at))&&Date.parse(b.sent_at)<=Date.now()&&b.sourceUrl&&/^https:\/\//.test(b.sourceUrl),'ارسال واقعی به شناسه پیام، زمان و سند کانال نیاز دارد.',409);
   // Manual attestation of an official report still records the approved report version.
   if(!provider&&(m.family==='A09'||b.delivered_to||b.delivered_by)){
    const gate=await deliveryAllowed(r,true);
    must(gate.ok,'تأییدهای مالی و علمی تحویل نتیجه کامل نیست.',409);
    must(short(b.recipient,240)&&short(b.delivered_to,180)&&short(b.delivered_by,180),'گیرنده، تحویل‌دهنده و تحویل‌گیرنده واقعی نتیجه لازم است.',409);
    release=gate.release||null;
   }
  }
  const id=uid(),stamp=now(),sendKey=sent?'sent:'+await digest((b.channel||r.channel)+':'+b.message_id):'reply:'+id;const prior=await db().prepare('SELECT request_id,body FROM ops_communications WHERE source_key=?').bind(sendKey).first<any>();if(prior){must(prior.request_id===r.id&&prior.body===text,'شناسه ارسال متعلق به پاسخ دیگری است.',409);return {ok:true,replayed:true,delivery_status:'sent'};}const releaseGuard=release?"EXISTS(SELECT 1 FROM science_cases WHERE id=? AND version=? AND revision=?) AND EXISTS(SELECT 1 FROM finance_documents d WHERE id=? AND version=? AND revision=? AND kind='invoice' AND status='issued' AND "+verifiedNetSQL('d.id')+"=?)"+release.jobs.map(()=>" AND EXISTS(SELECT 1 FROM laboratory_jobs WHERE id=? AND revision=?)").join(''):'1=1',releaseArgs=release?[release.case_id,release.case_version,release.case_revision,release.document_id,release.document_version,release.document_revision,release.total_rial,...release.jobs.flatMap((j:any)=>[j.id,j.revision])]:[];const written=await db().batch([db().prepare('INSERT INTO ops_communications(id,request_id,source_key,direction,channel,sender,recipient,body,metadata,delivery_status,message_id,created_by,created_at) SELECT ?,?,?,\'outbound\',?,?,?,?,?,?,?,?,? WHERE '+releaseGuard).bind(id,r.id,sendKey,short(b.channel||r.channel,30),provider?.from||u.email,short(b.recipient||r.email||r.phone,240),text,JSON.stringify({gmail_mailbox:provider?.mailbox,gmail_thread:provider?.thread,sent_files:provider?.files,sourceUrl:short(b.sourceUrl,2000),sent_at:short(b.sent_at,80),manual_attestation:sent&&!provider,release:release?{case_id:release.case_id,report_id:release.report_id,report_version:release.report_version,approval_id:release.approval_id,document_id:release.document_id,document_version:release.document_version,delivered_to:short(b.delivered_to,180),delivered_by:short(b.delivered_by,180)}:null,allowedRoles:sent?null:m.ownerRole?[m.ownerRole]:[],approved_for_laboratory:!!b.forLaboratory}),sent?'sent':'draft',sent?short(b.message_id,240):'',u.email,stamp,...releaseArgs),await event(r.id,u,sent?'dispatch-reply-sent':'dispatch-reply-draft',{id,synthetic:!!m.synthetic},true)]);must(written[0].meta.changes,'وصول، گزارش یا سفارش هم‌زمان تغییر کرده؛ مجوز تحویل را بازخوانی کنید.',409);return {ok:true,id,delivery_status:sent?'sent':'draft'};
 }
 must(!u.laboratory&&(u.manager||m.roles.includes(role)),'این اقدام برای سمت شما مجاز نیست.',403);
 if(action==='dispatch_route'){
  must(u.manager||role===m.ownerRole||role==='executive_director'&&m.ownerRole==='executive_director','تعیین مسیر با مسئول اصلی یا مدیریت است.',403);const family=requestFamilies.find(f=>f.id===b.family);must(family,'خانواده معتبر انتخاب شود.');const c=classifyCommunication({...b,title:r.title,sourceBody:r.source_body,family:family.id,partyKind:m.partyKind}),next={...m,ownerRole:c.role,roles:[...new Set([...m.roles,...c.roles])],family:c.family};const target=await position(c.role),q=[db().prepare("UPDATE ops_items SET routing=?,request_state=?,assignee=?,updated_at=?,revision=revision+1 WHERE id=? AND revision=?").bind(JSON.stringify(next),target.missing?'awaiting_assignment':'routed',target.member,now(),r.id,Number(b.revision)),await event(r.id,u,'dispatch-route',{from:m.ownerRole,to:c.role,reason:short(b.reason,2000)},true)];must(short(b.reason,2000),'دلیل تغییر مسیر لازم است.');await commitRequest(q);await db().batch(await taskStatements(r.id,next,u,r.title,r.source_body,r.due,r.priority));return {ok:true};
 }
 if(action==='dispatch_update'){must(u.manager||role===m.ownerRole,'وضعیت درخواست مادر فقط با مسئول اصلی یا مدیریت تغییر می‌کند.',403);
  must(requestStates[b.state]&&date(short(b.due??r.due,10)),'وضعیت یا موعد معتبر نیست.');const next=String(b.state);if(['ready','done','closed'].includes(next)){must(short(b.resolution,12000),'گزارش اقدام لازم است.');const pending=(await tasks(r.id)).filter(t=>t.status!=='done');must(!pending.length,'همه وظایف مرتبط باید از کارتابل تکمیل شوند.',409);const gate=await deliveryAllowed(r);must(gate.ok,gate.reasons.join(' '),409);}if(next==='closed'&&m.family==='A09'){const g=await deliveryAllowed(r);for(const j of g.release?.jobs||[]){const job=await db().prepare('SELECT * FROM laboratory_jobs WHERE id=?').bind(j.id).first<any>();must((await sampleContext(job)).closed,'نمونه‌های باقی‌مانده هنوز با مدرک تعیین تکلیف نشده‌اند.',409);}must(await db().prepare("SELECT id FROM ops_communications WHERE request_id=? AND delivery_status='sent' AND json_extract(metadata,'$.release.report_id')=? AND json_extract(metadata,'$.release.approval_id')=? LIMIT 1").bind(r.id,g.release?.report_id||'',g.release?.approval_id||'').first(),'تحویل مستند نسخه جاری گزارش موجود نیست.',409);}
if(next==='closed'&&m.partyKind==='customer')must(await db().prepare("SELECT id FROM ops_communications WHERE request_id=? AND direction='outbound' AND delivery_status='sent' AND message_id!=''").bind(r.id).first(),'ارسال پاسخ واقعی هنوز ثبت نشده است.',409);
  if(next==='reopened')must(u.manager||role===m.ownerRole,'بازگشایی با مسئول اصلی است.',403);
  const contact={clientName:b.clientName===undefined?r.client_name:short(b.clientName,160),phone:b.phone===undefined?r.phone:phoneKey(b.phone),email:b.email===undefined?r.email:short(b.email,240).toLowerCase(),organization:b.organization===undefined?r.organization:short(b.organization,200)};must(!contact.email||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email),'ایمیل معتبر نیست.');
  if(b.orderId&&b.orderId!==m.orderId){must(!m.orderId,'تغییر سفارش متصل نیازمند بررسی روابط مرکزی موجود است.',409);const refs=await attachReferences(u,{...contact,orderId:b.orderId,partyKind:m.partyKind});must(refs.orderId&&!refs.ambiguous,'انطباق سفارش قطعی نیست؛ برای بررسی مدیریت ثبت کنید.',409);m.orderId=refs.orderId;m.researcherId=refs.researcherId;}
  const assignee=b.assignee===undefined?r.assignee:String(b.assignee);if(assignee!==r.assignee)await validateManualAssignee(u,r,assignee);const stamp=now(),eid=uid(),due=short(b.due??r.due,10),resolution=short(b.resolution??r.resolution,12000),q:any[]=[db().prepare('UPDATE ops_items SET request_state=?,status=?,routing=?,due=?,resolution=?,assignee=?,priority=?,client_name=?,phone=?,email=?,organization=?,revision=revision+1,updated_at=? WHERE id=? AND revision=?').bind(next,legacyState(next),JSON.stringify(m),due,resolution,assignee,['normal','high','urgent'].includes(b.priority)?b.priority:r.priority,contact.clientName,contact.phone,contact.email,contact.organization,stamp,r.id,Number(b.revision)),db().prepare("INSERT INTO staff_events(id,record_id,actor,action,body,created_at) SELECT ?,?,?,'dispatch-state',?,? WHERE changes()=1").bind(eid,r.id,u.email,JSON.stringify({from:r.request_state,to:next,reason:resolution,fromAssignee:r.assignee,toAssignee:assignee,contact_updated:JSON.stringify(contact)!==JSON.stringify({clientName:r.client_name,phone:r.phone,email:r.email,organization:r.organization})}),stamp)];
  q.push(...manualTaskTransfer(r,assignee,eid,stamp));
  if(due!==r.due){q.push(db().prepare("UPDATE staff_records SET due=?,revision=revision+1,updated_at=? WHERE status!='done' AND due=? AND id IN (SELECT record_id FROM staff_work_details WHERE json_extract(details,'$.dispatchRequest')=?) AND EXISTS(SELECT 1 FROM staff_events WHERE id=?)").bind(due,stamp,r.due,r.id,eid),db().prepare("UPDATE staff_work_details SET details=json_set(details,'$.scheduledDate',?) WHERE json_extract(details,'$.dispatchRequest')=? AND json_extract(details,'$.scheduledDate')=? AND record_id IN (SELECT id FROM staff_records WHERE status!='done') AND EXISTS(SELECT 1 FROM staff_events WHERE id=?)").bind(due,r.id,r.due,eid));}
  await commitRequest(q);return {ok:true};
 }
 throw new WorkflowError('عملیات ارتباطات معتبر نیست.');
}
async function commitRequest(q:any[]){const result=await db().batch(q);must(result[0].meta.changes,'اطلاعات هم‌زمان تغییر کرده است؛ بازخوانی کنید.',409)}
export async function dispatchTaskChanged(id:string,u:any){if(!await dispatchReady())return;const w=await db().prepare('SELECT r.*,d.details FROM staff_records r JOIN staff_work_details d ON d.record_id=r.id WHERE r.id=?').bind(id).first<any>();if(!w)return;const detail=JSON.parse(w.details),request=detail.dispatchRequest;if(!request)return;const r=await db().prepare('SELECT * FROM ops_items WHERE id=?').bind(request).first<any>();if(!r)return;const m=requestRouting(r),all=await tasks(request),remaining=all.filter(t=>t.status!=='done');let state=remaining.length?'doing':'ready';const q:any[]=[];
 if(w.status==='done'&&(m.family==='A08'||detail.dispatchFamily==='A08')&&detail.assigneePosition==='research_specialist'&&!m.roles.includes('research_manager')){m.roles.push('research_manager');state='waiting_approval';q.push(...await taskStatements(r.id,{...m,roles:['research_manager']},u,'کنترل علمی — '+r.title,'بررسی علمی از مسیر موجود مشاوره علمی؛ تکمیل این وظیفه به معنی تأیید نهایی علمی نیست.',r.due,r.priority));}
 if(['closed','exception'].includes(r.request_state))state=r.request_state;
 q.push(db().prepare('UPDATE ops_items SET request_state=?,status=?,routing=?,updated_at=?,revision=revision+1 WHERE id=?').bind(state,legacyState(state),JSON.stringify(m),now(),request),await event(request,u,'dispatch-task-progress',{task:id,status:w.status,position:detail.assigneePosition}));const main=await position(m.ownerRole),eid='dispatch-progress:'+id+':'+w.revision;q.push(db().prepare("INSERT OR IGNORE INTO staff_events(id,record_id,actor,action,body,created_at) VALUES(?,?,?,'dispatch-progress-notice',?,?)").bind(eid,request,u.email,JSON.stringify({task:id,status:w.status}),now()),await notification(eid,id,main.member,'اقدام واحد مرتبط: '+(m.sensitive?'درخواست محرمانه '+r.id.slice(-8):r.title),eid,now()));await db().batch(q);
}
async function repairQueuedIntake(){
 const actor={email:OWNER,manager:true};
 const rows=(await db().prepare(`SELECT * FROM ops_items WHERE archived_at IS NULL AND direction='inbound'
  AND (request_state IN ('awaiting_assignment','triage','incomplete','') OR request_state='routed' AND status='open' AND json_extract(routing,'$.unifiedIntake') IS NOT NULL)
  AND (channel IN ('gmail','phone','website','manual','whatsapp','telegram','bale','rubika','instagram','linkedin') OR source_type IN ('gmail','incoming'))
  AND json_extract(routing,'$.aliasOf') IS NULL AND COALESCE(CAST(json_extract(routing,'$.crmRoutingChecked') AS TEXT),'')<>'4'
  ORDER BY created_at,id LIMIT 50`).all()).results as any[];
 for(const row of rows){
  const before=requestRouting(row)||{};
  if(before.manualTaskId||before.centerTicket||before.attachmentReview||['laboratory','contractor'].includes(before.partyKind)||before.jobId||row.assignee&&before.ownerRole&&await db().prepare("SELECT id FROM staff_events WHERE record_id=? AND action='ops-manual-assign' AND json_extract(body,'$.toAssignee')=? LIMIT 1").bind(row.id,row.assignee).first()){
   await db().prepare("UPDATE ops_items SET routing=json_set(COALESCE(NULLIF(routing,''),'{}'),'$.crmRoutingChecked',4) WHERE id=? AND revision=?").bind(row.id,row.revision).run();
   continue;
  }
  const explicit=row.source_key?.startsWith('intake:')||row.source_key?.startsWith('ticket:')||row.source_key?.startsWith('public-support:');
  const stored=before.unifiedIntake;
  const inferred=resolveStoredIntake(stored?.category||'',stored?.topic||'',row.title,row.subtype,explicit)
   ||classifyIntake(row.title,row.source_body,before.family||importedSubtypeFamily(row.subtype)||'A18',!!before.sensitive);
  const unchanged=stored?.category===inferred.category&&stored.topic===inferred.topic&&before.ownerRole===inferred.position;
  const hasProgress=!unchanged&&row.request_state==='routed'&&(await tasks(row.id)).some(task=>!['todo','archived'].includes(task.status));
  if(unchanged||hasProgress){
   await db().prepare("UPDATE ops_items SET routing=json_set(routing,'$.crmRoutingChecked',4) WHERE id=? AND revision=?").bind(row.id,row.revision).run();
   continue;
  }
  const target=await eligibleIntakePosition(await position(inferred.position,inferred),inferred);
  const oldRoles=Array.isArray(before.roles)?before.roles:[];
  const routing={...before,attachmentReview:false,crmRoutingChecked:4,partyKind:before.partyKind||'customer',family:before.family||'A01',
   ownerRole:inferred.position,roles:[inferred.position],dataRoles:[inferred.position],unifiedIntake:inferred,
   sensitive:!!before.sensitive||['service_finance','service_admin','service_it'].includes(inferred.category)};
  const state=target.missing?'awaiting_assignment':'routed';
  const labels=JSON.parse(row.source_labels||'{}');
  const write=await db().prepare(`UPDATE ops_items SET routing=?,source_labels=?,assignee=?,request_state=?,status=?,revision=revision+1,updated_at=?
   WHERE id=? AND revision=?`).bind(JSON.stringify(routing),JSON.stringify({...labels,intake_v:2,intake_group:inferred.group,
   intake_category:inferred.category,intake_topic:inferred.topic,intake_role:inferred.role}),target.member,state,legacyState(state),now(),row.id,row.revision).run();
  if(!write.meta.changes)continue;
  await db().batch([...await taskStatements(row.id,routing,actor,row.title,row.source_body,row.due,row.priority),
   ...oldRoles.filter((role:string)=>role!==inferred.position).map((role:string)=>db().prepare("UPDATE staff_records SET status='archived',updated_at=?,revision=revision+1 WHERE id=? AND status NOT IN ('done','archived')").bind(now(),'dispatch:'+row.id+':'+role)),
   await event(row.id,actor,'dispatch-auto-routed',{from:before.ownerRole||'',to:inferred.position,topic:inferred.topic})]);
 }
}
export async function reconcileDispatch(){if(!await dispatchReady())return;await repairQueuedIntake();const cache=new Map<string,any>();const get=async(code:string,classification?:{category:string})=>{const key=code+':'+(classification?.category||'');if(!cache.has(key))cache.set(key,await position(code,classification));return cache.get(key)};const rows=(await db().prepare("SELECT r.*,d.details FROM staff_records r JOIN staff_work_details d ON d.record_id=r.id WHERE r.status NOT IN ('done','archived') AND json_extract(d.details,'$.dispatchRequest') IS NOT NULL ORDER BY r.updated_at LIMIT 100").all()).results as any[];for(const t of rows){const d=JSON.parse(t.details);if(d.manualAssignment===true&&await validRecordedManualAssignment(d.dispatchRequest,d.assigneePosition,t.assignee))continue;const rawP=await get(d.assigneePosition,d.unifiedIntake),p=await eligibleIntakePosition(rawP,d.unifiedIntake);if(t.assignee===p.member&&d.assignmentRevision===p.revision&&d.missingAssignment===p.missing)continue;const id='dispatch-reassign:'+t.id+':'+p.revision+':'+p.member;await db().batch([db().prepare("UPDATE ops_items SET assignee=?,request_state=CASE WHEN request_state='awaiting_assignment' AND ?=0 THEN 'routed' WHEN request_state NOT IN ('closed','done') AND ?=1 THEN 'awaiting_assignment' ELSE request_state END,revision=revision+1,updated_at=? WHERE id=? AND json_extract(routing,'$.ownerRole')=?").bind(p.member,p.missing?1:0,d.unifiedIntake&&p.missing?1:0,now(),d.dispatchRequest,d.assigneePosition),db().prepare('UPDATE staff_records SET assignee=?,revision=revision+1,updated_at=? WHERE id=? AND revision=?').bind(p.member,now(),t.id,t.revision),db().prepare('UPDATE staff_work_details SET details=? WHERE record_id=?').bind(JSON.stringify({...d,manualAssignment:false,assignmentRevision:p.revision,missingAssignment:p.missing}),t.id),await event(d.dispatchRequest,{email:OWNER},'dispatch-assignment-changed',{task:t.id,from:t.assignee,to:p.member,position:d.assigneePosition}),db().prepare("INSERT OR IGNORE INTO staff_events(id,record_id,actor,action,body,created_at) VALUES(?,?,?,'dispatch-reassignment-notice',?,?)").bind(id,t.id,OWNER,'تغییر انتصاب سمت، با حفظ تاریخچه',now()),...(p.member?[await notification(id,t.id,p.member,'مسئولیت سمت به شما منتقل شد: '+t.title,id,now())]:[])]);}}
export async function sweepDispatch(){if(!await dispatchReady())return;const cache=new Map<string,any>();const get=async(code:string,classification?:{category:string})=>{const key=code+':'+(classification?.category||'');if(!cache.has(key))cache.set(key,await position(code,classification));return cache.get(key)};const policy=await db().prepare("SELECT value FROM staff_auth_settings WHERE id='ops_followup_policy'").first<any>();const days=policy?Number(JSON.parse(policy.value).escalate_days):null;const rows=(await db().prepare("SELECT * FROM ops_items WHERE archived_at IS NULL AND request_state NOT IN ('','closed','done') AND due!='' AND due<? ORDER BY due LIMIT 100").bind(today()).all()).results as any[];for(const r of rows){const m=requestRouting(r),rawP=await eligibleIntakePosition(await get(m.ownerRole,m.unifiedIntake),m.unifiedIntake),p=m.unifiedIntake&&rawP.missing?{...rawP,member:OWNER}:rawP,eid='dispatch-overdue:'+r.id+':'+r.due;const q:any[]=[db().prepare("INSERT OR IGNORE INTO staff_events(id,record_id,actor,action,body,created_at) VALUES(?,?,?,'dispatch-overdue',?,?)").bind(eid,r.id,OWNER,JSON.stringify({due:r.due}),now()),await notification(eid,'dispatch:'+r.id+':'+m.ownerRole,p.member,'موعد درخواست گذشته است: '+r.title,eid,now())];if(days&&Date.parse(today())-Date.parse(r.due)>=days*86400000){const supervisor=orgRoleCatalog.find(x=>x.role_key===m.ownerRole)?.reports_to||'management',target=await get(supervisor);q.push(await notification(eid+':supervisor','dispatch:'+r.id+':'+m.ownerRole,target.member,'تأخیر ارجاع‌شده به مسئول بالادستی',eid,now()));}await db().batch(q);}}
// Ordinary GETs must never run potentially slow reconciliation jobs; scheduled/admin flows invoke them separately.
export async function readDispatch(u:any,p:URLSearchParams,housekeeping=false):Promise<any>{allowActor(u);must(await dispatchReady(),'Migration ارتباطات هنوز اعمال نشده است.',503);if(housekeeping){
 // Reading Dispatch must not depend on background ingestion, task reconciliation
 // or overdue sweep succeeding. Keep each job independent so a failing
 // integration cannot turn a readable page into a 500 error.
 const jobs=[
  ['laboratory-ingestion',drainLabCommunications],
  ['intake-ingestion',drainUnroutedOperations],
  ['task-reconciliation',reconcileDispatch],
  ['overdue-sweep',sweepDispatch]
 ] as const;
 for(const [job,run] of jobs){
  try{await run()}catch(e:any){console.error('Dispatch housekeeping failed:',job,e?.code||e?.message||'unknown');}
 }
}const id=p.get('id');if(id){const r=await authorized(u,id),m=requestRouting(r),all=await tasks(id);const communications=(await db().prepare('SELECT * FROM ops_communications WHERE request_id=? ORDER BY created_at,id').bind(id).all()).results as any[];const ordinary=communications.filter(c=>{const meta=JSON.parse(c.metadata);return u.manager||c.created_by===u.email||!meta.allowedRoles||meta.allowedRoles.includes(actorRole(u))});const visibleComms=u.laboratory?communications.filter(c=>{const meta=JSON.parse(c.metadata);return meta.laboratoryId===u.laboratoryId||meta.approved_for_laboratory&&c.delivery_status==='sent'}):mayReadRequestSource(u,r)?ordinary:[];
 const events=(await db().prepare('SELECT * FROM staff_events WHERE record_id=? ORDER BY created_at,id LIMIT 300').bind(id).all()).results;return {request:u.laboratory?{id:r.id,title:m.sourceLab?r.title:'پیگیری سفارش آزمایشگاه',request_state:r.request_state,due:r.due,revision:r.revision}:redactRequest(u,r),routing:u.laboratory?{family:m.family,ownerRole:m.ownerRole}:m,communications:visibleComms.map(c=>u.laboratory?{id:c.id,body:c.body,direction:c.direction,created_at:c.created_at,delivery_status:c.delivery_status}:c),tasks:u.laboratory?[]:all.map(t=>({id:t.id,status:t.status,assignee:t.assignee,position:JSON.parse(t.details).assigneePosition,revision:t.revision,title:t.title})),events:u.laboratory?[]:mayReadRequestSource(u,r)?events.filter((e:any)=>ticketNoteVisible(u,e)):events.filter((e:any)=>ticketNoteVisible(u,e)).map((e:any)=>({...e,body:'{}'})),delivery:u.laboratory?null:await deliveryPresentation(u,r)};}
 const items=[],cursor=Math.max(0,Number(p.get('cursor'))||0);let offset=cursor;while(items.length<50){const rows=(await db().prepare("SELECT ops_items.*, CASE WHEN "+answeredReplySQL+" THEN 1 ELSE 0 END AS reply_answered FROM ops_items WHERE archived_at IS NULL AND request_state!='' ORDER BY updated_at DESC,id LIMIT 100 OFFSET ?").bind(offset).all()).results as any[];if(!rows.length)break;for(const r of rows){offset++;if(!mayReadRequest(u,r))continue;const m=requestRouting(r);if(p.get('family')&&m.family!==p.get('family')||p.get('state')&&r.request_state!==p.get('state')||p.get('q')&&!(r.title+' '+r.reference+' '+r.client_name).includes(p.get('q')!))continue;items.push(u.laboratory?{id:r.id,title:r.title,request_state:r.request_state,due:r.due}:{...redactRequest(u,r),reply_answered:mayReadRequestSource(u,r)?r.reply_answered:undefined});if(items.length===50)break;}if(rows.length<100)break;}
 return {user:u,items,next_cursor:items.length===50?offset:null,families:requestFamilies,states:requestStates,channels:communicationChannels.map(c=>({...c,automatic:false,note:'ثبت دستی؛ اتصال خودکار تنها از مسیر منبع مجاز موجود'})),policy:(await db().prepare("SELECT value FROM staff_auth_settings WHERE id='ops_followup_policy'").first<any>())?.value||null};
}
export async function routeExistingOperation(id:string,actor:any){if(!await dispatchReady())return;const r=await db().prepare('SELECT * FROM ops_items WHERE id=?').bind(id).first<any>();if(!r||r.archived_at)return;if(requestRouting(r)?.manualTaskId)return {ok:true,id:r.id,manual:true};return dispatchCreate(actor,{...r,sourceBody:r.source_body,clientName:r.client_name,sourceKey:'legacy-route:'+r.source_key,sourceUrl:r.source_url,callDate:r.call_date,sourceAt:r.source_at,noContentMatch:r.source_type==='gmail',autoRoute:true,family:importedSubtypeFamily(r.subtype),partyKind:r.category==='internal'?'employee':'customer'},true,id)}
// Existing laboratory records are the durable ingestion queue; failures never delete the source record.
export async function routeLabCommunication(u:any,j:any,recordId:string,kind:string,payload:any){if(!await dispatchReady()||!['message','result','statement'].includes(kind))return;const prefix=kind==='result'?'ارسال نتیجه آزمایشگاه':kind==='statement'?'درخواست پرداخت آزمایشگاه':payload.topic==='science'?'سؤال علمی آزمایشگاه':'پیگیری اجرای آزمایشگاه';const existing=await db().prepare("SELECT id FROM ops_items WHERE json_extract(routing,'$.jobId')=? AND status!='closed' AND (?!='result' OR json_extract(routing,'$.family')='A08') ORDER BY created_at LIMIT 1").bind(j.id,kind).first<any>();return dispatchCreate(u,{title:prefix+' — '+j.work_code,sourceBody:payload.body||payload.description||payload.title||prefix,sourceKey:'lab-record:'+recordId,channel:'manual',direction:u.laboratory?'inbound':'outbound',partyKind:'laboratory',jobId:j.id,laboratoryId:j.laboratory_id,reference:j.reference,sourceUrl:payload.url||'',due:j.due,requestId:existing?.id},true);}
export async function drainLabCommunications(){if(!await dispatchReady())return;const rows=(await db().prepare("SELECT r.*,j.id linked_job,j.work_code,j.reference,j.due,j.laboratory_id FROM laboratory_records r JOIN laboratory_jobs j ON j.id=r.job_id WHERE r.created_at>=COALESCE((SELECT value FROM staff_auth_settings WHERE id='dispatch_activation_at'),'9999') AND r.kind IN ('message','result','statement') AND NOT EXISTS(SELECT 1 FROM ops_communications c WHERE c.source_key='lab-record:'||r.id) ORDER BY r.created_at LIMIT 30").all()).results as any[];for(const r of rows){const user=await workflowMember(r.created_by);if(!user)continue;try{await routeLabCommunication({...user,laboratory:!!user.laboratory,laboratoryId:r.laboratory_id}, {...r,id:r.job_id},r.id,r.kind,JSON.parse(r.payload))}catch{console.error('Laboratory communication pending routing; source retained')}}}

export async function drainUnroutedOperations(){if(!await dispatchReady())return;const rows=(await db().prepare("SELECT id FROM ops_items WHERE archived_at IS NULL AND created_at>=COALESCE((SELECT value FROM staff_auth_settings WHERE id='dispatch_activation_at'),'9999') AND json_extract(routing,'$.ownerRole') IS NULL AND json_extract(routing,'$.aliasOf') IS NULL AND (source_key LIKE 'gmail:synapticsite:%' OR source_key LIKE 'calls:incoming:%') ORDER BY created_at LIMIT 30").all()).results as any[];for(const r of rows)try{await routeExistingOperation(r.id,{email:OWNER,manager:true,name:'منبع ورودی مجاز'})}catch{console.error('Source operation retained pending routing')}}

function importedSubtypeFamily(subtype:string){const map:Record<string,string>={'ثبت سفارش':'A01','مشاوره پیش از سفارش':'A02','درخواست اصلاح فاکتور':'A03','فاکتورهای ارسال‌شده':'A03','پیش‌نویس فاکتور — ارسال‌نشده':'A03','اعلام واریز یا فیش — منتظر تأیید بانک':'A04','واریزی‌های مشتریان':'A04','صورتحساب و مانده پرداخت':'A04','مغایرت پرداخت و پیگیری مانده':'A04','تحویل نمونه':'A05','اجرای پروژه و پیگیری آزمایشگاه‌ها':'A07','نتایج ارسال‌شده':'A09','مشاوره و رفع اشکال نتایج':'A10','درخواست رفع اشکال و اطلاعات تکمیلی':'A10','لغو سفارش و استرداد وجه':'A12'};return map[subtype]||undefined}
