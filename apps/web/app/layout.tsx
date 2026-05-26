import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Doki | Gentle Telehealth',
  description: 'A calm telehealth booking experience for patients and doctors.'
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
