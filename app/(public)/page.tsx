import {HomeV9} from './home-v9';
import Link from 'next/link';
import {LogIn, Mail, MapPin, Menu, Phone, UserRoundPlus, Users} from 'lucide-react';
import styles from './public.module.css';

const menu = ['معرفی پژوهشکده', 'گروه‌های پژوهشی', 'خدمات آزمایشگاهی', 'مطالب علمی', 'درباره ما', 'تماس با ما'];
const email = 'info@visionofresearch.ae';

function HomeMenuLinks() {
 return <><Link href="/">صفحه اصلی</Link>{menu.map(label => <a key={label} href={'https://synaptome.ir/?s='+encodeURIComponent(label)}>{label}</a>)}</>;
}

export default function PublicHome() {
 return <><main className={styles.landing}>
  <header className={styles.header}>
   <div className={styles.contactBar}>
    <address className={styles.contactDetails}>
     <span><MapPin size={14} aria-hidden="true"/> تهران، اتوبان چمران جنوب، خیابان باقرخان غربی، پلاک ۷۶</span>
     <a href="tel:+982166121981"><Phone size={14} aria-hidden="true"/><bdi>02166121981</bdi></a>
     <a href={'mailto:'+email}><Mail size={14} aria-hidden="true"/><bdi>{email}</bdi></a>
    </address>
    <Link className={styles.staff} href="/login"><Users size={16} aria-hidden="true"/> ورود کارکنان</Link>
   </div>
   <div className={styles.navigation}>
    <details className={styles.mobileMenu}>
     <summary aria-label="منوی اصلی"><Menu size={24} aria-hidden="true"/></summary>
     <nav aria-label="منوی اصلی"><HomeMenuLinks/></nav>
    </details>
    <nav className={styles.desktopMenu} aria-label="منوی اصلی"><HomeMenuLinks/></nav>
    <Link href="/" className={styles.brand} aria-label="صفحه اصلی سیناپس"><img src="/brand/synapse-menu.jpeg" width={1280} height={455} alt="SYNAPSE"/></Link>
    <Link className={styles.mobileStaff} href="/login"><Users size={16} aria-hidden="true"/> ورود کارکنان</Link>
   </div>
  </header>
  <section className={styles.hero} aria-labelledby="institute-title">
   <picture>
    <source media="(max-width: 850px)" srcSet="/home/research-workflow-mobile.webp" width={1086} height={1449}/>
    <img className={styles.workflow} src="/home/research-workflow-banner.jpeg" width={1536} height={746} alt="گردش کار پژوهشی از ثبت درخواست تا تحویل نتایج" fetchPriority="high"/>
   </picture>
   <div className={styles.heroCopy}>
    <h1 id="institute-title">پژوهشکده سلول و بافت هوشمند</h1>
    <p className={styles.tagline}>اولین مرکز تخصصی مطالعات پیش‌بالینی دارویی</p>
    <hr className={styles.neon}/>
    <h2>درگاه یکپارچه خدمات پژوهشی</h2>
    <p>از مشاوره تا تحویل نتایج آزمایشگاهی</p>
    <div className={styles.actions}>
     <Link href="/researcher/register"><UserRoundPlus size={16} aria-hidden="true"/><span><strong>ثبت‌نام پژوهشگران</strong><small>ایجاد حساب کاربری جدید</small></span></Link>
     <Link href="/researcher/login"><LogIn size={16} aria-hidden="true"/><span><strong>ورود به پنل پژوهشی</strong><small>ورود به حساب اختصاصی پژوهشگر</small></span></Link>
    </div>
   </div>
  </section>
 </main>
 <HomeV9/>
 </>;
}
