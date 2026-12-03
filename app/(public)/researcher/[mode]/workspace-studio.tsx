'use client';

import {useState} from 'react';
import {Bar,BarChart,CartesianGrid,Line,LineChart,ResponsiveContainer,Scatter,ScatterChart,Tooltip,XAxis,YAxis} from 'recharts';
import Link from 'next/link';
import {ToolMenu} from './workspace-tools';
import styles from './workspace-tools.module.css';

const modes=['تحلیل داده','ترسیم نمودار','تحلیل تصاویر','مقایسه گروه‌ها','گزارش علمی'];
const charts=['نمودار میله‌ای','نمودار خطی','نمودار پراکندگی'];
type Point={group:string;value:number};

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
 const [active,setActive]=useState(modes[0]);
 const [chart,setChart]=useState(charts[0]);
 const [raw,setRaw]=useState('');
 const [points,setPoints]=useState<Point[]>([]);
 const [notice,setNotice]=useState('');
 const totals=new Map<string,{sum:number;count:number}>();
 for(const point of points){
  const cell=totals.get(point.group)||{sum:0,count:0};
  totals.set(point.group,{sum:cell.sum+point.value,count:cell.count+1});
 }
 const groups=[...totals].map(([group,{sum,count}])=>({group,count,mean:sum/count}));
 async function loadFile(file:File){
  try{const content=await file.text();setRaw(content);run(content)}
  catch{setNotice('خواندن فایل انجام نشد.')}
 }
 function run(content:string){
  try{setPoints(readPoints(content));setNotice('داده‌ها خوانده شدند.')}
  catch(error){setPoints([]);setNotice((error as Error).message)}
 }
 return <div className={styles.columns}><ToolMenu items={modes} selected={active} onSelect={setActive}/>
  <div className={styles.flow}>
   <section className={styles.panel}><h2>{active}</h2>
    {active==='تحلیل تصاویر'?<Link href="/researcher/account?section=vision">باز کردن بینایی هوشمند آزمایشگاهی</Link>:<>
     <label>ورود فایل CSV یا TSV<input type="file" accept=".csv,.tsv,text/csv,text/tab-separated-values" onChange={event=>{const file=event.target.files?.[0];if(file)void loadFile(file);event.target.value=''}}/></label>
     <label>داده‌ها در دو ستون گروه و مقدار<textarea dir="auto" rows={4} value={raw} onChange={event=>setRaw(event.target.value)} placeholder={'group,value\nA,12\nB,18'}/></label>
     <button type="button" onClick={()=>run(raw)}>خواندن و تحلیل داده‌ها</button>
     {notice&&<p role="status">{notice}</p>}
    </>}
   </section>
   {active!=='تحلیل تصاویر'&&<section className={styles.panel}>
    {active==='مقایسه گروه‌ها'||active==='گزارش علمی'?<>
     <h2>{active}</h2>
     {groups.length?<><table><thead><tr><th>گروه</th><th>تعداد</th><th>میانگین</th></tr></thead><tbody>{groups.map(row=><tr key={row.group}><td>{row.group}</td><td>{row.count}</td><td>{row.mean.toLocaleString('fa-IR')}</td></tr>)}</tbody></table>
      {active==='گزارش علمی'&&<a download="research-summary.json" href={'data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(groups,null,2))}>دریافت گزارش توصیفی</a>}</>:<p>ابتدا داده‌ها را وارد کنید.</p>}
    </>:<>
     <ToolMenu items={charts} selected={chart} onSelect={setChart}/>
     {points.length?<div className={styles.chart} dir="ltr"><ResponsiveContainer width="100%" height={280}>
      {chart===charts[1]?<LineChart data={points}><CartesianGrid/><XAxis dataKey="group"/><YAxis/><Tooltip/><Line dataKey="value" stroke="#6747c7"/></LineChart>:
       chart===charts[2]?<ScatterChart><CartesianGrid/><XAxis type="number" dataKey="index" name="ردیف"/><YAxis type="number" dataKey="value" name="مقدار"/><Tooltip/><Scatter data={points.map((point,index)=>({...point,index:index+1}))} fill="#6747c7"/></ScatterChart>:
       <BarChart data={points}><CartesianGrid/><XAxis dataKey="group"/><YAxis/><Tooltip/><Bar dataKey="value" fill="#6747c7"/></BarChart>}
     </ResponsiveContainer></div>:<p>ابتدا داده‌ها را وارد کنید.</p>}
    </>}
   </section>}
  </div>
 </div>;
}
