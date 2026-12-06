import {type WebsiteFormId} from './ticket-sources-mapping';
import {dispatchCreate} from './dispatch-engine';
import {digest} from './staff-auth';
import {db} from './staff-server';
import {type TicketEntry,ticketMetadata} from './ticket-support-policy';
import {normalizeIranPhone} from './unified-intake-routing';

export async function submitSupportTicket(user:{email:string;manager?:boolean;name?:string},entry:TicketEntry,fromPublic=false,form?:WebsiteFormId,researcher?:{customTopic:string;forAnotherResearcher?:boolean},accountId?:string,scientificOrder?:string,caseProjectId?:string){
 const labels={...(caseProjectId?{case_project_id:caseProjectId}:{}),...(scientificOrder?{scientific_order:scientificOrder}:{}),...(accountId?{researcher_account_id:accountId}:{}),...ticketMetadata(entry),...(fromPublic?{ticket_public:1}:{}),...(researcher?{ticket_researcher_form:1}:{})};
 const dispatchEntry={
  websiteForm:form,sourceKey:(fromPublic?'public-support:':'ticket:')+entry.requestKey.toLowerCase(),
  noContentMatch:true,partyKind:'customer',direction:'inbound',
  channel:entry.source==='site'?'website':'manual',isTicket:true,ticketKind:'support',
  title:(researcher?.customTopic||(entry.source==='direct'?entry.title.trim():entry.topic)).slice(0,240),
  subtype:entry.topic,sourceBody:(researcher?.forAnotherResearcher?'درخواست برای پژوهشگر یا پروژهٔ دیگر\n\n':'')+entry.description.trim(),clientName:entry.clientName.trim(),
  phone:normalizeIranPhone(entry.phone),email:entry.email.trim(),reference:entry.reference.trim(),
  organization:entry.organization?.trim()||'',due:entry.due,unifiedCategory:entry.category,
  unifiedTopic:entry.topic,requestType:'unknown',clientKind:'unknown',intakeState:'unreviewed'
 };
 const fingerprint=await digest(JSON.stringify(caseProjectId?{...dispatchEntry,caseProjectId,accountId}:scientificOrder?{...dispatchEntry,scientificOrder,accountId}:researcher?{...dispatchEntry,researcher:true,...(accountId?{accountId}:{})}:dispatchEntry));
 const result=await dispatchCreate(user,dispatchEntry,fromPublic,'',{labels,fingerprint},caseProjectId);
 const receipt=researcher||scientificOrder?await db().prepare('SELECT number FROM researcher_ticket_receipts WHERE ticket_id=?').bind(result.id).first<{number:number}>():null;
 if(researcher&&!receipt)throw new Error('Missing researcher ticket receipt');
 return {
  ok:true,id:result.id,trackingCode:receipt?String(Number(receipt.number)+100000):result.id,replayed:result.replayed,
  source:labels.ticket_source,category:labels.ticket_category,topic:labels.ticket_topic,requires_attachment_review:true
 };
}
