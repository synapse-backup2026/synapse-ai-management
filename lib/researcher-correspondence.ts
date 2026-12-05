import {db} from './staff-server';

export async function readResearcherCorrespondence(accountId:string,portalOnly=false){
 const result=await db().prepare(`
  SELECT c.id,o.id AS request_id,c.channel,o.title,c.created_at,c.direction,c.body,CAST(r.number+100000 AS TEXT) AS tracking_code
  FROM ops_communications c
  JOIN ops_items o ON o.id=c.request_id
  JOIN researcher_accounts a ON a.id=?
  LEFT JOIN researcher_ticket_receipts r ON r.ticket_id=o.id
  WHERE o.archived_at IS NULL
   AND json_extract(o.source_labels,'$.researcher_account_id')=a.id
   AND (json_extract(o.source_labels,'$.ticket_researcher_form')='1'
    OR json_extract(o.source_labels,'$.website_form')='research_order'
    OR json_extract(o.source_labels,'$.researcher_sample_sheet_id') IS NOT NULL)
   AND (
    (c.direction='inbound' AND c.channel='website' AND LOWER(TRIM(c.sender))=LOWER(TRIM(a.email)))
    OR (c.direction='outbound' AND c.channel='gmail' AND c.delivery_status='sent'
        AND c.message_id<>'' AND LOWER(TRIM(c.recipient))=LOWER(TRIM(a.email)))
    OR (c.direction='outbound' AND c.channel='website' AND c.delivery_status='sent'
        AND c.recipient='researcher:'||a.id AND c.message_id LIKE 'portal:%'
        AND json_extract(c.metadata,'$.portal_account_id')=a.id
        AND json_extract(o.source_labels,'$.ticket_researcher_form')='1')
   )
   ${portalOnly?"AND c.direction='outbound' AND c.channel='website'":''}
  ORDER BY c.created_at DESC,c.id
 `).bind(accountId).all<{id:string;request_id:string;channel:string;title:string;created_at:string;direction:string;body:string;tracking_code:string|null}>();
 return result.results;
}
