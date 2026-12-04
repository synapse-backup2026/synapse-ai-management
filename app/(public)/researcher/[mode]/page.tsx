import Link from 'next/link';
import {Headset} from 'lucide-react';
import {notFound, redirect} from 'next/navigation';
import {researcherAccessStatus, researcherContact, researcherIdentity} from '../../../../lib/researcher-access';
import AccessForm from './access-form';
import ResearcherPanel, {plusCards} from './researcher-panel';
import styles from '../../public.module.css';

export const dynamic='force-dynamic';
const modes=['login','register','recover','password','account'] as const;
type Mode=typeof modes[number];

export default async function ResearcherAccess({params,searchParams}:{params:Promise<{mode:string}>;searchParams:Promise<{activation?:string;loggedOut?:string;passwordChanged?:string;section?:string;record?:string;q?:string;promotion?:string}>}){
 const {mode}=await params;
 if(!modes.includes(mode as Mode))notFound();
 const selected=mode as Mode;
 const query=await searchParams;
 const status=researcherAccessStatus();
 if(selected==='account'){
  const user=await researcherIdentity();
  if(!user)redirect('/researcher/login');
  const contact=researcherContact(user);
  return <div className={styles.researcherPage}><ResearcherPanel accountId={user.id} name={contact.displayName||user.first_name} email={user.email} section={query.section} record={query.record} query={query.q} contact={contact}/></div>;
 }
 if((selected==='login'||selected==='register'&&query.promotion!=='1')&&query.loggedOut!=='1'&&await researcherIdentity())redirect('/researcher/account');
 const showPlus=selected==='login'||selected==='register';
 return <main className={styles.access}>
  <div className={showPlus?styles.registerLayout:styles.singleAccess}>
  <AccessForm mode={selected} status={status} activation={query.activation==='1'} loggedOut={query.loggedOut==='1'} passwordChanged={query.passwordChanged==='1'}/>
  {showPlus&&<aside id="synapse-pay" className={styles.accessPlus} aria-labelledby="access-plus-title">
   <h2 id="access-plus-title" lang="en" dir="ltr">SYNAPSE PLUS+</h2>
   <p>فرصت‌های بیشتر، مسیر پژوهشی هوشمندتر</p>
   <dl>{plusCards.map(([title,description])=><div key={title}>
    <dt lang="en" dir="ltr">{title}</dt><dd>{description}</dd>
   </div>)}</dl>
  </aside>}
  </div>
  <Link className={styles.support} href="/support"><Headset size={16} aria-hidden="true"/> ارتباط با پشتیبانی</Link>
 </main>;
}
