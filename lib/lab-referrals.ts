import {jobMetadata, laboratoryDomains} from './laboratory-center-policy';
import {canCoordinate} from './lab-execution-policy';
import {db} from './staff-server';

function invoiceKey(value: unknown) {
  return String(value ?? '').trim().replace(/[۰-۹٠-٩]/g, digit =>
    String(digit.charCodeAt(0) - (digit <= '٩' ? 0x660 : 0x6f0)));
}

export async function readLabReferrals(user: any, domainId: string | null, jobs: any[]) {
  const domain = laboratoryDomains.find(entry => entry.id === domainId);
  if (!domain || (!user.laboratory && !canCoordinate(user))) return [];
  const labs = await db().prepare(
    'SELECT id,name,areas FROM laboratories' + (user.laboratory ? ' WHERE id=?' : '')
  ).bind(...(user.laboratory ? [user.laboratoryId] : [])).all<{id: string; name: string; areas: string}>();
  const labIds = new Map(labs.results.filter(lab =>
    JSON.parse(lab.areas).some((area: string) => domain.areas.includes(area))
  ).map(lab => [lab.id, lab.name]));
  if (!labIds.size) return [];

  const projectLabs=new Set(jobs.filter(job=>jobMetadata(job).mother_project)
   .map(job=>JSON.stringify([jobMetadata(job).mother_project,job.laboratory_id])));
  const links=await db().prepare(`SELECT DISTINCT json_extract(source_labels,'$.researcher_sample_sheet_id') sheet_id,
   json_extract(routing,'$.laboratoryProjectId') project_id
   FROM ops_items WHERE archived_at IS NULL AND json_extract(source_labels,'$.researcher_sample_sheet_id') IS NOT NULL
   AND json_extract(routing,'$.laboratoryProjectId') IS NOT NULL`).all<{sheet_id:string;project_id:string}>();
  const linked=new Map<string,Set<string>>();
  for(const entry of links.results){
   if(!linked.has(entry.sheet_id))linked.set(entry.sheet_id,new Set());
   linked.get(entry.sheet_id)!.add(entry.project_id);
  }

  const {results} = await db().prepare(
    'SELECT id,sheet,assigned_lab_id,updated_at FROM researcher_sample_sheets ' +
    'WHERE deleted_at IS NULL AND assigned_lab_id IN (SELECT value FROM json_each(?)) ' +
    'ORDER BY updated_at DESC LIMIT 1000'
  ).bind(JSON.stringify([...labIds.keys()])).all<{
    id: string; sheet: string; assigned_lab_id: string; updated_at: string;
  }>();
  return results.map(row => {
    const sheet = JSON.parse(row.sheet);
    const invoice = invoiceKey(sheet.invoice);
    const matches=sheet.projectId?new Set<string>([sheet.projectId]):linked.get(row.id);
    const projectId=matches?.size===1?[...matches][0]:null;
    return {
      id: row.id,
      invoice,
      labId: row.assigned_lab_id,
      laboratory: labIds.get(row.assigned_lab_id),
      updatedAt: row.updated_at,
      projectId: projectId&&projectLabs.has(JSON.stringify([projectId,row.assigned_lab_id]))?projectId:null,
      items: (sheet.samples ?? []).map(({code, name}: {code: string; name: string}) => ({code, name})),
    };
  });
}
