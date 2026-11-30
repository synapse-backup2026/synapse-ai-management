import {createHash,createHmac,randomBytes,randomInt,randomUUID,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {cookies} from 'next/headers';
import {db} from './staff-server';
import {check} from './integration-store';
import {publicSupportLimit} from './public-support';

export const researcherCookie='synapse_researcher_session';
export const sessionAge=60*60*8;
const scryptAsync=promisify(scrypt);
const hash=(value:string)=>createHash('sha256').update(value).digest('hex');
const token=()=>randomBytes(32).toString('base64url');

export function researcherAccessStatus(){
 const secret=(process.env.SYNAPSE_RESEARCHER_SECRET||'').length>=32;
 const email=!!(process.env.SYNAPSE_RESEARCHER_EMAIL_KEY&&process.env.SYNAPSE_RESEARCHER_FROM&&process.env.SYNAPSE_PUBLIC_ORIGIN?.startsWith('https://'));
 const sms=secret&&!!(process.env.SYNAPSE_RESEARCHER_SMS_KEY&&process.env.SYNAPSE_RESEARCHER_SMS_OTP_TEMPLATE);
 return {sms,registration:sms&&email,recovery:email};
}

export const digits=(value:string)=>value.replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)));
export function text(value:unknown,max:number){return typeof value==='string'?value.trim().slice(0,max):'';}
export function phoneOf(value:unknown){
 const raw=digits(text(value,40)).replace(/[\s-]/g,'').replace(/^(\+98|0098|98)(?=9)/,'0');
 check(/^09\d{9}$/.test(raw),'شماره موبایل معتبر وارد کنید.');
 return raw;
}
export function emailOf(value:unknown){
 const email=text(value,255).toLowerCase();
 check(email.length<255&&/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email),'ایمیل معتبر وارد کنید.');
 return email;
}
const codeHash=(id:string,code:string)=>createHmac('sha256',process.env.SYNAPSE_RESEARCHER_SECRET!).update(id+':'+code).digest('hex');

async function sms(phone:string,code:string,template:string){
 const endpoint='https://api.kavenegar.com/v1/'+encodeURIComponent(process.env.SYNAPSE_RESEARCHER_SMS_KEY!)+'/verify/lookup.json';
 const params=new URLSearchParams({receptor:phone,token:code,template,type:'sms'});
 const reply=await fetch(endpoint+'?'+params,{signal:AbortSignal.timeout(8000),cache:'no-store'}).catch(()=>null);
 const payload=await reply?.json().catch(()=>null) as {return?:{status?:number}}|null|undefined;
 check(reply?.ok&&payload?.return?.status===200,'ارسال پیامک انجام نشد. دوباره تلاش کنید.',503);
}

export async function sendPhoneChallenge(phone:string,purpose:'register'|'login'|'activate'){
 check(researcherAccessStatus().sms,'سرویس پیامک پژوهشگران فعال نیست.',503);
 await publicSupportLimit('research-sms-global','all',90);
 await publicSupportLimit('research-sms',phone,3);
 const id=randomUUID(),code=String(randomInt(100000,1000000));
 await db().prepare('DELETE FROM researcher_phone_challenges WHERE expires_at<?').bind(Date.now()).run();
 // Keep the response shape identical for existing and unknown mobile numbers.
 const account=await db().prepare('SELECT password_hash FROM researcher_accounts WHERE phone=?').bind(phone).first<{password_hash:string|null}>();
 if(purpose==='login'&&!account?.password_hash||purpose==='register'&&account)return id;
 await db().prepare('INSERT INTO researcher_phone_challenges(id,phone,purpose,code_hash,expires_at) VALUES(?,?,?,?,?)').bind(id,phone,purpose,codeHash(id,code),Date.now()+300000).run();
 await sms(phone,code,process.env.SYNAPSE_RESEARCHER_SMS_OTP_TEMPLATE!);
 return id;
}

export async function verifyPhone(body:Record<string,unknown>,purpose:'register'|'login'|'activate',consume:boolean){
 const phone=phoneOf(body.phone),id=text(body.challenge,38),code=digits(text(body.code,8));
 check(researcherAccessStatus().sms,'سرویس پیامک پژوهشگران فعال نیست.',503);
 check(/^[0-9a-f-]{36}$/.test(id)&&/^\d{6}$/.test(code),'کد تأیید معتبر وارد کنید.');
 await publicSupportLimit('research-code-attempt',id,8);
 await publicSupportLimit('research-phone-attempt',phone,15);
 const query=consume?'DELETE FROM researcher_phone_challenges WHERE id=? AND phone=? AND purpose=? AND code_hash=? AND expires_at>? RETURNING id':'SELECT id FROM researcher_phone_challenges WHERE id=? AND phone=? AND purpose=? AND code_hash=? AND expires_at>?';
 const row=await db().prepare(query).bind(id,phone,purpose,codeHash(id,code),Date.now()).first();
 check(row,'کد تأیید نادرست یا منقضی است.',401);
 return phone;
}

type Account={id:string;phone:string;email:string;password_hash:string|null;session_version:number};
const byPhone=(phone:string)=>db().prepare('SELECT id,phone,email,password_hash,session_version FROM researcher_accounts WHERE phone=?').bind(phone).first<Account>();

async function sendPasswordLink(account:{id:string;email:string;phone:string;password_hash?:string|null},recovery:boolean,proof:string){
 const url=new URL('/researcher/password',process.env.SYNAPSE_PUBLIC_ORIGIN!);
 if(!recovery||!account.password_hash)url.searchParams.set('activation','1');
 url.hash=proof;
 const reply=await fetch('https://api.resend.com/emails',{
  method:'POST',signal:AbortSignal.timeout(8000),
  headers:{Authorization:'Bearer '+process.env.SYNAPSE_RESEARCHER_EMAIL_KEY,'Content-Type':'application/json'},
  body:JSON.stringify({from:process.env.SYNAPSE_RESEARCHER_FROM,to:[account.email],subject:recovery?'بازیابی رمز پژوهشگر سیناپس':'فعال‌سازی حساب پژوهشگری سیناپس',text:'شناسه ورود شما: '+account.phone+'\nپیوند یک‌بارمصرف تعیین رمز (اعتبار ۳۰ دقیقه):\n'+url.href}),
 }).catch(()=>null);
 check(reply?.ok,'ارسال ایمیل فعال‌سازی انجام نشد. از فراموشی رمز دوباره تلاش کنید.',503);
}

export async function registerResearcher(body:Record<string,unknown>){
 check(researcherAccessStatus().registration,'ثبت‌نام پس از فعال‌سازی پیامک و ایمیل در دسترس است.',503);
 const first=text(body.firstName,80),last=text(body.lastName,80),email=emailOf(body.email);
 check(first&&last&&body.accepted===true,'نام، نام خانوادگی و پذیرش شرایط الزامی است.');
 const profile=JSON.stringify({activity:text(body.activity,80),degree:text(body.degree,100),organization:text(body.organization,160),field:text(body.field,160),previous:body.previous===true,reference:body.previous===true?text(body.reference,100):''});
 const phone=await verifyPhone(body,'register',true);
 const id=randomUUID(),proof=token(),now=Date.now();
 const created=await db().prepare('INSERT INTO researcher_accounts(id,phone,email,first_name,last_name,profile,accepted_at,activation_hash,activation_expires) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING RETURNING id').bind(id,phone,email,first,last,profile,now,hash(proof),now+1800000).first();
 check(created,'ساخت حساب انجام نشد. برای حساب موجود از بازیابی استفاده کنید.',409);
 await sendPasswordLink({id,email,phone},false,proof);
 const template=process.env.SYNAPSE_RESEARCHER_SMS_WELCOME_TEMPLATE;
 if(template)await sms(phone,'SYNAPSE',template).catch(()=>console.warn('Researcher welcome SMS unavailable'));
}

export async function recoverResearcher(email:string){
 check(researcherAccessStatus().recovery,'بازیابی ایمیلی هنوز فعال نیست.',503);
 await publicSupportLimit('research-recovery-global','all',90);
 await publicSupportLimit('research-recovery',email,3);
 const proof=token();
 const account=await db().prepare('UPDATE researcher_accounts SET activation_hash=?,activation_expires=? WHERE email=? RETURNING id,email,phone,password_hash').bind(hash(proof),Date.now()+1800000,email).first<Account>();
 if(account)await sendPasswordLink(account,true,proof).catch(()=>console.warn('Researcher recovery email unavailable'));
}

async function derive(password:string,salt:string){return Buffer.from(await scryptAsync(password,salt,64) as Buffer);}
async function passwordLinkAccount(proof:string){
 check(/^[\w-]{43}$/.test(proof),'پیوند معتبر نیست.',400);
 const row=await db().prepare('SELECT id,phone,password_hash FROM researcher_accounts WHERE activation_hash=? AND activation_expires>?').bind(hash(proof),Date.now()).first<Account>();
 check(row,'پیوند نامعتبر، استفاده‌شده یا منقضی است.',400);
 return row!;
}

export async function activationCode(proof:string,phone:string){
 const row=await passwordLinkAccount(proof);
 check(!row.password_hash&&row.phone===phone,'شماره موبایل با حساب مطابقت ندارد.',400);
 return sendPhoneChallenge(phone,'activate');
}

export async function setResearcherPassword(proof:string,password:string,body:Record<string,unknown>){
 check(/^[\w-]{43}$/.test(proof),'پیوند معتبر نیست.',400);
 check(password.length>=12&&password.length<=128,'رمز باید بین ۱۲ و ۱۲۸ نویسه باشد.');
 await publicSupportLimit('research-password-set-global','all',120);
 const account=await passwordLinkAccount(proof);
 if(!account.password_hash){
  check(phoneOf(body.phone)===account.phone,'شماره موبایل با حساب مطابقت ندارد.');
  await verifyPhone(body,'activate',true);
 }
 const salt=randomBytes(24).toString('hex');
 const row=await db().prepare('UPDATE researcher_accounts SET password_hash=?,activation_hash=NULL,activation_expires=NULL,session_version=session_version+1 WHERE activation_hash=? AND activation_expires>? RETURNING id').bind(salt+':'+(await derive(password,salt)).toString('hex'),hash(proof),Date.now()).first();
 check(row,'پیوند نامعتبر، استفاده‌شده یا منقضی است.',400);
}

export async function researcherLogin(body:Record<string,unknown>,otp:boolean){
 const phone=phoneOf(body.phone);
 await publicSupportLimit('research-login-global','all',120);
 await publicSupportLimit('research-login',phone,8);
 const account=await byPhone(phone);
 if(otp)await verifyPhone(body,'login',true);
 else{
  const password=typeof body.password==='string'?body.password:'';
  check(password.length>=12&&password.length<=128,'شماره موبایل یا رمز عبور صحیح نیست.',401);
  const [salt,expected]=(account?.password_hash||'dummy:'+('0'.repeat(128))).split(':');
  check(timingSafeEqual(await derive(password,salt),Buffer.from(expected,'hex')),'شماره موبایل یا رمز عبور صحیح نیست.',401);
 }
 check(account?.password_hash,'حساب فعال نیست یا اطلاعات ورود صحیح نیست.',401);
 const session=token(),now=Date.now();
 await db().prepare('DELETE FROM researcher_sessions WHERE expires_at<?').bind(now).run();
 await db().prepare('INSERT INTO researcher_sessions(token_hash,account_id,session_version,expires_at) VALUES(?,?,?,?)').bind(hash(session),account!.id,account!.session_version,now+sessionAge*1000).run();
 return session;
}

export async function revokeResearcherSession(){
 const session=(await cookies()).get(researcherCookie)?.value;
 if(session&&/^[\w-]{43}$/.test(session))await db().prepare('DELETE FROM researcher_sessions WHERE token_hash=?').bind(hash(session)).run();
}

export async function researcherIdentity(){
 const session=(await cookies()).get(researcherCookie)?.value;
 if(!session||!(/^[\w-]{43}$/.test(session)))return null;
 return db().prepare('SELECT a.first_name FROM researcher_sessions s JOIN researcher_accounts a ON a.id=s.account_id AND a.session_version=s.session_version WHERE s.token_hash=? AND s.expires_at>?').bind(hash(session),Date.now()).first<{first_name:string}>();
}
