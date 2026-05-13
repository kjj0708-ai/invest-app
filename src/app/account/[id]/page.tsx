'use client';

import { useEffect, useState } from 'react';
import { use } from 'react';
import { useStore } from '@/lib/store';
import { db, CashFlow, Trade } from '@/lib/db';
import AppShell from '@/components/AppShell';
import CashFlowModal from '@/components/CashFlowModal';
import TradeModal from '@/components/TradeModal';
import { formatKRW, formatRate, formatNumber, rateColor, pnlColor, ACCOUNT_TYPE_COLORS } from '@/lib/utils';
import { ArrowLeft, Plus, Trash2, RefreshCw, TrendingUp, TrendingDown } from 'lucide-react';
import Link from 'next/link';
import dayjs from 'dayjs';

type Tab = 'holdings' | 'cashflow' | 'trades';

export default function AccountDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const accountId = parseInt(id);

  const { summaries, loadSummary, deleteCashFlow, deleteTrade, refreshPrice } = useStore();
  const summary = summaries[accountId];

  const [tab, setTab] = useState<Tab>('holdings');
  const [showCashFlow, setShowCashFlow] = useState(false);
  const [showTrade, setShowTrade] = useState(false);
  const [tradeType, setTradeType] = useState<'buy' | 'sell'>('buy');
  const [cashFlows, setCashFlows] = useState<CashFlow[]>([]);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadSummary(accountId);
    loadHistory();
  }, [accountId]);

  const loadHistory = async () => {
    const [cf, tr] = await Promise.all([
      db.cashFlows.where('accountId').equals(accountId).reverse().sortBy('date'),
      db.trades.where('accountId').equals(accountId).reverse().sortBy('date'),
    ]);
    setCashFlows(cf);
    setTrades(tr);
  };

  const handleDeleteCashFlow = async (cfId: number) => {
    if (!confirm('삭제할까요?')) return;
    await deleteCashFlow(cfId, accountId);
    await loadHistory();
  };

  const handleDeleteTrade = async (tradeId: number) => {
    if (!confirm('삭제할까요?')) return;
    await deleteTrade(tradeId, accountId);
    await loadHistory();
  };

  const handleRefresh = async () => {
    if (!summary) return;
    setRefreshing(true);
    await Promise.all(summary.holdings.map(h => refreshPrice(h.ticker)));
    setRefreshing(false);
  };

  const afterModal = async () => {
    await loadSummary(accountId);
    await loadHistory();
  };

  if (!summary) {
    return (
      <AppShell>
        <div className="text-center py-16 text-slate-400">불러오는 중...</div>
      </AppShell>
    );
  }

  const { account, totalDeposited, evaluationAmount, totalPnL, totalPnLRate, cash, holdings, realizedPnL } = summary;
  const typeColor = ACCOUNT_TYPE_COLORS[account.type] ?? ACCOUNT_TYPE_COLORS['커스텀'];

  const TAB_LABELS: { key: Tab; label: string }[] = [
    { key: 'holdings', label: `보유종목 (${holdings.length})` },
    { key: 'cashflow', label: `입출금 (${cashFlows.length})` },
    { key: 'trades', label: `매매내역 (${trades.length})` },
  ];

  return (
    <AppShell>
      {/* 상단 네비 */}
      <div className="flex items-center gap-3 mb-5">
        <Link href="/" className="text-slate-400 hover:text-slate-700">
          <ArrowLeft size={20} />
        </Link>
        <div>
          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${typeColor}`}>{account.type}</span>
          <h1 className="font-bold text-xl text-slate-800 mt-0.5">{account.name}</h1>
          {account.broker && <p className="text-xs text-slate-400">{account.broker}</p>}
        </div>
      </div>

      {/* 계좌 요약 */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 mb-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm text-slate-500 mb-1">평가금액</p>
            <p className="text-2xl font-bold tabular-nums">{formatKRW(evaluationAmount)}</p>
            <p className={`text-base font-semibold tabular-nums mt-1 ${pnlColor(totalPnL)}`}>
              {formatKRW(totalPnL)}&nbsp;({formatRate(totalPnLRate)})
            </p>
          </div>
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="text-slate-400 hover:text-slate-700 disabled:opacity-40"
          >
            <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-slate-100">
          <div className="text-center">
            <p className="text-xs text-slate-400">실입금액</p>
            <p className="text-sm font-semibold tabular-nums mt-0.5">{formatKRW(totalDeposited)}</p>
          </div>
          <div className="text-center">
            <p className="text-xs text-slate-400">예수금</p>
            <p className="text-sm font-semibold tabular-nums mt-0.5">{formatKRW(cash)}</p>
          </div>
          <div className="text-center">
            <p className="text-xs text-slate-400">실현손익</p>
            <p className={`text-sm font-semibold tabular-nums mt-0.5 ${pnlColor(realizedPnL)}`}>
              {formatKRW(realizedPnL)}
            </p>
          </div>
        </div>
      </div>

      {/* 액션 버튼 */}
      <div className="flex gap-2 mb-5">
        <button
          onClick={() => { setShowCashFlow(true); }}
          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <Plus size={15} />
          입출금
        </button>
        <button
          onClick={() => { setTradeType('buy'); setShowTrade(true); }}
          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-red-500 text-white text-sm font-bold hover:bg-red-600"
        >
          <TrendingUp size={15} />
          매수
        </button>
        <button
          onClick={() => { setTradeType('sell'); setShowTrade(true); }}
          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-blue-500 text-white text-sm font-bold hover:bg-blue-600"
        >
          <TrendingDown size={15} />
          매도
        </button>
      </div>

      {/* 탭 */}
      <div className="flex border-b border-slate-200 mb-4">
        {TAB_LABELS.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors
              ${tab === key
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-700'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 보유종목 */}
      {tab === 'holdings' && (
        <div className="space-y-3">
          {holdings.length === 0 && (
            <p className="text-center py-12 text-slate-400 text-sm">보유 종목이 없습니다</p>
          )}
          {holdings.map(h => (
            <div key={h.ticker} className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <p className="font-bold text-slate-800">{h.name}</p>
                  <p className="text-xs text-slate-400">{h.ticker}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold tabular-nums">{formatKRW(h.evaluationAmount)}</p>
                  <p className={`text-sm font-semibold tabular-nums ${pnlColor(h.unrealizedPnL)}`}>
                    {formatKRW(h.unrealizedPnL)} ({formatRate(h.unrealizedPnLRate)})
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs text-slate-500">
                <div>
                  <span className="block">수량</span>
                  <span className="font-semibold text-slate-700 tabular-nums">{formatNumber(h.quantity, 4)}</span>
                </div>
                <div>
                  <span className="block">평균단가</span>
                  <span className="font-semibold text-slate-700 tabular-nums">{formatNumber(h.avgPrice, 2)}</span>
                </div>
                <div>
                  <span className="block">현재가</span>
                  <span className="font-semibold text-slate-700 tabular-nums">{formatNumber(h.currentPrice, 2)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 입출금 내역 */}
      {tab === 'cashflow' && (
        <div className="space-y-2">
          {cashFlows.length === 0 && (
            <p className="text-center py-12 text-slate-400 text-sm">입출금 내역이 없습니다</p>
          )}
          {cashFlows.map(cf => (
            <div key={cf.id} className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full
                  ${cf.type === 'deposit' ? 'bg-green-100 text-green-700'
                    : cf.type === 'withdrawal' ? 'bg-red-100 text-red-700'
                    : 'bg-yellow-100 text-yellow-700'}`}>
                  {cf.type === 'deposit' ? '입금' : cf.type === 'withdrawal' ? '출금' : '배당'}
                </span>
                <div>
                  <p className="text-sm font-semibold tabular-nums">{formatKRW(cf.amount)}</p>
                  {cf.memo && <p className="text-xs text-slate-400">{cf.memo}</p>}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-400">{dayjs(cf.date).format('YY.MM.DD')}</span>
                <button onClick={() => handleDeleteCashFlow(cf.id!)} className="text-slate-300 hover:text-red-500">
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 매매 내역 */}
      {tab === 'trades' && (
        <div className="space-y-2">
          {trades.length === 0 && (
            <p className="text-center py-12 text-slate-400 text-sm">매매 내역이 없습니다</p>
          )}
          {trades.map(tr => (
            <div key={tr.id} className="bg-white rounded-xl border border-slate-200 px-4 py-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full
                    ${tr.tradeType === 'buy' ? 'bg-red-100 text-red-600' : 'bg-blue-100 text-blue-600'}`}>
                    {tr.tradeType === 'buy' ? '매수' : '매도'}
                  </span>
                  <div>
                    <p className="text-sm font-bold">{tr.name}</p>
                    <p className="text-xs text-slate-400">{tr.ticker}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">{dayjs(tr.date).format('YY.MM.DD')}</span>
                  <button onClick={() => handleDeleteTrade(tr.id!)} className="text-slate-300 hover:text-red-500">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-1 mt-2 text-xs text-slate-500">
                <span>수량 <b className="text-slate-700">{formatNumber(tr.quantity, 4)}</b></span>
                <span>단가 <b className="text-slate-700">{formatNumber(tr.price, 2)}</b></span>
                <span>금액 <b className="text-slate-700">{formatKRW(tr.quantity * tr.price)}</b></span>
              </div>
              {tr.memo && <p className="text-xs text-slate-400 mt-1">{tr.memo}</p>}
            </div>
          ))}
        </div>
      )}

      {showCashFlow && (
        <CashFlowModal
          accountId={accountId}
          onClose={() => { setShowCashFlow(false); afterModal(); }}
        />
      )}
      {showTrade && (
        <TradeModal
          accountId={accountId}
          defaultType={tradeType}
          onClose={() => { setShowTrade(false); afterModal(); }}
        />
      )}
    </AppShell>
  );
}
