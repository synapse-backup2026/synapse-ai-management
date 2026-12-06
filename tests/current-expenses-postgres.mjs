import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createElement} from 'react';

export async function runCurrentExpenses({db,database,h,call,requests,origin,renderToStaticMarkup,directory}) {
  const custodian='staff:expense-custodian', owner='ekramiihamid@gmail.com', accountant='staff:accountant', stranger='staff:outsider';
  const finance='staff:finance-operator';
  const date='1405/09/15', period='1405-09', fund='fixture-office';
  const passwords='FixturePass789';
  const before=await database.query("SELECT relrowsecurity FROM pg_class WHERE relname='petty_receipt_documents'");
  assert.equal(before.rows[0].relrowsecurity,true);
  const sessions={};
  for(const [username,email,permissions] of [
    ['owner',owner,['institute_admin']],['expense-custodian',custodian,['petty_cash']],
    ['accountant',accountant,[]],['outsider',stranger,['petty_cash']],
    ['finance-operator',finance,['finance_ops','finance_approve']],
  ]){
    const salt='fixture-'+username;
    await db.prepare("INSERT INTO staff_members(email,name,role) VALUES(?,?,'employee')").bind(email,username==='owner'?'رئیس پژوهشکده':'کارمند آزمایشی').run();
    await db.prepare("INSERT INTO staff_accounts(username,member_id,password_hash,salt,must_change,permissions,updated_at) VALUES(?,?,?,?,0,?,'2026-01-01')")
      .bind(username,email,await h.passwordHash(passwords,salt),salt,JSON.stringify(permissions)).run();
    const res=await call(h.login,{username,password:passwords});
    assert.equal(res.res.status,200,JSON.stringify(res.data));
    sessions[email]=res.cookie;
  }
  const registry={revision:1,funds:[{id:fund,title:'صندوق دفتر مرکزی',unit:'دفتر مرکزی',owner_id:custodian,
    ceiling_rial:15000000,review_limit_rial:0,active:true,grants:[]}]};
  await db.prepare("INSERT INTO finance_settings(id,value,updated_by,updated_at) VALUES('petty-registry',?,?,'2026-01-01')")
    .bind(JSON.stringify(registry),owner).run();
  await db.prepare('INSERT INTO petty_periods(id,label,opening_rial,confirmed,note,updated_at,fund_id,period_key) VALUES(?,?,10000000,1,?, ?,?,?)')
    .bind('petty-period:'+fund+':'+period,period,'fixture','2026-12-06',fund,period).run();

  const send=(actor,b)=>call(h.pettyWrite,{fund_id:fund,period,key:randomUUID(),...b},{cookie:sessions[actor],path:'/api/petty-cash'});
  const read=(actor,params='')=>call(h.pettyRead,undefined,{cookie:sessions[actor],path:'/api/petty-cash?view=desk&'+params});
  const post=async(actor,b,status=200)=>{
    const result=await send(actor,b);
    assert.equal(result.res.status,status,b.action+' '+JSON.stringify(result.data));
    return result.data;
  };
  // The desk opens directly on the expense form even before a fund is configured.
  const layout=(model)=>renderToStaticMarkup(createElement(h.PettyDesk,{initialData:model}));
  const ownerDesk=(await read(owner)).data;
  const singleFundMarkup=layout(ownerDesk);
  assert.ok(singleFundMarkup.indexOf('ثبت درخواست هزینه جدید')<singleFundMarkup.indexOf('دفتر گردش تنخواه'));
  assert.doesNotMatch(singleFundMarkup,/صندوق ثبت<select/);
  assert.match(singleFundMarkup,/<details[^>]*><summary>فیلترهای بیشتر<\/summary>/);
  assert.match(singleFundMarkup,/aria-hidden="true"><td dir="ltr">A<\/td>/);
  const emptyMarkup=layout({...ownerDesk,funds:[],entries:[]});
  assert.match(emptyMarkup,/برای ثبت، یک صندوق فعال و مسئول آن را در تنظیمات تعریف کنید/);
  assert.match(emptyMarkup,/<button[^>]+disabled="">ثبت درخواست<\/button>/);
  const secondFund={...ownerDesk.funds[0],id:'other-fixture',title:'صندوق دوم آزمایشی'};
  assert.match(layout({...ownerDesk,funds:[...ownerDesk.funds,secondFund]}),/صندوق ثبت<select/);
  const entry=async id=>(await read(owner)).data.entries.find(r=>r.id===id);
  const reply=async(actor,id,action,rest={},status=200)=>
    post(actor,{action,id,revision:(await entry(id)).revision,...rest},status);
  const docs=async(actor,id,slot,bytes)=>{
    const data=new FormData();data.set('entry_id',id);data.set('slot',slot);
    if(bytes)data.set('file',new File([bytes],slot==='receipt'?'receipt.pdf':'invoice.png'));
    else data.set('remove','1');
    const req=new Request(origin+'/api/petty-cash/files',{method:'POST',headers:{origin,cookie:sessions[actor]},body:data});
    const res=await requests.run(req,()=>h.fileWrite(req));
    return {status:res.status,data:await res.json()};
  };
  const getFile=async(actor,id,inline=true)=>{
    const req=new Request(origin+'/api/petty-cash/files?id='+encodeURIComponent(id)+(inline?'&inline=1':''),{headers:{cookie:sessions[actor]}});
    return requests.run(req,()=>h.fileRead(req));
  };
  const draft={action:'fund_expense_request',date,description:'خرید کاغذ برای دفتر',category:'ملزومات اداری و نوشت‌افزار',vendor:'فروشگاه آزمایشی',amount_rial:1500000};
  await post(custodian,{...draft,action:'fund_save'},409);
  const {id}=await post(custodian,draft);
  assert.equal((await entry(id)).status,'submitted');
  await assert.rejects(db.prepare("UPDATE petty_entries SET status='authorized' WHERE id=?").bind(id).run(),/petty_current_expense_management_approval/);
  assert.equal((await read(owner)).data.available_rial,10000000);
  await reply(custodian,id,'fund_expense_pay',{paid_at:'2026-12-06',method:'bank'},409);
  await reply(accountant,id,'fund_expense_authorize',{},403);
  await reply(owner,id,'fund_expense_authorize');
  assert.equal((await read(owner)).data.funds[0].summary.committed_rial,1500000);
  assert.equal((await read(owner)).data.available_rial,10000000);
  await reply(custodian,id,'fund_expense_request',{...draft,amount_rial:1600000});
  assert.equal((await entry(id)).status,'submitted');
  await reply(owner,id,'fund_expense_authorize');
  await reply(custodian,id,'fund_expense_pay',{paid_at:'2026-12-06',method:'bank'});
  assert.equal((await read(owner)).data.available_rial,8400000);
  assert.equal((await read(owner,'q=نامربوط')).data.available_rial,8400000);
  await reply(custodian,id,'fund_expense_documents',{submit:true,receipt_number:'TEST-01'});
  await reply(accountant,id,'fund_expense_finalize',{},409);
  const picture=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a9ZkAAAAASUVORK5CYII=','base64');
  const voucher=Buffer.from('%PDF-1.7\nSynthetic receipt fixture\n%%EOF','utf8');
  assert.equal((await docs(custodian,id,'invoice','invalid bytes')).status,400);
  const first=await docs(custodian,id,'invoice',picture);
  assert.equal(first.status,200,JSON.stringify(first.data));
  const second=await docs(custodian,id,'receipt',voucher);
  assert.equal(second.status,200,JSON.stringify(second.data));
  const pictureAgain=await getFile(accountant,first.data.id);
  assert.equal(pictureAgain.status,200);
  assert.match(pictureAgain.headers.get('content-disposition'),/^inline/);
  assert.deepEqual(Buffer.from(await pictureAgain.arrayBuffer()),picture);
  assert.equal((await getFile(stranger,first.data.id)).status,404);
  assert.deepEqual(Buffer.from(await (await getFile(owner,second.data.id)).arrayBuffer()),voucher);
  assert.equal((await docs(custodian,id,'invoice',null)).status,200);
  assert.equal((await getFile(custodian,first.data.id)).status,404);
  const replacement=await docs(custodian,id,'invoice',picture);
  assert.equal(replacement.data.id,first.data.id);
  await reply(custodian,id,'fund_expense_finalize',{},403);
  await reply(accountant,id,'fund_expense_finalize');
  assert.equal((await entry(id)).status,'approved');
  assert.equal((await docs(custodian,id,'invoice',null)).status,403);
  const journal=await db.prepare("SELECT lines FROM finance_journal WHERE source_key=?").bind('petty-expense:'+id).first();
  assert.deepEqual(JSON.parse(journal.lines),[
    {account:'expense',debit:1600000,credit:0},{account:'petty_fund',debit:0,credit:1600000},
  ]);
  assert.equal((await entry(id)).movement.balance,8400000);
  const close=async(actor,action,rest={},status=200)=>{
    const state=(await read(owner)).data.funds[0];
    return post(actor,{action,revision:state.revision,reason:'صورت جلسه آزمون',
      evidence_url:'https://fixture.test/minutes',...rest},status);
  };
  const visual=process.env.SYNAPSE_PETTY_PREVIEW_HTML;
  if(visual){
    await post(custodian,{...draft,description:'تعمیر چاپگر دفتر',amount_rial:850000});
    const secondRequest=await post(custodian,{...draft,description:'خرید اقلام آبدارخانه',amount_rial:720000,category:'آبدارخانه و پذیرایی'});
    await reply(owner,secondRequest.id,'fund_expense_authorize');
    const model=(await read(owner)).data;
    const markup=renderToStaticMarkup(createElement(h.PettyDesk,{initialData:model}));
    const css=await readFile(join(directory,'handlers.css'),'utf8');
    const appCss=await readFile('app/globals.css','utf8');
    await writeFile(visual,'<!doctype html><html dir="rtl" lang="fa"><meta charset="utf-8"><title>پیش‌نمایش تنخواه</title><style>'+
      appCss+'\n'+css+'\nbody{font-family:Tahoma,Arial,sans-serif;background:#f3f6fa;padding:1.2rem}main{display:grid}</style>'+markup+'</html>');
    const remaining=model.entries.filter(r=>r.id!==id);
    for(const row of remaining){
      await db.prepare("UPDATE petty_entries SET status='rejected',entry_meta='{}' WHERE id=?").bind(row.id).run();
      await db.prepare("UPDATE petty_entries SET status='void' WHERE id=?").bind(row.id).run();
    }
  }
  await close(custodian,'fund_settlement_request',{observed_rial:8400000,disposition:'carry'});
  await close(owner,'fund_settle',{},403);
  await close(accountant,'fund_settlement_verify');
  await close(accountant,'fund_settle',{},403);
  await close(owner,'fund_settle');
  assert.equal((await read(owner,'period='+period)).data.funds[0].summary.settled,true);
  assert.deepEqual(Buffer.from(await (await getFile(owner,first.data.id)).arrayBuffer()),picture);
  await post(custodian,draft,409);
  assert.equal((await read(owner,'period=1405-10')).data.available_rial,8400000);
  const closed=(await read(owner,'period='+period)).data.funds[0];
  await post(owner,{action:'fund_carry',revision:closed.revision,next_period:'1405-10',reason:'آزمون',evidence_url:'https://fixture.test/minutes'},409);
  const newPeriod='1405-10', newDate='1405/10/02';
  const returned=await post(custodian,{action:'fund_request',kind:'return',amount_rial:300000,
    period:newPeriod,date:newDate,reason:'استرداد آزمایشی'});
  await reply(owner,returned.id,'fund_return_authorize',{period:newPeriod});
  assert.equal((await read(owner,'period='+newPeriod)).data.funds[0].summary.committed_rial,300000);
  const charge=await post(custodian,{action:'fund_charge',period:newPeriod,date:newDate,
    amount_rial:900000,reason:'شارژ آزمایشی',due:'2026-12-27',source:'bank',receipt_number:'PR-1'});
  assert.ok(charge.payment_request_id);
  assert.equal((await entry(charge.id)).status,'submitted');
  await reply(owner,charge.id,'fund_charge_authorize',{period:newPeriod},409);
  await reply(finance,charge.id,'fund_charge_review',{period:newPeriod,reason:'بررسی شارژ آزمایشی'});
  await reply(finance,charge.id,'fund_charge_authorize',{period:newPeriod},403);
  await reply(owner,charge.id,'fund_charge_authorize',{period:newPeriod});
  assert.equal((await entry(charge.id)).status,'authorized');
  const exportRequest=new Request(origin+'/api/petty-cash?format=xlsx&period='+period,{headers:{cookie:sessions[owner]}});
  const workbook=await requests.run(exportRequest,()=>h.pettyRead(exportRequest));
  assert.equal(workbook.status,200);
  assert.equal(Buffer.from(await workbook.arrayBuffer()).subarray(0,2).toString(),'PK');
  assert.equal((await read(owner,'period='+newPeriod)).data.available_rial,8400000);
  await post(custodian,{action:'fund_categories',revision:0,items:['سرفصل آزمایشی']},403);
  await post(accountant,{action:'fund_categories',revision:0,items:['سرفصل آزمایشی']});
  assert.deepEqual((await read(owner)).data.categorySettings.items,['سرفصل آزمایشی']);
  await post(accountant,{action:'fund_categories',revision:0,items:['نسخه قدیمی']},409);
  console.log('PASS current expenses: isolated PostgreSQL migrations, role checks, balance, approval invalidation, payment, document integrity, replacement, accounting and month close.');
}
