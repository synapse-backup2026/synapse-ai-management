import {redirect} from 'next/navigation';
import ResearcherSampleFormFrame from './researcher-sample-form-frame';
import {workspaceUser} from '../../../lib/workspace-user';
import IndependentSampleIntake from '../../../components/laboratory/independent-sample-intake';
import {hasDataAccess} from '../../../lib/auth-policy';
import {canCoordinate} from '../../../lib/lab-execution-policy';
export const dynamic='force-dynamic';
export default async function SampleIntake({searchParams}:{searchParams:Promise<Record<string,string>>}){
 const user=await workspaceUser();
 const params=await searchParams;
 if(params.mode==='referrals')return <ResearcherSampleFormFrame referrals/>;
 if(params.id)redirect('/laboratories?'+new URLSearchParams({id:params.id,caseTab:'samples'}));
 if(params.legacy==='1')redirect('/laboratories');
 const canOpenResearcherForm=hasDataAccess(user,'sample_intake')||canCoordinate(user)||hasDataAccess(user,'research_supervision');
 if(params.mode==='researcher-submissions')return canOpenResearcherForm?<ResearcherSampleFormFrame researcherSubmissions/>:<main><h1>دسترسی به این بخش مجاز نیست</h1></main>;
 if(user.laboratory)return <IndependentSampleIntake/>;
 if(canOpenResearcherForm&&params.mode!=='staff')return <ResearcherSampleFormFrame/>;
 return <IndependentSampleIntake/>;
}
