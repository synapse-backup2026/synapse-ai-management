import {db} from './staff-server';
import {canAuditPetty,canPetty,approvePetty} from './petty-policy';
import {canFinance} from './finance-policy';
import {OWNER} from './staff-policy';
export const pettyJSON=(s:any)=>{try{return JSON.parse(s||'{}')}catch{return {}}};
export const fundOwner=(u:any)=>!!u&&u.email===OWNER&&u.manager&&!u.laboratory;
export async function pettyFundsReady(){return (await db().prepare('PRAGMA table_info(petty_entries)').all()).results.some((c:any)=>c.name==='fund_id')}
export async function pettyRegistry(){const r=await db().prepare("SELECT value FROM finance_settings WHERE id='petty-registry'").first<any>();return r?pettyJSON(r.value):{revision:0,funds:[]};}
export function fundGrant(u:any,f:any,scope:string){return !!u&&f?.grants?.some((g:any)=>g.member===u.email&&g.scopes?.includes(scope)&&(!g.expires_at||Number.isFinite(Date.parse(g.expires_at))&&Date.parse(g.expires_at)>Date.now()))}
export function readPettyFund(u:any,f:any){return canPetty(u)&&!!f&&(canFinance(u)||canAuditPetty(u)||f.owner_id===u.email||fundGrant(u,f,'read'))}
export function writePettyFund(u:any,f:any){return canPetty(u)&&f?.active&&!f.handoff?.pending&&(f.owner_id===u.email||fundGrant(u,f,'write')||canFinance(u))}
export function decidePettyFund(u:any,f:any){return approvePetty(u)&&(fundOwner(u)||fundGrant(u,f,'approve'))}
export const periodId=(fund:string,period:string)=>'petty-period:'+fund+':'+period;
export function pettySum(values:number[]){const n=values.reduce((s,v)=>s+BigInt(v),BigInt(0));if(n>BigInt(Number.MAX_SAFE_INTEGER)||n<BigInt(-Number.MAX_SAFE_INTEGER))throw Error('جمع تنخواه از دقت امن بیشتر است.');return Number(n);}
export function fundSummary(entries:any[],period:any){
 const live=entries.filter(e=>e.status!=='void'),cashGroups=new Map<string,number>();for(const e of entries.filter(e=>e.kind==='expense')){const m=pettyJSON(e.entry_meta);if(!m.personal&&(m.cash_spent||e.status==='legacy'||e.status==='approved')){const key=m.cash_origin||e.id;cashGroups.set(key,Math.max(cashGroups.get(key)||0,m.cash_amount??e.amount_rial));}}const personal_rial=pettySum(live.filter(e=>e.kind==='expense'&&pettyJSON(e.entry_meta).personal&&pettyJSON(e.entry_meta).paid_at).map(e=>Math.max(0,e.amount_rial-(pettyJSON(e.entry_meta).reimbursed_rial||0))));
 const committed_rial=pettySum(live.filter(e=>e.kind==='expense'&&e.status==='authorized'&&!pettyJSON(e.entry_meta).personal ||
  e.kind==='request'&&pettyJSON(e.entry_meta).request_kind==='return'&&['authorized','accounting'].includes(e.status)).map(e=>e.amount_rial));
 const returned_rial=pettySum(live.filter(e=>e.kind==='charge'&&e.status==='approved'&&e.amount_rial<0).map(e=>-e.amount_rial));
 const declaredCash=pettySum([...cashGroups.values()]),meta=pettyJSON(period?.period_meta),signed=(list:any[])=>{const n=list.reduce((s,e)=>s+BigInt(e.amount_rial),BigInt(0));if(n>BigInt(Number.MAX_SAFE_INTEGER)||n<BigInt(-Number.MAX_SAFE_INTEGER))throw Error('جمع تنخواه از دقت امن بیشتر است.');return Number(n)},deposited=signed(live.filter(e=>e.kind==='charge'&&e.status==='approved')),declared=declaredCash,accepted=signed(live.filter(e=>e.kind==='expense'&&!pettyJSON(e.entry_meta).personal&&(e.status==='approved'||pettyJSON(e.entry_meta).legacy_accepted))),historical=live.filter(e=>e.status==='legacy'&&!pettyJSON(e.entry_meta).legacy_accepted),open=live.filter(e=>(['submitted','correction','held','decision','authorized','paid','accounting'].includes(e.status)||e.status==='rejected'&&!pettyJSON(e.entry_meta).current_expense)||pettyJSON(e.entry_meta).issue?.state==='open'),known=!!period?.confirmed&&!historical.length,opening=known?period.opening_rial:null;
 return {opening_rial:opening,personal_rial,committed_rial,returned_rial,free_rial:known?pettySum([opening,deposited,-declared,-committed_rial]):null,deposited_rial:deposited,declared_rial:declared,accepted_rial:accepted,available_rial:known?pettySum([opening,deposited,-declared]):null,accountable_rial:known?pettySum([opening,deposited,-accepted]):null,unaccepted_rial:declared-accepted,pending:live.filter(e=>e.status==='submitted').length,open:open.length+historical.length+(declared!==accepted?1:0),discrepancies:live.filter(e=>pettyJSON(e.entry_meta).issue?.state==='open'||e.status==='legacy'&&!pettyJSON(e.entry_meta).legacy_accepted).length,settled:meta.state==='closed',historical_pending:historical.length};
}
// Every ledger mutation serializes against settlement and current fund authority.
export function pettyPeriodLock(p:any,registryRevision:number){const id=crypto.randomUUID();return [db().prepare("UPDATE petty_periods SET revision=revision+1,updated_at=? WHERE id=? AND revision=? AND COALESCE(json_extract(period_meta,'$.state'),'open')<>'closed' AND EXISTS(SELECT 1 FROM finance_settings WHERE id='petty-registry' AND json_extract(value,'$.revision')=?)").bind(new Date().toISOString(),p.id,p.revision,registryRevision),db().prepare("INSERT INTO petty_events(id,entry_id,actor,action,body,created_at) SELECT ?,NULL,'','','','' WHERE changes()!=1").bind(id)];}
// Request decisions stay canonical in FIN05; do not maintain a second approval state.
export async function projectPettyRequests(entries:any[]){const payables=new Map((await db().prepare("SELECT id,request_meta FROM finance_payables WHERE request_meta<>''").all()).results.map((p:any)=>[p.id,pettyJSON(p.request_meta)])),transactions=new Map((await db().prepare("SELECT id,status FROM finance_transactions WHERE kind='payment_return'").all()).results.map((t:any)=>[t.id,t.status]));const reimbursements=new Map<string,{id:string,amount:number}>();
 const personalEntries=new Set(entries.filter(e=>e.kind==='expense'&&pettyJSON(e.entry_meta).personal).map(e=>e.id));
 for(const [id,m] of payables){
  if(personalEntries.has(m.petty_expense_id))reimbursements.set(m.petty_expense_id,{id,amount:0});
 }
 if(reimbursements.size){
  const matched=new Map([...reimbursements.values()].map(item=>[item.id,item]));
  for(const t of (await db().prepare("SELECT payable_id,kind,amount_rial FROM finance_transactions WHERE status='verified' AND kind IN ('payment','payment_return')").all()).results){
   const item=matched.get(t.payable_id as string);
   if(item)item.amount=pettySum([item.amount,Number(t.amount_rial)*(t.kind==='payment'?1:-1)]);
  }
 }
 return entries.map(e=>{
 if(e.kind==='expense'&&reimbursements.has(e.id)){const reimbursement=reimbursements.get(e.id)!;
  return {...e,entry_meta:JSON.stringify({...pettyJSON(e.entry_meta),reimbursement_id:reimbursement.id,reimbursed_rial:reimbursement.amount})};}
 if(e.kind!=='request')return e;const m=pettyJSON(e.entry_meta),source:any=payables.get(m.payment_request_id);if(source){m.source_state=source.request_state;m.management_approval=source.approval||null;if(source.cash_proposal&&['pending','held','correction','reject'].includes(source.cash_proposal.state)){m.source_state='cash_'+source.cash_proposal.state;return {...e,status:source.cash_proposal.state==='pending'?'decision':source.cash_proposal.state==='held'?'held':'correction',entry_meta:JSON.stringify(m)};}if(['cancelled','rejected'].includes(source.request_state))return {...e,status:'void',entry_meta:JSON.stringify(m)};if(['draft','correction','review','approval','suspended'].includes(source.request_state))return {...e,status:source.request_state==='correction'?'correction':'submitted',entry_meta:JSON.stringify(m)};if(source.request_state==='approved')return {...e,status:e.status==='approved'?'approved':'authorized',entry_meta:JSON.stringify(m)};}const returned=transactions.get(m.return_transaction);if(returned==='void')return {...e,status:'void'};if(returned==='verified')return {...e,status:'approved'};return e;});}
