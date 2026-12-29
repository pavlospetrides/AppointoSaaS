// Test-only shell. The production calendar and transports are rendered unchanged.
import {createRoot} from 'react-dom/client';
import {PreviewProvider} from '../../../apps/web/src/components/preview-context';
import {BusinessCalendar} from '../../../apps/web/src/calendar/calendar';
createRoot(document.getElementById('root')!).render(<PreviewProvider><p>Deterministic UI fixture — no hosted database evidence</p><BusinessCalendar businessId="30000000-0000-4000-8000-000000000099"/></PreviewProvider>);
