import type {CSSProperties} from 'react';
import {AcademicServices} from './academic-services';
import {SynapseAiSection} from './synapse-ai-section';
import {HomeV9Interactions} from './home-v9-interactions';
import './home-v9.css';

export function HomeV9(){
 return <HomeV9Interactions>
<section className={"about"} aria-labelledby={"about-title"}>
<div className={"copy"}><span className={"eyebrow"}>درباره پژوهشکده</span>
<h2 id={"about-title"}>از پژوهش‌های پیش‌بالینی تا توسعه دارو و فناوری‌های نوین سلامت</h2>
<p>پژوهشکده سلول و بافت هوشمند پاسارگاد با محوریت طراحی، مدیریت و اجرای مطالعات پیش‌بالینی (Preclinical Studies)، زیرساختی تخصصی برای ارزیابی اثربخشی، ایمنی و عملکرد داروها، فرآورده‌های زیستی، محصولات درمانی و فناوری‌های نوین سلامت فراهم می‌کند. خدمات پژوهشکده شامل مطالعات In Vitro، توسعه مدل‌های بیماری، ارزیابی‌های فارماکولوژی و سم‌شناسی، بررسی مکانیسم اثر، تحلیل داده‌ها و تهیه گزارش‌های علمی و فنی برای پشتیبانی از تصمیم‌گیری در مراحل تحقیق و توسعه محصول است. رویکرد علمی و کیفیت مطالعات، با استناد به الزامات مرتبط FDA، راهنماهای بین‌المللی ICH (از جمله سری S و راهنمای M3) و اصول GLP، متناسب با ماهیت هر مطالعه، بر طراحی علمی، کنترل کیفیت، مستندسازی و قابلیت ردیابی نتایج استوار است. پژوهشکده همچنین در حوزه‌های ژنتیک و پزشکی مولکولی، هوش مصنوعی و سلامت دیجیتال با تمرکز بر شناسایی عوامل مؤثر بر پاسخ درمانی، توسعه پزشکی شخصی‌سازی‌شده، ایجاد بیوبانک رده‌های سلولی شناسنامه‌دار و قابل ردیابی و توسعه پلتفرم بین‌المللی Synapse فعالیت می‌کند. این پلتفرم بستری یکپارچه برای سفارش و اجرای خدمات پژوهشی، همکاری متخصصان، تأمین مواد اولیه، تجهیزات و ملزومات تخصصی آزمایشگاهی و توسعه شبکه تعاملات علمی و تخصصی پژوهشگران و فعالان علوم پزشکی است. پژوهشکده با تمرکز ویژه بر نیازهای شرکت‌های داروسازی، صنایع زیست‌فناوری، تولیدکنندگان فرآورده‌های زیستی و تجهیزات پزشکی، شرکت‌های دانش‌بنیان و واحدهای تحقیق و توسعه (R&amp;D)، خدمات تخصصی مطالعات پیش‌بالینی و ارزیابی محصولات سلامت ارائه می‌دهد.</p></div>
<form className={"contact"} id={"home-contact"}>
<h2>برای ارتباط با ما پیام بفرستید:</h2>
<div className={"icon-field"}><input required autoComplete={"name"} aria-label={"نام و نام خانوادگی"} placeholder={"نام و نام خانوادگی"} name={"name"}/><svg viewBox={"0 0 24 24"} fill={"none"} stroke={"currentColor"} strokeWidth={"1.7"} aria-hidden={"true"}><circle cx={"12"} cy={"8"} r={"4"}/><path d={"M4 22a8 8 0 0 1 16 0"}/></svg></div>
<div className={"icon-field"}><input required type={"email"} autoComplete={"email"} aria-label={"آدرس ایمیل"} placeholder={"آدرس ایمیل"} name={"email"}/><svg viewBox={"0 0 24 24"} fill={"none"} stroke={"currentColor"} strokeWidth={"1.7"} aria-hidden={"true"}><path d={"M3 9 12 3l9 6v12H3z"}/><path d={"m3 9 9 6 9-6"}/></svg></div>
<select required aria-label={"چگونه می‌توانیم به شما کمک کنیم؟"} name={"topic"}>
<option value={""}>چگونه می‌توانیم به شما کمک کنیم؟</option>
<option>مطالعات پیش‌بالینی</option>
<option>خدمات درون‌تنی (In Vivo)</option>
<option>خدمات برون‌تنی (In Vitro)</option>
<option>پشتیبانی دانشجویی و پایان‌نامه</option>
<option>ارزیابی و اعتبارسنجی دارویی</option>
<option>سایر درخواست‌ها</option>
</select>
<input type={"tel"} autoComplete={"tel"} aria-label={"شماره تماس اختیاری"} placeholder={"شماره تماس (اختیاری)"} name={"phone"}/>
<label className={"consent"}><span>من با شرایط خدمات موافقم.</span><input type={"checkbox"} required name={"consent"}/></label>
<button>ارسال</button>
<output aria-live={"polite"}>
</output>
</form>
</section>
<div className={"section-divider"} aria-hidden={"true"}></div>
<section className={"intro intro-1"}>
<img alt={"پلتفرم‌های ارزیابی دارویی و مطالعات پیش‌بالینی"} src={"/home/v9/ba958bab5d8a.webp"} loading={"lazy"} decoding={"async"}/>
</section>
<section className={"service-row"} aria-label={"تصمیم‌گیری‌های راهبردی بر پایهٔ شواهد علمی"}>
<img alt={"تصمیم‌گیری‌های راهبردی بر پایهٔ شواهد علمی"} src={"/home/v9/d42802aed600.webp"} loading={"lazy"} decoding={"async"}/>
<a className={"service-link"} target={"_blank"} rel={"noopener noreferrer"} style={{"--details-x": "12.788%", "--details-y": "22.097cqw"} as CSSProperties} href={"https://synaptome.ir/services/animal-disease-model-platforms/"} aria-label={"جزئیات بیشتر مدل‌سازی بیماری"}>
</a>
<a className={"service-link"} target={"_blank"} rel={"noopener noreferrer"} style={{"--details-x": "38.042%", "--details-y": "22.097cqw"} as CSSProperties} href={"https://synaptome.ir/services/behavioral-functional-phenotyping/"} aria-label={"جزئیات بیشتر تست‌های رفتاری"}>
</a>
<a className={"service-link"} target={"_blank"} rel={"noopener noreferrer"} style={{"--details-x": "63.189%", "--details-y": "22.097cqw"} as CSSProperties} href={"https://synaptome.ir/services/daily-clinical-biochemical-monitoring/"} aria-label={"جزئیات بیشتر پایش بالینی"}>
</a>
<a className={"service-link"} target={"_blank"} rel={"noopener noreferrer"} style={{"--details-x": "88.336%", "--details-y": "22.097cqw"} as CSSProperties} href={"https://synaptome.ir/services/histopathology-tissue-based-analysis-services/"} aria-label={"جزئیات بیشتر بافت‌شناسی و ارزیابی سمیت"}>
</a>
</section>
<section className={"service-row"} aria-label={"بررسی مکانیسم اثر و کاربردهای درمانی"}>
<img alt={"بررسی مکانیسم اثر و کاربردهای درمانی"} src={"/home/v9/381e43731694.webp"} loading={"lazy"} decoding={"async"}/>
<a className={"service-link"} target={"_blank"} rel={"noopener noreferrer"} style={{"--details-x": "11.959%", "--details-y": "21.303cqw"} as CSSProperties} href={"https://synaptome.ir/services/preclinical-biomarker-strategy-validation/"} aria-label={"جزئیات بیشتر اعتبارسنجی بیومارکرها"}>
</a>
<a className={"service-link"} target={"_blank"} rel={"noopener noreferrer"} style={{"--details-x": "37.160%", "--details-y": "21.303cqw"} as CSSProperties} href={"https://synaptome.ir/services/mechanistic-functional-in-vitro-profiling/"} aria-label={"جزئیات بیشتر تست‌های سلولی"}>
</a>
<a className={"service-link"} target={"_blank"} rel={"noopener noreferrer"} style={{"--details-x": "62.467%", "--details-y": "21.303cqw"} as CSSProperties} href={"https://synaptome.ir/services/preclinical-to-clinical-biomarker-strategy/"} aria-label={"جزئیات بیشتر بیومارکرهای ترجمانی"}>
</a>
<a className={"service-link"} target={"_blank"} rel={"noopener noreferrer"} style={{"--details-x": "87.613%", "--details-y": "21.303cqw"} as CSSProperties} href={"https://synaptome.ir/services/pk-pd-clinical-pharmacology/"} aria-label={"جزئیات بیشتر فارماکوکینتیک و فارماکودینامیک"}>
</a>
</section>
<section className={"service-row"} aria-label={"مستندسازی علمی مطابق الزامات نظارتی"}>
<img alt={"مستندسازی علمی مطابق الزامات نظارتی"} src={"/home/v9/5156c1cc41d5.webp"} loading={"lazy"} decoding={"async"}/>
<a className={"service-link"} target={"_blank"} rel={"noopener noreferrer"} style={{"--details-x": "12.000%", "--details-y": "21.387cqw"} as CSSProperties} href={"https://synaptome.ir/services/dmpk-and-bioanalysis-studies/"} aria-label={"جزئیات بیشتر مطالعات ADME"}>
</a>
<a className={"service-link"} target={"_blank"} rel={"noopener noreferrer"} style={{"--details-x": "37.227%", "--details-y": "21.387cqw"} as CSSProperties} href={"https://synaptome.ir/services/product-specific-analytical-development/"} aria-label={"جزئیات بیشتر آنالیز دارویی"}>
</a>
<a className={"service-link"} target={"_blank"} rel={"noopener noreferrer"} style={{"--details-x": "62.347%", "--details-y": "21.387cqw"} as CSSProperties} href={"https://synaptome.ir/services/efficacy-specialty-assay-modules/"} aria-label={"جزئیات بیشتر ارزیابی اثربخشی دارو"}>
</a>
<a className={"service-link"} target={"_blank"} rel={"noopener noreferrer"} style={{"--details-x": "87.573%", "--details-y": "21.387cqw"} as CSSProperties} href={"https://synaptome.ir/services/regulatory-readiness-ctd-preparation/"} aria-label={"جزئیات بیشتر پرونده CTD"}>
</a>
</section>
<section className={"study-platforms"} aria-labelledby={"study-title"}>
<header className={"study-heading"}>
<h2 id={"study-title"}>دو مسیر مکمل، یک تصمیم برای توسعه</h2>
<p>پلتفرم‌های <bdi>In Vivo</bdi> و <bdi>In Vitro</bdi> برای کاهش ریسک پیش از توسعه</p></header>
<div className={"study-tabs"} role={"tablist"} aria-label={"نوع مطالعات پیش‌بالینی"}>
<button type={"button"} role={"tab"} id={"tab-vivo"} aria-controls={"panel-vivo"} aria-selected={"true"}>In Vivo</button>
<button type={"button"} role={"tab"} id={"tab-vitro"} aria-controls={"panel-vitro"} aria-selected={"false"} tabIndex={-1}>In Vitro</button>
</div>
<div className={"study-panel"} id={"panel-vivo"} role={"tabpanel"} aria-labelledby={"tab-vivo"} tabIndex={0}>
<div className={"study-copy"}>
<p className={"study-eyebrow"}>✦ تجربه تخصصی</p>
<h3>ایجاد انواع مدل‌های حیوانی بیماری برای آغاز مطالعات پیش‌بالینی</h3>
<p>مطالعات درون‌تنی (In Vivo) به آزمایش‌ها و بررسی‌هایی گفته می‌شود که در موجود زنده انجام می‌شوند. این مدل‌ها در پژوهش‌های پیش‌بالینی برای ارزیابی رفتار دارو در یک سیستم زیستی پیچیده، از جمله جذب، متابولیسم، توزیع، سمیت و اثربخشی کلی، نقش کلیدی دارند.</p>
<dl className={"study-stats"}>
<div><dt>حوزه تخصصی</dt><dd aria-hidden={"true"} dir={"ltr"} data-count={"14"} data-prefix={"+"}>+14</dd><dd className={"study-sr"}>+14</dd></div>
<div><dt>مشتری رضایتمند</dt><dd aria-hidden={"true"} dir={"ltr"} data-count={"518"} data-prefix={""}>518</dd><dd className={"study-sr"}>518</dd></div>
<div><dt>پروژه موفق</dt><dd aria-hidden={"true"} dir={"ltr"} data-count={"648"} data-prefix={""}>648</dd><dd className={"study-sr"}>648</dd></div>
</dl></div>
<div className={"study-art"}>
<div className={"study-photo vivo"} role={"img"} aria-label={"موش آزمایشگاهی کنار لوله‌های آزمایش"} style={{"backgroundImage": "url(/home/v9/ff5699ab56f1.webp)"} as CSSProperties}></div></div></div>
<div className={"study-panel"} id={"panel-vitro"} role={"tabpanel"} aria-labelledby={"tab-vitro"} tabIndex={0} hidden>
<div className={"study-copy"}>
<p className={"study-eyebrow"}>✦ تجربه تخصصی</p>
<h3>مطالعات پیش‌بالینی برون‌تنی (In Vitro)</h3>
<p>مطالعات برون‌تنی شامل آزمایش‌هایی هستند که در محیط کنترل‌شده آزمایشگاه و با استفاده از سلول‌ها، بافت‌ها و مدل‌های زیستی انجام می‌شوند. این مطالعات برای ارزیابی اثربخشی و سمیت داروها، بررسی مکانیسم اثر و تحلیل پاسخ‌های سلولی و مولکولی کاربرد دارند و در غربالگری اولیه ترکیبات دارویی و انتخاب گزینه‌های مناسب برای مراحل بعدی توسعه دارو نقش مهمی ایفا می‌کنند.</p>
<dl className={"study-stats"}>
<div><dt>حوزه تخصصی</dt><dd aria-hidden={"true"} dir={"ltr"} data-count={"11"} data-prefix={"+"}>+11</dd><dd className={"study-sr"}>+11</dd></div>
<div><dt>مشتری رضایتمند</dt><dd aria-hidden={"true"} dir={"ltr"} data-count={"486"} data-prefix={""}>486</dd><dd className={"study-sr"}>486</dd></div>
<div><dt>پروژه موفق</dt><dd aria-hidden={"true"} dir={"ltr"} data-count={"534"} data-prefix={""}>534</dd><dd className={"study-sr"}>534</dd></div>
</dl></div>
<div className={"study-art"}>
<div className={"study-photo vitro"} role={"img"} aria-label={"پژوهشگران در آزمایشگاه"} style={{"backgroundImage": "url(/home/v9/8505ba9859b6.webp)"} as CSSProperties}></div></div></div>
<a className={"study-cta"} href={"https://synaptome.ir/services/preclinical-testings-products-validation/"} target={"_blank"} rel={"noopener noreferrer"}>مشاهدهٔ خدمات کامل پیش‌بالینی <span aria-hidden={"true"}>←</span>
</a>
</section>
 <AcademicServices/>
 <SynapseAiSection/>
<aside className={"histo-banner"}>
<img src={"/home/v9/0c964557c85f.webp"} alt={"از شواهد علمی تا تصمیم‌های سرنوشت‌ساز در توسعه دارو. ما علم را مصرف نمی‌کنیم؛ آن را به راهکار تبدیل می‌کنیم."} loading={"lazy"} decoding={"async"}/></aside>
<section id={"histopathology"} aria-labelledby={"histo-title"}>
<header className={"histo-heading"}>
<h2 id={"histo-title"}>پلتفرم پیشرفته و یکپارچه هیستوپاتولوژی و تحلیل بافت</h2>
<h3>رنگ‌آمیزی تخصصی بافت | تصویربرداری با وضوح بالا | تفسیر دقیق</h3>
<p>این پلتفرم، خدمات پردازش بافت، رنگ‌آمیزی، تصویربرداری و تحلیل را به‌صورت یکپارچه ارائه می‌دهد و طیف گسترده‌ای از پروتکل‌های تخصصی را پوشش می‌دهد. از بافت‌شناسی روتین تا آزمون‌های پیشرفته TUNEL، IF و IHC و ارزیابی‌های عملکردی بافت، این بخش پاسخ‌گوی نیازهای کلینیک‌ها، پروژه‌های دانشگاهی، پایان‌نامه‌ها و ارزیابی پیش‌بالینی محصولات دارویی، مکمل‌های غذایی و محصولات آرایشی و بهداشتی است.</p></header>
<div className={"histo-tabs"} role={"tablist"} aria-label={"خدمات هیستوپاتولوژی"}>
<button type={"button"} role={"tab"} id={"histo-tab-0"} aria-controls={"histo-panel-0"} aria-selected={"true"} tabIndex={0}>رنگ‌آمیزی سلول و بافت</button>
<button type={"button"} role={"tab"} id={"histo-tab-1"} aria-controls={"histo-panel-1"} aria-selected={"false"} tabIndex={-1}>پروفایل فلورسنت</button>
<button type={"button"} role={"tab"} id={"histo-tab-2"} aria-controls={"histo-panel-2"} aria-selected={"false"} tabIndex={-1}>مورفولوژی بافت</button>
<button type={"button"} role={"tab"} id={"histo-tab-3"} aria-controls={"histo-panel-3"} aria-selected={"false"} tabIndex={-1}>فیبروز و ماتریکس</button>
<button type={"button"} role={"tab"} id={"histo-tab-4"} aria-controls={"histo-panel-4"} aria-selected={"false"} tabIndex={-1}>بافت عصبی و میلین</button>
<button type={"button"} role={"tab"} id={"histo-tab-5"} aria-controls={"histo-panel-5"} aria-selected={"false"} tabIndex={-1}>متابولیک و لیپید</button>
<button type={"button"} role={"tab"} id={"histo-tab-6"} aria-controls={"histo-panel-6"} aria-selected={"false"} tabIndex={-1}>معدنی‌شدن و کلسیفیکاسیون</button>
<button type={"button"} role={"tab"} id={"histo-tab-7"} aria-controls={"histo-panel-7"} aria-selected={"false"} tabIndex={-1}>الاستیک و عروقی</button>
<button type={"button"} role={"tab"} id={"histo-tab-8"} aria-controls={"histo-panel-8"} aria-selected={"false"} tabIndex={-1}>التهاب و ایمنی</button>
<button type={"button"} role={"tab"} id={"histo-tab-9"} aria-controls={"histo-panel-9"} aria-selected={"false"} tabIndex={-1}>عملکرد سلولی</button>
<button type={"button"} role={"tab"} id={"histo-tab-10"} aria-controls={"histo-panel-10"} aria-selected={"false"} tabIndex={-1}>تشخیص میکروبی</button>
<button type={"button"} role={"tab"} id={"histo-tab-11"} aria-controls={"histo-panel-11"} aria-selected={"false"} tabIndex={-1}>آماده‌سازی نمونه</button>
<button type={"button"} role={"tab"} id={"histo-tab-12"} aria-controls={"histo-panel-12"} aria-selected={"false"} tabIndex={-1}>تصویربرداری و تحلیل</button></div>
<div className={"histo-carousel"}>
<div className={"histo-stage"}>
<article className={"histo-panel"} role={"tabpanel"} id={"histo-panel-0"} aria-labelledby={"histo-tab-0"}>
<div>
<h3><bdi>01</bdi> رنگ‌آمیزی تخصصی سلول و بافت</h3>
<h4>خدمات منتخب ارائه‌شده توسط واحد مطالعات حیوانی در سیناپس</h4>
<p>رنگ‌آمیزی‌های تک‌نشانگر و چندنشانگر برای بررسی بیان و مکان‌یابی پروتئین‌ها در بافت و سلول‌های کشت‌داده‌شده، و سنجش آپوپتوز.</p>
<ul>
<li><strong>IHC</strong>  بررسی بیان پروتئین در بافت</li>
<li><strong>IF</strong>  نمایش پروتئین‌ها و هم‌مکانی آن‌ها</li>
<li><strong>ایمونوفلورسانس دوگانه</strong>  شناسایی هم‌زمان دو پروتئین</li>
<li><strong>ایمونوفلورسانس سه‌گانه</strong>  شناسایی هم‌زمان سه نشانگر</li>
<li><strong>ICC</strong>  بررسی بیان پروتئین در سلول</li>
<li><strong>TUNEL</strong>  شناسایی سلول‌های آپوپتوتیک</li>
</ul></div>
<div className={"histo-photo"} role={"img"} aria-label={"رنگ‌آمیزی تخصصی سلول و بافت"} style={{"backgroundImage": "url(/home/v9/14d042eb7ba8.webp)", "backgroundSize": "276.2633996937213% 161.1494252873563%", "backgroundPosition": "13.900955690703736% 37.21804511278196%"} as CSSProperties}></div>
</article>
<article className={"histo-panel"} role={"tabpanel"} id={"histo-panel-1"} aria-labelledby={"histo-tab-1"} inert>
<div>
<h3><bdi>02</bdi> پروفایل فلورسنت</h3>
<h4>بررسی ساختارهای سلولی و ماتریکس خارج‌سلولی</h4>
<p>تصویربرداری با تفکیک‌پذیری بالا برای ارزیابی اسکلت سلولی، هسته، اندامک‌ها و اجزای ماتریکس خارج‌سلولی.</p>
<ul>
<li><strong>Phalloidin</strong>  نمایش رشته‌های اکتین</li>
<li><strong>DAPI</strong>  نمایش هستهٔ سلول</li>
<li><strong>Hoechst</strong>  نمایش DNA هسته</li>
<li><strong>PI</strong>  شناسایی سلول‌های مرده</li>
<li><strong>AO</strong>  تمایز DNA و RNA</li>
<li><strong>Lectin</strong>  نمایش ترکیبات قندی</li>
<li><strong>MitoTracker</strong>  بررسی میتوکندری</li>
<li><strong>LysoTracker</strong>  نمایش بخش‌های اسیدی سلول</li>
<li><strong>ER-Tracker</strong>  نمایش شبکهٔ آندوپلاسمی</li>
</ul></div>
<div className={"histo-photo"} role={"img"} aria-label={"پروفایل فلورسنت"} style={{"backgroundImage": "url(/home/v9/1f6dd3ab8c30.webp)", "backgroundSize": "275.9571209800919% 174.08256880733944%", "backgroundPosition": "13.141862489120975% 35.294117647058826%"} as CSSProperties}></div>
</article>
<article className={"histo-panel"} role={"tabpanel"} id={"histo-panel-2"} aria-labelledby={"histo-tab-2"} inert>
<div>
<h3><bdi>03</bdi> مورفولوژی بافت</h3>
<h4>رنگ‌آمیزی‌های ساختاری و مورفولوژیک پایه بافت</h4>
<p>رنگ‌آمیزی‌های روتین و تخصصی برای ارزیابی معماری بافت، مورفولوژی سلولی و ناهنجاری‌های ساختاری.</p>
<ul>
<li><strong>H&amp;E</strong>  بررسی ساختار سلول و بافت</li>
<li><strong>Giemsa</strong>  نمایش هسته و سیتوپلاسم</li>
<li><strong>Romanowsky</strong>  بررسی شکل و انواع سلول‌ها</li>
<li><strong>Leishman</strong>  بررسی شکل سلول‌های خونی</li>
<li><strong>Pap</strong>  بررسی سلول‌های پوششی و هسته</li>
<li><strong>Toluidine Blue</strong>  نمایش ماست‌سل‌ها و ماتریکس بافت</li>
</ul></div>
<div className={"histo-photo"} role={"img"} aria-label={"مورفولوژی بافت"} style={{"backgroundImage": "url(/home/v9/cc772f299b5a.webp)", "backgroundSize": "277.0290964777948% 161.83908045977012%", "backgroundPosition": "14.792387543252595% 39.03345724907063%"} as CSSProperties}></div>
</article>
<article className={"histo-panel"} role={"tabpanel"} id={"histo-panel-3"} aria-labelledby={"histo-tab-3"} inert>
<div>
<h3><bdi>04</bdi> فیبروز و ماتریکس خارج‌سلولی</h3>
<h4>راهکارهای تخصصی فیبروز، کلاژن و ماتریکس خارج‌سلولی (ECM)</h4>
<p>ارزیابی میزان فیبروز، تشکیل بافت اسکار، آرایش کلاژن و یکپارچگی بافت همبند در بازسازی بافت و پاسخ به درمان.</p>
<ul>
<li><strong>Masson’s Trichrome</strong>  نمایش رسوب کلاژن</li>
<li><strong>Sirius Red</strong>  نمایش تجمع کلاژن</li>
<li><strong>Picrosirius Red</strong>  بررسی تراکم و آرایش کلاژن</li>
<li><strong>Van Gieson</strong>  نمایش کلاژن در بافت همبند</li>
<li><strong>Acid Fuchsin</strong>  نمایش اجزای پروتئینی بافت</li>
<li><strong>Movat</strong>  تفکیک اجزای ماتریکس خارج‌سلولی</li>
</ul></div>
<div className={"histo-photo"} role={"img"} aria-label={"فیبروز و ماتریکس خارج‌سلولی"} style={{"backgroundImage": "url(/home/v9/0b5251995167.webp)", "backgroundSize": "275.4977029096478% 158.8505747126437%", "backgroundPosition": "12.827225130890053% 35.15625%"} as CSSProperties}></div>
</article>
<article className={"histo-panel"} role={"tabpanel"} id={"histo-panel-4"} aria-labelledby={"histo-tab-4"} inert>
<div>
<h3><bdi>05</bdi> بافت عصبی و میلین</h3>
<h4>رنگ‌آمیزی‌های بافت‌شناسی تخصصی اعصاب و میلین</h4>
<p>ارزیابی ساختار اعصاب، آکسون‌ها و غلاف میلین و بررسی الگوهای تخریب در مطالعات علوم اعصاب.</p>
<ul>
<li><strong>Luxol Fast Blue</strong>  ارزیابی یکپارچگی میلین</li>
<li><strong>Cresyl Violet / Nissl</strong>  ارزیابی اجسام سلولی نورون</li>
<li><strong>Bielschowsky Silver</strong>  مشاهده آکسون‌ها</li>
<li><strong>Bodian Silver</strong>  نمایش فیبرهای عصبی</li>
<li><strong>نقره</strong>  تشخیص شبکه‌های عصبی و رتیکولار</li>
<li><strong>Marchi</strong>  شناسایی میلین تخریب‌شده</li>
</ul></div>
<div className={"histo-photo"} role={"img"} aria-label={"بافت عصبی و میلین"} style={{"backgroundImage": "url(/home/v9/61c2324b6ab2.webp)", "backgroundSize": "280.5147058823529% 183.97790055248618%", "backgroundPosition": "14.15478615071283% 38.1578947368421%"} as CSSProperties}></div>
</article>
<article className={"histo-panel"} role={"tabpanel"} id={"histo-panel-5"} aria-labelledby={"histo-tab-5"} inert>
<div>
<h3><bdi>06</bdi> متابولیک و لیپید</h3>
<h4>رنگ‌آمیزی‌های بافت‌شناسی تخصصی متابولیک و لیپید</h4>
<p>بررسی وضعیت متابولیک بافت، تجمع لیپید و گلیکوژن و شاخص‌های فعالیت میتوکندری.</p>
<ul>
<li><strong>PAS</strong>  تشخیص تجمع گلیکوژن و کربوهیدرات‌ها</li>
<li><strong>Oil Red O</strong>  مشاهدهٔ ذخایر لیپید خنثی</li>
<li><strong>Sudan Black B</strong>  شناسایی اجزای غنی از لیپید</li>
<li><strong>Nile Red</strong>  تشخیص قطره‌های چربی</li>
<li><strong>SDH</strong>  بررسی فعالیت آنزیم‌های میتوکندری</li>
<li><strong>PTAH</strong>  مشاهدهٔ فیبرهای عضلانی</li>
<li><strong>سیتوکروم اکسیداز</strong>  بررسی عملکرد میتوکندری</li>
<li><strong>Best’s Carmine</strong>  نمایش توزیع گلیکوژن</li>
</ul></div>
<div className={"histo-photo"} role={"img"} aria-label={"متابولیک و لیپید"} style={{"backgroundImage": "url(/home/v9/8392f1b8ee82.webp)", "backgroundSize": "290.44117647058823% 212.12121212121212%", "backgroundPosition": "14.18918918918919% 41.27764127764128%"} as CSSProperties}></div>
</article>
<article className={"histo-panel"} role={"tabpanel"} id={"histo-panel-6"} aria-labelledby={"histo-tab-6"} inert>
<div>
<h3><bdi>07</bdi> مینرالیزاسیون و کلسیفیکاسیون</h3>
<h4>رنگ‌آمیزی‌های بافت‌شناسی تخصصی معدنی‌شدن و آهکی‌شدن</h4>
<p>بررسی رسوب کلسیم، ماتریکس استخوان و تجمع مواد معدنی در بافت برای ارزیابی معدنی‌شدن.</p>
<ul>
<li><strong>Von Kossa</strong>  تشخیص رسوبات معدنی و بافت آهکی‌شده</li>
<li><strong>Alizarin Red</strong>  مشاهده تجمع کلسیم</li>
<li><strong>Safranin O</strong>  ارزیابی ماتریکس غضروف</li>
<li><strong>Holmes Silver</strong>  نمایش ساختارهای فیبری ظریف</li>
<li><strong>Timm’s Staining</strong>  مکان‌یابی یون‌های فلزی</li>
<li><strong>Rhodanine</strong>  تشخیص رسوبات مرتبط با مس</li>
<li><strong>Prussian Blue</strong>  شناسایی تجمع آهن</li>
</ul></div>
<div className={"histo-photo"} role={"img"} aria-label={"مینرالیزاسیون و کلسیفیکاسیون"} style={{"backgroundImage": "url(/home/v9/764f2b87685b.webp)", "backgroundSize": "286.58088235294116% 198.62258953168043%", "backgroundPosition": "14.975369458128078% 39.944134078212294%"} as CSSProperties}></div>
</article>
<article className={"histo-panel"} role={"tabpanel"} id={"histo-panel-7"} aria-labelledby={"histo-tab-7"} inert>
<div>
<h3><bdi>08</bdi> الاستیک و عروقی</h3>
<h4>رنگ‌آمیزی‌های بافت‌شناسی تخصصی فیبر الاستیک و بافت همبند</h4>
<p>بررسی فیبرهای الاستیک، معماری عروق و تغییرات بافت همبند در ارزیابی پاتولوژی عروقی.</p>
<ul>
<li><strong>EVG</strong>  مشاهده فیبرهای الاستیک دیوارهٔ عروق</li>
<li><strong>VVG</strong>  تشخیص فیبرهای الاستیک با کنتراست بالا</li>
<li><strong>Orcein</strong>  نمایش فیبرهای الاستیک و اجزای عروق</li>
<li><strong>وایگرت</strong>  مشاهده معماری بافت الاستیک</li>
<li><strong>Aldehyde Fuchsin</strong>  شناسایی فیبرهای الاستیک و بافت همبند</li>
<li><strong>Miller’s Elastic</strong>  تفکیک فیبرهای الاستیک</li>
<li><strong>Hart’s Elastic</strong>  ارزیابی توزیع فیبرها و یکپارچگی عروق</li>
</ul></div>
<div className={"histo-photo"} role={"img"} aria-label={"الاستیک و عروقی"} style={{"backgroundImage": "url(/home/v9/8fbb4c1d2374.webp)", "backgroundSize": "285.4779411764706% 200.55096418732782%", "backgroundPosition": "15.659068384539149% 41.0958904109589%"} as CSSProperties}></div>
</article>
<article className={"histo-panel"} role={"tabpanel"} id={"histo-panel-8"} aria-labelledby={"histo-tab-8"} inert>
<div>
<h3><bdi>09</bdi> التهاب و ایمنی</h3>
<h4>رنگ‌آمیزی‌های بافت‌شناسی التهاب و پاسخ ایمنی</h4>
<p>رنگ‌آمیزی التهاب و پاسخ ایمنی، شواهد حیاتی در سطح بافت را برای شناسایی فعالیت التهابی، نفوذ سلول‌های ایمنی (Infiltration) و رسوبات پاتولوژیک ارائه می‌دهد. این رنگ‌آمیزی‌ها برای مستندسازی شرایط التهابی، تغییرات بافتی ناشی از سیستم ایمنی و رسوب آمیلوئید ضروری بوده و به‌عنوان مرجعی بنیادی برای ارزیابی پیش‌بالینی، تفسیر پاتولوژیک و ارزیابی بافتی در سطح استانداردهای تنظیم‌گری استفاده می‌شوند.</p>
<ul>
<li><strong>Congo Red</strong>  تشخیص رسوب آمیلوئید</li>
<li><strong>Thioflavin S</strong>  نمایش تجمع آمیلوئید</li>
<li><strong>Prussian Blue</strong>  نمایش آهن و هموسیدرین</li>
<li><strong>Rhodanine</strong>  تشخیص رسوب مس</li>
<li><strong>Fontana–Masson</strong>  نمایش ملانین</li>
<li><strong>Ziehl–Neelsen</strong>  شناسایی باکتری‌های اسیدفست</li>
<li><strong>Giemsa</strong>  بررسی سلول‌های ایمنی و التهابی</li>
</ul></div>
<div className={"histo-photo"} role={"img"} aria-label={"التهاب و ایمنی"} style={{"backgroundImage": "url(/home/v9/fd22e5efa189.webp)", "backgroundSize": "274.2251223491028% 159.0686274509804%", "backgroundPosition": "12.92134831460674% 37.75933609958506%"} as CSSProperties}></div>
</article>
<article className={"histo-panel"} role={"tabpanel"} id={"histo-panel-9"} aria-labelledby={"histo-tab-9"} inert>
<div>
<h3><bdi>10</bdi> عملکرد سلولی</h3>
<h4>رنگ‌آمیزی‌های بافت‌شناسی عملکرد حیاتی و تمایز سلولی</h4>
<p>رنگ‌آمیزی‌های عملکرد حیاتی و تمایز سلولی، شواهد عملکردی قطعی را در سطح بافت و سلول فراهم می‌کنند و امکان ارزیابی زنده‌مانی سلولی، فعالیت آنزیمی، وضعیت متابولیک و وضعیت تمایز را فراهم می‌سازند. این رنگ‌آمیزی‌ها برای مستندسازی یکپارچگی عملکردی، تمایز رده‌ای اختصاصی و شایستگی متابولیک ضروری هستند و مرجعی حیاتی برای ارزیابی پیش‌بالینی، مطالعات مکانیسمی و ارزیابی بافتی در سطح استانداردهای تنظیم‌گری تشکیل می‌دهند.</p>
<ul>
<li><strong>Trypan Blue</strong>  بررسی زنده‌مانی سلول</li>
<li><strong>TRAP</strong>  شناسایی استئوکلاست‌های فعال</li>
<li><strong>ATPase</strong>  تفکیک انواع فیبر عضلانی</li>
<li><strong>Gomori</strong>  نمایش گرانول‌های ترشحی</li>
<li><strong>PAS</strong>  نمایش گلیکوژن و ترکیبات قندی</li>
<li><strong>SDH</strong>  ارزیابی فعالیت آنزیمی میتوکندری</li>
<li><strong>Oil Red O</strong>  نمایش چربی‌های داخل سلول</li>
</ul></div>
<div className={"histo-photo"} role={"img"} aria-label={"عملکرد سلولی"} style={{"backgroundImage": "url(/home/v9/332ea5d385d9.webp)", "backgroundSize": "275.1914241960184% 167.35632183908046%", "backgroundPosition": "12.5% 39.59044368600683%"} as CSSProperties}></div>
</article>
<article className={"histo-panel"} role={"tabpanel"} id={"histo-panel-10"} aria-labelledby={"histo-tab-10"} inert>
<div>
<h3><bdi>11</bdi> تشخیص میکروبی</h3>
<h4>رنگ‌آمیزی‌های بافت‌شناسی تخصصی میکروبیولوژی</h4>
<p>رنگ‌آمیزی‌های بافت‌شناسی میکروبیولوژیک، شواهد قطعی در سطح بافت را برای تشخیص و مکان‌یابی عوامل بیماری‌زا فراهم می‌کنند و امکان شناسایی مطمئن ارگانیسم‌های باکتریایی، قارچی و مایکوباکتریایی را در مقاطع بافتی میسر می‌سازند. این رنگ‌آمیزی‌ها برای تأیید درگیری عفونی، ارزیابی بار میکروبی و پشتیبانی از تفسیر پاتولوژیک در مطالعات پیش‌بالینی، بررسی‌های بالینی و مستندسازی بافتی در سطح استانداردهای تنظیم‌گری ضروری هستند.</p>
<ul>
<li><strong>Gram</strong>  تفکیک باکتری‌های گرم‌مثبت و گرم‌منفی</li>
<li><strong>Ziehl–Neelsen</strong>  شناسایی مایکوباکتری‌های اسیدفست</li>
<li><strong>GMS</strong>  نمایش قارچ‌ها در بافت</li>
<li><strong>Giemsa</strong>  شناسایی برخی میکروب‌ها و انگل‌ها</li>
<li><strong>PAS</strong>  نمایش دیوارهٔ سلولی قارچ</li>
<li><strong>Calcofluor White</strong>  نمایش فلورسانس ساختارهای قارچی</li>
<li><strong>Auramine–Rhodamine</strong>  شناسایی فلورسانس مایکوباکتری‌ها</li>
</ul></div>
<div className={"histo-photo"} role={"img"} aria-label={"تشخیص میکروبی"} style={{"backgroundImage": "url(/home/v9/05a0d8d098ae.webp)", "backgroundSize": "275.1914241960184% 164.13793103448276%", "backgroundPosition": "13.111888111888112% 37.634408602150536%"} as CSSProperties}></div>
</article>
<article className={"histo-panel"} role={"tabpanel"} id={"histo-panel-11"} aria-labelledby={"histo-tab-11"} inert>
<div>
<h3><bdi>12</bdi> آماده‌سازی نمونه</h3>
<h4>آماده‌سازی و پردازش نمونه‌های بافتی</h4>
<p>آماده‌سازی و پردازش بافت، پایه و اساس ساختاری و فنی را برای تمامی ارزیابی‌های هیستوپاتولوژیک ایجاد می‌کند. فیکساسیون (ثابت‌سازی)، پردازش، قالب‌گیری (Embedding) و برش‌گیری استاندارد برای حفظ معماری بافت، حفظ یکپارچگی سلولی و تضمین پایداری در تمامی روش‌های رنگ‌آمیزی و تحلیل بعدی ضروری هستند. این مرحله به‌عنوان پیش‌نیاز غیرقابل‌انکاری برای تفسیر دقیق میکروسکوپی، تحلیل کمی و مستندسازی بافتی در سطح استانداردهای تنظیم‌گری عمل می‌کند.</p>
<ul>
<li><strong>پردازش و قالب‌گیری</strong>  آماده‌سازی بافت برای برش</li>
<li><strong>دکلسیفیکاسیون</strong>  حذف کلسیم برای برش بافت</li>
<li><strong>Microtomy</strong>  برش بافت و انتقال به لام</li>
<li><strong>لام باردار</strong>  افزایش چسبندگی بافت به لام</li>
</ul></div>
<div className={"histo-photo"} role={"img"} aria-label={"آماده‌سازی نمونه"} style={{"backgroundImage": "url(/home/v9/6eaecd309fe6.webp)", "backgroundSize": "276.1102603369066% 157.4712643678161%", "backgroundPosition": "13.391304347826088% 40.4%"} as CSSProperties}></div>
</article>
<article className={"histo-panel"} role={"tabpanel"} id={"histo-panel-12"} aria-labelledby={"histo-tab-12"} inert>
<div>
<h3><bdi>13</bdi> تصویربرداری و تحلیل</h3>
<h4>سیستم‌های تصویربرداری و پلتفرم‌های تحلیل کمی</h4>
<p>پلتفرم‌های تصویربرداری و تحلیل، مقاطع بافتی را به داده‌های عینی، قابل تفسیر و قابل اندازه‌گیری تبدیل می‌کنند. سیستم‌های میکروسکوپی پیشرفته همراه با نرم‌افزارهای تحلیلی، امکان تصویربرداری باکیفیت بالا، استخراج دقیق ویژگی‌ها و تولید خروجی‌های عددی مورد نیاز برای تفسیر، مقایسه و گزارش‌دهی رسمی در پژوهش‌ها و مطالعات پیش‌بالینی را فراهم می‌سازند.</p>
<ul>
<li><strong>میکروسکوپی نوری</strong>  تصویربرداری از ساختار بافت</li>
<li><strong>میکروسکوپی فلورسانس</strong>  تصویربرداری چندکاناله از نشانگرها</li>
<li><strong>پردازش و ادغام تصاویر</strong>  آماده‌سازی و ترکیب تصاویر</li>
<li><strong>ImageJ</strong>  اندازه‌گیری ویژگی‌های سلول و بافت</li>
<li><strong>Prism</strong>  تحلیل داده‌ها و ترسیم نمودار</li>
</ul></div>
<div className={"histo-photo"} role={"img"} aria-label={"تصویربرداری و تحلیل"} style={{"backgroundImage": "url(/home/v9/bce8ffdbeb82.webp)", "backgroundSize": "275.8039816232772% 155.17241379310346%", "backgroundPosition": "13.588850174216027% 37.083333333333336%"} as CSSProperties}></div>
</article></div>
<button className={"histo-arrow histo-prev"} type={"button"} aria-label={"نمای قبلی"}>→</button>
<button className={"histo-arrow histo-next"} type={"button"} aria-label={"نمای بعدی"}>←</button></div>
<p className={"histo-position"} aria-live={"polite"}>۱ از ۱۳</p>
<a className={"histo-cta"} href={"https://synaptome.ir/tissue-data-sheet-for-sample-submission-form/"} target={"_blank"} rel={"noopener noreferrer"}>ثبت درخواست <span aria-hidden={"true"}>←</span>
</a>
</section>
 </HomeV9Interactions>;
}
