import Dexie, { type Table } from 'dexie';

export type AccountType = '연금저축' | 'IRP' | 'ISA' | '일반' | '커스텀';
export type Currency = 'KRW' | 'USD';
export type CashFlowType = 'deposit' | 'withdrawal' | 'dividend';
export type TradeType = 'buy' | 'sell';

export interface Account {
  id?: number;
  name: string;
  type: AccountType;
  broker: string;
  currency: Currency;
  isActive: boolean;
  createdAt: string;
}

export interface CashFlow {
  id?: number;
  accountId: number;
  type: CashFlowType;
  amount: number;
  date: string;
  memo: string;
}

export interface Trade {
  id?: number;
  accountId: number;
  ticker: string;
  name: string;
  tradeType: TradeType;
  quantity: number;
  price: number;
  fee: number;
  tax: number;
  date: string;
  memo: string;
  exchangeRate: number; // 거래일 환율 (KRW 계좌는 1)
}

export interface PriceCache {
  ticker: string;
  currentPrice: number;
  currency: Currency;
  lastUpdated: string;
}

export class InvestDB extends Dexie {
  accounts!: Table<Account, number>;
  cashFlows!: Table<CashFlow, number>;
  trades!: Table<Trade, number>;
  priceCache!: Table<PriceCache, string>;

  constructor() {
    super('InvestTrackerDB');
    this.version(1).stores({
      accounts: '++id, type, isActive',
      cashFlows: '++id, accountId, type, date',
      trades: '++id, accountId, ticker, tradeType, date',
      priceCache: 'ticker, lastUpdated',
    });
  }
}

export const db = new InvestDB();

// 이동평균법으로 보유 종목 계산
export interface Holding {
  accountId: number;
  ticker: string;
  name: string;
  quantity: number;
  avgPrice: number; // 이동평균 매입단가
  currentPrice: number;
  currency: Currency;
  exchangeRate: number;
  evaluationAmount: number; // 평가금액 (KRW 환산)
  purchaseAmount: number;   // 매입금액 (KRW 환산)
  unrealizedPnL: number;    // 평가손익
  unrealizedPnLRate: number;
}

export interface AccountSummary {
  account: Account;
  totalDeposited: number;  // 실입금액 (입금 - 출금)
  cash: number;            // 예수금
  holdings: Holding[];
  evaluationAmount: number; // 총 평가금액 (보유주식 + 예수금)
  realizedPnL: number;     // 실현손익 누적
  totalPnL: number;        // 총손익 (평가금액 - 실입금액)
  totalPnLRate: number;    // 수익률
}

export async function calcAccountSummary(accountId: number): Promise<AccountSummary> {
  const account = await db.accounts.get(accountId);
  if (!account) throw new Error('Account not found');

  const cashFlows = await db.cashFlows.where('accountId').equals(accountId).toArray();
  const trades = await db.trades.where('accountId').equals(accountId).sortBy('date');

  // 실입금액: 입금 합계 - 출금 합계 (배당금 미포함)
  const totalDeposited = cashFlows.reduce((sum, cf) => {
    if (cf.type === 'deposit') return sum + cf.amount;
    if (cf.type === 'withdrawal') return sum - cf.amount;
    return sum; // dividend 미포함
  }, 0);

  // 이동평균법으로 보유 종목 계산
  const holdingMap = new Map<string, { quantity: number; avgPrice: number; name: string; exchangeRate: number }>();
  let realizedPnL = 0;
  let totalFeeAndTax = 0;

  for (const trade of trades) {
    const key = trade.ticker;
    const existing = holdingMap.get(key);

    if (trade.tradeType === 'buy') {
      if (!existing || existing.quantity === 0) {
        holdingMap.set(key, {
          quantity: trade.quantity,
          avgPrice: trade.price,
          name: trade.name,
          exchangeRate: trade.exchangeRate,
        });
      } else {
        const totalQty = existing.quantity + trade.quantity;
        const newAvgPrice =
          (existing.avgPrice * existing.quantity + trade.price * trade.quantity) / totalQty;
        holdingMap.set(key, {
          quantity: totalQty,
          avgPrice: newAvgPrice,
          name: trade.name,
          exchangeRate: trade.exchangeRate,
        });
      }
      totalFeeAndTax += trade.fee;
    } else {
      // 매도
      if (existing && existing.quantity > 0) {
        const pnl = (trade.price - existing.avgPrice) * trade.quantity;
        realizedPnL += pnl * trade.exchangeRate;
        totalFeeAndTax += trade.fee + trade.tax;
        const newQty = existing.quantity - trade.quantity;
        if (newQty <= 0) {
          holdingMap.delete(key);
        } else {
          holdingMap.set(key, { ...existing, quantity: newQty });
        }
      }
    }
  }

  // 현재가 조회
  const holdings: Holding[] = [];
  let totalEvaluationFromStocks = 0;
  let totalPurchaseAmount = 0;

  for (const [ticker, h] of holdingMap.entries()) {
    if (h.quantity <= 0) continue;
    const cached = await db.priceCache.get(ticker);
    const currentPrice = cached?.currentPrice ?? h.avgPrice;
    const exchangeRate = cached ? (account.currency === 'KRW' ? 1 : h.exchangeRate) : h.exchangeRate;

    const evaluationAmount = h.quantity * currentPrice * exchangeRate;
    const purchaseAmount = h.quantity * h.avgPrice * h.exchangeRate;
    const unrealizedPnL = evaluationAmount - purchaseAmount;
    const unrealizedPnLRate = purchaseAmount > 0 ? (unrealizedPnL / purchaseAmount) * 100 : 0;

    holdings.push({
      accountId,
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
      unrealizedPnLRate,
    });

    totalEvaluationFromStocks += evaluationAmount;
    totalPurchaseAmount += purchaseAmount;
  }

  // 예수금 = 입금 + 매도금액 - 매수금액 - 수수료/세금
  const totalBuyAmount = trades
    .filter(t => t.tradeType === 'buy')
    .reduce((s, t) => s + t.price * t.quantity * t.exchangeRate + t.fee, 0);
  const totalSellAmount = trades
    .filter(t => t.tradeType === 'sell')
    .reduce((s, t) => s + t.price * t.quantity * t.exchangeRate - t.fee - t.tax, 0);
  const totalCashIn = cashFlows.reduce((s, cf) => {
    if (cf.type === 'deposit' || cf.type === 'dividend') return s + cf.amount;
    if (cf.type === 'withdrawal') return s - cf.amount;
    return s;
  }, 0);
  const cash = totalCashIn - totalBuyAmount + totalSellAmount;

  const evaluationAmount = totalEvaluationFromStocks + cash;
  const totalPnL = evaluationAmount - totalDeposited;
  const totalPnLRate = totalDeposited > 0 ? (totalPnL / totalDeposited) * 100 : 0;

  return {
    account,
    totalDeposited,
    cash,
    holdings,
    evaluationAmount,
    realizedPnL,
    totalPnL,
    totalPnLRate,
  };
}
