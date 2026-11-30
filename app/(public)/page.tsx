import Link from 'next/link';
import {LogIn, UserRound, Users} from 'lucide-react';
import styles from './public.module.css';

const menu = ['معرفی پژوهشکده', 'گروه‌های پژوهشی', 'خدمات آزمایشگاهی', 'مطالب علمی', 'درباره ما', 'تماس با ما'];

export default function PublicHome() {
 return <main className={styles.landing}>
  <header className={styles.header}>
   <Link href="/" className={styles.brand} aria-label="صفحه اصلی سیناپس"><img src="/brand/synapse-horizontal.jpeg" alt="SYNAPSE" /></Link>
   <nav aria-label="منوی اصلی">{menu.map(label => <a key={label} href={'https://synaptome.ir/?s='+encodeURIComponent(label)}>{label}</a>)}</nav>
   <Link className={styles.staff} href="/login"><Users size={19} aria-hidden="true"/>ورود کارکنان</Link>
  </header>
  <section className={styles.hero} aria-labelledby="institute-title">
   <div className={styles.workflow} role="img" aria-label="گردش کار پژوهشی از ثبت درخواست تا تکمیل سفارش"/>
   <div className={styles.heroCopy}>
    <h1 id="institute-title">پژوهشکده سلول و بافت هوشمند</h1>
    <p className={styles.tagline}>اولین مرکز تخصصی مطالعات پیش‌بالینی دارویی</p>
    <hr/>
    <h2>درگاه یکپارچه خدمات پژوهشی</h2>
    <p>از مشاوره تا تحویل نتایج آزمایشگاهی</p>
    <div className={styles.actions}>
     <Link href="/researcher/register"><UserRound aria-hidden="true"/><span><strong>ثبت‌نام پژوهشگران</strong><small>ایجاد حساب کاربری جدید</small></span></Link>
     <Link href="/researcher/login"><LogIn aria-hidden="true"/><span><strong>ورود به پنل پژوهشی</strong><small>ورود به حساب اختصاصی پژوهشگر</small></span></Link>
    </div>
   </div>
  </section>
 </main>;
}
