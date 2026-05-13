'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Settings, TrendingUp, LogOut } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import Image from 'next/image';

const NAV = [
  { href: '/', label: '대시보드', icon: LayoutDashboard },
  { href: '/analytics', label: '분석', icon: TrendingUp },
  { href: '/settings', label: '설정', icon: Settings },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, signOut } = useAuth();

  return (
    <div className="flex flex-col min-h-screen">
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link href="/" className="font-bold text-lg text-slate-800 tracking-tight">
            📈 투자 매매일지
          </Link>

          <div className="flex items-center gap-2">
            <nav className="hidden sm:flex gap-1">
              {NAV.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors
                    ${pathname === href ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
                >
                  <Icon size={15} />
                  {label}
                </Link>
              ))}
            </nav>

            {user && (
              <div className="flex items-center gap-2 ml-2">
                {user.photoURL && (
                  <Image
                    src={user.photoURL}
                    alt={user.displayName ?? ''}
                    width={28}
                    height={28}
                    className="rounded-full"
                  />
                )}
                <button
                  onClick={signOut}
                  className="text-slate-400 hover:text-slate-700 p-1"
                  title="로그아웃"
                >
                  <LogOut size={16} />
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl mx-auto w-full px-4 py-6 pb-20 sm:pb-6">
        {children}
      </main>

      <nav className="sm:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 z-40">
        <div className="flex">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={`flex-1 flex flex-col items-center py-2 gap-0.5 text-xs font-medium transition-colors
                ${pathname === href ? 'text-slate-900' : 'text-slate-400'}`}
            >
              <Icon size={20} />
              {label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
