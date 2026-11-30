import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { tokens } from '@appointo/design-tokens';
import './globals.css';

export const metadata: Metadata = {
  title: 'Appointo — local foundation',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body style={{ backgroundColor: tokens.color.background, color: tokens.color.text }}>
        {children}
      </body>
    </html>
  );
}
