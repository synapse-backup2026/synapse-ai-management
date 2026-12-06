import {isAccountant} from './accountant-owner-policy.ts';
import {ticketDesks} from './scientific-center-policy.ts';
import {canOpenScientificCenter} from './science-policy.ts';
import {laboratoryDomains} from './laboratory-center-policy.ts';
import {hasAccess,hasDataAccess} from './auth-policy.ts';
export type NavItem={label:string,href:string,enabled:boolean,category?:string};
export type NavGroup={id:string,label:string,items:NavItem[]};
function navigationDefinitions(user:any):NavGroup[]{const can=(scope:string)=>hasAccess(user,scope);const ticketAccess=user.manager||['operations','calls','billing_ops','results_ops','administration_ops','security_ops'].some(scope=>hasDataAccess(user,scope));const item=(label:string,href:string,enabled=true,category?:string)=>({label,href,enabled,...(category?{category}:{})});if(user.laboratory)return [{id:'management',label:'مدیریت و راهبری پژوهشکده',items:[item('مدیریت و پیگیری درخواست‌ها','/operations?view=dispatch')]},{id:'operations',label:'پذیرش و ارتباطات',items:[item('پذیرش، ارتباط و پشتیبانی','/operations'),item('تیکت و پشتیبانی','/operations?view=tickets')]},{id:'laboratory-cases',label:'مدیریت پرونده پژوهشگران',items:[item('اطلاعات جامع پرونده پروژه‌ها','/laboratories')]},{id:'laboratories',label:'آزمایشگاه‌های پژوهشکده',items:laboratoryDomains.map(d=>item(d.title,'/laboratories?domain='+d.id))}];return [
{id:'operations',label:'پذیرش و ارتباطات',items:[item('پذیرش، ارتباط و پشتیبانی','/operations',user.manager||['operations','calls','billing_ops','results_ops'].some(can))]},
{id:'work',label:'مدیریت وظایف من',items:[item('مدیریت وظایف من','/staff?view=dashboard')]},
{id:'research',label:'تیکت‌ها و پشتیبانی',items:Object.entries(ticketDesks).map(([desk,{title,path}])=>item(title,path,ticketAccess||desk==='science'&&canOpenScientificCenter(user)))},
 {id:'laboratory-cases',label:'مدیریت پرونده پژوهشگران',items:[
 item('اطلاعات جامع پرونده پروژه‌ها','/laboratories',can('lab')||can('lab_operations')||can('sample_intake')||can('research_supervision')||can('finance_ops')||can('customer_ops')),
 item('پرونده‌های مالی پروژه‌ها','/finance/invoices',can('finance_ops')),
 item('سفارش‌های ثبتی محققان','/operations?view=researcher-orders',user.manager||['operations','calls','billing_ops','results_ops','administration_ops','security_ops'].some(scope=>hasDataAccess(user,scope))),
 item('فرم‌های ثبت‌شده پژوهشگران','/sample-intake?mode=researcher-submissions',user.manager||can('lab_operations')||['sample_intake','research_supervision'].some(scope=>hasDataAccess(user,scope))),
 ],
 },
{id:'laboratories',label:'آزمایشگاه‌های پژوهشکده',items:laboratoryDomains.map(d=>item(d.title,'/laboratories?domain='+d.id,can('lab')||can('lab_operations')||can('sample_intake')||can('research_supervision')))},
 {id:'finance',label:'مالی و قراردادها',items:[
 item('هزینه‌های جاری مرکز (تنخواه)','/finance/petty-cash',can('petty_cash')||can('finance_ops')||isAccountant(user)),
 item('برآورد و پیش‌فاکتور','/finance/pricing',can('finance_ops')||can('quote_ops')),
 item('قراردادها و اصلاحیه‌ها','/finance/contracts',can('finance_ops')),
 item('صورت‌حساب و تطبیق بانک‌ها','/finance/bank',can('finance_ops')),
 item('حسابداری و تعرفه‌ها','/finance/ledger',can('finance_ops')),
 item('مالیاتی','/finance/tax',can('finance_ops'))]},
 {id:'management',label:'مدیریت و راهبری پژوهشکده',items:[
 item('نمای کلی پژوهشکده','/work/leadership',!!user.manager),
 item('منابع مکاتبات','/manage/mail',can('resources')),
 item('منابع پروژه و پیمانکار','/manage/projects',can('resources')),
 item('سیاست‌ها و سوابق مالی','/finance/compare',!!user.manager),
 item('حساب‌های کارکنان','/accounts',!!user.manager),
 item('منابع ورودی و اتصال‌ها','/manage/connections',!!user.manager&&user.email==='ekramiihamid@gmail.com'),
 item('گفتگوهای من','/manage/chats',!!user.manager),
 ]},
]}
export function activeNavigation(path:string,query:URLSearchParams,href:string){const u=new URL(href,'https://synapse.local');if(u.hash)return false;if(u.pathname==='/finance/compare'&&['/manage/finance','/work/contracts'].includes(path))return true;if(u.pathname==='/finance/compare'&&path==='/staff'&&query.get('view')==='resellers')return true;if(path==='/operations'&&query.get('category')==='billing'&&u.pathname==='/operations'&&!u.search)return false;if(path!==u.pathname)return false;if(u.pathname==='/operations'&&!u.search)return query.get('source')!=='incoming'&&!query.get('direction')&&!query.get('view');const expected=[...u.searchParams];if(!expected.length)return (path!=='/laboratories'||!query.get('domain'))&&!query.get('view')&&!query.get('category')&&!query.get('source');return expected.every(([key,value])=>(query.get(key)||(key==='view'?'overview':''))===value)}

export const financeNavigationCategories:Record<string,string>={documents:'اسناد و قراردادها',payments:'دریافت و تسویه',accounting:'حسابداری و تعرفه‌ها'};
export function navigationSections(group:NavGroup){return Object.entries(financeNavigationCategories).map(([id,label])=>({id,label,items:group.items.filter(i=>i.category===id)})).filter(s=>s.items.length)}


// One registry for the shell, home previews and legacy entry points. This is
// navigation metadata only; the existing APIs remain the authorization boundary.
export const routeAliases:Record<string,string>={
 '/work/desks':'/operations','/work/finance':'/finance/dashboard',
 '/manage/finance':'/finance/dashboard','/work/contracts':'/finance/compare',
};
const groupDescriptions:Record<string,string>={
 operations:'ثبت درخواست، تماس، پذیرش نمونه و پیگیری مشتری',
 work:'وظایف امروز، برد مشترک، برنامه و بررسی نتیجه',
 research:'تیکت‌های علمی، پشتیبانی و مالی',
 'laboratory-cases':'پرونده مشتری، نمونه، فاکتور و تسویه',
 laboratories:'خدمات تخصصی، روش‌ها، نمونه‌ها و نتایج آزمایشگاه',
 finance:'تنخواه، قراردادها، برآورد، بانک، حسابداری و مالیات',
 management:'حساب‌ها، منابع، اتصال‌ها و نظارت پژوهشکده',
};
export function workspaceNavigation(user:any):NavGroup[]{
 const groups=navigationDefinitions(user);
 const order=['operations','work','research','laboratory-cases','finance','laboratories','management'];
 return order.flatMap(id=>{const g=groups.find(g=>g.id===id);return g?[g]:[]});
}
export function routeRegistry(user:any){
 return workspaceNavigation(user).flatMap(group=>group.items.map(item=>({
 ...item,group:group.id,groupTitle:group.label,description:groupDescriptions[group.id],
 destination:item.href,access:item.enabled?'available':'restricted',
 })));
}
export function resolveWorkspaceRoute(path:string,query:URLSearchParams,user:any){
 if(path==='/manage/finance'&&query.get('resources')==='1')return {label:'منابع و سوابق مالی',group:'finance',groupTitle:'مالی و قراردادها',href:path+'?resources=1'};
 const registry=routeRegistry(user);
 // Old phone notebook deep links resolve into the existing unified intake menu.
 if(path==='/operations'&&query.get('source')==='incoming')return registry.find(route=>route.href==='/operations');
 const matches=registry.filter(route=>activeNavigation(path,query,route.href));
 // A domain / new-case link must win over its parent list.
 const exact=matches.sort((a,b)=>new URL(b.href,'https://synapse.local').searchParams.size-new URL(a.href,'https://synapse.local').searchParams.size)[0];
 if(exact)return exact;
 if(path==='/operations'&&query.get('view')==='tickets')return {label:'تیکت و پشتیبانی',group:'research',groupTitle:'تیکت‌ها و پشتیبانی',href:'/operations?view=tickets'};
 if(path==='/operations'&&query.get('view')==='dispatch')return {label:'مدیریت و پیگیری درخواست‌ها',group:'management',groupTitle:'مدیریت و راهبری پژوهشکده',href:'/operations?view=dispatch'};
 const alias=routeAliases[path];
 if((alias||path)==='/finance/dashboard')return {label:'داشبورد مالی',group:'finance',groupTitle:'مالی و قراردادها',href:'/finance/dashboard'};
 if(alias)return registry.find(route=>route.href===alias);
 if(path==='/staff'&&query.get('view')==='cases')return {label:'پرونده‌های ارجاع‌شده',group:'work',groupTitle:'مدیریت وظایف من',href:'/staff?view=cases'};
 // Hidden resource and legacy views stay reachable with a meaningful location.
 const resources:Record<string,string>={'/manage/lab':'منابع آزمایشگاه','/manage/tariffs':'بانک تعرفه و قوانین','/manage/management':'منابع مدیریت و توسعه'};
 if(resources[path])return {label:resources[path],group:'management',groupTitle:'مدیریت و راهبری پژوهشکده',href:path};
 return registry.find(route=>{const url=new URL(route.href,'https://synapse.local');return !url.hash&&url.pathname===path});
}
export function workspacePreviews(user:any){return workspaceNavigation(user).flatMap(group=>{
 const links=group.items.filter(item=>item.enabled);
 return links.length?[{id:group.id,title:group.label,description:groupDescriptions[group.id],href:links[0].href,links:links.slice(0,3)}]:[];
})}
