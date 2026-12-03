import {AssistantTools,LabTools,ThinkTank,VisionTools} from './workspace-tools';
import DataStudio from './workspace-studio';
import styles from './dashboard-home.module.css';

export const workspaceTitles={
 assistant:'دستیار هوشمند پژوهشی',
 studio:'آنالیزور آماری و تحلیلی هوشمند',
 lab:'کارگاه هوشمند طراحی و عملیات آزمایشگاهی',
 vision:'پاتولوژیست تخصصی هوشمند',
 ideas:'اتاق هم‌اندیشی هوشمند پژوهش',
} as const;

export type WorkspaceId=keyof typeof workspaceTitles;
export function isWorkspaceId(value?:string):value is WorkspaceId{
 return !!value&&Object.hasOwn(workspaceTitles,value);
}

export function WorkspacePreview({workspace,session}:{workspace:WorkspaceId;session:boolean}){
 const title=workspaceTitles[workspace];
 return <section className={styles.workspacePreview} aria-label={title}>
  <h1>{title}</h1>
  {workspace==='assistant'?<AssistantTools/>:workspace==='studio'?<DataStudio/>:workspace==='lab'?<LabTools/>:
   workspace==='vision'?<VisionTools/>:<ThinkTank session={session}/>}
 </section>;
}
