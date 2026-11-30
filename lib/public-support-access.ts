import {createHmac,randomInt,randomUUID,timingSafeEqual} from 'node:crypto';
import {check} from './integration-store';
import {publicSupportLimit,verifyPublicSupport} from './public-support';

export const supportParents=['https://synaptome.ir','https://www.synaptome.ir'];
export const supportAccessReady=()=>Boolean(process.env.SYNAPSE_SUPPORT_ACCESS_SECRET&&process.env.SYNAPSE_SUPPORT_ACCESS_SECRET.length>=32&&process.env.SYNAPSE_SUPPORT_RESEND_KEY&&process.env.SYNAPSE_SUPPORT_FROM);
const mac=(value:string)=>createHmac('sha256',process.env.SYNAPSE_SUPPORT_ACCESS_SECRET!).update(value).digest('base64url');
type Proof={purpose:'challenge'|'session';email:string;nonce:string;expires:number;codeHash?:string};

function seal(proof:Proof){
 const payload=Buffer.from(JSON.stringify(proof)).toString('base64url');
 return payload+'.'+mac(payload);
}
function equal(a:string,b:string){return a.length===b.length&&timingSafeEqual(Buffer.from(a),Buffer.from(b));}
function read(token:unknown,purpose:Proof['purpose']){
 check(supportAccessReady()&&typeof token==='string'&&token.length<=2048&&/^[\w-]+\.[\w-]+$/.test(token),'ورود با ایمیل لازم است.',401);
 const [payload,signature]=String(token).split('.');
 check(equal(signature,mac(payload)),'کد یا نشست معتبر نیست.',401);
 const proof=JSON.parse(Buffer.from(payload,'base64url').toString()) as Proof;
 check(proof.purpose===purpose&&proof.expires>Date.now(),'مهلت کد یا نشست پایان یافته است.',401);
 return proof;
}

export async function requestSupportCode(emailInput:unknown,turnstile:unknown){
 check(supportAccessReady(),'ارسال ایمیل پشتیبانی هنوز فعال نشده است.',503);
 const email=typeof emailInput==='string'?emailInput.trim().toLowerCase():'';
 check(email.length<=254&&/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email),'ایمیل معتبر وارد کنید.',400);
 await verifyPublicSupport(turnstile);
 await publicSupportLimit('otp-send',email,3);
 await publicSupportLimit('otp-global','all',120);
 const nonce=randomUUID(),code=String(randomInt(100000,1000000));
 const response=await fetch('https://api.resend.com/emails',{
  method:'POST',signal:AbortSignal.timeout(8000),
  headers:{Authorization:'Bearer '+process.env.SYNAPSE_SUPPORT_RESEND_KEY,'Content-Type':'application/json'},
  body:JSON.stringify({from:process.env.SYNAPSE_SUPPORT_FROM,to:[email],subject:'کد ورود به پشتیبانی SYNAPSE',text:'کد ورود شما: '+code+' — این کد تا ۱۰ دقیقه اعتبار دارد.'})
 }).catch(()=>null);
 check(response?.ok,'ارسال ایمیل انجام نشد. کمی بعد دوباره تلاش کنید.',503);
 return {challenge:seal({purpose:'challenge',email,nonce,expires:Date.now()+600000,codeHash:mac(nonce+':'+code)})};
}
export async function verifySupportCode(token:unknown,code:unknown){
 const proof=read(token,'challenge');
 await publicSupportLimit('otp-try',proof.nonce,5);
 check(typeof code==='string'&&/^\d{6}$/.test(code)&&equal(mac(proof.nonce+':'+code),proof.codeHash||''),'کد واردشده صحیح نیست.',400);
 await publicSupportLimit('otp-used',proof.nonce,1);
 return {email:proof.email,session:seal({purpose:'session',email:proof.email,nonce:proof.nonce,expires:Date.now()+7200000})};
}
export function supportSession(token:unknown){return read(token,'session');}
