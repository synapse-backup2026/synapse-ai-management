import {db} from './staff-server';
import {calculateDocument,verifiedNetSQL} from './finance-policy';
import {motherJobs} from './mother-workflow';
import {jobMetadata} from './laboratory-center-policy';
import {storedResearcherOrderReport,storedRequestedLaboratoryServices} from './researcher-order-report';

export const resultCategories={
 raw:'داده‌های خام',images:'تصاویر و میکروگراف‌ها',spreadsheet:'Excel / CSV',graphpad:'GraphPad Prism',
 analysis:'تحلیل آماری و نمودارها',report:'گزارش نهایی PDF / Word',other:'سایر مستندات',
} as const;

// Only explicit staff links may transfer access from a signed-in research request
// to a case. Never infer ownership from a name, phone or invoice number.
const linksCTE=`
 WITH linked AS (
  SELECT id AS operation_id,json_extract(routing,'$.laboratoryProjectId') AS project_id FROM ops_items
  WHERE json_extract(routing,'$.laboratoryProjectId') IS NOT NULL
  UNION
  SELECT o.id,l.target_id FROM ops_items o JOIN workflow_order_links l
   ON l.order_id=json_extract(o.routing,'$.orderId') AND l.target_type='project' AND l.retired_at=''
 )
`;

const registeredOwners=linksCTE+`
 SELECT DISTINCT json_extract(o.source_labels,'$.researcher_account_id') AS account
 FROM linked l JOIN ops_items o ON o.id=l.operation_id
 WHERE l.project_id=? AND o.archived_at IS NULL
  AND json_extract(o.source_labels,'$.website_form')='research_order'
  AND json_extract(o.source_labels,'$.researcher_account_id') IS NOT NULL
`;

export async function registeredResearcherOwners(projectId:string){
 return (await db().prepare(registeredOwners).bind(projectId).all<{account:string}>()).results;
}

const reservedAccountJoin=`
 JOIN researcher_accounts a ON a.email=json_extract(w.details,'$.mother.researcher_portal.email')
  AND a.password_hash IS NOT NULL
  AND (COALESCE(json_extract(w.details,'$.mother.researcher_portal.account_id'),'') IN ('',a.id))
 WHERE p.kind='project' AND json_extract(w.details,'$.mother.archived') IS NULL
`;

export async function resultResearcherAccount(projectId:string){
 const rows=await registeredResearcherOwners(projectId);
 if(rows.length)return rows.length===1?rows[0].account:null;
 const reservation=await db().prepare(`
  SELECT a.id FROM staff_records p JOIN staff_work_details w ON w.record_id=p.id
  ${reservedAccountJoin} AND p.id=?
 `).bind(projectId).first<{id:string}>();
 return reservation?.id??null;
}

async function links(accountId:string){
 return (await db().prepare(linksCTE+`
  SELECT DISTINCT o.id,o.title,o.client_name,o.email,o.phone,o.created_at,o.request_state,o.source_body,ro.code AS case_code,
   l.project_id,p.title AS project_title,p.status AS project_status,w.details,
   json_extract(o.source_labels,'$.scientific_order') AS order_data,
   o.assignee AS intake_assignee,p.assignee AS project_assignee,p.created_by AS registered_by,
   CAST(r.number+100000 AS TEXT) AS tracking_code
  FROM ops_items o LEFT JOIN linked l ON l.operation_id=o.id
   AND NOT EXISTS (
    SELECT 1 FROM linked x JOIN ops_items other ON other.id=x.operation_id
    WHERE x.project_id=l.project_id AND json_extract(other.source_labels,'$.researcher_account_id') IS NOT NULL
     AND json_extract(other.source_labels,'$.researcher_account_id')<>?
   )
  LEFT JOIN researcher_ticket_receipts r ON r.ticket_id=o.id
  LEFT JOIN research_orders ro ON ro.id=json_extract(o.routing,'$.orderId')
  LEFT JOIN staff_records p ON p.id=l.project_id AND p.kind='project'
  LEFT JOIN staff_work_details w ON w.record_id=p.id
  WHERE o.archived_at IS NULL AND json_extract(o.source_labels,'$.researcher_account_id')=?
   AND json_extract(o.source_labels,'$.website_form')='research_order'
  UNION ALL
  SELECT p.id,p.title,json_extract(w.details,'$.mother.customer.name'),a.email,
   json_extract(w.details,'$.mother.customer.phone'),
   COALESCE(NULLIF(json_extract(w.details,'$.mother.registered_at'),''),p.updated_at),p.status,'',
   COALESCE(NULLIF(p.ref,''),json_extract(w.details,'$.mother.invoice_number')),
   p.id,p.title,p.status,w.details,NULL,NULL,p.assignee,p.created_by,NULL
  FROM staff_records p JOIN staff_work_details w ON w.record_id=p.id
  ${reservedAccountJoin} AND a.id=?
   AND NOT EXISTS (
    SELECT 1 FROM linked x JOIN ops_items o ON o.id=x.operation_id
    WHERE x.project_id=p.id AND o.archived_at IS NULL
     AND json_extract(o.source_labels,'$.website_form')='research_order'
     AND json_extract(o.source_labels,'$.researcher_account_id') IS NOT NULL
   )
  ORDER BY created_at DESC,id,project_id
 `).bind(accountId,accountId,accountId).all<any>()).results;
}

const visibleCase=(details:string|null)=>{
 const m=details?JSON.parse(details).mother:null;
 return m&&!m.archived?m:null;
};
const sharedInvoices=(m:any,accountId:string)=>(m?.documents||[]).filter((file:any)=>
 file.kind==='invoice'&&file.researcher_shared===true&&file.researcher_account===accountId&&/\.pdf$/i.test(file.file_name||''));
const sharedResults=(m:any,accountId:string)=>(m?.documents||[]).filter((file:any)=>file.kind==='result_attachment'&&file.researcher_shared===true&&file.researcher_account===accountId&&Object.hasOwn(resultCategories,file.section));

type ResearcherReceipt={
 id:string;kind:string;amount_rial:string|number;reference:string;paid_at:string;status:string;
};
async function billing(m:any){
 const legacyTotal=Number(m?.case_invoice_rial||0);
 const empty={
  total:legacyTotal||null,net:null,tax:null,taxBps:null,paid:null,balance:null,
  number:m?.invoice_number||'',due:'',receipts:[] as ResearcherReceipt[],issued:false,
 };
 if(!m?.invoice_id)return empty;
 const doc=await db().prepare(`SELECT d.number,d.payload,${verifiedNetSQL('d.id')} verified FROM finance_documents d WHERE d.id=? AND d.kind='invoice' AND d.status='issued'`).bind(m.invoice_id).first<any>();
 if(!doc)return empty;
 const payload=JSON.parse(doc.payload),amount=calculateDocument(payload), total=amount.total*10, paid=Math.max(0,Number(doc.verified));
 const receipts=(await db().prepare(`SELECT id,kind,amount_rial,reference,paid_at,status FROM finance_transactions
  WHERE document_id=? AND kind IN ('receipt','refund') AND status IN ('verified','reported','needs_correction','rejected')
  ORDER BY COALESCE(NULLIF(paid_at,''),created_at),created_at,id`).bind(m.invoice_id).all<ResearcherReceipt>()).results;
 const due=(payload.installments||[]).map((item:any)=>item.due).filter(Boolean).sort()[0]||'';
 return {total,net:amount.net*10,tax:amount.tax*10,taxBps:Number(payload.tax_bps||0),paid,balance:Math.max(0,total-paid),number:doc.number,due,receipts,issued:true};
}

const handoverStages={
 intake:{group:'intake',label:'تحویل از محقق'},
 send:{group:'lab',label:'ارسال از پذیرش'},
 receive:{group:'lab',label:'دریافت در آزمایشگاه'},
 return_send:{group:'return',label:'ارسال عودت از آزمایشگاه'},
 return_receive:{group:'return',label:'دریافت عودت در پذیرش'},
 return_to_researcher:{group:'researcher',label:'تحویل نهایی به محقق'},
} as const;

export async function readResearcherSampleRegistrations(accountId:string){
 const rows=await db().prepare(`SELECT id,updated_at,sheet FROM researcher_sample_sheets
  WHERE created_by=? AND deleted_at IS NULL ORDER BY updated_at DESC,id`)
  .bind('researcher:'+accountId).all<{id:string;updated_at:string;sheet:string}>();
 return rows.results.map(row=>{
  const sheet=JSON.parse(row.sheet);
  return {id:row.id,date:sheet.acceptanceSignedAt||row.updated_at,invoice:sheet.invoice||'',
   samples:(sheet.samples||[]).map((sample:any)=>({name:sample.name||sample.code||'',count:sample.count||'',amount:sample.amount||''}))};
 });
}

export async function readResearcherCases(accountId:string){
 const grouped=new Map<string,any>();
 const seen=new Set<string>();
 for(const row of await links(accountId)){
  let item=grouped.get(row.id);
  if(!item){
   const intake=row.intake_assignee?await db().prepare('SELECT name FROM staff_members WHERE email=?').bind(row.intake_assignee).first<{name:string}>():null;
   item={id:row.id,title:row.title,name:row.client_name,email:row.email,phone:row.phone,created:row.created_at,
    reference:row.case_code||row.tracking_code||row.id,description:row.source_body,state:row.request_state,
    orderReport:storedResearcherOrderReport(row.order_data),requestedServices:storedRequestedLaboratoryServices(row.order_data),intakeAssignee:intake?.name||'',projects:[]};
  }
  const m=visibleCase(row.details),key=row.id+':'+row.project_id;
  if(m&&!seen.has(key)){
   seen.add(key);
   const [jobs,finance,staff]=await Promise.all([
    motherJobs(row.project_id),billing(m),
    db().prepare('SELECT email,name FROM staff_members WHERE email IN (?,?,?)')
     .bind(m.receptionist||'',m.research_project?.responsibility_person||m.responsibility_person||row.project_assignee||'',row.registered_by||'')
     .all<{email:string;name:string}>(),
   ]);
   const nameOf=(email:string)=>staff.results.find(member=>member.email===email)?.name||'';
   const samples=(m.inventory||[]).filter((item:any)=>!(m.archived_entities||[]).some((entry:any)=>entry.kind==='item'&&entry.id===item.id))
     .flatMap((item:any)=>(item.events||[]).flatMap((event:any)=>{
      if(!Object.hasOwn(handoverStages,event.stage))return [];
      const stage=handoverStages[event.stage as keyof typeof handoverStages];
      return [{sampleId:item.id,group:stage.group,kind:stage.label,at:event.at,from:event.from,to:event.to,condition:event.condition,
       quantity:event.entered_quantity??event.quantity,unit:event.entered_unit||item.unit,name:item.name}];
     })).sort((a:any,b:any)=>String(b.at||'').localeCompare(String(a.at||'')));
   item.projects.push({id:row.project_id,title:row.project_title,state:row.project_status,
    labs:[...new Set(jobs.map(j=>String(j.laboratory_name)))],
    services:jobs.flatMap(j=>(jobMetadata(j).services||[]).map((service:any)=>({name:service.description,quantity:service.quantity,unit:service.unit,notes:typeof service.notes==='string'?service.notes:'',lab:j.laboratory_name,due:j.due||''}))),
    samples,
    address:String(m.customer?.address||''),receptionist:nameOf(m.receptionist)||samples.find((item:any)=>item.group==='intake'&&item.to)?.to||'',registeredBy:nameOf(row.registered_by),
    responsible:nameOf(m.research_project?.responsibility_person||m.responsibility_person||row.project_assignee),
    invoices:sharedInvoices(m,accountId).map((file:any)=>({id:file.id,name:file.file_name,date:file.shared_at})),
    finance,files:sharedResults(m,accountId).map((f:any)=>({id:f.id,name:f.file_name,section:f.section,date:f.shared_at})),
   });
  }
  grouped.set(row.id,item);
 }
 return [...grouped.values()];
}

export async function researcherResultFile(accountId:string,projectId:string,fileId:string,invoice=false){
 const row=(await links(accountId)).find(item=>item.project_id===projectId);
 if(!row)return null;
 const files=(invoice?sharedInvoices:sharedResults)(visibleCase(row.details),accountId);
 if(!files.some((file:any)=>file.id===fileId))return null;
 return db().prepare('SELECT file_name,object_key FROM staff_work_files WHERE id=? AND record_id=?').bind(fileId,projectId).first<{file_name:string;object_key:string}>();
}

export async function researcherHandoverScope(accountId:string,caseId:string,projectId:string){
 const rows=(await links(accountId)).filter(row=>row.id===caseId);
 if(!rows.length)return null;
 const projects=rows.filter(row=>visibleCase(row.details));
 if(!projectId)return projects.length?null:{labs:[],writable:rows[0].request_state!=='closed'};
 const project=projects.find(row=>row.project_id===projectId);
 if(!project)return null;
 return {
  labs:[...new Set((await motherJobs(projectId)).map(row=>String(row.laboratory_name)))],
  writable:project.project_status!=='done',
 };
}
