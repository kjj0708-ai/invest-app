import {
  collection, doc, addDoc, updateDoc, deleteDoc,
  getDocs, query, where, setDoc, getDoc,
} from 'firebase/firestore';
import { db } from './firebase';

export type AccountType = '연금저축' | 'IRP' | 'ISA' | '일반' | '커스텀';
export type Currency = 'KRW' | 'USD';
export type CashFlowType = 'deposit' | 'withdrawal' | 'dividend';
export type TradeType = 'buy' | 'sell';

export interface Account {
  id?: string;
  name: string;
  type: AccountType;
  broker: string;
  currency: Currency;
  isActive: boolean;
  createdAt: string;
  order: number;
}

export interface CashFlow {
  id?: string;
  accountId: string;
  type: CashFlowType;
  amount: number;
  date: string;
  memo: string;
}

export interface Trade {
  id?: string;
  accountId: string;
  ticker: string;
  name: string;
  tradeType: TradeType;
  quantity: number;
  price: number;
  fee: number;
  tax: number;
  date: string;
  memo: string;
  exchangeRate: number;
}

export interface PriceCache {
  ticker: string;
  currentPrice: number;
  currency: Currency;
  lastUpdated: string;
}

// ────────────────────────────────────────────────────────────
// Firestore path helpers
// ────────────────────────────────────────────────────────────
const userRef = (uid: string) => doc(db, 'users', uid);
const accountsCol = (uid: string) => collection(db, 'users', uid, 'accounts');
const cashFlowsCol = (uid: string) => collection(db, 'users', uid, 'cashFlows');
const tradesCol = (uid: string) => collection(db, 'users', uid, 'trades');
const priceCacheCol = (uid: string) => collection(db, 'users', uid, 'priceCache');

// ────────────────────────────────────────────────────────────
// Accounts
// ────────────────────────────────────────────────────────────
export async function getAccounts(uid: string): Promise<Account[]> {
  const snap = await getDocs(accountsCol(uid));
  return snap.docs
    .map(d => ({ id: d.id, ...d.data() } as Account))
    .filter(a => a.isActive)
    .sort((a, b) => a.order - b.order);
}

export async function addAccount(uid: string, data: Omit<Account, 'id'>): Promise<string> {
  const ref = await addDoc(accountsCol(uid), data);
  return ref.id;
}

export async function updateAccount(uid: string, id: string, data: Partial<Account>) {
  await updateDoc(doc(accountsCol(uid), id), data);
}

export async function deleteAccount(uid: string, id: string) {
  await updateDoc(doc(accountsCol(uid), id), { isActive: false });
}

// ────────────────────────────────────────────────────────────
// CashFlows
// ────────────────────────────────────────────────────────────
export async function getCashFlows(uid: string, accountId: string): Promise<CashFlow[]> {
  const snap = await getDocs(query(cashFlowsCol(uid), where('accountId', '==', accountId)));
  return snap.docs
    .map(d => ({ id: d.id, ...d.data() } as CashFlow))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export async function addCashFlow(uid: string, data: Omit<CashFlow, 'id'>): Promise<string> {
  const ref = await addDoc(cashFlowsCol(uid), data);
  return ref.id;
}

export async function deleteCashFlow(uid: string, id: string) {
  await deleteDoc(doc(cashFlowsCol(uid), id));
}

// ────────────────────────────────────────────────────────────
// Trades
// ────────────────────────────────────────────────────────────
export async function getTrades(uid: string, accountId: string): Promise<Trade[]> {
  const snap = await getDocs(query(tradesCol(uid), where('accountId', '==', accountId)));
  return snap.docs
    .map(d => ({ id: d.id, ...d.data() } as Trade))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export async function addTrade(uid: string, data: Omit<Trade, 'id'>): Promise<string> {
  const ref = await addDoc(tradesCol(uid), data);
  return ref.id;
}

export async function deleteTrade(uid: string, id: string) {
  await deleteDoc(doc(tradesCol(uid), id));
}

// ────────────────────────────────────────────────────────────
// Price Cache
// ────────────────────────────────────────────────────────────
export async function getPriceCache(uid: string, ticker: string): Promise<PriceCache | null> {
  const snap = await getDoc(doc(priceCacheCol(uid), ticker));
  return snap.exists() ? (snap.data() as PriceCache) : null;
}

export async function setPriceCache(uid: string, data: PriceCache) {
  await setDoc(doc(priceCacheCol(uid), data.ticker), data);
}

// ────────────────────────────────────────────────────────────
// Default accounts seed
// ────────────────────────────────────────────────────────────
export async function seedDefaultAccounts(uid: string) {
  const existing = await getAccounts(uid);
  if (existing.length > 0) return;

  const defaults: Omit<Account, 'id'>[] = [
    { name: '연금저축', type: '연금저축', broker: '', currency: 'KRW', isActive: true, createdAt: new Date().toISOString(), order: 0 },
    { name: 'IRP', type: 'IRP', broker: '', currency: 'KRW', isActive: true, createdAt: new Date().toISOString(), order: 1 },
    { name: 'ISA', type: 'ISA', broker: '', currency: 'KRW', isActive: true, createdAt: new Date().toISOString(), order: 2 },
    { name: '일반주식계좌', type: '일반', broker: '', currency: 'KRW', isActive: true, createdAt: new Date().toISOString(), order: 3 },
  ];

  for (const d of defaults) {
    await addAccount(uid, d);
  }
}

// ────────────────────────────────────────────────────────────
// Account Summary 계산 (이동평균법)
// ────────────────────────────────────────────────────────────
export interface Holding {
  accountId: string;
  ticker: string;
  name: string;
  quantity: number;
  avgPrice: number;
  currentPrice: number;
  currency: Currency;
  exchangeRate: number;
  evaluationAmount: number;
  purchaseAmount: number;
  unrealizedPnL: number;
  unrealizedPnLRate: number;
}

export interface AccountSummary {
  account: Account;
  totalDeposited: number;
  cash: number;
  holdings: Holding[];
  evaluationAmount: number;
  realizedPnL: number;
  totalPnL: number;
  totalPnLRate: number;
}

export async function calcAccountSummary(uid: string, account: Account): Promise<AccountSummary> {
  const [cashFlows, trades] = await Promise.all([
    getCashFlows(uid, account.id!),
    getTrades(uid, account.id!),
  ]);

  const totalDeposited = cashFlows.reduce((sum, cf) => {
    if (cf.type === 'deposit') return sum + cf.amount;
    if (cf.type === 'withdrawal') return sum - cf.amount;
    return sum;
  }, 0);

  const holdingMap = new Map<string, { quantity: number; avgPrice: number; name: string; exchangeRate: number }>();
  let realizedPnL = 0;

  for (const trade of trades) {
    const key = trade.ticker;
    const existing = holdingMap.get(key);

    if (trade.tradeType === 'buy') {
      if (!existing || existing.quantity === 0) {
        holdingMap.set(key, { quantity: trade.quantity, avgPrice: trade.price, name: trade.name, exchangeRate: trade.exchangeRate });
      } else {
        const totalQty = existing.quantity + trade.quantity;
        const newAvg = (existing.avgPrice * existing.quantity + trade.price * trade.quantity) / totalQty;
        holdingMap.set(key, { quantity: totalQty, avgPrice: newAvg, name: trade.name, exchangeRate: trade.exchangeRate });
      }
    } else {
      if (existing && existing.quantity > 0) {
        realizedPnL += (trade.price - existing.avgPrice) * trade.quantity * trade.exchangeRate;
        const newQty = existing.quantity - trade.quantity;
        if (newQty <= 0) holdingMap.delete(key);
        else holdingMap.set(key, { ...existing, quantity: newQty });
      }
    }
  }

  const holdings: Holding[] = [];
  let totalEvalFromStocks = 0;

  for (const [ticker, h] of holdingMap.entries()) {
    if (h.quantity <= 0) continue;
    const cached = await getPriceCache(uid, ticker);
    const currentPrice = cached?.currentPrice ?? h.avgPrice;
    const exRate = account.currency === 'KRW' ? h.exchangeRate : 1;
    const evaluationAmount = h.quantity * currentPrice * exRate;
    const purchaseAmount = h.quantity * h.avgPrice * h.exchangeRate;
    const unrealizedPnL = evaluationAmount - purchaseAmount;

    holdings.push({
      accountId: account.id!,
      ticker,
      name: h.name,
      quantity: h.quantity,
      avgPrice: h.avgPrice,
      currentPrice,
      currency: account.currency,
      exchangeRate: h.exchangeRate,
      evaluationAmount,
      purchaseAmount,
      unrealizedPnL,
      unrealizedPnLRate: purchaseAmount > 0 ? (unrealizedPnL / purchaseAmount) * 100 : 0,
    });

    totalEvalFromStocks += evaluationAmount;
  }

  const totalBuy = trades.filter(t => t.tradeType === 'buy').reduce((s, t) => s + t.price * t.quantity * t.exchangeRate + t.fee, 0);
  const totalSell = trades.filter(t => t.tradeType === 'sell').reduce((s, t) => s + t.price * t.quantity * t.exchangeRate - t.fee - t.tax, 0);
  const totalCashIn = cashFlows.reduce((s, cf) => {
    if (cf.type === 'deposit' || cf.type === 'dividend') return s + cf.amount;
    if (cf.type === 'withdrawal') return s - cf.amount;
    return s;
  }, 0);
  const cash = totalCashIn - totalBuy + totalSell;
  const evaluationAmount = totalEvalFromStocks + cash;
  const totalPnL = evaluationAmount - totalDeposited;
  const totalPnLRate = totalDeposited > 0 ? (totalPnL / totalDeposited) * 100 : 0;

  return { account, totalDeposited, cash, holdings, evaluationAmount, realizedPnL, totalPnL, totalPnLRate };
}
