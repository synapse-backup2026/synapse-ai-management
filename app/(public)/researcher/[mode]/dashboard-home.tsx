import Link from 'next/link';
import {Atom, BookOpen, CalendarDays, ChartNoAxesColumn, CreditCard, FlaskConical, Settings, UserRound, Receipt, FileSpreadsheet, ChartColumn, Star, ContactRound, Bot, Laptop, TestTubes, Microscope, BrainCircuit, IdCard} from 'lucide-react';
import {db} from '../../../../lib/staff-server';
import {isWorkspaceId,type WorkspaceId} from './workspace-preview';
import ResearcherCalendar from './researcher-calendar';
import styles from './dashboard-home.module.css';

export const workspaceCards=[
 {title:'کارگاه هوشمند طراحی و عملیات آزمایشگاهی',description:'محاسبات طراحی آزمایش و ابزارهای کاربردی',color:'#b65a00',art:'lab'},
 {title:'پاتولوژیست تخصصی هوشمند',description:'تحلیل و پردازش تصاویر سلولی و آزمایشگاهی',color:'#006386',art:'vision'},
 {title:'اتاق هم‌اندیشی هوشمند پژوهش',description:'بررسی مسئلهٔ پژوهشی، همکاری و ایده‌پردازی',color:'#6218a0',art:'ideas'},
 {title:'فضای شخصی پژوهشگر',description:'مدیریت پروژه‌ها، یادداشت‌ها و برنامه‌ریزی پژوهشی',color:'#087431',art:'personal'},
 {title:'دستیار هوشمند پژوهشی',description:'پاسخ علمی، تحلیل مقاله و طراحی مسیر تحقیق',color:'#8903aa',art:'assistant'},
 {title:'آنالیزور آماری و تحلیلی هوشمند',description:'تحلیل، گزارش و نمایش داده‌های آزمایشگاهی',color:'#064ebc',art:'studio'},
] as const;
const financial=[
 ['صورت‌حساب و پرداخت‌ها',Receipt],
 ['فاکتورهای رسمی',FileSpreadsheet],
 ['گزارش مالی و هزینه‌ها',ChartColumn],
 ['امتیاز و مزایای عضویت',Star],
] as const;
const workspaceMenu=[
 ['personal','فضای شخصی پژوهشگر',ContactRound],
 ['assistant','دستیار هوشمند پژوهشی',Bot],
 ['studio','آنالیزور آماری و تحلیلی هوشمند',Laptop],
 ['lab','کارگاه هوشمند طراحی و عملیات آزمایشگاهی',TestTubes],
 ['vision','پاتولوژیست تخصصی هوشمند',Microscope],
 ['ideas','اتاق هم‌اندیشی هوشمند پژوهش',BrainCircuit],
] as const;

export function DashboardNavigation({home,services,workspace}:{
 home:React.ReactNode;services:React.ReactNode;workspace?:WorkspaceId;
}){
 return <nav className={styles.navigation} aria-label="منوی پنل پژوهشگر">
  <strong className={styles.brand} dir="ltr"><Atom size={24} aria-hidden="true"/> SYNAPSE PLUS+</strong>
  {home}
  <h2><FlaskConical size={20} aria-hidden="true"/> خدمات پژوهشگر</h2>
  {services}
  <h2><CreditCard size={20} aria-hidden="true"/> امور مالی و قراردادها</h2>
  {financial.map(([label,Icon])=><button type="button" disabled key={label}><Icon size={20} aria-hidden="true"/>{label}</button>)}
  <h2><Settings size={20} aria-hidden="true"/> محیط کار علمی</h2>
  {workspaceMenu.map(([id,label,Icon])=>isWorkspaceId(id)?<Link key={id} data-workspace href={"/researcher/account?section="+id} aria-current={workspace===id?"page":undefined}><Icon size={20} aria-hidden="true"/>{label}</Link>:<button type="button" disabled key={label}><Icon size={20} aria-hidden="true"/>{label}</button>)}
  <h2><UserRound size={20} aria-hidden="true"/> حساب کاربری</h2>
  <button type="button" disabled><IdCard size={20} aria-hidden="true"/> پروفایل و رزومه علمی</button>
  <Link href="/researcher/account?section=profile"><Settings size={20} aria-hidden="true"/> تنظیمات حساب کاربری</Link>
 </nav>;
}

const projectStatuses=[
 ['در حال انجام','doing'],
 ['در انتظار تأیید','waiting_approval'],
 ['تکمیل شده','done'],
 ['نیازمند اقدام','action'],
] as const;

async function projectProgress(accountId:string){
 try{
  return await db().prepare(`
   SELECT COUNT(*) AS total,
    COUNT(CASE WHEN state='doing' THEN 1 END) AS doing,
    COUNT(CASE WHEN state='waiting_approval' THEN 1 END) AS waiting_approval,
    COUNT(CASE WHEN state IN ('closed','done') THEN 1 END) AS done,
    COUNT(CASE WHEN state IN ('incomplete','waiting_customer') THEN 1 END) AS action
   FROM (
    SELECT COALESCE(NULLIF(request_state,''),status) AS state
    FROM ops_items WHERE archived_at IS NULL
     AND json_extract(source_labels,'$.researcher_account_id')=?
     AND json_extract(source_labels,'$.website_form')='research_order'
   ) AS researcher_orders
  `).bind(accountId).first<Record<'total' | typeof projectStatuses[number][1],number>>();
 }catch(error){
  console.error('Unable to load researcher dashboard progress',error);
  return null;
 }
}

async function researcherDeadlines(accountId:string){
 try{
  const result=await db().prepare(`
   SELECT id,title,due AS date FROM ops_items
   WHERE archived_at IS NULL AND due<>'' AND COALESCE(NULLIF(request_state,''),status) NOT IN ('closed','done')
    AND json_extract(source_labels,'$.researcher_account_id')=?
    AND json_extract(source_labels,'$.website_form')='research_order'
   ORDER BY due,id
  `).bind(accountId).all<{id:string;title:string;date:string}>();
  return result.results.filter(event=>/^\d{4}-\d{2}-\d{2}$/.test(event.date));
 }catch(error){
  console.error('Unable to load researcher deadlines',error);
  return null;
 }
}

export async function DashboardHome({accountId,plusCards}:{
 accountId:string;plusCards:readonly (readonly [string,string])[];
}){
 const [progress,events]=await Promise.all([projectProgress(accountId),researcherDeadlines(accountId)]);
 const faPercent=new Intl.NumberFormat('fa-IR',{style:'percent'});
 const share=(state:typeof projectStatuses[number][1])=>progress?.total?progress[state]/progress.total:0;
 const display=(state:typeof projectStatuses[number][1])=>progress?faPercent.format(share(state)):'—';
 return <div className={styles.dashboard}>
  <header className={styles.hero}>
   <div className={styles.heroArtwork} aria-hidden="true"/>
   <div><strong dir="ltr">SYNAPSE PLUS+</strong><h1>به محیط پژوهشی خود خوش آمدید</h1>
   <p>پلتفرم یکپارچهٔ مدیریت پروژه‌ها، خدمات، ابزارهای علمی و همکاری پژوهشی</p></div>
  </header>
  <div className={styles.columns}>
   <section className={`${styles.panel} ${styles.progress}`}>
    <h2><ChartNoAxesColumn aria-hidden="true"/> پیشرفت کلی پژوهشی</h2>
    <div className={styles.progressRing} style={{'--progress':`${share('done')*100}%`} as React.CSSProperties}>
     <span aria-label="درصد پروژه‌های تکمیل‌شده">{display('done')}</span>
    </div>
    <dl className={styles.indicators}>{projectStatuses.map(([label,state])=><div key={state}>
     <dt>{label}</dt><dd>{display(state)}</dd>
    </div>)}</dl>
    <Link href="/researcher/account?section=orders">مدیریت پروژه‌ها و سفارش‌ها</Link>
   </section>
   <section className={styles.panel}>
    <h2><BookOpen aria-hidden="true"/> محیط کار علمی من</h2>
    <p className={styles.subtitle}>دسترسی سریع به ابزارها و امکانات پژوهشی</p>
    <div className={styles.cards}>{workspaceCards.map(({title,description,color,art})=>{
     const cardProps={className:styles.tool,style:{'--card-color':color} as React.CSSProperties};
     const content=<><span className={styles.art} data-art={art} aria-hidden="true"/><strong>{title}</strong><span>{description}</span></>;
     return isWorkspaceId(art)?<Link key={art} {...cardProps} href={'/researcher/account?section='+art}>{content}</Link>
      :<button key={art} {...cardProps} type="button" disabled>{content}<small>به‌زودی</small></button>;
    })}</div>
   </section>
   <div className={styles.calendarColumn}>
    <section className={styles.panel}><h2><CalendarDays aria-hidden="true"/> تقویم پژوهشی من</h2><ResearcherCalendar events={events}/></section>
   </div>
  </div>
  <section className={styles.plus}>
   <strong dir="ltr">SYNAPSE PLUS+</strong><h2>فرصت‌های بیشتر، مسیر پژوهشی هوشمندتر</h2>
   <p>مزایای اختصاصی پژوهشگران، بسته‌های خدمات و راهکارهای مدیریت هزینه‌های پژوهشی</p>
   <div className={styles.offers}>{plusCards.map(([title,description],index)=>
    <article key={title}><span className={styles.offerArt} data-offer={index} aria-hidden="true"/><div><h3 dir="ltr">{title}</h3><p>{description}</p></div></article>)}</div>
  </section>
 </div>;
}
