import {intakeDefaultResponsibility,unifiedIntakeCategories} from './unified-intake-taxonomy.ts';

export const scienceGroups = unifiedIntakeCategories.filter(category => category.group === 'consultation');
export const ticketDesks = {
 science:{title:'مدیریت تیکت‌های علمی',path:'/work/science'},
 'ticket-support':{title:'مدیریت تیکت‌های پشتیبانی',path:'/work/ticket-support'},
 'ticket-finance':{title:'مدیریت تیکت‌های مالی',path:'/work/ticket-finance'},
} as const;
export type TicketDesk = keyof typeof ticketDesks;
export const requestGroupLabels:Record<TicketDesk,string>={
 science:'امور علمی',
 'ticket-support':'امور پشتیبانی',
 'ticket-finance':'امور مالی',
};

function ticketGroup(title:string, ...categories:string[]) {
 const entries=categories.map(id=>unifiedIntakeCategories.find(category=>category.id===id)!);
 const topics=entries.flatMap(entry=>entry.topics.map(topic=>({...topic,categoryId:entry.id})));
 if(!topics.some(topic=>/^سایر /.test(topic.title))){
  const fallback=intakeDefaultResponsibility(categories[0],'سایر موارد');
  if(fallback)topics.push({title:fallback.topic,role:fallback.role,categoryId:fallback.category});
 }
 return {id:categories[0],title,categories,topics:[...new Map(topics.map(topic=>[topic.title,topic])).values()],
  roles:[...new Set(topics.map(topic=>topic.role))]};
}
export const ticketDeskGroups = {
 science:[
  ticketGroup('مشاوره پیش از سفارش','consult_before'),
  ticketGroup('مشاوره اصلاح سفارش','consult_change'),
  ticketGroup('پیگیری و مشاوره حین اجرا','consult_execution','service_projects'),
  ticketGroup('مشاوره نتایج و گزارش','consult_results','service_results'),
 ],
 'ticket-support':[
  ticketGroup('ثبت سفارش و پذیرش نمونه','service_orders'),
  ticketGroup('امور داخلی و اداری','service_admin'),
  ticketGroup('پشتیبانی فنی و خدمات عمومی','service_it'),
 ],
 'ticket-finance':[ticketGroup('امور مالی و قراردادها','service_finance')],
};

export function ticketDeskForCategory(category:string):TicketDesk {
 if(ticketDeskGroups.science.some(group=>group.categories.includes(category)))return 'science';
 return category==='service_finance'?'ticket-finance':'ticket-support';
}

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
 phone?:string;
 email?:string;
 reference:string;
 category:string;
 topic:string;
 assignee:string;
 role:string;
 status:string;
 priority:string;
 due:string;
 created:string;
 received?:string;
 preview?:string;
 requestSource?:string;
 requestChannel?:string;
 answered?:boolean;
 awaitingAssignment?:boolean;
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

export function matchesTicketOverview(row:ScientificRow,filter:string,today:string) {
 const active=!['closed','approved'].includes(row.status);
 switch(filter){
  case 'new':return row.status==='open';
  case 'today':return active&&row.due===today;
  case 'waiting':return row.status==='waiting';
  case 'overdue':return active&&(row.priority==='urgent'||Boolean(row.due&&row.due<today));
  case 'unassigned':return active&&(row.status==='review'||(row.awaitingAssignment??!row.assignee));
  default:return true;
 }
}
