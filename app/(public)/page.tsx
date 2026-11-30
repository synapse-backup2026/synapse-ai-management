import Link from 'next/link';
import {Check, FlaskConical, GitFork, Globe, Handshake, LogIn, Microscope, ShieldCheck, UserRoundPlus, Users} from 'lucide-react';
import styles from './public.module.css';

const menu = ['معرفی پژوهشکده', 'گروه‌های پژوهشی', 'خدمات آزمایشگاهی', 'مطالب علمی', 'درباره ما', 'تماس با ما'];
const stages = [
 {label:'ثبت درخواست', Icon:Users},
 {label:'تطبیق خدمات', Icon:GitFork},
 {label:'طراحی مطالعه', Icon:FlaskConical},
 {label:'تأیید سفارش', Icon:ShieldCheck},
 {label:'پذیرش و شروع', Icon:Handshake},
 {label:'اجرای پژوهش', Icon:Microscope},
 {label:'تحویل نتایج', Icon:Check},
];

export default function PublicHome() {
 return <main className={styles.landing}>
  <header className={styles.header}>
   <div className={styles.address}><Globe size={13} aria-hidden="true"/><a href="/" dir="ltr">visionofresearch.co</a></div>
   <div className={styles.navigation}>
    <Link href="/" className={styles.brand} aria-label="صفحه اصلی سیناپس"><img src="/brand/synapse-horizontal.jpeg" alt="SYNAPSE"/></Link>
    <nav aria-label="منوی اصلی">{menu.map(label => <a key={label} href={'https://synaptome.ir/?s='+encodeURIComponent(label)}>{label}</a>)}</nav>
   </div>
  </header>
  <section className={styles.hero} aria-labelledby="institute-title">
   <div className={styles.heroCopy}>
    <h1 id="institute-title">پژوهشکده سلول و بافت هوشمند</h1>
    <p className={styles.tagline}>اولین مرکز تخصصی مطالعات پیش‌بالینی دارویی</p>
    <h2>درگاه یکپارچه خدمات پژوهشی</h2>
    <p>از مشاوره تا تحویل نتایج آزمایشگاهی</p>
    <div className={styles.actions}>
     <Link href="/researcher/register"><UserRoundPlus size={19} aria-hidden="true"/> ثبت‌نام پژوهشگران</Link>
     <Link href="/researcher/login"><LogIn size={19} aria-hidden="true"/> ورود به پنل پژوهشی</Link>
     <Link href="/login"><Users size={19} aria-hidden="true"/> ورود کارکنان</Link>
    </div>
   </div>
   <ol className={styles.workflow} aria-label="گردش کار پژوهشی">
    {stages.map(({label,Icon})=><li key={label}><span><Icon size={20} aria-hidden="true"/></span>{label}</li>)}
   </ol>
  </section>
 </main>;
}
