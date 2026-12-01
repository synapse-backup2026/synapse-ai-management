import {limitedText} from '../../../../lib/integration-store';
import {requestOrigin} from '../../../../lib/request-origin';
import {researcherIdentity} from '../../../../lib/researcher-access';
import {researcherFormAllows} from '../../../../lib/ticket-sources-mapping';
import {supportAccessReady,supportSession} from '../../../../lib/public-support-access';
import {json} from '../../../../lib/staff-server';
import {OWNER} from '../../../../lib/staff-policy';
import {validTicketEntry} from '../../../../lib/ticket-support-policy';
import {submitSupportTicket} from '../../../../lib/ticket-support-submit';
import {publicSupportLimit,publicSupportRecord,supportPublicBody,supportUuid,verifyPublicSupport} from '../../../../lib/public-support';
import {maxSupportDescriptionWords,supportDescriptionWordCount} from '../../../../lib/support-description';
import {normalizeIranPhone} from '../../../../lib/unified-intake-routing';

export const dynamic='force-dynamic';

export async function POST(req:Request){
 try{
  const accountOrder=req.headers.get('x-researcher-order')==='1';
  const account=accountOrder?await researcherIdentity():null;
  if(accountOrder&&(!account||!req.headers.get('origin')||req.headers.get('origin')!==requestOrigin(req)))return json({error:'ابتدا وارد حساب پژوهشگری شوید.'},403);
  const body=accountOrder?JSON.parse(await limitedText(req,128*1024)):await supportPublicBody(req);
  if(accountOrder&&body?.form!=='research_order')return json({error:'درخواست سفارش معتبر نیست.'},400);
  if(body?.action==='track'){
   const code=String(body.code||'').trim();
   if(!supportUuid.test(code))return json({error:'کد پیگیری معتبر نیست.'},400);
   await publicSupportLimit('track','all',240);
   const ticket=await publicSupportRecord(code);
   if(!ticket)return json({error:'درخواستی با این کد پیدا نشد.'},404);
   const status=['closed','done'].includes(ticket.request_state)||ticket.status==='closed'?'بسته‌شده':
    ticket.request_state.startsWith('waiting_')||ticket.status==='waiting'?'در انتظار پاسخ':'در حال بررسی';
   return Response.json({ok:true,status},{headers:{'Cache-Control':'no-store'}});
  }
  const form=body?.form;
  const researcher=form==='research_order'?account??await researcherIdentity():null;
  if(form!==undefined&&(!researcher||form!=='research_order'||!researcherFormAllows(form,body.category,body.topic)))return json({error:'این فرم برای این حساب در دسترس نیست.'},403);
  const session=researcher||(supportAccessReady()?supportSession(body?.session):null);
  const entry={...body,...(session?{email:session.email}:{}),source:'site',title:'',due:''};
  if(!validTicketEntry(entry)||!entry.description.trim()||typeof entry.requestKey!=='string'||!supportUuid.test(entry.requestKey)){
   return json({error:'اطلاعات درخواست معتبر نیست.'},400);
  }
  if(supportDescriptionWordCount(entry.description)>maxSupportDescriptionWords){
   return json({error:'شرح درخواست حداکثر ۱٬۰۰۰ کلمه باشد.'},400);
  }
  if(!accountOrder)await verifyPublicSupport(body.turnstileToken);
  await publicSupportLimit('submit',account?.id||normalizeIranPhone(entry.phone),8);
  return Response.json(await submitSupportTicket({email:OWNER,manager:true,name:'مرکز پشتیبانی پژوهشگر'},entry,true,form==='research_order'?'research_order':undefined,undefined,researcher?.id),{headers:{'Cache-Control':'no-store'}});
 }catch(error){
  const failure=error as {status?:number;message?:string};
  return json({error:failure.status?failure.message:'انجام درخواست ممکن نشد.'},failure.status||500);
 }
}
