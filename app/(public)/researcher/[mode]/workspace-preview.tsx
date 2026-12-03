import Link from 'next/link';
import styles from './dashboard-home.module.css';

export const workspaceTitles={
 assistant:'دستیار هوشمند پژوهشی',
 studio:'استودیو تحلیل داده‌ها',
 lab:'ابزارهای تخصصی آزمایشگاهی',
 vision:'بینایی هوشمند آزمایشگاهی',
 ideas:'اتاق فکر علمی',
} as const;

export type WorkspaceId=keyof typeof workspaceTitles;
export function isWorkspaceId(value?:string):value is WorkspaceId{
 return !!value&&Object.hasOwn(workspaceTitles,value);
}

export function WorkspacePreview({workspace,session}:{workspace:WorkspaceId;session:boolean}){
 const title=workspaceTitles[workspace];
 const activeSession=workspace==='ideas'&&session;
 const image=activeSession?'ideas-session':workspace;
 return <section className={styles.workspacePreview} aria-label={title}>
  <h1>{title}</h1>
  <p>پیش‌نمایش طراحی</p>
  {workspace==='ideas'&&<nav aria-label="نماهای اتاق فکر علمی">
   <Link href="/researcher/account?section=ideas" aria-current={!activeSession?'page':undefined}>تعریف جلسه</Link>
   <Link href="/researcher/account?section=ideas-session" aria-current={activeSession?'page':undefined}>نمای جلسه و خروجی‌ها</Link>
  </nav>}
  <img src={'/home/researcher-workspaces/'+image+'.webp'} alt={title+(activeSession?'، نمای جلسه و خروجی‌ها':'، طرح صفحه')} />
 </section>;
}
