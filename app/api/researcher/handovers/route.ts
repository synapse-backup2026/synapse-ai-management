import {researcherIdentity} from '../../../../lib/researcher-access';
import {researcherHandoverScope} from '../../../../lib/researcher-cases';
import {parseHandover} from '../../../../lib/researcher-handover-policy';
import {limitedText} from '../../../../lib/integration-store';
import {supportUuid} from '../../../../lib/public-support';
import {db,json,mutationAllowed} from '../../../../lib/staff-server';

async function scope(req:Request){
 const query=new URL(req.url).searchParams;
 const caseId=query.get('case')||'',projectId=query.get('project')||'';
 const account=await researcherIdentity();
 if(!account)return {error:json({detail:'ابتدا وارد حساب پژوهشگری شوید.'},401)} as const;
 if(!caseId||caseId.length>180||projectId.length>180)return {error:json({detail:'شناسهٔ پرونده معتبر نیست.'},400)} as const;
 const allowed=await researcherHandoverScope(account.id,caseId,projectId);
 if(!allowed)return {error:json({detail:'پرونده در دسترس نیست.'},404)} as const;
 return {accountId:account.id,caseId,projectId,...allowed} as const;
}

export async function GET(req:Request){
 const target=await scope(req);
 if(target.error)return target.error;
 const rows=await db().prepare(`SELECT id,payload FROM researcher_case_handovers
  WHERE account_id=? AND case_id=? AND project_id IN (?, '') ORDER BY created_at DESC,id`)
  .bind(target.accountId,target.caseId,target.projectId).all<{id:string;payload:string}>();
 return json({writable:target.writable,rows:rows.results.map(row=>({...JSON.parse(row.payload),id:row.id}))});
}

export async function POST(req:Request){
 if(!mutationAllowed(req))return json({detail:'درخواست نامعتبر است.'},403);
 const target=await scope(req);
 if(target.error)return target.error;
 if(!target.writable)return json({detail:'این پرونده بسته شده است.'},409);
 const id=req.headers.get('Idempotency-Key')||'';
 if(!supportUuid.test(id))return json({detail:'شناسهٔ ثبت معتبر نیست.'},400);
 let input;
 try{input=JSON.parse(await limitedText(req,8192));}
 catch(error){return json({detail:'اطلاعات تحویل معتبر نیست.'},(error as {status?:number}).status||400);}
 const data=input&&typeof input==='object'&&!Array.isArray(input)?parseHandover(input,target.labs):null;
 if(!data)return json({detail:'مشخصات نمونه و اطلاعات تحویل را بررسی کنید.'},400);
 const args=[target.accountId,target.caseId,target.projectId,id] as const;
 const payload=JSON.stringify(data);
 await db().prepare(`INSERT INTO researcher_case_handovers(account_id,case_id,project_id,id,payload,created_at)
  VALUES(?,?,?,?,?,?) ON CONFLICT(account_id,case_id,project_id,id) DO NOTHING`)
  .bind(...args,payload,new Date().toISOString()).run();
 const row=await db().prepare(`SELECT payload FROM researcher_case_handovers WHERE account_id=? AND case_id=? AND project_id=? AND id=?`)
  .bind(...args).first<{payload:string}>();
 if(row?.payload!==payload)return json({detail:'این شناسه قبلاً برای ثبت دیگری استفاده شده است.'},409);
 return json({...data,id});
}
