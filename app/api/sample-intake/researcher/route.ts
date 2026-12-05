import {caseSampleSheetScope} from '../../../../lib/case-sample-sheets';
import {dispatchCreate} from '../../../../lib/dispatch-engine';
import {digest} from '../../../../lib/staff-auth';
import {OWNER} from '../../../../lib/staff-policy';
import {researcherIdentity} from '../../../../lib/researcher-access';
import {limitedText} from '../../../../lib/integration-store';
import {motherProject} from '../../../../lib/laboratory-mother';
import {invoiceKey} from '../../../../lib/laboratory-case-policy';
import {workflowMember} from '../../../../lib/workflow-core';
import {memberResponsibility} from '../../../../lib/organizational-logins';
import { z } from "zod";
import { hasDataAccess } from "../../../../lib/auth-policy";
import { canDeleteData } from "../../../../lib/deletion-policy";
import { canCoordinate } from "../../../../lib/lab-execution-policy";
import { db, identity, json, mutationAllowed } from "../../../../lib/staff-server";

const text = z.string().max(4000);
const required = z.string().trim().min(1).max(250);
const choice = (min: number, max: number) => z.number().int().min(min).max(max);
const digits = (value: string) => value.replace(/[۰-۹٠-٩]/g, (d) =>
  String("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩".indexOf(d) % 10));
const numberText = (value: string) => digits(value).trim().replace("٫", ".");
const calendar = new Intl.DateTimeFormat("fa-IR-u-ca-persian-nu-latn", {
  year: "numeric", month: "numeric", day: "numeric", timeZone: "UTC",
});
function datePart(date: Date, part: Intl.DateTimeFormatPartTypes) {
  return Number(calendar.formatToParts(date).find((entry) => entry.type === part)?.value);
}

function validDate(year: string, month: string, day: string, expiry: boolean) {
  if (!/^\d{4}$/.test(year) || !/^(?:[1-9]|1[0-2])$/.test(month) || !/^[1-9]\d?$/.test(day)) return false;
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  if (y < 1200 || y > datePart(new Date(), "year") + (expiry ? 20 : 1)) return false;
  if (m < 7) return d <= 31;
  if (m < 12) return d <= 30;
  if (d <= 29) return true;
  if (d !== 30) return false;
  for (let march = 18; march <= 22; march++) {
    const date = new Date(Date.UTC(y + 622, 2, march));
    if (datePart(date, "year") === y && datePart(date, "month") === 12 && datePart(date, "day") === 30) return true;
  }
  return false;
}

function validQuantity(countInput: string, amountInput: string) {
  const count = numberText(countInput);
  const amount = numberText(amountInput);
  return /^\d+$/.test(count) && Number.isSafeInteger(Number(count)) && Number(count) > 0
    && /^\d+(?:\.\d+)?$/.test(amount) && Number(amount) > 0
    && Number.isFinite(Number(count) * Number(amount));
}

const material = z.object({
  kind: choice(0, 6), name: required, count: z.string().max(32), amount: z.string().max(80), unit: choice(0, 6),
}).refine((item) => validQuantity(item.count, item.amount));

const sample = z.object({
  type: choice(0, 10), name: text, species: choice(1, 6), originNotes: text, code: text,
  groups: z.array(z.string().max(250)).max(100), markerMode: choice(0, 3), markers: text,
  count: z.string().max(32), amount: z.string().max(80), unit: choice(0, 6),
  condition: choice(0, 4), container: text, year: z.string(), month: z.string(), day: z.string(),
  dateKind: z.enum(['', 'collection', 'expiry']).optional(),
  hour: z.string().regex(/^(?:|[01]\d|2[0-3])$/).optional(), minute: z.string().regex(/^(?:|[0-5]\d)$/).optional(),
  supplyMode: choice(1, 3), materials: z.array(material).max(100), materialsConfirmed: z.boolean().optional(),
  assays: z.array(choice(0, 6)).min(1).max(7), otherTechnique: text, notes: text,
}).refine((s) => {
  return (s.type !== 10 || !!s.name.trim()) && (s.species !== 6 || !!s.originNotes.trim())
    && s.groups.length > 0 && s.groups.every((group) => !!group.trim())
    && validQuantity(s.count, s.amount) && validDate(s.year, s.month, s.day, s.type === 8)
    && (!!s.hour === !!s.minute) && (!s.hour || s.type === 0)
    && (s.type === 8 ? s.dateKind === "expiry" : s.dateKind !== "expiry")
    && (s.supplyMode === 1 ? s.materials.length > 0 && s.materialsConfirmed === true : s.materials.length === 0)
    && (!s.assays.includes(6) || !!s.otherTechnique.trim());
}).transform((s) => ({
  ...s,
  name: s.type === 10 ? s.name.trim() : "",
  originNotes: s.species === 6 ? s.originNotes.trim() : "",
  assays: [...new Set(s.assays)],
}));

const sheet = z.object({
  name: required, org: text, mobile: z.string().max(40).refine((value) =>
    /^(?:09|\+989|00989)\d{9}$/.test(digits(value).replace(/[\s()-]/g, ""))),
  invoice: required, email: z.string().trim().max(250).email(),
  samples: z.array(sample).min(1).max(100), delivery: choice(0, 3), temp: choice(0, 3),
  transport: text, biosafety: text, confirmed: z.literal(true),
  viability: z.enum(["موضوعیت ندارد", "ضروری است", "نیازمند بررسی کارشناس"]),
  storage: z.enum(["طبق برگهٔ همراه نمونه", "شرایط اختصاصی", "نیازمند بررسی کارشناس"]),
  storageNotes: text,
  consumption: z.enum(["فقط بخشی از نمونه", "مصرف کامل مجاز است", "پس از هماهنگی"]),
  risk: z.enum(["نیازمند بررسی کارشناس", "فاقد خطر شناخته‌شده", "نامشخص"]),
  remainder: z.enum(["درخواست بازگرداندن نمونه", "درخواست دریافت محصولات", "درخواست دریافت نمونه و محصولات", "هماهنگی با کارشناس", "امحا پس از مهلت"]),
  policyAccepted: z.tuple([z.literal(true), z.literal(true), z.literal(true)]),
}).refine((entry) => entry.storage !== "شرایط اختصاصی" || !!entry.storageNotes.trim());
const warehouse = "انبار نمونه‌های پژوهشی";
const revision = z.number().int().positive();
const id = z.string().uuid();
const payload = z.discriminatedUnion("action", [
  z.object({ action: z.literal("save"), id, revision: z.number().int().nonnegative(), sheet }),
  z.object({ action: z.literal("destination"), id, revision, destination: z.string().max(320) }),
  z.object({ action: z.literal("delete"), id, revision }),
]);

type RecordRow = {
  id: string; sheet: string; destination: string; assigned_to: string; assigned_lab_id: string;
  revision: number; updated_at: string; created_by?:string;
};
const fields = "id, sheet, destination, assigned_to, assigned_lab_id, revision, updated_at, created_by";
const publicRecord = (row: RecordRow, hideContact = false) => {
  const sheet = JSON.parse(row.sheet);
  if (hideContact) Object.assign(sheet, { email: "", mobile: "", org: "" });
  delete sheet.acceptanceSignedBy;
  const destination = row.destination === "انبار" ? warehouse : row.destination;
  return {
    id: row.id, sheet, destination,
    destinationKey: row.assigned_lab_id ? `lab:${row.assigned_lab_id}`
      : row.assigned_to ? `staff:${row.assigned_to}` : destination === warehouse ? "warehouse" : "",
    revision: row.revision, updatedAt: row.updated_at, registeredAt:sheet.registeredAt||sheet.acceptanceSignedAt||'', submittedByResearcher:row.created_by?.startsWith('researcher:')||false,
  };
};

async function access() {
  const user = await identity();
  if (!user) return null;
  const isOwner = canDeleteData(user);
  const all = !user.laboratory && (isOwner || canCoordinate(user) || hasDataAccess(user, "research_supervision"));
  return {
    user, isOwner, all, canCreate: all || (!user.laboratory && hasDataAccess(user, "sample_intake")),
  };
}
const forbidden = () => json({ error: "دسترسی به این عملیات مجاز نیست." }, 403);
const indexedStaff = "SELECT m.email AS id, m.name, a.username FROM staff_members m JOIN staff_accounts a ON a.member_id=m.email WHERE m.active=1 AND NOT EXISTS (SELECT 1 FROM laboratory_members l WHERE l.member_id=m.email)";
const activeLabs = "SELECT id, name FROM laboratories WHERE status='active'";
type Target = { id: string; name: string; username?: string };

async function sampleStaffLabel(staff: Target): Promise<string | undefined> {
  const label = memberResponsibility(staff);
  if (!label) return;
  const member = await workflowMember(staff.id);
  if (!member || member.laboratory) return;
  if (canCoordinate(member) || ['sample_intake', 'research_supervision', 'results_ops'].some(permission => hasDataAccess(member, permission))) return label;
}

async function resolveDestination(value: string) {
  if (!value) return { label: "", person: "", lab: "" };
  if (value === "warehouse" || value === "انبار") return { label: warehouse, person: "", lab: "" };
  if (value.startsWith("lab:")) {
    const lab = await db().prepare(activeLabs + " AND id=?").bind(value.slice(4)).first<Target>();
    if (lab) return { label: lab.name, person: "", lab: lab.id };
  }
  if (value.startsWith("staff:")) {
    const staff = await db().prepare(indexedStaff + " AND m.email=?").bind(value.slice(6)).first<Target>();
    const label = staff && await sampleStaffLabel(staff);
    if (staff && label) return { label, person: staff.id, lab: "" };
  }
  return null;
}

const projectCondition = "(?='' OR COALESCE(json_extract(sheet,'$.projectId'),'')=?)";
async function caseContext(user: any, request: Request) {
  const projectId = new URL(request.url).searchParams.get("project") || "";
  if (!projectId) return {projectId, contact: null, readonly: false};
  const project = await motherProject(user, projectId);
  const m = project.details.mother;
  return {
    projectId, readonly: !!m.archived || project.status === "done",
    contact: user.laboratory ? null : {
      name: String(m.customer?.name || ""), mobile: String(m.customer?.phone || ""),
      email: String(m.customer?.email || ""), org: String(m.customer?.organization || ""),
      invoice: String(m.invoice_number || ""),
    },
  };
}

async function researcherSheets(request:Request,save=false){
  const user=await researcherIdentity();
  if(!user)return forbidden();
  const owner='researcher:'+user.id;
  const contact={name:[user.first_name,user.last_name].join(' '),email:user.email,...(user.phone_verified?{mobile:user.phone}:{})};
  const store=db();
  if(save){
    const value=payload.safeParse(JSON.parse(await limitedText(request,1000000)));
    if(!value.success||value.data.action!=='save'||value.data.revision!==0)return json({error:'اطلاعات برگه معتبر نیست یا برگه قبلاً ثبت شده است.'},400);
    const updatedAt=new Date().toISOString();
    const {id,sheet}=value.data;
    const signedSheet=JSON.stringify({...sheet,...contact,registeredAt:updatedAt,acceptanceVersion:1,acceptanceSignedAt:updatedAt,acceptanceSignedBy:user.email});
    const topic='تحویل نمونه یا مواد پروژه';
    const title='برگهٔ تحویل نمونه · '+sheet.invoice;
    await dispatchCreate({email:OWNER,manager:true,name:'پذیرش پژوهشگران'},{
      sourceKey:'researcher-sample:'+user.id+':'+id,noContentMatch:true,partyKind:'customer',direction:'inbound',channel:'website',
      title,subtype:topic,unifiedCategory:'service_orders',unifiedTopic:topic,clientName:contact.name,email:contact.email,
      phone:contact.mobile||sheet.mobile,reference:sheet.invoice,
      sourceBody:'شماره فاکتور: '+sheet.invoice+'\nتعداد ردیف نمونه: '+sheet.samples.length+'\nشناسه برگه: '+id,
    },true,'',{
      labels:{researcher_account_id:user.id,researcher_sample_sheet_id:id},
      fingerprint:await digest(JSON.stringify({account:user.id,sheet})),
      onCreate:assignee=>store.prepare("INSERT INTO researcher_sample_sheets (id,created_by,sheet,updated_at,destination,assigned_to) VALUES (?,?,?,?,?,?)")
        .bind(id,owner,signedSheet,updatedAt,warehouse,assignee),
    });
    const row=await store.prepare(`SELECT ${fields} FROM researcher_sample_sheets WHERE id=? AND created_by=? AND deleted_at IS NULL`).bind(value.data.id,owner).first<RecordRow>();
    return row?json({ok:true,record:{...publicRecord(row),destination:'',destinationKey:''}}):json({error:'ثبت برگه انجام نشد.'},409);
  }
  const rows=await store.prepare(`SELECT ${fields} FROM researcher_sample_sheets WHERE created_by=? AND deleted_at IS NULL ORDER BY updated_at DESC`).bind(owner).all<RecordRow>();
  return json({records:rows.results.map(row=>({...publicRecord(row),destination:'',destinationKey:''})),contact,canCreate:true,canEdit:false,canRefer:false,destinations:[]});
}

export async function GET(request: Request) {
  try {
    if(new URL(request.url).searchParams.get("researcher")==="1")return await researcherSheets(request);
    const accessInfo = await access();
    if (!accessInfo) return forbidden();
    const { user, isOwner, all, canCreate } = accessInfo;
    const {projectId, contact, readonly} = await caseContext(user, request);
    const mode = new URL(request.url).searchParams.get("mode");
    const researcherSubmissions = mode === "researcher-submissions";
    if (researcherSubmissions && !canCreate) return forbidden();
    const referralsOnly = mode === "referrals" || !canCreate;
    const submittedByResearcher = researcherSubmissions ? " AND substr(created_by,1,11)='researcher:'" : "";
    const store = db();
    const readScope=projectId?caseSampleSheetScope:projectCondition;
    const projectScopeArgs=projectId?[projectId,projectId,projectId]:['',''];
    const rows = user.laboratory
      ? await store.prepare(`SELECT ${fields} FROM researcher_sample_sheets WHERE deleted_at IS NULL AND assigned_lab_id=? AND ${readScope}`).bind(user.laboratoryId,...projectScopeArgs).all<RecordRow>()
      : await store.prepare(`SELECT ${fields} FROM researcher_sample_sheets WHERE deleted_at IS NULL AND ${readScope}${submittedByResearcher} AND
          (?=1 OR (assigned_to<>'' AND assigned_to=?) OR
           (?=1 AND destination IN (?, 'انبار')) OR
           (?=0 AND (created_by=? OR ?=1)))`)
        .bind(...projectScopeArgs,projectId&&canCreate&&!referralsOnly?1:0,user.email,all?1:0,warehouse,referralsOnly?1:0,user.email,all?1:0).all<RecordRow>();
    const [labs, staff] = all && !referralsOnly
      ? await Promise.all([store.prepare(activeLabs + " ORDER BY name").all<Target>(),
        store.prepare(indexedStaff + " ORDER BY m.name").all<Target>()])
      : [{ results: [] }, { results: [] }];
    const staffDestinations = await Promise.all(staff.results.map(async member => {
      const label = await sampleStaffLabel(member);
      return label ? { group: "مسئولان", key: `staff:${member.id}`, name: label } : null;
    }));
    return json({
      records: rows.results.map((row) => publicRecord(row, !!user.laboratory)),
      contact, canCreate: canCreate && !referralsOnly && !readonly && !researcherSubmissions, canEdit: isOwner && !referralsOnly && !readonly && !researcherSubmissions,
      canRefer: all && !referralsOnly && !readonly,
      destinations: [
        { group: "انبار", key: "warehouse", name: warehouse },
        ...labs.results.map((lab) => ({ group: "آزمایشگاه‌ها", key: `lab:${lab.id}`, name: lab.name })),
        ...staffDestinations.filter(destination => destination !== null),
      ],
    });
  } catch (error) {
    const status = (error as {status?:number}).status;
    return json({ error: status ? (error as Error).message : "خواندن پرونده‌ها انجام نشد." }, status || 500);
  }
}

export async function POST(request: Request) {
  if (!mutationAllowed(request)) return forbidden();
  try {
    if(new URL(request.url).searchParams.get("researcher")==="1")return await researcherSheets(request,true);
    const accessInfo = await access();
    if (!accessInfo) return forbidden();
    const { user, isOwner, all, canCreate } = accessInfo;
    if (!canCreate) return forbidden();
    const {projectId, contact, readonly} = await caseContext(user, request);
    if (readonly) return json({error:"پرونده بسته یا بایگانی است."},409);
    const raw = await request.text();
    if (raw.length > 1000000) return json({ error: "حجم اطلاعات برگه بیش از حد مجاز است." }, 413);
    let body: unknown;
    try { body = JSON.parse(raw); } catch { return json({ error: "اطلاعات برگه نامعتبر است." }, 400); }
    const parsed = payload.safeParse(body);
    if (!parsed.success) return json({ error: "مشخصات برگه یا نمونه‌ها کامل و معتبر نیست." }, 400);
    const value = parsed.data;
    const updatedAt = new Date().toISOString();
    const store = db();
    if ((value.action === "delete" || value.action === "save" && value.revision > 0) && !isOwner) return forbidden();
    if (value.action === "destination" && !all) return forbidden();
    const scope = [value.id, value.revision, projectId, projectId] as const;
    if (value.action === "save" && contact && invoiceKey(value.sheet.invoice) !== invoiceKey(contact.invoice)) {
      return json({error:"شماره فاکتور باید متعلق به همین پرونده باشد."},400);
    }
    let result;
    if (value.action === "delete" || value.action === "destination") {
      const target = value.action === "destination" ? await resolveDestination(value.destination) : null;
      if (value.action === "destination" && !target) return json({ error: "مقصد ارجاع فعال و معتبر نیست." }, 400);
      const mutation = target
        ? store.prepare(
          `UPDATE researcher_sample_sheets SET destination=?, assigned_to=?, assigned_lab_id=?, updated_at=?, revision=revision+1 WHERE id=? AND revision=? AND deleted_at IS NULL AND ${projectCondition}`,
        ).bind(target.label, target.person, target.lab, updatedAt, ...scope)
        : store.prepare(
          `UPDATE researcher_sample_sheets SET deleted_at=?, updated_at=?, revision=revision+1 WHERE id=? AND revision=? AND deleted_at IS NULL AND ${projectCondition}`,
        ).bind(updatedAt, updatedAt, ...scope);
      [result] = await store.batch([mutation,
        store.prepare("INSERT INTO staff_events(id,record_id,actor,action,body,created_at) SELECT ?,?,?,?,?,? WHERE changes()=1")
          .bind(crypto.randomUUID(), value.id, user.email, target ? "sample-referred" : "sample-sheet-deleted",
            JSON.stringify(target || {}), updatedAt)]);
      if (value.action === "delete") return result.meta.changes
        ? json({ ok: true }) : json({ error: "برگه پیدا نشد یا تغییر کرده است." }, 409);
    } else {
      let linkedProject=projectId;
      if(!linkedProject&&value.revision>0){
        const prior=await store.prepare("SELECT sheet FROM researcher_sample_sheets WHERE id=? AND deleted_at IS NULL").bind(value.id).first<{sheet:string}>();
        linkedProject=prior?String(JSON.parse(prior.sheet).projectId||""):"";
        if(linkedProject){
          const linked=new URL(request.url);
          linked.searchParams.set("project",linkedProject);
          const oldCase=await caseContext(user,new Request(linked));
          if(oldCase.readonly||invoiceKey(value.sheet.invoice)!==invoiceKey(oldCase.contact?.invoice))return json({error:"تغییر ارتباط برگه با پرونده مجاز نیست."},409);
        }
      }
      const previous=value.revision>0?await store.prepare("SELECT sheet FROM researcher_sample_sheets WHERE id=? AND deleted_at IS NULL").bind(value.id).first<{sheet:string}>():null;
      const previousSheet=previous?JSON.parse(previous.sheet):null;
      const signedSheet = JSON.stringify({
        ...value.sheet,
        registeredAt:previousSheet?.registeredAt||previousSheet?.acceptanceSignedAt||updatedAt,
        registeredBy:previousSheet?.registeredBy||(!value.revision?String(user.name||'').slice(0,160):''),
        ...(linkedProject ? {projectId:linkedProject} : {}),
        acceptanceVersion: 1,
        acceptanceSignedAt: updatedAt,
        acceptanceSignedBy: user.email,
      });
      result = value.revision === 0
        ? await store.prepare("INSERT OR IGNORE INTO researcher_sample_sheets (id, created_by, sheet, updated_at) VALUES (?, ?, ?, ?)")
          .bind(value.id, user.email, signedSheet, updatedAt).run()
        : await store.prepare(`UPDATE researcher_sample_sheets SET sheet=?, updated_at=?, revision=revision+1 WHERE id=? AND revision=? AND deleted_at IS NULL AND ${projectCondition}`)
          .bind(signedSheet, updatedAt, ...scope).run();
    }
    const row = await store.prepare(
      `SELECT ${fields} FROM researcher_sample_sheets WHERE id=? AND deleted_at IS NULL AND (created_by=? OR ?=1) AND ${projectCondition}`,
    ).bind(value.id, user.email, all ? 1 : 0, projectId, projectId).first<RecordRow>();
    if (!row) return json({ error: "برگه در دسترس نیست." }, 404);
    if (!result.meta.changes) {
      if (value.action === "save" && value.revision === 0 && JSON.stringify(sheet.safeParse(JSON.parse(row.sheet)).data) === JSON.stringify(value.sheet)) {
        return json({ record: publicRecord(row) });
      }
      return json({ error: "برگه تغییر کرده است. آن را دوباره از فهرست باز کنید." }, 409);
    }
    return json({ record: publicRecord(row) });
  } catch (error) {
    const status = (error as {status?:number}).status;
    return json({ error: status ? (error as Error).message : "ذخیرهٔ برگه انجام نشد." }, status || 500);
  }
}
