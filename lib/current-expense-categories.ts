import {db} from './staff-server';
import {approvePetty,canAuditPetty} from './petty-policy';
import {currentExpenseCategories} from './current-expense-policy';
import {PettyError,pettyEvent} from './petty-server';
import {pettyJSON} from './petty-funds';

export async function expenseCategories() {
  const saved=await db().prepare("SELECT value FROM finance_settings WHERE id='petty-expense-categories'").first<any>();
  const settings=pettyJSON(saved?.value);
  return {revision: settings.revision || 0, items: settings.items || currentExpenseCategories};
}

export async function saveExpenseCategories(user: any,body: any) {
  if(!approvePetty(user)&&!canAuditPetty(user))throw new PettyError('مدیریت سرفصل‌ها به دسترسی مالی نیاز دارد.',403);
  const items=Array.isArray(body.items)?body.items.map((item:any)=>typeof item==='string'?item.trim():''):[];
  if(!items.length||items.length>60||items.some((item:string)=>!item||item.length>120)||new Set(items).size!==items.length) {
    throw new PettyError('سرفصل‌ها باید معتبر و بدون تکرار باشند.');
  }
  const old=await expenseCategories();
  if(body.revision!==old.revision)throw new PettyError('نسخهٔ سرفصل‌ها تغییر کرده است. دوباره بارگیری کنید.',409);
  const next=JSON.stringify({revision:old.revision+1,items});
  const ts=new Date().toISOString();
  const write=old.revision
    ? db().prepare("UPDATE finance_settings SET value=?,updated_by=?,updated_at=? WHERE id='petty-expense-categories' AND json_extract(value,'$.revision')=?")
      .bind(next,user.email,ts,old.revision)
    : db().prepare("INSERT INTO finance_settings(id,value,updated_by,updated_at) VALUES('petty-expense-categories',?,?,?) ON CONFLICT(id) DO NOTHING")
      .bind(next,user.email,ts);
  const [result]=await db().batch([write,pettyEvent('petty-expense-categories',user.email,'fin07:categories-updated',{before:old.items,after:items},true)]);
  if(!result.meta.changes)throw new PettyError('سرفصل‌ها هم‌زمان تغییر کردند.',409);
  return {ok:true};
}
