import {pettyJSON, pettySum, fundSummary} from './petty-funds';

export function pettyLedger(all: any[], periods: any[]) {
  const balances = new Map<string, {debit: number, credit: number, balance: number | null}>();
  const groups = new Map<string, any[]>();
  for (const row of all) {
    const key = row.fund_id + ':' + row.period;
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  for (const [key, entries] of groups) {
    const period = periods.find(p => p.fund_id + ':' + (p.period_key || p.id) === key);
    let balance = fundSummary(entries, period).opening_rial;
    const effectiveDate = (row: any) => pettyJSON(row.entry_meta).paid_recorded_at || row.created_at;
    const cashOrigins = new Set<string>();
    const cashAmounts = new Map<string, number>();
    for (const row of entries) {
      const m = pettyJSON(row.entry_meta);
      if (row.kind === 'expense' && !m.personal && (m.cash_spent || row.status === 'legacy' || row.status === 'approved')) {
        const key = m.cash_origin || row.id;
        cashAmounts.set(key, Math.max(cashAmounts.get(key) || 0, m.cash_amount ?? row.amount_rial));
      }
    }
    for (const row of [...entries].sort((a,b) => effectiveDate(a).localeCompare(effectiveDate(b)) || a.id.localeCompare(b.id))) {
      const m = pettyJSON(row.entry_meta);
      let debit = 0, credit = 0;
      if (row.kind === 'charge' && row.status === 'approved') {
        debit = Math.max(row.amount_rial, 0);
        credit = Math.max(-row.amount_rial, 0);
      } else if (row.kind === 'expense' && !m.personal && (m.cash_spent || row.status === 'legacy' || row.status === 'approved')) {
        const origin = m.cash_origin || row.id;
        if (!cashOrigins.has(origin)) credit = cashAmounts.get(origin) || 0;
        cashOrigins.add(origin);
      }
      if (balance !== null) balance = pettySum([balance, debit, -credit]);
      balances.set(row.id, {debit, credit, balance});
    }
  }
  return balances;
}
