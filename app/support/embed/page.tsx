import {publicSupportSiteKey} from '../../../lib/public-support';
import {supportAccessReady} from '../../../lib/public-support-access';
import {ResearcherPortal} from '../../../components/support/ResearcherPortal';

export const dynamic='force-dynamic';
export default function EmbeddedSupport(){
 return <ResearcherPortal siteKey={publicSupportSiteKey()} enabled={supportAccessReady()}/>;
}
