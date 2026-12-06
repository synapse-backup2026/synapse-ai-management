import {identity,json,mutationAllowed} from '../../../lib/staff-server';
import {limitedText,IntegrationError} from '../../../lib/integration-store';
import {quoteDesk,quoteForExport,writeQuoteEngine} from '../../../lib/quote-engine-store';
import {defaultQuoteFooter} from '../../../lib/quote-footer';
import {sampleQuote} from '../../../lib/quote-engine-policy';
import {canQuote} from '../../../lib/finance-policy';
import {quotePDF,quoteWorkbook} from '../../../lib/quote-engine-export';

export const dynamic='force-dynamic';
const failure=(error:unknown)=>error instanceof IntegrationError?json({error:error.message},error.status):
  error instanceof SyntaxError?json({error:'ساختار ورودی معتبر نیست.'},400):
  json({error:'عملیات برآورد انجام نشد. ورودی‌ها و وضعیت اتصال را بررسی کنید.'},400);

export async function GET(req:Request){
  try{
    const user=await identity(),params=new URL(req.url).searchParams;
    const format=params.get('format'),id=params.get('id');
    if(!format)return json(await quoteDesk(user));
    if(!id||!/^[-\w]{1,120}$/.test(id)||!['pdf','xlsx'].includes(format))return json({error:'خروجی معتبر نیست.'},400);
    if(id==='sample'&&!canQuote(user))return json({error:'دسترسی برآورد مالی لازم است.'},403);
    const quote=id==='sample'?{data:{...sampleQuote(),footer:defaultQuoteFooter},official:false}:await quoteForExport(user,id);
    const bytes=format==='pdf'?await quotePDF(id,quote.data,quote.official):quoteWorkbook(id,quote.data,quote.official);
    return new Response(new Uint8Array(bytes),{headers:{
      'Content-Type':format==='pdf'?'application/pdf':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition':`attachment; filename="SYNAPSE-Quote-${id}.${format}"`,
      'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',
    }});
  }catch(error){return failure(error);}
}

export async function POST(req:Request){
  if(!mutationAllowed(req))return json({error:'درخواست معتبر نیست.'},403);
  try{
    const user=await identity();
    const body=JSON.parse(await limitedText(req,450000));
    return json(await writeQuoteEngine(user,body));
  }catch(error){return failure(error);}
}
