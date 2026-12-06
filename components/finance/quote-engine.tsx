'use client';
import {useState} from 'react';
import {quoteDomains,memoryNames,approvedCatalogUrl,approvedTemplateUrl,defaultPayment,normalizeQuoteText,lineFrom,quoteTotals} from '../../lib/quote-engine-policy';
import type {Domain,Line,Service} from '../../lib/quote-engine-policy';
import styles from './quote-engine.module.css';

const money=(n:number|null)=>n===null?'—':n.toLocaleString('fa-IR');
const numeric=(s:string)=>s===''?null:Number(s);
const fieldLabels:Record<string,string>={code:'کد اختصاصی (OTH-…)',title:'نام فارسی',english:'نام انگلیسی',aliases:'مترادف‌ها، جداشده با ویرگول',description:'شرح کامل',unit:'واحد شمارش',steps:'مراحل اجرایی',formula:'فرمول',sample:'شرایط نمونه',notes:'حوزه، قوانین و توضیحات',source:'منبع اطلاعات'};

export default function QuoteEngine({initialData,caseId:initialCase=''}:{initialData:any;caseId?:string}){
  const [data,setData]=useState(initialData);
  const [domain,setDomain]=useState<Domain|null>(null);
  const [serviceSearch,setServiceSearch]=useState('');
  const [attachment,setAttachment]=useState('');
  const [memoryOpen,setMemoryOpen]=useState(false);
  const [rulesOpen,setRulesOpen]=useState(false);
  const [search,setSearch]=useState('');
  const [picked,setPicked]=useState<string[]>([]);
  const [request,setRequest]=useState('');
  const [warnings,setWarnings]=useState<string[]>([]);
  const [rows,setRows]=useState<Line[]>([]);
  const [caseId,setCaseId]=useState(initialCase);
  const [linked,setLinked]=useState('');
  const [notes,setNotes]=useState('');
  const [payment,setPayment]=useState(defaultPayment);
  const [discount,setDiscount]=useState(0);
  const [tax,setTax]=useState(10);
  const [vat,setVat]=useState(false);
  const [fullPayment,setFullPayment]=useState(false);
  const [doc,setDoc]=useState<{id:string;version:number;status:string}|null>(null);
  const [dirty,setDirty]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');
  const [sender,setSender]=useState('');
  const [preview,setPreview]=useState(false);
  const readonly=!!doc&&doc.status!=='draft';
  const mutate=(fn:()=>void)=>{if(!readonly){fn();setDirty(true);}};
  const changeRows=(next:Line[])=>mutate(()=>setRows(next));
  const services=data.services as Service[];
  const byTerm=(s:Service,term:string)=>normalizeQuoteText(
    [s.code,s.title,s.english,s.description,...(s.aliases||[])].filter(Boolean).join(' ')
  ).includes(normalizeQuoteText(term));
  const matching=services.filter(s=>(!domain||s.domain===domain||domain==='OTHER'&&s.code.startsWith('OTH-'))&&byTerm(s,search));
  const rowMatches=serviceSearch.trim()?services.filter(s=>byTerm(s,serviceSearch)).slice(0,12):[];
  function addServices(items:Service[]){
    changeRows([...rows,...items.map(s=>lineFrom(s))]);
  }
  let totals:ReturnType<typeof quoteTotals>|null=null;
  try{totals=quoteTotals(rows,fullPayment?0:discount,vat?Math.round(tax*100):0,readonly&&fullPayment);}catch{}
  async function run<T>(job:()=>Promise<T>,success?:string){
    if(busy)return;
    setBusy(true);setError('');setMessage('');
    try{const result=await job();if(success)setMessage(success);return result;}
    catch(e){setError(e instanceof Error?e.message:'درخواست انجام نشد.');}
    finally{setBusy(false);}
  }
  async function call(body:any){
    const res=await fetch('/api/quote-engine',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    const result:any=await res.json();
    if(!res.ok)throw Error(result.error||'عملیات انجام نشد.');
    return result;
  }
  async function reload(){
    const res=await fetch('/api/quote-engine',{cache:'no-store'});
    if(!res.ok)throw Error('بازخوانی حافظه انجام نشد.');
    const model:any=await res.json();setData(model);return model;
  }
  function loadQuote(item:any){
    setDoc(item);setCaseId(item.caseId);setLinked(item.caseTitle);setRows(item.lines);
    setDiscount(item.discount);setVat(item.bps>0);setTax(item.bps?item.bps/100:10);
    setFullPayment(item.fullPayment);setPayment(item.payment);setRequest(item.request);setNotes(item.notes);
    setDirty(false);setWarnings([]);setAttachment('');setSender(item.senderId||'');
  }
  function newQuote(){
    setDoc(null);setRequest('');setRows([]);setCaseId(initialCase);setLinked('');setNotes('');setPayment(defaultPayment);
    setDiscount(0);setVat(false);setFullPayment(false);setDirty(false);setWarnings([]);setSender('');setAttachment('');
  }
  async function save(){
    const id=doc?.id||crypto.randomUUID();
    await run(async()=>{
      const next=await call({action:'save',id,version:doc?.version||0,caseId,lines:rows,request,notes,payment,discount:fullPayment?0:discount,bps:vat?Math.round(tax*100):0,fullPayment});
      setDoc(next);setDirty(false);await reload();
    },'پیش‌نویس ثبت شد.');
  }
  async function send(){
    if(!doc||!sender||dirty)return;
    await run(async()=>{
      try{setDoc(await call({action:'send',id:doc.id,version:doc.version,sender}));}
      finally{const model=await reload();const current=model.quotes.find((q:any)=>q.id===doc.id);if(current)setDoc(current);}
    },'ارسال پیش‌فاکتور تأیید شد.');
  }
  async function analyze(){
    await run(async()=>{
      const result=await call({action:'analyze',request});
      changeRows([...rows,...result.rows.filter((line:Line)=>!rows.some(r=>r.code===line.code))]);setWarnings(result.warnings);
    });
  }
  async function attach(file:File){
    await run(async()=>{
      if(file.size>5*1024*1024)throw Error('حجم پیوست بیش از ۵ مگابایت است.');
      let content:string;
      if(/\.pdf$/i.test(file.name)){
        const {getDocumentProxy,extractText}=await import('unpdf');
        const pdf=await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
        try{const extracted=await extractText(pdf,{mergePages:true});content=extracted.text;}
        finally{await pdf.loadingTask.destroy();}
      }else if(/\.(txt|csv)$/i.test(file.name))content=await file.text();
      else throw Error('پیوست متنی TXT، CSV یا PDF دارای متن انتخاب کنید.');
      if(!content.trim()||request.length+content.length+file.name.length+10>30000)
        throw Error('پیوست فاقد متن قابل خواندن است یا متن از ۳۰ هزار نویسه بیشتر می‌شود.');
      mutate(()=>{setRequest([request,file.name,content].filter(Boolean).join('\n'));setAttachment(file.name);});
    });
  }
  async function importOfficial(file:File,action:string){
    await run(async()=>{
      if(file.size>300000)throw Error('حجم فایل مصوب بیش از حد مجاز است.');
      const payload=action==='import_catalog'?{raw:await file.text()}:{
        base64:btoa(Array.from(new Uint8Array(await file.arrayBuffer()),byte=>String.fromCharCode(byte)).join(''))};
      await call({action,...payload});await reload();
    },'منبع مصوب در حافظهٔ موتور ثبت شد.');
  }
  const actionButtons=doc&&!dirty&&<div className={styles.actions}>
    <a className="button secondary" href={'/api/quote-engine?id='+doc.id+'&format=xlsx'}>Excel</a>
    <a className="button secondary" href={'/api/quote-engine?id='+doc.id+'&format=pdf'}>PDF</a>
  </div>;
  return <main className={`financial-page ${styles.engine}`} dir="rtl">
    <header className={styles.heading}>
      <div><h1>برآورد مالی و پیش‌فاکتور</h1><p dir="ltr">SYNAPSE QUOTE ENGINE</p></div>
      <a href="#quote-memory" onClick={()=>setMemoryOpen(true)}>بانک تعرفه و قوانین موتور</a>
    </header>
    {error&&<p className="fin-alert error" role="alert">{error}</p>}
    {message&&<p className="fin-alert success" role="status">{message}</p>}
    <section className={styles.panel} aria-labelledby="quote-bank-title">
      <div className={styles.bankHeading}>
        <h2 id="quote-bank-title">بانک خدمات و تعرفه‌ها</h2>
        <span>{data.version?money(services.filter(s=>s.rate!==null).length)+' خدمت دارای تعرفه':'در انتظار ورود بانک مصوب'}</span>
      </div>
      <nav className={styles.domains} aria-label="حوزه‌های خدمات">
        {Object.entries(quoteDomains).map(([id,label])=><button key={id} type="button" aria-pressed={domain===id}
          onClick={()=>{setDomain(domain===id?null:id as Domain);setSearch('');}}>{label}</button>)}
      </nav>
      <label className={styles.bankSearch}>جست‌وجو در {domain?quoteDomains[domain]:'همهٔ خدمات'}
        <input type="search" placeholder="نام، شرح یا کد خدمت" value={search} onChange={e=>setSearch(e.target.value)}/>
      </label>
      {(domain||search.trim())&&<div className={styles.bank}>{matching.map(s=><label key={s.code} className={styles.service}>
        <input type="checkbox" disabled={readonly} checked={picked.includes(s.code)} onChange={e=>setPicked(e.target.checked?[...picked,s.code]:picked.filter(code=>code!==s.code))}/>
        <span><bdi>{s.code}</bdi> · {s.title}{s.description&&<small>{s.description}</small>}{s.notes&&<small>{s.notes}</small>}</span>
        <span>{s.rate===null?'نیازمند بررسی':money(s.rate)+' ریال'}</span>
      </label>)}{matching.length===0&&<p>{search.trim()?'خدمتی مطابق جست‌وجو پیدا نشد.':'برای این حوزه هنوز خدمتی در بانک ثبت نشده است.'}</p>}</div>}
      {(domain||search.trim()||picked.length>0)&&<button type="button" className="button secondary" disabled={!picked.length||readonly}
        onClick={()=>{addServices(picked.flatMap(code=>services.filter(s=>s.code===code)));setPicked([]);}}>افزودن به جدول{picked.length>0?' · '+money(picked.length):''}</button>}
    </section>
    <section className={styles.panel}>
      <div className={styles.bankHeading}><h2>درخواست پژوهشگر</h2>
        <a href="#quote-rules" onClick={()=>{setMemoryOpen(true);setRulesOpen(true);}}>قوانین و زنجیرهٔ خدمات</a>
      </div>
      <div className={styles.actions}>
        <label>شناسه پروندهٔ پژوهشگر<input value={caseId} disabled={readonly} onChange={e=>mutate(()=>{setCaseId(e.target.value);setLinked('');})}/></label>
        <button className="button secondary" disabled={busy||!caseId||readonly}
          onClick={()=>void run(async()=>{const result=await call({action:'case',caseId});setLinked(result.title);if(result.descriptions.length)setWarnings(['شرح خدمات مستند پرونده',...result.descriptions]);})}>بررسی پرونده</button>
        {linked&&<span>{linked}</span>}
      </div>
      <label>متن درخواست<textarea rows={4} disabled={busy||readonly} value={request} maxLength={30000}
        onChange={e=>mutate(()=>setRequest(e.target.value))} placeholder="شرح خدمت، تعداد نمونه یا متن ایمیل پژوهشگر"/></label>
      <div className={styles.actions}>
        <label className={styles.attach}>افزودن متن از فایل
          <input type="file" accept=".txt,.csv,.pdf" disabled={busy||readonly} onChange={e=>{const file=e.target.files?.[0];if(file)void attach(file);e.target.value='';}}/>
        </label>
        <button className="button" disabled={busy||readonly||!request.trim()} onClick={()=>void analyze()}>ساخت پیش‌فاکتور</button>
      </div>
      <small>فایل TXT، CSV یا PDF دارای متن تا ۵ مگابایت. متن فایل به درخواست اضافه می‌شود و ساخت پیش‌فاکتور ردیف‌های پیشنهادی را در جدول می‌آورد.</small>
      {attachment&&<small role="status">متن فایل «{attachment}» اضافه شد.</small>}
      {warnings.length>0&&<ul>{warnings.map(w=><li key={w}>{w}</li>)}</ul>}
    </section>
    <section className={styles.panel}>
      <h2>جدول پیش‌فاکتور</h2>
      {!readonly&&<div className={styles.rowPicker}>
        <label>جست‌وجو و افزودن خدمت
          <input type="search" placeholder="نام، شرح یا کد خدمت" value={serviceSearch} onChange={e=>setServiceSearch(e.target.value)}/>
        </label>
        {serviceSearch.trim()&&(rowMatches.length>0?<ul>
          {rowMatches.map(s=><li key={s.code}><button type="button" onClick={()=>{addServices([s]);setServiceSearch('');}}>
            <span>{s.title} · <bdi>{s.code}</bdi></span><small>{s.rate===null?'نیازمند بررسی':money(s.rate)+' ریال'} · افزودن</small>
          </button></li>)}
        </ul>:<small>خدمتی مطابق جست‌وجو پیدا نشد.</small>)}
      </div>}
      <div className={styles.scroll}><table>
        <thead><tr>{['ردیف','شرح خدمات','توضیحات تخصصی','تعداد','واحد شمارش','بهای واحد ریالی','مبلغ کل ریالی','عملیات'].map(h=><th key={h}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((row,i)=>{
          const patch=(changes:Partial<Line>)=>changeRows(rows.map((line,index)=>index===i?{...line,...changes}:line));
          const rateAllowed=(data.services as Service[]).some(s=>s.code===row.code&&s.rate!==null);
          return <tr key={row.code+':'+i}>
            <td>{i+1}</td><td><input aria-label="شرح خدمت" value={row.title} disabled={readonly} onChange={e=>patch({title:e.target.value})}/><small>{row.code}</small></td>
            <td><textarea aria-label="توضیحات تخصصی" value={row.notes} disabled={readonly} onChange={e=>patch({notes:e.target.value})}/></td>
            <td><input aria-label="تعداد" type="number" min="1" value={row.quantity??''} disabled={readonly} onChange={e=>patch({quantity:numeric(e.target.value)})}/></td>
            <td><input aria-label="واحد شمارش" value={row.unit} disabled={readonly} onChange={e=>patch({unit:e.target.value})}/></td>
            <td>{rateAllowed||readonly?<input aria-label="بهای واحد ریالی" type="number" min="1" value={row.rate??''} disabled={readonly} onChange={e=>patch({rate:numeric(e.target.value)})}/>:<small>نیازمند بررسی</small>}</td>
            <td>{money(totals?.rowTotals[i]??null)}</td>
            <td><button className="button secondary" disabled={readonly} onClick={()=>changeRows(rows.filter((_,index)=>index!==i))}>حذف</button></td>
          </tr>;
        })}</tbody>
      </table></div>
      <button className="button secondary" disabled={readonly} onClick={()=>changeRows([...rows,{code:'MAN-'+crypto.randomUUID(),title:'',domain:domain??'OTHER',unit:'خدمت',quantity:null,rate:null,notes:''}])}>ثبت دستی خدمت نیازمند بررسی</button>
    </section>
    <section className={styles.panel}>
      <h2>خلاصه مالی</h2>
      <div className={styles.actions}>
        <label>تخفیف ریالی<input type="number" min="0" value={discount} disabled={readonly||fullPayment} onChange={e=>mutate(()=>setDiscount(Number(e.target.value)))}/></label>
        <label><input type="checkbox" checked={vat} disabled={readonly} onChange={e=>mutate(()=>setVat(e.target.checked))}/> ارزش افزوده</label>
        {vat&&<label>نرخ درصد<input type="number" min="0" max="100" step=".01" value={tax} disabled={readonly} onChange={e=>mutate(()=>setTax(Number(e.target.value)))}/></label>}
        <label><input type="checkbox" checked={fullPayment} disabled={readonly} onChange={e=>mutate(()=>setFullPayment(e.target.checked))}/> درخواست تخفیف ۱۰٪ تسویه کامل</label>
      </div>
      <dl className={styles.totals}>
        {Object.entries(totals?.groups||{}).map(([key,value])=><div key={key}><dt>{quoteDomains[key as Domain]}</dt><dd>{money(value)} ریال</dd></div>)}
        <div><dt>جمع خدمات</dt><dd>{money(totals?.subtotal??null)} ریال</dd></div>
        <div><dt>ارزش افزوده</dt><dd>{money(totals?.vat??null)} ریال</dd></div>
        <div><dt>مبلغ نهایی</dt><dd>{totals&&totals.incomplete===0?money(totals.total)+' ریال':'در انتظار تکمیل ردیف‌ها'}</dd></div>
      </dl>
      <label>شرایط پرداخت<textarea value={payment} maxLength={4000} disabled={readonly} onChange={e=>mutate(()=>setPayment(e.target.value))}/></label>
      <label>توضیحات انتهای پیش‌فاکتور<textarea value={notes} maxLength={4000} disabled={readonly} onChange={e=>mutate(()=>setNotes(e.target.value))}/></label>
      <div className={styles.actions}>
        <button className="button" disabled={busy||readonly||!rows.length||!caseId||!totals} onClick={()=>void save()}>ثبت</button>
        {data.president&&<><label>صندوق رسمی ارسال<select value={sender} disabled={doc?.status==='sent'} onChange={e=>setSender(e.target.value)}>
          <option value="">انتخاب صندوق</option>{data.senders.map((s:any)=><option key={s.id} value={s.id}>{s.address}</option>)}</select></label>
          <button className="button" disabled={busy||!doc||dirty||!sender||doc.status==='sent'||!data.templateReady||!totals||totals.incomplete>0}
            onClick={()=>void send()}>تأیید و ارسال</button></>}
        <button className="button secondary" onClick={()=>setPreview(!preview)}>پیش‌نمایش</button>
        {actionButtons}
      </div>
      {!data.templateReady&&data.president&&<p>برای صدور رسمی، قالب بانکی تأییدشده را در حافظه وارد کنید.</p>}
      {preview&&<article className={styles.preview}><h3>پژوهشکده سلول و بافت هوشمند</h3><p>پیش‌نمایش پیش‌فاکتور</p><p>{linked||caseId}</p><ol>
        {rows.map((row,i)=><li key={row.code+i}>{row.title} · {row.quantity??'در انتظار تعداد'} {row.unit} · {money(totals?.rowTotals[i]??null)} ریال</li>)}</ol><p>{payment}</p><p>{notes}</p></article>}
    </section>
    <details id="quote-memory" className={styles.panel} open={memoryOpen} onToggle={e=>setMemoryOpen(e.currentTarget.open)}>
      <summary>بانک تعرفه، حافظه و قوانین موتور</summary>
      <ol className={styles.memory}>{memoryNames.map(name=><li key={name}>{name}</li>)}</ol>
      <p>نسخه کاتالوگ: {data.version||'وارد نشده'} · قالب رسمی: {data.templateReady?'فعال':'در انتظار ورود'}</p>
      <p><a href={approvedCatalogUrl} target="_blank" rel="noreferrer">کاتالوگ مصوب</a> · <a href={approvedTemplateUrl} target="_blank" rel="noreferrer">منابع قالب و قوانین</a></p>
      {data.president&&<div className={styles.actions}>
        <label>ورود کاتالوگ مصوب JSON<input type="file" accept=".json" disabled={busy} onChange={e=>{const file=e.target.files?.[0];if(file)void importOfficial(file,'import_catalog');e.target.value='';}}/></label>
        <label>ورود قالب بانکی مصوب XLSX<input type="file" accept=".xlsx" disabled={busy} onChange={e=>{const file=e.target.files?.[0];if(file)void importOfficial(file,'import_template');e.target.value='';}}/></label>
      </div>}
      <details>
        <summary>پیشنهاد خدمت در مخزن سایر خدمات</summary>
        <form className={styles.editor} onSubmit={e=>{e.preventDefault();const p=Object.fromEntries(new FormData(e.currentTarget));
          void run(async()=>{await call({...p,action:'propose_service',rate:numeric(String(p.rate||''))});await reload();},'خدمت برای تأیید ثبت شد.');}}>
          {Object.entries(fieldLabels).map(([name,label])=><label key={name}>{label}<input name={name} required={['code','title','description','unit','source'].includes(name)}/></label>)}
          <label>حوزه آزمایشگاهی<select name="domain" defaultValue="OTHER">{Object.entries(quoteDomains).map(([id,title])=><option key={id} value={id}>{title}</option>)}</select></label>
          <label>تعرفه ریالی<input name="rate" type="number" min="1"/></label>
          <label>تاریخ اعتبار<input name="validFrom" type="date"/></label>
          <button className="button secondary" disabled={busy}>ثبت پیشنهاد خدمت</button>
        </form>
      </details>
      <details id="quote-rules" open={rulesOpen} onToggle={e=>setRulesOpen(e.currentTarget.open)}>
        <summary>ثبت قانون و زنجیرهٔ خدمات</summary>
        <p>عبارت‌هایی را که ممکن است در درخواست بیایند وارد کنید. سپس کد خدمات را به‌ترتیب اجرا بنویسید. پس از تأیید رئیس پژوهشکده، تطبیق یکی از عبارت‌ها ردیف‌های زنجیره را به پیش‌فاکتور اضافه می‌کند.</p>
        <form className={styles.editor} onSubmit={e=>{e.preventDefault();const p=Object.fromEntries(new FormData(e.currentTarget));
          void run(async()=>{await call({...p,action:'propose_rule'});await reload();},'قاعده برای تأیید ثبت شد.');}}>
          <label>عبارت‌های محرک و مترادف‌ها<input name="aliases" required placeholder="جداشده با ویرگول"/></label>
          <label>کد خدمات به‌ترتیب اجرا<input name="codes" required placeholder="جداشده با ویرگول"/></label>
          <label>توضیح قانون و شرط‌ها برای ردیف‌های پیشنهادی<textarea name="notes" required/></label>
          <button className="button secondary" disabled={busy}>ثبت پیشنهاد قاعده</button>
        </form>
      </details>
      <h3>زنجیره‌ها و قواعد فعال</h3>
      <p>زنجیره‌های داخلی Real-time PCR و IHC با اطلاعاتی که در درخواست مشخص شده‌اند، ردیف پیشنهاد می‌دهند. موارد نامشخص برای بررسی نمایش داده می‌شوند.</p>
      {data.rules.map((r:any)=><p key={r.id}>{r.aliases.join('، ')} · <bdi>{r.codes.join(' → ')}</bdi> · {r.notes}</p>)}
      {data.pending.map((p:any)=><div className={styles.actions} key={p.id}><span>{p.title||p.notes}{p.rate!=null?' · '+money(p.rate)+' ریال':''}</span>
        <button className="button secondary" disabled={busy} onClick={()=>void run(async()=>{
          await call({action:'approve_memory',kind:p.kind,id:p.id,version:p.version});await reload();
        },'در حافظه تصویب شد.')}>تأیید حافظه</button></div>)}
    </details>
    <details className={styles.panel}>
      <summary>پیش‌فاکتورهای ثبت‌شده</summary>
      <button className="button secondary" onClick={newQuote}>پیش‌فاکتور جدید</button>
      {data.quotes.map((q:any)=><div className={styles.actions} key={q.id}>
        <span>{q.caseTitle} · {q.status==='sent'?'ارسال‌شده':q.status==='sending'?'تأییدشده، پیگیری ارسال':'پیش‌نویس'}</span>
        <button className="button secondary" onClick={()=>loadQuote(q)}>باز کردن</button>
      </div>)}
    </details>
  </main>;
}
