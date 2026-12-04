import PortalNavigation from '../../../../components/workspace/portal-navigation';
import ResearcherRecords from './researcher-records';
import ResearcherCasesView from './researcher-cases-view';
import {readResearcherCases,readResearcherSampleRegistrations} from '../../../../lib/researcher-cases';
import ResearcherCalendar from './researcher-calendar';
import {DashboardHome,DashboardNavigation} from './dashboard-home';
import dashboardStyles from './dashboard-home.module.css';
import type {researcherContact} from '../../../../lib/researcher-access';
import {AccountMenuActions,AccountSettings,ResearcherPasswordSettings} from './account-settings';
import Link from 'next/link';
import {Archive, Bell, ChevronDown, Headset, House, Layers, ShoppingCart, TestTubes, Mail, Search, SlidersHorizontal, Sparkles} from 'lucide-react';
import {aiSelection} from './synapse-ai-catalog';
import {AiCenter} from './synapse-ai-center';
import {WorkspacePreview} from './workspace-preview';
import {isWorkspaceId,workspaces,workspaceHref,type WorkspaceId} from './workspace-catalog';
import ResearcherSubmissionSync from './researcher-submission-sync';
import {ResearcherHistory} from './researcher-history';
import styles from '../../public.module.css';

const sections=[
 {id:'home',Icon:House,title:'داشبورد اصلی',keywords:'داشبورد خانه اصلی'},
 {id:'order',Icon:ShoppingCart,title:'صفحه سفارش خدمات آزمایشگاهی',keywords:'سفارش ثبت خدمات پژوهشی آزمایشگاه'},
 {id:'samples',Icon:TestTubes,title:'ثبت نمونه‌ها و اقلام تحویلی پروژه',keywords:'نمونه تحویل اقلام'},
 {id:'support',Icon:Headset,title:'ثبت تیکت و مرکز پشتیبانی علمی',keywords:'تیکت پشتیبانی مشاوره'},
 {id:'orders',Icon:Layers,title:'مدیریت پروژه‌ها و سفارش‌ها',keywords:'پروژه سفارش وضعیت'},
 {id:'records',Icon:Archive,title:'سوابق اجرایی من',keywords:'سوابق اجرایی مالی فاکتور مکاتبات'},
] as const;
const serviceLabels={
 home:'داشبورد اصلی',
 order:'ثبت خدمات پژوهشی',
 samples:'ثبت نمونه و اقلام تحویلی',
 support:'تیکت و پشتیبانی',
 orders:'مدیریت پروژه و سفارش‌ها',records:'سوابق اجرایی من',
} as const;
const compactServiceLabels={home:serviceLabels.home,order:'ثبت خدمات پژوهشی',samples:'ثبت نمونه و اقلام',support:'تیکت و پشتیبانی',orders:'پروژه‌ها و سفارش‌ها',records:'سوابق اجرایی من'} as const;
export const plusCards=[
 ['SYNAPSE PAY','تأمین اعتبار هزینه خدمات پژوهشی با اقساط یک‌ساله'],
 ['SYNAPSE CLUB','دسترسی به سطوح بالاتر عضویت با مزایای همکاری مستمر'],
 ['RESEARCH WALLET','بازگشت هزینه خدمات آزمایشگاهی به اعتبار خدمات آینده'],
 ['RESEARCH OFFERS','پیشنهادهای اختصاصی در بازه‌های منتخب آزمایشگاهی'],
] as const;
const panel='/researcher/account';
const href=(id:string)=>panel+'?section='+id;

export default async function ResearcherPanel({accountId,name,email,section,record,query,contact}:{accountId:string;name:string;email:string;section?:string;record?:string;query?:string;contact:ReturnType<typeof researcherContact>}){
 const selectedWorkspace=section==='ideas-session'?'ideas':section;
 const workspace=isWorkspaceId(selectedWorkspace)?selectedWorkspace:undefined;
 const ai=aiSelection(section);
 const accountSettings=section==='profile'||section==='password';
 const active=sections.find(item=>item.id===section)||sections[0];
 const search=query?.trim().slice(0,100);
 const [cases,sampleRegistrations]=section==='orders'&&!search?await Promise.all([
  readResearcherCases(accountId).catch(error=>{console.error('Unable to load researcher cases',error);return null}),
  readResearcherSampleRegistrations(accountId).catch(error=>{console.error('Unable to load researcher sample registrations',error);return null}),
 ]):[null,null];
 const matchingTools=search?(Object.keys(workspaces) as WorkspaceId[]).filter(id=>
  workspaces[id].title.includes(search)||workspaces[id].menuLabel.includes(search)):[];
 const matches=search?sections.filter(item=>item.keywords.includes(search)||item.title.includes(search)||serviceLabels[item.id].includes(search)):null;
 return <section className={styles.researcherWorkspace} dir="rtl">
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
    <Link href={href('assistant')} aria-label="دستیار هوشمند پژوهشی"><Sparkles size={24}/></Link>
    <Link href={href('profile')} aria-label="تنظیمات حساب"><SlidersHorizontal size={22}/></Link>
    <details className={styles.researcherProfile}><summary><span aria-hidden="true">{contact.avatar?<img src={contact.avatar} width={32} height={32} alt="" style={{borderRadius:'50%',objectFit:'cover'}}/>:Array.from(name)[0]||'پ'}</span><b>{name}<small>حساب پژوهشگری</small></b><ChevronDown size={16}/></summary><div>
     <Link href={href('profile')}>تنظیمات حساب من</Link>
     <AccountMenuActions/>
    </div></details>
   </div>
  </header>
  <PortalNavigation portal="researcher"/>
  <div className={dashboardStyles.layout}>
   <aside className={dashboardStyles.sidebar}>
    <DashboardNavigation selection={ai} home={<Link href={href('home')} data-section="home" aria-current={!search&&!workspace&&!ai&&!accountSettings&&active.id==='home'?'page':undefined}><House size={21} aria-hidden="true"/>داشبورد اصلی</Link>}
     services={sections.slice(1).map(item=><Link key={item.id} href={href(item.id)} data-section={item.id} aria-current={!search&&!ai&&!accountSettings&&active.id===item.id?'page':undefined}><item.Icon size={20} aria-hidden="true"/>
      <span className={dashboardStyles.serviceLabel}>{serviceLabels[item.id]}</span>
      <span className={dashboardStyles.compactServiceLabel}>{compactServiceLabels[item.id]}</span></Link>)}/>
   </aside>
   <main className={dashboardStyles.main}>
    {matches?<><h1>نتایج جست‌وجو</h1>{matches.length||matchingTools.length?<ul>{matches.map(item=><li key={item.id}><Link href={href(item.id)}>{serviceLabels[item.id]}</Link></li>)}{matchingTools.map(id=><li key={id}><Link href={workspaceHref(id)}>{workspaces[id].title}</Link></li>)}</ul>:<p>بخشی با این نام پیدا نشد.</p>}</>:
     section==='profile'?<AccountSettings contact={contact} email={email}/>:section==='password'?<ResearcherPasswordSettings/>:
     ai?<AiCenter selection={ai}/>:workspace?<WorkspacePreview workspace={workspace} session={section==='ideas-session'}/>:
     active.id==='home'?<DashboardHome accountId={accountId} plusCards={plusCards}/>:
     active.id==='order'?<><h1>{active.title}</h1><iframe data-researcher-form className={styles.sampleFrame} src="/researcher-scientific-order.html?v=2" title={active.title}/><ResearcherSubmissionSync/><ResearcherHistory accountId={accountId} kind="order"/></>:
     active.id==='samples'?<><h1>برگهٔ تحویل و اطلاعات نمونه‌های محقق</h1><iframe data-researcher-form className={styles.sampleFrame} src="/synapse-sample-form.html?researcher=1" title="برگهٔ تحویل و اطلاعات نمونه‌های محقق"/><ResearcherSubmissionSync/><ResearcherHistory accountId={accountId} kind="sample"/></>:
     active.id==='support'?<><h1>{active.title}</h1><iframe data-researcher-form className={styles.sampleFrame} src="/researcher-ticket-form.html?view=researcher" title="تیکت و مرکز پشتیبانی علمی"/><ResearcherSubmissionSync/><ResearcherHistory accountId={accountId} kind="ticket"/></>:
     active.id==='records'?<ResearcherRecords accountId={accountId} category={record}/>:active.id==='orders'?(cases?<ResearcherCasesView cases={cases} sampleRegistrations={sampleRegistrations}/>:<p role="alert">بارگذاری پرونده‌ها انجام نشد.</p>):null}
   </main>
  </div>
 </section>;
}
