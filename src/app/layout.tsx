import type { Metadata, Viewport } from 'next';
import { GeistSans } from 'geist/font/sans';
import { GeistMono } from 'geist/font/mono';
import './globals.css';

export const metadata: Metadata = {
  title: 'Ahmedabad Atlas — 3D real estate intelligence',
  description: 'A geographic real estate intelligence platform and digital twin of Ahmedabad, with source-attributed data and transparent provenance.',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, maximumScale: 1, themeColor: '#07090d' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`} style={{ ['--font-sans' as any]: 'var(--font-geist-sans)', ['--font-mono' as any]: 'var(--font-geist-mono)' }}>
      <body>{children}</body>
    </html>
  );
}
