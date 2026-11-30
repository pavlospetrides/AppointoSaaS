import { tokens } from '@appointo/design-tokens';
import { currency, schedulingTimeZone } from '@appointo/domain';

export default function FoundationPage() {
  return (
    <main style={{ padding: tokens.spacing.page }}>
      <h1>Appointo foundation</h1>
      <p>Stage 0.0 · Local web app</p>
      <p>Booking is not available in this local foundation.</p>
      <p>{currency} · {schedulingTimeZone}</p>
    </main>
  );
}
