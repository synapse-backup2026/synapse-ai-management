import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {workspaceNavigation,activeNavigation,routeRegistry,resolveWorkspaceRoute,workspacePreviews} from '../lib/navigation.ts';
const owner={email:'ekramiihamid@gmail.com',manager:true,permissions:[]};
test('workspace uses the approved sidebar order and hides the finance dashboard and preserves the other destinations',()=>{
 const groups=workspaceNavigation(owner);
 assert.deepEqual(groups.map(g=>g.id),['operations','work','research','laboratory-cases','finance','laboratories','management']);
 const research=groups.find(g=>g.id==='research');
 assert.equal(research.label,'تیکت‌ها و پشتیبانی');
 assert.deepEqual(research.items.map(i=>[i.label,i.href]),[
  ['مدیریت تیکت‌های علمی','/work/science'],
  ['مدیریت تیکت‌های پشتیبانی','/work/ticket-support'],
  ['مدیریت تیکت‌های مالی','/work/ticket-finance'],
 ]);
 assert.deepEqual(groups.find(g=>g.id==='laboratory-cases').items.map(i=>i.href),['/laboratories','/finance/invoices','/operations?view=researcher-orders','/sample-intake?mode=researcher-submissions']);
 assert.deepEqual(groups.find(g=>g.id==='work').items.map(i=>i.href),['/staff?view=dashboard']);
 assert.equal(groups.find(g=>g.id==='work').label,'مدیریت وظایف من');
 assert.equal(groups.find(g=>g.id==='laboratory-cases').items.at(-1).label,'فرم‌های ثبت‌شده پژوهشگران');
 assert.ok(!groups.some(g=>g.items.some(i=>i.href==='/laboratories?view=new')));
 assert.ok(!research.items.some(i=>i.href==='/work/projects'||i.href==='/work/mail'));
 assert.deepEqual(routeRegistry(owner).filter(i=>i.group==='finance'||i.href==='/finance/invoices').map(i=>i.href),[
  '/finance/invoices','/finance/petty-cash','/finance/pricing',
  '/finance/contracts','/finance/bank','/finance/ledger','/finance/tax',
 ]);
 const links=routeRegistry(owner);assert.equal(new Set(links.map(i=>i.href)).size,links.length);
 for(const link of links){const path=new URL(link.href,'https://synapse.test').pathname;
 const direct='app/(workspace)'+path+'/page.tsx';
 assert.ok(existsSync(direct)||/^\/(finance|work|manage)\/[^/]+$/.test(path),link.href);
 assert.ok(link.label&&link.description&&link.destination&&link.access);
 }
});
test('active route resolves calls, dispatch, work views, laboratory domains and aliases exactly',()=>{
 assert.equal(activeNavigation('/operations',new URLSearchParams('source=incoming'),'/operations'),false);
 for(const [path,query,title]of [['/operations','source=incoming','پذیرش، ارتباط و پشتیبانی'],['/operations','view=dispatch','مدیریت و پیگیری درخواست‌ها'],['/staff','','مدیریت وظایف من'],['/staff','view=cases','پرونده‌های ارجاع‌شده'],['/laboratories','','اطلاعات جامع پرونده پروژه‌ها'],['/work/finance','','داشبورد مالی'],['/manage/finance','resources=1','منابع و سوابق مالی']])assert.equal(resolveWorkspaceRoute(path,new URLSearchParams(query),owner).label,title);
 assert.equal(activeNavigation('/staff',new URLSearchParams('view=board'),'/staff?view=plans'),false);
});
test('home previews expose only existing enabled destinations without granting API access',()=>{
 const user={email:'staff:test',permissions:['people'],dataPermissions:[]};const registry=routeRegistry(user);
 for(const href of ['/manage/chats','/accounts','/manage/connections','/finance/bank'])assert.equal(registry.find(r=>r.href===href).enabled,false);
 assert.ok(!workspacePreviews(owner).some(p=>p.href==='/finance/dashboard'||p.links.some(l=>l.href==='/finance/dashboard')));
 assert.ok(workspacePreviews(user).every(p=>p.links.every(l=>l.enabled)));
 assert.deepEqual(workspacePreviews(owner).map(p=>p.id),workspaceNavigation(owner).map(g=>g.id));
});
test('laboratory navigation keeps case records and canonical specialty links',()=>{
 const lab=workspaceNavigation({laboratory:true,laboratoryType:'internal',permissions:[]});
 assert.ok(lab.find(g=>g.id==='laboratory-cases').items.some(i=>i.href==='/laboratories'));
 assert.ok(lab.find(g=>g.id==='laboratories').items.every(i=>i.href.startsWith('/laboratories?domain=')));
});

test('legacy new-case and project destinations remain implemented despite removed sidebar shortcuts',()=>{
 assert.ok(existsSync('app/(workspace)/laboratories/page.tsx'));
 assert.ok(existsSync('app/(workspace)/work/[section]/page.tsx'));
 const nav=workspaceNavigation(owner);
 assert.ok(existsSync('app/(workspace)/sample-intake/page.tsx'));
 assert.ok(nav.find(g=>g.id==='work').items.some(i=>i.href==='/staff?view=dashboard'));
});

test('reception stays separate from the staff ticket desks and lab navigation is preserved',()=>{
 const approved=[
  ['پذیرش، ارتباط و پشتیبانی','/operations'],
  ['تیکت و پشتیبانی','/operations?view=tickets'],
 ];
 for(const user of [owner,{laboratory:true,laboratoryType:'internal',permissions:[]},{email:'staff:test',permissions:['calls'],dataPermissions:[]}]){
  const group=workspaceNavigation(user).find(g=>g.id==='operations');
  assert.equal(group.label,'پذیرش و ارتباطات');
  assert.deepEqual(group.items.map(i=>[i.label,i.href]),user.laboratory?approved:approved.slice(0,1));
  assert.ok(!group.items.some(i=>i.href.includes('direction=outbound')||i.href.includes('direction=visit')));
 }
});
test('legacy outbound and visit URLs remain routable independently of sidebar links',()=>{
 assert.ok(existsSync('app/(workspace)/operations/page.tsx'));
 for(const query of ['direction=outbound','direction=visit']){
  const route=resolveWorkspaceRoute('/operations',new URLSearchParams(query),owner);
  assert.ok(route&&route.group==='operations');
 }
 assert.equal(resolveWorkspaceRoute('/operations',new URLSearchParams('source=incoming'),owner).label,'پذیرش، ارتباط و پشتیبانی');
 assert.equal(resolveWorkspaceRoute('/operations',new URLSearchParams('view=tickets'),owner).label,'تیکت و پشتیبانی');
});

test('researcher submissions open the respective staff lists with existing permissions',()=>{
 const orders=resolveWorkspaceRoute('/operations',new URLSearchParams('view=researcher-orders'),owner);
 const samples=resolveWorkspaceRoute('/sample-intake',new URLSearchParams('mode=researcher-submissions'),owner);
 assert.equal(orders.group,'laboratory-cases');
 assert.equal(samples.group,'laboratory-cases');
 const restricted=routeRegistry({email:'staff:restricted',permissions:[],dataPermissions:[]});
 assert.equal(restricted.find(r=>r.href===orders.href).enabled,false);
 assert.equal(restricted.find(r=>r.href===samples.href).enabled,false);
});
