import {createHash} from 'node:crypto';
import {z} from 'zod';
import {dispatchCreate} from '../../../lib/dispatch-engine';
import {db, json, mutationAllowed} from '../../../lib/staff-server';

const submission = z.object({
 name: z.string().trim().min(2).max(160).regex(/^[\p{L}\p{M}\p{Zs}\u200c.'’-]+$/u),
 email: z.string().trim().toLowerCase().max(200).email(),
 phone: z.string().trim().max(30).regex(/^[+\p{Nd} ()-]*$/u),
 topic: z.enum([
  'مطالعات پیش‌بالینی',
  'خدمات درون‌تنی (In Vivo)',
  'خدمات برون‌تنی (In Vitro)',
  'پشتیبانی دانشجویی و پایان‌نامه',
  'ارزیابی و اعتبارسنجی دارویی',
  'سایر درخواست‌ها',
 ]),
 consent: z.literal(true),
});

export async function POST(request: Request) {
 if (!mutationAllowed(request)) return json({error: 'درخواست نامعتبر است.'}, 403);
 let data: unknown;
 try {
  const reader = request.body?.getReader();
  if (!reader) return json({error: 'فرم معتبر نیست.'}, 400);
  const decoder = new TextDecoder();
  let length = 0;
  let input = '';
  for (;;) {
   const {done, value} = await reader.read();
   if (done) break;
   length += value.byteLength;
   if (length > 4096) {
    await reader.cancel();
    return json({error: 'حجم درخواست بیش از حد مجاز است.'}, 413);
   }
   input += decoder.decode(value, {stream: true});
  }
  data = JSON.parse(input + decoder.decode());
 } catch {
  return json({error: 'فرم معتبر نیست.'}, 400);
 }
 const parsed = submission.safeParse(data);
 if (!parsed.success) return json({error: 'نام، ایمیل، موضوع و موافقت با شرایط خدمات را بررسی کنید.'}, 400);
 const {name, email, phone, topic} = parsed.data;
 const stamp = new Date();
 const prefix = 'home-contact:'+stamp.toISOString().slice(0, 10)+':';
 const fingerprint = createHash('sha256').update(JSON.stringify([name, email, phone, topic])).digest('hex');
 try {
  const sourceKey = prefix + fingerprint;
  const store = db();
  const replay = await store.prepare('SELECT id FROM ops_communications WHERE source_key=?').bind(sourceKey).first();
  if (replay) return json({ok: true});
  const recent = await store.prepare("SELECT count(*) AS total FROM ops_communications WHERE source_key LIKE 'home-contact:%' AND created_at>=?").bind(new Date(stamp.getTime()-60_000).toISOString()).first<{total: number}>();
  if (Number(recent?.total) >= 20) return json({error: 'ارسال‌های اخیر زیاد است. یک دقیقه دیگر تلاش کنید.'}, 429);
  await dispatchCreate(
   {email: 'service:public-home-contact', name: 'فرم عمومی سایت', manager: true},
   {
    sourceKey, websiteForm: 'contact', sourceUrl: 'https://visionofresearch.co/',
    title: 'درخواست تماس سایت — '+topic,
    sourceBody: 'موضوع درخواست تماس: '+topic,
    clientName: name, sender: email, email, phone,
    channel: 'website', direction: 'inbound', partyKind: 'customer', family: 'A01',
    noContentMatch: true,
   },
   true,
  );
  return json({ok: true});
 } catch {
  console.error('Public home contact dispatch failed');
  return json({error: 'ثبت درخواست فعلاً در دسترس نیست. دوباره تلاش کنید.'}, 503);
 }
}
