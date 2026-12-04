'use client';

import {useEffect, useRef, useState} from 'react';
import {ArrowLeft, ChevronLeft, ChevronRight, Pause, Play} from 'lucide-react';
import styles from './academic-services.module.css';

const slides = [
 {title:'مطالعات حیوانی', description:'تزریق زیرجلدی، داخل صفاقی و وریدی، نمونه‌گیری خون و بافت، آزمون‌های رفتاری میدان باز و شنای اجباری، ارزیابی سمیت حاد و تحت‌حاد، توزین اندام‌ها و آسیب‌شناسی ماکروسکوپی.'},
 {title:'بافت‌شناسی و هیستوپاتولوژی', description:'تثبیت بافت با فرمالین، قالب‌گیری پارافینی و برش‌گیری با میکروتوم، رنگ‌آمیزی روتین و اختصاصی، ایمونوهیستوشیمی، تصویربرداری دیجیتال و تحلیل مورفومتری.', methods:'H&E، Masson’s Trichrome، PAS، IHC'},
 {title:'مطالعات مولکولی', description:'استخراج DNA و RNA، آزمون‌های PCR، طراحی و سنتز پرایمر، الکتروفورز ژل آگارز، کلون‌سازی ژن، استخراج پلاسمید در مقیاس کوچک و تحلیل بیان ژن.', methods:'RT-PCR، qPCR، Plasmid Mini-prep'},
 {title:'مطالعات سلولی و کشت سلول', description:'کشت رده‌های سلولی انسانی و حیوانی، آزمون‌های سمیت و زنده‌مانی سلولی، تعیین غلظت مهاری ۵۰ درصد، بررسی مهاجرت سلولی، میکروسکوپی فلورسانس و شمارش سلول با لام نئوبار.', methods:'MTT، LDH، Trypan Blue، IC50، Scratch، Transwell'},
 {title:'مطالعات میکروبیولوژی', description:'کشت هوازی و بی‌هوازی، تعیین حداقل غلظت مهارکننده و کشندهٔ باکتری، آزمون حساسیت آنتی‌بیوتیکی با روش انتشار دیسک، شمارش واحدهای تشکیل‌دهندهٔ کلنی و ارزیابی فعالیت ضدقارچی.', methods:'MIC، MBC، CFU'},
 {title:'مطالعات ژنتیک', description:'طراحی آزمون‌های ژنتیکی متناسب با طرح پژوهشی، استخراج DNA از خون و بافت، تحلیل منحنی ذوب با تفکیک بالا، شناسایی چندشکلی‌های ژنی، توالی‌یابی ژن و مشاورهٔ ژنتیک ارثی و خانوادگی.', methods:'PCR-RFLP، HRM'},
 {title:'مطالعات زیست‌فناوری', description:'تولید آنزیم میکروبی، مطالعات تخمیر، استخراج و خالص‌سازی آنزیم، ارزیابی فعالیت آنزیمی، پژوهش‌های ژنتیک میکروبی و توسعهٔ کیت‌های تشخیصی.', methods:'SDS-PAGE'},
 {title:'عصاره‌گیری و بررسی ترکیبات گیاهی', description:'استخراج ترکیبات گیاهی، بررسی آن‌ها با روش‌های کروماتوگرافی، فرمولاسیون فرآورده‌های گیاهی و ارزیابی اثرات زیستی.', methods:'TLC، HPLC'},
] as const;

export function AcademicServices() {
 const carousel = useRef<HTMLDivElement>(null);
 const [active, setActive] = useState(0);
 const [paused, setPaused] = useState(false);
 const [visible, setVisible] = useState(false);

 useEffect(() => {
  const element = carousel.current;
  if (!element) return;
  const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {threshold:.15});
  observer.observe(element);
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const respectPreference = () => setPaused(preference.matches);
  respectPreference();
  preference.addEventListener('change', respectPreference);
  return () => {
   observer.disconnect();
   preference.removeEventListener('change', respectPreference);
  };
 }, []);

 useEffect(() => {
  if (paused || !visible) return;
  const timer = window.setInterval(() => setActive(index => (index + 1) % slides.length), 3000);
  return () => window.clearInterval(timer);
 }, [paused, visible]);

 function select(index: number) {
  setActive((index + slides.length) % slides.length);
  setPaused(true);
 }

 return <section className={styles.section} aria-labelledby="academic-services-title" dir="rtl">
  <header className={styles.intro}>
   <h2 id="academic-services-title">خدمات پژوهشی دانشجویی و دانشگاهی در تهران</h2>
   <p className={styles.lead}>پشتیبانی علمی و آزمایشگاهی پایان‌نامه و طرح‌های پژوهشی</p>
   <p>پایان‌نامه می‌تواند پایه‌ای برای ساخت رزومهٔ علمی و آغاز مسیر حرفه‌ای شما باشد. ویژن آو ریسرچ با نزدیک به دو دهه فعالیت در خدمات علمی، پژوهشی و تولیدی، از دانشجویان و پژوهشگران در حوزه‌های علوم پزشکی، علوم اعصاب، زیست‌شناسی سلولی و مولکولی، ژنتیک، بافت‌شناسی و دیگر شاخه‌های زیست‌شناسی پشتیبانی می‌کند. مراکز پژوهشی تخصصی مجموعه از توسعهٔ طرح‌های علمی در این حوزه‌ها حمایت می‌کنند.</p>
  </header>
  <div className={styles.carousel} ref={carousel} aria-label="حوزه‌های خدمات آکادمیک">
   <div id="academic-service-slides" className={styles.slides} aria-live={paused ? 'polite' : 'off'}>
    {slides.map((slide, index) => <article key={slide.title} aria-hidden={active !== index}
     className={active === index ? styles.active : undefined}>
     <h3>{slide.title}</h3>
     <p>{slide.description}</p>
     {'methods' in slide && <p className={styles.methods}><bdi>{slide.methods}</bdi></p>}
    </article>)}
   </div>
   <div className={styles.controls}>
    <button type="button" onClick={() => select(active - 1)} aria-label="اسلاید قبلی"><ChevronRight aria-hidden="true" size={20}/></button>
    <div className={styles.dots} aria-label="انتخاب اسلاید">
     {slides.map((slide, index) => <button key={slide.title} type="button" onClick={() => select(index)}
      aria-label={slide.title} aria-current={active === index ? 'true' : undefined}><span/></button>)}
    </div>
    <button type="button" onClick={() => select(active + 1)} aria-label="اسلاید بعدی"><ChevronLeft aria-hidden="true" size={20}/></button>
    <button type="button" onClick={() => setPaused(value => !value)}
     aria-label={paused ? 'ادامهٔ پخش خودکار' : 'توقف پخش خودکار'}>
     {paused ? <Play aria-hidden="true" size={18}/> : <Pause aria-hidden="true" size={18}/>}
    </button>
   </div>
  </div>
  <a className={styles.cta} href="https://synaptome.ir/services/student-academic-research-services/">
   خدمات آکادمیک <ArrowLeft aria-hidden="true" size={19}/>
  </a>
 </section>;
}
