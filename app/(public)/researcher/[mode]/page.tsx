import Link from 'next/link';
import {Headset} from 'lucide-react';
import {notFound, redirect} from 'next/navigation';
import {researcherAccessStatus, researcherIdentity} from '../../../../lib/researcher-access';
import AccessForm from './access-form';
import styles from '../../public.module.css';

export const dynamic='force-dynamic';
const modes=['login','register','recover','password','account'] as const;
type Mode=typeof modes[number];

export default async function ResearcherAccess({params,searchParams}:{params:Promise<{mode:string}>;searchParams:Promise<{activation?:string;loggedOut?:string}>}){
 const {mode}=await params;
 if(!modes.includes(mode as Mode))notFound();
 const selected=mode as Mode;
 const user=selected==='account'?await researcherIdentity():null;
 if(selected==='account'&&!user)redirect('/researcher/login');
 return <main className={styles.access}>
  <div className={selected==='register'?styles.registerLayout:styles.singleAccess}>
  <AccessForm mode={selected} status={researcherAccessStatus()} activation={(await searchParams).activation==='1'} name={user?.first_name} loggedOut={(await searchParams).loggedOut==='1'}/>
  {selected==='register'&&<aside className={styles.payArtwork} aria-label="سیناپس پی، خدمات و اعتبار پژوهشی"><img src="/home/researcher-pay-reference.jpeg" alt="سیناپس پی و خدمات پژوهشی" width={1536} height={1024}/></aside>}
  </div>
  <Link className={styles.support} href="/support"><Headset size={16} aria-hidden="true"/> ارتباط با پشتیبانی</Link>
 </main>;
}
