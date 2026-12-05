import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const component=readFileSync('components/operations/ticket-dashboard.tsx','utf8');
const style=readFileSync('components/operations/ticket-dashboard.css','utf8');
const app=readFileSync('app/operations/operations-app.tsx','utf8');
const query=readFileSync('lib/operations-data.ts','utf8');
const link=readFileSync('lib/operation-work-link.ts','utf8');
const assignment=readFileSync('lib/operations-manual-assignment.ts','utf8');
test('six distinct compact status controls use server-fed values',()=>{
 for(const id of ['all','new','today','waiting','overdue','unassigned'])assert.match(component,new RegExp("id:'"+id+"'"));
 assert.match(style,/repeat\(6,minmax\(0,1fr\)\)/);
 for(const field of ['total','newCount','today','waiting','overdue','unassigned'])assert.ok(app.includes(field+'={Number(data.ticketSummary'));
});
test('scoped counts and status filters never mutate original tickets',()=>{
 assert.match(query,/operationsScope\(u,routingReady\)/);
 assert.match(query,/COUNT\(\*\) AS all_count/);
 assert.match(query,/AS overdue_count/);
 assert.match(query,/AS unassigned_count/);
 assert.match(query,/status!='closed' AND due!='' AND due<\?/);
 assert.match(query,/view==='tickets'\?\(p\.get\('pageSize'\)==='10'\?10:p\.get\('pageSize'\)==='5'\?5:100\)/);
 assert.match(query,/p\.get\('pageSize'\)==='12'\?12:50/);
 assert.doesNotMatch(query,/INSERT INTO ops_items|DELETE FROM ops_items/);
});
test('staff desk omits noisy channel selector, retains categories, roles and history',()=>{
 assert.doesNotMatch(app,/className="communication-channels"/);
 const filters=readFileSync('components/operations/ticket-v3-controls.tsx','utf8');
 assert.match(app,/<ResponsibilityArea/);
 assert.doesNotMatch(filters,/aria-label="منبع تیکت"/);
 assert.match(filters,/aria-label="دسته اصلی"/);
 assert.match(app,/onCategory=.{0,110}setUnifiedTopic\(''\)/);
 assert.match(app,/owner=\{unifiedRole\}/);
 assert.match(readFileSync('components/operations/unified-intake-filters.tsx','utf8'),/intakeResponsibleRoles\.map/);
 assert.match(app,/ticket-bulk-panel/);
 assert.match(app,/reception-conversation-page/);
 const conversation=readFileSync('components/operations/operations-conversation.tsx','utf8');
 assert.match(app,/<OperationsConversation[^>]*item=\{selected\}/);
 assert.match(conversation,/item\.attachments\.map/);
 assert.match(conversation,/item\.sourceBody/);
 assert.match(conversation,/item\.sourceUrl/);
});
test('manual assignment projects to stable one-to-one task id with access checks',()=>{
 assert.match(link,/const id='ops-work:'\+r.id/);
 assert.match(link,/INSERT OR IGNORE INTO staff_records/);
 assert.match(link,/manualOperationId:r.id/);
 assert.match(link,/staff_work_notifications/);
 assert.match(assignment,/validateManualAssignee/);
 assert.match(assignment,/mayAssignWork/);
 assert.match(assignment,/canUseOpsCategory/);
 assert.match(assignment,/operationWorkStatements\(/);
});

test('reception exposes separate folders and the archive stays owner-only',()=>{
 const mailbox=readFileSync('components/operations/reception-mailbox.tsx','utf8');
 const policy=readFileSync('lib/ops-policy.ts','utf8');
 const route=readFileSync('app/api/operations/route.ts','utf8');
 assert.match(mailbox,/folderUrl\('inbox'\)/);
 assert.match(mailbox,/folderUrl\('sent'\)/);
 assert.match(mailbox,/owner&&<Link[^>]* href=\{folderUrl\('trash'\)\}/);
 assert.match(route,/params\.get\('archive'\)==='1'&&!canDeleteData\(u\)/);
 assert.match(policy,/canDeleteData\(user\)\?'archived_at IS NOT NULL':'1=0'/);
 assert.match(app,/readOnly=\{archived\}/);
});

test('approved mailbox and shared detail keep task links and separate response channels',()=>{
 const mailbox=readFileSync('components/operations/reception-mailbox.tsx','utf8');
 const work=readFileSync('app/staff/work-app.tsx','utf8');
 assert.match(mailbox,/id:'phone'[^\n]*\n [^\n]*id:'portal'[^\n]*\n [^\n]*id:'website-forms'/);
 assert.match(mailbox,/count:'sent_sms'/);
 assert.match(app,/detailOpen\?detail:/);
 assert.match(app,/onClick=\{closeDetail\}>بازگشت به فهرست/);
 assert.match(work,/selected\.operationHref/);
 assert.match(query,/canSeeStaffRecord/);
});
