import { create } from 'zustand';
import { db, Account, CashFlow, Trade, AccountSummary, calcAccountSummary } from './db';

interface AppState {
  accounts: Account[];
  summaries: Record<number, AccountSummary>;
  selectedAccountId: number | null;
  isLoading: boolean;

  loadAccounts: () => Promise<void>;
  addAccount: (account: Omit<Account, 'id' | 'createdAt'>) => Promise<void>;
  updateAccount: (id: number, data: Partial<Account>) => Promise<void>;
  deleteAccount: (id: number) => Promise<void>;

  loadSummary: (accountId: number) => Promise<void>;
  loadAllSummaries: () => Promise<void>;

  addCashFlow: (cashFlow: Omit<CashFlow, 'id'>) => Promise<void>;
  deleteCashFlow: (id: number, accountId: number) => Promise<void>;

  addTrade: (trade: Omit<Trade, 'id'>) => Promise<void>;
  deleteTrade: (id: number, accountId: number) => Promise<void>;

  setSelectedAccount: (id: number | null) => void;

  refreshPrice: (ticker: string) => Promise<void>;
}

export const useStore = create<AppState>((set, get) => ({
  accounts: [],
  summaries: {},
  selectedAccountId: null,
  isLoading: false,

  loadAccounts: async () => {
    const accounts = await db.accounts.filter(a => a.isActive === true).toArray();
    set({ accounts });
  },

  addAccount: async (data) => {
    const id = await db.accounts.add({
      ...data,
      isActive: true,
      createdAt: new Date().toISOString(),
    });
    await get().loadAccounts();
    await get().loadSummary(id as number);
  },

  updateAccount: async (id, data) => {
    await db.accounts.update(id, data);
    await get().loadAccounts();
  },

  deleteAccount: async (id) => {
    await db.accounts.update(id, { isActive: false });
    await get().loadAccounts();
    set(state => {
      const summaries = { ...state.summaries };
      delete summaries[id];
      return { summaries };
    });
  },

  loadSummary: async (accountId) => {
    try {
      const summary = await calcAccountSummary(accountId);
      set(state => ({
        summaries: { ...state.summaries, [accountId]: summary },
      }));
    } catch {}
  },

  loadAllSummaries: async () => {
    set({ isLoading: true });
    const { accounts } = get();
    await Promise.all(accounts.map(a => get().loadSummary(a.id!)));
    set({ isLoading: false });
  },

  addCashFlow: async (cashFlow) => {
    await db.cashFlows.add(cashFlow);
    await get().loadSummary(cashFlow.accountId);
  },

  deleteCashFlow: async (id, accountId) => {
    await db.cashFlows.delete(id);
    await get().loadSummary(accountId);
  },

  addTrade: async (trade) => {
    await db.trades.add(trade);
    await get().loadSummary(trade.accountId);
  },

  deleteTrade: async (id, accountId) => {
    await db.trades.delete(id);
    await get().loadSummary(accountId);
  },

  setSelectedAccount: (id) => set({ selectedAccountId: id }),

  refreshPrice: async (ticker) => {
    try {
      // Yahoo Finance를 CORS 프록시 없이 직접 호출
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?interval=1d&range=1d`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('fetch failed');
      const json = await res.json();
      const meta = json?.chart?.result?.[0]?.meta;
      if (!meta) throw new Error('no data');
      const price: number = meta.regularMarketPrice ?? meta.previousClose;
      const currency: string = meta.currency ?? 'KRW';
      await db.priceCache.put({
        ticker,
        currentPrice: price,
        currency: currency as 'KRW' | 'USD',
        lastUpdated: new Date().toISOString(),
      });
      const { accounts } = get();
      for (const account of accounts) {
        const trade = await db.trades.where('accountId').equals(account.id!).filter(t => t.ticker === ticker).first();
        if (trade) await get().loadSummary(account.id!);
      }
    } catch {}
  },
}));

// 초기 계좌 4개 시드 (최초 1회)
export async function seedDefaultAccounts() {
  const count = await db.accounts.count();
  if (count > 0) return;

  const defaults: Omit<Account, 'id' | 'createdAt'>[] = [
    { name: '연금저축', type: '연금저축', broker: '', currency: 'KRW', isActive: true },
    { name: 'IRP', type: 'IRP', broker: '', currency: 'KRW', isActive: true },
    { name: 'ISA', type: 'ISA', broker: '', currency: 'KRW', isActive: true },
    { name: '일반주식계좌', type: '일반', broker: '', currency: 'KRW', isActive: true },
  ];

  for (const d of defaults) {
    await db.accounts.add({ ...d, createdAt: new Date().toISOString() });
  }
}
