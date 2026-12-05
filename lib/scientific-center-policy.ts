import {unifiedIntakeCategories} from './unified-intake-taxonomy.ts';

export const scienceGroups = unifiedIntakeCategories.filter(category => category.group === 'consultation');
export const scienceSources = [
 {id:'ticket', title:'تیکت و پشتیبانی'},
 {id:'request', title:'ثبت درخواست'},
 {id:'order', title:'فاکتورها و سفارش‌ها'},
 {id:'sample', title:'نمونه‌های تحویلی'},
 {id:'lab', title:'آزمایشگاه', description:'تحت کنترل مسئول فنی پروژه'},
 {id:'results', title:'نتایج و گزارش‌ها'},
] as const;
export type ScienceSource = typeof scienceSources[number]['id'];

export type ScientificRow = {
 id:string;
 title:string;
 client:string;
 reference:string;
 category:string;
 topic:string;
 assignee:string;
 role:string;
 status:string;
 priority:string;
 due:string;
 created:string;
 updated:string;
 sources:ScienceSource[];
 ticketUrl?:string;
 caseUrl?:string;
};

export function attachScientificCases(operations:ScientificRow[], cases:Array<ScientificRow & {operationId:string}>) {
 const combined = operations.map(row=>({...row}));
 const byOperation = new Map(combined.map(row=>[row.id,row]));
 for(const row of cases) {
  const {operationId, ...safeRow} = row;
  const operation = byOperation.get(operationId);
  if(!operation || operation.caseUrl) {
   combined.push(safeRow);
   continue;
  }
  operation.caseUrl=row.caseUrl;
  operation.sources=[...new Set([...operation.sources,...row.sources])];
 }
 return combined.sort((a,b)=>b.updated.localeCompare(a.updated)||a.id.localeCompare(b.id));
}

export function scienceCounters(rows:ScientificRow[], today:string) {
 return {
  open:rows.filter(r=>!['closed','approved'].includes(r.status)).length,
  new:rows.filter(r=>r.status==='open').length,
  action:rows.filter(r=>r.status==='doing'||(r.due&&r.due<today&&!['closed','approved'].includes(r.status))).length,
  waiting:rows.filter(r=>r.status==='waiting').length,
  review:rows.filter(r=>r.status==='review').length,
 };
}
