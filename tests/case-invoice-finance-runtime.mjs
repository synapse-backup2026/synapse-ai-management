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
const center=await api('/api/laboratory-center');
const service=center.services.find(item=>item.domain==='histology'&&center.service_rates[item.tariff_id]>0);
assert.ok(service,'Approved case rate fixture is available');
const lab=await api('/api/laboratories',{action:'lab_save',type:'internal',name:'Histology test',areas:['بافت‌شناسی و پاتولوژی']});
const quantity=2,rate=center.service_rates[service.tariff_id];
for(const [number,tax] of [['CASE-WITH-TAX',1000],['CASE-WITHOUT-TAX',0]]){
 const project=(await api('/api/lab-operations',{action:'mother_create',invoice_number:number,title:'Tax fixture',department:'پاتولوژی',
  customer_name:'Researcher',customer_email:'case@example.org',customer_phone:'09120001234'})).id;
 const read=async()=> (await api('/api/lab-operations?view=mother&id='+project)).selected;
 const write=async(action,body)=>api('/api/laboratory-center',{action,id:project,revision:(await read()).revision,key:crypto.randomUUID(),...body});
 await write('case_services_save',{assignments:[{domain:'histology',laboratory_id:lab.id,instructions:'',due:'2026-12-10',services:[
  {description:service.title,unit:service.unit,tariff_id:service.tariff_id,quantity}
 ]}]});
 await write('case_invoice_draft',{tax_bps:tax,prices:[rate]});
 const expected=rate*quantity+Math.round(rate*quantity/10*tax/10000)*10;
 assert.equal((await read()).financial_summary.total_rial,expected);
 const invoice=await api('/api/laboratory-center?linked_case_invoice='+project);
 assert.equal(invoice.totals.total,expected);
 assert.equal(invoice.totals.taxBps,tax);
 await write('case_invoice_tax',{invoice_revision:invoice.revision,tax_bps:0});
 assert.equal((await read()).financial_summary.total_rial,rate*quantity);
}
console.log('Case VAT and finance synchronization checks passed.');
