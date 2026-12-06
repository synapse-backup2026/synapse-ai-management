import {Buffer} from 'node:buffer';
import {writeExpenseDocument} from '../../../../lib/current-expense-files';
import { requestOrigin } from "../../../../lib/request-origin";
import {digest} from '../../../../lib/staff-auth';
import {pettyFundsReady,pettyRegistry,writePettyFund,periodId,pettyJSON} from '../../../../lib/petty-funds';
import {env} from 'cloudflare:workers';
import {db,identity,json} from '../../../../lib/staff-server';
import {canPetty,approvePetty} from '../../../../lib/petty-policy';
import {pettyEntry,pettyEvent,PettyError} from '../../../../lib/petty-server';
export const dynamic='force-dynamic';
export async function GET(req: Request) {
  const user = await identity();
  if (!canPetty(user)) return json({error:'دسترسی ندارید.'},403);
  const query = new URL(req.url).searchParams;
  const file = await db().prepare('SELECT * FROM petty_files WHERE id=?').bind(query.get('id') || '').first<any>();
  if (!file) return json({error:'فایل پیدا نشد.'},404);
  try { await pettyEntry(user, file.entry_id); }
  catch { return json({error:'فایل پیدا نشد.'},404); }
  const storedInDatabase = file.object_key.startsWith('database:');
  const stored = storedInDatabase ? await db().prepare('SELECT payload,active FROM petty_receipt_documents WHERE file_id=?')
    .bind(file.id).first<any>() : null;
  if (storedInDatabase && (!stored || !stored.active && !approvePetty(user))) return json({error:'فایل پیدا نشد.'},404);
  const object = storedInDatabase ? null : await env.BUCKET?.get(file.object_key);
  const bytes = stored ? Buffer.from(stored.payload,'base64') : object?.body;
  if (!bytes) return json({error:'فایل پیدا نشد.'},404);
  const inline = query.get('inline') === '1' && ['application/pdf','image/jpeg','image/png','image/webp'].includes(file.mime);
  return new Response(bytes as BodyInit,{headers:{
    'Content-Type':file.mime || 'application/octet-stream',
    'Content-Disposition':(inline?'inline':'attachment')+"; filename*=UTF-8''"+encodeURIComponent(file.file_name),
    'Cache-Control':'private, no-store',
    'X-Content-Type-Options':'nosniff',
    'Cross-Origin-Resource-Policy':'same-origin',
    'Content-Security-Policy':"frame-ancestors 'self'",
  }});
}
export async function POST(req:Request){if(req.headers.get('origin')!==requestOrigin(req))return json({error:'درخواست نامعتبر.'},403);const u=await identity();if(!canPetty(u))return json({error:'دسترسی ندارید.'},403);try{if(Number(req.headers.get('content-length')||0)>26*1024*1024)throw new PettyError('فایل حداکثر ۲۵ مگابایت باشد.',413);const form=await req.formData();if(form.has('slot'))return await writeExpenseDocument(u,form);const e=await pettyEntry(u,String(form.get('entry_id')||'')),f=form.get('file');if(!['draft','rejected','correction','legacy'].includes(e.status)||!(e.owner_id===u!.email||approvePetty(u)||e.fund_id&&writePettyFund(u,(await pettyRegistry()).funds.find((r:any)=>r.id===e.fund_id))))throw new PettyError('پیوست این ردیف قابل تغییر نیست.',403);if(!(f instanceof File)||!f.size||f.size>25*1024*1024)throw new PettyError('فایل غیرخالی تا ۲۵ مگابایت انتخاب کنید.');if(!env.BUCKET)throw new PettyError('فضای فایل آماده نیست؛ لینک مدرک ثبت کنید.',503);const ext=f.name.split('.').pop()?.toLowerCase()||'',types:Record<string,string>={pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',csv:'text/csv',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',txt:'text/plain'};if(!types[ext])throw new PettyError('رسید PDF، تصویر یا سند معتبر انتخاب کنید.');if(e.fund_id){const p=await db().prepare('SELECT period_meta FROM petty_periods WHERE id=?').bind(periodId(e.fund_id,e.period)).first<any>();if(pettyJSON(p?.period_meta).state==='closed')throw new PettyError('دوره بسته است.',409);}const bytes=await f.arrayBuffer(),hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join(''),ready=await pettyFundsReady();if(ready){const duplicate=await db().prepare('SELECT id FROM petty_files WHERE entry_id=? AND content_hash=?').bind(e.id,hash).first<any>();if(duplicate)return json({ok:true,id:duplicate.id,duplicate:true});}const id='petty-file:'+await digest(e.id+':'+hash),key='petty-cash/'+e.id+'/'+id,name=f.name.replace(/[\r\n/\\]/g,'_').slice(0,240),ts=new Date().toISOString();await env.BUCKET.put(key,bytes,{httpMetadata:{contentType:types[ext]}});try{const r=await db().batch([db().prepare("UPDATE petty_entries SET revision=revision+1,reviewed_by=CASE WHEN status='legacy' THEN '' ELSE reviewed_by END,updated_at=? WHERE id=? AND revision=? AND status IN ('draft','rejected','correction','legacy')").bind(ts,e.id,e.revision),db().prepare('INSERT INTO petty_files(id,entry_id,file_name,mime,size,object_key,created_by,created_at'+(ready?',content_hash':'')+') SELECT ?,?,?,?,?,?,?,?'+(ready?',?':'')+' WHERE changes()=1').bind(id,e.id,name,types[ext],f.size,key,u!.email,ts,...(ready?[hash]:[])),pettyEvent(e.id,u!.email,'file-added',{file_id:id,name},true)]);if(!r[0].meta.changes)throw new PettyError('ردیف هم‌زمان تغییر کرده است.',409)}catch(err){if(await db().prepare('SELECT id FROM petty_files WHERE id=?').bind(id).first())return json({ok:true,id,duplicate:true});await env.BUCKET.delete(key);throw err}return json({ok:true,id})}catch(e:any){return json({error:e instanceof PettyError?e.message:'بارگذاری انجام نشد.'},e instanceof PettyError?e.status:400)}}
