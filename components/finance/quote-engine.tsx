'use client';
import {PawPrint,Microscope,FlaskConical,Dna,TestTubes,Beaker,Layers,Boxes,LayoutGrid} from 'lucide-react';
import {useState} from 'react';
import {quoteDomains,memoryNames,approvedTemplateUrl,approvedCatalogDownload,approvedTemplateDownload,sampleQuote,defaultPayment,normalizeQuoteText,lineFrom,quoteTotals} from '../../lib/quote-engine-policy';
import type {Domain,Line,Service} from '../../lib/quote-engine-policy';
import {defaultQuoteFooter,quoteFooterForTax} from '../../lib/quote-footer';
import styles from './quote-engine.module.css';

const money=(n:number|null)=>n===null?'—':n.toLocaleString('fa-IR');
const numeric=(s:string)=>s===''?null:Number(s);
const fieldLabels:Record<string,string>={code:'کد اختصاصی (OTH-…)',title:'نام فارسی',english:'نام انگلیسی',aliases:'مترادف‌ها، جداشده با ویرگول',description:'شرح کامل',unit:'واحد شمارش',steps:'مراحل اجرایی',formula:'فرمول',sample:'شرایط نمونه',notes:'حوزه، قوانین و توضیحات',source:'منبع اطلاعات'};

const domainIcons={AN:PawPrint,HP:Microscope,CEL:FlaskConical,MO:Dna,WB:TestTubes,BIO:Beaker,EL:Layers,MIC:Boxes,OTHER:LayoutGrid};

function QuotePreview({value,number}:any){
 return <article className={styles.preview}>
  <header><div><h3>پژوهشکده سلول و بافت هوشمند | SYNAPSE</h3><p>پیش‌فاکتور خدمات پژوهشی · {number}</p></div></header>
  <p>محقق: {value.client} · پروژه: {value.caseTitle}</p>
  <div className={styles.scroll}><table><thead><tr>{['ردیف','شرح خدمات','توضیحات','تعداد','واحد','بهای واحد (ریال)','مبلغ کل (ریال)'].map(title=><th key={title}>{title}</th>)}</tr></thead>
  <tbody>{value.lines.map((line:Line,index:number)=><tr key={index}><td>{index+1}</td><td>{line.title}</td><td>{line.notes}</td>
   <td>{line.quantity??'—'}</td><td>{line.unit}</td><td>{money(line.rate)}</td><td>{money(value.totals?.rowTotals[index]??null)}</td></tr>)}</tbody></table></div>
  <footer><p>جمع خدمات: {money(value.totals?.subtotal??null)} · تخفیف: {money(value.totals?.discount??null)} · مالیات: {money(value.totals?.vat??null)} ریال</p>
   <p><strong>مبلغ نهایی: {money(value.totals?.total??null)} ریال</strong></p><p>{value.payment}</p><p>{value.notes}</p>{value.footer&&<div style={{whiteSpace:'pre-wrap'}}>{value.footer}</div>}</footer>
 </article>;
}

export default function QuoteEngine({initialData,caseId:initialCase=''}:{initialData:any;caseId?:string}){
  const [data,setData]=useState(initialData);
  const [footerDraft,setFooterDraft]=useState(initialData.footer?.text||defaultQuoteFooter);
  const [catalogFile,setCatalogFile]=useState<File|null>(null);
  const [templateFile,setTemplateFile]=useState<File|null>(null);
  const [importStatus,setImportStatus]=useState('');
  const [domain,setDomain]=useState<Domain>('AN');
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
  const [doc,setDoc]=useState<{id:string;version:number;status:string;recipientReady?:boolean;footer?:string;footerBase?:string}|null>(null);
  const [dirty,setDirty]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');
  const [sender,setSender]=useState(initialData.senders.length===1?initialData.senders[0].id:'');
  const [preview,setPreview]=useState(false);
  const readonly=!!doc&&doc.status!=='draft';
  const mutate=(fn:()=>void)=>{if(!readonly){fn();setDirty(true);}};
  const changeRows=(next:Line[])=>mutate(()=>setRows(next));
  const matching=(data.services as Service[]).filter(s=>(s.domain===domain||domain==='OTHER'&&s.code.startsWith('OTH-'))&&normalizeQuoteText(
    [s.code,s.title,s.english,...(s.aliases||[])].join(' ')).includes(normalizeQuoteText(search)));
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
    setDirty(false);setWarnings([]);setSender(item.senderId||(data.senders.length===1?data.senders[0].id:''));
  }
  function newQuote(){
    setDoc(null);setRequest('');setRows([]);setCaseId(initialCase);setLinked('');setNotes('');setPayment(defaultPayment);
    setDiscount(0);setVat(false);setFullPayment(false);setDirty(false);setWarnings([]);setSender(data.senders.length===1?data.senders[0].id:'');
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
      mutate(()=>setRequest([request,file.name,content].filter(Boolean).join('\n')));
    });
  }
  async function importOfficial(file:File,action:'import_catalog'|'import_template'){
    setImportStatus('');
    await run(async()=>{
      if(file.size>300000)throw Error('حجم فایل باید کمتر از ۳۰۰ کیلوبایت باشد.');
      const payload=action==='import_catalog'?{raw:await file.text()}:{
        base64:btoa(Array.from(new Uint8Array(await file.arrayBuffer()),byte=>String.fromCharCode(byte)).join(''))};
      const saved=await call({action,...payload});
      await reload();
      setImportStatus(file.name+' · نسخه '+money(saved.version)+' ثبت شد.');
      if(action==='import_catalog')setCatalogFile(null);
      else setTemplateFile(null);
    });
  }
  const actionButtons=doc&&!dirty&&<div className={styles.actions}>
    <a className="button secondary" href={'/api/quote-engine?id='+doc.id+'&format=xlsx'}>Excel</a>
    <a className="button secondary" href={'/api/quote-engine?id='+doc.id+'&format=pdf'}>PDF</a>
  </div>;
  return <main className={`financial-page ${styles.engine}`}>
    <header><h1>برآورد مالی و پیش‌فاکتور</h1><p dir="ltr">SYNAPSE QUOTE ENGINE</p></header>
    {error&&<p className="fin-alert error" role="alert">{error}</p>}
    {message&&<p className="fin-alert success" role="status">{message}</p>}
    <nav className={styles.domains} aria-label="بانک خدمات">{Object.entries(quoteDomains).map(([id,label])=>{const Icon=domainIcons[id as Domain];return <button key={id} type="button" className="button secondary" aria-pressed={domain===id}
        onClick={()=>{setDomain(id as Domain);setPicked([]);setSearch('');}}><Icon size={22} aria-hidden="true"/><span>{label}</span></button>;})}</nav>
    <details className={styles.panel} open>
      <summary>{quoteDomains[domain]} · بانک خدمات</summary>
      {!data.version&&<p>کاتالوگ مصوب هنوز وارد حافظه نشده است.</p>}
      <input type="search" aria-label="جست‌وجوی بانک خدمات" placeholder="نام یا کد خدمت" value={search} onChange={e=>setSearch(e.target.value)}/>
      <div className={styles.bank}>{matching.map(s=><label key={s.code} className={styles.service}>
        <input type="checkbox" disabled={readonly} checked={picked.includes(s.code)} onChange={e=>setPicked(e.target.checked?[...picked,s.code]:picked.filter(code=>code!==s.code))}/>
        <span><bdi>{s.code}</bdi> · {s.title}{s.description&&<small>{s.description}</small>}{s.notes&&<small>{s.notes}</small>}</span>
        <span>{s.rate===null?'نیازمند بررسی':money(s.rate)+' ریال'}</span>
      </label>)}{matching.length===0&&<p>خدمتی در این بانک پیدا نشد.</p>}</div>
      <button type="button" className="button secondary" disabled={!picked.length||readonly}
        onClick={()=>{changeRows([...rows,...(data.services as Service[]).filter(s=>picked.includes(s.code)).map(s=>lineFrom(s))]);setPicked([]);}}>افزودن خدمات انتخاب‌شده</button>
    </details>
    <section className={styles.panel}>
      <div className={styles.actions}>
        <label>شناسه پروندهٔ پژوهشگر<input value={caseId} disabled={readonly} list="quote-case-options" onChange={e=>mutate(()=>{setCaseId(e.target.value);setLinked('');})}/></label>
        <datalist id="quote-case-options">{(data.cases||[]).map((entry:any)=><option key={entry.id} value={entry.id}>{[entry.code,entry.invoice,entry.title].filter(Boolean).join(' · ')}</option>)}</datalist>
        <button className="button secondary" disabled={busy||!caseId||readonly}
          onClick={()=>void run(async()=>{const result=await call({action:'case',caseId});setLinked(result.title);if(result.descriptions.length)setWarnings(['شرح خدمات مستند پرونده',...result.descriptions]);})}>بررسی پرونده</button>
        {linked&&<span>{linked}</span>}
      </div>
      <label>متن درخواست پژوهشگر<textarea rows={6} disabled={readonly} value={request} maxLength={30000}
        onChange={e=>mutate(()=>setRequest(e.target.value))} placeholder="متن درخواست، ایمیل یا تیکت را وارد کنید."/></label>
      <div className={styles.actions}>
        <label>پیوست متنی<input type="file" accept=".txt,.csv,.pdf" disabled={busy||readonly} onChange={e=>{const file=e.target.files?.[0];if(file)void attach(file);e.target.value='';}}/></label>
        <button className="button" disabled={busy||readonly||!request.trim()} onClick={()=>void analyze()}>ساخت پیش‌فاکتور</button>
      </div>
      {warnings.length>0&&<ul>{warnings.map(w=><li key={w}>{w}</li>)}</ul>}
    </section>
    <section className={styles.panel}>
      <h2>جدول پیش‌فاکتور</h2>
      <div className={styles.scroll}><table>
        <thead><tr>{['ردیف','شرح خدمات','توضیحات تخصصی','تعداد','واحد شمارش','بهای واحد ریالی','مبلغ کل ریالی','عملیات'].map(h=><th key={h}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((row,i)=>{
          const patch=(changes:Partial<Line>)=>changeRows(rows.map((line,index)=>index===i?{...line,...changes}:line));
          const rateAllowed=(data.president&&row.code.startsWith('MAN-'))||(data.services as Service[]).some(s=>s.code===row.code&&s.rate!==null);
          return <tr key={row.code+':'+i}>
            <td>{i+1}</td><td><input aria-label="شرح خدمت" value={row.title} disabled={readonly} onChange={e=>patch({title:e.target.value})}/><small>{row.code}</small>{!readonly&&<select aria-label={'انتخاب خدمت برای ردیف '+(i+1)} value={(data.services as Service[]).some(service=>service.code===row.code)?row.code:''} onChange={event=>{
             const selected=(data.services as Service[]).find(service=>service.code===event.target.value);
             if(selected)patch(lineFrom(selected,row.quantity,row.notes));
            }}><option value="">انتخاب از بانک خدمات</option>
             {(data.services as Service[]).filter(service=>service.domain===domain||service.domain===row.domain||service.code===row.code).map(service=><option key={service.code} value={service.code}>{service.code} · {service.title} · {money(service.rate)} ریال</option>)}
            </select>}</td>
            <td><textarea aria-label="توضیحات تخصصی" value={row.notes} disabled={readonly} onChange={e=>patch({notes:e.target.value})}/></td>
            <td><input aria-label="تعداد" type="number" min="1" value={row.quantity??''} disabled={readonly} onChange={e=>patch({quantity:numeric(e.target.value)})}/></td>
            <td><input aria-label="واحد شمارش" value={row.unit} disabled={readonly} onChange={e=>patch({unit:e.target.value})}/></td>
            <td>{rateAllowed||readonly?<input aria-label="بهای واحد ریالی" type="number" min="1" value={row.rate??''} disabled={readonly} onChange={e=>patch({rate:numeric(e.target.value)})}/>:<small>نیازمند بررسی</small>}</td>
            <td>{money(totals?.rowTotals[i]??null)}</td>
            <td><button className="button secondary" disabled={readonly} onClick={()=>changeRows(rows.filter((_,index)=>index!==i))}>حذف</button></td>
          </tr>;
        })}</tbody>
      </table></div>
      <button className="button secondary" disabled={readonly} onClick={()=>changeRows([...rows,{code:'MAN-'+crypto.randomUUID(),title:'',domain,unit:'خدمت',quantity:null,rate:null,notes:''}])}>افزودن ردیف نیازمند بررسی</button>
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
      {!readonly&&<p>{!caseId.trim()?'برای ثبت، شناسهٔ پرونده را وارد کنید.':!rows.length?'برای ثبت، دست‌کم یک ردیف خدمت اضافه کنید.':!totals?'مقادیر مالی را بررسی کنید.':''}</p>}
      {data.president&&doc?.status!=='sent'&&<p>{!doc||dirty?'برای ارسال، ابتدا پیش‌نویس فعلی را ثبت کنید.':
       !data.templateReady?'برای ارسال، قالب بانکی مصوب را در حافظه موتور وارد کنید.':
       doc.recipientReady===false?'برای ارسال، پرونده باید به حساب پژوهشگر دارای ایمیل معتبر متصل باشد.':
       !data.senders.length?'صندوق Gmail دارای مجوز ارسال در سامانه فعال نیست.':
       !sender?'صندوق رسمی ارسال را انتخاب کنید.':
       !totals||totals.incomplete>0?'تعداد و بهای ردیف‌ها را تکمیل و ثبت کنید.':''}</p>}
      {preview&&<QuotePreview number={doc?.id||'پیش‌نویس'} value={{client:linked||caseId||'—',caseTitle:linked||'—',lines:rows,totals,payment,notes,footer:quoteFooterForTax(doc?(doc.footerBase??doc.footer??''):(data.footer?.text||defaultQuoteFooter),vat?Math.round(tax*100):0)}}/>}
      <details><summary>نمونهٔ فاکتور موتور</summary><QuotePreview number="نمونه" value={{...sampleQuote(),footer:data.footer?.text||defaultQuoteFooter}}/>
       <div className={styles.actions}><a href="/api/quote-engine?id=sample&format=pdf">دانلود نمونه PDF</a>
        <a href="/api/quote-engine?id=sample&format=xlsx">دانلود نمونه Excel</a></div>
      </details>
    </section>
    <details className={styles.panel}>
      <summary>حافظه و قوانین موتور</summary>
      <ol className={styles.memory}>{memoryNames.map(name=><li key={name}>{name}</li>)}</ol>
      <p>نسخه کاتالوگ: {data.version||'وارد نشده'} · قالب رسمی: {data.templateReady?'فعال':'در انتظار ورود'}</p>
      <p><a href={approvedCatalogDownload}>دانلود کاتالوگ مصوب JSON</a> · <a href={approvedTemplateDownload}>دانلود قالب بانکی XLSX</a> · <a href={approvedTemplateUrl} target="_blank" rel="noreferrer">منابع قالب و قوانین</a></p>
      {data.president&&<>
        <div className={styles.actions}>
          <label>انتخاب کاتالوگ JSON<input type="file" accept=".json,application/json" disabled={busy} onChange={event=>{setCatalogFile(event.target.files?.[0]||null);event.target.value='';}}/>{catalogFile?.name}</label>
          <button type="button" className="button secondary" disabled={busy||!catalogFile} onClick={()=>catalogFile&&void importOfficial(catalogFile,'import_catalog')}>ذخیره کاتالوگ</button>
          <label>انتخاب قالب بانکی XLSX<input type="file" accept=".xlsx" disabled={busy} onChange={event=>{setTemplateFile(event.target.files?.[0]||null);event.target.value='';}}/>{templateFile?.name}</label>
          <button type="button" className="button secondary" disabled={busy||!templateFile} onClick={()=>templateFile&&void importOfficial(templateFile,'import_template')}>ذخیره قالب بانکی</button>
        </div>
        {importStatus&&<p role="status">{importStatus}</p>}
      </>}
      <details>
        <summary>شرایط ثابت انتهای پیش‌فاکتور</summary>
        <p>این متن هنگام ثبت هر پیش‌فاکتور جدید به نسخهٔ همان سند اضافه می‌شود.</p>
        <label>قوانین و توضیحات ثابت<textarea rows={12} value={footerDraft} maxLength={16000}
          readOnly={!data.president} disabled={busy} onChange={event=>setFooterDraft(event.target.value)}/></label>
        {data.president&&<button type="button" className="button" disabled={busy||!footerDraft.trim()}
          onClick={()=>void run(async()=>{
            await call({action:'save_footer',footer:footerDraft,version:data.footer?.version||0});
            const model=await reload();setFooterDraft(model.footer.text);
          },'شرایط ثابت انتهای پیش‌فاکتور ذخیره شد.')}>ذخیره شرایط ثابت</button>}
      </details>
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
      <details>
        <summary>پیشنهاد قاعده و مترادف</summary>
        <form className={styles.editor} onSubmit={e=>{e.preventDefault();const p=Object.fromEntries(new FormData(e.currentTarget));
          void run(async()=>{await call({...p,action:'propose_rule'});await reload();},'قاعده برای تأیید ثبت شد.');}}>
          <label>کلیدواژه‌های درخواست<input name="aliases" required placeholder="جداشده با ویرگول"/></label>
          <label>کدهای مرتبط به ترتیب<input name="codes" required placeholder="جداشده با ویرگول"/></label>
          <label>متن قانون و شرط‌ها<textarea name="notes" required/></label>
          <button className="button secondary" disabled={busy}>ثبت پیشنهاد قاعده</button>
        </form>
      </details>
      {data.rules.map((r:any)=><p key={r.id}>{r.aliases.join('، ')} · {r.codes.join('، ')} · {r.notes}</p>)}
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
