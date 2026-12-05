import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {readFile,readdir} from 'node:fs/promises';
const require=createRequire(process.cwd()+'/package.json');
const {PGlite}=require('@electric-sql/pglite');
const {createBinding}=await import(process.cwd()+'/runtime/postgres.mjs');
const db=new PGlite();
await db.exec('CREATE SCHEMA synapse; SET search_path TO synapse, pg_catalog;');
for(const file of (await readdir('runtime/postgres')).filter(f=>f.endsWith('.sql')).sort())await db.exec(await readFile('runtime/postgres/'+file,'utf8'));
const now=new Date().toISOString();
const permissions={scientific:['results_ops','projects','quote_ops','mail'],research:['results_ops','projects','research_supervision','mail'],customer:['operations','calls','customer_ops','sample_intake','projects','mail']};
for(const [username,email,name,token] of [
 ['scientific','scientific@fixture.invalid','مسئول علمی آزمایشی','a'],
 ['research','research@fixture.invalid','مسئول فنی آزمایشی','b'],
 ['customer','customer@fixture.invalid','پذیرش آزمایشی','c'],
]){
 await db.query("INSERT INTO staff_members(email,name,role) VALUES ($1,$2,'employee')",[email,name]);
 await db.query("INSERT INTO staff_accounts(username,member_id,password_hash,salt,must_change,updated_at,permissions) VALUES ($1,$2,'fixture','fixture',0,$3,$4)",[username,email,now,JSON.stringify(permissions[username])]);
 await db.query("INSERT INTO staff_sessions(token_hash,username,expires_at) VALUES ($1,$2,$3)",[createHash('sha256').update(token.repeat(64)).digest('hex'),username,Date.now()+3600000]);
}
const details={title:'بررسی طراحی پژوهش',client:'پژوهشگر آزمایشی',reference:'SCI-FIXTURE',question:'متن نمونه برای تست داخلی',assignee:'scientific@fixture.invalid',reviewer:'research@fixture.invalid',collaborators:[],job_ids:[],groups:[],assays:[],feasibility:'pending'};
await db.query("INSERT INTO science_cases(id,number,payload,source_operation_id,created_by,created_at,updated_at) VALUES ('study-1','SCI-FIXTURE',$1,'ticket-1','scientific@fixture.invalid',$2,$2)",[JSON.stringify(details),now]);
const classification={group:'consultation',category:'consult_before',topic:'بررسی پروپوزال',role:'scientific_project',position:'scientific_manager'};
const routing={ownerRole:'scientific_manager',roles:['scientific_manager'],dataRoles:['scientific_manager'],unifiedIntake:classification};
const labels={intake_category:'consult_before',intake_topic:'بررسی پروپوزال'};
await db.query("INSERT INTO ops_items(id,source_key,category,subtype,title,client_name,source_type,assignee,reference,created_by,created_at,updated_at,is_ticket,channel,source_labels,routing) VALUES('ticket-1','fixture','customers','مشاوره پیش از سفارش','بررسی پروپوزال آزمایشی','پژوهشگر آزمایشی','manual','scientific@fixture.invalid','SCI-FIXTURE','scientific@fixture.invalid',$1,$1,1,'website',$2,$3)",[now,JSON.stringify(labels),JSON.stringify(routing)]);
const formLabels=JSON.stringify({...labels,researcher_account_id:'fixture-researcher',ticket_researcher_form:1,ticket_source:'site'});
for(const [id,key,channel,type] of [
 ['real-site-ticket','dispatch:real-site-ticket','website','manual'],
 ['gmail-message','dispatch:gmail-message','gmail','manual'],
 ['legacy-gmail-message','gmail:synapticsite:legacy-message','website','manual'],
]){
 await db.query("INSERT INTO ops_items(id,source_key,category,subtype,title,source_type,assignee,created_by,created_at,updated_at,is_ticket,channel,source_labels,routing) VALUES($1,$2,'customers','مشاوره پیش از سفارش',$1,$3,'scientific@fixture.invalid','scientific@fixture.invalid',$4,$4,1,$5,$6,$7)",[id,key,type,now,channel,formLabels,JSON.stringify(routing)]);
}
let queue=Promise.resolve();
globalThis[Symbol.for('synapse.hostinger.postgres')]=createBinding({async connect(){
 const previous=queue;let release;
 queue=new Promise(resolve=>release=resolve);
 await previous;
 return {release,async query(query,parameters=[]){
  const text=typeof query==='string'?query:query.text,values=typeof query==='string'?parameters:query.values;
  const result=await db.query(text,values);
  return {...result,command:text.trim().split(/\s/)[0].toUpperCase(),rowCount:result.affectedRows??result.rows.length};
 }};
}});
