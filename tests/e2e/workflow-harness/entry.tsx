// Test-only shell. Production editors and AuthProvider run unchanged against isolated HTTP fixtures.
import {createRoot} from 'react-dom/client';
import {PreviewProvider,usePreview} from '../../../apps/web/src/components/preview-context';
import {AuthProvider,useAuth} from '../../../apps/web/src/auth/client';
import {BusinessHub} from '../../../apps/web/src/business/hub';
import {OperationsEditor} from '../../../apps/web/src/operations/editor';
import {AppNotifications} from '../../../apps/web/src/components/notifications';
import {usePathname,useSearchParams} from 'next/navigation';
import {ProfessionalAvatar} from '../../../apps/web/src/business/professional-avatar';
import {notifySuccess} from '@rantelio/api-client/feedback';
const business='30000000-0000-4000-8000-000000000099';
function Workflow(){const {access}=useAuth(),path=usePathname(),params=useSearchParams();if(!access)return <p>Restoring fixture session</p>;return path==='/business-hub'?<BusinessHub access={access} saved={params.has('saved')} summaries={{[business]:{status:'published',step:7}}}/>:<OperationsEditor businessId={business} view={path.split('/').at(-1)!}/>;}
function FeedbackFixtureControls(){const {access}=useAuth(),{setLocale,setTheme}=usePreview();return <div aria-label="Synthetic feedback test controls"><ProfessionalAvatar businessId={business} staffId="60000000-0000-4000-8000-000000000099" name="Fixture professional"/><button data-testid="fixture-greek" onClick={()=>setLocale('el')}>Fixture Greek</button><button data-testid="fixture-dark" onClick={()=>setTheme('dark')}>Fixture dark</button><button data-testid="fixture-confirmed" onClick={()=>notifySuccess('changesSaved',{actor:access?.profile.id})}>Confirmed synthetic result</button></div>;}
createRoot(document.getElementById('root')!).render(<PreviewProvider><AuthProvider><AppNotifications><Workflow/><FeedbackFixtureControls/></AppNotifications></AuthProvider></PreviewProvider>);
