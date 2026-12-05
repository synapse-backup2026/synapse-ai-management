import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {mkdir,mkdtemp,readFile,readdir,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {PGlite} from '@electric-sql/pglite';
import {createBinding} from '../runtime/postgres.mjs';

test('a staff reservation grants access after activation, without copying the case',async()=>{
 const root=process.cwd();
 const require=createRequire(import.meta.url);
 const esbuild=(await readdir('node_modules/.pnpm')).find(name=>name.startsWith('esbuild@'));
 const {build}=require(join(root,'node_modules/.pnpm',esbuild,'node_modules/esbuild'));
 await mkdir('.sites-runtime',{recursive:true});
 const directory=await mkdtemp(join(root,'.sites-runtime/researcher-case-access-'));
 const sql=new PGlite();
 const now='2026-12-03T16:00:00.000Z';
 const manager={manager:true,email:'manager@fixture.test'};
 try{
  await sql.exec('CREATE SCHEMA synapse; SET search_path TO synapse, pg_catalog;');
  for(const name of (await readdir('runtime/postgres')).filter(name=>name.endsWith('.sql')).sort()){
   await sql.exec(await readFile(join('runtime/postgres',name),'utf8'));
  }
  let queue=Promise.resolve();
  globalThis.__legacyResearcherTestDb=createBinding({async connect(){
   const previous=queue;
   let release;
   queue=new Promise(resolve=>{release=resolve});
   await previous;
   return {
   release,
   async query(query,parameters=[]){
    const text=typeof query==='string'?query:query.text;
    const result=await sql.query(text,typeof query==='string'?parameters:query.values);
    return {...result,command:text.trim().split(/\s/)[0].toUpperCase(),rowCount:result.affectedRows??result.rows.length};
   },
  }}});
  const files=new Map();
  globalThis.__legacyResearcherTestBucket={
   put:async(key,bytes)=>files.set(key,bytes),
   delete:async key=>files.delete(key),
  };
  const outfile=join(directory,'handlers.mjs');
  await build({stdin:{contents:`
   export {GET as getHandovers,POST as postHandover} from './app/api/researcher/handovers/route';
   export {seal} from './lib/integration-store';
   export {gmailOrigin,gmailReplyDetails,sendGmail} from './lib/google-input';
   export {fullGmailBody} from './lib/gmail-message';
   export {dispatchCreate,dispatchWrite,authorizeOperationsEmailReply,operationsGmailKeys} from './lib/dispatch-engine';
   export {readOperationsData} from './lib/operations-data';
   export {readResearcherCorrespondence} from './lib/researcher-correspondence';
   export {writeMother,motherFile} from './lib/laboratory-mother';
   export {readResearcherCases,readResearcherSampleRegistrations,researcherResultFile,resultResearcherAccount} from './lib/researcher-cases';
  `,resolveDir:root,loader:'ts'},bundle:true,platform:'node',format:'esm',packages:'external',outfile,logLevel:'silent',plugins:[{
   name:'test-bindings',setup(builder){
    builder.onResolve({filter:/^cloudflare:workers$|^next\/(headers|navigation)$/},({path})=>({path,namespace:'test-binding'}));
    builder.onLoad({filter:/.*/,namespace:'test-binding'},({path})=>({contents:path==='cloudflare:workers'?
     'export const env={DB:globalThis.__legacyResearcherTestDb,BUCKET:globalThis.__legacyResearcherTestBucket,GOOGLE_OAUTH_CLIENT_ID:"test-client",GOOGLE_OAUTH_CLIENT_SECRET:"test-secret",SYNAPSE_INTEGRATION_KEY:"test-project-key-fixture-12345678901234567890"};':
     'export function redirect(){throw Error("Unexpected redirect")} export async function headers(){return new Headers()} export async function cookies(){return {get(){return {value:globalThis.__legacyResearcherTestSession}}}}'}));
   },
  }]});
  const api=await import(pathToFileURL(outfile).href);
  const owner={manager:true,email:'ekramiihamid@gmail.com',name:'Fixture Owner'};
  const mailbox={id:'gmail-1',channel:'gmail',method:'gmail_oauth',address:'synapticsite@gmail.com',enabled:true,revision:1,gmailSend:true};
  mailbox.secret=await api.seal('input-source:gmail-1','fixture-refresh-token');
  await sql.query('INSERT INTO staff_auth_settings(id,value) VALUES($1,$2)',['input-source:gmail-1',JSON.stringify(mailbox)]);
  const fetchBefore=globalThis.fetch;
  let gmailCalls=0;
  globalThis.fetch=async (url,options)=>{
   if(url==='https://oauth2.googleapis.com/token')return Response.json({access_token:'fixture-access'});
   if(url.endsWith('/send')){
    gmailCalls++;
    const {threadId,raw}=JSON.parse(options.body);
    const mime=Buffer.from(raw,'base64url').toString('utf8');
    assert.equal(threadId,'fixture-thread');
    assert.match(mime,/From: synapticsite@gmail\.com\r\nTo: histogenotechlab@gmail\.com/);
    assert.match(mime,/In-Reply-To: <original@fixture.test>/);
    assert.match(mime,/Subject: Results/);
    assert.match(mime,/Content-Disposition: attachment; filename\*=UTF-8''sample\.txt/);
    return Response.json({id:'1234567890aaaabb'});
   }
   assert.match(url,/users\/me\/messages\/1234567890abcdef\?/);
   return Response.json({id:'1234567890abcdef',threadId:'fixture-thread',payload:{headers:[
    {name:'From',value:'Lab <histogenotechlab@gmail.com>'},{name:'Subject',value:'Results'},
    {name:'Message-ID',value:'<original@fixture.test>'},
   ]}});
  };
  try{
   assert.equal(await api.gmailOrigin(['gmail:histogenotechlab:1234567890abcdef','gmail:synapticsite:1234567890abcdef'],true),null);
   const origin=await api.gmailOrigin(['gmail:synapticsite:1234567890abcdef'],true);
   assert.equal(origin.source.address,mailbox.address);
   const original=await api.gmailReplyDetails(origin);
   const outbound={original,to:original.recipient,subject:original.subject,body:'انجام شد',
    key:'c'.repeat(64),fingerprint:'fixture-content',files:[{name:'sample.txt',data:Buffer.from('fixture')}]};
   assert.equal((await api.sendGmail(origin.source,outbound)).id,'1234567890aaaabb');
   assert.equal((await api.sendGmail(origin.source,outbound)).id,'1234567890aaaabb');
   assert.equal(gmailCalls,1);
   await assert.rejects(api.sendGmail({...origin.source,gmailSend:false},outbound),{status:503});
  }finally{globalThis.fetch=fetchBefore;}
  const routed=await api.dispatchCreate(owner,{title:'ارسال نتايج',sourceBody:'فیش واریزی هم پیوست است',sourceKey:'crm:auto-result',
   channel:'gmail',direction:'inbound',email:'auto@example.test'},true);
  assert.equal(routed.owner_role,'scientific_manager');
  await api.authorizeOperationsEmailReply(owner,routed.id,['auto@example.test']);
  const normalResultReply=await api.dispatchWrite(owner,{
   action:'dispatch_reply',id:routed.id,channel:'gmail',body:'نتیجه نهایی هنوز آماده نیست.',
   recipient:'auto@example.test',delivery_status:'sent',message_id:'no-approval-test',
   sent_at:now,sourceUrl:'https://example.test/mail',
  },{from:'sender@example.test',files:['sample.png']});
  assert.equal(normalResultReply.delivery_status,'sent');
  const incoming=await api.readOperationsData(owner,new URLSearchParams({followup:'answered'}));
  assert.ok(incoming.items.some(item=>item.id===routed.id&&item.reply_answered===1));
  const outgoing=await api.readOperationsData(owner,new URLSearchParams({direction:'outbound'}));
  assert.ok(outgoing.items.some(item=>item.id===routed.id&&item.sent_recipient==='auto@example.test'));
  await sql.query(`INSERT INTO ops_communications(id,request_id,source_key,direction,channel,sender,body,created_by,created_at)
   VALUES('crm:new-incoming',$1,'crm:new-incoming','inbound','gmail','auto@example.test','Follow-up','fixture','2099-01-01T00:00:00Z')`,[routed.id]);
  const reopened=await api.readOperationsData(owner,new URLSearchParams({followup:'unanswered'}));
  assert.ok(reopened.items.some(item=>item.id===routed.id&&item.reply_answered===0));
  const detailsReply=await api.readOperationsData(owner,new URLSearchParams({id:routed.id}));
  assert.deepEqual(detailsReply.communications.find(message=>message.delivery_status==='sent').files,['sample.png']);
  await sql.query('UPDATE ops_items SET routing=$1 WHERE id=$2',['{}',routed.id]);
  const recovered=await api.dispatchWrite(owner,{
   action:'dispatch_reply',id:routed.id,channel:'gmail',body:'پاسخ به ورودی قدیمی',
   recipient:'auto@example.test',delivery_status:'sent',message_id:'unrouted-provider-test',
   sent_at:now,sourceUrl:'https://example.test/mail',
  },{from:'sender@example.test'});
  assert.equal(recovered.delivery_status,'sent');
  const support=await api.dispatchCreate(owner,{title:'Routine question',sourceBody:'Question',family:'A18',
   channel:'gmail',direction:'inbound',email:'mail-fixture@example.test',sourceKey:'gmail:synapticsite:1234567890abcdef'},true);
  assert.deepEqual((await api.operationsGmailKeys(owner,support.id)).slice(-1),['gmail:synapticsite:1234567890abcdef']);
  await assert.rejects(api.authorizeOperationsEmailReply(owner,support.id,['other@example.test']),{status:400});
  await api.authorizeOperationsEmailReply(owner,support.id,['mail-fixture@example.test']);
  const sent={action:'dispatch_reply',id:support.id,channel:'gmail',body:'Routine answer',recipient:'mail-fixture@example.test',
   delivery_status:'sent',message_id:'test-provider-id',sent_at:now,sourceUrl:'https://example.test/mail'};
  await api.dispatchWrite(owner,sent,{from:'sender@example.test'});
  assert.equal((await api.dispatchWrite(owner,sent,{from:'sender@example.test'})).replayed,true);
  const newMail=await api.dispatchCreate(owner,{title:'New mail',sourceBody:'New message',email:'mail-fixture@example.test',
   channel:'gmail',direction:'outbound',sourceKey:'ops-email:test-new-id',noContentMatch:true,delivery_status:'sent',message_id:'test-new-id'},true);
  const records=await sql.query("SELECT delivery_status,message_id FROM ops_communications WHERE request_id IN ($1,$2) AND direction='outbound' ORDER BY message_id",[support.id,newMail.id]);
  assert.deepEqual(records.rows,[{delivery_status:'sent',message_id:'test-new-id'},{delivery_status:'sent',message_id:'test-provider-id'}]);
  const encode=text=>Buffer.from(text).toString('base64url');
  const long='پیام اصلی: '+ 'الف'.repeat(25000);
  assert.equal(await api.fullGmailBody({id:'m',payload:{mimeType:'multipart/alternative',parts:[
   {mimeType:'text/plain',body:{attachmentId:'long'}},{mimeType:'text/html',body:{data:encode('<p>نسخه دیگر</p>')}},
  ]}},async id=>{assert.equal(id,'long');return encode(long)}),long);
  assert.equal(await api.fullGmailBody({id:'m',payload:{mimeType:'text/html',body:{data:encode('<style>x</style><p>سلام &amp; درود</p>')}}},async()=>''),'سلام & درود');

  await sql.query("INSERT INTO staff_records(id,kind,title,body,assignee,reviewer,created_by,updated_at,ref) VALUES('legacy','project','Legacy case','internal body',$1,$1,$1,$2,'INVOICE-32')",[manager.email,now]);
  const details={mother:{invoice_number:'INVOICE-32',customer:{name:'Fixture',phone:'',email:'old@fixture.test'},notes:'internal note',inventory:[
   {id:'sample1',name:'Fixture specimen',unit:'tube',events:[
    {stage:'intake',at:now,from:'Fixture',to:'Reception',quantity:2},
    {stage:'receive',at:now,from:'Reception',to:'Laboratory',quantity:2},
    {stage:'return_receive',at:now,from:'Laboratory',to:'Reception',quantity:1},
    {stage:'return_to_researcher',at:now,from:'Reception',to:'Fixture',quantity:1},
    {stage:'consume',at:now,quantity:1,notes:'internal consumption note'},
   ]},
  ],documents:[
   {id:'private',kind:'result_attachment',section:'report',file_name:'private.pdf'},
   {id:'shared',kind:'result_attachment',section:'report',file_name:'shared.pdf',researcher_shared:true,researcher_account:'recipient'},
  ]}};
  await sql.query("INSERT INTO staff_work_details(record_id,details) VALUES('legacy',$1)",[JSON.stringify(details)]);
  await sql.query("INSERT INTO staff_work_files(id,record_id,file_name,mime,size,object_key,created_by,created_at) VALUES('shared','legacy','shared.pdf','application/pdf',1,'fixture-private-key',$1,$2)",[manager.email,now]);
  const write=(person,body)=>api.writeMother(person,{id:'legacy',revision:1,key:'fixture-reservation',email:'researcher@fixture.test',confirmed:'on',action:'mother_researcher_access_reserve',...body},'https://fixture.test');
  await assert.rejects(write({manager:false,email:'staff@fixture.test'},{}),{status:403});
  await assert.rejects(write(manager,{confirmed:undefined}),{status:400});
  await write(manager,{});
  assert.equal((await write(manager,{})).replayed,true);
  assert.equal(await api.resultResearcherAccount('legacy'),null);
  for(const [id,email,hash,phone] of [
   ['recipient','researcher@fixture.test',null,'09120000000'],
   ['other','other@fixture.test','example','09120000001'],
  ]){
   await sql.query("INSERT INTO researcher_accounts(id,email,phone,first_name,last_name,profile,accepted_at,password_hash) VALUES($1,$2,$3,'Fixture','Account','{}',0,$4)",[id,email,phone,hash]);
  }
  assert.deepEqual(await api.readResearcherCases('recipient'),[]);
  assert.deepEqual(await api.readResearcherCases('other'),[]);
  await sql.query("UPDATE researcher_accounts SET password_hash='fixture-only' WHERE id='recipient'");
  const cases=await api.readResearcherCases('recipient');
  assert.equal(cases.length,1);
  assert.equal(cases[0].projects[0].id,'legacy');
  assert.equal(cases[0].description,'');
  assert.equal(cases[0].projects[0].finance.number,'INVOICE-32');
  assert.deepEqual(cases[0].projects[0].files.map(file=>file.id),['shared']);
  assert.deepEqual(cases[0].projects[0].samples.map(item=>item.group),['intake','lab','return','researcher']);
  assert.ok(!JSON.stringify(cases).includes('internal consumption note'));
  await sql.query('INSERT INTO researcher_sample_sheets(id,created_by,sheet,updated_at) VALUES($1,$2,$3,$4)',
   ['sample-sheet','researcher:recipient',JSON.stringify({invoice:'INVOICE-32',samples:[{name:'Registered specimen',count:'2'}]}),now]);
  assert.equal((await api.readResearcherSampleRegistrations('recipient'))[0].invoice,'INVOICE-32');
  assert.deepEqual(await api.readResearcherSampleRegistrations('other'),[]);
  assert.equal((await api.readResearcherCases('recipient')).length,1);
  assert.equal(await api.resultResearcherAccount('legacy'),'recipient');
  assert.equal(await api.researcherResultFile('other','legacy','shared'),null);
  assert.equal(await api.researcherResultFile('recipient','legacy','private'),null);
  assert.equal((await api.researcherResultFile('recipient','legacy','shared')).file_name,'shared.pdf');
  const payload={client:'Fixture',tax_bps:1000,lines:[{id:'one',description:'Fixture service',quantity:1,repeats:1,unit_price:100_000_000}]};
  await sql.query(`INSERT INTO finance_documents(id,number,kind,status,payload,created_by,created_at,updated_at)
   VALUES('billing-fixture','INVOICE-32','invoice','issued',$1,$2,$3,$3)`,[JSON.stringify(payload),manager.email,now]);
  await sql.query(`UPDATE staff_work_details SET details=jsonb_set(details::jsonb,'{mother,invoice_id}',to_jsonb($1::text))::text WHERE record_id='legacy'`,['billing-fixture']);
  for(const [id,amount,status] of [['one',100_000_000,'verified'],['two',200_000_000,'verified'],['pending',50_000_000,'reported']]){
   await sql.query(`INSERT INTO finance_transactions(id,kind,document_id,amount_rial,account,paid_at,status,created_by,created_at,updated_at)
    VALUES($1,'receipt','billing-fixture',$2,'fixture',$3,$4,$5,$3,$3)`,[id,amount,now,status,manager.email]);
  }
  const invoice=(await api.readResearcherCases('recipient'))[0].projects[0].finance;
  assert.equal(invoice.net,1_000_000_000);
  assert.equal(invoice.tax,100_000_000);
  assert.equal(invoice.total,1_100_000_000);
  assert.equal(invoice.paid,300_000_000);
  assert.equal(invoice.balance,800_000_000);
  assert.deepEqual(invoice.receipts.map(row=>row.status),['verified','reported','verified']);

  await sql.query(`INSERT INTO ops_items(id,source_key,category,subtype,title,source_type,source_url,source_at,source_labels,created_by,created_at,updated_at,routing)
   VALUES('online','online','scientific','fixture','Online order','fixture','',$1,$2,'fixture',$1,$1,$3)`,
   [now,JSON.stringify({website_form:'research_order',researcher_account_id:'other',scientific_order:JSON.stringify({kind:'lab',services:['hist'],client:{name:'Fixture'},hist:{jobs:[{sampleName:'Tissue X',stains:['H&E']}]}})}),JSON.stringify({laboratoryProjectId:'legacy'})]);
  assert.deepEqual(await api.readResearcherCases('recipient'),[]);
  for(const [id,direction,channel,sender,recipient,status,messageId] of [
   ['user-message','inbound','website','other@fixture.test','','received',''],
   ['sent-reply','outbound','gmail','staff@fixture.test','other@fixture.test','sent','message-id'],
   ['wrong-recipient','outbound','gmail','staff@fixture.test','recipient@fixture.test','sent','other-id'],
   ['saved-draft','outbound','gmail','staff@fixture.test','other@fixture.test','draft',''],
   ['internal-note','internal','website','other@fixture.test','','received',''],
  ]){
   await sql.query(`INSERT INTO ops_communications(id,request_id,source_key,direction,channel,sender,recipient,body,delivery_status,message_id,created_by,created_at)
    VALUES($1,'online',$1,$2,$3,$4,$5,$1,$6,$7,'fixture',$8)`,[id,direction,channel,sender,recipient,status,messageId,now]);
  }
  assert.deepEqual((await api.readResearcherCorrespondence('other')).map(item=>item.id),['sent-reply','user-message']);
  assert.deepEqual(await api.readResearcherCorrespondence('recipient'),[]);
  const phone=await api.dispatchCreate(owner,{title:'Phone inquiry',sourceBody:'Question by phone',family:'A18',
   channel:'phone',direction:'inbound',phone:'09120000000',sourceKey:'fixture:manual-phone'},true);
  await api.authorizeOperationsEmailReply(owner,phone.id,['typed@fixture.test']);
  const ticket=await api.dispatchCreate(owner,{title:'Ticket from the account',sourceBody:'Question from researcher',family:'A18',
   channel:'website',direction:'inbound',email:'other@fixture.test',sourceKey:'fixture:researcher-ticket'},true);
  await sql.query('UPDATE ops_items SET source_labels=$1 WHERE id=$2',
   [JSON.stringify({ticket_researcher_form:1,researcher_account_id:'other'}),ticket.id]);
  const portal={action:'dispatch_portal_reply',id:ticket.id,key:randomUUID(),body:'انجام شد'};
  await assert.rejects(api.authorizeOperationsEmailReply(owner,ticket.id,['other@fixture.test']),{status:409});
  await assert.rejects(api.dispatchWrite(owner,{...portal,id:phone.id}),{status:409});
  await api.dispatchWrite(owner,portal);
  await api.dispatchWrite(owner,portal);
  await assert.rejects(api.dispatchWrite(owner,{...portal,body:'اصلاح شد'}),{status:409});
  const portalReplies=await api.readResearcherCorrespondence('other',true);
  assert.deepEqual(portalReplies.map(({request_id,body,channel})=>[request_id,body,channel]),[[ticket.id,'انجام شد','website']]);
  assert.deepEqual(await api.readResearcherCorrespondence('recipient',true),[]);
  const online=(await api.readResearcherCases('other'))[0];
  assert.equal(online.projects[0].id,'legacy');
  assert.ok(online.orderReport.some(([_label,value])=>value.includes('H&E')));
  await sql.query("UPDATE ops_items SET routing='{}' WHERE id='online'");
  const unlinked=(await api.readResearcherCases('other'))[0];
  assert.equal(unlinked.projects.length,0);
  assert.deepEqual(unlinked.orderReport,online.orderReport);
  assert.deepEqual(unlinked.requestedServices,[{name:'H&E',quantity:'',unit:'',notes:'Tissue X'}]);
  const tokens={};
  for(const account of ['recipient','other']){
   const token=randomBytes(32).toString('base64url');
   tokens[account]=token;
   await sql.query('INSERT INTO researcher_sessions(token_hash,account_id,session_version,expires_at) VALUES($1,$2,0,$3)',
    [createHash('sha256').update(token).digest('hex'),account,Date.now()+60_000]);
  }
  const handover={stage:'delivery',sampleCode:'Fixture-1',storageMode:'۴ درجه سانتی‌گراد',location:'پذیرش پژوهشکده',
   storageDetails:'قفسه ۲',temperature:'',from:'Fixture',to:'Reception',date:'2026-12-03',clock:'10:15',quantity:'2.5',unit:'میلی‌گرم',condition:'سالم'};
  const key=randomUUID();
  const handoverRequest=(project='',body,keyOverride=key)=>new Request('https://fixture.test/api/researcher/handovers?case=online&project='+project,body?{
   method:'POST',headers:{origin:'https://fixture.test','content-type':'application/json','idempotency-key':keyOverride},body:JSON.stringify(body),
  }:undefined);
  assert.equal((await api.getHandovers(handoverRequest())).status,401);
  globalThis.__legacyResearcherTestSession=tokens.recipient;
  assert.equal((await api.postHandover(handoverRequest('',handover))).status,404);
  globalThis.__legacyResearcherTestSession=tokens.other;
  assert.equal((await api.postHandover(handoverRequest('',{...handover,date:'2026-02-31'}))).status,400);
  const added=await api.postHandover(handoverRequest('',handover));
  assert.equal(added.status,200);
  assert.equal((await added.json()).quantity,2.5);
  assert.equal((await api.postHandover(handoverRequest('',handover))).status,200);
  assert.equal((await api.postHandover(handoverRequest('',{...handover,condition:'changed'}))).status,409);
  assert.equal((await api.postHandover(handoverRequest('',{...handover,stage:'return'},randomUUID()))).status,200);
  assert.equal((await (await api.getHandovers(handoverRequest())).json()).rows.length,2);

  await sql.query("UPDATE ops_items SET routing=$1 WHERE id='online'",[JSON.stringify({laboratoryProjectId:'legacy'})]);
  assert.equal((await (await api.getHandovers(handoverRequest('legacy'))).json()).rows.length,2);
  globalThis.__legacyResearcherTestSession=tokens.recipient;
  assert.equal((await api.getHandovers(handoverRequest('legacy'))).status,404);
  delete globalThis.__legacyResearcherTestSession;
  assert.equal(await api.resultResearcherAccount('legacy'),'other');
  assert.equal(await api.researcherResultFile('recipient','legacy','shared'),null);
  assert.equal(await api.researcherResultFile('other','legacy','shared'),null);
  await assert.rejects(write(manager,{revision:2,key:'already-online'}),{status:409});
  await sql.query("UPDATE ops_items SET archived_at=$1 WHERE id='online'",[now]);
  assert.equal((await api.readResearcherCases('recipient')).length,1);
  await assert.rejects(write(manager,{email:'other@fixture.test',revision:2,key:'changed'}),{status:409});
  await assert.rejects(write(manager,{revision:1,key:'stale-revoke',action:'mother_researcher_access_clear'}),{status:409});
  const uploadInvoice=(revision,share,contents='%PDF-1.4 fixture document')=>{
   const form=new FormData();
   form.set('id','legacy');form.set('revision',String(revision));form.set('kind','invoice');
   form.set('file',new File([contents],'research-invoice.pdf',{type:'application/pdf'}));
   if(share)form.set('share_researcher','on');
   return api.motherFile(new Request('https://fixture.test/api/lab-operations?view=mother',{method:'POST',body:form}),manager);
  };
  await assert.rejects(uploadInvoice(2,true,'not a PDF'),{status:400});
  const privateInvoice=await uploadInvoice(2,false);
  assert.equal(await api.researcherResultFile('recipient','legacy',privateInvoice.id,true),null);
  const sharedInvoice=await uploadInvoice(3,true);
  assert.equal(sharedInvoice.id,privateInvoice.id);
  assert.equal(files.size,1);
  const invoiceCases=await api.readResearcherCases('recipient');
  assert.deepEqual(invoiceCases[0].projects[0].invoices.map(file=>file.id),[sharedInvoice.id]);
  assert.equal((await api.researcherResultFile('recipient','legacy',sharedInvoice.id,true)).file_name,'research-invoice.pdf');
  assert.equal(await api.researcherResultFile('recipient','legacy',sharedInvoice.id),null);
  assert.equal(await api.researcherResultFile('other','legacy',sharedInvoice.id,true),null);
  await write(manager,{revision:4,key:'revoke',action:'mother_researcher_access_clear'});
  assert.deepEqual(await api.readResearcherCases('recipient'),[]);
  assert.equal(await api.researcherResultFile('recipient','legacy','shared'),null);
  assert.equal((await sql.query("SELECT COUNT(*)::int AS n FROM staff_records WHERE kind='project'")).rows[0].n,1);
 }finally{
  delete globalThis.__legacyResearcherTestDb;
  delete globalThis.__legacyResearcherTestBucket;
  await sql.close();
  await rm(directory,{force:true,recursive:true});
 }
});
