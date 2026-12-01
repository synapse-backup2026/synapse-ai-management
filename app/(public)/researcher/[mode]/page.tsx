import Link from 'next/link';
import {Headset} from 'lucide-react';
import {notFound, redirect} from 'next/navigation';
import {researcherAccessStatus, researcherIdentity} from '../../../../lib/researcher-access';
import AccessForm from './access-form';
import ResearcherPanel from './researcher-panel';
import styles from '../../public.module.css';

export const dynamic='force-dynamic';
const modes=['login','register','recover','password','account'] as const;
type Mode=typeof modes[number];

export default async function ResearcherAccess({params,searchParams}:{params:Promise<{mode:string}>;searchParams:Promise<{activation?:string;loggedOut?:string;section?:string;q?:string;promotion?:string}>}){
 const {mode}=await params;
 if(!modes.includes(mode as Mode))notFound();
 const selected=mode as Mode;
 const query=await searchParams;
 const status=researcherAccessStatus();
 if(selected==='account'){
  const user=await researcherIdentity();
  if(!user)redirect('/researcher/login');
  return <div className={styles.researcherPage}><ResearcherPanel accountId={user.id} name={user.first_name} email={user.email} section={query.section} query={query.q} logout={<AccessForm mode="account" status={status} activation={false} loggedOut={false}/>}/></div>;
 }
 if((selected==='login'||selected==='register'&&query.promotion!=='1')&&query.loggedOut!=='1'&&await researcherIdentity())redirect('/researcher/account');
 return <main className={styles.access}>
  <div className={selected==='register'?styles.registerLayout:styles.singleAccess}>
  <AccessForm mode={selected} status={status} activation={query.activation==='1'} loggedOut={query.loggedOut==='1'}/>
  {selected==='register'&&<aside id="synapse-pay" className={styles.payArtwork} aria-label="سیناپس پی، خدمات و اعتبار پژوهشی"><img src="/home/researcher-pay-reference.jpeg" alt="سیناپس پی و خدمات پژوهشی" width={1536} height={1024}/></aside>}
  </div>
  <Link className={styles.support} href="/support"><Headset size={16} aria-hidden="true"/> ارتباط با پشتیبانی</Link>
 </main>;
}
