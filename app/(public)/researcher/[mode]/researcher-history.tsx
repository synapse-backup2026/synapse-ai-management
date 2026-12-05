import {readResearcherCorrespondence} from '../../../../lib/researcher-correspondence';
import {ResearcherOrderReport} from '../../../../components/researcher-order-report';
import {storedResearcherOrderReport} from '../../../../lib/researcher-order-report';
import {db} from '../../../../lib/staff-server';
import {responsibilityLabel} from '../../../../lib/unified-intake-taxonomy';
import styles from '../../public.module.css';

type IntakeRow={
 id:string; title:string; kind:string; created_at:string; status:string;
 role:string|null; subtype:string; reference:string; receipt:string|null; order_data:string|null; description:string|null;
};

const kinds:Record<string,string>={order:'سفارش خدمات',sample:'برگهٔ تحویل نمونه',ticket:'تیکت پشتیبانی'};
const date=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{dateStyle:'medium',timeZone:'Asia/Tehran'});

const serviceNames:Record<string,string>={hist:'بافت‌شناسی و پاتولوژی',mol:'مولکولی و پروتئینی',cell:'تکنیک‌های سلولی',bio:'آزمایش‌های بیوشیمی',micro:'میکروب‌شناسی'};
const orderTypes:Record<string,string>={animal:'مطالعهٔ حیوانی',consult:'مشاوره و طراحی مطالعه',lab:'خدمات آزمایشگاهی'};

function orderSubject(row:IntakeRow){
 try{
  const form=JSON.parse(row.order_data||'{}');
  const services=Array.isArray(form.services)?form.services.map((id:string)=>serviceNames[id]).filter(Boolean):[];
  return services.join('، ')||orderTypes[form.kind]||row.title;
 }catch{return row.title;}
}

export async function ResearcherHistory({accountId,kind,archive=false}:{accountId:string;kind:'order'|'sample'|'ticket';archive?:boolean}){
 let rows:IntakeRow[];
 const replies=new Map<string,Awaited<ReturnType<typeof readResearcherCorrespondence>>>();
 try{
  const result=await db().prepare(`
   SELECT * FROM (
    SELECT o.id,o.title,
     CASE WHEN json_extract(o.source_labels,'$.researcher_sample_sheet_id') IS NOT NULL THEN 'sample'
          WHEN json_extract(o.source_labels,'$.website_form')='research_order' THEN 'order' ELSE 'ticket' END AS kind,
     o.created_at,COALESCE(NULLIF(o.request_state,''),o.status) AS status,
     json_extract(o.routing,'$.ownerRole') AS role,o.subtype,o.reference,
     CAST(r.number+100000 AS TEXT) AS receipt,
     json_extract(o.source_labels,'$.scientific_order') AS order_data,
     CASE WHEN json_extract(o.source_labels,'$.website_form')='research_order' THEN o.source_body END AS description
    FROM ops_items o LEFT JOIN researcher_ticket_receipts r ON r.ticket_id=o.id
    WHERE o.archived_at IS NULL AND json_extract(o.source_labels,'$.researcher_account_id')=?
    UNION ALL
    SELECT s.id,'برگهٔ تحویل نمونه','sample',s.updated_at,'saved',NULL,'',
     COALESCE(json_extract(s.sheet,'$.invoice'),''),NULL,NULL,NULL
    FROM researcher_sample_sheets s
    WHERE s.created_by=? AND s.deleted_at IS NULL AND NOT EXISTS (
     SELECT 1 FROM ops_items o WHERE json_extract(o.source_labels,'$.researcher_account_id')=?
      AND json_extract(o.source_labels,'$.researcher_sample_sheet_id')=s.id
    )
   ) AS history WHERE kind=?
   ORDER BY created_at DESC,id
   ${archive?'':'LIMIT 100'}
  `).bind(accountId,'researcher:'+accountId,accountId,kind).all<IntakeRow>();
  rows=result.results;
  if(kind==='ticket'&&rows.length){
   const messages=await readResearcherCorrespondence(accountId,true);
   for(const message of messages.reverse()){
    const ticket=replies.get(message.request_id)||[];
    ticket.push(message);
    replies.set(message.request_id,ticket);
   }
  }
 }catch(error){
  console.error('Unable to load researcher intake history',error);
  return <p role="alert">بارگذاری سوابق انجام نشد. صفحه را دوباره باز کنید.</p>;
 }
 return <section className={styles.researcherRecords} aria-label={'سوابق '+kinds[kind]}>
  <h2>سوابق {kinds[kind]}</h2>
  {!rows.length?<p>هنوز سابقه‌ای برای این بخش ثبت نشده است.</p>:kind==='order'?<ul className={styles.researcherOrderList}>{rows.map(row=>
   <li key={row.id} id={'record-'+row.id}><details>
    <summary><bdi>{row.receipt||row.reference||row.id}</bdi><span>{orderSubject(row)}</span><strong>مشاهدهٔ جزئیات</strong></summary>
    <div><h3>{row.title}</h3><p>شناسهٔ پیگیری <bdi>{row.receipt||row.reference||row.id}</bdi></p>
     <p>تاریخ ثبت {date.format(new Date(row.created_at))}</p>
     {row.order_data?<ResearcherOrderReport rows={storedResearcherOrderReport(row.order_data)}/>:row.description&&<p className={styles.researcherDescription}>{row.description}</p>}
    </div>
   </details></li>)}</ul>:<div className={styles.researcherTable}>
  <table>
   <thead><tr><th>نوع</th><th>عنوان</th><th>زمان ثبت</th><th>مسئولیت</th><th>وضعیت</th><th>جزئیات</th></tr></thead>
   <tbody>{rows.map(row=><tr key={row.kind+':'+row.id}>
    <td>{kinds[row.kind]}</td><td>{row.title}</td><td>{date.format(new Date(row.created_at))}</td>
    <td>{(row.role&&responsibilityLabel(row.role))||'—'}</td>
    <td>{['closed','done'].includes(row.status)?'بسته‌شده':row.status==='awaiting_assignment'?'در انتظار تعیین مسئول':row.status==='saved'?'ثبت‌شده':'در حال پیگیری'}</td>
    <td><details><summary>مشاهدهٔ جزئیات</summary>{row.subtype&&<p>{row.subtype}</p>}
     <p>کد پیگیری <bdi>{row.receipt||row.id}</bdi></p>
     {row.reference&&<p>شماره مرجع <bdi>{row.reference}</bdi></p>}
     {replies.get(row.id)?.map(reply=><article key={reply.id}>
      <strong>پاسخ پژوهشکده</strong> <time dateTime={reply.created_at}>{date.format(new Date(reply.created_at))}</time>
      <p className={styles.researcherDescription} dir="auto">{reply.body}</p>
     </article>)}
    </details></td>
   </tr>)}</tbody>
  </table>
 </div>}
 </section>;
}
