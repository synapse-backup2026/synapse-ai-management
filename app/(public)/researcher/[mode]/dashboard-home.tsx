import Link from 'next/link';
import {Atom, BookOpen, CalendarDays, ChartNoAxesColumn, FlaskConical, Settings, UserRound, ContactRound, Bot, Laptop, TestTubes, Microscope, BrainCircuit, IdCard} from 'lucide-react';
import {db} from '../../../../lib/staff-server';
import {workspaceGroups,workspaces,workspaceHref,type WorkspaceId} from './workspace-catalog';
import ResearcherCalendar from './researcher-calendar';
import styles from './dashboard-home.module.css';

const icons={personal:ContactRound,assistant:Bot,lab:TestTubes,reviewer:BookOpen,ideas:BrainCircuit,
 design:FlaskConical,quality:Settings,vision:Microscope,molecular:TestTubes,culture:FlaskConical,studio:ChartNoAxesColumn,interpretation:Laptop};
export function DashboardNavigation({home,services,workspace}:{
 home:React.ReactNode;services:React.ReactNode;workspace?:WorkspaceId;
}){
 return <nav className={styles.navigation} aria-label="منوی پنل پژوهشگر">
  <strong className={styles.brand} dir="ltr"><Atom size={24} aria-hidden="true"/> SYNAPSE PLUS+</strong>
  {home}
  <h2><FlaskConical size={20} aria-hidden="true"/> خدمات پژوهشگر</h2>
  {services}
  {workspaceGroups.map(group=><div key={group.title} className={styles.workspaceNavGroup}>
   <h2><Settings size={20} aria-hidden="true"/> {group.title}</h2>
   {group.ids.map(id=>{const Icon=icons[id];return <Link key={id} data-workspace href={workspaceHref(id)} title={workspaces[id].title}
    aria-current={workspace===id?'page':undefined}><Icon size={20} aria-hidden="true"/><span>{workspaces[id].menuLabel}</span></Link>})}
  </div>)}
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

const activityTypes=[
 ['سفارش خدمات','orders','order'],
 ['برگهٔ تحویل نمونه','samples','samples'],
 ['تیکت پشتیبانی','tickets','support'],
] as const;
type Activity=Record<typeof activityTypes[number][1],number>;

async function researcherActivity(accountId:string,since:string,until:string){
 try{
  return await db().prepare(`
   SELECT COUNT(CASE WHEN kind='order' THEN 1 END) AS orders,
    COUNT(CASE WHEN kind='sample' THEN 1 END) AS samples,
    COUNT(CASE WHEN kind='ticket' THEN 1 END) AS tickets
   FROM (
    SELECT CASE
     WHEN json_extract(source_labels,'$.researcher_sample_sheet_id') IS NOT NULL THEN 'sample'
     WHEN json_extract(source_labels,'$.website_form')='research_order' THEN 'order'
     ELSE 'ticket' END AS kind, created_at AS registered
    FROM ops_items WHERE archived_at IS NULL
     AND json_extract(source_labels,'$.researcher_account_id')=?
    UNION ALL
    SELECT 'sample',s.updated_at FROM researcher_sample_sheets s
    WHERE s.created_by=? AND s.deleted_at IS NULL AND NOT EXISTS (
     SELECT 1 FROM ops_items o WHERE json_extract(o.source_labels,'$.researcher_account_id')=?
      AND json_extract(o.source_labels,'$.researcher_sample_sheet_id')=s.id
    )
   ) AS researcher_activity
   WHERE registered>=? AND registered<=?
  `).bind(accountId,'researcher:'+accountId,accountId,since,until).first<Activity>();
 }catch(error){
  console.error('Unable to load researcher dashboard activity',error);
  return null;
 }
}

const persianDate=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{dateStyle:'medium',timeZone:'Asia/Tehran'});
const tehranDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'});
const numeric=new Intl.NumberFormat('fa-IR');

export async function DashboardHome({accountId,plusCards}:{
 accountId:string;plusCards:readonly (readonly [string,string])[];
}){
 const now=new Date();
 const today=tehranDay.format(now);
 const [progress,events,activity]=await Promise.all([
  projectProgress(accountId),researcherDeadlines(accountId),
  researcherActivity(accountId,new Date(now.getTime()-30*86400000).toISOString(),now.toISOString()),
 ]);
 const upcoming=events?.filter(event=>event.date>=today);
 const overdue=events?.filter(event=>event.date<today);
 const maxActivity=activity?Math.max(1,...Object.values(activity)):1;
 const summary=[
  ['سفارش‌های پژوهشی من',progress?.total],
  ['سفارش‌های تکمیل‌شده',progress?.done],
  ['موعدهای پیش‌رو',upcoming?.length],
  ['موعدهای گذشته',overdue?.length],
 ] as const;
 const faPercent=new Intl.NumberFormat('fa-IR',{style:'percent'});
 const share=(state:typeof projectStatuses[number][1])=>progress?.total?progress[state]/progress.total:0;
 const display=(state:typeof projectStatuses[number][1])=>progress?faPercent.format(share(state)):'—';
 return <div className={styles.dashboard}>
  <header className={styles.hero}>
   <div className={styles.heroArtwork} aria-hidden="true"/>
   <div><strong dir="ltr">SYNAPSE PLUS+</strong><h1>به محیط پژوهشی خود خوش آمدید</h1>
   <p>پلتفرم یکپارچهٔ مدیریت پروژه‌ها، خدمات، ابزارهای علمی و همکاری پژوهشی</p></div>
  </header>
  <section className={styles.overview} aria-label="خلاصهٔ پژوهش من">
   <dl>{summary.map(([label,count])=><div key={label}>
    <dt>{label}</dt><dd>{count==null?'—':numeric.format(count)}</dd>
   </div>)}</dl>
  </section>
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
   <section className={styles.panel}><h2><CalendarDays aria-hidden="true"/> تقویم پژوهشی من</h2><ResearcherCalendar events={events}/></section>
   <section className={styles.panel}>
    <h2><ChartNoAxesColumn aria-hidden="true"/> فعالیت‌های ۳۰ روز گذشته</h2>
    {activity?<ul className={styles.activityChart} aria-label="نمودار تعداد فعالیت‌ها به تفکیک نوع">
     {activityTypes.map(([label,key,section])=><li key={key}>
      <Link href={'/researcher/account?section='+section}>{label}</Link>
      <strong>{numeric.format(activity[key])}</strong>
      <span className={styles.barTrack} aria-hidden="true"><span style={{width:100*activity[key]/maxActivity+'%'}}/></span>
     </li>)}
    </ul>:<p role="status">بارگذاری فعالیت‌ها انجام نشد.</p>}
    {activity&&activity.samples>0&&<p className={styles.activityNote}>برای برگه‌های مستقل نمونه، تاریخ آخرین به‌روزرسانی مبنای شمارش است.</p>}
    {activity&&Object.values(activity).every(count=>count===0)&&<p>در این بازه فعالیتی ثبت نشده است.</p>}
   </section>
   <section className={styles.panel}>
    <h2><CalendarDays aria-hidden="true"/> نزدیک‌ترین موعدها</h2>
    {upcoming?.length?<ul className={styles.deadlines}>{upcoming.slice(0,4).map(event=><li key={event.id}>
     <Link href={'/researcher/account?section=orders#record-'+encodeURIComponent(event.id)}>{event.title}</Link>
     <time dateTime={event.date}>{persianDate.format(new Date(event.date+'T12:00:00Z'))}</time>
    </li>)}</ul>:<p>{upcoming?'موعدی در پیش نیست.':'بارگذاری موعدها انجام نشد.'}</p>}
   </section>
  </div>
  <section className={styles.plus}>
   <strong dir="ltr">SYNAPSE PLUS+</strong><h2>فرصت‌های بیشتر، مسیر پژوهشی هوشمندتر</h2>
   <p>مزایای اختصاصی پژوهشگران، بسته‌های خدمات و راهکارهای مدیریت هزینه‌های پژوهشی</p>
   <div className={styles.offers}>{plusCards.map(([title,description],index)=>
    <article key={title}><span className={styles.offerArt} data-offer={index} aria-hidden="true"/><div><h3 dir="ltr">{title}</h3><p>{description}</p></div></article>)}</div>
  </section>
 </div>;
}
