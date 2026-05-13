'use client';

import Link from 'next/link';
import { AccountSummary } from '@/lib/db';
import { formatKRW, formatRate, rateColor, pnlColor, ACCOUNT_TYPE_COLORS } from '@/lib/utils';
import { ChevronRight } from 'lucide-react';

export default function AccountCard({ summary }: { summary: AccountSummary }) {
  const { account, totalDeposited, evaluationAmount, totalPnL, totalPnLRate, holdings } = summary;
  const typeColor = ACCOUNT_TYPE_COLORS[account.type] ?? ACCOUNT_TYPE_COLORS['커스텀'];

  return (
    <Link href={`/account?id=${account.id}`} className="block">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 hover:shadow-md transition-shadow">
        <div className="flex items-start justify-between mb-4">
          <div>
            <span className={`inline-block text-xs font-semibold px-2 py-0.5 rounded-full mb-1 ${typeColor}`}>
              {account.type}
            </span>
            <h3 className="font-bold text-slate-800 text-base">{account.name}</h3>
            {account.broker && <p className="text-xs text-slate-400">{account.broker}</p>}
          </div>
          <ChevronRight size={18} className="text-slate-300 mt-1" />
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-slate-500">실입금액</span>
            <span className="font-medium tabular-nums">{formatKRW(totalDeposited)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-slate-500">평가금액</span>
            <span className="font-semibold tabular-nums">{formatKRW(evaluationAmount)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-slate-500">수익</span>
            <span className={`font-semibold tabular-nums ${pnlColor(totalPnL)}`}>
              {formatKRW(totalPnL)}
            </span>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
          <span className="text-xs text-slate-400">{holdings.length}종목 보유</span>
          <span className={`text-lg font-bold tabular-nums ${rateColor(totalPnLRate)}`}>
            {formatRate(totalPnLRate)}
          </span>
        </div>
      </div>
    </Link>
  );
}
