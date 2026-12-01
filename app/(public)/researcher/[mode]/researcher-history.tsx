import {db} from '../../../../lib/staff-server';
import {responsibilityLabel} from '../../../../lib/unified-intake-taxonomy';
import styles from '../../public.module.css';

type IntakeRow={
 id:string; title:string; kind:string; created_at:string; status:string;
 role:string|null; subtype:string; reference:string; receipt:string|null;
};

const kinds:Record<string,string>={order:'سفارش خدمات',sample:'برگهٔ تحویل نمونه',ticket:'تیکت پشتیبانی'};
const date=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{dateStyle:'medium',timeZone:'Asia/Tehran'});

export async function ResearcherHistory({accountId,ordersOnly=false}:{accountId:string;ordersOnly?:boolean}){
 let rows:IntakeRow[];
 try{
  const result=await db().prepare(`
   SELECT * FROM (
    SELECT o.id,o.title,
     CASE WHEN json_extract(o.source_labels,'$.researcher_sample_sheet_id') IS NOT NULL THEN 'sample'
          WHEN json_extract(o.source_labels,'$.website_form')='research_order' THEN 'order' ELSE 'ticket' END AS kind,
     o.created_at,COALESCE(NULLIF(o.request_state,''),o.status) AS status,
     json_extract(o.routing,'$.ownerRole') AS role,o.subtype,o.reference,
     CAST(r.number+100000 AS TEXT) AS receipt
    FROM ops_items o LEFT JOIN researcher_ticket_receipts r ON r.ticket_id=o.id
    WHERE o.archived_at IS NULL AND json_extract(o.source_labels,'$.researcher_account_id')=?
    UNION ALL
    SELECT s.id,'برگهٔ تحویل نمونه','sample',s.updated_at,'saved',NULL,'',
     COALESCE(json_extract(s.sheet,'$.invoice'),''),NULL
    FROM researcher_sample_sheets s
    WHERE s.created_by=? AND s.deleted_at IS NULL AND NOT EXISTS (
     SELECT 1 FROM ops_items o WHERE json_extract(o.source_labels,'$.researcher_account_id')=?
      AND json_extract(o.source_labels,'$.researcher_sample_sheet_id')=s.id
    )
   ) AS history WHERE (?=0 OR kind='order')
   ORDER BY created_at DESC LIMIT 100
  `).bind(accountId,'researcher:'+accountId,accountId,ordersOnly?1:0).all<IntakeRow>();
  rows=result.results;
 }catch(error){
  console.error('Unable to load researcher intake history',error);
  return <p role="alert">بارگذاری سوابق انجام نشد. صفحه را دوباره باز کنید.</p>;
 }
 if(!rows.length)return <p>{ordersOnly?'سفارشی از این حساب ثبت نشده است.':'هنوز تیکت، نمونه یا سفارشی در این حساب ثبت نشده است.'}</p>;
 return <div className={styles.researcherTable}>
  <table>
   <thead><tr><th>نوع</th><th>عنوان</th><th>زمان ثبت</th><th>مسئولیت</th><th>وضعیت</th><th>جزئیات</th></tr></thead>
   <tbody>{rows.map(row=><tr key={row.kind+':'+row.id}>
    <td>{kinds[row.kind]}</td><td>{row.title}</td><td>{date.format(new Date(row.created_at))}</td>
    <td>{(row.role&&responsibilityLabel(row.role))||'—'}</td>
    <td>{['closed','done'].includes(row.status)?'بسته‌شده':row.status==='awaiting_assignment'?'در انتظار تعیین مسئول':row.status==='saved'?'ثبت‌شده':'در حال پیگیری'}</td>
    <td><details><summary>مشاهدهٔ جزئیات</summary>{row.subtype&&<p>{row.subtype}</p>}
     <p>کد پیگیری <bdi>{row.receipt||row.id}</bdi></p>
     {row.reference&&<p>شماره مرجع <bdi>{row.reference}</bdi></p>}
    </details></td>
   </tr>)}</tbody>
  </table>
 </div>;
}
