import {NextResponse} from 'next/server';
import {check,IntegrationError,limitedText} from '../../../../lib/integration-store';
import {requestOrigin} from '../../../../lib/request-origin';
import {activationCode,changeResearcherPassword,updateResearcherAvatar,completeResearcherRegistration,emailOf,phoneOf,recoverResearcher,registerResearcher,researcherCookie,researcherIdentity,updateResearcherContact,researcherLogin,revokeResearcherSession,sendPhoneChallenge,sendRegistrationCode,sendResearcherEmailLoginCode,verifyRegistration,sessionAge,setResearcherPassword,text} from '../../../../lib/researcher-access';

function json(data:Record<string,unknown>,status=200){
 return NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}});
}

function sessionResponse(session:string){
 const response=json({ok:true,signedIn:true});
 response.cookies.set(researcherCookie,session,{httpOnly:true,secure:true,sameSite:'lax',path:'/',maxAge:sessionAge});
 return response;
}

function signedOutResponse(){
 const response=json({ok:true});
 response.cookies.set(researcherCookie,'',{httpOnly:true,secure:true,sameSite:'lax',path:'/',maxAge:0});
 return response;
}

export async function POST(req:Request){
 try{
  check(req.headers.get('origin')===requestOrigin(req),'درخواست نامعتبر است.',403);
  let body:Record<string,unknown>;
  try{body=JSON.parse(await limitedText(req,100000));}catch(error){if(error instanceof IntegrationError)throw error;return json({error:'ساختار درخواست معتبر نیست.'},400);}
  check(body&&typeof body==='object'&&!Array.isArray(body),'ساختار درخواست معتبر نیست.');
  switch(body.action){
   case 'register-code':
    return json({challenge:await sendRegistrationCode(body)});
   case 'verify-register-code':
    await verifyRegistration(body,false);
    break;
   case 'login-email-code':
    return json({challenge:await sendResearcherEmailLoginCode(body.phone)});
   case 'login-code':
    return json({challenge:await sendPhoneChallenge(phoneOf(body.phone),'login')});
   case 'complete-registration':
    await completeResearcherRegistration(body);
    break;
   case 'register':
    await registerResearcher(body);
    break;
   case 'recover':
    await recoverResearcher(emailOf(body.email));
    break;
   case 'activate-code':
    return json({challenge:await activationCode(text(body.token,44),phoneOf(body.phone))});
   case 'password':{
    const session=await setResearcherPassword(text(body.token,44),typeof body.password==='string'?body.password:'',body);
    return session?sessionResponse(session):json({ok:true});
   }
   case 'otp':
   case 'login':
    return sessionResponse(await researcherLogin(body,body.action==='otp'));
   case 'profile':
   case 'profile-avatar':
   case 'change-password':
   case 'password-email':{
    const account=await researcherIdentity();
    check(account,'ابتدا وارد حساب پژوهشگری شوید.',401);
    if(body.action==='change-password'){
     await changeResearcherPassword(account!.id,account!.email,body);
     return signedOutResponse();
    }
    if(body.action==='profile')await updateResearcherContact(account!.id,body);
    else if(body.action==='profile-avatar')await updateResearcherAvatar(account!.id,body.avatar);
    else await recoverResearcher(account!.email,true);
    break;
   }
   case 'logout':{
    await revokeResearcherSession();
    return signedOutResponse();
   }
   default:return json({error:'عملیات نامعتبر است.'},400);
  }
  return json({ok:true});
 }catch(error){
  if(error instanceof IntegrationError)return json({error:error.message},error.status);
  console.error('Researcher account operation unavailable');
  return json({error:'سرویس حساب پژوهشگر موقتاً در دسترس نیست.'},503);
 }
}
