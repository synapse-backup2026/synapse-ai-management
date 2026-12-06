import assert from 'node:assert/strict';

const base='https://synapse.test',owner='ekramiihamid@gmail.com',token='9'.repeat(64);
const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),b=>b.toString(16).padStart(2,'0')).join('');
await db.prepare("INSERT OR IGNORE INTO staff_members(email,name) VALUES(?,'Test owner')").bind(owner).run();
await db.prepare("INSERT INTO staff_accounts(username,member_id,password_hash,salt,must_change,permissions,updated_at) VALUES('owner',?,'test','test',0,?,'now')")
 .bind(owner,JSON.stringify(['institute_admin','lab','projects','finance_ops','lab_operations','operations','calls'])).run();
await db.prepare("INSERT INTO staff_sessions(token_hash,username,expires_at) VALUES(?,'owner',?)").bind(hash,Date.now()+3600000).run();
// These tables normally come from the Hostinger PostgreSQL account migration.
await db.prepare("CREATE TABLE IF NOT EXISTS researcher_accounts(id TEXT PRIMARY KEY,email TEXT,phone TEXT,password_hash TEXT)").run();
await db.prepare("INSERT INTO researcher_accounts(id,email,phone,password_hash) VALUES('case-researcher','case@example.org','09120001234','synthetic')").run();

// Hostinger's sample-referral migration is applied independently of the D1 fixtures.
await db.prepare("ALTER TABLE researcher_sample_sheets ADD COLUMN assigned_lab_id TEXT NOT NULL DEFAULT ''").run();
await db.prepare("ALTER TABLE researcher_sample_sheets ADD COLUMN deleted_at TEXT").run();
async function api(path,body,status=200,session=token){
 const response=await fetch(base+path,{method:body?'POST':'GET',headers:{Origin:base,'Content-Type':'application/json',...(session?{Cookie:'__Host-synapse_staff='+session}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const data=await response.json();
 assert.equal(response.status,status,JSON.stringify(data));
 return data;
}
for(const [role,username]of [['research_specialist','specialist']]){const p=await db.prepare('SELECT * FROM workflow_positions WHERE code=?').bind(role).first();await db.prepare('INSERT INTO staff_members(email,name) VALUES(?,?)').bind('staff:'+username,'Synthetic '+username).run();await db.prepare("INSERT INTO staff_accounts(username,member_id,password_hash,salt,must_change,permissions,org_roles,org_mode,updated_at) VALUES(?,?,'synthetic','synthetic',0,?,?,'managed','then')").bind(username,'staff:'+username,JSON.stringify(JSON.parse(p.role_definition).permissions),JSON.stringify([role])).run();await db.prepare('INSERT INTO workflow_position_assignments(id,position_id,primary_member_id,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?)').bind('center-'+username,p.id,'staff:'+username,owner,'then','then').run()}
const first=await api('/api/laboratories',{action:'lab_save',type:'internal',name:'Histology test',areas:['بافت‌شناسی و پاتولوژی']});
const second=await api('/api/laboratories',{action:'lab_save',type:'internal',name:'Cell test',areas:['تکنیک‌های سلولی']});
const project=(await api('/api/lab-operations',{action:'mother_create',invoice_number:'LAB-PRIVATE-REF',title:'Two lab project',department:'پاتولوژی',
 customer_name:'Researcher',customer_email:'case@example.org',customer_phone:'09120001234'})).id;
const view=async()=> (await api('/api/lab-operations?view=mother&id='+project)).selected;
const mother=async(action,body)=>api('/api/lab-operations',{action,id:project,revision:(await view()).revision,key:crypto.randomUUID(),...body});
await mother('mother_departments',{departments:['پاتولوژی','سلولی']});
const histology=await mother('mother_job_create',{department:'پاتولوژی',laboratory_id:first.id,services:[{description:'Histology-only service',quantity:1,unit:'نمونه'}]});
const cell=await mother('mother_job_create',{department:'سلولی',laboratory_id:second.id,services:[{description:'Cell-only service',quantity:1,unit:'نمونه'}]});
const scoped=await api('/api/laboratory-center?domain=histology');
assert.deepEqual(scoped.jobs.map(job=>job.id),[histology.id]);
assert.ok(scoped.services.every(service=>service.domain==='histology'));
assert.deepEqual(scoped.service_rates,{});
assert.equal(scoped.cases[0].financial,null);
assert.equal(scoped.jobs[0].readiness.has_execution_permit,false);
assert.ok(!JSON.stringify(scoped).includes('Cell-only service'));
assert.equal((await api('/api/laboratory-center?domain=cell-molecular')).jobs[0].id,cell.id);

async function attachment(kind,lab){
 const data=new FormData();
 data.set('id',project);data.set('revision',String((await view()).revision));data.set('kind',kind);
 if(lab){data.set('section','images');data.set('laboratory_id',lab);}
 data.set('file',new File(['%PDF-1.4 fixture'],'example.pdf',{type:'application/pdf'}));
 const request=new Request(base+'/api/lab-operations',{method:'POST',body:data});
 const response=await fetch(request.url,{method:'POST',headers:{Origin:base,Cookie:'__Host-synapse_staff='+token,'Content-Type':request.headers.get('content-type')},body:await request.arrayBuffer()});
 assert.equal(response.status,200,await response.clone().text());
 return (await response.json()).id;
}
const file=await attachment('result_attachment',first.id),invoice=await attachment('invoice');
async function labSession(username,labId,digit){
 const email='staff:'+username,session=digit.repeat(64);
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(session))),v=>v.toString(16).padStart(2,'0')).join('');
 await db.prepare('INSERT INTO staff_members(email,name) VALUES(?,?)').bind(email,username).run();
 await db.prepare("INSERT INTO staff_accounts(username,member_id,password_hash,salt,must_change,permissions,updated_at) VALUES(?,?,'test','test',0,?,'now')")
  .bind(username,email,JSON.stringify(['lab_portal'])).run();
 await db.prepare('INSERT INTO laboratory_members(member_id,laboratory_id,created_at) VALUES(?,?,?)').bind(email,labId,'now').run();
 await db.prepare('INSERT INTO staff_sessions(token_hash,username,expires_at) VALUES(?,?,?)').bind(hash,username,Date.now()+3600000).run();
 return session;
}
const histologyToken=await labSession('fixture.histology',first.id,'7'),cellToken=await labSession('fixture.cell',second.id,'8');
const readFile=(id,session)=>fetch(base+'/api/lab-operations?view=mother&file='+id,{headers:{Cookie:'__Host-synapse_staff='+session}});
assert.equal((await readFile(file,histologyToken)).status,200);
assert.equal((await readFile(file,cellToken)).status,403);
assert.equal((await readFile(invoice,histologyToken)).status,403);
assert.equal((await api('/api/laboratory-center?domain=histology',null,200,histologyToken)).laboratoryDocuments[0].id,file);
assert.equal((await api('/api/laboratory-center?domain=histology',null,200,cellToken)).jobs.length,0);
const sample=await mother('mother_item_add',{name:'Case sample',item_type:'sample',unit:'گرم',quantity:3,destinations:[first.id],
 at:new Date().toISOString(),from:'Researcher',to:'Reception',condition:'Received',delivery_status:'کامل'});
const move=async(stage,location,quantity,destination,session=token)=>api('/api/laboratory-center',{
 action:'sample_move',id:project,item_id:sample.id,revision:(await view()).revision,key:crypto.randomUUID(),stage,location,quantity,destination,
 at:new Date().toISOString(),from:'Sender',to:'Recipient',condition:'Received',delivery_status:'جزئی',
},200,session);
await move('send','institute',3,first.id);
await move('receive',first.id,1.5,'',histologyToken);
await move('return_send',first.id,0.5,'institute',histologyToken);
const stock=(await view()).inventory.find(item=>item.id===sample.id);
assert.equal(stock.stock[first.id],1);
assert.equal(stock.pending[first.id],1.5);
assert.equal(stock.pending.institute,0.5);
assert.equal(stock.total,3);
const audit=await api('/api/laboratory-center?referral_audit=1');
assert.equal(audit.caseCount,1);
assert.equal((await api('/api/laboratory-center',{action:'apply_laboratory_referral_audit',key:crypto.randomUUID(),
 fingerprint:audit.fingerprint,caseCount:audit.caseCount,serviceCount:audit.serviceCount})).created,0);
assert.equal((await view()).jobs.length,2);
console.log('Lab workspace scope, uploads and audit checks passed.');
