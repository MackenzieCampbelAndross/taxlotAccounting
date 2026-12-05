import { Layers } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { TaxLot } from '../engine/taxLotEngine';

interface OpenLotsPanelProps {
  openLots: TaxLot[];
}

function fmtMoney(val: number): string {
  return `$${val.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function OpenLotsPanel({ openLots }: OpenLotsPanelProps) {
  const [symbolFilter, setSymbolFilter] = useState<string>('ALL');

  const symbols = useMemo(() => {
    const set = new Set(openLots.map((l) => l.symbol));
    return ['ALL', ...Array.from(set).sort()];
  }, [openLots]);

  const filtered = useMemo(() => {
    if (symbolFilter === 'ALL') return openLots;
    return openLots.filter((l) => l.symbol === symbolFilter);
  }, [openLots, symbolFilter]);

  const totalOpenBasis = useMemo(
    () => filtered.reduce((acc, l) => acc + l.remainingQty * l.adjustedCostBasisPerShare, 0),
    [filtered]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#222b3a] bg-[#11161f] px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200">
            <Layers className="h-4 w-4 text-sky-400" aria-hidden="true" />
            Open Tax-Lots Inventory
          </span>
          <select
            aria-label="Filter open lots by symbol"
            value={symbolFilter}
            onChange={(e) => setSymbolFilter(e.target.value)}
            className="rounded border border-[#2a3548] bg-[#0a0d12] px-2.5 py-1 text-xs text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            {symbols.map((s) => (
              <option key={s} value={s}>
                {s === 'ALL' ? 'All Symbols' : s}
              </option>
            ))}
          </select>
        </div>

        <div className="font-mono-num text-xs text-slate-300">
          {filtered.length} open lots · Total Adjusted Basis:{' '}
          <span className="font-semibold text-slate-100">{fmtMoney(totalOpenBasis)}</span>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-[#222b3a] bg-[#11161f]">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#222b3a] bg-[#151c28] text-[11px] font-medium text-slate-400">
                <th className="px-3 py-2.5">Lot ID</th>
                <th className="px-3 py-2.5">Symbol</th>
                <th className="px-3 py-2.5">Account</th>
                <th className="px-3 py-2.5">Acquired</th>
                <th className="px-3 py-2.5 text-right">Original Qty</th>
                <th className="px-3 py-2.5 text-right">Remaining Qty</th>
                <th className="px-3 py-2.5 text-right">Orig. Basis / Sh</th>
                <th className="px-3 py-2.5 text-right">Wash Adj.</th>
                <th className="px-3 py-2.5 text-right">Adj. Basis / Sh</th>
                <th className="px-3 py-2.5 text-right">Total Open Basis</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e2634]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-slate-400">
                    No open tax lots remaining.
                  </td>
                </tr>
              ) : (
                filtered.map((lot) => {
                  const totalBasis = lot.remainingQty * lot.adjustedCostBasisPerShare;
                  const hasWashAdj = lot.washSaleBasisAdjustment > 0;
                  return (
                    <tr
                      key={lot.lotId}
                      className={`hover:bg-[#171f2d] ${hasWashAdj ? 'bg-amber-500/[0.03]' : ''}`}
                    >
                      <td className="font-mono-num px-3 py-2 text-sky-300">{lot.lotId}</td>
                      <td className="px-3 py-2 font-semibold text-slate-100">{lot.symbol}</td>
                      <td className="px-3 py-2 text-slate-400">{lot.account ?? 'Taxable'}</td>
                      <td className="font-mono-num px-3 py-2 text-slate-300">{lot.acquiredDate}</td>
                      <td className="font-mono-num px-3 py-2 text-right text-slate-400">
                        {lot.originalQty.toLocaleString('en-US', { maximumFractionDigits: 4 })}
                      </td>
                      <td className="font-mono-num px-3 py-2 text-right font-medium text-slate-100">
                        {lot.remainingQty.toLocaleString('en-US', { maximumFractionDigits: 4 })}
                      </td>
                      <td className="font-mono-num px-3 py-2 text-right text-slate-300">
                        {fmtMoney(lot.originalCostBasisPerShare)}
                      </td>
                      <td className="font-mono-num px-3 py-2 text-right">
                        {hasWashAdj ? (
                          <span
                            title={`Adjusted from ${lot.washSaleOriginIds.join(', ')}`}
                            className="inline-block rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-300"
                          >
                            +{fmtMoney(lot.washSaleBasisAdjustment)}
                          </span>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>
                      <td className="font-mono-num px-3 py-2 text-right font-medium text-slate-100">
                        {fmtMoney(lot.adjustedCostBasisPerShare)}
                      </td>
                      <td className="font-mono-num px-3 py-2 text-right font-semibold text-slate-100">
                        {fmtMoney(totalBasis)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
