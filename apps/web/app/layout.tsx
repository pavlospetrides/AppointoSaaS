import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { PreviewProvider } from '../src/components/preview-context';
import './globals.css';
import { AuthProvider } from '../src/auth/client';
import {PreferencesBridge} from '../src/account/customer-account';
import {AppNotifications} from '../src/components/notifications';
// Nonce-bound Next.js scripts require request-time rendering.
export const dynamic='force-dynamic';

export const metadata: Metadata = {
  title: { default: 'Rantelio — Make time for you', template: '%s | Rantelio' },
  description: 'Discover local services in Cyprus. Rantelio marketplace interface preview, in Greek and English. No real bookings in this demo.',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body><PreviewProvider><AuthProvider><AppNotifications><PreferencesBridge/>{children}</AppNotifications></AuthProvider></PreviewProvider></body>
    </html>
  );
}
