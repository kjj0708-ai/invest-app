import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '투자 매매일지',
  description: '실입금액 기준 수익률 관리 앱',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className="h-full">
      <body className="min-h-full bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
