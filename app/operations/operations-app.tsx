'use client';

import {CompactRequestHeading,CompactRequestRow,RequestMailboxLinks} from '../../components/operations/compact-request-row';
import {ReceptionMailbox} from '../../components/operations/reception-mailbox';
import {operationsReplyChannel} from '../../lib/operations-reply-channel';
import {ArchiveSelection,archiveOperation} from '../../components/workspace/archive-list-action';
import {memberPositionLabel} from '../../lib/ticket-staff-desk';
import {canDeleteData} from '../../lib/deletion-policy';
import {intakeResponsibleRoles,responsibilityLabel,unifiedIntakeCategories} from '../../lib/unified-intake-taxonomy';
import {HeaderControls,TicketListSkeleton,TicketError,TicketEmpty} from '../../components/operations/ticket-v3-states';
import {ticketSourceLabel} from '../../lib/ticket-sources-mapping';
import TicketDashboard,{TicketOverviewFrame} from '../../components/operations/ticket-dashboard';
import {TicketCalendar,RoleSidebar,ResponsibilityArea} from '../../components/operations/ticket-v3-controls';
import {receiptDateLabel,tehranDay} from '../../lib/operations-date-filter';
import {UnifiedIntakeFilters} from '../../components/operations/unified-intake-filters';
import OperationsEmailComposer,{type EmailTarget} from '../../components/operations/operations-email-composer';
import OperationsConversation,{type ConversationTab} from '../../components/operations/operations-conversation';
import OperationsIntakeForm from '../../components/operations/operations-intake-form';
import {modeFromTransport,siteCategoriesForAuthorized} from '../../lib/operations-intake-ui';
import {getTicketCategories} from '../../lib/ticket-support-taxonomy';
import {requestRouting,mayReadRequestSource,oversightCategories,mayReplyToCommunication} from '../../lib/dispatch-policy';
import {organizationalCode, memberResponsibility, responsibilityForAccount} from '../../lib/organizational-logins';
import {orgRoleCatalog} from '../../lib/org-role-catalog';
import CommunicationEngine from '../../components/workspace/communication-engine';
import {hasDataAccess} from '../../lib/auth-policy';
import {intakePositions} from '../../lib/unified-intake-taxonomy';
import {mayAssignWork} from '../../lib/work-assignment-policy';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {useRouter,useSearchParams} from 'next/navigation';
import {Phone,FolderOpen,Plus,X,Mail,Clock,ShieldCheck,ArrowLeft,ArrowRight,Globe,Search} from 'lucide-react';
import {communicationChannels,visitPurposes} from '../../lib/communication-policy';
import {clientKinds,requestTypes,intakeStates,intakeFields,isTicket} from '../../lib/intake-policy';
import {canUseOps,canUseOpsCategory,requestedAccessScope} from '../../lib/ops-policy';
const statuses:Record<string,string>={open:'جدید',doing:'در حال پیگیری',waiting:'منتظر پاسخ',review:'نیازمند بررسی',closed:'بسته‌شده'};
const sources:Record<string,string>={gmail:'Gmail',incoming:'تماس ورودی',manual:'ثبت سامانه'};
const followupLabels:Record<string,string>={'':'همه پیگیری‌ها',today:'پیگیری امروز',overdue:'موعد گذشته',unassigned:'بدون مسئول',unanswered:'نیازمند پاسخ',answered:'پاسخ داده شد',calls_pending:'تماس‌های بدون اقدام'};
const fa=(n:any)=>Number(n||0).toLocaleString('fa-IR');
const memberRole=(m:any)=>memberPositionLabel(m,orgRoleCatalog,organizationalCode);
const today=()=>new Intl.DateTimeFormat('fa-IR',{dateStyle:'short',timeZone:'Asia/Dubai'}).format(new Date());
const date=(value:string)=>value?new Date(value+'T12:00:00Z').toLocaleDateString('fa-IR'):'بدون موعد';
function initialForm(data:any,filters:any){const call=filters.new==='call'||filters.source==='incoming';return {subtype:data?.categories?.find((c:any)=>c.allowed&&c.id!=='visits'&&c.items.length)?.items[0]||'ثبت سفارش',title:'',sourceBody:'',clientName:'',phone:'',email:'',reference:'',callDate:today(),assignee:'',due:'',direction:filters.new==='visit'?'visit':filters.new==='outbound'?'outbound':filters.direction||'inbound',channel:call?'phone':filters.channel||'gmail',communicationMode:filters.new==='visit'?'visit':filters.new==='outbound'?'email-out':call?'phone-in':modeFromTransport(filters.direction||'inbound',filters.channel||'gmail'),visitPurpose:visitPurposes[0],sourceType:call?'incoming':'manual',...intakeFields({}),isTicket:!call&&(filters.new==='ticket'||filters.view==='tickets')}}
function EntryMetadata({value,onChange,disabled=false}:{value:any,onChange:(v:any)=>void,disabled?:boolean}){return <><label>نوع مشتری<select disabled={disabled} value={value.clientKind||'unknown'} onChange={e=>onChange({...value,clientKind:e.target.value})}>{Object.entries(clientKinds).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label>نوع درخواست<select disabled={disabled} value={value.requestType||'unknown'} onChange={e=>onChange({...value,requestType:e.target.value})}>{Object.entries(requestTypes).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label>دانشگاه / شرکت / سازمان<input disabled={disabled} maxLength={240} value={value.organization||''} onChange={e=>onChange({...value,organization:e.target.value})}/></label><label>نام نماینده / شخص رابط<input disabled={disabled} maxLength={160} value={value.representative||''} onChange={e=>onChange({...value,representative:e.target.value})}/></label><label className="wide">بررسی اولیه مدارک<select disabled={disabled} value={value.intakeState||'unreviewed'} onChange={e=>onChange({...value,intakeState:e.target.value})}>{Object.entries(intakeStates).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label className="wide">مدارک موردنیاز / پیگیری خارج از سامانه<textarea disabled={disabled} rows={2} maxLength={6000} value={value.intakeNotes||''} onChange={e=>onChange({...value,intakeNotes:e.target.value})} placeholder="چه مدرکی کم است؟ کار به چه کسی سپرده شد و چه زمانی پیگیری شود؟"/></label></>}
export default function OperationsApp({initialData,initialFilters={}}:{initialData?:any,initialFilters?:any}){
 const router=useRouter();
 const search=useSearchParams(),urlKey=search.toString(),direction=search.get('direction')||'inbound',view=search.get('view')||'',contact=search.get('contact')||'';
 const isVisit=direction==='visit',isOutbound=direction==='outbound',tickets=view==='tickets',history=view==='history';
 const researcherOrders=view==='researcher-orders';
 const archived=search.get('archive')==='1';
 const mailbox=!tickets&&!history&&!isVisit&&!researcherOrders;
 const reception=mailbox&&!isOutbound&&!archived;
 const [data,setData]=useState<any>(initialData||null),[error,setError]=useState(''),[feedback,setFeedback]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(false);
 const [category,setCategory]=useState(initialFilters.category||''),[subtype,setSubtype]=useState(initialFilters.subtype||''),[query,setQuery]=useState(initialFilters.q||''),[channel,setChannel]=useState(initialFilters.channel||''),[source,setSource]=useState(initialFilters.source||''),[status,setStatus]=useState(initialFilters.status||''),[followup,setFollowup]=useState(initialFilters.followup||''),[requestType,setRequestType]=useState(initialFilters.requestType||''),[assignee,setAssignee]=useState(initialFilters.assignee||''),[intakeState,setIntakeState]=useState(initialFilters.intakeState||''),[offset,setOffset]=useState(0);
 const portalAttempt=useRef<{request:string;body:string;key:string}|null>(null);
 const [detailTab,setDetailTab]=useState<ConversationTab>('thread');
 const [relatedTasks,setRelatedTasks]=useState<{id:string;title:string}[]>([]);
 const [portalSent,setPortalSent]=useState(false);
 const [emailTarget,setEmailTarget]=useState<EmailTarget|null>(null);
 const [modal,setModal]=useState(['call','outbound','visit'].includes(initialFilters.new)?'create':''),[selected,setSelected]=useState<any>(null),[events,setEvents]=useState<any[]>([]),[communications,setCommunications]=useState<any[]>([]),[messageReady,setMessageReady]=useState(false),[form,setForm]=useState<any>(initialForm(initialData,initialFilters)),[update,setUpdate]=useState<any>({}),[comment,setComment]=useState(''),[assignmentReason,setAssignmentReason]=useState('');
 const [datePreset,setDatePreset]=useState(initialFilters.datePreset||'all'),[dateFrom,setDateFrom]=useState(initialFilters.dateFrom||tehranDay()),[dateTo,setDateTo]=useState(initialFilters.dateTo||initialFilters.dateFrom||tehranDay()),[sortOrder,setSortOrder]=useState(initialFilters.sortOrder||'desc');
 const [workflowOpen,setWorkflowOpen]=useState(false);
 const [ticketPageSize,setTicketPageSize]=useState(5);
 const listRef=useRef<HTMLElement>(null);
 const pageSize=tickets?ticketPageSize:mailbox?8:50;
 const [opsGroup,setOpsGroup]=useState(initialFilters.opsGroup||''),[opsTopic,setOpsTopic]=useState(initialFilters.opsTopic||'');
 const [unifiedRole,setUnifiedRole]=useState(initialFilters.unifiedRole||'');
 const [unifiedGroup,setUnifiedGroup]=useState(initialFilters.unifiedGroup||''),[unifiedCategory,setUnifiedCategory]=useState(initialFilters.unifiedCategory||''),[unifiedTopic,setUnifiedTopic]=useState(initialFilters.unifiedTopic||'');
 const [picked,setPicked]=useState<Record<string,number>>({}),[bulkAssignee,setBulkAssignee]=useState(''),[bulkReason,setBulkReason]=useState(''),[bulkResults,setBulkResults]=useState<any[]>([]);
 const requestId=useRef(0),detailId=useRef(''),autoOpened=useRef('');
 const params=new URLSearchParams({datePreset,dateFrom,dateTo,sortOrder,category,subtype,q:query,source,status,channel,direction,followup,requestType,assignee,intakeState,view,contact,offset:String(offset),pageSize:tickets?String(ticketPageSize):mailbox?'8':'',archive:archived?'1':'',opsGroup:tickets?'':opsGroup,opsTopic:tickets?'':opsTopic,unifiedGroup,unifiedCategory,unifiedTopic,unifiedRole}).toString();
 useEffect(()=>{setPicked({});setBulkResults([]);if(listRef.current)listRef.current.scrollTop=0},[params]);
 async function assignPicked(){setBusy(true);setFeedback('');try{const snapshot=data.items,items=checked.map((item:any)=>({id:item.id,revision:picked[item.id]})),r=await fetch('/api/operations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'manual_assign',items,assignee:bulkAssignee,reason:bulkReason})}),d:any=await r.json();if(!r.ok)throw Error(d.error);setBulkResults(d.results.map((v:any)=>({...v,title:snapshot.find((x:any)=>x.id===v.id)?.title||v.id})));setPicked({});await refresh()}catch(e:any){setFeedback(e.message)}finally{setBusy(false)}}
 async function refresh(){if(view==='dispatch')return;const id=++requestId.current;setLoading(true);try{const r=await fetch('/api/operations?'+params,{cache:'no-store'});const raw=await r.text();let d:any;try{d=JSON.parse(raw)}catch{throw Error('پاسخ API ناقص یا نامعتبر است (HTTP '+r.status+'). گزارش سرور بررسی شود.')}if(!r.ok)throw Error(d.error||'خطای دریافت');if(id===requestId.current){if(offset>0&&offset>=d.total)setOffset(Math.max(0,Math.ceil(d.total/pageSize)-1)*pageSize);setData(d);setError('')}}catch(e:any){if(id===requestId.current)setError(e.message)}finally{if(id===requestId.current)setLoading(false)}}
 useEffect(()=>{setDatePreset(search.get('datePreset')||'all');setDateFrom(search.get('dateFrom')||tehranDay());setDateTo(search.get('dateTo')||search.get('dateFrom')||tehranDay());setSortOrder(search.get('sortOrder')||'desc');setCategory(search.get('category')||'');setSubtype(search.get('subtype')||'');setQuery(search.get('q')||'');setChannel(search.get('channel')||'');setSource(search.get('source')||'');setStatus(search.get('status')||'');setFollowup(search.get('followup')||'');setRequestType(search.get('requestType')||'');setAssignee(search.get('assignee')||'');setIntakeState(search.get('intakeState')||'');setOpsGroup(search.get('opsGroup')||'');setOpsTopic(search.get('opsTopic')||'');setUnifiedRole(search.get('unifiedRole')||'');setUnifiedGroup(search.get('unifiedGroup')||'');setUnifiedCategory(search.get('unifiedCategory')||'');setUnifiedTopic(search.get('unifiedTopic')||'');setOffset(0)},[urlKey]);
 useEffect(()=>{++requestId.current;const timer=setTimeout(()=>{void refresh()},120);return()=>{clearTimeout(timer);++requestId.current}},[params]);
 useEffect(()=>{if(view==='dispatch'||!data||autoOpened.current===urlKey)return;const id=search.get('id'),intent=search.get('new');if(id)void open({id,title:'دریافت درخواست…',attachments:[]});else if(intent==='call'&&(data.user.manager||hasDataAccess(data.user,'calls')))create(true);else if(['request','ticket','outbound','visit'].includes(intent||''))create(false,intent==='ticket');autoOpened.current=urlKey},[urlKey,!!data]);
 async function save(body:any){setBusy(true);setFeedback('');try{const r=await fetch('/api/operations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const d:any=await r.json();if(!r.ok)throw Error(d.error);await refresh();if(d.assignment_warning){setFeedback('درخواست ثبت شد اما ارجاع انتخابی کامل نشد: '+d.assignment_warning+'؛ از همین فرم دوباره تلاش کنید.');return false}return true}catch(e:any){setFeedback(e.message);return false}finally{setBusy(false)}}
 async function refreshMessage(id:string){
  try{
   const response=await fetch('/api/operations?id='+encodeURIComponent(id)+(archived?'&archive=1':''),{cache:'no-store'});
   const result:any=await response.json();
   if(response.ok&&result.selected&&detailId.current===id){
    setSelected(result.selected);setUpdate(updates(result.selected));
    setEvents(result.events);setCommunications(result.communications||[]);setRelatedTasks(result.relatedTasks||[]);
   }
  }catch{}
 }
 function updates(item:any){return {status:item.status||'open',priority:item.priority||'normal',resolution:item.resolution||'',assignee:item.assignee||'',due:item.due||'',paymentState:item.paymentState||'unknown',...intakeFields(item),isTicket:isTicket(item)}}
 async function open(item:any){if(detailId.current!==item.id){setDetailTab('thread');setRelatedTasks([])}setPortalSent(false);setWorkflowOpen(false);detailId.current=item.id;setSelected(item);setUpdate(updates(item));setEvents([]);setCommunications([]);setMessageReady(false);setComment('');setAssignmentReason('');setFeedback('');setModal('detail');try{const r=await fetch('/api/operations?id='+encodeURIComponent(item.id)+(archived?'&archive=1':''),{cache:'no-store'});const d:any=await r.json();if(!r.ok)throw Error(d.error);if(!d.selected)throw Error('درخواست پیدا نشد یا دسترسی ندارید.');if(detailId.current===item.id){setSelected(d.selected);setUpdate(updates(d.selected));setEvents(d.events);setCommunications(d.communications||[]);setRelatedTasks(d.relatedTasks||[]);setMessageReady(true)}}catch(e:any){if(detailId.current===item.id)setFeedback(e.message)}}
 function create(call=false,asTicket=false){if(tickets)return;const actualChannel=call||source==='incoming'?'phone':channel==='portal'||channel==='website-forms'?'website':(channel==='other'?'manual':channel)||(direction==='outbound'?'gmail':'phone');const siteCats=siteCategoriesForAuthorized(data.categories.filter((c:any)=>c.allowed));setForm({subtype:subtype||data.categories.find((c:any)=>c.allowed&&c.id!=='visits'&&c.items.length)?.items[0]||'ثبت سفارش',title:'',sourceBody:'',clientName:'',phone:'',email:'',reference:'',callDate:today(),assignee:'',due:'',direction:call?'inbound':direction,channel:(data.user.manager||hasDataAccess(data.user,'calls'))?actualChannel:'gmail',communicationMode:(data.user.manager||hasDataAccess(data.user,'calls'))?modeFromTransport(call?'inbound':direction,actualChannel):'email-in',siteCategory:'service_orders',unifiedGroup:'services',siteTopic:'',customerRequest:'',staffResponse:'',visitPurpose:visitPurposes[0],sourceType:actualChannel==='phone'?'incoming':'manual',...intakeFields({}),isTicket:asTicket&&actualChannel!=='phone'&&!isVisit});setFeedback('');setModal('create')}
 async function assignPickedMessage(){
  setBusy(true);setFeedback('');
  try{
   const r=await fetch('/api/operations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'manual_assign',items:[{id:selected.id,revision:selected.revision}],assignee:update.assignee,reason:assignmentReason})});
   const result=await r.json() as {error?:string;results?:{ok:boolean;error?:string}[]};
   if(!r.ok||!result.results?.[0]?.ok)throw Error(result.error||result.results?.[0]?.error||'ارجاع انجام نشد.');
   await Promise.all([open(selected),refresh()]);
  }catch(e:any){setFeedback(e.message)}finally{setBusy(false)}
 }
 function changeRole(v:string){
  if(v===unifiedRole)return;
  setUnifiedRole(v);setOffset(0);
  if(tickets){setUnifiedGroup('');setUnifiedCategory('');setUnifiedTopic('');}
 }
 if(view==='dispatch')return <CommunicationEngine/>;
 if(!data)return <div className="loading">{error?<TicketError onRetry={()=>void refresh()}/>:<TicketListSkeleton/>}</div>;
 const u=data.user,canCall=u.manager||hasDataAccess(u,'calls'),allowed=data.categories.filter((c:any)=>c.allowed),canEdit=selected&&(u.manager||!selected.assignee||selected.assignee===u.email);
 const eligible=(record:any)=>data.members.filter((m:any)=>!!memberResponsibility(m)&&mayAssignWork(u,m.email,modal==='create'?undefined:record?.assignee)&&(!requestRouting(record)?.ownerRole||!!requestRouting(record)?.unifiedIntake||m.manager||organizationalCode(m.username||'')===requestRouting(record).ownerRole)&&(!requestRouting(record)?.unifiedIntake||m.manager||intakePositions(requestRouting(record).unifiedIntake.category,requestRouting(record).unifiedIntake.topic).includes(organizationalCode(m.username||'')||''))&&canUseOpsCategory(m,{...record,assignee:m.email,access_scope:record.access_scope||record.accessScope||requestedAccessScope(m,{...record,category:record.category||data.categories.find((c:any)=>c.items.includes(record.subtype))?.id},''),category:record.category||data.categories.find((c:any)=>c.items.includes(record.subtype))?.id}));
 const assignable=(item:any)=>(data.manualAssignment||(!u.laboratory&&(item.assignee===u.email||oversightCategories(u).includes(requestRouting(item)?.unifiedIntake?.category))))&&canUseOpsCategory(u,item)&&mayReadRequestSource(u,item)&&(u.manager||!item.assignee||item.assignee===u.email||oversightCategories(u).includes(requestRouting(item)?.unifiedIntake?.category))&&!['closed','done'].includes(item.status);
 const checked=data.items.filter((i:any)=>Object.hasOwn(picked,i.id)&&assignable(i)),bulkMembers=data.members.filter((m:any)=>checked.length>0&&checked.every((i:any)=>eligible(i).some((x:any)=>x.email===m.email)));
 const assignedRole=(key:string)=>key==='management'?(responsibilityLabel(key)??'در انتظار تعیین مسئولیت'):responsibilityForAccount(key,data.members);
 const actorName=(key:string)=>data.members.find((m:any)=>m.email===key)?.name||(key==='sync'?'همگام‌سازی':assignedRole(key));
 const sourceVisible=messageReady&&selected&&mayReadRequestSource(u,selected);
 const availableAssignees=sourceVisible?eligible(selected):[];
 const assignmentTargets=intakeResponsibleRoles.map(role=>{
  const matches=availableAssignees.filter((member:any)=>memberRole(member)===role.label);
  return {role,target:matches.find((member:any)=>member.email===selected?.assignee)||(matches.length===1?matches[0]:undefined),ambiguous:matches.length>1};
 });
 const heading=archived?'حذف‌شده‌ها':researcherOrders?'سفارش‌های ثبتی محققان':history?'سوابق ارتباط مشتری':tickets?'تیکت و پشتیبانی':isVisit?'دفتر مراجعات حضوری':isOutbound?'ارسال‌شده‌ها':source==='incoming'?'دفتر تماس‌های ورودی':'پذیرش، ارتباط و پشتیبانی';
 const reset=()=>{setDatePreset('all');setDateFrom(tehranDay());setDateTo(tehranDay());setSortOrder('desc');setCategory('');setSubtype('');setQuery('');setChannel(mailbox?search.get('channel')||'':'');setSource('');setStatus('');setFollowup('');setRequestType('');setAssignee('');setIntakeState('');setOpsGroup('');setOpsTopic('');setUnifiedRole('');setUnifiedGroup('');setUnifiedCategory('');setUnifiedTopic('');setOffset(0)};
 const routing=selected?requestRouting(selected):null;
 const responsibility=routing?.unifiedIntake?.label||intakeResponsibleRoles.find(r=>r.id===(selected?.displayRole||selected?.sourceLabels?.intake_role||selected?.sourceLabels?.ticket_role))?.label;
 const canDraft=sourceVisible&&mayReplyToCommunication(u,selected)&&communicationChannels.some(c=>c.id===selected.channel);
 const replyMode=selected?operationsReplyChannel(selected):null;
 const canRespond=canDraft&&replyMode&&(replyMode==='portal'||replyMode==='phone'||selected.email);
 async function sendPortalReply(draft?:{id:string;body:string}){
  const body=(draft?.body||comment).trim(),request=String(selected.id);
  if(busy||!body)return;
  if(portalAttempt.current?.request!==request||portalAttempt.current.body!==body)portalAttempt.current={request,body,key:crypto.randomUUID()};
  if(await save({action:'dispatch_portal_reply',id:request,body,replyId:draft?.id,key:portalAttempt.current.key})){
   portalAttempt.current=null;
   if(detailId.current===request){
    setComment('');setPortalSent(true);
    await refreshMessage(request);
   }
  }
 }
 const pageCount=Math.max(1,Math.ceil(data.total/pageSize));
 const calendarDate=datePreset==='custom'?(dateFrom===dateTo?date(dateFrom):date(dateFrom)+' تا '+date(dateTo)):({today:'امروز',yesterday:'دیروز',week:'این هفته',month:'این ماه'} as Record<string,string>)[datePreset]||'همه تاریخ‌ها';
 const detailOpen=modal==='detail'&&!!selected;
 const previousPage=()=>setOffset(Math.max(0,offset-pageSize));
 const nextPage=()=>{if(data.nextOffset!==null)setOffset(data.nextOffset)};
 function closeDetail(){detailId.current='';setSelected(null);setModal('');if(search.has('id')){const rest=new URLSearchParams(urlKey);rest.delete('id');router.replace('/operations'+(rest.size?'?'+rest:''),{scroll:false})}}
 const dateColumn=archived?'تاریخ حذف':isOutbound?'تاریخ ارسال':'تاریخ ثبت';
 const phoneHref=(value:string)=>{const number=String(value||'').replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)));return /^[+\d\s()-]{3,80}$/.test(number)?'tel:'+number.replace(/[^+\d]/g,''):''};
 const canSendEmail=canUseOps(u);
 const detail=detailOpen?<section className="reception-conversation-page" aria-label="جزئیات درخواست">
  <header className="reception-detail-header">
   <div><h2>{selected.title}</h2>{messageReady&&<span className="reception-detail-status">{archived?'حذف‌شده':statuses[selected.status]||selected.status}</span>}</div>
   <button type="button" className="secondary" onClick={closeDetail}>بازگشت به فهرست</button>
   {sourceVisible&&<dl>
    <div><dt>منبع و تاریخ</dt><dd>{ticketSourceLabel(selected)||communicationChannels.find(c=>c.id===selected.channel)?.name||'ثبت سامانه'} · {receiptDateLabel(selected)}</dd></div>
    {selected.clientName&&<div><dt>مخاطب</dt><dd>{selected.clientName}</dd></div>}
    {selected.phone&&<div><dt>تماس</dt><dd><a href={phoneHref(selected.phone)} dir="ltr">{selected.phone}</a></dd></div>}
    {selected.email&&<div><dt>ایمیل</dt><dd dir="ltr">{selected.email}</dd></div>}
    <div><dt>مسئول پیگیری</dt><dd>{responsibility||assignedRole(selected.assignee)}</dd></div>
    {selected.reference&&<div><dt>شماره مرجع</dt><dd>{selected.reference}</dd></div>}
    {routing?.unifiedIntake?.topic&&<div><dt>موضوع</dt><dd>{routing.unifiedIntake.topic}</dd></div>}
   </dl>}
  </header>
  {sourceVisible&&<nav className="reception-detail-tabs" aria-label="بخش‌های جزئیات">
   {([['thread','گفت‌وگو'],['files','پیوست‌ها'],['history','تاریخچهٔ تغییرات'],...(!archived&&(canEdit||assignable(selected)||canDeleteData(u))?[['followup','پیگیری و ارجاع']]:[])] as [ConversationTab,string][]).map(([id,label])=><button type="button" key={id} aria-pressed={detailTab===id} onClick={()=>setDetailTab(id)}>{label}</button>)}
  </nav>}
  <>{portalSent&&<p className="notice" role="status">پاسخ در تیکت کارتابل پژوهشگر ثبت شد.</p>}
 <OperationsConversation tab={detailTab} item={selected} ready={messageReady} sourceVisible={sourceVisible} communications={communications} events={events}
   responsibility={responsibility} assignedTo={assignedRole(selected.assignee)} nameOf={actorName} phoneHref={phoneHref}
   canOpenLab={sourceVisible&&(u.manager||hasDataAccess(u,'customer_ops')||hasDataAccess(u,'sample_intake')||hasDataAccess(u,'research_supervision'))}
   readOnly={archived} canDraft={!!canDraft&&!archived} busy={busy} feedback={feedback} comment={comment} onComment={setComment}
   onHistory={()=>{detailId.current='';setModal('')}}
   sendLabel={replyMode==='portal'?'ارسال پاسخ به کارتابل پژوهشگر':'ارسال پاسخ ایمیلی'}
   onSendResponse={!archived&&canRespond?(replyMode==='portal'?draft=>void sendPortalReply(draft):(draft)=>setEmailTarget({id:selected.id,email:selected.email,subject:(/^re:/i.test(selected.title||'')?'':'Re: ')+String(selected.title||'درخواست').slice(0,230),body:draft?.body||comment,draftId:draft?.id})):undefined}
   onReply={async draft=>{if(busy||!comment.trim())return;if(await save({action:draft?'dispatch_reply':'comment',id:selected.id,body:comment,...(draft?{delivery_status:'draft',channel:selected.channel}:{})}))await open(selected);}}
  />
  {detailTab==='followup'&&!mailbox&&messageReady&&canDeleteData(u)&&<button className="secondary" type="button" disabled={busy} onClick={async()=>{
   try {
    const response=await fetch('/api/operations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'archive_preview',id:selected.id})});
    const preview=await response.json() as {error?:string;documents:number;messages:number;record:{title:string;id:string;revision:number}};
    if(!response.ok)throw Error(preview.error);
    if(preview.documents){window.alert('این ارتباط سند مالی فعال دارد و قابل بایگانی نیست.');return;}
    const reason=window.prompt(`ارتباط: ${preview.record.title} — ${preview.messages} پیام مرتبط حفظ می‌شود. دلیل بایگانی را وارد کنید.`);
    if(!reason?.trim()||!window.confirm('بایگانی ارتباط تأیید شود؟'))return;
    if(await save({action:'delete',id:preview.record.id,revision:preview.record.revision,reason,confirmed:true})){detailId.current='';setModal('');setSelected(null)}
   } catch(error) {
    window.alert(error instanceof Error?error.message:'بررسی ارتباط انجام نشد.');
   }
  }}>حذف از فهرست</button>}
  {detailTab==='followup'&&!archived&&sourceVisible&&(canEdit||assignable(selected)||canDeleteData(u))&&<section className="ops-message-actions">
   <form id="ops-followup-form" className="form-grid" onSubmit={async e=>{
    e.preventDefault();
    if(update.assignee&&update.assignee!==selected.assignee){
     await assignPickedMessage();
     return;
    }
    if(await save({action:'update',id:selected.id,revision:selected.revision,...update}))await open(selected);
   }}>
    <label>وضعیت<select disabled={!canEdit} value={update.status} onChange={e=>setUpdate({...update,status:e.target.value})}>{Object.entries(statuses).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    <label>موعد پیگیری<input disabled={!canEdit} type="date" value={update.due} onChange={e=>setUpdate({...update,due:e.target.value})}/></label>
    <label>مسئول پیگیری<select disabled={!assignable(selected)} value={update.assignee} onChange={e=>setUpdate({...update,assignee:e.target.value})}><option value="" disabled={!!routing?.ownerRole}>بدون مسئول</option>{selected.assignee&&!assignmentTargets.some(x=>x.target?.email===selected.assignee)&&<option value={selected.assignee}>{assignedRole(selected.assignee)} (مسئول فعلی)</option>}
     {assignmentTargets.map(({role,target,ambiguous})=><option key={role.id} value={target?.email||role.id} disabled={!target}>{role.label}{target?'':ambiguous?' · نیازمند تعیین دارندهٔ سمت':' · برای این پرونده در دسترس نیست'}</option>)}</select></label>
    <label>دلیل ارجاع<input required={!!update.assignee&&update.assignee!==selected.assignee} disabled={!update.assignee||update.assignee===selected.assignee} minLength={4} maxLength={500} value={assignmentReason} onChange={e=>setAssignmentReason(e.target.value)}/></label>
    {canEdit&&<label>گزارش اقدام<input maxLength={12000} value={update.resolution} onChange={e=>setUpdate({...update,resolution:e.target.value})}/></label>}
   </form>
   <div className="ops-followup-actions">
    {(canEdit||update.assignee!==selected.assignee)&&<button form="ops-followup-form" className="primary" disabled={busy}>{update.assignee&&update.assignee!==selected.assignee?'ثبت ارجاع':'ذخیره پیگیری'}</button>}
    {routing?.ownerRole&&<button type="button" className="secondary" aria-expanded={workflowOpen} onClick={()=>setWorkflowOpen(v=>!v)}>{workflowOpen?'بستن گردش کار':'گردش کار و ثبت ارسال'}</button>}
    {canDeleteData(u)&&<button type="button" className="secondary" disabled={busy} onClick={async()=>{if(await save({action:'owner_accept',id:selected.id,revision:selected.revision}))await open(selected)}}>تأیید پذیرش و اتصال به کارتابل</button>}
   </div>
   {assignmentTargets.every(x=>!x.target||x.target.manager)&&<p className="ops-followup-hint">سمت‌های دیگر زمانی قابل انتخاب می‌شوند که دارندهٔ فعال و مجوز همین پرونده را داشته باشند. برای تغییر مسیر یک پروندهٔ قدیمی، «گردش کار» را باز کنید.</p>}
   {workflowOpen&&<CommunicationEngine requestId={selected.id} requestUser={u} onClose={()=>setWorkflowOpen(false)} onChanged={()=>void refreshMessage(selected.id)}/>}
  </section>}</>
  {!!relatedTasks.length&&sourceVisible&&<details className="ops-related-links"><summary>وظایف مرتبط</summary><ul>{relatedTasks.map(task=><li key={task.id}><Link href={'/staff?view=all&id='+encodeURIComponent(task.id)}>{task.title}</Link></li>)}</ul></details>}
 </section>:null;
 const filters=<UnifiedIntakeFilters toolbar={mailbox} compact hideChips query={query} setQuery={v=>{setQuery(v);setOffset(0)}} group={unifiedGroup} setGroup={v=>{setUnifiedGroup(v);setOffset(0)}} category={unifiedCategory} setCategory={v=>{setUnifiedCategory(v);setOffset(0)}} topic={unifiedTopic} setTopic={v=>{setUnifiedTopic(v);setOffset(0)}} owner={unifiedRole} setOwner={changeRole} status={status} setStatus={v=>{setStatus(v);setOffset(0)}} followup={followup} followupOptions={reception?followupLabels:undefined} setFollowup={v=>{setFollowup(v);setOffset(0)}} members={data.members} counts={data.unifiedCounts} reset={reset}/>;
 const sourceNote=<div className="source-note"><Clock size={17}/><p>{data.sync[0]?'آخرین دریافت ثبت‌شده: '+new Intl.DateTimeFormat('fa-IR',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Dubai'}).format(new Date(data.sync[0].finished_at)):'همگام‌سازی اولیه هنوز ثبت نشده است.'}{data.coverage?.lastCallDate?' · آخرین تاریخ تماس درج‌شده در منبع: '+data.coverage.lastCallDate:''} · تاریخ تماس با موعد پیگیری تفاوت دارد؛ موارد بدون موعد در امروز و موعد گذشته نمی‌آیند.</p></div>;
 return <div className={"module-content ops-module"+(tickets?" ticket-v3":mailbox?" ops-reception reception-mailbox-page":"")}><main>
  {mailbox&&<header className="reception-page-top" dir="rtl">
   <div className="reception-header-links">
    <Link href="/" className="primary reception-site"><Globe size={16}/>صفحه سایت</Link>
    {reception&&!detailOpen&&<details className="ops-rules-guide reception-guide" dir="rtl"
     onKeyDown={event=>{if(event.key==='Escape'){event.currentTarget.open=false;event.currentTarget.querySelector('summary')?.focus()}}}>
     <summary title="راهنمای تقسیم وظایف و حدود اختیارات"><ShieldCheck size={16}/> راهنمای وظایف</summary>
     <div className="reception-guide-panel">
      <h2>تقسیم وظایف و حدود اختیارات</h2>
      <p>رئیس پژوهشکده: نظارت بر تمام دسته‌ها. مدیر ارشد پژوهشی: نظارت بر هفت دسته پژوهشی، به‌جز مالی، اداری و پشتیبانی فنی عمومی. تأیید نهایی تابع مجوز مستقل است.</p>{unifiedIntakeCategories.map(c=><details key={c.id}><summary>{c.title}</summary><table><thead><tr><th>موضوع</th><th>مسئولیت سازمانی</th></tr></thead><tbody>{c.topics.map(t=><tr key={t.title}><td>{t.title}</td><td>{intakeResponsibleRoles.find(r=>r.id===t.role)?.label}</td></tr>)}</tbody></table></details>)}
      {sourceNote}
     </div>
    </details>}
   </div>
   <h1>پذیرش، ارتباط و پشتیبانی</h1>
   <div className="reception-top-left">
    <label className="reception-search"><input type="search" aria-label="جستجو در ارتباطات" placeholder="جستجو" value={query} onChange={event=>{const value=event.target.value;if(detailOpen){setModal('');detailId.current='';if(search.has('id')){const rest=new URLSearchParams(urlKey);rest.delete('id');if(value)rest.set('q',value);else rest.delete('q');router.replace('/operations'+(rest.size?'?'+rest:''),{scroll:false})}}setQuery(value);setOffset(0)}}/><Search size={17}/></label>
    <button type="button" className="secondary" disabled={detailOpen||loading||data.nextOffset===null} onClick={nextPage}>صفحه بعد<ArrowRight size={15}/></button>
    <button type="button" className="secondary" disabled={!detailOpen&&(!offset||loading)} onClick={detailOpen?closeDetail:previousPage}>صفحه قبل<ArrowLeft size={15}/></button>
   </div>
  </header>}
  {mailbox&&!detailOpen&&<div className="reception-list-toolbar" dir="rtl">{filters}
   {!archived&&!researcherOrders&&<div className={reception?'heading-buttons ops-reception-actions':'heading-buttons'} dir="rtl">
    <button type="button" className={reception?'primary ops-reception-create':'primary'} onClick={()=>create()}><Plus size={16}/>{isVisit?'ثبت مراجعه حضوری':isOutbound?'ثبت ارتباط خروجی':'ثبت ارتباط ورودی'}</button>
    {canSendEmail&&(reception||isOutbound)&&<button type="button" className="secondary" onClick={()=>setEmailTarget({})}><Mail size={16}/>ارسال پیام</button>}
    {canCall&&reception&&<span className="ops-call-state"><button type="button" className="ops-call-action" disabled aria-describedby="ops-phone-status"><Phone size={16}/>ثبت خودکار تماس</button><small id="ops-phone-status">پس از اتصال تلفن</small></span>}
   </div>}
  </div>}
  {!mailbox&&!tickets&&!detailOpen&&<div className="page-heading"><h1>{heading}</h1>
   {!archived&&!researcherOrders&&<div className={reception?'heading-buttons ops-reception-actions':'heading-buttons'} dir="rtl">
    <button type="button" className={reception?'primary ops-reception-create':'primary'} onClick={()=>create()}><Plus size={16}/>{isVisit?'ثبت مراجعه حضوری':isOutbound?'ثبت ارتباط خروجی':'ثبت ارتباط ورودی'}</button>
    {canSendEmail&&(reception||isOutbound)&&<button type="button" className="secondary" onClick={()=>setEmailTarget({})}><Mail size={16}/>ارسال پیام</button>}
    {canCall&&reception&&<span className="ops-call-state"><button type="button" className="ops-call-action" disabled aria-describedby="ops-phone-status"><Phone size={16}/>ثبت خودکار تماس</button><small id="ops-phone-status">پس از اتصال تلفن</small></span>}
   </div>}
  </div>}
  <div className={tickets?'v3-workdesk':mailbox?'reception-mailbox-layout':'v3-passthrough'} dir="rtl">
  {mailbox&&<ReceptionMailbox folder={archived?'trash':isOutbound?'sent':'inbox'} channel={channel} owner={canDeleteData(u)} dateLabel={calendarDate} counts={data.mailboxCounts} followup={followup} onNavigate={detailOpen?()=>{detailId.current='';setSelected(null);setModal('')}:undefined}
   calendar={<><TicketCalendar monthPicker selected={datePreset==='today'?tehranDay():datePreset==='custom'&&dateFrom===dateTo?dateFrom:''}
    onDay={v=>{setDatePreset('custom');setDateFrom(v);setDateTo(v);setOffset(0)}} onAll={()=>{setDatePreset('all');setOffset(0)}}/>
   <label className="reception-date-control">بازه <select value={datePreset} onChange={event=>{setDatePreset(event.target.value);setOffset(0)}}>
    {Object.entries({all:'همه تاریخ‌ها',today:'امروز',yesterday:'دیروز',week:'این هفته',month:'این ماه',custom:'انتخاب تاریخ'}).map(([id,label])=><option key={id} value={id}>{label}</option>)}
   </select></label>
   {datePreset==='custom'&&<div className="reception-date-range"><label>از <input type="date" value={dateFrom} onChange={event=>{setDateFrom(event.target.value);setDateTo(event.target.value);setOffset(0)}}/></label><label>تا <input type="date" min={dateFrom} value={dateTo} onChange={event=>{setDateTo(event.target.value);setOffset(0)}}/></label></div>}
   <label className="reception-date-control">ترتیب <select value={sortOrder} onChange={event=>{setSortOrder(event.target.value);setOffset(0)}}><option value="desc">جدیدترین</option><option value="asc">قدیمی‌ترین</option></select></label></>}/>}
  <div className={tickets?'v3-main':mailbox?'reception-mailbox-main':'v3-passthrough'}>
  {detailOpen?detail:<>
  {tickets&&canSendEmail&&<div className="heading-buttons"><button type="button" className="secondary" onClick={()=>setEmailTarget({})}><Mail size={16}/>ارسال پیام</button></div>}
  {!mailbox&&<RequestMailboxLinks/>}
  {!tickets&&!mailbox&&<section className="ops-received-date" dir="rtl" aria-label="تاریخ دریافت ورودی‌ها" style={{display:'flex',flexWrap:'wrap',alignItems:'center',gap:8,padding:'8px 0'}}><strong style={{fontSize:12}}>تاریخ دریافت</strong>{[['today','امروز'],['yesterday','دیروز'],['week','این هفته'],['month','این ماه'],['custom','انتخاب تاریخ'],['all','همه تاریخ‌ها']].map(([v,label])=><button type="button" key={v} className={datePreset===v?'primary':'secondary'} aria-pressed={datePreset===v} onClick={()=>{setDatePreset(v);setOffset(0)}}>{label}</button>)}{datePreset==='custom'&&<><label>از <input type="date" value={dateFrom} onChange={e=>{setDateFrom(e.target.value);setDateTo(e.target.value);setOffset(0)}}/></label><label>تا <input type="date" min={dateFrom} value={dateTo} onChange={e=>{setDateTo(e.target.value);setOffset(0)}}/></label></>}<label>ترتیب <select value={sortOrder} onChange={e=>{setSortOrder(e.target.value);setOffset(0)}}><option value="desc">جدیدترین</option><option value="asc">قدیمی‌ترین</option></select></label></section>}
  {!tickets&&!mailbox&&filters}
 {data.financialDataUnavailable&&<p className="notice" role="status">جزئیات مالی در این لحظه قابل تأیید نیست؛ وضعیت پرداخت‌ها نامشخص نمایش داده می‌شود و اطلاعات پذیرش بدون تغییر در دسترس است.</p>}
  {category==='billing'&&<div className="notice"><ShieldCheck size={18}/><p>اعلام واریز یا برچسب Gmail به معنی تأیید بانکی نیست. صورت‌حساب بانک و حسابداری داخلی در دسترس عمومی نیستند.</p></div>}


  {tickets&&<TicketOverviewFrame>
   <div className="v3-overview-banner">
    <div className="v3-overview-brand"><img src="/brand/synapse-ticket.webp" alt="SYNAPSE"/><h1>{heading}</h1></div>
   </div>
   <HeaderControls role={unifiedRole} onRole={changeRole}/>
   <div className="v3-ticket-top">
   <RoleSidebar selected={unifiedRole} counts={data.roleCounts??null} onSelect={changeRole}/>
   <div className="v3-ticket-top-main">
  <div className="v3-overview"><TicketDashboard total={Number(data.ticketSummary?.all||0)} newCount={Number(data.ticketSummary?.new||0)} today={Number(data.ticketSummary?.today||0)} waiting={Number(data.ticketSummary?.waiting||0)} overdue={Number(data.ticketSummary?.overdue||0)} unassigned={Number(data.ticketSummary?.unassigned||0)} active={followup==='today'?'today':followup==='overdue'?'overdue':followup==='unassigned'?'unassigned':status==='waiting'?'waiting':status==='open'?'new':!followup&&!status?'all':''} onSelect={id=>{setFollowup(['today','overdue','unassigned'].includes(id)?id:'');setStatus(id==='waiting'?'waiting':id==='new'?'open':'');setOffset(0)}}/><TicketCalendar selected={datePreset==='today'?tehranDay():datePreset==='custom'&&dateFrom===dateTo?dateFrom:''} onDay={v=>{setDatePreset('custom');setDateFrom(v);setDateTo(v);setOffset(0)}} onAll={()=>{setDatePreset('all');setOffset(0)}}/></div>
  <ResponsibilityArea key={unifiedRole} role={unifiedRole} category={unifiedCategory} topic={unifiedTopic} group={unifiedGroup} query={query} status={status} sort={sortOrder} statuses={statuses}
   onStatus={value=>{setStatus(value);setFollowup('');setOffset(0)}} onSort={value=>{setSortOrder(value);setOffset(0)}}
   onCategory={id=>{setUnifiedCategory(id);setUnifiedGroup('');setUnifiedTopic('');setOffset(0)}}
   onTopic={title=>{setUnifiedTopic(title);setOffset(0)}}
   onQuery={value=>{setQuery(value);setOffset(0)}}
   onArea={(ids,group)=>{
    const next=ids.length===1?(unifiedCategory===ids[0]?'':ids[0]):'';
    setUnifiedCategory(next);setUnifiedTopic('');
    setUnifiedGroup(next?'':!unifiedCategory&&unifiedGroup===group?'':group);setOffset(0);
   }} onSearch={()=>void refresh()}/>
   </div>
  </div>
  </TicketOverviewFrame>}
  {!tickets&&<div className="intake-active-filters" aria-label="فیلترهای فعال">{[[mailbox?'':channel,communicationChannels.find(c=>c.id===channel)?.name,()=>setChannel('')],[category,data.categories.find((c:any)=>c.id===category)?.title,()=>{setCategory('');setSubtype('')}],[subtype,subtype,()=>setSubtype('')],[query,'جستجو: '+query,()=>setQuery('')],[status,statuses[status],()=>setStatus('')],[followup,followupLabels[followup],()=>setFollowup('')],[requestType,requestTypes[requestType],()=>setRequestType('')],[assignee,assignedRole(assignee),()=>setAssignee('')],[intakeState,intakeStates[intakeState],()=>setIntakeState('')]].filter(([value])=>!!value).map(([value,label,clear]:any)=><button type="button" className="secondary" key={String(value)+'-'+label} onClick={()=>{clear();setOffset(0)}}>{label} ×</button>)}</div>
  }
  {!archived&&canDeleteData(u)&&(!mailbox||Object.keys(picked).length>0)&&<ArchiveSelection rows={data.items} picked={picked} setPicked={setPicked} archive={archiveOperation} after={refresh} disabled={loading||busy||!!error}/>}
  {!mailbox&&<p className="hint" role="status" aria-live="polite">{loading?'در حال به‌روزرسانی فهرست…':fa(data.total)+' مورد'}</p>}{error&&<div className="error-banner">{error}</div>}



  {tickets&&<div className="v3-list-heading"><h3>{unifiedRole==='unclassified'?'پیام‌های نیازمند تعیین حوزه':unifiedRole?'پیام‌های مرتبط با '+(intakeResponsibleRoles.find(r=>r.id===unifiedRole)?.label||'مسئولیت نامشخص'):'همه پیام‌های مرتبط'}</h3><label>تعداد در صفحه <select value={ticketPageSize} onChange={e=>{setTicketPageSize(Number(e.target.value));setOffset(0)}}><option value={5}>۵</option><option value={10}>۱۰</option></select></label></div>}
  <section ref={listRef} className="compact-request-list" aria-busy={loading}>
   {!!data.items.length&&<CompactRequestHeading dateLabel={dateColumn}/>}
   {tickets&&loading?<TicketListSkeleton size={ticketPageSize}/>:tickets&&error?<TicketError onRetry={()=>void refresh()}/>:data.items.length?data.items.map((item:any)=>{
    const origin=ticketSourceLabel(item)||communicationChannels.find(c=>c.id===item.channel)?.name||sources[item.sourceType]||'ثبت سامانه';
    const role=intakeResponsibleRoles.find(r=>r.id===(item.displayRole||item.sourceLabels?.intake_role||item.sourceLabels?.ticket_role))?.label;
    const displayChannel=isOutbound&&item.sent_channel?(item.sent_channel==='website'?'portal':item.sent_channel):origin==='تیکت پژوهشگر'?'portal':item.sourceLabels?.ticket_source==='site'?'ticket':item.channel;
    return <CompactRequestRow key={item.id} title={item.title}
     source={isOutbound&&item.sent_channel==='website'?'کارتابل پژوهشگر':isOutbound&&item.sent_channel==='gmail'?'ایمیل':isOutbound&&item.sent_channel==='sms'?'پیامک':isOutbound&&item.sent_channel==='phone'?'تماس خروجی':origin}
     channel={displayChannel}
     responsibility={data.members.find((member:any)=>member.email===item.assignee)?.name||role||(item.assignee?assignedRole(item.assignee):'در صف واحد مسئول')}
     registeredAt={archived?item.archived_at:isOutbound&&item.sent_at?item.sent_at:item.created_at} due={archived?undefined:item.due}
     status={archived?'حذف‌شده':isOutbound?'ارسال شد':item.request_state==='awaiting_assignment'?'در صف واحد مسئول':statuses[item.status]||item.status}
     answered={archived?undefined:isOutbound?true:item.reply_answered===undefined?undefined:Boolean(Number(item.reply_answered))}
     onOpen={()=>open(item)}
     selection={!archived&&(canDeleteData(u)||tickets&&assignable(item))&&<input type="checkbox" aria-label={'انتخاب '+item.title} disabled={busy||loading}
      checked={Object.hasOwn(picked,item.id)} onChange={e=>{setPicked(p=>{const n={...p};if(e.target.checked)n[item.id]=item.revision;else delete n[item.id];return n});setBulkResults([])}}/>}/>;
   }):tickets?<TicketEmpty onReset={reset}/>:<div className="empty-state"><FolderOpen size={32}/><h3>موردی با این فیلتر پیدا نشد</h3><p>{followup==='today'?'مورد بازی با موعد امروز ثبت نشده است.':followup==='overdue'?'مورد بازی با موعد گذشته ثبت نشده است.':followup==='unassigned'?'مورد بازی بدون مسئول ثبت نشده است.':'فیلترهای فعال بالا را بردارید یا «پاک‌کردن فیلترها» را بزنید.'}</p><button className="secondary" onClick={reset}>نمایش همه پیگیری‌ها</button></div>}</section>
  {tickets&&(checked.length>0||bulkResults.length>0)&&<details className={tickets?'ticket-bulk-panel':'panel'} aria-label="ارجاع دستی چند درخواست"><summary>ارجاع {fa(checked.length)} تیکت انتخاب‌شده</summary><label><input type="checkbox" aria-label="انتخاب همه موارد قابل ارجاع این صفحه" disabled={busy||loading} checked={data.items.some(assignable)&&data.items.filter(assignable).every((i:any)=>Object.hasOwn(picked,i.id))} onChange={e=>{setPicked(e.target.checked?Object.fromEntries(data.items.filter(assignable).map((i:any)=>[i.id,i.revision])):{});setBulkResults([])}}/>انتخاب موارد قابل ارجاع این صفحه</label><label>گیرندهٔ تیکت‌ها<select aria-label="مسئول ارجاع چندتایی" disabled={busy||!checked.length} value={bulkAssignee} onChange={e=>setBulkAssignee(e.target.value)}><option value="">مسئول دارای دسترسی انتخاب کنید</option>{bulkMembers.map((m:any)=><option key={m.email} value={m.email}>{memberRole(m)}</option>)}</select></label><label>دلیل ارجاع دستی<input maxLength={500} value={bulkReason} onChange={e=>setBulkReason(e.target.value)} placeholder="دلیل انتخاب این مسئول"/></label><button type="button" className="primary" disabled={busy||loading||!!error||!checked.length||!bulkMembers.some((m:any)=>m.email===bulkAssignee)||checked.some((i:any)=>requestRouting(i)?.unifiedIntake)&&bulkReason.trim().length<4} onClick={()=>void assignPicked()}>ثبت ارجاع</button><p className="hint">تیکت‌های انتخاب‌شده به همین گیرنده منتقل می‌شوند.</p>{feedback&&<p role="alert">{feedback}</p>}{bulkResults.length>0&&<div role="status">{bulkResults.map((r:any)=><p key={r.id}>{r.title}: {r.ok?'ثبت شد':r.error}</p>)}</div>}</details>}
  <div className="ops-pagination"><button className="secondary" disabled={!offset||loading} onClick={previousPage}>صفحه قبل</button>{mailbox&&<span role="status" aria-live="polite">{loading?'در حال به‌روزرسانی…':data.total?'نمایش '+fa(offset+1)+' تا '+fa(Math.min(offset+pageSize,data.total))+' از '+fa(data.total):'۰ مورد'}</span>}{!tickets&&<span>صفحه {fa(Math.min(Math.floor(offset/pageSize)+1,pageCount))} از {fa(pageCount)}</span>}{tickets&&Array.from({length:Math.min(5,Math.ceil(data.total/pageSize))},(_,i)=>Math.max(0,Math.min(Math.floor(offset/pageSize)-2,Math.ceil(data.total/pageSize)-5))+i).map(p=><button type="button" className={offset===p*pageSize?'primary':'secondary'} key={p} aria-current={offset===p*pageSize?'page':undefined} disabled={loading} onClick={()=>setOffset(p*pageSize)}>{fa(p+1)}</button>)}<button className="secondary" disabled={data.nextOffset===null||loading} onClick={nextPage}>صفحه بعد</button></div>
  {tickets&&<div className="v3-date-tools">
   <details><summary>محدوده تاریخ دریافت</summary>
    <div className="v3-date-range">{[['today','امروز'],['yesterday','دیروز'],['week','این هفته'],['month','این ماه'],['custom','انتخاب تاریخ'],['all','همه تاریخ‌ها']].map(([v,label])=><button type="button" key={v} className={datePreset===v?'primary':'secondary'} aria-pressed={datePreset===v} onClick={()=>{setDatePreset(v);setOffset(0)}}>{label}</button>)}
    {datePreset==='custom'&&<><label>از <input type="date" value={dateFrom} onChange={e=>{setDateFrom(e.target.value);setDateTo(e.target.value);setOffset(0)}}/></label><label>تا <input type="date" min={dateFrom} value={dateTo} onChange={e=>{setDateTo(e.target.value);setOffset(0)}}/></label></>}</div>
   </details>
  </div>}

  {!mailbox&&sourceNote}
  </>}
  </div></div>
 </main>
 {emailTarget&&<OperationsEmailComposer target={emailTarget} onClose={()=>setEmailTarget(null)} onSent={()=>{if(emailTarget.id&&selected){setComment('');void refreshMessage(selected.id)}void refresh();}}/>}
 {modal==='create'&&<div className="modal-backdrop ops-entry-backdrop" onClick={e=>{if(e.target===e.currentTarget&&!busy)setModal('')}}><section className="modal" role="dialog" aria-modal="true" aria-label="ثبت ارتباط" id={!tickets?'ops-inline-entry':undefined}>
 <div className="modal-heading"><h2>{form.isTicket?'ثبت تیکت پیام':form.direction==='visit'?'ثبت مراجعه حضوری':form.direction==='inbound'?'ثبت ارتباط ورودی':'ثبت ارتباط'}</h2><button className="icon-button" disabled={busy} aria-label="بستن" onClick={()=>setModal('')}><X size={20}/></button></div>
 <OperationsIntakeForm form={form} setForm={setForm} user={u} allowed={allowed} eligible={eligible} canCall={canCall} busy={busy} feedback={feedback} onCancel={()=>setModal('')} onSubmit={async payload=>{const ok=await save(payload);if(ok)setModal('');return ok}}/>
 </section></div>}
 </div>
}
