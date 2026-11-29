<div class="preview-body"><main>
<header class="masthead"><h1>تیکت و پشتیبانی پژوهشگران</h1><div class="brand"><img alt="نشان SYNAPSE" src="<?= esc_url(plugins_url('assets/synapse.webp', SSR_MAIN_FILE)) ?>"></div></header>
<div class="shell">
<ol class="steps" aria-label="مراحل ثبت درخواست">
<li aria-current="step"><span>۱</span>انتخاب دسته</li><li><span>۲</span>انتخاب موضوع</li><li><span>۳</span>تکمیل اطلاعات</li><li><span>۴</span>کد رهگیری</li>
</ol>
<div class="work" id="work"><p class="connection" id="connection" role="status">در حال دریافت دسته‌بندی از SYNAPSE…</p>
<p class="tip">یکی از گزینه‌های <strong>امور سفارش و پیگیری</strong> یا <strong>مرکز مشاوره تخصصی</strong> را انتخاب کنید تا موضوعات مربوط به آن نمایش داده شود.</p>
<div class="layout">
<aside class="panel sidebar" aria-label="دسته‌های درخواست">
<section aria-labelledby="orders-title"><h2 class="sidebar-title" id="orders-title">امور سفارش و پیگیری</h2><div id="orders" class="stack"></div></section>
<section class="consult" aria-labelledby="consult-title"><h2 id="consult-title">مرکز مشاوره تخصصی</h2><div id="consult" class="stack"></div></section>
</aside>
<div class="center">
<section class="panel" id="topics" hidden>
<div class="topic-head"><h2 id="topics-title" tabindex="-1">انتخاب موضوع</h2><button class="action" type="button" id="change-cat">بازگشت به دسته‌ها</button></div>
<p class="tip topic-tip">نزدیک‌ترین موضوع به درخواستتان را انتخاب کنید. اگر موضوع مناسب را پیدا نکردید، «سایر موارد» را بزنید.</p>
<h3 id="cat-name"></h3><div class="subjects" id="subject-list"></div>
</section>
<section class="panel" id="details">
<h2 id="details-title" tabindex="-1">تکمیل اطلاعات</h2>
<p id="locked">این بخش پس از انتخاب دسته و موضوع فعال می‌شود.</p>
<p id="summary" hidden></p>
<form id="ticket">
<fieldset id="fields" disabled><div class="fields">
<label class="full" id="other-field" hidden>موضوع درخواست *<input class="control" id="other-title" maxlength="160"></label>
<label>نام و نام خانوادگی <em>*</em><span class="input-wrap"><i aria-hidden="true"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.3"/><path d="M4.5 21v-2a5 5 0 0 1 5-5h5a5 5 0 0 1 5 5v2z"/></svg></i><input class="control" id="full-name" name="fullName" required autocomplete="name" maxlength="180" placeholder="نام و نام خانوادگی خود را به فارسی وارد کنید" aria-describedby="full-name-error"></span><small id="full-name-error" class="field-error"></small></label>
<label>شماره موبایل <em>*</em><span class="input-wrap"><i aria-hidden="true"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="3" width="12" height="18" rx="2"/><path d="M10 17h4"/></svg></i><input class="control" name="mobile" id="mobile" dir="ltr" type="tel" inputmode="tel" autocomplete="tel" required placeholder="۰۹۱۲۳۴۵۶۷۸۹" aria-describedby="mobile-error"></span><small id="mobile-error" class="field-error"></small></label>
<label>آدرس ایمیل <em>*</em><span class="input-wrap"><i aria-hidden="true"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg></i><input class="control" id="email" name="email" dir="ltr" type="email" autocomplete="email" required placeholder="example@example.com" aria-describedby="email-error"></span><small id="email-error" class="field-error"></small></label>
<label>شماره فاکتور (اختیاری)<span class="input-wrap"><i aria-hidden="true"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3h9l5 5v13H5zM13 3v6h6M8 13h8M8 17h8"/></svg></i><input class="control" name="reference" inputmode="numeric" placeholder="شماره فاکتور را وارد کنید"></span></label>
<div class="full request"><h3><label for="description">شرح درخواست</label></h3><textarea class="control" id="description" name="description" required aria-describedby="description-error description-limit" placeholder="توضیحات درخواست…"></textarea><div class="meta"><small id="description-limit">درخواست خود را در حداکثر ۵۰۰ کلمه بنویسید.</small><output id="words" aria-label="تعداد کلمات">۰ / ۵۰۰</output></div><small id="description-error" class="field-error"></small></div>
<input class="visually-hidden" type="file" id="files" multiple accept=".pdf,.doc,.docx,.png,.jpg,.jpeg" tabindex="-1" aria-label="افزودن پیوست" aria-describedby="formats error">
</div></fieldset>
<div id="challenge" class="challenge"></div><div class="foot"><button id="attach" type="button" class="action" disabled>افزودن پیوست (اختیاری) <span aria-hidden="true"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 13 7-7a3 3 0 0 1 4 4l-9 9a5 5 0 0 1-7-7l10-10"/></svg></span></button><div class="end-actions"><button type="button" class="action" id="back" hidden>بازگشت به موضوع‌ها</button><button type="submit" class="action primary" id="submit" disabled>ثبت و دریافت کد رهگیری</button></div></div>
<p id="formats" class="help" hidden>PDF، Word (DOC و DOCX)، PNG و JPEG. حداکثر ۵ فایل، هر فایل تا ۸ مگابایت.</p><p id="file-label" class="help" aria-live="polite"></p><p id="error" aria-live="polite"></p>
</form></section>
</div></div></div>
<div class="work" id="receipt" hidden><section class="panel receipt">
<div class="success-band"><span aria-hidden="true">✓</span><p id="receipt-title" tabindex="-1">درخواست شما با موفقیت ثبت شد. کارشناسان پژوهشکده پس از بررسی، در کوتاه‌ترین زمان ممکن از طریق اطلاعات ثبت‌شده با شما ارتباط خواهند گرفت.</p></div>
<div class="receipt-info"><div><span class="help">کد رهگیری</span><br><output class="code" id="code" dir="ltr" aria-label="کد رهگیری"></output></div><div><p id="receipt-subject"></p><p id="receipt-files"></p></div><button type="button" id="restart" class="action primary">ثبت درخواست دیگر</button></div>
<p class="status" id="upload-status" role="status"></p><button class="action" id="retry-files" type="button" hidden>ارسال دوباره پیوست‌های باقی‌مانده</button></section></div>
</div></main>
</div>
