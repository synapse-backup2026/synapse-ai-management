import type {workspaceUser} from './workspace-user';
import {db} from './staff-server';
import {canUseOps,canSeeOps,operationsScope} from './ops-policy';
import {mayReadRequestSource,requestRouting} from './dispatch-policy';
import {dispatchReady} from './dispatch-engine';
import {organizationReady} from './org-access';
import {filterCategorySQL,filterTopicSQL} from './operations-filter-classification';
import {canScience,canReadScience,canOpenScientificCenter} from './science-policy';
import {intakeResponsibleRoles,responsibilityLabel} from './unified-intake-taxonomy';
import {attachScientificCases,scienceGroups,type ScientificRow,type ScienceSource} from './scientific-center-policy';
import {isGmailReception} from './intake-policy';

type Staff = Awaited<ReturnType<typeof workspaceUser>>;
type ConsultationRecord = {
 id:string; title:string; client_name:string; reference:string; assignee:string;
 status:string; priority:string; due:string; created_at:string; updated_at:string;
 category:string; science_category:string; science_topic:string|null; is_ticket:number;
 channel:string; source_type:string; source_key:string;
 source_labels:string; source_body:string;
};
type StudyRecord = {
 id:string; number:string; payload:string; source_operation_id:string;
 created_at:string; updated_at:string; status:string;
};

async function readConsultationOperations(user:Staff):Promise<ScientificRow[]> {
 if(!canUseOps(user))return [];
 const [ready,organization]=await Promise.all([dispatchReady(),organizationReady()]);
 const scope=operationsScope(user,ready);
 const categories=scienceGroups.map(group=>group.id);
 const structuredOrder="json_extract(source_labels,'$.website_form')='research_order' AND json_extract(source_labels,'$.scientific_order') IS NOT NULL";
 const explicitConsultation=ready?"json_extract(routing,'$.unifiedIntake.group')='consultation'":"1=0";
 const records=(await db().prepare(
  'SELECT id,title,client_name,reference,assignee,status,priority,due,created_at,updated_at,created_by,'+
  'archived_at,category,subtype,channel,source_type,source_key,manager_only,is_ticket,source_labels'+
  (ready?',routing':'')+(organization?',access_scope':'')+','+filterCategorySQL+' AS science_category,'+filterTopicSQL+' AS science_topic'+
  ' FROM ops_items WHERE ('+scope.sql+') AND ('+filterCategorySQL+' IN ('+categories.map(()=>'?').join(',')+') OR ('+structuredOrder+') OR ('+explicitConsultation+') OR ('+filterCategorySQL+"='service_results'))"
 ).bind(...scope.args,...categories).all<ConsultationRecord>()).results;
 return records.filter(row=>canSeeOps(user,row)&&mayReadRequestSource(user,row)).map(row=>{
  const routing=requestRouting(row);
  let labels:{website_form?:string}={};
  try {labels=JSON.parse(row.source_labels||'{}')||{}}catch{}
  const gmail=isGmailReception(row);
  const sources:ScienceSource[]=[!gmail&&labels.website_form!=='research_order'&&Number(row.is_ticket)===1?'ticket':'request'];
  if(routing?.family==='A03')sources.push('order');
  if(['A05','A06'].includes(routing?.family))sources.push('sample');
  if(routing?.jobId)sources.push('lab');
  if(row.category==='results')sources.push('results');
  return {
   id:row.id,title:row.title,client:row.client_name,reference:row.reference,
   category:row.science_category,topic:row.science_topic||'',assignee:row.assignee,
   role:responsibilityLabel(routing?.ownerRole||'')||intakeResponsibleRoles.find(role=>role.id===routing?.unifiedIntake?.role)?.label||'',
   status:row.status,priority:row.priority,due:row.due,created:row.created_at,updated:row.updated_at,sources,
   ticketUrl:'/operations?'+new URLSearchParams({id:row.id,...(gmail?{channel:'gmail'}:sources.includes('ticket')?{view:'tickets'}:{})}),
  };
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

export async function readScientificCenter(user:Staff) {
 if(!canOpenScientificCenter(user))throw new Error('دسترسی به مدیریت امور علمی مجاز نیست.');
 const [operations,cases]=await Promise.all([readConsultationOperations(user),readStudyCases(user)]);
 return attachScientificCases(operations,cases);
}
