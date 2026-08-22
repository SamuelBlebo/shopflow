import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'ShopFlow',
  description: 'Run your shop from the WhatsApp chat you already use.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
