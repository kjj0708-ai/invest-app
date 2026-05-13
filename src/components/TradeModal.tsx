'use client';

import { useState } from 'react';
import { TradeType } from '@/lib/db';
import { useStore } from '@/lib/store';
import { X } from 'lucide-react';
import dayjs from 'dayjs';

interface Props {
  accountId: number;
  defaultType?: TradeType;
  onClose: () => void;
}

export default function TradeModal({ accountId, defaultType = 'buy', onClose }: Props) {
  const addTrade = useStore(s => s.addTrade);
  const [form, setForm] = useState({
    tradeType: defaultType,
    ticker: '',
    name: '',
    date: dayjs().format('YYYY-MM-DD'),
    quantity: '',
    price: '',
    fee: '0',
    tax: '0',
    exchangeRate: '1',
    memo: '',
  });
  const [saving, setSaving] = useState(false);

  const totalAmount = (parseFloat(form.quantity) || 0) * (parseFloat(form.price) || 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const quantity = parseFloat(form.quantity);
    const price = parseFloat(form.price);
    if (!form.ticker || !form.name || !quantity || !price) return;

    setSaving(true);
    await addTrade({
      accountId,
      ticker: form.ticker.toUpperCase(),
      name: form.name,
      tradeType: form.tradeType,
      quantity,
      price,
      fee: parseFloat(form.fee) || 0,
      tax: parseFloat(form.tax) || 0,
      exchangeRate: parseFloat(form.exchangeRate) || 1,
      date: form.date,
      memo: form.memo,
    });
    setSaving(false);
    onClose();
  };

  const isBuy = form.tradeType === 'buy';

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-xl my-auto">
        <div className="flex items-center justify-between p-5 border-b border-slate-100">
          <h2 className="font-bold text-lg">거래 입력</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600"><X size={20} /></button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* 매수/매도 탭 */}
          <div className="flex gap-2">
            {(['buy', 'sell'] as TradeType[]).map(t => (
              <button
                key={t}
                type="button"
                onClick={() => setForm(f => ({ ...f, tradeType: t }))}
                className={`flex-1 py-2.5 rounded-lg text-sm font-bold border transition-colors
                  ${form.tradeType === t
                    ? t === 'buy'
                      ? 'bg-red-500 text-white border-red-500'
                      : 'bg-blue-500 text-white border-blue-500'
                    : 'border-slate-200 text-slate-600 hover:border-slate-400'}`}
              >
                {t === 'buy' ? '매수' : '매도'}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">종목코드 *</label>
              <input
                type="text"
                value={form.ticker}
                onChange={e => setForm(f => ({ ...f, ticker: e.target.value }))}
                placeholder="005930.KS / AAPL"
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">종목명 *</label>
              <input
                type="text"
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                placeholder="삼성전자"
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">날짜</label>
            <input
              type="date"
              value={form.date}
              onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">수량 *</label>
              <input
                type="number"
                value={form.quantity}
                onChange={e => setForm(f => ({ ...f, quantity: e.target.value }))}
                placeholder="0"
                min="0.0001"
                step="0.0001"
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">단가 *</label>
              <input
                type="number"
                value={form.price}
                onChange={e => setForm(f => ({ ...f, price: e.target.value }))}
                placeholder="0"
                min="0"
                step="0.01"
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">수수료</label>
              <input
                type="number"
                value={form.fee}
                onChange={e => setForm(f => ({ ...f, fee: e.target.value }))}
                min="0"
                step="0.01"
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                {isBuy ? '환율' : '세금'}
              </label>
              <input
                type="number"
                value={isBuy ? form.exchangeRate : form.tax}
                onChange={e => setForm(f => isBuy
                  ? ({ ...f, exchangeRate: e.target.value })
                  : ({ ...f, tax: e.target.value }))}
                min="0"
                step="0.01"
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          {totalAmount > 0 && (
            <div className="bg-slate-50 rounded-lg px-4 py-3 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>거래금액</span>
                <span className="font-semibold tabular-nums">
                  {totalAmount.toLocaleString('ko-KR')}
                </span>
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">메모 (선택)</label>
            <input
              type="text"
              value={form.memo}
              onChange={e => setForm(f => ({ ...f, memo: e.target.value }))}
              placeholder="메모"
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50">
              취소
            </button>
            <button type="submit" disabled={saving}
              className={`flex-1 py-2.5 rounded-xl text-white text-sm font-bold disabled:opacity-50
                ${isBuy ? 'bg-red-500 hover:bg-red-600' : 'bg-blue-500 hover:bg-blue-600'}`}>
              {saving ? '저장 중...' : isBuy ? '매수 등록' : '매도 등록'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
