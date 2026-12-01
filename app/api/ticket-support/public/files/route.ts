import {requestOrigin} from '../../../../../lib/request-origin';
import {researcherIdentity} from '../../../../../lib/researcher-access';
import {supportAccessReady,supportSession} from '../../../../../lib/public-support-access';
import {db,json} from '../../../../../lib/staff-server';
import {publicSupportLimit,requirePublicSupport,supportUuid} from '../../../../../lib/public-support';
import {assert,storeTicketFile} from '../../../../../lib/ticket-support-upload';

export const dynamic='force-dynamic';

export async function POST(req:Request){
 try{
  const portal=req.headers.get('x-researcher-order')==='1';
  if(portal)assert(!!req.headers.get('origin')&&req.headers.get('origin')===requestOrigin(req),'درخواست نامعتبر است.',403);
  else requirePublicSupport(req);
  const researcher=portal?await researcherIdentity():null;
  assert(!portal||researcher,'ابتدا وارد حساب پژوهشگری شوید.',403);
  const session=researcher||(supportAccessReady()?supportSession(req.headers.get('x-support-session')):null);
  const code=req.headers.get('x-support-tracking-code')||'';
  assert(supportUuid.test(code),'کد پیگیری معتبر نیست',400);
  const ticket=await db().prepare("SELECT id,email,attachments,revision,created_at,source_labels FROM ops_items WHERE id=? AND archived_at IS NULL AND CAST(json_extract(source_labels,'$.ticket_public') AS TEXT)='1'").bind(code).first<any>();
  const labels=JSON.parse(ticket?.source_labels||'{}');
  assert(!labels.researcher_account_id||researcher?.id===labels.researcher_account_id,'درخواست پیدا نشد',404);
  assert(!portal||labels.website_form==='research_order','درخواست پیدا نشد',404);
  assert(ticket&&(!session||String(ticket.email).trim().toLowerCase()===session.email),'درخواست پیدا نشد',404);
  assert(Date.parse(ticket.created_at)>Date.now()-30*60*1000,'مهلت بارگذاری پیوست این درخواست به پایان رسیده است.',403);
  await publicSupportLimit('files',code,15);
  return storeTicketFile(req,async id=>{
   assert(id===ticket.id,'درخواست پیدا نشد',404);
   return {ticket,actor:'support-website'};
  });
 }catch(error){
  const failure=error as {status?:number;message?:string};
  return json({error:failure.status?failure.message:'ذخیره پیوست انجام نشد.'},failure.status||500);
 }
}
