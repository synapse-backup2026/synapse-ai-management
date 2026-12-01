import ResearcherCalendar from './researcher-calendar';
import Link from 'next/link';
import {Bell, Headset, House, Layers, ShoppingCart, TestTubes, Mail, Search, Settings, Sparkles, UserRound} from 'lucide-react';
import {ResearcherSupportWizard} from '../../../../components/support/ResearcherSupportWizard';
import {db} from '../../../../lib/staff-server';
import styles from '../../public.module.css';

const sections=[
 {id:'home',Icon:House,title:'داشبورد اصلی',keywords:'داشبورد خانه اصلی'},
 {id:'order',Icon:ShoppingCart,title:'سبد سفارش خدمات پژوهشی',keywords:'سفارش ثبت خدمات پژوهشی آزمایشگاه'},
 {id:'samples',Icon:TestTubes,title:'نمونه‌ها و اقلام تحویلی',keywords:'نمونه تحویل اقلام'},
 {id:'support',Icon:Headset,title:'ثبت تیکت و مرکز پشتیبانی علمی',keywords:'تیکت پشتیبانی مشاوره'},
 {id:'orders',Icon:Layers,title:'مدیریت پروژه‌ها و سفارش‌ها',keywords:'پروژه سفارش وضعیت'},
] as const;
const plusCards=[
 ['SYNAPSE PAY','تأمین اعتبار هزینه خدمات پژوهشی با اقساط یک‌ساله'],
 ['SYNAPSE CLUB','دسترسی به سطوح بالاتر عضویت با مزایای همکاری مستمر'],
 ['RESEARCH WALLET','بازگشت هزینه خدمات آزمایشگاهی به اعتبار خدمات آینده'],
 ['RESEARCH OFFERS','پیشنهادهای اختصاصی در بازه‌های منتخب آزمایشگاهی'],
] as const;
const panel='/researcher/account';
const href=(id:string)=>panel+'?section='+id;

export default async function ResearcherPanel({accountId,name,email,section,query,logout}:{accountId:string;name:string;email:string;section?:string;query?:string;logout:React.ReactNode}){
 const active=sections.find(item=>item.id===section)||sections[0];
 const search=query?.trim().slice(0,100);
 const matches=search?sections.filter(item=>item.keywords.includes(search)||item.title.includes(search)):null;
 const orders=active.id==='orders'&&!search?await db().prepare("SELECT id,title,created_at,status,subtype,reference,request_state FROM ops_items WHERE archived_at IS NULL AND json_extract(source_labels,'$.researcher_account_id')=? AND json_extract(source_labels,'$.website_form')='research_order' ORDER BY created_at DESC LIMIT 100").bind(accountId).all<{id:string;title:string;created_at:string;status:string;subtype:string;reference:string;request_state:string}>().catch(()=>null):null;
 return <section className={styles.researcherWorkspace}>
  <header className={styles.researcherHeader}>
   <Link href={panel}><img src="/brand/synapse-menu.jpeg" alt="سیناپس" width={150} height={53}/></Link>
   <div className={styles.researcherGreeting}><strong>{name}، خوش آمدید</strong><Link href="/researcher/register?promotion=1#synapse-pay" prefetch={false}>SYNAPSE PAY</Link></div>
   <form action={panel} className={styles.researcherSearch}><input name="q" defaultValue={search} placeholder="جست‌وجو در بخش‌های پنل" aria-label="جست‌وجو در بخش‌های پنل"/><button aria-label="جست‌وجو"><Search size={19}/></button></form>
   <ResearcherCalendar compact/>
   <div className={styles.researcherTools}>
    <details><summary aria-label="اعلان‌ها"><Bell size={20}/></summary><p>اعلان‌های پژوهشگری هنوز به این پنل متصل نشده‌اند.</p></details>
    <Link href={href('support')} aria-label="پیام‌ها و پشتیبانی"><Mail size={20}/></Link>
    <details><summary aria-label="دستیار پژوهش"><Sparkles size={20}/></summary><p>برای راهنمایی پژوهشی، <Link href={href('support')}>مرکز پشتیبانی</Link> را باز کنید.</p></details>
    <Link href={href('profile')} aria-label="تنظیمات حساب"><Settings size={20}/></Link>
    <details><summary><UserRound size={18}/>{name}</summary><div>
     <Link href={href('profile')}>اطلاعات حساب</Link>
     <Link href="/researcher/recover">بازیابی رمز عبور</Link>
     <Link href="/"><House size={16}/>صفحهٔ اصلی سایت</Link>
     {logout}
    </div></details>
   </div>
  </header>
  <section className={styles.researcherPlus} aria-labelledby="researcher-plus-title">
   <div className={styles.researcherPlusCopy}>
    <h1 id="researcher-plus-title">فرصت‌های بیشتر، مسیر پژوهشی هوشمندتر</h1>
    <p>مزایای اختصاصی پژوهشگران، بسته‌های خدمات و راهکارهای مدیریت هزینه‌های پژوهشی</p>
    <strong dir="ltr">SYNAPSE PLUS+</strong>
   </div>
   <div className={styles.researcherPlusCards}>
    {plusCards.map(([title,description])=><article key={title}>
     <small dir="ltr">SYNAPSE PLUS+</small><i aria-hidden="true"/>
     <h2 dir="ltr">{title}</h2><p>{description}</p>
    </article>)}
   </div>
  </section>
  <div className={styles.researcherGrid}>
   <aside className={styles.researcherSidebar}><nav aria-label="منوی پنل پژوهشگر">
    {sections.map(item=><Link key={item.id} href={href(item.id)} data-section={item.id} aria-current={!search&&section!=='profile'&&active.id===item.id?'page':undefined}><item.Icon size={22} aria-hidden="true"/>{item.title}</Link>)}
   </nav><ResearcherCalendar/></aside>
   <main className={styles.researcherMain}>
    {matches?<><h1>نتایج جست‌وجو</h1>{matches.length?<ul>{matches.map(item=><li key={item.id}><Link href={href(item.id)}>{item.title}</Link></li>)}</ul>:<p>بخشی با این نام پیدا نشد.</p>}</>:
     section==='profile'?<><h1>اطلاعات حساب</h1><p>{name}</p><p><bdi>{email}</bdi></p></>:
     active.id==='home'?<><h1>داشبورد اصلی</h1><img className={styles.servicesArtwork} src="/home/researcher-services.webp" width={899} height={698} alt="خدمات پشتیبانی پژوهشی سیناپس"/></>:
     active.id==='order'?<><h1>{active.title}</h1><ResearcherSupportWizard accountOrder key="order" form="research_order" verifiedEmail={email}/></>:
     active.id==='samples'?<><h1>برگهٔ تحویل و اطلاعات نمونه‌های محقق</h1><iframe className={styles.sampleFrame} src="/synapse-sample-form.html?researcher=1" title="برگهٔ تحویل و اطلاعات نمونه‌های محقق"/></>:
     active.id==='support'?<><h1>{active.title}</h1><iframe className={styles.sampleFrame} src="/researcher-ticket-form.html?view=researcher" title="تیکت و مرکز پشتیبانی علمی"/></>:
     active.id==='orders'?<><h1>{active.title}</h1>{!orders?<p role="alert">بارگذاری سفارش‌ها انجام نشد. <Link href={href('orders')}>تلاش مجدد</Link></p>:orders.results.length?<div className={styles.researcherTable}><table><thead><tr><th>عنوان درخواست</th><th>تاریخ ثبت</th><th>وضعیت</th><th>جزئیات</th></tr></thead><tbody>{orders.results.map(row=><tr key={row.id}><td>{row.title}</td><td>{new Date(row.created_at).toLocaleDateString('fa-IR')}</td><td>{row.status==='closed'?'بسته‌شده':'در حال پیگیری'}</td><td><details><summary>مشاهدهٔ جزئیات</summary><p>{row.subtype}</p>{row.reference&&<p>شماره مرجع <bdi>{row.reference}</bdi></p>}</details></td></tr>)}</tbody></table></div>:<p>سفارشی از این حساب ثبت نشده است.</p>}</>:null}
   </main>
  </div>
 </section>;
}
