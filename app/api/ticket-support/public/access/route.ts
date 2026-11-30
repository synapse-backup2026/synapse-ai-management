import {supportPublicBody} from '../../../../../lib/public-support';
import {requestSupportCode,verifySupportCode} from '../../../../../lib/public-support-access';

export async function POST(req:Request){
 try{
  const body=await supportPublicBody(req);
  const result=body?.action==='send'?await requestSupportCode(body.email,body.turnstileToken):
   body?.action==='verify'?await verifySupportCode(body.challenge,body.code):null;
  return Response.json(result??{error:'درخواست نامعتبر است.'},{status:result?200:400,headers:{'Cache-Control':'no-store'}});
 }catch(error){
  const failure=error as {status?:number;message?:string};
  return Response.json({error:failure.status?failure.message:'ورود انجام نشد.'},{status:failure.status||500,headers:{'Cache-Control':'no-store'}});
 }
}
