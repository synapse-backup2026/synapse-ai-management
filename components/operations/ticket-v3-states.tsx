'use client';
import {Inbox,AlertCircle} from 'lucide-react';
import {intakeResponsibleRoles} from '../../lib/unified-intake-taxonomy';
import './ticket-dashboard.css';

export function HeaderControls({role,onRole}:{role?:string;onRole:(value:string)=>void}){
 return <div className="v3-header-controls" dir="rtl">
  <label>نمای سازمانی<select aria-label="نمای سازمانی" value={role||''} onChange={event=>onRole(event.target.value)}>
   <option value="">نمای مدیریت / تمام موارد مجاز</option>
   {intakeResponsibleRoles.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}
   {role==='unclassified'&&<option value="unclassified">مسئولیت نامشخص</option>}
  </select></label>
 </div>;
}
export function TicketListSkeleton({size=5}:{size?:number}){return <div className="v3-skeleton" role="status" aria-label="در حال دریافت پیام‌ها">{Array.from({length:size},(_,i)=><div key={i} aria-hidden="true"><i/><i/><i/></div>)}</div>}
export function TicketError({onRetry}:{onRetry:()=>void}){return <div className="v3-state" role="alert"><AlertCircle size={28}/><h3>خطا در دریافت اطلاعات</h3><p>دریافت اطلاعات ممکن نشد؛ داده‌ای تغییر نکرده است.</p><button type="button" className="secondary" onClick={onRetry}>تلاش مجدد</button></div>}
export function TicketEmpty({onReset}:{onReset:()=>void}){return <div className="v3-state"><Inbox size={28}/><h3>هیچ پیامی یافت نشد</h3><p>برای مشاهده موارد دیگر، فیلترها را تغییر دهید.</p><button type="button" className="secondary" onClick={onReset}>پاک‌کردن فیلترها</button></div>}

