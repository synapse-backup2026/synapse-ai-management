export const requestTypes:Record<string,string>={unknown:'تعیین نشده',academic:'دانشگاهی',industrial:'صنعتی',pharma:'دارویی',other:'سایر'};
export const clientKinds:Record<string,string>={unknown:'تعیین نشده',person:'شخص',university:'دانشگاه',pharma:'شرکت دارویی',company:'شرکت / سازمان',representative:'نماینده مجاز'};
export const intakeStates:Record<string,string>={unreviewed:'بررسی نشده',incomplete:'نیازمند تکمیل مدارک',complete:'اطلاعات و مدارک اولیه کامل'};
export const ticketKinds:Record<string,string>={support:'پشتیبانی',consultation:'مشاوره',documents:'مدارک تکمیلی',complaint:'شکایت',followup:'پیگیری سفارش / نتیجه'};
export const messageChannels=['gmail','website','whatsapp','telegram','bale','rubika','instagram','linkedin'];
export const ticketSQL="(direction!='visit' AND (source_type='gmail' OR channel IN ('gmail','website','whatsapp','telegram','bale','rubika','instagram','linkedin') OR (is_ticket=1 AND channel NOT IN ('phone') AND source_type!='incoming')))";
export const gmailReceptionSQL="(channel='gmail' OR source_type='gmail' OR source_key LIKE 'gmail:%' OR source_key LIKE 'legacy-route:gmail:%')";
export function isGmailReception(item:{channel?:string;source_type?:string;source_key?:string}){
 return item.channel==='gmail'||item.source_type==='gmail'||/^(legacy-route:)?gmail:/.test(item.source_key||'');
}
export function isTicket(item:any){const channel=item.channel||(item.sourceType==='gmail'||item.source_type==='gmail'?'gmail':item.sourceType==='incoming'||item.source_type==='incoming'?'phone':'manual');return item.direction!=='visit'&&channel!=='phone'&&(messageChannels.includes(channel)||!!(item.isTicket||item.is_ticket))}
export function intakeFields(b:any,previous:any={}){return {requestType:b.requestType??previous.request_type??'unknown',clientKind:b.clientKind??previous.client_kind??'unknown',organization:b.organization??previous.organization??'',representative:b.representative??previous.representative??'',intakeState:b.intakeState??previous.intake_state??'unreviewed',intakeNotes:b.intakeNotes??previous.intake_notes??'',isTicket:b.isTicket===undefined?!!previous.is_ticket:!!b.isTicket,ticketKind:b.ticketKind??previous.ticket_kind??'support'}}
export function validIntake(f:any){return !!requestTypes[f.requestType]&&!!clientKinds[f.clientKind]&&!!intakeStates[f.intakeState]&&!!ticketKinds[f.ticketKind]&&typeof f.organization==='string'&&f.organization.length<=240&&typeof f.representative==='string'&&f.representative.length<=160&&typeof f.intakeNotes==='string'&&f.intakeNotes.length<=6000}
export function validDue(value:any){return typeof value==='string'&&(!value||/^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value+'T12:00:00Z')))}
