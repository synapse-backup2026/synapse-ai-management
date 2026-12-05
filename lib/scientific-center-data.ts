import {answeredReplySQL} from './operations-reply-status';
import {ticketSourceLabel} from './ticket-sources-mapping';
import {communicationChannels} from './communication-policy';
import type {workspaceUser} from './workspace-user';
import {db} from './staff-server';
import {canUseOps,canSeeOps,operationsScope} from './ops-policy';
import {mayReadRequestSource,requestRouting} from './dispatch-policy';
import {dispatchReady} from './dispatch-engine';
import {organizationReady} from './org-access';
import {filterCategorySQL,filterTopicSQL} from './operations-filter-classification';
import {canScience,canReadScience,canOpenScientificCenter} from './science-policy';
import {intakeResponsibleRoles,responsibilityLabel} from './unified-intake-taxonomy';
import {attachScientificCases,ticketDeskForCategory,ticketDeskGroups,type TicketDesk,type ScientificRow,type ScienceSource} from './scientific-center-policy';
import {resolveStoredIntake} from './unified-intake-routing';
import {isGmailReception,ticketSQL} from './intake-policy';

type Staff = Awaited<ReturnType<typeof workspaceUser>>;
type ConsultationRecord = {
 id:string; title:string; client_name:string; reference:string; assignee:string;
 status:string; priority:string; due:string; created_at:string; updated_at:string;
 category:string; science_category:string; science_topic:string|null; is_ticket:number;
 channel:string; source_type:string; source_key:string;
 subtype:string; source_labels:string; source_body:string; direction:string; source_at:string; phone:string; email:string; preview?:string; reply_answered?:number; is_message?:number;
};
type StudyRecord = {
 id:string; number:string; payload:string; source_operation_id:string;
 created_at:string; updated_at:string; status:string;
};

async function readDeskOperations(user:Staff,desk:TicketDesk,includeScientificWork:boolean):Promise<ScientificRow[]> {
 if(!canUseOps(user))return [];
 const [ready,organization]=await Promise.all([dispatchReady(),organizationReady()]);
 const scope=operationsScope(user,ready);
 const structuredOrder="json_extract(source_labels,'$.website_form')='research_order' AND json_extract(source_labels,'$.scientific_order') IS NOT NULL";
 const intake="("+ticketSQL+" OR direction='inbound' AND channel='phone' OR json_extract(source_labels,'$.intake_category') IS NOT NULL)";
 const scienceCategories=ticketDeskGroups.science.flatMap(group=>group.categories);
 const scientificWork=includeScientificWork
  ? ' OR '+filterCategorySQL+' IN ('+scienceCategories.map(()=>'?').join(',')+') OR ('+structuredOrder+')'
  : '';
 const records=(await db().prepare(
  'SELECT id,title,client_name,reference,assignee,status,priority,due,created_at,updated_at,created_by,'+
  'archived_at,category,subtype,channel,source_type,source_key,manager_only,is_ticket,source_labels,direction,source_at,phone,email,'+ticketSQL+' AS is_message,substr(source_body,1,200) AS preview'+
  (ready?',routing, CASE WHEN '+answeredReplySQL+' THEN 1 ELSE 0 END AS reply_answered':'')+(organization?',access_scope':'')+','+filterCategorySQL+' AS science_category,'+filterTopicSQL+' AS science_topic'+
  ' FROM ops_items WHERE ('+scope.sql+') AND ('+intake+scientificWork+')'
 ).bind(...scope.args,...(includeScientificWork?scienceCategories:[])).all<ConsultationRecord>()).results;
 return records.filter(row=>canSeeOps(user,row)&&mayReadRequestSource(user,row)).flatMap(row=>{
  const routing=requestRouting(row);
  let labels:{website_form?:string;researcher_account_id?:string;ticket_researcher_form?:string|number;ticket_source?:string;scientific_order?:string}={};
  try {labels=JSON.parse(row.source_labels||'{}')||{}}catch{}
  const explicit=!!labels.ticket_source||row.source_key?.startsWith('intake:');
  const resolved=resolveStoredIntake(row.science_category||'',row.science_topic||'',row.title,row.subtype,explicit);
  const scientificOrder=labels.website_form==='research_order';
  const displayDesk=scientificOrder&&labels.scientific_order?'science':ticketDeskForCategory(resolved?.category||'');
  if(displayDesk!==desk||scientificOrder&&!includeScientificWork)return [];
  const gmail=isGmailReception(row);
  const sources:ScienceSource[]=[!gmail&&labels.website_form!=='research_order'&&Number(row.is_message)===1?'ticket':'request'];
  const researcherTicket=!gmail&&row.direction==='inbound'&&row.channel==='website'&&Number(row.is_ticket)===1
   &&labels.researcher_account_id!=null&&String(labels.ticket_researcher_form)==='1'&&labels.ticket_source==='site';
  if(routing?.family==='A03')sources.push('order');
  if(['A05','A06'].includes(routing?.family))sources.push('sample');
  if(routing?.jobId)sources.push('lab');
  if(row.category==='results')sources.push('results');
  return [{
   id:row.id,title:row.title,client:row.client_name,reference:row.reference,
   phone:row.phone,email:row.email,category:resolved?.category||'',topic:resolved?.topic||row.science_topic||'',assignee:row.assignee,
   role:responsibilityLabel(routing?.ownerRole||'')||intakeResponsibleRoles.find(role=>role.id===routing?.unifiedIntake?.role)?.label||'',
   status:row.status,priority:row.priority,due:row.due,created:row.created_at,received:row.source_at||row.created_at,
   updated:row.updated_at,sources,preview:row.preview,answered:row.reply_answered===undefined?undefined:Boolean(Number(row.reply_answered)),
   requestSource:ticketSourceLabel({sourceLabels:labels,channel:row.channel,sourceType:row.source_type})||communicationChannels.find(c=>c.id===row.channel)?.name,
   requestChannel:researcherTicket?'portal':labels.ticket_source==='site'?'ticket':gmail?'gmail':row.channel,awaitingAssignment:!resolved||!row.assignee?.trim()||Boolean(routing?.acceptanceNeedsAssignment),
   ticketUrl:'/operations?'+new URLSearchParams({id:row.id,...(researcherTicket?{view:'tickets'}:gmail?{channel:'gmail',direction:row.direction}:{direction:row.direction})}),
  }];
 });
}

async function readStudyCases(user:Staff) {
 if(!canScience(user))return [];
 const {results}=await db().prepare('SELECT id,number,source_operation_id,payload,status,created_at,updated_at FROM science_cases').all<StudyRecord>();
 return results.flatMap(row=>{
  let details;
  try {details=JSON.parse(row.payload)}catch{return []}
  if(!details||!canReadScience(user,{...row,payload:details}))return [];
  const sources:ScienceSource[]=['request'];
  if(details.job_ids?.length)sources.push('lab','results');
  return [{
   id:row.id,title:details.title||row.number,client:details.client||'',reference:details.reference||row.number,
   category:'',topic:'',assignee:details.assignee||'',role:'',
   status:row.status,priority:'',due:details.due||'',created:row.created_at,updated:row.updated_at,sources,
   operationId:row.source_operation_id,caseUrl:'/work/science?'+new URLSearchParams({case:row.id}),
  }];
 });
}

export async function readScientificCreationSource(user:Staff, id:string) {
 if(!user?.manager||!canScience(user)||!id||id.length>180)return null;
 const operation=await db().prepare('SELECT * FROM ops_items WHERE id=?').bind(id).first<ConsultationRecord>();
 if(!operation||!canSeeOps(user,operation)||!mayReadRequestSource(user,operation)||
    (operation.category!=='results'&&requestRouting(operation)?.unifiedIntake?.group!=='consultation'))return null;
 const linked=await db().prepare('SELECT id FROM science_cases WHERE source_operation_id=?').bind(id).first<{id:string}>();
 return {id,caseId:linked?.id, title:operation.title,client:operation.client_name,reference:operation.reference,question:operation.source_body};
}

export async function readScientificCenter(user:Staff,desk:TicketDesk='science') {
 const scientificAccess=desk==='science'&&canOpenScientificCenter(user);
 if(!scientificAccess&&!canUseOps(user))throw new Error('دسترسی به مدیریت تیکت‌ها مجاز نیست.');
 const [operations,cases]=await Promise.all([
  readDeskOperations(user,desk,scientificAccess),
  scientificAccess?readStudyCases(user):Promise.resolve([]),
 ]);
 // Scientific requests and cases retain their existing workspace links.
 return attachScientificCases(operations,cases);
}
