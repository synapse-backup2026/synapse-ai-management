import {AccountMenuActions,AccountSettings} from './account-settings';
import ResearcherCalendar from './researcher-calendar';
import Link from 'next/link';
import {Bell, ChevronDown, Headset, House, Layers, ShoppingCart, TestTubes, Mail, Search, SlidersHorizontal, Sparkles} from 'lucide-react';
import {ResearcherHistory} from './researcher-history';
import styles from '../../public.module.css';

const sections=[
 {id:'home',Icon:House,title:'داشبورد اصلی',keywords:'داشبورد خانه اصلی'},
 {id:'order',Icon:ShoppingCart,title:'سبد سفارش خدمات پذیرشی',keywords:'سفارش ثبت خدمات پژوهشی آزمایشگاه'},
 {id:'samples',Icon:TestTubes,title:'ثبت نمونه‌ها و اقلام تحویلی پروژه',keywords:'نمونه تحویل اقلام'},
 {id:'support',Icon:Headset,title:'ثبت تیکت و مرکز پشتیبانی علمی',keywords:'تیکت پشتیبانی مشاوره'},
 {id:'orders',Icon:Layers,title:'مدیریت پروژه‌ها و سفارش‌ها',keywords:'پروژه سفارش وضعیت'},
] as const;
export const plusCards=[
 ['SYNAPSE PAY','تأمین اعتبار هزینه خدمات پژوهشی با اقساط یک‌ساله'],
 ['SYNAPSE CLUB','دسترسی به سطوح بالاتر عضویت با مزایای همکاری مستمر'],
 ['RESEARCH WALLET','بازگشت هزینه خدمات آزمایشگاهی به اعتبار خدمات آینده'],
 ['RESEARCH OFFERS','پیشنهادهای اختصاصی در بازه‌های منتخب آزمایشگاهی'],
] as const;
const panel='/researcher/account';
const href=(id:string)=>panel+'?section='+id;

export default async function ResearcherPanel({accountId,name,email,section,query,contact}:{accountId:string;name:string;email:string;section?:string;query?:string;contact:{contactPhone:string;contactEmail:string;avatar:string}}){
 const active=sections.find(item=>item.id===section)||sections[0];
 const search=query?.trim().slice(0,100);
 const matches=search?sections.filter(item=>item.keywords.includes(search)||item.title.includes(search)):null;
 return <section className={styles.researcherWorkspace}>
  <header className={styles.researcherHeader}>
   <Link className={styles.researcherIdentity} href={panel}>
    <strong>پژوهشکده سلول و بافت هوشمند</strong>
    <small dir="ltr">Smart Cell &amp; Tissue Research Institute</small>
   </Link>
   <form action={panel} className={styles.researcherSearch}>
    <button aria-label="جست‌وجو"><Search size={25}/></button>
    <input id="researcher-search" name="q" defaultValue={search} placeholder="نام، موضوع…" aria-label="جست‌وجو در بخش‌های پنل"/>
    <kbd dir="ltr">Ctrl + K</kbd>
   </form>
   <ResearcherCalendar compact/>
   <div className={styles.researcherTools}>
    <details><summary aria-label="اعلان‌ها"><Bell size={20}/></summary><p>اعلان‌های پژوهشگری هنوز به این پنل متصل نشده‌اند.</p></details>
    <Link href={href('support')} aria-label="پیام‌ها و پشتیبانی"><Mail size={20}/></Link>
    <details><summary aria-label="دستیار پژوهش"><Sparkles size={24}/><small>AI</small></summary><p>برای راهنمایی پژوهشی، <Link href={href('support')}>مرکز پشتیبانی</Link> را باز کنید.</p></details>
    <Link href={href('profile')} aria-label="تنظیمات حساب"><SlidersHorizontal size={22}/></Link>
    <details className={styles.researcherProfile}><summary><span aria-hidden="true">{contact.avatar?<img src={contact.avatar} width={32} height={32} alt="" style={{borderRadius:'50%',objectFit:'cover'}}/>:Array.from(name)[0]||'پ'}</span><b>{name}<small>حساب پژوهشگری</small></b><ChevronDown size={16}/></summary><div>
     <Link href={href('profile')}>تنظیمات حساب من</Link>
     <AccountMenuActions/>
    </div></details>
   </div>
  </header>
  <section className={styles.researcherPlus} aria-labelledby="researcher-plus-title">
   <div className={styles.researcherPlusCopy}>
    <strong dir="ltr">SYNAPSE PLUS+</strong>
    <h1 id="researcher-plus-title">فرصت‌های بیشتر، مسیر پژوهشی هوشمندتر</h1>
    <p>مزایای اختصاصی پژوهشگران، بسته‌های خدمات و راهکارهای مدیریت هزینه‌های پژوهشی</p>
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
     section==='profile'?<AccountSettings contact={contact} email={email}/>:
     active.id==='home'?<><h1>داشبورد اصلی</h1><img className={styles.servicesArtwork} src="/home/researcher-services.webp" width={899} height={698} alt="خدمات پشتیبانی پژوهشی سیناپس"/><h2>سوابق ثبت‌شدهٔ من</h2><ResearcherHistory accountId={accountId}/></>:
     active.id==='order'?<><h1>{active.title}</h1><iframe className={styles.sampleFrame} src="/researcher-scientific-order.html" title={active.title}/></>:
     active.id==='samples'?<><h1>برگهٔ تحویل و اطلاعات نمونه‌های محقق</h1><iframe className={styles.sampleFrame} src="/synapse-sample-form.html?researcher=1" title="برگهٔ تحویل و اطلاعات نمونه‌های محقق"/></>:
     active.id==='support'?<><h1>{active.title}</h1><iframe className={styles.sampleFrame} src="/researcher-ticket-form.html?view=researcher" title="تیکت و مرکز پشتیبانی علمی"/></>:
     active.id==='orders'?<><h1>{active.title}</h1><ResearcherHistory accountId={accountId} ordersOnly/></>:null}
   </main>
  </div>
 </section>;
}
