import {db} from './staff-server';

// A staff form stores the case ID. A researcher form can also be linked by its
// authenticated intake request. Matching a display invoice alone is ambiguous.
const normalizedInvoice=(sql:string)=>[...'۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩'].reduce((expr,digit,index)=>
 "replace("+expr+",'"+digit+"','"+(index%10)+"')", "lower(trim("+sql+"))");
export const caseSampleSheetScope = "(COALESCE(json_extract(sheet,'$.projectId'),'')=? OR ("+
 "COALESCE(json_extract(sheet,'$.projectId'),'')='' AND (EXISTS ("+
 "SELECT 1 FROM ops_items o WHERE o.archived_at IS NULL AND json_extract(o.routing,'$.laboratoryProjectId')=? "+
 "AND json_extract(o.source_labels,'$.researcher_sample_sheet_id')=researcher_sample_sheets.id "+
 "AND ('researcher:' || json_extract(o.source_labels,'$.researcher_account_id'))=researcher_sample_sheets.created_by) OR EXISTS ("+
 "SELECT 1 FROM staff_work_details w JOIN researcher_accounts a "+
 "ON a.email=json_extract(w.details,'$.mother.researcher_portal.email') AND a.password_hash IS NOT NULL "+
 "WHERE w.record_id=? AND ('researcher:' || a.id)=researcher_sample_sheets.created_by "+
 "AND COALESCE(json_extract(w.details,'$.mother.researcher_portal.account_id'),'') IN ('',a.id) "+
 "AND trim(COALESCE(json_extract(w.details,'$.mother.invoice_number'),''))!='' "+
 "AND "+normalizedInvoice("json_extract(w.details,'$.mother.invoice_number')")+"="+normalizedInvoice("json_extract(researcher_sample_sheets.sheet,'$.invoice')")+"))))";

export async function caseSampleSheetExists(projectId:string,sheetId:string){
 return !!await db().prepare('SELECT id FROM researcher_sample_sheets WHERE id=? AND deleted_at IS NULL AND '+caseSampleSheetScope)
  .bind(sheetId,projectId,projectId,projectId).first();
}
