import {db} from './staff-server';
import {str, day} from './finance-policy';
import {normalizeCashDate, moneyInteger, approvePetty, canAuditPetty} from './petty-policy';
import {fundOwner, fundSummary, pettyJSON, pettyPeriodLock, writePettyFund} from './petty-funds';
import {pettyPurchasePosting} from './payment-requests';
import {PettyError} from './petty-server';
import {expenseCategories} from './current-expense-categories';

function requireState(ok: unknown, message: string, status = 409): asserts ok {
  if (!ok) throw new PettyError(message, status);
}

export async function writeCurrentExpense(context: {
  u: any, b: any, fund: any, period: any, registry: any, old: any, eventId: string, request: string,
}) {
  const {u, b, fund, period, registry, old, eventId, request} = context;
  const ts = new Date().toISOString();
  const writer = writePettyFund(u, fund);
  const president = fundOwner(u);
  const accountant = approvePetty(u) || canAuditPetty(u);
  const meta = pettyJSON(old?.entry_meta);
  const id = old?.id || eventId.replace('fin07:', 'petty:');
  const extra = [];
  let status = old?.status || 'submitted';
  let {date, category, description, amount_rial: amount} = old || {};
  let publicNote = '';

  if (b.action === 'fund_expense_request') {
    requireState(writer, 'ثبت درخواست در این صندوق مجاز نیست.', 403);
    requireState(!old || (meta.current_expense && !meta.paid_at &&
      ['submitted','authorized','correction','rejected'].includes(status)), 'درخواست در این مرحله قابل ویرایش نیست.');
    requireState(moneyInteger(b.amount_rial) && ((await expenseCategories()).items.includes(b.category)||old?.category===b.category) &&
      str(b.description, 8000, true) && str(b.vendor, 180, true) && str(b.receipt_number || '', 180),
      'مبلغ، سرفصل، شرح و طرف حساب را کامل کنید.', 400);
    try { date = normalizeCashDate(b.date).date; }
    catch { throw new PettyError('تاریخ درخواست معتبر نیست.'); }
    requireState(date.startsWith(period.period_key.replace('-', '/')), 'تاریخ در ماه این درخواست نیست.');
    category = b.category;
    description = b.description.trim();
    amount = b.amount_rial;
    const vendor = b.vendor.trim();
    const personal = b.funding === 'personal';
    const changed = !old || date !== old.date || category !== old.category ||
      description !== old.description || amount !== old.amount_rial || vendor !== meta.vendor || personal !== !!meta.personal;
    Object.assign(meta, {current_expense: true, vendor, receipt_number: b.receipt_number || '', personal, unit: fund.unit});
    if (changed || status !== 'authorized') {
      if (meta.management_approval) meta.prior_management_approval = meta.management_approval;
      delete meta.management_approval;
      status = 'submitted';
    }
    publicNote = status === 'authorized' ? 'شماره سند به‌روز شد.' : 'درخواست برای تأیید مدیریت ثبت شد.';
  } else {
    requireState(old && meta.current_expense && old.kind === 'expense', 'درخواست هزینه پیدا نشد.', 404);
    if (b.action === 'fund_expense_authorize' || b.action === 'fund_expense_reject') {
      requireState(president, 'این تصمیم فقط با حساب رئیس پژوهشکده مجاز است.', 403);
      requireState(status === 'submitted', 'درخواست در انتظار تأیید نیست.');
      if (b.action === 'fund_expense_reject') {
        requireState(str(b.reason, 4000, true), 'دلیل رد درخواست را وارد کنید.', 400);
        status = 'rejected';
        publicNote = b.reason;
      } else {
        const entries = (await db().prepare('SELECT * FROM petty_entries WHERE fund_id=? AND period=?')
          .bind(fund.id, period.period_key).all()).results;
        const summary = fundSummary(entries, period);
        requireState(meta.personal || summary.free_rial !== null && amount <= summary.free_rial,
          'مانده آزاد صندوق برای این درخواست کافی یا مشخص نیست.');
        meta.management_approval = {by: u.email, at: ts};
        status = 'authorized';
        publicNote = 'رئیس پژوهشکده درخواست را برای اقدام تأیید کرد.';
      }
    } else if (b.action === 'fund_expense_pay') {
      requireState(writer, 'ثبت پرداخت در این صندوق مجاز نیست.', 403);
      requireState(status === 'authorized' && meta.management_approval, 'تأیید مدیریت پیش از پرداخت لازم است.');
      requireState(day(b.paid_at) && b.paid_at && normalizeCashDate(b.paid_at).period === period.period_key &&
        ['cash', 'bank', 'card'].includes(b.method), 'تاریخ پرداخت در همین ماه و روش پرداخت را وارد کنید.', 400);
      if (!meta.personal) {
        const records = (await db().prepare('SELECT * FROM petty_entries WHERE fund_id=? AND period=?')
          .bind(fund.id, period.period_key).all()).results;
        const summary = fundSummary(records, period);
        requireState(summary.available_rial !== null && amount <= summary.available_rial, 'مانده نقدی صندوق کافی نیست.');
      }
      Object.assign(meta, {paid_at: b.paid_at, paid_recorded_at: ts, paid_by: u.email,
        payment_method: b.method, cash_spent: !meta.personal});
      status = 'paid';
      publicNote = 'پرداخت انجام‌شده ثبت شد.';
    } else if (b.action === 'fund_expense_documents') {
      requireState(writer && meta.paid_at && ['paid','correction','accounting'].includes(status),
        'تکمیل مدارک در این مرحله مجاز نیست.', 403);
      requireState(str(b.receipt_number || '', 180) && str(b.no_receipt_reason || '', 2000), 'مشخصات سند معتبر نیست.', 400);
      Object.assign(meta, {receipt_number: b.receipt_number || '', no_receipt_reason: b.no_receipt_reason || ''});
      if (b.submit) {
        status = 'accounting';
        publicNote = 'مدارک برای حسابداری ارسال شد.';
      } else publicNote = 'مشخصات مدارک به‌روز شد.';
    } else if (b.action === 'fund_expense_finalize' || b.action === 'fund_expense_correct') {
      requireState(accountant && u.email !== old.created_by && u.email !== meta.paid_by,
        'بررسی مستقل حسابداری لازم است.', 403);
      requireState(status === 'accounting' && meta.paid_at && meta.management_approval, 'درخواست آماده بررسی حسابداری نیست.');
      if (b.action === 'fund_expense_correct') {
        requireState(str(b.reason, 4000, true), 'دلیل اصلاح را وارد کنید.', 400);
        status = 'correction';
        publicNote = b.reason;
      } else {
        const slots = (await db().prepare('SELECT slot FROM petty_receipt_documents WHERE entry_id=? AND active=1')
          .bind(id).all()).results.map((file: any) => file.slot);
        requireState(slots.includes('invoice') && (slots.includes('receipt') ||
          meta.payment_method === 'cash' && meta.no_receipt_reason), 'فاکتور و فیش یا دلیل نبود فیش نقدی را تکمیل کنید.');
        const duplicate = await db().prepare(`SELECT a.id FROM petty_files a
          JOIN petty_receipt_documents d ON d.file_id=a.id AND d.active=1
          JOIN petty_files b ON b.content_hash=a.content_hash AND b.entry_id<>a.entry_id
          JOIN petty_receipt_documents e ON e.file_id=b.id AND e.active=1
          JOIN petty_entries record ON record.id=b.entry_id AND record.status='approved'
          WHERE a.entry_id=? AND a.content_hash<>'' LIMIT 1`).bind(id).first();
        requireState(!duplicate, 'این مدرک در یک سند قطعی دیگر ثبت شده است.');
        if (meta.purchase_id) {
          const posting = await pettyPurchasePosting(u, old);
          extra.push(...posting.statements);
          meta.accounting_nature = posting.nature;
        } else {
          const lines = [
            {account: 'expense', debit: amount, credit: 0},
            {account: meta.personal ? 'payable' : 'petty_fund', debit: 0, credit: amount},
          ];
          extra.push(db().prepare(`INSERT INTO finance_journal
            (id,source_key,date,description,lines,created_by,created_at) VALUES(?,?,?,?,?,?,?)`)
            .bind(crypto.randomUUID(), 'petty-expense:'+id, meta.paid_at, description, JSON.stringify(lines), u.email, ts));
          meta.accounting_nature = 'expense';
        }
        status = 'approved';
        meta.accounting_review = {by: u.email, at: ts};
        publicNote = 'سند حسابداری ثبت نهایی شد.';
      }
    } else throw new PettyError('عملیات درخواست هزینه معتبر نیست.');
  }

  const write = old
    ? db().prepare(`UPDATE petty_entries SET date=?,category=?,description=?,amount_rial=?,entry_meta=?,
        status=?,revision=revision+1,updated_at=? WHERE id=? AND revision=?`)
      .bind(date, category, description, amount, JSON.stringify(meta), status, ts, id, old.revision)
    : db().prepare(`INSERT INTO petty_entries(id,kind,period,date,category,description,amount_rial,
        owner_id,created_by,created_at,updated_at,fund_id,entry_meta,source_key,status)
        VALUES(?,'expense',?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .bind(id, period.period_key, date, category, description, amount, fund.owner_id, u.email, ts, ts,
        fund.id, JSON.stringify(meta), id, status);
  await db().batch([
    ...pettyPeriodLock(period, registry.revision),
    write,
    db().prepare("INSERT INTO petty_events(id,entry_id,actor,action,body,created_at) SELECT ?,NULL,'','','','' WHERE changes()!=1")
      .bind(eventId+':row'),
    db().prepare('INSERT INTO petty_events(id,entry_id,actor,action,body,created_at) VALUES(?,?,?,?,?,?)')
      .bind(eventId, id, u.email, 'fin07:'+b.action, JSON.stringify({request, result_id:id, before:old, status, public_note:publicNote}), ts),
    ...extra,
  ]);
  return {ok: true, id};
}
