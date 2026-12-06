import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

export async function runQuoteEngine({db,database,h,call}){
  const owner='ekramiihamid@gmail.com',staff='staff:quotetest',other='staff:quoteother';
  const password='Synthetic-quote-password-123!';
  const logins={};
  for(const [username,email,permissions] of [
    ['owner',owner,['institute_admin']],['quotetest',staff,['quote_ops','customer_ops']],['quoteother',other,['quote_ops']],
  ]){
    const salt='synthetic-'+username;
    await db.prepare("INSERT INTO staff_members(email,name,role) VALUES(?,?,'employee')").bind(email,'Synthetic').run();
    await db.prepare("INSERT INTO staff_accounts(username,member_id,password_hash,salt,must_change,permissions,updated_at) VALUES(?,?,?,?,0,?,'2026-01-01')")
      .bind(username,email,await h.passwordHash(password,salt),salt,JSON.stringify(permissions)).run();
    const res=await call(h.login,{username,password});
    assert.equal(res.res.status,200);
    logins[email]=res.cookie;
  }
  const route=async (user,body,expected=200)=>{
    const result=await call(body===undefined?h.quoteGet:h.quotePost,body,{path:'/api/quote-engine',cookie:logins[user]});
    assert.equal(result.res.status,expected,JSON.stringify(result.data));
    return result.data;
  };
  assert.equal((await database.query("SELECT relrowsecurity FROM pg_class WHERE relname='quote_engine_versions'")).rows[0].relrowsecurity,true);
  await route(undefined,undefined,403);
  await route(staff,{action:'import_catalog',raw:'{}'},403);
  await route(owner,{action:'import_catalog',raw:'{}'},400);
  const catalog=process.env.SYNAPSE_QUOTE_TEST_CATALOG;
  if(catalog){
    await route(owner,{action:'import_catalog',raw:await readFile(catalog,'utf8')});
    const result=await route(staff);
    assert.equal(result.services.filter(s=>['AN','HP','CEL','MO','WB','EL'].includes(s.domain)).length,620);
    assert.equal(result.services.find(s=>s.code==='AN-001').rate,2200000);
    assert.equal(result.services.find(s=>s.code==='CEL-001').rate,null);
    const chain=h.matchQuote('qPCR SYBR RNA\nژن‌های هدف: GAPDH, IL6\nژن مرجع: GAPDH\nتعداد نمونه: ۱۰\nتعداد واکنش: ۴۰\nMO-015 انجام شده',result.services,[]);
    assert.equal(chain.rows.find(s=>s.code==='MO-027').quantity,96);
    assert.equal(chain.rows.find(s=>s.code==='MO-042').quantity,40);
    assert.equal(chain.rows.some(s=>s.code==='MO-015'),false);
  }
  if(process.env.SYNAPSE_QUOTE_TEST_TEMPLATE){
    await route(owner,{action:'import_template',base64:(await readFile(process.env.SYNAPSE_QUOTE_TEST_TEMPLATE)).toString('base64')});
    assert.equal((await route(staff)).templateReady,true);
  }
  const settings=(await route(owner)).footer;
  assert.match(settings.text,/ثبت و ارسال مستندات پرداخت/);
  await route(staff,{action:'save_footer',version:settings.version,footer:'مجاز نیست'},403);
  const updatedFooter=await route(owner,{action:'save_footer',version:settings.version,footer:settings.text+'\nشرط آزمایشی جدید'});
  assert.equal((await route(staff)).footer.version,updatedFooter.version);
  await route(owner,{action:'save_footer',version:settings.version,footer:'نسخه قدیمی'},409);
  const proposal=await route(staff,{action:'propose_service',code:'OTH-TEST',title:'خدمت فرضی',domain:'OTHER',
    unit:'نمونه',description:'توضیح آزمایشی',rate:200000,validFrom:'2000-01-01',source:'Synthetic fixture'});
  assert.equal((await route(staff)).services.some(s=>s.code===proposal.id),false);
  await route(staff,{action:'approve_memory',kind:'service',id:proposal.id,version:proposal.version},403);
  await route(owner,{action:'approve_memory',kind:'service',id:proposal.id,version:proposal.version});
  assert.equal((await route(staff)).services.some(s=>s.code===proposal.id),true);
  const caseId='quote-test-case';
  await db.prepare("INSERT INTO staff_records(id,kind,title,body,assignee,reviewer,created_by,updated_at,ref) VALUES(?,'project','Synthetic case','',?,?,?,'2026-01-01','FIXTURE')")
    .bind(caseId,staff,owner,staff).run();
  await db.prepare("INSERT INTO staff_work_details(record_id,details) VALUES(?,?)").bind(caseId,JSON.stringify({mother:{customer_name:'Synthetic client'}})).run();
  assert.equal((await route(staff,{action:'case',caseId})).title,'Synthetic case');
  const draft={action:'save',id:'quote-fixture',version:0,caseId,discount:0,bps:1000,fullPayment:true,
    lines:[{code:'OTH-TEST',title:'خدمت فرضی',domain:'OTHER',unit:'نمونه',quantity:2,rate:200000,notes:''}]};
  const saved=await route(staff,draft);
  assert.equal(saved.version,1);
  assert.match(saved.footer,/شرط آزمایشی جدید/);
  assert.match(saved.footer,/در خلاصه مالی درج شده است/);
  assert.equal((await route(staff)).quotes[0].totals.total,440000);
  assert.equal((await route(other)).quotes.length,0);
  for(const [format,signature] of [['pdf','%PDF'],['xlsx','PK']]){
    const get=await call(h.quoteGet,undefined,{path:'/api/quote-engine?id='+saved.id+'&format='+format,cookie:logins[staff]});
    assert.equal(get.res.status,200);
    assert.ok(Buffer.from(await get.res.arrayBuffer()).toString('ascii',0,4).startsWith(signature));
  }
  await route(staff,{action:'send',id:saved.id,version:1,sender:'unknown'},403);
  await route(owner,{action:'send',id:saved.id,version:1,sender:'unknown'},400);
  await route(staff,draft,409);
  await route(staff,{...draft,id:'manual-priced',lines:[{...draft.lines[0],code:'MAN-TEST'}]},400);
  const manual=await route(owner,{...draft,id:'manual-priced-owner',lines:[{...draft.lines[0],code:'MAN-TEST',rate:8000000}]});
  assert.equal((await route(owner)).quotes.find(q=>q.id===manual.id).totals.subtotal,16000000);
  const updated=await route(staff,{...draft,version:saved.version,lines:[{...draft.lines[0],rate:250000}]});
  assert.equal((await route(staff)).quotes.find(q=>q.version===updated.version).totals.subtotal,500000);
  const demo=await call(h.quoteGet,undefined,{path:'/api/quote-engine?id=sample&format=pdf',cookie:logins[staff]});
  assert.equal(demo.res.status,200);
  assert.equal(Buffer.from(await demo.res.arrayBuffer()).toString('ascii',0,4),'%PDF');
  const match=h.matchQuote('خدمت فرضی\nOTH-TEST انجام شده',(await route(staff)).services,[]);
  assert.equal(match.rows.length,0);
  assert.equal(h.quoteTotals(draft.lines,0,1000,true).total,396000);
  console.log('Quote engine: private registry, role gates, persistent versions, exact tariffs, linked case and discount checks passed.');
}
