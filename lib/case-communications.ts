import {canUseOps,canSeeOps,opsStatuses} from './ops-policy';
import {mayReadRequest,mayReadRequestSource,requestRouting,ticketCommunicationVisible} from './dispatch-policy';
import {dispatchCreate} from './dispatch-engine';
import {motherProject} from './laboratory-mother';
import {check} from './integration-store';
import {db} from './staff-server';
import {resultResearcherAccount} from './researcher-cases';
import {submitSupportTicket} from './ticket-support-submit';
import {validTicketEntry} from './ticket-support-policy';

export async function readCaseCommunications(user:any,id:string){
 const project=await motherProject(user,id);
 const mother=project.details.mother;
 const rows=(await db().prepare(`
  SELECT o.*, CAST(r.number+100000 AS TEXT) tracking_code
  FROM ops_items o LEFT JOIN researcher_ticket_receipts r ON r.ticket_id=o.id
  WHERE o.archived_at IS NULL AND (o.id IN (SELECT value FROM json_each(?))
   OR json_extract(o.routing,'$.laboratoryProjectId')=?
   OR json_extract(o.routing,'$.projectId')=?
   OR json_extract(o.routing,'$.centerTicket.project_id')=?
   OR json_extract(o.source_labels,'$.case_project_id')=?
   OR EXISTS (SELECT 1 FROM workflow_order_links l WHERE l.target_type='project'
    AND l.retired_at='' AND l.target_id=? AND l.order_id=json_extract(o.routing,'$.orderId')))
  ORDER BY o.updated_at DESC`).bind(JSON.stringify(mother.operation_ids||[]),id,id,id,id,id).all()).results as any[];
 const visible=rows.filter(row=>{
  if(!user.laboratory)return canSeeOps(user,row)&&mayReadRequestSource(user,row);
  const routing=requestRouting(row),ticket=routing?.centerTicket;
  return ticket?.project_id===id&&routing.laboratoryId===user.laboratoryId&&mayReadRequest(user,row);
 });
 const history=visible.length?(await db().prepare(`
  SELECT request_id,sender,recipient,direction,channel,created_at,created_by,metadata,delivery_status
  FROM ops_communications WHERE request_id IN (SELECT value FROM json_each(?))
  ORDER BY created_at DESC,rowid DESC`).bind(JSON.stringify(visible.map(row=>row.id))).all()).results as any[]:[];
 const latest=new Map<string,any>(),first=new Map<string,any>();
 for(const message of history){
  if(!ticketCommunicationVisible(user,message))continue;
  first.set(message.request_id,message);
  if(!latest.has(message.request_id)&&['outbound','internal'].includes(message.direction)&&!['draft','failed','pending'].includes(message.delivery_status))
   latest.set(message.request_id,message);
 }
 return {
  entries:visible.map(row=>{
   const routing=requestRouting(row),initial=first.get(row.id);
   const internal=!!routing?.centerTicket||row.direction==='internal';
   const kind=internal?'internal':row.is_ticket&&row.channel!=='phone'?'ticket':'followup';
   return {id:row.id,code:row.tracking_code||row.id.slice(-10),title:row.title,kind,center:!!routing?.centerTicket,
    channel:row.channel,routed:!!routing?.ownerRole,sender:initial?.sender||row.client_name||row.created_by,recipient:routing?.centerTicket?.target||row.assignee||initial?.recipient,
    last_reply:latest.get(row.id)?.created_at||'',date:row.updated_at,status:opsStatuses[row.status]||row.status};
  }),
  can_create:canUseOps(user)&&!mother.archived&&project.status!=='done',
  viewer:{email:user.email,username:user.username,organizationalUsername:user.organizationalUsername,manager:!!user.manager,laboratory:false,permissions:user.permissions,dataPermissions:user.dataPermissions},
 };
}

export async function writeCaseCommunication(user:any,body:any,origin:string){
 check(user&&!user.laboratory&&canUseOps(user),'ثبت ارتباط با کارمند پذیرش مجاز است.',403);
 const project=await motherProject(user,String(body.project_id||'')),mother=project.details.mother;
 check(!mother.archived&&project.status!=='done','پرونده فعال لازم است.',409);
 check(typeof body.key==='string'&&/^[a-f0-9-]{36}$/i.test(body.key),'شناسه ثبت معتبر لازم است.');
 const title=String(body.title||'').trim(),description=String(body.body||'').trim();
 check(title&&title.length<=240&&description&&description.length<=12000,'عنوان و شرح معتبر لازم است.');
 if(body.kind==='internal'){
  const {writeInternalTicket}=await import('./internal-tickets');
  return writeInternalTicket(user,{action:'create',kind:'مکاتبه داخلی',key:body.key,target:body.target,title,body:description,
   project_id:project.id,reference:mother.invoice_number||''},origin);
 }
 const customer=mother.customer||{};
 const contact={clientName:customer.name||'',email:customer.email||'',phone:customer.phone||'',reference:mother.invoice_number||'',organization:customer.organization||''};
 if(body.kind==='ticket'){
  const account=await resultResearcherAccount(project.id);
  const entry={...contact,source:'direct' as const,group:body.group,category:body.category,topic:body.topic,description,title,due:'',requestKey:body.key};
  check(validTicketEntry(entry,!!user.manager,true),'دسته، موضوع، ایمیل و شماره تماس معتبر لازم است.');
  return submitSupportTicket(user,entry,false,undefined,account?{customTopic:''}:undefined,account||undefined,undefined,project.id);
 }
 check(body.kind==='followup','نوع ارتباط معتبر نیست.');
 return dispatchCreate(user,{...contact,sourceKey:'case-call:'+project.id+':'+user.email+':'+body.key,title,sourceBody:description,
  direction:'inbound',channel:'phone',partyKind:'customer',noContentMatch:true},false,'',undefined,project.id);
}
