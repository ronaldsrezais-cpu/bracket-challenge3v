import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Bracket Challenge',
  description: 'A simple playoff bracket challenge game for friends.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
