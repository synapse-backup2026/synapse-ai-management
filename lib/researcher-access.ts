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

function emailSettings():{key?:string;from?:string}{
 const senders=[
  {key:process.env.SYNAPSE_RESEARCHER_EMAIL_KEY,from:process.env.SYNAPSE_RESEARCHER_FROM},
  {key:process.env.SYNAPSE_SUPPORT_RESEND_KEY,from:process.env.SYNAPSE_SUPPORT_FROM},
  {key:process.env.SYNAPSE_OPERATIONS_RESEND_KEY,from:process.env.SYNAPSE_OPERATIONS_EMAIL_FROM},
 ];
 return senders.find(({key,from})=>key&&from)||{};
}

function challengeSecret(){
 const dedicated=process.env.SYNAPSE_RESEARCHER_SECRET;
 if(dedicated&&dedicated.length>=32)return dedicated;
 const fallback=process.env.SYNAPSE_SUPPORT_ACCESS_SECRET||emailSettings().key;
 return fallback&&createHmac('sha256',fallback).update('synapse:researcher:challenge:v1').digest('hex');
}

export function researcherAccessStatus(){
 const secret=!!challengeSecret();
 const {key,from}=emailSettings();
 const email=!!(key&&from&&process.env.SYNAPSE_PUBLIC_ORIGIN?.startsWith('https://'));
 const sms=secret&&!!(process.env.SYNAPSE_RESEARCHER_SMS_KEY&&process.env.SYNAPSE_RESEARCHER_SMS_OTP_TEMPLATE);
 return {sms,registration:secret&&email,recovery:email};
}

export const digits=(value:string)=>value.replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)));
export function text(value:unknown,max:number){return typeof value==='string'?value.trim().slice(0,max):'';}
export function phoneOf(value:unknown){
 const raw=digits(text(value,40)).replace(/[\s-]/g,'').replace(/^(\+98|0098|98)(?=9)/,'0');
 check(/^09(?:0[0-5]\d{7}|[13]\d{8}|2[0-3]\d{7}|9(?:[0-46]\d{7}|5[15]0\d{5}|8(?:[12]\d{6}|88\d{5})|9(?:0[0-3]\d{5}|[1589]\d{6}|21\d{5}|69\d{5}|77\d{5})))$/.test(raw),'شماره موبایل معتبر وارد کنید.');
 return raw;
}
export function emailOf(value:unknown){
 const email=text(value,255).toLowerCase();
 const [local,domain,extra]=email.split('@');
 check(email.length<255&&local?.length<=64&&/^[a-z0-9_+%-]+(?:\.[a-z0-9_+%-]+)*$/.test(local)&&domain&&!extra&&/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain),'ایمیل معتبر وارد کنید.');
 return email;
}
function registrationIdentity(body:Record<string,unknown>){
 const first=text(body.firstName,81).normalize('NFC').replaceAll('ي','ی').replaceAll('ك','ک');
 const last=text(body.lastName,81).normalize('NFC').replaceAll('ي','ی').replaceAll('ك','ک');
 const name=/^\p{L}[\p{L}\p{M}]*(?:[ .’'\u200c-]\p{L}[\p{L}\p{M}]*)*$/u;
 check(first.length<=80&&last.length<=80&&name.test(first)&&name.test(last),'نام و نام خانوادگی معتبر وارد کنید.');
 return {first,last,phone:phoneOf(body.phone),email:emailOf(body.email)};
}

const codeHash=(id:string,code:string)=>createHmac('sha256',challengeSecret()!).update(id+':'+code).digest('hex');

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
 const account=await db().prepare('SELECT password_hash FROM researcher_accounts WHERE phone=? AND phone_verified=1').bind(phone).first<{password_hash:string|null}>();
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

type Account={id:string;phone:string;email:string;password_hash:string|null;session_version:number;phone_verified:number};
const byPhone=(phone:string)=>db().prepare('SELECT id,phone,email,password_hash,session_version FROM researcher_accounts WHERE phone=? AND phone_verified=1').bind(phone).first<Account>();

async function sendEmail(email:string,subject:string,message:string){
 const {key,from}=emailSettings();
 const reply=await fetch('https://api.resend.com/emails',{
  method:'POST',signal:AbortSignal.timeout(8000),
  headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
  body:JSON.stringify({from,to:[email],subject,text:message}),
 }).catch(()=>null);
 check(reply?.ok,'ارسال ایمیل انجام نشد. دوباره تلاش کنید.',503);
}

async function sendPasswordLink(account:{email:string;phone:string;password_hash?:string|null;phone_verified:number},recovery:boolean,proof:string){
 const url=new URL('/researcher/password',process.env.SYNAPSE_PUBLIC_ORIGIN!);
 if(account.phone_verified&&!account.password_hash)url.searchParams.set('activation','1');
 url.hash=proof;
 await sendEmail(account.email,recovery?'بازیابی رمز پژوهشگر سیناپس':'فعال‌سازی حساب پژوهشگری سیناپس','شناسه ورود شما: '+account.email+'\nپیوند یک‌بارمصرف تعیین رمز (اعتبار ۳۰ دقیقه):\n'+url.href);
}

const registrationChannel=(body:Record<string,unknown>)=>body.channel==='sms'?'sms':'email';

export async function sendRegistrationCode(body:Record<string,unknown>){
 check(researcherAccessStatus().registration,'سرویس تأیید ایمیل هنوز فعال نیست.',503);
 const {email,phone}=registrationIdentity(body);
 if(registrationChannel(body)==='sms')return sendPhoneChallenge(phone,'register');
 await publicSupportLimit('research-email-global','all',90);
 await publicSupportLimit('research-email-send',email,3);
 const id=randomUUID(),code=String(randomInt(100000,1000000));
 const binding=hash(email+':'+phone);
 await db().prepare('DELETE FROM researcher_phone_challenges WHERE expires_at<?').bind(Date.now()).run();
 await db().prepare('INSERT INTO researcher_phone_challenges(id,phone,purpose,code_hash,expires_at) VALUES(?,?,?,?,?)').bind(id,binding,'register_email',codeHash(id,code),Date.now()+900000).run();
 await sendEmail(email,'کد ثبت‌نام پژوهشگران سیناپس','کد تأیید شما: '+code+' — اعتبار: ۱۵ دقیقه');
 return id;
}

export async function verifyRegistration(body:Record<string,unknown>,consume:boolean){
 const {phone,email}=registrationIdentity(body);
 if(registrationChannel(body)==='sms'){await verifyPhone(body,'register',consume);return 1;}
 check(researcherAccessStatus().registration,'سرویس تأیید ایمیل هنوز فعال نیست.',503);
 const id=text(body.challenge,38),code=digits(text(body.code,8));
 check(/^[0-9a-f-]{36}$/.test(id)&&/^\d{6}$/.test(code),'کد تأیید معتبر وارد کنید.');
 await publicSupportLimit('research-code-attempt',id,8);
 await publicSupportLimit('research-email-attempt',email,15);
 const query=consume?'DELETE FROM researcher_phone_challenges WHERE id=? AND phone=? AND purpose=? AND code_hash=? AND expires_at>? RETURNING id':'SELECT id FROM researcher_phone_challenges WHERE id=? AND phone=? AND purpose=? AND code_hash=? AND expires_at>?';
 const row=await db().prepare(query).bind(id,hash(email+':'+phone),'register_email',codeHash(id,code),Date.now()).first();
 check(row,'کد تأیید نادرست یا منقضی است.',401);
 return 0;
}

export async function sendResearcherEmailLoginCode(input:unknown){
 check(researcherAccessStatus().registration,'سرویس رمز یک‌بارمصرف ایمیلی هنوز فعال نیست.',503);
 const email=emailOf(input);
 await publicSupportLimit('research-email-global','all',90);
 await publicSupportLimit('research-email-send',email,3);
 const id=randomUUID(),code=String(randomInt(100000,1000000));
 const account=await db().prepare('SELECT password_hash FROM researcher_accounts WHERE email=?').bind(email).first<Account>();
 if(!account?.password_hash)return id;
 await db().prepare('DELETE FROM researcher_phone_challenges WHERE expires_at<?').bind(Date.now()).run();
 await db().prepare('INSERT INTO researcher_phone_challenges(id,phone,purpose,code_hash,expires_at) VALUES(?,?,?,?,?)').bind(id,hash(email),'login_email',codeHash(id,code),Date.now()+300000).run();
 await sendEmail(email,'رمز یک‌بارمصرف ورود به سیناپس','کد ورود شما: '+code+' — اعتبار: ۵ دقیقه');
 return id;
}

async function verifyResearcherEmailLogin(body:Record<string,unknown>,email:string){
 check(researcherAccessStatus().registration,'سرویس رمز یک‌بارمصرف ایمیلی هنوز فعال نیست.',503);
 const id=text(body.challenge,38),code=digits(text(body.code,8));
 check(/^[0-9a-f-]{36}$/.test(id)&&/^\d{6}$/.test(code),'کد ورود معتبر وارد کنید.');
 await publicSupportLimit('research-code-attempt',id,8);
 const row=await db().prepare('DELETE FROM researcher_phone_challenges WHERE id=? AND phone=? AND purpose=? AND code_hash=? AND expires_at>? RETURNING id').bind(id,hash(email),'login_email',codeHash(id,code),Date.now()).first();
 check(row,'کد ورود نادرست یا منقضی است.',401);
}

export async function completeResearcherRegistration(body:Record<string,unknown>){
 const {first,last,phone,email}=registrationIdentity(body);
 const password=typeof body.password==='string'?body.password:'';
 check(password.length>=12&&password.length<=128,'رمز باید بین ۱۲ و ۱۲۸ نویسه باشد.');
 check(body.accepted===true,'پذیرش شرایط استفاده الزامی است.');
 await verifyRegistration({...body,channel:'email'},true);
 const salt=randomBytes(24).toString('hex');
 const passwordHash=salt+':'+(await derive(password,salt)).toString('hex');
 const account=await db().prepare(`INSERT INTO researcher_accounts
  (id,phone,email,first_name,last_name,profile,accepted_at,password_hash,phone_verified)
  VALUES (?,?,?,?,?,?,?,?,0)
  ON CONFLICT DO NOTHING
  RETURNING id`).bind(randomUUID(),phone,email,first,last,'{}',Date.now(),passwordHash).first();
 const pending=account?null:await db().prepare(`UPDATE researcher_accounts SET password_hash=?,
  activation_hash=NULL,activation_expires=NULL,session_version=session_version+1
  WHERE email=? AND phone=? AND password_hash IS NULL AND phone_verified=0 RETURNING id`)
  .bind(passwordHash,email,phone).first();
 check(account||pending,'ساخت حساب انجام نشد. اگر حساب دارید، وارد شوید یا رمز خود را بازیابی کنید.',409);
}

export async function registerResearcher(body:Record<string,unknown>){
 check(researcherAccessStatus().registration,'سرویس تأیید ایمیل هنوز فعال نیست.',503);
 const {first,last,phone,email}=registrationIdentity(body);
 check(first&&last&&body.accepted===true,'نام، نام خانوادگی و پذیرش شرایط الزامی است.');
 const profile=JSON.stringify({activity:text(body.activity,80),degree:text(body.degree,100),organization:text(body.organization,160),field:text(body.field,160),previous:body.previous===true,reference:body.previous===true?text(body.reference,100):''});
 const phoneVerified=await verifyRegistration(body,true);
 const id=randomUUID(),proof=token(),now=Date.now();
 const created=await db().prepare('INSERT INTO researcher_accounts(id,phone,email,first_name,last_name,profile,accepted_at,activation_hash,activation_expires,phone_verified) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING RETURNING id').bind(id,phone,email,first,last,profile,now,hash(proof),now+1800000,phoneVerified).first();
 // A newly verified email can resume the same unfinished registration.
 const pending=!created&&registrationChannel(body)==='email'
  ?await db().prepare('UPDATE researcher_accounts SET activation_hash=?,activation_expires=? WHERE email=? AND phone=? AND password_hash IS NULL RETURNING phone_verified').bind(hash(proof),now+1800000,email,phone).first<Pick<Account,'phone_verified'>>()
  :null;
 check(created||pending,'ساخت حساب انجام نشد. برای حساب موجود از بازیابی استفاده کنید.',409);
 await sendPasswordLink({email,phone,phone_verified:pending?.phone_verified??phoneVerified},false,proof);
 const template=process.env.SYNAPSE_RESEARCHER_SMS_WELCOME_TEMPLATE;
 if(template&&phoneVerified)await sms(phone,'SYNAPSE',template).catch(()=>console.warn('Researcher welcome SMS unavailable'));
}

export async function recoverResearcher(email:string, reportDeliveryFailure=false){
 check(researcherAccessStatus().recovery,'بازیابی ایمیلی هنوز فعال نیست.',503);
 await publicSupportLimit('research-recovery-global','all',90);
 await publicSupportLimit('research-recovery',email,3);
 const proof=token();
 const account=await db().prepare('UPDATE researcher_accounts SET activation_hash=?,activation_expires=? WHERE email=? RETURNING id,email,phone,password_hash,phone_verified').bind(hash(proof),Date.now()+1800000,email).first<Account>();
 if(account){
  const delivery=sendPasswordLink(account,true,proof);
  if(reportDeliveryFailure)await delivery;
  else await delivery.catch(()=>console.warn('Researcher recovery email unavailable'));
 }
}

async function derive(password:string,salt:string){return Buffer.from(await scryptAsync(password,salt,64) as Buffer);}
async function passwordLinkAccount(proof:string){
 check(/^[\w-]{43}$/.test(proof),'پیوند معتبر نیست.',400);
 const row=await db().prepare('SELECT id,phone,password_hash,phone_verified FROM researcher_accounts WHERE activation_hash=? AND activation_expires>?').bind(hash(proof),Date.now()).first<Account>();
 check(row,'پیوند نامعتبر، استفاده‌شده یا منقضی است.',400);
 return row!;
}

export async function activationCode(proof:string,phone:string){
 const row=await passwordLinkAccount(proof);
 check(row.phone_verified&&!row.password_hash&&row.phone===phone,'شماره موبایل با حساب مطابقت ندارد.',400);
 return sendPhoneChallenge(phone,'activate');
}

export async function setResearcherPassword(proof:string,password:string,body:Record<string,unknown>){
 check(/^[\w-]{43}$/.test(proof),'پیوند معتبر نیست.',400);
 check(password.length>=12&&password.length<=128,'رمز باید بین ۱۲ و ۱۲۸ نویسه باشد.');
 await publicSupportLimit('research-password-set-global','all',120);
 const account=await passwordLinkAccount(proof);
 if(account.phone_verified&&!account.password_hash){
  check(phoneOf(body.phone)===account.phone,'شماره موبایل با حساب مطابقت ندارد.');
  await verifyPhone(body,'activate',true);
 }
 const salt=randomBytes(24).toString('hex');
 const row=await db().prepare('UPDATE researcher_accounts SET password_hash=?,activation_hash=NULL,activation_expires=NULL,session_version=session_version+1 WHERE activation_hash=? AND activation_expires>? RETURNING id,session_version').bind(salt+':'+(await derive(password,salt)).toString('hex'),hash(proof),Date.now()).first<Pick<Account,'id'|'session_version'>>();
 check(row,'پیوند نامعتبر، استفاده‌شده یا منقضی است.',400);
 return account.password_hash ? null : createResearcherSession(row!,'activation');
}

export async function changeResearcherPassword(accountId:string,email:string,body:Record<string,unknown>){
 const current=typeof body.currentPassword==='string'?body.currentPassword:'';
 const next=typeof body.newPassword==='string'?body.newPassword:'';
 check(next.length>=12&&next.length<=128&&next!==current,'رمز جدید باید متفاوت و بین ۱۲ تا ۱۲۸ نویسه باشد.');
 check(current.length>=12&&current.length<=128,'رمز فعلی صحیح نیست.');
 await publicSupportLimit('research-login-global','all',120);
 await publicSupportLimit('research-login',email,8);
 const row=await db().prepare('SELECT password_hash,session_version FROM researcher_accounts WHERE id=?').bind(accountId).first<Pick<Account,'password_hash'|'session_version'>>();
 const [oldSalt,oldDigest]=row?.password_hash?.split(':')??[];
 check(oldSalt&&/^[a-f0-9]{128}$/i.test(oldDigest||''),'رمز فعلی صحیح نیست.');
 check(timingSafeEqual(await derive(current,oldSalt),Buffer.from(oldDigest,'hex')),'رمز فعلی صحیح نیست.');
 const salt=randomBytes(24).toString('hex');
 const updated=await db().prepare(`UPDATE researcher_accounts SET password_hash=?,activation_hash=NULL,activation_expires=NULL,
  session_version=session_version+1 WHERE id=? AND password_hash=? AND session_version=? RETURNING id`)
  .bind(salt+':'+(await derive(next,salt)).toString('hex'),accountId,row!.password_hash,row!.session_version).first();
 check(updated,'رمز حساب تغییر کرده است. دوباره وارد شوید.',409);
}

export async function researcherLogin(body:Record<string,unknown>,otp:boolean){
 const identifier=text(body.phone,255);
 const email=identifier.includes('@')?emailOf(identifier):null;
 const key=email||phoneOf(identifier);
 await publicSupportLimit('research-login-global','all',120);
 await publicSupportLimit('research-login',key,8);
 const account=email?await db().prepare('SELECT id,password_hash,session_version FROM researcher_accounts WHERE email=?').bind(email).first<Account>():await byPhone(key);
 if(otp){
  if(email)await verifyResearcherEmailLogin(body,email);
  else await verifyPhone(body,'login',true);
 }
 else{
  const password=typeof body.password==='string'?body.password:'';
  check(password.length>=12&&password.length<=128,'ایمیل، شماره موبایل یا رمز عبور صحیح نیست.',401);
  const [salt,expected]=(account?.password_hash||'dummy:'+('0'.repeat(128))).split(':');
  check(timingSafeEqual(await derive(password,salt),Buffer.from(expected,'hex')),'ایمیل، شماره موبایل یا رمز عبور صحیح نیست.',401);
 }
 check(account?.password_hash,'حساب فعال نیست یا اطلاعات ورود صحیح نیست.',401);
 return createResearcherSession(account!,otp?(email?'email_code':'sms_code'):'password');
}

type LoginMethod='password'|'email_code'|'sms_code'|'activation';

async function createResearcherSession(account:Pick<Account,'id'|'session_version'>,method:LoginMethod){
 const session=token(),now=Date.now();
 const store=db();
 const results=await store.batch([
  store.prepare('DELETE FROM researcher_sessions WHERE expires_at<?').bind(now),
  store.prepare(`INSERT INTO researcher_sessions(token_hash,account_id,session_version,expires_at)
   SELECT ?,id,session_version,? FROM researcher_accounts WHERE id=? AND session_version=?`)
   .bind(hash(session),now+sessionAge*1000,account.id,account.session_version),
  store.prepare(`INSERT INTO researcher_login_history(id,account_id,logged_in_at,method)
   SELECT ?,?,?,? WHERE changes()=1`).bind(randomUUID(),account.id,now,method),
 ]);
 check(results[1].meta.changes===1,'اطلاعات ورود تغییر کرده است. دوباره وارد شوید.',409);
 return session;
}

export async function revokeResearcherSession(){
 const session=(await cookies()).get(researcherCookie)?.value;
 if(session&&/^[\w-]{43}$/.test(session))await db().prepare('DELETE FROM researcher_sessions WHERE token_hash=?').bind(hash(session)).run();
}

export function researcherContact(account:{profile:string;phone:string;email:string;first_name?:string;last_name?:string}){
 let profile;
 try{profile=JSON.parse(account.profile||'{}');}catch{profile={};}
 return {
  displayName: text(profile?.displayName,100)||[account.first_name,account.last_name].filter(Boolean).join(' '),
  organization: text(profile?.organization,160),
  field: text(profile?.field,160),
  bio: text(profile?.bio,1000),
  contactPhone: typeof profile?.contactPhone==='string'?profile.contactPhone:account.phone,
  contactEmail: typeof profile?.contactEmail==='string'?profile.contactEmail:account.email,
  avatar: typeof profile?.avatar==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(profile.avatar)?profile.avatar:'',
 };
}

function validatedAvatar(avatar:unknown):string{
 check(typeof avatar==='string'&&avatar.length<=96000&&(!avatar||/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/=]+$/.test(avatar)),'عکس نمایه معتبر نیست.');
 return avatar as string;
}

export async function updateResearcherAvatar(id:string,avatar:unknown){
 await db().prepare("UPDATE researcher_accounts SET profile=json_set(profile,'$.avatar',?) WHERE id=?").bind(validatedAvatar(avatar),id).run();
}

export async function updateResearcherContact(id:string,body:Record<string,unknown>){
 const phone=phoneOf(body.contactPhone),email=emailOf(body.contactEmail);
 const fields:Record<string,string>={contactPhone:phone,contactEmail:email};
 if(body.displayName!==undefined){
  const name=text(body.displayName,100);
  check(name,'نام نمایشی را وارد کنید.');
  Object.assign(fields,{displayName:name,organization:text(body.organization,160),field:text(body.field,160),bio:text(body.bio,1000)});
 }
 if(body.avatar!==undefined)fields.avatar=validatedAvatar(body.avatar);
 const keys=Object.keys(fields);
 await db().prepare('UPDATE researcher_accounts SET profile=json_set(profile,'+keys.map(()=> '?,?').join(',')+') WHERE id=?')
  .bind(...keys.flatMap(key=>['$.'+key,fields[key]]),id).run();
}

export async function researcherIdentity(){
 const session=(await cookies()).get(researcherCookie)?.value;
 if(!session||!(/^[\w-]{43}$/.test(session)))return null;
 return db().prepare('SELECT a.id,a.first_name,a.last_name,a.email,a.phone,a.phone_verified,a.profile FROM researcher_sessions s JOIN researcher_accounts a ON a.id=s.account_id AND a.session_version=s.session_version WHERE s.token_hash=? AND s.expires_at>?').bind(hash(session),Date.now()).first<{id:string;first_name:string;last_name:string;email:string;phone:string;phone_verified:number;profile:string}>();
}
