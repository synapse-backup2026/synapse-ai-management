import {limitedText} from '../../../../lib/integration-store';
import {publicSupportLimit,supportUuid} from '../../../../lib/public-support';
import {researcherIdentity,text} from '../../../../lib/researcher-access';
import {OWNER} from '../../../../lib/staff-policy';
import {json,mutationAllowed} from '../../../../lib/staff-server';
import {validTicketEntry} from '../../../../lib/ticket-support-policy';
import {submitSupportTicket} from '../../../../lib/ticket-support-submit';

export async function POST(req:Request){
 try{
  if(!mutationAllowed(req))return json({detail:'درخواست نامعتبر است.'},403);
  const account=await researcherIdentity();
  if(!account)return json({detail:'ابتدا وارد حساب پژوهشگری شوید.'},401);
  const key=req.headers.get('Idempotency-Key')||'';
  if(!supportUuid.test(key))return json({detail:'شناسهٔ سفارش معتبر نیست.'},400);
  let body;
  try{body=JSON.parse(await limitedText(req,128*1024));}
  catch(error){if((error as {status?:number}).status)throw error;return json({detail:'ساختار سفارش معتبر نیست.'},400);}
  const form=body?.scientific,client=form?.client;
  if(form?.consent!==true||!['animal','consult','lab'].includes(form.kind)||!Array.isArray(form.services)||!Array.isArray(form.samples)||!client||
     (form.kind==='lab'&&!form.services.length))return json({detail:'نوع درخواست، خدمات و تأیید نهایی را بررسی کنید.'},400);
  if(form.kind==='animal'){
   const intervention=form.animal?.interventionMode??'manual';
   if(!['manual','review','none'].includes(intervention)||
      (intervention==='manual'&&(!text(form.animal?.material,2000)||!text(form.animal?.dose,500)))){
    return json({detail:'نام و دوز یا میزان مداخله را وارد کنید یا یکی از گزینه‌های تعیین توسط تیم علمی و بدون مداخله را انتخاب کنید.'},400);
   }
   const validCount=(value:unknown,min:number)=>{
    if(typeof value!=='string'&&typeof value!=='number')return false;
    return /^[0-9]+$/.test(String(value))&&Number.isSafeInteger(Number(value))&&Number(value)>=min;
   };
   if(!validCount(form.animal?.groupCount,1)||!validCount(form.animal?.perGroup,3)){
    return json({detail:'تعداد گروه‌ها باید حداقل ۱ و تعداد حیوان در هر گروه حداقل ۳ باشد. هر دو مقدار باید عدد صحیح باشند.'},400);
   }
  }
  const list=(value:unknown)=>Array.isArray(value)?value.slice(0,100).map(item=>text(item,120)).filter(Boolean).join('، '):'';
  const choices=[
   ['آزمون رفتاری',form.animal?.behaviors],['مسیر مولکولی',form.mol?.paths],
   ['آزمون سلولی',form.cell?.tests],['آزمون بیوشیمی',form.bio?.tests],
   ['اهداف ELISA',form.bio?.elisaTargets],['آزمون میکروب‌شناسی',form.micro?.tests],
  ].map(([label,options])=>[label,list(options)]).filter(([,items])=>items).map(([label,items])=>label+': '+items);
  const description=[text(body.title,240),text(client.description,6000),...choices].filter(Boolean).join('\n').slice(0,16000);
  const entry={source:'site' as const,group:'services',category:'service_orders',topic:'درخواست خدمات پژوهشی',title:'',description,clientName:text(client.name,160),phone:text(client.phone,80),email:account.email,reference:'',organization:text(client.org,240),due:'',requestKey:key};
  if(!validTicketEntry(entry)||!description)return json({detail:'اطلاعات تماس یا شرح سفارش معتبر نیست.'},400);
  const scientific=JSON.stringify({...form,client:{...client,email:account.email}});
  await publicSupportLimit('account-scientific-order',account.id,8);
  const result=await submitSupportTicket({email:OWNER,manager:true,name:'پذیرش پژوهشگران'},entry,true,'research_order',undefined,account.id,scientific);
  return json({project_id:result.id});
 }catch(error){
  const failure=error as {status?:number;message?:string};
  return json({detail:failure.status?failure.message:'ثبت سفارش انجام نشد. دوباره تلاش کنید.'},failure.status||500);
 }
}
