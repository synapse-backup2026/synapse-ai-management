'use client';

import {useEffect,useId,useState} from 'react';
import Link from 'next/link';
import styles from './workspace-tools.module.css';

export function ToolMenu({items,selected,onSelect}:{items:readonly string[];selected:string;onSelect:(item:string)=>void}){
 return <nav className={styles.menu} aria-label="ابزارها">{items.map(item=><button type="button" key={item}
  aria-pressed={selected===item} onClick={()=>onSelect(item)}>{item}</button>)}</nav>;
}

const assistantTools=['چت علمی','پیشنهاد موضوع پایان‌نامه','طراحی آزمایش','کشف ایده و نوآوری','جستجوی مقاله','شبیه‌سازی آزمایش','خلاصه و ترجمه مقاله'] as const;

export function AssistantTools(){
 const [active,setActive]=useState<string>(assistantTools[0]);
 const [drafts,setDrafts]=useState<Record<string,string>>({});
 const [notice,setNotice]=useState('');
 const value=drafts[active]||'';
 const select=(item:string)=>{setActive(item);setNotice('')};
 return <div className={styles.columns}>
  <ToolMenu items={assistantTools} selected={active} onSelect={select}/>
  <div className={styles.flow}>
   <section className={styles.hero}><h2>امروز روی چه موضوعی کار می‌کنید؟</h2>
    <div className={styles.actions}>{['پیشنهاد موضوع پایان‌نامه','جستجوی مقاله','طراحی آزمایش'].map(item=><button type="button" key={item} onClick={()=>select(item)}>{item}</button>)}<Link href="/researcher/account?section=studio">تحلیل نتایج</Link></div>
   </section>
   <form className={styles.panel} onSubmit={event=>{event.preventDefault();setNotice('پیش‌نویس تا زمانی که این صفحه باز است در دسترس است. سرویس پاسخ‌دهی هنوز متصل نیست.')}}>
    <h2>{active}</h2><label>{active==='جستجوی مقاله'?'کلیدواژه‌های جستجو':active==='خلاصه و ترجمه مقاله'?'متن یا چکیدهٔ مقاله':'موضوع یا درخواست پژوهشی'}
     <textarea required value={value} onChange={event=>{setDrafts({...drafts,[active]:event.target.value});setNotice('')}} rows={5}/></label>
    {active==='جستجوی مقاله'?<a aria-disabled={!value.trim()} href={value.trim()?'https://pubmed.ncbi.nlm.nih.gov/?term='+encodeURIComponent(value.trim()):undefined} target="_blank" rel="noreferrer">جستجو در PubMed</a>:<button type="submit">آماده‌سازی درخواست</button>}
    {notice&&<p role="status">{notice}</p>}
   </form>
  </div>
 </div>;
}

const visionModes=['تحلیل تصویر','پاتولوژی دیجیتال','رنگ‌آمیزی عمومی (H&E)','رنگ‌آمیزی اختصاصی','ایمونوهیستوشیمی (IHC)','تحلیل بالینی','تحلیل پژوهشی','مدیریت پروژه‌های تصویری','گزارش‌ها و خروجی‌ها'] as const;
type ImageFacts={width:number;height:number;mean:number};

export function VisionTools(){
 const [mode,setMode]=useState<string>(visionModes[0]);
 const [file,setFile]=useState<File|null>(null);
 const [url,setUrl]=useState('');
 const [facts,setFacts]=useState<ImageFacts|null>(null);
 const [error,setError]=useState('');
 const [stain,setStain]=useState('H&E');
 const [zoom,setZoom]=useState(100);
 const [busy,setBusy]=useState(false);
 const fileId=useId();
 useEffect(()=>{
  if(!file){setUrl('');return}
  const link=URL.createObjectURL(file);setUrl(link);
  return ()=>URL.revokeObjectURL(link);
 },[file]);
 async function analyse(next:File){
  setFacts(null);setError('');setZoom(100);
  if(!['image/png','image/jpeg','image/webp'].includes(next.type)){setFile(null);setError('فایل PNG، JPEG یا WebP انتخاب کنید.');return}
  setFile(next);setBusy(true);
  try{
   const bitmap=await createImageBitmap(next);
   try{
    const canvas=document.createElement('canvas');
    const scale=Math.min(1,512/Math.max(bitmap.width,bitmap.height));
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    let sum=0;
    for(let i=0;i<data.length;i+=4)sum+=data[i]*.2126+data[i+1]*.7152+data[i+2]*.0722;
    setFacts({width:bitmap.width,height:bitmap.height,mean:sum/(data.length/4)});
   }finally{bitmap.close()}
  }catch{setError('خواندن تصویر انجام نشد. فایل را بررسی کنید.');setFile(null)}
  finally{setBusy(false)}
 }
 return <div className={styles.columns}><ToolMenu items={visionModes} selected={mode} onSelect={item=>{
  setMode(item);
  if(item.includes('H&E'))setStain('H&E');
  if(item.includes('IHC'))setStain('IHC');
  if(item==='رنگ‌آمیزی اختصاصی')setStain('اختصاصی');
 }}/>
 <div className={styles.flow}>
  <section className={styles.panel}><h2>{mode}</h2>
   <div className={styles.actions}><label htmlFor={fileId}>بارگذاری تصویر</label><input id={fileId} type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={event=>{const next=event.target.files?.[0];if(next)void analyse(next);event.target.value=''}}/>
    <label>نوع رنگ‌آمیزی<select value={stain} onChange={event=>setStain(event.target.value)}><option>H&E</option><option>IHC</option><option>اختصاصی</option></select></label>
   </div>
   {error&&<p role="alert">{error}</p>}
   {url&&<><label>بزرگ‌نمایی<input type="range" min="50" max="200" value={zoom} onChange={event=>setZoom(Number(event.target.value))}/></label>
    <div className={styles.imageViewport}><img src={url} alt="تصویر آزمایشگاهی انتخاب‌شده" style={{width:zoom+'%'}}/></div></>}
  </section>
  <section className={styles.panel} aria-live="polite"><h2>نتایج و گزارش</h2>
   {busy?<p>در حال خواندن تصویر…</p>:facts?<><dl className={styles.metrics}>
    <div><dt>ابعاد تصویر</dt><dd><bdi>{facts.width} × {facts.height} px</bdi></dd></div>
    <div><dt>میانگین روشنایی</dt><dd><bdi>{facts.mean.toFixed(1)} / 255</bdi></dd></div>
   </dl><a download="image-metrics.json" href={'data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify({...facts,stain},null,2))}>دریافت گزارش فنی تصویر</a></>:<p>با انتخاب تصویر، شاخص‌های فنی آن نمایش داده می‌شوند.</p>}
   <p>پردازش تصویر در مرورگر انجام می‌شود. تحلیل تشخیصی و تفسیر بافت به سرویس اعتبارسنجی‌شده نیاز دارد.</p>
  </section>
 </div></div>;
}

const labModes=['مانیتورینگ آزمایشگاهی','طراحی آزمایش (DoE)','پردازش و تحلیل داده','شبیه‌سازی و مدل‌سازی','بیوانفورماتیک (AI)','مدیریت نمونه‌ها','گزارش و مستندات','نتایج آزمایش‌ها','محاسبهٔ مولاریته'] as const;
const labLinks:Record<string,string>={
 'مانیتورینگ آزمایشگاهی':'orders','پردازش و تحلیل داده':'studio','مدیریت نمونه‌ها':'samples',
 'بیوانفورماتیک (AI)':'assistant','شبیه‌سازی و مدل‌سازی':'assistant','طراحی آزمایش (DoE)':'assistant','گزارش و مستندات':'studio',
};
export function LabTools(){
 const [active,setActive]=useState<string>('محاسبهٔ مولاریته');
 const [result,setResult]=useState<number|null>(null);
 return <div className={styles.columns}><ToolMenu items={labModes} selected={active} onSelect={setActive}/>
  <section className={styles.panel}><h2>{active}</h2>
   {active==='محاسبهٔ مولاریته'?<form className={styles.flow} onSubmit={event=>{
    event.preventDefault();const data=new FormData(event.currentTarget);
    const value=Number(data.get('mass'))/(Number(data.get('molarMass'))*(Number(data.get('volume'))/1000));
    setResult(Number.isFinite(value)?value:null);
   }} onChange={()=>setResult(null)}>
    <label>جرم ماده (g)<input type="number" name="mass" min="0" step="any" required/></label>
    <label>جرم مولی (g/mol)<input type="number" name="molarMass" min="0.000001" step="any" required/></label>
    <label>حجم محلول (mL)<input type="number" name="volume" min="0.000001" step="any" required/></label>
    <button type="submit">محاسبه</button>
    {result!==null&&<output><bdi>{result.toPrecision(6)} mol/L</bdi></output>}
   </form>:active==='نتایج آزمایش‌ها'?<><p>سوابق سفارش‌ها و وضعیت آن‌ها در پنل پژوهشی قابل مشاهده است.</p><Link href="/researcher/account?section=orders">باز کردن سفارش‌ها و وضعیت</Link></>:
    <Link href={'/researcher/account?section='+labLinks[active]}>باز کردن ابزار مرتبط</Link>}
  </section>
 </div>;
}

export function ThinkTank({session}:{session:boolean}){
 const [step,setStep]=useState(session?1:0);
 const [title,setTitle]=useState('');
 const [agenda,setAgenda]=useState('');
 const [notes,setNotes]=useState('');
 const [members,setMembers]=useState('');
 return <div className={styles.columns}>
  <ToolMenu items={['تعریف جلسه','نمای جلسه و خروجی‌ها']} selected={step?'نمای جلسه و خروجی‌ها':'تعریف جلسه'}
   onSelect={item=>setStep(item==='تعریف جلسه'?0:1)}/>
  <section className={styles.panel}><h2>{step?'نمای جلسه و خروجی‌ها':'تعریف جلسه'}</h2>
   {step?<div className={styles.flow}><p>{title||'عنوان جلسه تنظیم نشده است.'}</p>{agenda&&<p>{agenda}</p>}{members&&<p>{members}</p>}
    <label>یادداشت و جمع‌بندی<textarea rows={5} value={notes} onChange={event=>setNotes(event.target.value)}/></label>
    <a download="meeting-notes.txt" href={'data:text/plain;charset=utf-8,'+encodeURIComponent([title,members,agenda,notes].filter(Boolean).join('\n\n'))}>دریافت پیش‌نویس جلسه</a>
   </div>:<form className={styles.flow} onSubmit={event=>{event.preventDefault();setStep(1)}}>
    <label>عنوان جلسه<input required value={title} onChange={event=>setTitle(event.target.value)}/></label>
    <label>دستور جلسه<textarea rows={4} value={agenda} onChange={event=>setAgenda(event.target.value)}/></label>
    <label>اعضای جلسه<input value={members} onChange={event=>setMembers(event.target.value)}/></label>
    <button type="submit">ادامه به نمای جلسه</button>
   </form>}
  </section>
 </div>;
}
