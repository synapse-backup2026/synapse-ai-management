import Link from 'next/link';
import {ArrowLeft, LogIn, UserRoundPlus} from 'lucide-react';
import {researcherIdentity} from '../../lib/researcher-access';
import {aiCategoryCount,aiGroups,aiHome} from './researcher/[mode]/synapse-ai-catalog';
import {AiPublicGroups} from './synapse-ai-public-groups';
import styles from './synapse-ai-section.module.css';

const number=new Intl.NumberFormat('fa-IR');
const catalogEntries=aiGroups.reduce((total,group)=>
 total+group.categories.reduce((count,category)=>count+category.tools.length,0),0);
const groups=aiGroups.map(({id,title,categories})=>({
 id,title,categories:categories.filter(category=>category.id!=='instruments').map(({id,title})=>({id,title})),
}));

export async function SynapseAiSection(){
 // The existing session helper returns immediately for anonymous visitors.
 const researcher=await researcherIdentity().catch(error=>{
  console.error('Unable to verify researcher session on public home',error);
  return null;
 });
 return <section id="synapse-ai" className={styles.section} aria-labelledby="synapse-ai-title" dir="rtl">
  <header className={styles.heading}>
   <RobotMark/>
   <h2 id="synapse-ai-title" dir="ltr" lang="en">SYNAPSE <span>AI</span></h2>
   <p className={styles.english} dir="ltr" lang="en">Scientific Intelligence &amp; Research Ecosystem</p>
   <p className={styles.tagline}>نسل جدید پژوهش، با قدرت هوش مصنوعی</p>
   <p className={styles.description}>از طراحی آزمایش تا تحلیل داده‌ها، تفسیر نتایج و نگارش علمی، با {number.format(aiCategoryCount)} حوزه تخصصی و {number.format(catalogEntries)} ابزار علمی</p>
  </header>
  <AiPublicGroups groups={groups}/>
  <div className={styles.cta}>
   <div><h3>دنیای ابزارهای هوشمند پژوهشی را کشف کنید.</h3><p>دسترسی از طریق پنل اختصاصی پژوهشگران</p></div>
   <div className={styles.actions}>
    {researcher?<Link className={styles.primary} href={aiHome}>ورود به محیط SYNAPSE AI <ArrowLeft size={17} aria-hidden="true"/></Link>:<>
     <Link className={styles.primary} href="/researcher/login"><LogIn size={17} aria-hidden="true"/> ورود به پنل پژوهشی</Link>
     <Link className={styles.secondary} href="/researcher/register"><UserRoundPlus size={17} aria-hidden="true"/> ایجاد حساب پژوهشگری</Link>
    </>}
   </div>
  </div>
  <p className={styles.availability}>فعال‌سازی مرحله‌ای ابزارهای تخصصی</p>
 </section>;
}

function RobotMark(){
 return <svg className={styles.robot} viewBox="0 0 96 76" width="91" height="72" aria-hidden="true">
  <path d="M17 35V23L28 12h16L48 7l4 5h16l11 11v12M14 54v8l11 8h46l11-8v-8" fill="none" stroke="#d8e4ef" strokeWidth="1.5" strokeLinecap="round"/>
  <path d="M46 20V12m4 8V12" stroke="#183963" strokeWidth="1.8"/>
  <circle cx="48" cy="8" r="3" fill="#c69a37"/>
  <rect x="22" y="20" width="52" height="40" rx="13" fill="#fff" stroke="#173762" strokeWidth="2.5"/>
  <rect x="28" y="27" width="40" height="24" rx="8" fill="#153661"/>
  <rect className={styles.robotEyes} x="37" y="34" width="5" height="8" rx="2.5" fill="#9adfe5"/>
  <rect className={styles.robotEyes} x="54" y="34" width="5" height="8" rx="2.5" fill="#9adfe5"/>
  <path d="M45 43q3 2 6 0" fill="none" stroke="#fff" strokeWidth="1.3" strokeLinecap="round"/>
  <path d="M21 33h-6v10h6m54-10h6v10h-6M33 63l-5 5m35-5l5 5" fill="none" stroke="#bf9134" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
  <circle cx="9" cy="26" r="1.5" fill="#bf9134"/><circle cx="87" cy="53" r="1.5" fill="#bf9134"/>
 </svg>;
}
