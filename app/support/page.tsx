import {supportAccessReady} from '../../lib/public-support-access';
import {ResearcherPortal} from '../../components/support/ResearcherPortal';
import {ResearcherSupportWizard} from '../../components/support/ResearcherSupportWizard';
import {publicSupportSiteKey} from '../../lib/public-support';

export const dynamic='force-dynamic';

export default function SupportPage(){
 if(supportAccessReady())return <ResearcherPortal siteKey={publicSupportSiteKey()} enabled/>;
 return <main dir="rtl"><ResearcherSupportWizard publicSiteKey={publicSupportSiteKey()}/></main>;
}
