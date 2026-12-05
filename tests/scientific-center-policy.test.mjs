import test from 'node:test';
import assert from 'node:assert/strict';
import {attachScientificCases,matchesTicketOverview,scienceCounters,scienceGroups,ticketDeskForCategory,ticketDeskGroups} from '../lib/scientific-center-policy.ts';
import {canOpenScientificCenter} from '../lib/science-policy.ts';

test('approved consultation categories retain all 28 distinct topics',()=>{
 assert.deepEqual(scienceGroups.map(group=>group.topics.length),[7,6,7,8]);
 assert.equal(new Set(scienceGroups.flatMap(group=>group.topics.map(topic=>topic.title))).size,28);
});

test('one visible operation and linked scientific case are counted once',()=>{
 const ticket={id:'ticket-1',sources:['ticket'],status:'open',updated:'2026-12-01',ticketUrl:'/operations?id=ticket-1'};
 const study={id:'study-1',operationId:ticket.id,sources:['lab','results'],status:'draft',updated:'2026-12-01',caseUrl:'/work/science?case=study-1'};
 const rows=attachScientificCases([ticket],[study]);
 assert.equal(rows.length,1);
 assert.deepEqual(rows[0].sources,['ticket','lab','results']);
 assert.equal(rows[0].caseUrl,study.caseUrl);
 assert.equal(rows[0].ticketUrl,ticket.ticketUrl);
 assert.equal(scienceCounters(rows,'2026-12-02').open,1);
 assert.equal(ticket.caseUrl,undefined);
 assert.ok(!('operationId' in attachScientificCases([], [study])[0]));
});

test('lab logins remain excluded and organizational titles do not grant data scope',()=>{
 assert.equal(canOpenScientificCenter({laboratory:true,manager:true}),false);
 assert.equal(canOpenScientificCenter({username:'executive',permissions:['projects']}),true);
 assert.equal(canOpenScientificCenter({username:'executive',permissions:[]}),false);
 assert.equal(canOpenScientificCenter({username:'customer',permissions:['operations']}),true);
 assert.equal(canOpenScientificCenter({username:'finance',permissions:['operations']}),false);
});

test('ticket desks cover each current and historical category once and preserve merged topics',()=>{
 const groups=Object.entries(ticketDeskGroups);
 assert.deepEqual(groups.map(([,items])=>items.length),[4,3,1]);
 assert.equal(new Set(groups.flatMap(([,items])=>items.flatMap(item=>item.categories))).size,10);
 assert.equal(ticketDeskForCategory('service_results'),'science');
 assert.equal(ticketDeskForCategory('service_projects'),'science');
 assert.equal(ticketDeskForCategory('service_finance'),'ticket-finance');
 assert.equal(ticketDeskForCategory(''),'ticket-support');
 const execution=ticketDeskGroups.science[2];
 assert.ok(execution.topics.some(topic=>topic.title==='پیگیری پیشرفت پروژه'));
 assert.ok(execution.topics.some(topic=>topic.title==='رفع اشکال پروتکل'));
 assert.deepEqual(new Set(execution.roles),new Set(['senior_research','scientific_project']));
 assert.deepEqual(ticketDeskGroups['ticket-support'][2].roles,['it_specialist']);
});

test('review includes unassigned tickets and urgent work includes overdue tickets',()=>{
 const row={status:'review',due:'2026-12-01',assignee:'staff',priority:'normal'};
 assert.equal(matchesTicketOverview(row,'unassigned','2026-12-05'),true);
 assert.equal(matchesTicketOverview({...row,status:'open',assignee:''},'unassigned','2026-12-05'),true);
 assert.equal(matchesTicketOverview(row,'overdue','2026-12-05'),true);
 assert.equal(matchesTicketOverview({...row,due:'',priority:'urgent'},'overdue','2026-12-05'),true);
 assert.equal(matchesTicketOverview({...row,status:'closed',assignee:''},'unassigned','2026-12-05'),false);
});
