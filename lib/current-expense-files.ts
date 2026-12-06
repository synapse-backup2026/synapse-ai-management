import {Buffer} from 'node:buffer';
import {db, json} from './staff-server';
import {pettyEntry, PettyError, pettyEvent} from './petty-server';
import {periodId, pettyPeriodLock, pettyRegistry, writePettyFund} from './petty-funds';
import {expenseReceiptLimit, receiptContentType} from './current-expense-policy';
import {digest} from './staff-auth';

export async function writeExpenseDocument(u: any, form: FormData) {
  const slot = String(form.get('slot') || '');
  if (!['invoice', 'receipt'].includes(slot)) throw new PettyError('نوع پیوست معتبر نیست.');
  const e = await pettyEntry(u, String(form.get('entry_id') || ''));
  const registry = await pettyRegistry();
  const fund = registry.funds.find((row: any) => row.id === e.fund_id);
  const meta = JSON.parse(e.entry_meta || '{}');
  const currentExpense = meta.current_expense && e.kind === 'expense';
  const requestReceipt = e.kind === 'request' && ['charge', 'return'].includes(meta.request_kind) && slot === 'receipt';
  if (!writePettyFund(u, fund) || !((currentExpense &&
    ['submitted','authorized','paid','accounting','correction','rejected'].includes(e.status)) ||
    (requestReceipt && ['submitted','authorized','correction','rejected'].includes(e.status)))) {
    throw new PettyError('پیوست این ردیف قابل تغییر نیست.', 403);
  }
  const period = await db().prepare('SELECT * FROM petty_periods WHERE id=?')
    .bind(periodId(e.fund_id, e.period)).first<any>();
  if (!period || JSON.parse(period.period_meta || '{}').state === 'closed') throw new PettyError('ماه مالی بسته است.',409);
  const active = await db().prepare('SELECT file_id FROM petty_receipt_documents WHERE entry_id=? AND slot=? AND active=1')
    .bind(e.id, slot).first<any>();
  const file = form.get('file');
  const remove = form.get('remove') === '1';
  let id = active?.file_id;
  const ts = new Date().toISOString();
  const statements = [
    ...pettyPeriodLock(period, registry.revision),
    db().prepare('UPDATE petty_entries SET revision=revision+1,updated_at=? WHERE id=? AND revision=?')
      .bind(ts, e.id, e.revision),
    db().prepare("INSERT INTO petty_events(id,entry_id,actor,action,body,created_at) SELECT ?,NULL,'','','','' WHERE changes()!=1")
      .bind(crypto.randomUUID()),
    db().prepare('UPDATE petty_receipt_documents SET active=0 WHERE entry_id=? AND slot=? AND active=1')
      .bind(e.id, slot),
  ];
  if (!remove) {
    if (!(file instanceof File) || !file.size || file.size > expenseReceiptLimit) {
      throw new PettyError('فایل غیرخالی تا ۸ مگابایت انتخاب کنید.',413);
    }
    const bytes = await file.arrayBuffer();
    const mime = receiptContentType(file.name, new Uint8Array(bytes));
    if (!mime) throw new PettyError('تصویر JPG یا PNG یا سند PDF معتبر انتخاب کنید.');
    const hash = Buffer.from(await crypto.subtle.digest('SHA-256', bytes)).toString('hex');
    const existing = await db().prepare(`SELECT f.id,d.slot FROM petty_files f
      LEFT JOIN petty_receipt_documents d ON d.file_id=f.id WHERE f.entry_id=? AND f.content_hash=?`)
      .bind(e.id, hash).first<any>();
    if (existing && existing.slot !== slot) throw new PettyError('این فایل قبلاً به‌عنوان مدرک دیگری ثبت شده است.');
    if (existing && existing.id === active?.file_id) return json({ok:true,id:existing.id,duplicate:true});
    id = existing?.id || 'petty-file:'+await digest(e.id+':'+hash);
    if (existing) {
      statements.push(db().prepare('UPDATE petty_receipt_documents SET active=1 WHERE file_id=?').bind(id));
    } else {
      const name = file.name.replace(/[\r\n/\\]/g,'_').slice(0,240);
      statements.push(db().prepare(`INSERT INTO petty_files(id,entry_id,file_name,mime,size,object_key,
        created_by,created_at,content_hash) VALUES(?,?,?,?,?,?,?,?,?)`)
        .bind(id,e.id,name,mime,file.size,'database:'+id,u.email,ts,hash));
      statements.push(db().prepare('INSERT INTO petty_receipt_documents(file_id,entry_id,slot,payload) VALUES(?,?,?,?)')
        .bind(id,e.id,slot,Buffer.from(bytes).toString('base64')));
    }
  } else if (!active) return json({ok:true});
  statements.push(pettyEvent(e.id,u.email,remove?'receipt-removed':'receipt-saved',
    {file_id:id,previous:active?.file_id,slot}));
  try { await db().batch(statements); }
  catch (error: any) {
    if (error?.code === '23502' || error?.code === '23505' || /constraint/i.test(error?.message || '')) {
      throw new PettyError('ردیف یا پیوست هم‌زمان تغییر کرد. دوباره تلاش کنید.',409);
    }
    throw error;
  }
  return json({ok:true,id});
}
