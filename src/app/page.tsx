'use client';

import { useEffect, useState } from 'react';
import { useStore } from '@/lib/store';
import { useAuth } from '@/lib/auth';
import AppShell from '@/components/AppShell';
import AccountCard from '@/components/AccountCard';
import AddAccountModal from '@/components/AddAccountModal';
import LoginScreen from '@/components/LoginScreen';
import { formatKRW, formatRate } from '@/lib/utils';
import { Plus, RefreshCw } from 'lucide-react';

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const { accounts, summaries, loadAccounts, loadAllSummaries, isLoading, setUid } = useStore();
  const [showAddModal, setShowAddModal] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (user) {
      setUid(user.uid);
    } else {
      setUid(null);
    }
  }, [user]);

  useEffect(() => {
    if (user) loadAccounts();
  }, [user]);

  useEffect(() => {
    if (accounts.length > 0) loadAllSummaries();
  }, [accounts.length]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-slate-400 text-sm">불러오는 중...</div>
      </div>
    );
  }

  if (!user) return <LoginScreen />;

  const handleRefresh = async () => {
    setRefreshing(true);
    const { refreshPrice } = useStore.getState();
    const tickers = new Set<string>();
    Object.values(summaries).forEach(s => s.holdings.forEach(h => tickers.add(h.ticker)));
    await Promise.all([...tickers].map(t => refreshPrice(t)));
    await loadAllSummaries();
    setRefreshing(false);
  };

  const total = Object.values(summaries).reduce(
    (acc, s) => ({ deposited: acc.deposited + s.totalDeposited, evaluation: acc.evaluation + s.evaluationAmount, pnl: acc.pnl + s.totalPnL }),
    { deposited: 0, evaluation: 0, pnl: 0 }
  );
  const totalRate = total.deposited > 0 ? (total.pnl / total.deposited) * 100 : 0;

  return (
    <AppShell>
      <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl p-6 text-white mb-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-medium text-slate-300">전체 포트폴리오</h2>
          <button onClick={handleRefresh} disabled={refreshing}
            className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors disabled:opacity-50">
            <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
            주가 갱신
          </button>
        </div>
        <p className="text-3xl font-bold tabular-nums">{formatKRW(total.evaluation)}</p>
        <p className={`text-lg font-semibold tabular-nums mt-1 ${total.pnl >= 0 ? 'text-red-400' : 'text-blue-400'}`}>
          {formatKRW(total.pnl)}&nbsp;({formatRate(totalRate)})
        </p>
        <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-700 mt-4">
          <div>
            <p className="text-xs text-slate-400 mb-0.5">실입금액</p>
            <p className="font-semibold tabular-nums">{formatKRW(total.deposited)}</p>
          </div>
          <div>
            <p className="text-xs text-slate-400 mb-0.5">수익률</p>
            <p className={`font-bold tabular-nums ${totalRate >= 0 ? 'text-red-400' : 'text-blue-400'}`}>{formatRate(totalRate)}</p>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between mb-3">
        <h2 className="font-bold text-slate-800">계좌 목록</h2>
        <button onClick={() => setShowAddModal(true)}
          className="flex items-center gap-1.5 bg-slate-900 text-white text-sm font-medium px-3 py-1.5 rounded-lg hover:bg-slate-700 transition-colors">
          <Plus size={15} />계좌 추가
        </button>
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-slate-400 text-sm">불러오는 중...</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {accounts.map(account => {
            const summary = summaries[account.id!];
            if (!summary) return <div key={account.id} className="bg-white rounded-2xl border border-slate-200 p-5 animate-pulse h-44" />;
            return <AccountCard key={account.id} summary={summary} />;
          })}
          {accounts.length === 0 && <div className="col-span-2 text-center py-16 text-slate-400 text-sm">계좌를 추가해주세요</div>}
        </div>
      )}

      {showAddModal && <AddAccountModal onClose={() => setShowAddModal(false)} />}
    </AppShell>
  );
}
