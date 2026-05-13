import { create } from 'zustand';
import {
  Account, CashFlow, Trade, AccountSummary,
  getAccounts, addAccount as fbAddAccount, updateAccount as fbUpdateAccount, deleteAccount as fbDeleteAccount,
  getCashFlows, addCashFlow as fbAddCashFlow, deleteCashFlow as fbDeleteCashFlow,
  getTrades, addTrade as fbAddTrade, deleteTrade as fbDeleteTrade,
  getPriceCache, setPriceCache,
  calcAccountSummary, seedDefaultAccounts,
} from './db';

interface AppState {
  uid: string | null;
  accounts: Account[];
  summaries: Record<string, AccountSummary>;
  isLoading: boolean;

  setUid: (uid: string | null) => void;
  loadAccounts: () => Promise<void>;
  addAccount: (data: Omit<Account, 'id' | 'createdAt' | 'order'>) => Promise<void>;
  updateAccount: (id: string, data: Partial<Account>) => Promise<void>;
  deleteAccount: (id: string) => Promise<void>;

  loadSummary: (accountId: string) => Promise<void>;
  loadAllSummaries: () => Promise<void>;

  addCashFlow: (data: Omit<CashFlow, 'id'>) => Promise<void>;
  deleteCashFlow: (id: string, accountId: string) => Promise<void>;

  addTrade: (data: Omit<Trade, 'id'>) => Promise<void>;
  deleteTrade: (id: string, accountId: string) => Promise<void>;

  refreshPrice: (ticker: string) => Promise<void>;
}

export const useStore = create<AppState>((set, get) => ({
  uid: null,
  accounts: [],
  summaries: {},
  isLoading: false,

  setUid: (uid) => {
    set({ uid, accounts: [], summaries: {} });
  },

  loadAccounts: async () => {
    const { uid } = get();
    if (!uid) return;
    await seedDefaultAccounts(uid);
    const accounts = await getAccounts(uid);
    set({ accounts });
  },

  addAccount: async (data) => {
    const { uid, accounts } = get();
    if (!uid) return;
    const id = await fbAddAccount(uid, {
      ...data,
      isActive: true,
      createdAt: new Date().toISOString(),
      order: accounts.length,
    });
    await get().loadAccounts();
    await get().loadSummary(id);
  },

  updateAccount: async (id, data) => {
    const { uid } = get();
    if (!uid) return;
    await fbUpdateAccount(uid, id, data);
    await get().loadAccounts();
  },

  deleteAccount: async (id) => {
    const { uid } = get();
    if (!uid) return;
    await fbDeleteAccount(uid, id);
    await get().loadAccounts();
    set(state => {
      const summaries = { ...state.summaries };
      delete summaries[id];
      return { summaries };
    });
  },

  loadSummary: async (accountId) => {
    const { uid, accounts } = get();
    if (!uid) return;
    const account = accounts.find(a => a.id === accountId);
    if (!account) return;
    try {
      const summary = await calcAccountSummary(uid, account);
      set(state => ({ summaries: { ...state.summaries, [accountId]: summary } }));
    } catch {}
  },

  loadAllSummaries: async () => {
    set({ isLoading: true });
    const { accounts } = get();
    await Promise.all(accounts.map(a => get().loadSummary(a.id!)));
    set({ isLoading: false });
  },

  addCashFlow: async (data) => {
    const { uid } = get();
    if (!uid) return;
    await fbAddCashFlow(uid, data);
    await get().loadSummary(data.accountId);
  },

  deleteCashFlow: async (id, accountId) => {
    const { uid } = get();
    if (!uid) return;
    await fbDeleteCashFlow(uid, id);
    await get().loadSummary(accountId);
  },

  addTrade: async (data) => {
    const { uid } = get();
    if (!uid) return;
    await fbAddTrade(uid, data);
    await get().loadSummary(data.accountId);
  },

  deleteTrade: async (id, accountId) => {
    const { uid } = get();
    if (!uid) return;
    await fbDeleteTrade(uid, id);
    await get().loadSummary(accountId);
  },

  refreshPrice: async (ticker) => {
    const { uid } = get();
    if (!uid) return;
    try {
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?interval=1d&range=1d`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('fetch failed');
      const json = await res.json();
      const meta = json?.chart?.result?.[0]?.meta;
      if (!meta) throw new Error('no data');
      const price: number = meta.regularMarketPrice ?? meta.previousClose;
      const currency: string = meta.currency ?? 'KRW';
      await setPriceCache(uid, {
        ticker,
        currentPrice: price,
        currency: currency as 'KRW' | 'USD',
        lastUpdated: new Date().toISOString(),
      });
      const { accounts } = get();
      for (const account of accounts) {
        const trades = await getTrades(uid, account.id!);
        if (trades.some(t => t.ticker === ticker)) {
          await get().loadSummary(account.id!);
        }
      }
    } catch {}
  },
}));
