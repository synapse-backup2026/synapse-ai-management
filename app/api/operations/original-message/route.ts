import {identity,json} from '../../../../lib/staff-server';
import {operationsGmailKeys} from '../../../../lib/dispatch-engine';
import {originalGmailMessage} from '../../../../lib/google-input';

export async function GET(req:Request){
 const user=await identity();
 if(!user)return json({error:'ابتدا وارد شوید.'},401);
 const id=new URL(req.url).searchParams.get('id')||'';
 if(!id||id.length>160)return json({error:'شناسه پیام معتبر نیست.'},400);
 try{
  const keys=await operationsGmailKeys(user,id);
  const original=await originalGmailMessage(keys,true);
  return json({body:original?.body||'',available:!!original?.body});
 }catch(error){
  const failure=error as {status?:number};
  return json({error:failure.status===404?'پیام در دسترس نیست.':'دریافت متن اصلی از Gmail انجام نشد.'},failure.status===404?404:502);
 }
}
