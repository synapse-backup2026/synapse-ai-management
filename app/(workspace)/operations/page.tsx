import {redirect} from 'next/navigation';
import CommunicationEngine from '../../../components/workspace/communication-engine';
import {readDispatch} from '../../../lib/dispatch-engine';
import OperationsApp from '../../operations/operations-app';
import {workspaceUser} from '../../../lib/workspace-user';
import {readOperationsData} from '../../../lib/operations-data';
import {isGmailReception} from '../../../lib/intake-policy';
import {canDeleteData} from '../../../lib/deletion-policy';
import {canUseOps} from '../../../lib/ops-policy';
export const dynamic='force-dynamic';
export default async function OperationsPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){const u=await workspaceUser();const requested=await searchParams;if(requested.view==='dispatch'){const params=new URLSearchParams(Object.entries(requested).filter(([,v])=>typeof v==='string') as [string,string][]);try{return <CommunicationEngine initialData={await readDispatch(u,params.get('id')?new URLSearchParams({view:'dispatch'}):params)}/>}catch(e:any){return <main><h1>{e.message}</h1></main>}}if(!canUseOps(u))return <main><h1>دسترسی به این بخش مجاز نیست</h1></main>;const raw=await searchParams;const initialFilters=Object.fromEntries(Object.entries(raw).filter(([,v])=>typeof v==='string'));const p=new URLSearchParams(initialFilters as Record<string,string>);if(p.get('view')==='tickets'){p.set('pageSize','5');if(!p.has('sortOrder'))p.set('sortOrder','desc')}if(p.get('archive')==='1'&&!canDeleteData(u))return <main><h1>دسترسی به حذف‌شده‌ها مجاز نیست</h1></main>;
 if(!p.get('view')&&(!p.get('direction')||p.get('direction')!=='visit'))p.set('pageSize','12');
 let data:Awaited<ReturnType<typeof readOperationsData>>|null=null;
 try{data=await readOperationsData(u,p)}
 catch(e:any){console.error('operations page data load failed',e?.code||e?.message||'unknown')}
 if(p.get('view')==='tickets'&&data?.selected&&isGmailReception(data.selected)){
  redirect('/operations?'+new URLSearchParams({channel:'gmail',id:data.selected.id}));
 }
 return <OperationsApp initialData={data} initialFilters={initialFilters}/>;
}
