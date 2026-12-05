import { Download, Plus, Trash2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { SAMPLE_CSV_TEMPLATE } from '../data/sampleTrades';
import { parseTradesCSV, type TradeRecord, type TradeSide } from '../engine/taxLotEngine';

interface TradeHistoryPanelProps {
  trades: TradeRecord[];
  onAddTrade: (trade: Omit<TradeRecord, 'id'>) => void;
  onDeleteTrade: (id: string) => void;
  onReplaceTrades: (trades: TradeRecord[]) => void;
}

export function TradeHistoryPanel({
  trades,
  onAddTrade,
  onDeleteTrade,
  onReplaceTrades,
}: TradeHistoryPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [csvErrors, setCsvErrors] = useState<string[]>([]);

  // Quick manual entry state
  const [date, setDate] = useState('2026-07-01');
  const [symbol, setSymbol] = useState('NVDA');
  const [side, setSide] = useState<TradeSide>('BUY');
  const [quantity, setQuantity] = useState('25');
  const [price, setPrice] = useState('155.00');
  const [fee, setFee] = useState('2.50');

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qtyNum = Number(quantity);
    const priceNum = Number(price);
    const feeNum = Number(fee) || 0;
    if (!date || !symbol.trim() || !Number.isFinite(qtyNum) || qtyNum <= 0 || !Number.isFinite(priceNum) || priceNum < 0) {
      return;
    }
    onAddTrade({
      date,
      symbol: symbol.trim().toUpperCase(),
      side,
      quantity: qtyNum,
      price: priceNum,
      fee: feeNum,
      account: 'Manual-Entry',
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const { trades: parsed, errors } = parseTradesCSV(text);
    setCsvErrors(errors);
    if (parsed.length > 0) {
      onReplaceTrades(parsed);
    }
    e.target.value = '';
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([SAMPLE_CSV_TEMPLATE], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tax-lot-trades-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* CSV Upload & Quick Entry */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <form
          onSubmit={handleManualSubmit}
          className="rounded-lg border border-[#222b3a] bg-[#11161f] p-4 lg:col-span-8"
        >
          <div className="mb-3 text-xs font-semibold text-slate-200">Add Trade Execution</div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-7">
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="font-mono-num w-full rounded border border-[#2a3548] bg-[#0a0d12] px-2 py-1.5 text-xs text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Symbol</label>
              <input
                type="text"
                value={symbol}
                onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                placeholder="NVDA"
                required
                className="w-full rounded border border-[#2a3548] bg-[#0a0d12] px-2 py-1.5 text-xs uppercase text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Side</label>
              <select
                value={side}
                onChange={(e) => setSide(e.target.value as TradeSide)}
                className="w-full rounded border border-[#2a3548] bg-[#0a0d12] px-2 py-1.5 text-xs text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                <option value="BUY">BUY</option>
                <option value="SELL">SELL</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Quantity</label>
              <input
                type="number"
                step="any"
                min="0.0001"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                required
                className="font-mono-num w-full rounded border border-[#2a3548] bg-[#0a0d12] px-2 py-1.5 text-xs text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Price ($)</label>
              <input
                type="number"
                step="any"
                min="0"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                required
                className="font-mono-num w-full rounded border border-[#2a3548] bg-[#0a0d12] px-2 py-1.5 text-xs text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Fee ($)</label>
              <input
                type="number"
                step="any"
                min="0"
                value={fee}
                onChange={(e) => setFee(e.target.value)}
                className="font-mono-num w-full rounded border border-[#2a3548] bg-[#0a0d12] px-2 py-1.5 text-xs text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 active:scale-[0.97]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add Trade
              </button>
            </div>
          </div>
        </form>

        <div className="flex flex-col justify-between rounded-lg border border-[#222b3a] bg-[#11161f] p-4 lg:col-span-4">
          <div>
            <div className="text-xs font-semibold text-slate-200">Import Trade Ledger CSV</div>
            <p className="mt-1 text-[11px] text-slate-400">
              Columns: <code className="text-slate-300">date, symbol, side, quantity, price, fee</code>
            </p>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded border border-[#324056] bg-[#171e2b] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-[#1e2738] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 active:scale-[0.97]"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Upload CSV
            </button>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex items-center gap-1.5 rounded border border-[#222b3a] bg-[#0a0d12] px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-[#324056] hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 active:scale-[0.97]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Template
            </button>
          </div>
        </div>
      </div>

      {csvErrors.length > 0 && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
          <div className="font-semibold">CSV Import Warnings:</div>
          <ul className="mt-1 list-disc pl-4">
            {csvErrors.map((err, idx) => (
              <li key={idx}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Trade Ledger Table */}
      <div className="overflow-hidden rounded-lg border border-[#222b3a] bg-[#11161f]">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#222b3a] bg-[#151c28] text-[11px] font-medium text-slate-400">
                <th className="px-3 py-2.5">Trade ID</th>
                <th className="px-3 py-2.5">Date</th>
                <th className="px-3 py-2.5">Symbol</th>
                <th className="px-3 py-2.5">Side</th>
                <th className="px-3 py-2.5">Account</th>
                <th className="px-3 py-2.5 text-right">Quantity</th>
                <th className="px-3 py-2.5 text-right">Price</th>
                <th className="px-3 py-2.5 text-right">Fee</th>
                <th className="px-3 py-2.5 text-right">Gross Notional</th>
                <th className="px-3 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e2634]">
              {trades.map((t) => (
                <tr key={t.id} className="hover:bg-[#171f2d]">
                  <td className="font-mono-num px-3 py-2 text-slate-400">{t.id}</td>
                  <td className="font-mono-num px-3 py-2 text-slate-200">{t.date}</td>
                  <td className="px-3 py-2 font-semibold text-slate-100">{t.symbol}</td>
                  <td className="px-3 py-2">
                    <span
                      className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        t.side === 'BUY'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      {t.side}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-slate-400">{t.account ?? 'Taxable'}</td>
                  <td className="font-mono-num px-3 py-2 text-right text-slate-200">
                    {t.quantity.toLocaleString('en-US', { maximumFractionDigits: 4 })}
                  </td>
                  <td className="font-mono-num px-3 py-2 text-right text-slate-200">
                    ${t.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="font-mono-num px-3 py-2 text-right text-slate-400">
                    ${t.fee.toFixed(2)}
                  </td>
                  <td className="font-mono-num px-3 py-2 text-right font-medium text-slate-100">
                    $
                    {(t.quantity * t.price).toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      aria-label={`Delete trade ${t.id}`}
                      onClick={() => onDeleteTrade(t.id)}
                      className="rounded p-1 text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
