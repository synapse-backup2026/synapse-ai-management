import {check} from './integration-store';
import {motherProject} from './laboratory-mother';
import {registeredResearcherOwners} from './researcher-cases';
import {db} from './staff-server';

const pageSize=20;
type Login={id:string;logged_in_at:number;method:'password'|'email_code'|'sms_code'|'activation'};

export async function readResearcherLoginHistory(user:{manager?:boolean;laboratory?:boolean}|null,params:URLSearchParams){
 check(user?.manager&&!user.laboratory,'تاریخچهٔ ورود فقط برای مدیریت قابل مشاهده است.',403);
 const projectId=params.get('id')||'';
 check(projectId&&projectId.length<=180,'شناسهٔ پرونده معتبر نیست.');
 const before=params.get('before')||'';
 const cursor=/^(\d{1,15}):([a-f0-9-]{36})$/i.exec(before);
 check(!before||cursor,'شناسهٔ صفحهٔ تاریخچه معتبر نیست.');
 const project=await motherProject(user,projectId);
 const sentOrders=await registeredResearcherOwners(projectId);
 const reservation=project.details.mother.researcher_portal;
 if(sentOrders.length>1)return {status:'ambiguous' as const};
 if(!sentOrders.length&&!reservation?.email)return {status:'unlinked' as const};

 const store=db();
 const accountQuery=`SELECT id,email,accepted_at,
  (password_hash IS NOT NULL AND password_hash<>'') AS active,
  (SELECT MAX(h.logged_in_at) FROM researcher_login_history h WHERE h.account_id=researcher_accounts.id) AS last_login
  FROM researcher_accounts WHERE `;
 const account=await (sentOrders.length
  ?store.prepare(accountQuery+'id=?').bind(sentOrders[0].account)
  :store.prepare(accountQuery+"email=? AND (?='' OR id=?)").bind(reservation.email,reservation.account_id||'',reservation.account_id||'')
 ).first<{id:string;email:string;accepted_at:number;active:boolean;last_login:number|null}>();
 if(!account)return {status:'unregistered' as const,email:reservation?.email};
 if(!account.active)return {status:'inactive' as const,email:account.email,registeredAt:Number(account.accepted_at)};

 const base=`SELECT id,logged_in_at,method FROM researcher_login_history WHERE account_id=?`;
 const pageOrder=' ORDER BY logged_in_at DESC,id DESC LIMIT ?';
 const statement=cursor
  ?store.prepare(base+' AND (logged_in_at<? OR (logged_in_at=? AND id<?))'+pageOrder)
   .bind(account.id,Number(cursor[1]),Number(cursor[1]),cursor[2],pageSize+1)
  :store.prepare(base+pageOrder).bind(account.id,pageSize+1);
 const result=(await statement.all<Login>()).results;
 const page=result.slice(0,pageSize),last=page.at(-1);
 return {
  status:'active' as const,email:account.email,registeredAt:Number(account.accepted_at),
  lastLogin:account.last_login===null?null:Number(account.last_login),
  history:page.map(login=>({id:login.id,at:Number(login.logged_in_at),method:login.method})),
  next:last&&result.length>pageSize?last.logged_in_at+':'+last.id:null,
 };
}
