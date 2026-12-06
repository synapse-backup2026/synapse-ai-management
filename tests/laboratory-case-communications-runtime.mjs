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

async function api(path,body,status=200,session=token){
 const response=await fetch(base+path,{method:body?'POST':'GET',headers:{Origin:base,'Content-Type':'application/json',...(session?{Cookie:'__Host-synapse_staff='+session}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const data=await response.json();
 assert.equal(response.status,status,JSON.stringify(data));
 return data;
}
const contact={customer_name:'پژوهشگر آزمایشی',customer_email:'case@example.org',customer_phone:'09120001234',department:'میکروبیولوژی'};
const make=(invoice,extra={})=>api('/api/lab-operations',{action:'mother_create',invoice_number:invoice,title:'پرونده آزمایشی',...contact,...extra});
const project=(await make('CASE-7')).id,other=(await make('CASE-OTHER')).id;
const view=async()=> (await api('/api/lab-operations?view=mother&id='+project)).selected;
const mother=async(action,body)=>api('/api/lab-operations',{action,key:crypto.randomUUID(),id:project,revision:(await view()).revision,...body});
await mother('mother_researcher_access_reserve',{email:contact.customer_email,confirmed:'on'});
const register=(kind,body={},id=project)=>api('/api/laboratory-center',{action:'case_communication_create',project_id:id,kind,key:crypto.randomUUID(),title:'ارتباط آزمایشی',body:'شرح آزمایشی',...body});
const list=(id=project)=>api('/api/laboratory-center?case_communications='+id);
const callKey=crypto.randomUUID(),call=await register('followup',{key:callKey});
assert.equal((await register('followup',{key:callKey})).id,call.id);
const ticket=await register('ticket',{group:'services',category:'service_orders',topic:'سایر موارد'});
assert.ok(ticket.trackingCode);
const internal=await register('internal',{target:'finance_manager'});
const unrelated=await register('followup',{},other);
const viewRows=(await list()).entries;
assert.deepEqual(new Set(viewRows.map(row=>row.kind)),new Set(['followup','ticket','internal']));
assert.equal(viewRows.some(row=>row.id===unrelated.id),false);
assert.equal((await list(other)).entries.length,1);
await api('/api/laboratory-center?case_communications='+project,null,403,null);
await api('/api/operations',{action:'dispatch_portal_reply',id:ticket.id,key:crypto.randomUUID(),body:'پاسخ کارتابل آزمایشی'});
const reply=await db.prepare("SELECT direction,recipient,delivery_status FROM ops_communications WHERE request_id=? AND message_id LIKE 'portal:%'").bind(ticket.id).first();
assert.deepEqual(reply,{direction:'outbound',recipient:'researcher:case-researcher',delivery_status:'sent'});
assert.ok((await list()).entries.find(row=>row.id===ticket.id).last_reply);
assert.equal((await api('/api/internal-tickets?ticket='+internal.id)).tickets.length,1);
const received=await mother('mother_item_add',{name:'Case sample',item_type:'sample',unit:'گرم',quantity:3,destinations:[],
 at:new Date().toISOString(),from:'Researcher',to:'Reception',condition:'Received',delivery_status:'کامل'});
const projectRevision=(await view()).revision;
await api('/api/laboratory-center',{action:'sample_storage',id:project,revision:projectRevision,key:crypto.randomUUID(),
 item_id:received.id,location:'institute',storage:'یخچال ۱',storage_mode:'۴ درجه سانتی‌گراد',temperature:4,remainder_quantity:2,remainder_unit:'گرم'});
const stored=await view(),sample=stored.inventory.find(item=>item.id===received.id);
assert.equal(stored.revision,projectRevision+1);
assert.equal(sample.storage_by_location.institute.storage,sample.remainder_by_location.institute.storage);
assert.equal(sample.remainder_by_location.institute.quantity,2);
const reused=await fetch(base+'/sample-intake?mode=staff&id='+project,{headers:{Cookie:'__Host-synapse_staff='+token},redirect:'manual'});
assert.equal(reused.status,307);
assert.match(reused.headers.get('location'),/\/laboratories\?id=.*&caseTab=samples/);
console.log('Case communications checks passed.');
