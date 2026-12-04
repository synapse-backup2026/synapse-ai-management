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
   <NeuralMark/>
   <div className={styles.headingCopy}>
   <h2 id="synapse-ai-title" dir="ltr" lang="en">SYNAPSE <span>AI</span></h2>
   <p className={styles.english} dir="ltr" lang="en">Scientific Intelligence &amp; Research Ecosystem</p>
   <p className={styles.tagline}>نسل جدید پژوهش، با قدرت هوش مصنوعی</p>
   <p className={styles.description}>از طراحی آزمایش تا تحلیل داده‌ها، تفسیر نتایج و نگارش علمی، با {number.format(aiCategoryCount)} حوزه تخصصی و {number.format(catalogEntries)} ابزار علمی</p>
   </div>
   <HeroRobot/>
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

function NeuralMark(){
 return <svg className={styles.mark} viewBox="0 0 160 148" width="160" height="148" aria-hidden="true">
  <defs>
   <linearGradient id="synapse-chip-face" x2="1" y2="1" gradientUnits="objectBoundingBox">
    <stop stopColor="#284f78"/><stop offset=".48" stopColor="#102d4c"/><stop offset="1" stopColor="#071d36"/>
   </linearGradient>
   <linearGradient id="synapse-chip-edge" x2="1" y2="1" gradientUnits="objectBoundingBox">
    <stop stopColor="#e0ba68"/><stop offset=".48" stopColor="#9b7131"/><stop offset="1" stopColor="#f4dda1"/>
   </linearGradient>
  </defs>
  <circle cx="80" cy="74" r="67" fill="none" stroke="#cddbe7" strokeDasharray="1 5"/>
  <circle cx="80" cy="74" r="57" fill="none" stroke="#d7e3ed"/>
  <g className={styles.orbit}>
   <path d="M37 34a58 58 0 0 1 43-18m43 98a58 58 0 0 1-43 18" fill="none" stroke="#b48a3d" strokeWidth="1.5" strokeLinecap="round"/>
   <circle cx="80" cy="16" r="3" fill="#ad8134"/>
   <circle cx="80" cy="132" r="2.5" fill="#244a70"/>
  </g>
  <path d="M36 58H24l-7-7H8m28 22H19m17 18H24l-7 7H8m116-40h12l7-7h9m-28 22h17m-17 18h12l7 7h9M63 37V24m17 12V28m17 9V24m-34 87v13m17-12v8m17-9v13" fill="none" stroke="#9eb4c9" strokeWidth="1.5" strokeLinecap="round"/>
  <path d="M59 37h42l16 16v42l-16 16H59L43 95V53Z" fill="none" stroke="url(#synapse-chip-edge)" strokeWidth="1.5"/>
  <path d="M61 42h38l13 13v38l-13 13H61L48 93V55Z" fill="url(#synapse-chip-face)"/>
  <path d="m58 77 17-17 15 9 10 18M58 77l17 14 15-22m-15-9v31" fill="none" stroke="#9fc9ed" strokeWidth="1.8" strokeLinejoin="round"/>
  <circle cx="58" cy="77" r="3.2" fill="#c1d9f0"/><circle cx="75" cy="60" r="3.2" fill="#e1bb64"/>
  <circle cx="75" cy="91" r="3.2" fill="#c1d9f0"/><circle cx="100" cy="87" r="3.2" fill="#e1bb64"/>
  <circle className={styles.signal} cx="90" cy="69" r="4.3" fill="#fff0bd"/>
 </svg>;
}

function HeroRobot(){
 return <svg className={styles.robot} viewBox="0 0 220 205" width="220" height="205" aria-hidden="true">
  <defs>
   <linearGradient id="synapse-robot-shell" x1="0" x2="0.8" y1="0" y2="1" gradientUnits="objectBoundingBox">
    <stop stopColor="#ffffff"/><stop offset=".52" stopColor="#eef4fb"/><stop offset="1" stopColor="#8397b3"/>
   </linearGradient>
   <radialGradient id="synapse-robot-visor" cx=".35" cy=".2" r=".9">
    <stop stopColor="#141d27"/><stop offset="1" stopColor="#020407"/>
   </radialGradient>
  </defs>
  <ellipse cx="110" cy="189" rx="70" ry="12" fill="#7092b8" opacity=".14"/>
  <path d="M92 124h36v34H92z" fill="#33465d"/>
  <path d="M79 146c-14 3-23 12-27 27-1 5 3 8 8 7l20-13m61-21c14 3 23 12 27 27 1 5-3 8-8 7l-20-13" fill="url(#synapse-robot-shell)" stroke="#97abc4" strokeWidth="2"/>
  <path d="M89 143h42c10 0 16 9 18 21l3 15c1 6-4 9-10 9H78c-6 0-11-3-10-9l3-15c2-12 8-21 18-21Z" fill="url(#synapse-robot-shell)" stroke="#97abc4" strokeWidth="2"/>
  <path d="M94 163h32" stroke="#a2b9d1" strokeWidth="2" strokeLinecap="round"/>
  <path d="M39 59c-8 0-12 8-12 19s4 18 12 18l9-4V62Zm142 0c8 0 12 8 12 19s-4 18-12 18l-9-4V62Z" fill="#506782"/>
  <path d="M36 88c0-47 32-76 74-76s74 29 74 76c0 31-23 47-74 47S36 119 36 88Z" fill="url(#synapse-robot-shell)" stroke="#a6b8cf" strokeWidth="2"/>
  <path d="M47 87c0-40 28-64 63-64s63 24 63 64c0 23-19 35-63 35s-63-12-63-35Z" fill="url(#synapse-robot-visor)"/>
  <g className={styles.robotEyes} fill="#58e8ff">
   <path d="M70 87a14 14 0 0 1 28 0v3H70Zm52 0a14 14 0 0 1 28 0v3h-28Z"/>
  </g>
 </svg>;
}
