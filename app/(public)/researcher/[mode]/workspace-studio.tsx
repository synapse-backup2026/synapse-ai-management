'use client';

import {useState} from 'react';
import {Bar,BarChart,CartesianGrid,Line,LineChart,ResponsiveContainer,Scatter,ScatterChart,Tooltip,XAxis,YAxis} from 'recharts';
import Link from 'next/link';
import {anova,describe,regression,welch,type Point} from './research-statistics';
import {ToolMenu} from './workspace-tools';
import {terms} from './scientific-terminology';
import styles from './workspace-tools.module.css';

const modes=['تحلیل داده','ترسیم نمودار','تحلیل تصاویر','مقایسه گروه‌ها',terms.linear.name,terms.welch.name,terms.anova.name,'گزارش علمی'];
const charts=[terms.bar.name,terms.line.name,terms.scatter.name];


function readPoints(raw:string):Point[]{
 const lines=raw.trim().split(/\r?\n/).filter(line=>line.trim());
 const points:Point[]=[];
 for(const [index,line] of lines.entries()){
  const cells=line.split(line.includes('\t')?'\t':',');
  const group=cells[0]?.trim(), value=cells[1]?.trim();
  if(index===0&&/^(value|amount|مقدار)$/i.test(value||''))continue;
  if(cells.length!==2||!group||!value||!Number.isFinite(Number(value)))throw Error('ردیف '+(index+1)+' معتبر نیست. هر ردیف باید یک گروه و یک عدد داشته باشد.');
  points.push({group,value:Number(value)});
 }
 if(!points.length)throw Error('داده‌ای برای تحلیل وارد نشده است.');
 return points;
}

export default function DataStudio(){
 const [termQuery,setTermQuery]=useState('');
 const [active,setActive]=useState(modes[0]);
 const [chart,setChart]=useState<string>(charts[0]);
 const [raw,setRaw]=useState('');
 const [points,setPoints]=useState<Point[]>([]);
 const [notice,setNotice]=useState('');
 const [sheet,setSheet]=useState<string[][]>([]);
 const [hasHeaders,setHasHeaders]=useState(true);
 const [xColumn,setXColumn]=useState(0);
 const [yColumn,setYColumn]=useState(1);
 const columnCount=sheet.reduce((max,row)=>Math.max(max,row.length),0);
 const groups=describe(points);
 const methods={
  [terms.linear.name]:()=>regression(points),
  [terms.welch.name]:()=>welch(points),
  [terms.anova.name]:()=>anova(points),
 };
 const matchingTerms=Object.values(terms).filter(term=>{
  const query=termQuery.trim().toLowerCase();
  return query&&['statistics','charts'].includes(term.category)&&[term.name,term.abbreviation,...term.aliases].some(value=>value.toLowerCase().includes(query));
 });
 const analysis=Object.hasOwn(methods,active)?methods[active as keyof typeof methods]():null;
 const numberLabels:Record<string,string>={slope:'شیب',intercept:'عرض از مبدأ',rSquared:'ضریب تعیین (R²)',count:'تعداد',t:'آمارهٔ t',df:'درجهٔ آزادی',f:'آمارهٔ F',dfBetween:'درجهٔ آزادی بین گروه‌ها',dfWithin:'درجهٔ آزادی درون گروه‌ها'};
 const requirements:Record<string,string>={
  [terms.linear.name]:'در ستون اول X عددی و در ستون دوم Y وارد کنید. حداقل سه جفت داده و تغییرپذیری در هر دو ستون لازم است.',
  [terms.welch.name]:'دو گروه مستقل با حداقل دو مشاهده در هر گروه وارد کنید. هر دو گروه نمی‌توانند هم‌زمان واریانس صفر داشته باشند.',
  [terms.anova.name]:'حداقل دو گروه با حداقل دو مشاهده در هر گروه و واریانس درون‌گروهی غیرصفر لازم است.',
 };
 async function loadFile(file:File){
  setPoints([]);setRaw('');setSheet([]);setNotice('در حال خواندن فایل…');
  try{
   if(file.name.toLowerCase().endsWith('.xlsx')){
    const {readSheet}=await import('read-excel-file/browser');
    const rows=await readSheet(file,1);
    const cells=rows.map(row=>row.map(cell=>cell instanceof Date?cell.toISOString():String(cell??'')));
    setSheet(cells);setXColumn(0);setYColumn(1);setHasHeaders(true);
    setNotice(cells.length?'ستون‌های موردنظر را انتخاب کنید.':'برگهٔ اول خالی است.');
   }else{const content=await file.text();setRaw(content);run(content)}
  }catch{setNotice('خواندن فایل انجام نشد. ساختار فایل را بررسی کنید.')}
 }
 function useColumns(){
  if(xColumn===yColumn){setNotice('دو ستون متفاوت انتخاب کنید.');return}
  const rows=(hasHeaders?sheet.slice(1):sheet).filter(row=>row[xColumn]||row[yColumn]);
  const content=rows.map(row=>[row[xColumn]||'',row[yColumn]||''].join('\t')).join('\n');
  setRaw(content);run(content);
 }
 function run(content:string){
  try{setPoints(readPoints(content));setNotice('داده‌ها خوانده شدند.')}
  catch(error){setPoints([]);setNotice((error as Error).message)}
 }
 return <div className={styles.columns}><ToolMenu items={modes} selected={active} onSelect={setActive}/>
  <div className={styles.flow}>
   <section className={styles.panel}><h2>{active}</h2>
    <label>جستجوی اصطلاح علمی<input value={termQuery} onChange={event=>setTermQuery(event.target.value)} /></label>
    {!!matchingTerms.length&&<ul>{matchingTerms.map(term=><li key={term.name}><button type="button" onClick={()=>{
     if(term.category==='charts'){setActive('ترسیم نمودار');setChart(term.name)}else setActive(term.name);
     setTermQuery('');
    }}><bdi>{term.name}</bdi></button> {term.description}</li>)}</ul>}
    {active==='تحلیل تصاویر'?<Link href="/researcher/account?section=vision">باز کردن دستیار هوشمند پاتولوژی</Link>:<>
     <label>ورود فایل Excel، CSV یا TSV<input type="file" accept=".xlsx,.csv,.tsv,text/csv,text/tab-separated-values" onChange={event=>{const file=event.target.files?.[0];if(file)void loadFile(file);event.target.value=''}}/></label>
     {!!sheet.length&&<div className={styles.actions}>
      <label><span><input type="checkbox" checked={hasHeaders} onChange={event=>setHasHeaders(event.target.checked)}/> ردیف اول عنوان ستون‌هاست</span></label>
      <label>ستون گروه یا X<select value={xColumn} onChange={event=>setXColumn(Number(event.target.value))}>
       {Array.from({length:columnCount},(_,i)=><option key={i} value={i}>{hasHeaders&&sheet[0]?.[i]||'ستون '+(i+1)}</option>)}
      </select></label>
      <label>ستون مقدار یا Y<select value={yColumn} onChange={event=>setYColumn(Number(event.target.value))}>
       {Array.from({length:columnCount},(_,i)=><option key={i} value={i}>{hasHeaders&&sheet[0]?.[i]||'ستون '+(i+1)}</option>)}
      </select></label>
      <button type="button" onClick={useColumns}>تحلیل ستون‌های انتخابی</button>
     </div>}
     <label>داده‌ها در دو ستون گروه و مقدار، یا X و Y برای رگرسیون<textarea dir="auto" rows={4} value={raw} onChange={event=>setRaw(event.target.value)} placeholder={'group,value\nA,12\nB,18'}/></label>
     <button type="button" onClick={()=>run(raw)}>خواندن و تحلیل داده‌ها</button>
     {notice&&<p role="status">{notice}</p>}
    </>}
   </section>
   {active!=='تحلیل تصاویر'&&<section className={styles.panel}>
    {Object.hasOwn(methods,active)?<><h2>{active}</h2><p>{requirements[active]}</p>
     {analysis?<dl className={styles.metrics}>{Object.entries(analysis).map(([key,value])=><div key={key}><dt>{numberLabels[key]}</dt><dd><bdi dir="ltr">{value.toLocaleString('en-US',{maximumFractionDigits:6})}</bdi></dd></div>)}</dl>:<p>دادهٔ کافی و معتبر برای محاسبه موجود نیست.</p>}
    </>:active==='مقایسه گروه‌ها'||active==='گزارش علمی'?<>
     <h2>{active}</h2>
     {groups.length?<><table><thead><tr><th>گروه</th><th>تعداد</th><th>میانگین</th></tr></thead><tbody>{groups.map(row=><tr key={row.group}><td>{row.group}</td><td>{row.count}</td><td>{row.mean.toLocaleString('en-US')}</td></tr>)}</tbody></table>
      {active==='گزارش علمی'&&<a download="research-summary.json" href={'data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(groups,null,2))}>دریافت گزارش توصیفی</a>}</>:<p>ابتدا داده‌ها را وارد کنید.</p>}
    </>:<>
     <ToolMenu items={charts} selected={chart} onSelect={setChart}/>
     {points.length?<div className={styles.chart} dir="ltr"><ResponsiveContainer width="100%" height={280}>
      {chart===charts[1]?<LineChart data={points}><CartesianGrid/><XAxis dataKey="group"/><YAxis/><Tooltip/><Line dataKey="value" stroke="#6747c7"/></LineChart>:
       chart===charts[2]?<ScatterChart><CartesianGrid/><XAxis type="number" dataKey="x" name="X یا شمارهٔ ردیف"/><YAxis type="number" dataKey="value" name="مقدار"/><Tooltip/><Scatter data={points.map((point,index)=>({...point,x:Number.isFinite(Number(point.group))?Number(point.group):index+1}))} fill="#6747c7"/></ScatterChart>:
       <BarChart data={points}><CartesianGrid/><XAxis dataKey="group"/><YAxis/><Tooltip/><Bar dataKey="value" fill="#6747c7"/></BarChart>}
     </ResponsiveContainer></div>:<p>ابتدا داده‌ها را وارد کنید.</p>}
    </>}
   </section>}
  </div>
 </div>;
}
