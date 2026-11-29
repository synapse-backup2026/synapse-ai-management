(() => {
  const ready = new Promise((resolve, reject) => {
    if (window.turnstile) return resolve();
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.onload = () => window.turnstile ? resolve() : reject();
    script.onerror = reject;
    document.head.append(script);
  });
  for (const host of document.querySelectorAll("[data-synapse-support]")) {
    if (host.shadowRoot) continue;
    const template = host.querySelector("template");
    const root = host.attachShadow({mode:"open"});
    root.append(template.content.cloneNode(true));

const byId = (id) => root.getElementById(id);
const form = byId("ticket");
const files = byId("files");
const mobile = byId("mobile");
const prefixes = ["900","901","902","903","904","905","91","920","921","922","923","93","990","991","992","993","994","99510","99550","996","9981","9982","99830","99831","99832","99888","99900","99901","99902","99903","9991","99921","99930","99931","99932","99933","99934","9995","99969","99977","9998","9999"];
const description = byId("description");
const numberFormat = new Intl.NumberFormat("fa-IR");
const persianName = new RegExp("^[آ-غف-یپچژگکۀ]+(?:[ \u200c'’-][آ-غف-یپچژگکۀ]+)*$", "u");
let currentStep = 1;
let token = "";
let widget = null;
let busy = false;
let attempt = null;
let receipt = null;
let pending = [];
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
let activeCategory = null;
let activeSubject = "";
let choiceButton = null;

function moveTo(element) {
  element.focus({preventScroll:true});
  element.scrollIntoView({block:"nearest"});
}

function setStep(number) {
  currentStep = number;
  root.querySelectorAll(".steps li").forEach((item, index) => {
    item.classList.toggle("done", index + 1 < number);
    if (index + 1 === number) item.setAttribute("aria-current", "step");
    else item.removeAttribute("aria-current");
  });
  byId("fields").disabled = number !== 3;
  byId("submit").disabled = number !== 3;
  byId("back").hidden = number !== 3;
  byId("locked").hidden = number === 3;
  byId("summary").hidden = number !== 3;
  byId("topics").hidden = number !== 2;
  byId("attach").disabled = number !== 3;
  byId("formats").hidden = true;
  root.getElementById("locked").hidden = number >= 3;
  root.getElementById("summary").hidden = number < 3;
  root.getElementById("work").querySelectorAll(".sidebar button").forEach(button => button.disabled = number === 4);
  byId("receipt").hidden = number !== 4;
  byId("work").hidden = number === 4;
  if (number === 3) showChallenge();
  updateForm();
}

function showChallenge() {
  if (widget !== null || !window.turnstile) return;
  widget = window.turnstile.render(byId("challenge"), {
    sitekey: host.dataset.siteKey,
    action: "support_ticket",
    callback: value => { token = value; updateForm(); },
    "expired-callback": () => { token = ""; updateForm(); },
    "error-callback": () => { token = ""; updateForm(); }
  });
}

function card(label, handler) {
  const element = document.createElement("button");
  element.className = "card";
  element.type = "button";
  element.textContent = label;
  element.addEventListener("click", handler);
  return element;
}

function selectTopic(label) {
  if (activeSubject !== label) byId("other-title").value = "";
  activeSubject = label;
  const other = /^سایر (موارد|درخواست‌ها)$/.test(label);
  byId("other-field").hidden = !other;
  byId("other-title").required = other;
  byId("summary").textContent = activeCategory.title + " / " + label;
  setStep(3);
  moveTo(byId("details-title"));
}

function selectCategory(category, button) {
  const title = category.title;
  if (activeCategory?.id !== category.id) {
    activeSubject = "";
    byId("other-title").value = "";
  }
  activeCategory = category;
  if (choiceButton) choiceButton.setAttribute("aria-pressed", "false");
  choiceButton = button;
  choiceButton.setAttribute("aria-pressed", "true");
  byId("cat-name").textContent = title;
  const choices = category.topics;
  byId("subject-list").replaceChildren(...choices.map((subject) => card(subject, () => selectTopic(subject))));
  setStep(2);
  moveTo(byId("topics-title"));
}

async function loadCatalog() {
  try {
    const response = await fetch(host.dataset.catalog, {cache:"no-store", credentials:"same-origin"});
    const data = await response.json();
    if (!response.ok || !Array.isArray(data.categories) || !data.categories.length) throw new Error();
    for (const category of data.categories) {
      const target = category.group === "services" ? "orders" : "consult";
      const button = card(category.title, () => selectCategory(category, button));
      button.setAttribute("aria-pressed", "false");
      byId(target).append(button);
    }
    byId("connection").hidden = true;
  } catch {
    byId("connection").textContent = "دریافت دسته‌بندی از SYNAPSE ممکن نشد. صفحه را دوباره باز کنید.";
  }
}
byId("change-cat").addEventListener("click", () => {
  setStep(1);
  moveTo(choiceButton);
});
byId("back").addEventListener("click", () => {
  setStep(2);
  moveTo(byId("topics-title"));
});

function normalizeMobile(value) {
  return value.replace(/[۰-۹٠-٩]/g, (digit) => "۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩".indexOf(digit) % 10).replace(/[\s()-]/g, "");
}
function validMobile(value) {
  const national = normalizeMobile(value).replace(/^(?:0(?!0)|\+98|0098)/, "");
  return /^(?:0(?!0)|\+98|0098)/.test(normalizeMobile(value)) &&
    /^9[0-9]{9}$/.test(national) && prefixes.some(prefix => national.startsWith(prefix));
}
const validatedFields = [
  [byId("full-name"), value => persianName.test(value) && /\s/u.test(value), "نام و نام خانوادگی را با حروف فارسی وارد کنید."],
  [mobile, validMobile, "شمارهٔ موبایل با پیش‌شمارهٔ معتبر ایران وارد کنید."],
  [byId("email"), value => /^[^\s@]+@[^\s@]+\.[^\s@.]+$/.test(value), "ایمیل را به‌صورت name@example.com وارد کنید."],
  [description, value => wordCount(value) > 0 && wordCount(value) <= 500, "توضیحات را در ۱ تا ۵۰۰ کلمه بنویسید."]
];
function wordCount(value) {
  return value.match(/[\p{L}\p{N}]+(?:[‌'’.-][\p{L}\p{N}]+)*/gu)?.length || 0;
}
function updateForm() {
  byId("words").textContent = numberFormat.format(wordCount(description.value)) + " / ۵۰۰";
  const validFields = validatedFields.map(([input, validate, message]) => {
    const valid = validate(input.value.trim());
    const showError = !valid && input.dataset.touched === "true";
    input.setCustomValidity(valid ? "" : message);
    input.setAttribute("aria-invalid", String(showError));
    byId(input.id + "-error").textContent = showError ? message : "";
    return valid;
  }).every(Boolean);
  const custom = byId("other-title");
  const validSubject = !custom.required || Boolean(custom.value.trim());
  custom.setCustomValidity(validSubject ? "" : "موضوع درخواست را وارد کنید.");
  byId("submit").disabled = busy || !token || currentStep !== 3 || !validFields || !validSubject || !files.validity.valid;
}
form.addEventListener("input", updateForm);
for (const [input] of validatedFields) {
  input.addEventListener("blur", () => {
    input.dataset.touched = "true";
    updateForm();
  });
}
byId("attach").addEventListener("click", () => {
  byId("formats").hidden = false;
  files.click();
});
files.addEventListener("change", () => {
  const selection = [...files.files];
  let message = "";
  if (selection.length > 5) message = "حداکثر ۵ فایل انتخاب کنید.";
  else if (selection.some((file) => !/\.(pdf|docx?|png|jpe?g)$/i.test(file.name) || file.size === 0 || file.size > 8 * 1024 * 1024)) {
    message = "فرمت و اندازهٔ فایل‌ها را بررسی کنید.";
  }
  byId("file-label").textContent = selection.map(file => file.name).join("، ");
  files.setCustomValidity(message);
  byId("error").textContent = message;
  updateForm();
});
async function request(url, body, json = false) {
  const response = await fetch(url, {
    method: "POST", credentials: "same-origin", cache: "no-store",
    headers: json ? {"Content-Type":"application/json"} : undefined,
    body: json ? JSON.stringify(body) : body
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.ok !== true) {
    const error = new Error(result.error || result.message || "ارتباط با SYNAPSE برقرار نشد.");
    error.status = response.status;
    throw error;
  }
  return result;
}

function setBusy(value) {
  busy = value;
  byId("fields").disabled = value || currentStep !== 3;
  byId("attach").disabled = value || currentStep !== 3;
  byId("back").disabled = value;
  byId("restart").disabled = value;
  byId("retry-files").disabled = value;
  root.querySelectorAll(".sidebar button").forEach(button => button.disabled = value || currentStep === 4);
  updateForm();
}

async function uploadPending() {
  byId("upload-status").textContent = "";
  byId("retry-files").hidden = true;
  while (pending.length) {
    const {file, key} = pending[0];
    const body = new FormData();
    body.set("ticket_id", receipt.id);
    body.set("upload_key", key);
    body.set("file", file);
    try {
      await request(host.dataset.files, body);
      pending.shift();
    } catch (error) {
      byId("upload-status").textContent = "تیکت ثبت شد. ارسال «" + file.name + "» تکمیل نشد. " + error.message;
      byId("retry-files").hidden = false;
      return;
    }
  }
  byId("receipt-files").textContent = receipt.count
    ? numberFormat.format(receipt.count) + " پیوست برای بررسی ذخیره شد."
    : "پیوستی انتخاب نشده است.";
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  updateForm();
  if (busy || !form.reportValidity() || byId("submit").disabled) return;
  const selected = Array.from(files.files);
  const extra = byId("other-title").required ? byId("other-title").value.trim() : "";
  const values = {
    group: activeCategory.group, category: activeCategory.id, topic: activeSubject,
    clientName: byId("full-name").value.trim(), phone: normalizeMobile(mobile.value),
    email: byId("email").value.trim(), reference: form.elements.reference.value.trim(),
    organization: "", description: extra ? "موضوع درخواست: " + extra + "\n" + description.value.trim() : description.value.trim()
  };
  const signature = JSON.stringify(values);
  if (attempt && attempt.signature !== signature) {
    byId("error").textContent = "نتیجه ارسال قبلی نامشخص است. اطلاعات قبلی را برگردانید و همان درخواست را دوباره ارسال کنید.";
    return;
  }
  if (!attempt) attempt = {signature, key: crypto.randomUUID()};
  setBusy(true);
  byId("error").textContent = "";
  try {
    const result = await request(host.dataset.submit, {...values, requestKey:attempt.key, turnstileToken:token}, true);
    if (!uuid.test(result.id || "") || result.trackingCode !== result.id) throw new Error("پاسخ ثبت قابل تأیید نبود.");
    receipt = {id:result.id, count:selected.length};
    attempt = null;
    pending = selected.map(file => ({file,key:crypto.randomUUID()}));
    byId("receipt-subject").textContent = activeCategory.title + " / " + (extra || activeSubject);
    byId("code").textContent = result.trackingCode;
    byId("receipt-files").textContent = pending.length ? "در حال ارسال پیوست‌ها…" : "";
    setStep(4);
    moveTo(byId("receipt-title"));
    await uploadPending();
  } catch (error) {
    if ([400, 413].includes(error.status)) attempt = null;
    byId("error").textContent = error.message;
  } finally {
    token = "";
    if (widget !== null) window.turnstile.reset(widget);
    setBusy(false);
  }
});
byId("retry-files").addEventListener("click", async () => {
  if (busy || !receipt) return;
  setBusy(true);
  try { await uploadPending(); } finally { setBusy(false); }
});
byId("restart").addEventListener("click", () => {
  if (busy) return;
  receipt = null;
  pending = [];
  byId("upload-status").textContent = "";
  byId("retry-files").hidden = true;
  form.reset();
  for (const [input] of validatedFields) delete input.dataset.touched;
  byId("other-title").required = false;
  byId("other-field").hidden = true;
  files.setCustomValidity("");
  byId("error").textContent = "";
  byId("file-label").textContent = "";
  activeCategory = null;
  activeSubject = "";
  choiceButton.setAttribute("aria-pressed", "false");
  setStep(1);
  moveTo(byId("orders").querySelector("button"));
});
setStep(1);

  loadCatalog();
  ready.then(() => { if (currentStep === 3) showChallenge(); }).catch(() => {
    byId("error").textContent = "سرویس بررسی امنیتی بارگذاری نشد. صفحه را دوباره باز کنید.";
  });

  }
})();
