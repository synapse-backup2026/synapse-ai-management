'use client';

import {useState,type FormEvent} from 'react';
import {terms} from './scientific-terminology';
import styles from './workspace-tools.module.css';

const draftForms={
 personal:{filename:'personal-research-draft',fields:[
  {name:'project',label:'عنوان پروژه'},
  {name:'tasks',label:'وظایف و پیگیری‌ها'},
  {name:'notes',label:'یادداشت پژوهشی'},
 ]},
 reviewer:{filename:'scientific-review-draft',fields:[
  {name:'document',label:'عنوان سند'},
  {name:'strengths',label:'نقاط قوت'},
  {name:'revisions',label:'موارد نیازمند بازبینی'},
 ],checks:['پرسش پژوهش روشن است','روش تحلیل مستند شده است','محدودیت‌ها بیان شده‌اند']},
 molecular:{filename:'molecular-qc-notes',fields:[
  {name:'sample',label:'شناسه داخلی نمونه'},
  {name:'assay',label:'نام آزمون ثبت‌شده'},
  {name:'notes',label:'یادداشت کنترل کیفیت'},
 ],checks:['شناسه با برگهٔ پذیرش تطبیق دارد','واحدهای گزارش ثبت شده‌اند','بازبینی انسانی انجام شده است']},
 interpretation:{filename:'results-interpretation-draft',fields:[
  {name:'result',label:'یافتهٔ اصلی'},
  {name:'evidence',label:'جدول، نمودار یا دادهٔ پشتیبان'},
  {name:'limitations',label:'محدودیت‌های تفسیر'},
 ]},
} as const;

type DraftWorkspace=keyof typeof draftForms;

function DraftForm({workspace}:{workspace:DraftWorkspace}){
 const [draft,setDraft]=useState<Record<string,FormDataEntryValue>|null>(null);
 const form=draftForms[workspace];
 return <form className={styles.panel} onSubmit={event=>{
  event.preventDefault();
  setDraft(Object.fromEntries(new FormData(event.currentTarget)));
 }} onChange={()=>setDraft(null)}>
  <div className={styles.flow}>
   <p>پیش‌نویس تا زمان باز بودن صفحه در دسترس است. برای نگهداری، فایل را دریافت کنید.</p>
   {form.fields.map((field,index)=><label key={field.name}>{field.label}
    {index===0?<input required name={field.name} maxLength={200}/>:<textarea name={field.name} rows={3} maxLength={5000}/>}
   </label>)}
   {workspace==='interpretation'&&<label>روش تحلیل<select name="method" dir="auto">
    <option value="">انتخاب روش</option>
    {[terms.linear,terms.welch,terms.anova].map(term=><option key={term.name}>{term.name}</option>)}
   </select></label>}
   {'checks' in form&&<fieldset><legend>چک‌لیست بازبینی</legend>{form.checks.map((check,index)=>
    <label key={check}><span><input type="checkbox" name={'check-'+index} value={check}/> {check}</span></label>
   )}</fieldset>}
   <button type="submit">آماده‌سازی پیش‌نویس</button>
   {draft&&<a download={form.filename+'.json'} href={'data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(draft,null,2))}>دریافت پیش‌نویس</a>}
  </div>
 </form>;
}

function QualityCheck(){
 const [raw,setRaw]=useState('');
 const [result,setResult]=useState<{rows:number;missing:number;duplicates:number;irregular:number}|null>(null);
 function check(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const lines=raw.split(/\r?\n/).filter(line=>line.trim());
  const separator=lines[0]?.includes('\t')?'\t':',';
  const rows=lines.map(line=>line.split(separator).map(cell=>cell.trim()));
  const width=rows[0]?.length??0;
  setResult({
   rows:rows.length,
   missing:rows.reduce((count,row)=>count+row.filter(cell=>!cell).length+Math.max(0,width-row.length),0),
   duplicates:rows.length-new Set(rows.map(row=>JSON.stringify(row))).size,
   irregular:rows.filter(row=>row.length!==width).length,
  });
 }
 return <form className={styles.panel} onSubmit={check}>
  <div className={styles.flow}>
   <label>دادهٔ ساده با جداکنندهٔ ویرگول یا Tab<textarea name="data" rows={6} required maxLength={200000} dir="auto"
    value={raw} onChange={event=>{setRaw(event.target.value);setResult(null)}}/></label>
   <p>ردیف عنوان را کنار بگذارید. دادهٔ نقل‌قول‌دار را با جداکنندهٔ Tab وارد کنید.</p>
   <button type="submit">بررسی کیفیت</button>
   {result&&<output aria-live="polite">ردیف‌ها {result.rows}، سلول‌های خالی {result.missing}، ردیف‌های تکراری {result.duplicates}، ردیف‌های با تعداد ستون متفاوت {result.irregular}</output>}
  </div>
 </form>;
}

function Viability(){
 const [result,setResult]=useState<number|null>(null);
 return <form className={styles.panel} onSubmit={event=>{
  event.preventDefault();
  const data=new FormData(event.currentTarget);
  const live=Number(data.get('live')),dead=Number(data.get('dead'));
  setResult(live+dead>0?100*live/(live+dead):NaN);
 }} onChange={()=>setResult(null)}>
  <div className={styles.flow}>
   <h2><bdi>{terms.viability.name}</bdi></h2>
   <label>تعداد سلول‌های زنده<input type="number" name="live" required min="0" step="1" dir="ltr"/></label>
   <label>تعداد سلول‌های مرده<input type="number" name="dead" required min="0" step="1" dir="ltr"/></label>
   <button type="submit">محاسبه</button>
   {result!==null&&<output aria-live="polite">{Number.isFinite(result)?<bdi dir="ltr">{result.toFixed(2)}%</bdi>:'مجموع شمارش باید بیشتر از صفر باشد.'}</output>}
  </div>
 </form>;
}

export function SpecialistTools({workspace}:{workspace:DraftWorkspace|'quality'|'culture'}){
 if(workspace==='quality')return <QualityCheck/>;
 if(workspace==='culture')return <Viability/>;
 return <DraftForm workspace={workspace}/>;
}
