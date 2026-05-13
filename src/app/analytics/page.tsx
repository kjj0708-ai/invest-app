'use client';

import { useEffect } from 'react';
import { useStore } from '@/lib/store';
import { useAuth } from '@/lib/auth';
import AppShell from '@/components/AppShell';
import LoginScreen from '@/components/LoginScreen';
import { formatKRW, formatRate, pnlColor, rateColor, ACCOUNT_TYPE_COLORS } from '@/lib/utils';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, PieChart, Pie, Legend,
} from 'recharts';

const COLORS = ['#6366f1', '#22c55e', '#f59e0b', '#ef4444', '#3b82f6', '#8b5cf6'];

export default function AnalyticsPage() {
  const { user, loading } = useAuth();
  const { accounts, summaries, loadAccounts, loadAllSummaries } = useStore();

  useEffect(() => { if (user) loadAccounts(); }, [user]);
  useEffect(() => { if (accounts.length > 0) loadAllSummaries(); }, [accounts.length]);

  if (loading) return <div className="min-h-screen flex items-center justify-center"><div className="text-slate-400 text-sm">불러오는 중...</div></div>;
  if (!user) return <LoginScreen />;

  const summaryList = accounts
    .map(a => summaries[a.id!])
    .filter(Boolean);

  // 계좌별 수익률 차트 데이터
  const barData = summaryList.map(s => ({
    name: s.account.name,
    수익률: parseFloat(s.totalPnLRate.toFixed(2)),
    평가금액: s.evaluationAmount,
    실입금액: s.totalDeposited,
  }));

  // 포트폴리오 비중 (평가금액 기준)
  const totalEval = summaryList.reduce((s, a) => s + a.evaluationAmount, 0);
  const pieData = summaryList
    .filter(s => s.evaluationAmount > 0)
    .map(s => ({
      name: s.account.name,
      value: parseFloat(((s.evaluationAmount / totalEval) * 100).toFixed(1)),
    }));

  // 전체 보유 종목 수익률 순위
  const allHoldings = summaryList.flatMap(s => s.holdings).sort((a, b) => b.unrealizedPnLRate - a.unrealizedPnLRate);

  return (
    <AppShell>
      <h1 className="font-bold text-2xl text-slate-800 mb-6">분석</h1>

      {/* 계좌별 수익률 */}
      <section className="mb-8">
        <h2 className="font-bold text-slate-700 mb-3">계좌별 수익률</h2>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          {barData.length === 0 ? (
            <p className="text-center py-8 text-slate-400 text-sm">데이터 없음</p>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={barData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tickFormatter={v => `${v}%`} tick={{ fontSize: 11 }} />
                <Tooltip
                  formatter={(value) => [`${value}%`, '수익률']}
                  labelStyle={{ fontSize: 12 }}
                />
                <Bar dataKey="수익률" radius={[6, 6, 0, 0]}>
                  {barData.map((entry, i) => (
                    <Cell key={i} fill={entry.수익률 >= 0 ? '#ef4444' : '#3b82f6'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      {/* 포트폴리오 비중 */}
      <section className="mb-8">
        <h2 className="font-bold text-slate-700 mb-3">계좌별 비중</h2>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          {pieData.length === 0 ? (
            <p className="text-center py-8 text-slate-400 text-sm">데이터 없음</p>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={90}
                  paddingAngle={3}
                  dataKey="value"
                  label={({ name, value }) => `${name} ${value}%`}
                  labelLine={false}
                >
                  {pieData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => `${v}%`} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      {/* 보유 종목 수익률 순위 */}
      <section>
        <h2 className="font-bold text-slate-700 mb-3">종목별 수익률</h2>
        <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
          {allHoldings.length === 0 && (
            <p className="text-center py-8 text-slate-400 text-sm">보유 종목 없음</p>
          )}
          {allHoldings.map((h, i) => (
            <div key={`${h.accountId}-${h.ticker}`} className="flex items-center gap-3 px-4 py-3">
              <span className="text-sm font-bold text-slate-300 w-5 tabular-nums">{i + 1}</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold truncate">{h.name}</p>
                <p className="text-xs text-slate-400">{h.ticker}</p>
              </div>
              <div className="text-right">
                <p className={`font-bold tabular-nums text-sm ${rateColor(h.unrealizedPnLRate)}`}>
                  {formatRate(h.unrealizedPnLRate)}
                </p>
                <p className={`text-xs tabular-nums ${pnlColor(h.unrealizedPnL)}`}>
                  {formatKRW(h.unrealizedPnL)}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </AppShell>
  );
}
