'use client';
import {memberResponsibility} from '../../lib/organizational-logins';
import {useRef,useState} from 'react';
import {Plus,RefreshCw} from 'lucide-react';
import {FinancialDetailDrawer,FinancialEmptyState,FinancialDecisionPanel} from './financial-ui';
import FinancialModal from './financial-modal';
import PersianDateInput from './persian-date-input';
import {bankMoney} from '../../lib/bank-money';
import {normalizeCashDate} from '../../lib/petty-policy';
import CurrentExpenseDetails,{ExpenseDocuments,expenseFileTypes} from './current-expense-details';
import {PettyLedgerTable,PettyGuide,PettyStats,entryStatus,fileUrl,toman} from './petty-ledger-view';
import {currentExpenseStatus} from '../../lib/current-expense-policy';
import styles from './petty-ledger.module.css';
import {financialToday,financialDate} from '../../lib/financial-calendar';
const states:any={draft:'پیش‌نویس',submitted:'منتظر بررسی',approved:'پذیرفته‌شده',correction:'تکمیل مدرک',rejected:'ردشده — نیازمند تعیین تکلیف',decision:'منتظر تصمیم مدیریت',held:'تعلیق',void:'رویداد اصلاح‌شده',legacy:'سابقه نیازمند بررسی',issue:'مغایرت باز',active:'صندوق‌های فعال'};
const evidenceFields=<><label>علت و نتیجه بررسی<textarea name="reason" required maxLength={4000}/></label><label>لینک سند یا صورت‌جلسه<input name="evidence_url" type="url" required placeholder="https://"/></label></>;
const fields=(e:any)=>Object.fromEntries(new FormData(e.currentTarget));
export default function PettyDesk({initialData}:any){
 const [data,setData]=useState(initialData),[filters,setFilters]=useState(initialData.filters),[selected,setSelected]=useState(''),[tab,setTab]=useState('details'),[form,setForm]=useState<any>(()=>makeForm('expense',initialData)),[periodPanel,setPeriodPanel]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[success,setSuccess]=useState(''),[registry,setRegistry]=useState<any>(initialData.registry),[settings,setSettings]=useState(false),[target,setTarget]=useState(''),[preview,setPreview]=useState<any>(null);const keys=useRef<Record<string,string>>({});
 const user=data.user,manager=user.mode==='management',finance=user.finance,e=data.entries.find((r:any)=>r.id===selected),f=data.funds.find((r:any)=>r.id===periodPanel),p=data.periods.find((r:any)=>r.id===f?.period_id),pageTitle='هزینه‌های جاری مرکز (تنخواه)';
 function query(next=filters){const q=new URLSearchParams({view:'desk',mode:user.mode});for(const[k,v]of Object.entries(next))if(v)q.set(k,String(v));return q;}
 async function refresh(next=filters){const r=await fetch('/api/petty-cash?'+query(next),{cache:'no-store'}),v:any=await r.json();if(!r.ok)throw Error(v.error);setData(v);setFilters(v.filters);if(v.registry)setRegistry(v.registry);}
 async function act(body:any){if(busy)return;setBusy(true);setError('');setSuccess('');const sig=JSON.stringify(body),key=keys.current[sig]||(keys.current[sig]=crypto.randomUUID());try{const r=await fetch('/api/petty-cash',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,key})}),v:any=await r.json();if(!r.ok)throw Error(v.error);await refresh();delete keys.current[sig];setSuccess((v.similar_warning?'ذخیره شد؛ مبلغ و تاریخ مشابه وجود دارد و باید بررسی شود. ':'ذخیره و بازخوانی شد')+(v.replayed?'؛ ثبت تکراری انجام نشد.':'.'));return v;}catch(err:any){setError(err.message);try{await refresh()}catch{}}finally{setBusy(false)}}
 const entryAction=(action:string,extra:any={})=>act({action,id:e.id,revision:e.revision,fund_id:e.fund_id,period:e.period,...extra}),periodAction=(action:string,extra:any={})=>act({action,fund_id:f.id,period:f.period,revision:f.revision,...extra});
 async function upload(file:File){if(busy)return;setBusy(true);setError('');try{const fd=new FormData();fd.set('entry_id',e.id);fd.set('file',file);const r=await fetch('/api/petty-cash/files',{method:'POST',body:fd}),v:any=await r.json();if(!r.ok)throw Error(v.error);await refresh();setSuccess(v.duplicate?'رسید قبلاً ذخیره شده است.':'رسید ذخیره شد.');}catch(err:any){setError(err.message)}finally{setBusy(false)}}
 async function report(format:string){if(busy)return;setBusy(true);setError('');try{const q=query();q.delete('view');q.set('format',format);const r=await fetch('/api/petty-cash?'+q);if(!r.ok){const v:any=await r.json();throw Error(v.error)}const url=URL.createObjectURL(await r.blob()),a=document.createElement('a');a.href=url;a.download='SYNAPSE_PETTY.'+format;a.click();URL.revokeObjectURL(url);}catch(err:any){setError(err.message)}finally{setBusy(false)}}
 const writableFunds=data.funds.filter((row:any)=>row.can_write);
 function makeForm(kind='expense',model=data){
  const options=model.funds.filter((row:any)=>row.can_write);
  const preferred=options.find((row:any)=>row.id===model.filters.fund);
  return {kind,fund_id:preferred?.id||(options.length===1?options[0].id:''),date:normalizeCashDate(financialToday()).date,amount:'',currency:'IRT',description:'',category:model.categorySettings.items[0],due:financialToday(),funding:'fund',charge_type:'initial',source:'bank',unit:'',project_id:'',vendor:'',receipt_number:'',evidence_url:''};
 }
 const newForm=(kind='expense')=>{setForm(makeForm(kind));setError('');};
 function editForm(values:any){
  setForm(values);setSelected('');
  document.getElementById('petty-form-title')?.scrollIntoView({block:'nearest'});
 }
 async function openEntry(id:string){setSelected(id);setTab('details');}
 async function uploadTyped(id:string,slot:string,file:File|null,refreshAfter=true){
  setBusy(true);setError('');
  try{
   const fd=new FormData();
   fd.set('entry_id',id);fd.set('slot',slot);
   if(file)fd.set('file',file);else fd.set('remove','1');
   const response=await fetch('/api/petty-cash/files',{method:'POST',body:fd});
   const result=await response.json() as {error?:string};
   if(!response.ok)throw Error(result.error);
   if(refreshAfter){await refresh();setSuccess(file?'مدرک ذخیره شد.':'پیوست برداشته شد.');}
   return true;
  }catch(err:any){setError(err.message);return false;}
  finally{setBusy(false);}
 }
 async function submitForm(ev:any){
  ev.preventDefault();
  const attachments=new FormData(ev.currentTarget);
  try{
   if(!selectedFormFund)throw Error('صندوق ثبت را انتخاب کنید.');
   const activeForm={...form,fund_id:selectedFormFund.id};
   const amount=Number(form.amount)*(form.currency==='IRT'?10:1),period=normalizeCashDate(form.date).period;
   let result:any;
   if(form.kind==='expense'){
    const {amount:_,currency:__,kind:___,...payload}=activeForm;
    result=await act({...payload,action:form.legacy?'fund_save':'fund_expense_request',amount_rial:amount,period});
   }else if(form.kind==='charge'){
    result=await act({action:'fund_charge',fund_id:activeForm.fund_id,period,date:form.date,amount_rial:amount,
      reason:form.description,due:form.due,charge_type:form.charge_type,source:form.source,receipt_number:form.receipt_number});
   }else if(form.kind==='settlement'){
    const fund=selectedFormFund;
    if(!fund?.period)throw Error('برای این صندوق ماه مالی فعالی انتخاب نشده است.');
    const settlement=await act({action:'fund_settlement_request',fund_id:form.fund_id,period:fund.period,revision:fund.revision,
      observed_rial:amount,reason:form.description,evidence_url:form.evidence_url,disposition:form.disposition||'carry'});
    if(settlement)newForm();
    return;
   }else result=await act({action:'fund_request',fund_id:activeForm.fund_id,period,date:form.date,kind:form.kind,
    amount_rial:form.kind==='issue'?0:amount,reason:form.description,evidence_url:form.evidence_url,method:form.method||'bank_transfer'});
   if(!result?.id)return;
   let failed=0;
   for(const slot of ['invoice','receipt']){
    const file=attachments.get(slot);
    if(file instanceof File&&file.size&&!(await uploadTyped(result.id,slot,file,false)))failed++;
   }
   await refresh({...filters,fund:'',q:'',status:'',category:'',unit:'',project:'',from:'',to:'',type:'',approval:'',payment:'',period:''});
   newForm();
   openEntry(result.id);
   if(failed)setError('درخواست ذخیره شد. '+failed.toLocaleString('fa-IR')+' پیوست ذخیره نشد. از جزئیات دوباره بارگذاری کنید.');
  }catch(err:any){setError(err.message);}
 }
 const hasFund=writableFunds.length>0;
 const selectedFormFund=writableFunds.find((row:any)=>row.id===form?.fund_id)||(writableFunds.length===1?writableFunds[0]:null);
 const closingFund=selectedFormFund;
 const filterField=(key:string,value:string)=>setFilters({...filters,[key]:value});
 const ledgerControls=<div className={styles.ledgerTools}>
   <form role="search" className={styles.filters} onSubmit={ev=>{ev.preventDefault();void refresh().catch(e=>setError(e.message))}}>
     <label><span className="sr-only">جست‌وجو در دفتر</span><input type="search" value={filters.q} onChange={ev=>filterField('q',ev.target.value)} placeholder="جست‌وجو…"/></label>
     <button className="button secondary" disabled={busy}>جست‌وجو</button>
   </form>
   <details className={styles.advanced}>
     <summary>فیلترهای بیشتر{[data.filters.fund,data.filters.period,data.filters.category,data.filters.type,data.filters.approval,data.filters.payment,data.filters.status,data.filters.from,data.filters.to].some(Boolean)?' · فعال':''}</summary>
     <form className={styles.filters} onSubmit={ev=>{ev.preventDefault();void refresh().catch(e=>setError(e.message))}}>
   <label>صندوق<select value={filters.fund} onChange={ev=>filterField('fund',ev.target.value)}>
     <option value="">همه صندوق‌ها</option>{data.funds.map((row:any)=><option key={row.id} value={row.id}>{row.title}</option>)}</select></label>
   <label>ماه مالی<select value={filters.period} onChange={ev=>filterField('period',ev.target.value)}>
     <option value="">همه ماه‌ها</option>{data.periodOptions.map((month:string)=><option key={month}>{month}</option>)}</select></label>
   <label>سرفصل<select value={filters.category} onChange={ev=>filterField('category',ev.target.value)}>
     <option value="">همه سرفصل‌ها</option>{data.categories.map((c:string)=><option key={c}>{c}</option>)}</select></label>
   <label>عملیات<select value={filters.type} onChange={ev=>filterField('type',ev.target.value)}><option value="">همه عملیات</option>
     <option value="expense">هزینه</option><option value="charge">شارژ</option><option value="return">استرداد</option></select></label>
   <label>تأیید<select value={filters.approval} onChange={ev=>filterField('approval',ev.target.value)}><option value="">همه</option>
     <option value="approved">تأییدشده</option><option value="pending">بدون تأیید</option></select></label>
   <label>پرداخت<select value={filters.payment} onChange={ev=>filterField('payment',ev.target.value)}><option value="">همه</option>
     <option value="paid">پرداخت‌شده</option><option value="unpaid">پرداخت‌نشده</option></select></label>
   <label>وضعیت<select value={filters.status} onChange={ev=>filterField('status',ev.target.value)}><option value="">همه وضعیت‌ها</option>
     {Object.entries({...states,...currentExpenseStatus}).map(([value,label]:any)=><option key={value} value={value}>{label}</option>)}</select></label>
   <label>از تاریخ<input type="date" value={filters.from} onChange={ev=>filterField('from',ev.target.value)}/></label>
   <label>تا تاریخ<input type="date" value={filters.to} onChange={ev=>filterField('to',ev.target.value)}/></label>
       <button className="button secondary" disabled={busy}>اعمال فیلتر</button>
       <button type="button" className="button secondary" disabled={busy} onClick={()=>void refresh({q:filters.q}).catch(e=>setError(e.message))}>پاک کردن فیلترها</button>
     </form>
   </details>
 </div>;
 return <main className={`financial-page ${styles.desk}`} dir="rtl">
 <header className={styles.header}>
   <div><h1>{pageTitle}</h1><small>{user.name} · {financialDate(data.updated_at.slice(0,10))}</small></div>
   <div className={styles.actions}>
   <button className="button secondary" disabled={busy} onClick={()=>void refresh().catch(e=>setError(e.message))}><RefreshCw size={15}/>به‌روزرسانی</button>
   {user.owner&&<><a className="button secondary" href={'/finance/petty-cash?mode='+(manager?'finance':'management')}>{manager?'نمای مالی':'نمای مدیریت'}</a>
   <button className="button secondary" onClick={()=>setSettings(!settings)}>تنظیمات صندوق‌ها</button></>}
   </div>
 </header>
 {error&&<div className="financial-error" role="alert">{error}</div>}
 {success&&<div className="financial-message" role="status">{success}</div>}
 <PettyGuide/>
 <PettyStats data={data}/>
 <section className={styles.actions} aria-label="عملیات تنخواه">
   <button className={`button ${styles.primary}`} disabled={busy} onClick={()=>newForm()}><Plus size={15}/>ثبت درخواست هزینه</button>
   <button className="button secondary" disabled={busy} onClick={()=>newForm('charge')}>شارژ تنخواه</button>
   <button className="button secondary" disabled={busy} onClick={()=>newForm('return')}>استرداد مانده</button>
   <button className="button secondary" disabled={busy} onClick={()=>newForm('settlement')}>تسویه و بستن ماه</button>

 </section>
 {form&&<section className={styles.panel} aria-labelledby="petty-form-title">
 <div className={styles.sectionHeader}>
   <h2 id="petty-form-title">{form.id?'ویرایش درخواست':({expense:'ثبت درخواست هزینه جدید',charge:'شارژ تنخواه',return:'استرداد مانده',settlement:'تسویه و بستن ماه',issue:'اعلام مغایرت'} as any)[form.kind]}</h2>
   {(form.id||form.kind!=='expense')&&<button className="button secondary" onClick={()=>newForm()}>بازگشت به ثبت هزینه</button>}
 </div>
 {!hasFund&&<div className={styles.notice} role="status">
   <span>{user.owner?'برای ثبت، یک صندوق فعال و مسئول آن را در تنظیمات تعریف کنید.':'برای ثبت، مسئول مالی باید دسترسی ثبت در یک صندوق فعال را برای شما تنظیم کند.'}</span>
   {user.owner&&<button className="button secondary" onClick={()=>setSettings(true)}>تنظیمات صندوق‌ها</button>}
 </div>}
 <form key={form.id||form.kind} className={`financial-form ${styles.inlineForm}`} onSubmit={submitForm}>
   {writableFunds.length>1&&<label className="wide">صندوق ثبت<select required disabled={!!form.id} value={selectedFormFund?.id||''}
     onChange={ev=>setForm({...form,fund_id:ev.target.value})}><option value="">انتخاب صندوق</option>
     {writableFunds.map((row:any)=><option key={row.id} value={row.id}>{row.title}</option>)}</select></label>}
   {form.kind==='settlement'?<div className={`wide ${styles.report}`}>
     <p>ماه مالی {closingFund?.period||'—'}</p>
     {closingFund&&<dl>{[
       ['مانده ابتدای ماه',closingFund.summary.opening_rial],['شارژ ماه',closingFund.summary.deposited_rial+closingFund.summary.returned_rial],
       ['هزینه‌های پرداخت‌شده',closingFund.summary.declared_rial],['مبلغ مستردشده',closingFund.summary.returned_rial],
       ['مانده دفتر',closingFund.summary.available_rial],['طلب تنخواه‌دار',closingFund.summary.personal_rial],
       ['مغایرت',form.amount!==''&&closingFund.summary.available_rial!=null?Number(form.amount)*10-closingFund.summary.available_rial:null],
     ].map(([label,value]:any)=><div key={label}><dt>{label}</dt><dd>{toman(value)} تومان</dd></div>)}</dl>}
     {closingFund&&<p>موارد باز {closingFund.summary.open.toLocaleString('fa-IR')}</p>}
   </div>:<label>تاریخ<PersianDateInput required value={form.date} onChange={(date:string)=>setForm({...form,date})}/></label>}
   {form.kind!=='issue'&&<label>{form.kind==='settlement'?'موجودی واقعی (تومان)':'مبلغ (تومان)'}
     <input type="number" min={form.kind==='settlement'?undefined:1} value={form.amount}
       onChange={ev=>setForm({...form,amount:ev.target.value})} required/></label>}
   {form.kind==='expense'&&<label>سرفصل هزینه<select value={form.category} onChange={ev=>setForm({...form,category:ev.target.value})}>
     {(form.legacy?data.categories:[...new Set<string>([form.category,...data.categorySettings.items])]).map((item:string)=><option key={item}>{item}</option>)}</select></label>}
   <label>شرح عملیات<input required maxLength={form.kind==='expense'?8000:4000} value={form.description}
     onChange={ev=>setForm({...form,description:ev.target.value})}/></label>
   {form.kind==='expense'&&<>
     <label>فروشنده یا طرف حساب<input required={!form.legacy} maxLength={180} value={form.vendor} onChange={ev=>setForm({...form,vendor:ev.target.value})}/></label>
     <label>شماره فاکتور یا پیگیری<input maxLength={180} value={form.receipt_number} onChange={ev=>setForm({...form,receipt_number:ev.target.value})}/></label>
     {!form.id&&<><label>اسکن فاکتور خرید<input type="file" name="invoice" accept={expenseFileTypes}/></label>
       <label>فیش واریزی یا رسید پرداخت<input type="file" name="receipt" accept={expenseFileTypes}/></label></>}
     {!form.legacy&&<details className="wide"><summary>پرداخت از منابع شخصی</summary><label>منبع هزینه<select value={form.funding} onChange={ev=>setForm({...form,funding:ev.target.value})}>
       <option value="fund">موجودی تنخواه</option><option value="personal">منابع شخصی تنخواه‌دار</option></select></label></details>}
   </>}
   {form.kind==='charge'&&<>
     <label>نوع شارژ<select value={form.charge_type} onChange={ev=>setForm({...form,charge_type:ev.target.value})}><option value="initial">اولیه</option><option value="replenishment">مجدد</option></select></label>
     <label>منبع تأمین<select value={form.source} onChange={ev=>setForm({...form,source:ev.target.value})}><option value="bank">بانک</option><option value="cash">صندوق</option></select></label>
     <label>شماره پیگیری<input value={form.receipt_number} onChange={ev=>setForm({...form,receipt_number:ev.target.value})}/></label>
     <label>موعد موردنیاز<input type="date" required value={form.due} onChange={ev=>setForm({...form,due:ev.target.value})}/></label>
   </>}
   {['charge','return'].includes(form.kind)&&<label>فیش واریزی<input type="file" name="receipt" accept={expenseFileTypes}/></label>}
   {form.kind==='settlement'&&<label>تعیین تکلیف مانده<select value={form.disposition||'carry'}
     onChange={ev=>setForm({...form,disposition:ev.target.value})}><option value="carry">انتقال به ماه بعد</option>
     <option value="return">استرداد به حساب پژوهشکده</option></select></label>}
   {['return','settlement'].includes(form.kind)&&<label>لینک صورت‌جلسه یا مدرک
     <input type="url" required={form.kind==='settlement'} value={form.evidence_url}
       onChange={ev=>setForm({...form,evidence_url:ev.target.value})}/></label>}
   {error&&<p className="financial-error wide">{error}</p>}
   <div className={`wide ${styles.formFooter}`}>
     {form.kind==='expense'&&<small>ثبت درخواست پس از تأیید مدیریت وارد مرحلهٔ پرداخت می‌شود.</small>}
     <button className={`button ${styles.primary}`} disabled={busy||!hasFund||form.kind==='settlement'&&!closingFund?.period}>{form.id?'ذخیره تغییرات':'ثبت درخواست'}</button>
   </div>
 </form></section>}
 <PettyLedgerTable controls={ledgerControls} data={data} busy={busy} legacyStates={states} onOpen={openEntry} onPreview={setPreview}
   onApproval={(row:any)=>void act({action:row.meta.request_kind==='charge'?'fund_charge_authorize':row.meta.request_kind==='return'?'fund_return_authorize':'fund_expense_authorize',
   id:row.id,fund_id:row.fund_id,period:row.period,revision:row.revision})}/>
 <details className={styles.panel}><summary>مانده و دوره‌های تنخواه‌داران</summary>{data.funds.map((f:any)=><article key={f.id} className="financial-panel"><h3>{f.title} · {f.owner_name} · {f.unit}</h3><p>سقف مصوب: {bankMoney(f.ceiling_rial)}</p>{f.summary.available_rial!==null&&f.summary.available_rial>f.ceiling_rial&&<p className="financial-error">مانده از سقف مصوب بیشتر است؛ نیازمند تصمیم مدیریت. مبلغ واقعی حذف یا کاهش داده نمی‌شود.</p>}<p>{f.period||'بدون افتتاحیه معتبر'} · {f.summary.available_rial===null?'مانده در حال بررسی':bankMoney(f.summary.available_rial)} · {f.summary.settled?'دوره تسویه‌شده':'دوره باز'} · {f.summary.open} مورد باز {f.handoff?.pending?'· در حال انتقال مسئولیت':''}</p><p>شارژ معتبر: {bankMoney(f.summary.deposited_rial)} · هزینه اعلامی: {bankMoney(f.summary.declared_rial)} · پذیرفته‌شده: {bankMoney(f.summary.accepted_rial)}</p><button className="button secondary" onClick={()=>setPeriodPanel(f.id)}>دفتر و تسویه دوره</button></article>)}{!data.funds.length&&<FinancialEmptyState title="صندوق فعالی برای شما تعریف نشده؛ سوابق موجود حفظ شده‌اند."/>}</details>
 <div className={styles.actions}>
   <button className="button secondary" onClick={()=>{const panel=document.getElementById('petty-report') as HTMLDetailsElement;panel.open=!panel.open;if(panel.open)panel.scrollIntoView({block:'nearest'});}}>گزارش هزینه‌ها</button>
   <button className="button secondary" disabled={busy} onClick={()=>void report('xlsx')}>خروجی Excel / Google Sheets</button>
 </div>
 {user.review&&<details className={styles.panel}><summary>مدیریت سرفصل‌های هزینه</summary>
   <form key={data.categorySettings.revision} className={`financial-form ${styles.form}`} onSubmit={ev=>{
     ev.preventDefault();const inputs=fields(ev);
     void act({action:'fund_categories',items:String(inputs.categories).split(/\r?\n/).map(s=>s.trim()).filter(Boolean),revision:data.categorySettings.revision});
   }}>
     <label className="wide">هر سرفصل در یک خط<textarea name="categories" rows={8} required defaultValue={data.categorySettings.items.join('\n')}/></label>
     <button className="button secondary" disabled={busy}>ذخیره سرفصل‌ها</button>
   </form>
 </details>}
 <details className={styles.panel} id="petty-report">
   <summary>گزارش هزینه‌ها و تسویه</summary>
   <div className={styles.report}>
     <p>گزارش با فیلترهای بالای همین دفتر تهیه می‌شود. برای گزارش روزانه، ماهانه یا سالانه بازهٔ تاریخ را انتخاب کنید.</p>
     <dl>{[
       ['در انتظار مدیریت',data.entries.filter((r:any)=>r.status==='submitted').length],
       ['مجاز به اقدام',data.entries.filter((r:any)=>r.status==='authorized').length],
       ['در انتظار حسابداری',data.entries.filter((r:any)=>r.status==='accounting').length],
       ['بدون فاکتور',data.entries.filter((r:any)=>r.meta.paid_at&&!data.files.some((f:any)=>f.entry_id===r.id&&f.slot==='invoice')).length],
       ['بدون فیش',data.entries.filter((r:any)=>r.meta.paid_at&&!data.files.some((f:any)=>f.entry_id===r.id&&f.slot==='receipt')).length],
     ].map(([label,n])=><div key={label}><dt>{label}</dt><dd>{Number(n).toLocaleString('fa-IR')}</dd></div>)}</dl>
     {data.composition.map((row:any)=><p key={row.category}>{row.category} · {toman(row.amount)} تومان</p>)}
     {data.funds.filter((row:any)=>row.summary.personal_rial||row.summary.discrepancies).map((row:any)=>
       <p key={row.id}>{row.title} · طلب شخصی {toman(row.summary.personal_rial)} تومان · مغایرت {row.summary.discrepancies}</p>)}
     {data.periods.filter((row:any)=>row.meta.state==='closed').map((row:any)=><p key={row.id}>
       بستن ماه {row.period_key} · {toman(row.meta.closing_rial)} تومان</p>)}
     <button className="button secondary" disabled={busy} onClick={()=>void report('pdf')}>دریافت گزارش PDF</button>
   </div>
 </details>
 {e&&!preview&&<FinancialDetailDrawer title={e.description} onClose={()=>setSelected('')}><div className="financial-tabs">{[['details','اطلاعات و مدارک'],['review','بررسی و تصمیم'],['history','تاریخچه و ارجاع']].map(([id,title])=><button key={id} className="button secondary" aria-selected={tab===id} onClick={()=>setTab(id)}>{title}</button>)}</div><p>{e.id} · {e.date} · {bankMoney(e.amount_rial)} · {entryStatus(e,states)}</p>{tab==='details'&&e.meta.current_expense&&<>
 <CurrentExpenseDetails key={e.id} entry={e} owner={user.owner} busy={busy} onAction={entryAction}
   onEdit={()=>editForm({id:e.id,revision:e.revision,fund_id:e.fund_id,kind:'expense',date:e.date,
     description:e.description,amount:e.amount_rial/10,currency:'IRT',vendor:e.meta.vendor,category:e.category,
     receipt_number:e.meta.receipt_number||'',funding:e.meta.personal?'personal':'fund'})}/>
 <ExpenseDocuments entry={e} files={data.files} busy={busy} onUpload={uploadTyped} onPreview={setPreview}/>
 {e.meta.personal&&e.status==='approved'&&(e.meta.reimbursement_id
   ? <a className="button secondary" href={'/finance/payables?id='+encodeURIComponent(e.meta.reimbursement_id)}>پیگیری بازپرداخت در امور مالی</a>
   : e.owner_id===user.email&&<button className="button secondary" disabled={busy}
     onClick={()=>void entryAction('fund_expense_reimbursement')}>درخواست بازپرداخت هزینه شخصی</button>)}
 </>}
 {tab==='details'&&e.kind==='request'&&['charge','return'].includes(e.meta.request_kind)&&
 <ExpenseDocuments entry={e} files={data.files} busy={busy} onUpload={uploadTyped} onPreview={setPreview}/>}
 {tab==='details'&&!e.meta.current_expense&&<><p>مرکز هزینه: {e.meta.unit||'نیازمند بررسی'} · پروژه: {e.meta.project_id||'عمومی / بدون پروژه'}</p><p>ماهیت مالی: {({expense:'هزینه',asset:'دارایی',deposit:'سپرده'} as any)[e.meta.accounting_nature]||'نیازمند بررسی'}{e.meta.purchase_id&&<> · درخواست خرید: {e.meta.purchase_id}</>}</p><p>فروشنده: {e.meta.vendor||'—'} · شماره رسید: {e.meta.receipt_number||e.source_raw?.document||'—'}</p>{e.evidence_url&&<a href={e.evidence_url} target="_blank" rel="noreferrer">مشاهده مدرک ثبت‌شده</a>}{data.files.filter((f:any)=>f.entry_id===e.id&&!f.slot).map((f:any)=><p key={f.id}><a href={'/api/petty-cash/files?id='+encodeURIComponent(f.id)}>{f.file_name}</a></p>)}{e.can.files&&['draft','correction','rejected','legacy'].includes(e.status)&&<label>پیوست رسید<input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.xlsx,.csv,.docx" disabled={busy} onChange={ev=>{if(ev.target.files?.[0])void upload(ev.target.files[0]);ev.target.value=''}}/></label>}{e.meta.duplicate_warning&&<p className="financial-source-note">سند مشابه وجود دارد؛ تشابه، به‌تنهایی اثبات تکرار نیست.</p>}{e.meta.public_note&&<p>{e.meta.public_note}</p>}{e.meta.source_state?.startsWith('cash_')&&<p>سند نقدی منتظر رسیدگی است؛ تصمیم و بررسی مستقل در صفحه ۰۵ انجام می‌شود.</p>}{finance&&e.meta.request_kind==='charge'&&['submitted','review'].includes(e.meta.source_state)&&<form className="financial-form"
 onSubmit={ev=>{ev.preventDefault();void entryAction('fund_charge_review',fields(ev))}}>
 <label>نظر بررسی مالی شارژ<input name="reason" required maxLength={4000}/></label>
 <button className="button secondary" disabled={busy}>آماده‌سازی برای تأیید مدیریت</button>
 </form>}{e.meta.payment_request_id&&<a className="button secondary" href={'/finance/payables?id='+encodeURIComponent(e.meta.payment_request_id)}>درخواست شارژ در صفحه ۰۵</a>}<div className="financial-actions">{e.can.edit&&e.kind==='expense'&&<button className="button secondary" onClick={()=>editForm({...e.meta,...e,kind:'expense',legacy:true,amount:e.amount_rial/10,currency:'IRT'})}>اصلاح پیش‌نویس</button>}{e.can.submit&&e.kind==='expense'&&<button className="button" disabled={busy} onClick={()=>void entryAction('fund_submit')}>ارسال برای بررسی</button>}</div></>}
 {tab==='review'&&<>{e.can.review&&<FinancialDecisionPanel><form className="financial-form" onSubmit={ev=>{ev.preventDefault();void entryAction(e.can.decide&&e.status==='decision'?'fund_decision':'fund_review',fields(ev))}}><label>تصمیم<select name="decision"><option value="approve">تأیید در حدود اختیار</option><option value="correction">بازگشت برای تکمیل</option><option value="reject">رد با حفظ سابقه مصرف وجه</option><option value="hold">تعلیق</option><option value="management">ارجاع برای تصمیم مدیریت</option></select></label><label>نظر خصوصی مالی<textarea name="reason" required/></label><label>توضیح قابل نمایش به تنخواه‌دار<textarea name="public_note"/></label><button className="button" disabled={busy}>ثبت تصمیم</button></form></FinancialDecisionPanel>}{e.fund_id&&<form className="financial-form" onSubmit={ev=>{ev.preventDefault();void entryAction('fund_issue',{reason:fields(ev).reason})}}><label>اعلام مغایرت<textarea name="reason" required/></label><button className="button secondary" disabled={busy}>ثبت مشکل</button></form>}{finance&&e.fund_id&&<form className="financial-form" onSubmit={ev=>{ev.preventDefault();void entryAction('fund_issue_resolve',fields(ev))}}><label>نتیجه رفع مغایرت<textarea name="reason" required/></label><button className="button secondary" disabled={busy}>ثبت نتیجه</button></form>}{e.can.decide&&e.status==='approved'&&e.kind==='expense'&&<details><summary>اصلاح مستند سند مصوب</summary><form className="financial-form" onSubmit={ev=>{ev.preventDefault();void entryAction('fund_void',fields(ev))}}>{evidenceFields}<button className="button secondary" disabled={busy}>ثبت رویداد اصلاحی؛ حفظ اصل سند</button></form></details>}{e.can.review&&e.meta.duplicate_warning&&<details><summary>تعیین تکلیف ثبت تکراری واقعی</summary><form className="financial-form" onSubmit={ev=>{ev.preventDefault();void entryAction('fund_duplicate_resolve',fields(ev))}}><label>شناسه اصل مصوب<input name="original_id" required/></label>{evidenceFields}<button className="button secondary" disabled={busy}>ثبت یکی‌بودن رویداد با حفظ سابقه</button></form></details>}{e.can.legacy&&<form className="financial-form" onSubmit={ev=>{ev.preventDefault();void act(e.fund_id?{action:'fund_legacy_review',id:e.id,revision:e.revision,fund_id:e.fund_id,period:e.period,...fields(ev)}:{action:'legacy_review',id:e.id,revision:e.revision,note:fields(ev).reason})}}>{evidenceFields}{e.fund_id&&e.kind==='charge'&&<label>شناسه شارژ معتبر موجود همان دوره<input name="charge_id" required/></label>}<button className="button secondary" disabled={busy}>ثبت بررسی سابقه؛ بدون هزینه جدید</button></form>}{finance&&e.kind==='request'&&e.meta.request_kind==='return'&&e.status==='authorized'&&<details><summary>اتصال برگشت وجه به FIN-05</summary><form className="financial-form" onSubmit={ev=>{ev.preventDefault();const values=fields(ev);void entryAction('fund_return',{...values,amount_rial:e.amount_rial})}}><label>شناسه شارژ اصلی<input name="charge_id" required/></label><p>مبلغ مصوب {toman(e.amount_rial)} تومان</p><label>مرجع دفتر حساب بانک<input name="account" required/></label><label>شناسه برگشت بانک<input name="reference" required/></label><label>تاریخ بانک<input name="paid_at" type="date" required/></label>{evidenceFields}<button className="button" disabled={busy}>اعلام برگشت؛ منتظر تطبیق بانک</button></form></details>}</>}
 {tab==='history'&&<><h3>تاریخچه سند</h3>{data.events.filter((v:any)=>v.entry_id===e.id).map((v:any)=><article className="financial-panel" key={v.id}><b>{v.action} · {v.actor}</b><p>{v.created_at}</p><p>{v.body.public_note||v.body.note||''}</p>{finance&&v.body.reason&&<p>{v.body.reason}</p>}</article>)}{e.referral&&<p>ارجاع: {e.referral.status} · {e.referral.messages.map((m:any)=>m.body).join(' / ')}</p>}{finance&&e.fund_id&&<form className="financial-form" onSubmit={ev=>{ev.preventDefault();void entryAction('fund_refer',fields(ev))}}><label>سمت گیرنده<select name="target" required value={target} onChange={ev=>setTarget(ev.target.value)}><option value="">انتخاب مسئول فعال</option>{data.recipients.filter((r:any)=>r.member).map((r:any)=><option key={r.code} value={r.code}>{r.title} · {r.name}</option>)}</select></label><input type="hidden" name="assignee" value={data.recipients.find((r:any)=>r.code===target)?.member||''}/><label>موضوع<input name="title" required/></label><label>شرح مجاز برای گیرنده<textarea name="public_note" required/></label><label>موعد<input name="due" type="date" required/></label><label>اولویت<select name="priority"><option value="normal">عادی</option><option value="high">مهم</option><option value="urgent">فوری</option></select></label><button className="button" disabled={busy}>ارجاع از موتور مشترک</button></form>}</>}{error&&<p className="financial-error" role="alert">{error}</p>}</FinancialDetailDrawer>}

 {f&&<FinancialDetailDrawer title={'دفتر و تسویه — '+f.title} onClose={()=>setPeriodPanel('')}><p>دوره: {f.period||'هنوز ثبت نشده'} · افتتاحیه: {f.summary.opening_rial===null?'در حال بررسی':bankMoney(f.summary.opening_rial)} · مانده: {f.summary.available_rial===null?'نامشخص':bankMoney(f.summary.available_rial)}</p><p>مصرف اعلامی: {bankMoney(f.summary.declared_rial)} · پذیرفته‌شده: {bankMoney(f.summary.accepted_rial)} · اختلاف باز: {f.summary.open}</p>{!f.period&&<p>ثبت اولین هزینه یا درخواست، دوره را با افتتاحیه تأییدنشده ایجاد می‌کند.</p>}{finance&&f.period&&<><details><summary>پیشنهاد اصلاح افتتاحیه / مانده تاریخی</summary><form className="financial-form" onSubmit={ev=>{ev.preventDefault();const b=fields(ev);void periodAction('fund_opening_propose',{...b,opening_rial:Number(b.opening_rial)})}}><label>افتتاحیه پیشنهادی به ریال — منفی مجاز<input type="number" name="opening_rial" required/></label>{evidenceFields}<button className="button secondary" disabled={busy}>پیشنهاد؛ منتظر تصویب مستقل</button></form></details>{f.can_decide&&p?.meta.opening_proposal&&<form className="financial-form" onSubmit={ev=>{ev.preventDefault();void periodAction('fund_opening_decide',fields(ev))}}><label>تصمیم افتتاحیه<select name="decision"><option value="approve">تصویب</option><option value="reject">رد</option></select></label>{evidenceFields}<button className="button" disabled={busy}>ثبت تصمیم افتتاحیه</button></form>}<details><summary>تسویه، انتقال مانده و اصلاح دوره</summary>
 {p?.meta.settlement_request&&!f.summary.settled&&<form className="financial-form" onSubmit={ev=>{ev.preventDefault();void periodAction('fund_settlement_verify',fields(ev))}}>
 {evidenceFields}<button className="button secondary" disabled={busy}>تطبیق و تأیید حسابداری</button></form>}
 {user.owner&&p?.meta.accounting_verification&&!f.summary.settled&&<form className="financial-form" onSubmit={ev=>{ev.preventDefault();void periodAction('fund_settle',fields(ev))}}>{evidenceFields}<label>ماهیت مانده منفی، فقط با مدرک مدیریت<select name="negative_reason"><option value="">فاقد تعیین ماهیت</option><option value="documented_personal_spending">هزینه شخصی مستند شده</option></select></label><button className="button" disabled={busy}>بستن نهایی ماه</button></form>}<form className="financial-form" onSubmit={ev=>{ev.preventDefault();void periodAction('fund_carry',fields(ev))}}><label>دوره بعد — سال-ماه شمسی<input name="next_period" required placeholder="1405-09"/></label>{evidenceFields}<button className="button secondary" disabled={busy}>انتقال مانده واقعی</button></form>{user.owner&&<form className="financial-form" onSubmit={ev=>{ev.preventDefault();void periodAction('fund_reopen',fields(ev))}}>{evidenceFields}<button className="button secondary" disabled={busy}>بازگشایی مستند ماه</button></form>}</details><details><summary>تحویل مسئولیت با صورت‌جلسه</summary><form className="financial-form" onSubmit={ev=>{ev.preventDefault();void periodAction('fund_handoff',fields(ev))}}><label>شناسه مسئول جدید<input name="new_owner" required/></label>{evidenceFields}<button className="button secondary" disabled={busy}>پیشنهاد تحویل پس از تسویه</button></form>{f.handoff?.pending&&f.can_decide&&<form className="financial-form" onSubmit={ev=>{ev.preventDefault();void periodAction('fund_handoff_decide',fields(ev))}}><label>تصمیم<select name="decision"><option value="approve">تأیید تحویل</option><option value="reject">رد</option></select></label>{evidenceFields}<button className="button" disabled={busy}>ثبت تصمیم مستقل تحویل</button></form>}</details>{user.owner&&<details><summary>انتساب سوابق تاریخی بدون تغییر مبلغ</summary><form className="financial-form" onSubmit={ev=>{ev.preventDefault();const b=fields(ev);void periodAction('fund_adopt',{ids:String(b.ids).split(/[\s,]+/).filter(Boolean),reason:b.reason})}}><label>شناسه‌های اصلی اسناد<textarea name="ids" required/></label><label>دلیل<textarea name="reason" required/></label><button className="button secondary" disabled={busy}>انتساب بررسی‌شده؛ حفظ اصل سوابق</button></form></details>}</>}{data.events.filter((v:any)=>v.entry_id===f.period_id).map((v:any)=><p key={v.id}>{v.action} · {v.actor} · {v.body.public_note}</p>)}{error&&<p className="financial-error">{error}</p>}</FinancialDetailDrawer>}
 {settings&&registry&&<FinancialDetailDrawer title="تنظیمات صندوق‌های تنخواه" onClose={()=>setSettings(false)}><p>تنظیم صندوق، مجوز حساب کاربری جدید ایجاد نمی‌کند. مسئول قبلی فقط از فرایند تحویل تغییر می‌کند.</p>{registry.funds.map((f:any,i:number)=><section className="financial-panel" key={i}>{[['id','شناسه صندوق'],['title','عنوان'],['unit','مرکز هزینه'],['fund_type','نوع تنخواه'],['custody_method','روش نگهداری وجه — بدون اطلاعات محرمانه بانک']].map(([key,label])=><label key={key}>{label}<input value={f[key]} disabled={key==='id'&&data.registry?.funds.some((r:any)=>r.id===f.id)} onChange={ev=>setRegistry({...registry,funds:registry.funds.map((r:any,j:number)=>j===i?{...r,[key]:ev.target.value}:r)})}/></label>)}<label>مسئول اصلی<select value={f.owner_id} onChange={ev=>setRegistry({...registry,funds:registry.funds.map((r:any,j:number)=>j===i?{...r,owner_id:ev.target.value}:r)})}><option value="">عضو فعال</option>{data.members.filter(memberResponsibility).map((m:any)=><option key={m.email} value={m.email}>{memberResponsibility(m)}</option>)}</select></label>{[['ceiling_rial','سقف تنخواه — ریال'],['review_limit_rial','اختیار بررسی مالی هر هزینه — ریال'],['receipt_deadline_days','مهلت ارائه و بررسی رسید — روز']].map(([key,label])=><label key={key}>{label}<input type="number" min="0" value={f[key]} onChange={ev=>setRegistry({...registry,funds:registry.funds.map((r:any,j:number)=>j===i?{...r,[key]:Number(ev.target.value)}:r)})}/></label>)}<label><span><input type="checkbox" checked={f.active} onChange={ev=>setRegistry({...registry,funds:registry.funds.map((r:any,j:number)=>j===i?{...r,active:ev.target.checked}:r)})}/>صندوق فعال</span></label><details><summary>مبدأ تحویل نقدی — نیازمند تصویب مالک</summary><label><span><input type="checkbox" checked={!!f.cash_enabled} onChange={ev=>setRegistry({...registry,funds:registry.funds.map((r:any,j:number)=>j===i?{...r,cash_enabled:ev.target.checked}:r)})}/>پذیرش سند نقدی با دو بررسی‌کننده مستقل</span></label><label>شناسه شخصیت حقوقی موجود<input value={f.cash_company_id||''} onChange={ev=>setRegistry({...registry,funds:registry.funds.map((r:any,j:number)=>j===i?{...r,cash_company_id:ev.target.value}:r)})}/></label><label>کد ثابت صندوق مبدأ مصوب<input value={f.cash_source_code||''} onChange={ev=>setRegistry({...registry,funds:registry.funds.map((r:any,j:number)=>j===i?{...r,cash_source_code:ev.target.value}:r)})}/></label><p>این تنظیم انتقال وجه یا ساخت ردیف بانک نیست. مانده واقعی صندوق مبدأ بدون دفتر و افتتاحیه معتبر تأیید نمی‌شود.</p></details><details><summary>جانشین و تفویض محدود</summary>{(f.grants||[]).map((g:any,k:number)=><div key={k}><select value={g.member} onChange={ev=>setRegistry({...registry,funds:registry.funds.map((r:any,j:number)=>j===i?{...r,grants:r.grants.map((a:any,n:number)=>n===k?{...a,member:ev.target.value}:a)}:r)})}><option value="">انتخاب عضو</option>{data.members.filter(memberResponsibility).map((m:any)=><option key={m.email} value={m.email}>{memberResponsibility(m)}</option>)}</select>{[['read','مشاهده'],['write','ثبت و تکمیل'],['approve','تصویب مستقل مالی']].map(([scope,label])=><label key={scope}><span><input type="checkbox" checked={g.scopes.includes(scope)} onChange={ev=>setRegistry({...registry,funds:registry.funds.map((r:any,j:number)=>j===i?{...r,grants:r.grants.map((a:any,n:number)=>n===k?{...a,scopes:ev.target.checked?[...a.scopes,scope]:a.scopes.filter((s:string)=>s!==scope)}:a)}:r)})}/>{label}</span></label>)}<label>پایان تفویض — ISO با منطقه زمانی<input value={g.expires_at||''} onChange={ev=>setRegistry({...registry,funds:registry.funds.map((r:any,j:number)=>j===i?{...r,grants:r.grants.map((a:any,n:number)=>n===k?{...a,expires_at:ev.target.value}:a)}:r)})}/></label></div>)}<button className="button secondary" onClick={()=>setRegistry({...registry,funds:registry.funds.map((r:any,j:number)=>j===i?{...r,grants:[...(r.grants||[]),{member:'',scopes:['read'],expires_at:''}]}:r)})}>افزودن تفویض</button></details></section>)}<button className="button secondary" onClick={()=>setRegistry({...registry,funds:[...registry.funds,{id:'',title:'',unit:'',owner_id:'',ceiling_rial:0,review_limit_rial:0,receipt_deadline_days:7,fund_type:'administrative',custody_method:'',active:true,grants:[]}]})}>افزودن صندوق</button><button className="button" disabled={busy} onClick={()=>void act({action:'fund_registry',...registry})}>ذخیره نسخه تنظیمات</button>{error&&<p className="financial-error">{error}</p>}</FinancialDetailDrawer>}
 {preview&&<FinancialModal title={preview.file_name} onClose={()=>setPreview(null)}>
   {preview.mime==='application/pdf'?<iframe className={styles.preview} title={preview.file_name} src={fileUrl(preview,true)}/>:
     <img className={styles.image} alt={preview.file_name} src={fileUrl(preview,true)}/>}
   <a className="button secondary" href={fileUrl(preview)}>دریافت فایل</a>
 </FinancialModal>}
 </main>;
}
