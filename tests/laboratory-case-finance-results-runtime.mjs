import assert from 'node:assert/strict';

const base='https://synapse.test';
const member='ekramiihamid@gmail.com';
const token='9'.repeat(64);
const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),b=>b.toString(16).padStart(2,'0')).join('');
await db.prepare("INSERT OR IGNORE INTO staff_members(email,name) VALUES(?,'Test owner')").bind(member).run();
await db.prepare("INSERT INTO staff_accounts(username,member_id,password_hash,salt,must_change,permissions,updated_at) VALUES('owner',?,'test','test',0,?,'now')").bind(member,JSON.stringify(['institute_admin','lab','projects','finance_ops','lab_operations','science_approve','finance_approve'])).run();
await db.prepare("INSERT INTO staff_sessions(token_hash,username,expires_at) VALUES(?,'owner',?)").bind(hash,Date.now()+3600000).run();

async function api(path,body,status=200,sessionToken=token){
 const response=await fetch(base+path,{method:body?'POST':'GET',headers:{Origin:base,'Content-Type':'application/json',...(sessionToken?{Cookie:'__Host-synapse_staff='+sessionToken}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const data=await response.json();
 assert.equal(response.status,status,JSON.stringify(data));
 return data;
}

const created=await api('/api/lab-operations',{action:'mother_create',invoice_number:'CASE-56',customer_name:'Synthetic customer',
 title:'Synthetic case',department:'میکروبیولوژی',customer_email:'case@example.org',customer_phone:'09120001234'});
const id=created.id;
const read=async()=> (await api('/api/lab-operations?view=mother&id='+id)).selected;
const mother=async(action,fields,status)=>api('/api/lab-operations',{action,id,revision:(await read()).revision,key:crypto.randomUUID(),...fields},status);

const paid=await mother('mother_payment_add',{amount:1250,paid_at:'2026-11-18',installment:2,bank:'Synthetic bank',reference:'case-test'});
assert.equal(paid.revision,(await read()).revision);
assert.equal((await read()).payments.find(payment=>payment.id===paid.id).installment,2);
assert.equal((await db.prepare('SELECT COUNT(*) n FROM finance_transactions').first()).n,0,'declaration never verifies payment');

const fields={section:'raw',title:'Synthetic raw file',url:'https://example.org/raw-data'};
await mother('mother_result_link',{...fields,url:'http://example.org/raw-data'},400);
const document=await mother('mother_result_link',fields);
const repeat=await mother('mother_result_link',fields);
assert.equal(repeat.id,document.id);
await mother('mother_result_review',{document_id:document.id,decision:'changes',note:'Synthetic correction'});
assert.equal((await read()).documents.find(file=>file.id===document.id).reviews.at(-1).decision,'changes');

const science='synthetic-science-56';
const report='synthetic-report-56';
const timestamp=new Date().toISOString();
await db.prepare("INSERT INTO science_cases(id,number,payload,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?)")
 .bind(science,'SCI-56',JSON.stringify({project_id:id,review_mode:'laboratory_consolidation',job_ids:[]}),member,timestamp,timestamp).run();
async function scienceFile(name){
 const form=new FormData();
 form.set('case_id',science);
 form.set('file',new File(['Synthetic report data'],name,{type:'application/pdf'}));
 const request=new Request(base+'/api/science/files',{method:'POST',body:form});
 const response=await fetch(request.url,{method:'POST',headers:{Origin:base,Cookie:'__Host-synapse_staff='+token,'Content-Type':request.headers.get('content-type')},body:await request.arrayBuffer()});
 assert.equal(response.status,200,await response.clone().text());
 return (await response.json()).id;
}
const fileId=await scienceFile('report.pdf'), unrelatedFileId=await scienceFile('unrelated.pdf');
await db.prepare("INSERT INTO science_entries(id,case_id,case_version,kind,source_id,target_version,payload,actor,author_name,created_at) VALUES(?,?,1,'report',?,1,?,?,?,?)")
 .bind(report,science,science,JSON.stringify({title:'Synthetic report',summary:'Synthetic findings',url:'https://example.org/report',file_id:fileId}),member,'Test owner',timestamp).run();
const center=async()=> (await api('/api/laboratory-center')).science.find(entry=>entry.id===science);
const decision={action:'consolidation_review',id,case_id:science,science_revision:(await center()).revision,report_id:report,decision:'approved',note:'Synthetic approval'};
const sign=(stage,revision,status)=>api('/api/laboratory-center',{...decision,stage,science_revision:revision,key:crypto.randomUUID()},status);
await sign('technical',decision.science_revision);
await sign('senior',decision.science_revision,409);
const technical=await center();
await sign('senior',technical.revision);
const reviewed=await center();
assert.deepEqual(reviewed.reviews.map(item=>item.stage),['technical','senior']);
assert.equal(reviewed.approval_current,technical.approval_current,'recorded reviews leave the existing release gate intact');
const seniorToken='8'.repeat(64);
const seniorHash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(seniorToken))),b=>b.toString(16).padStart(2,'0')).join('');
await db.prepare("INSERT INTO staff_members(email,name) VALUES('staff:executive','Senior reviewer')").run();
await db.prepare("INSERT INTO staff_accounts(username,member_id,password_hash,salt,must_change,permissions,updated_at,org_roles,org_mode) VALUES('executive','staff:executive','test','test',0,?,'now',?,'managed')")
 .bind(JSON.stringify(['projects','mail','development']),JSON.stringify(['executive_director'])).run();
await db.prepare("INSERT INTO staff_sessions(token_hash,username,expires_at) VALUES(?,'executive',?)").bind(seniorHash,Date.now()+3600000).run();
const seniorDesk=await api('/api/laboratory-center',null,200,seniorToken);
assert.equal(seniorDesk.senior_reports.find(entry=>entry.id===science).report.title,'Synthetic report');
assert.equal(seniorDesk.science.length,0,'senior review does not grant general science access');
const download=(file,suffix='')=>fetch(base+'/api/science/files?id='+file+suffix,{headers:{Cookie:'__Host-synapse_staff='+seniorToken}});
assert.equal((await download(fileId)).status,403);
assert.equal((await download(fileId,'&senior_review='+report)).status,200);
assert.equal((await download(unrelatedFileId,'&senior_review='+report)).status,404);
await api('/api/laboratory-center',{...decision,key:'senior-technical',stage:'technical'},403,seniorToken);
await api('/api/laboratory-center',{...decision,key:'senior-review',stage:'senior',science_revision:reviewed.revision},200,seniorToken);
await api('/api/laboratory-center',{...decision,key:'no-access',stage:'senior'},403,null);
console.log('Finance and results case checks passed.');
