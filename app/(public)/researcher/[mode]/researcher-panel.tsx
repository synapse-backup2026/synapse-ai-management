import Link from 'next/link';
import {ClipboardList, FlaskConical, FileText, Headset, Wallet, UserRound} from 'lucide-react';
import styles from '../../public.module.css';

const sections=[
 {id:'orders',title:'سفارش‌های من',icon:ClipboardList},
 {id:'samples',title:'نمونه‌های من',icon:FlaskConical},
 {id:'results',title:'نتایج پژوهشی',icon:FileText},
 {id:'finance',title:'امور مالی',icon:Wallet},
] as const;

export default function ResearcherPanel({name,email,section,logout}:{name:string;email:string;section?:string;logout:React.ReactNode}){
 const active=sections.find(item=>item.id===section);
 return <section className={styles.researcherPanel}>
  <header className={styles.panelHeader}>
   <div><h1>پنل پژوهشگری</h1><p>{name}، خوش آمدید.</p></div>
   {logout}
  </header>
  <nav className={styles.panelNav} aria-label="بخش‌های پنل پژوهشگری">
   {sections.map(({id,title,icon:Icon})=><Link key={id} href={'/researcher/account?section='+id} aria-current={active?.id===id?'page':undefined}><Icon size={20} aria-hidden="true"/>{title}</Link>)}
   <Link href="/researcher/account" aria-current={!active?'page':undefined}><UserRound size={20} aria-hidden="true"/>حساب من</Link>
   <Link href="/support"><Headset size={20} aria-hidden="true"/>پشتیبانی</Link>
  </nav>
  <section className={styles.panelContent}>
   <h2>{active?.title||'حساب من'}</h2>
   {active?<p>نمایش {active.title} پس از اتصال پروندهٔ پژوهشی به این حساب در دسترس خواهد بود. برای پیگیری پرونده، <Link href="/support">درخواست پشتیبانی ثبت کنید</Link>.</p>:<dl><dt>ایمیل ورود</dt><dd><bdi>{email}</bdi></dd></dl>}
  </section>
 </section>;
}
