import {researcherOrderReport} from '../public/researcher-order-report.mjs';

export type OrderReportRow = [label: string, value: string];

export function storedResearcherOrderReport(raw: unknown): OrderReportRow[] {
 if(typeof raw!=='string')return [];
 try{return researcherOrderReport(JSON.parse(raw));}
 catch{return [];}
}
