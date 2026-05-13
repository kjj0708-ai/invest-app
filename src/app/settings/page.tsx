'use client';

import { useEffect, useState } from 'react';
import { useStore } from '@/lib/store';
import { db, Account, AccountType, Currency } from '@/lib/db';
import AppShell from '@/components/AppShell';
import AddAccountModal from '@/components/AddAccountModal';
import { ACCOUNT_TYPE_COLORS, formatKRW } from '@/lib/utils';
import { Plus, Pencil, Trash2, Check, X, Download, Upload } from 'lucide-react';
import dayjs from 'dayjs';

export default function SettingsPage() {
  const { accounts, loadAccounts, updateAccount, deleteAccount } = useStore();
  const [showAddModal, setShowAddModal] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<{ name: string; broker: string }>({ name: '', broker: '' });

  useEffect(() => { loadAccounts(); }, []);

  const startEdit = (account: Account) => {
    setEditId(account.id!);
    setEditForm({ name: account.name, broker: account.broker });
  };

  const saveEdit = async () => {
    if (editId == null) return;
    await updateAccount(editId, editForm);
    setEditId(null);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('계좌를 비활성화할까요? (데이터는 유지됩니다)')) return;
    await deleteAccount(id);
  };

  // CSV 내보내기
  const exportCSV = async () => {
    const [cashFlows, trades] = await Promise.all([
      db.cashFlows.toArray(),
      db.trades.toArray(),
    ]);

    const cfLines = [
      '유형,계좌ID,금액,날짜,메모',
      ...cashFlows.map(cf =>
        [cf.type, cf.accountId, cf.amount, cf.date, cf.memo].join(',')
      ),
    ];
    const trLines = [
      '거래유형,계좌ID,종목코드,종목명,날짜,수량,단가,수수료,세금,환율,메모',
      ...trades.map(t =>
        [t.tradeType, t.accountId, t.ticker, t.name, t.date, t.quantity, t.price, t.fee, t.tax, t.exchangeRate, t.memo].join(',')
      ),
    ];

    const blob = new Blob(
      [`[입출금]\n${cfLines.join('\n')}\n\n[매매내역]\n${trLines.join('\n')}`],
      { type: 'text/csv;charset=utf-8;' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `invest_export_${dayjs().format('YYYYMMDD')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // CSV 가져오기 (매매내역 섹션만 파싱)
  const importCSV = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);

    let mode: 'cf' | 'trade' | null = null;
    let imported = 0;

    for (const line of lines) {
      if (line === '[입출금]') { mode = 'cf'; continue; }
      if (line === '[매매내역]') { mode = 'trade'; continue; }
      if (line.startsWith('유형') || line.startsWith('거래유형')) continue;

      const cols = line.split(',');
      try {
        if (mode === 'cf' && cols.length >= 4) {
          await db.cashFlows.add({
            type: cols[0] as any,
            accountId: parseInt(cols[1]),
            amount: parseFloat(cols[2]),
            date: cols[3],
            memo: cols[4] ?? '',
          });
          imported++;
        } else if (mode === 'trade' && cols.length >= 8) {
          await db.trades.add({
            tradeType: cols[0] as any,
            accountId: parseInt(cols[1]),
            ticker: cols[2],
            name: cols[3],
            date: cols[4],
            quantity: parseFloat(cols[5]),
            price: parseFloat(cols[6]),
            fee: parseFloat(cols[7]) || 0,
            tax: parseFloat(cols[8]) || 0,
            exchangeRate: parseFloat(cols[9]) || 1,
            memo: cols[10] ?? '',
          });
          imported++;
        }
      } catch {}
    }

    alert(`${imported}건 가져오기 완료`);
    e.target.value = '';
    await loadAccounts();
  };

  return (
    <AppShell>
      <h1 className="font-bold text-2xl text-slate-800 mb-6">설정</h1>

      {/* 계좌 관리 */}
      <section className="mb-8">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-bold text-slate-700">계좌 관리</h2>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 bg-slate-900 text-white text-sm font-medium px-3 py-1.5 rounded-lg hover:bg-slate-700"
          >
            <Plus size={14} />
            추가
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
          {accounts.map(account => {
            const typeColor = ACCOUNT_TYPE_COLORS[account.type] ?? ACCOUNT_TYPE_COLORS['커스텀'];
            const isEditing = editId === account.id;

            return (
              <div key={account.id} className="px-4 py-3 flex items-center gap-3">
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full shrink-0 ${typeColor}`}>
                  {account.type}
                </span>

                {isEditing ? (
                  <div className="flex-1 flex gap-2">
                    <input
                      value={editForm.name}
                      onChange={e => setEditForm(f => ({ ...f, name: e.target.value }))}
                      className="flex-1 border border-slate-200 rounded px-2 py-1 text-sm"
                      placeholder="계좌명"
                    />
                    <input
                      value={editForm.broker}
                      onChange={e => setEditForm(f => ({ ...f, broker: e.target.value }))}
                      className="flex-1 border border-slate-200 rounded px-2 py-1 text-sm"
                      placeholder="증권사"
                    />
                  </div>
                ) : (
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm text-slate-800 truncate">{account.name}</p>
                    {account.broker && <p className="text-xs text-slate-400">{account.broker}</p>}
                  </div>
                )}

                <div className="flex gap-1 shrink-0">
                  {isEditing ? (
                    <>
                      <button onClick={saveEdit} className="text-green-500 hover:text-green-700 p-1">
                        <Check size={16} />
                      </button>
                      <button onClick={() => setEditId(null)} className="text-slate-400 hover:text-slate-600 p-1">
                        <X size={16} />
                      </button>
                    </>
                  ) : (
                    <>
                      <button onClick={() => startEdit(account)} className="text-slate-400 hover:text-slate-700 p-1">
                        <Pencil size={15} />
                      </button>
                      <button onClick={() => handleDelete(account.id!)} className="text-slate-300 hover:text-red-500 p-1">
                        <Trash2 size={15} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 데이터 관리 */}
      <section>
        <h2 className="font-bold text-slate-700 mb-3">데이터 관리</h2>
        <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
          <button
            onClick={exportCSV}
            className="w-full flex items-center gap-3 px-4 py-4 hover:bg-slate-50 text-left"
          >
            <Download size={18} className="text-slate-500" />
            <div>
              <p className="text-sm font-medium text-slate-800">CSV 내보내기</p>
              <p className="text-xs text-slate-400">모든 거래 내역을 CSV 파일로 저장</p>
            </div>
          </button>

          <label className="w-full flex items-center gap-3 px-4 py-4 hover:bg-slate-50 cursor-pointer">
            <Upload size={18} className="text-slate-500" />
            <div>
              <p className="text-sm font-medium text-slate-800">CSV 가져오기</p>
              <p className="text-xs text-slate-400">내보낸 CSV 파일로 데이터 복원</p>
            </div>
            <input type="file" accept=".csv" onChange={importCSV} className="hidden" />
          </label>
        </div>
      </section>

      {showAddModal && (
        <AddAccountModal onClose={() => { setShowAddModal(false); loadAccounts(); }} />
      )}
    </AppShell>
  );
}
