import { AlertTriangle, Filter } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { HoldingPeriod, RealizedEvent, WashSaleAuditEntry } from '../engine/taxLotEngine';

interface RealizedAuditPanelProps {
  realizedEvents: RealizedEvent[];
  washSaleAudits: WashSaleAuditEntry[];
}

function fmtMoney(val: number, showSign = false): string {
  const abs = Math.abs(val);
  const str = abs.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (val < 0) return `-$${str}`;
  if (showSign && val > 0) return `+$${str}`;
  return `$${str}`;
}

export function RealizedAuditPanel({
  realizedEvents,
  washSaleAudits,
}: RealizedAuditPanelProps) {
  const [symbolFilter, setSymbolFilter] = useState<string>('ALL');
  const [periodFilter, setPeriodFilter] = useState<'ALL' | HoldingPeriod>('ALL');
  const [washOnly, setWashOnly] = useState<boolean>(false);

  const symbols = useMemo(() => {
    const set = new Set(realizedEvents.map((e) => e.symbol));
    return ['ALL', ...Array.from(set).sort()];
  }, [realizedEvents]);

  const filteredEvents = useMemo(() => {
    return realizedEvents.filter((ev) => {
      if (symbolFilter !== 'ALL' && ev.symbol !== symbolFilter) return false;
      if (periodFilter !== 'ALL' && ev.holdingPeriod !== periodFilter) return false;
      if (washOnly && !ev.isWashSale) return false;
      return true;
    });
  }, [realizedEvents, symbolFilter, periodFilter, washOnly]);

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#222b3a] bg-[#11161f] px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
            <Filter className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            Filters
          </span>

          <select
            aria-label="Filter by symbol"
            value={symbolFilter}
            onChange={(e) => setSymbolFilter(e.target.value)}
            className="rounded border border-[#2a3548] bg-[#0a0d12] px-2.5 py-1 text-xs text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            {symbols.map((sym) => (
              <option key={sym} value={sym}>
                {sym === 'ALL' ? 'All Symbols' : sym}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by holding period"
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value as 'ALL' | HoldingPeriod)}
            className="rounded border border-[#2a3548] bg-[#0a0d12] px-2.5 py-1 text-xs text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <option value="ALL">All Holding Periods</option>
            <option value="SHORT_TERM">Short-Term (&le; 365d)</option>
            <option value="LONG_TERM">Long-Term (&gt; 365d)</option>
          </select>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={washOnly}
              onChange={(e) => setWashOnly(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-[#324056] bg-[#0a0d12] text-amber-400 focus-visible:ring-sky-400"
            />
            Wash Sales Only ({washSaleAudits.length})
          </label>
        </div>

        <div className="font-mono-num text-xs text-slate-400">
          Showing {filteredEvents.length} of {realizedEvents.length} matched lot disposals
        </div>
      </div>

      {/* Realized Gains Table */}
      <div className="overflow-hidden rounded-lg border border-[#222b3a] bg-[#11161f]">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#222b3a] bg-[#151c28] text-[11px] font-medium text-slate-400">
                <th className="px-3 py-2.5">Event</th>
                <th className="px-3 py-2.5">Symbol</th>
                <th className="px-3 py-2.5">Lot ID</th>
                <th className="px-3 py-2.5">Acquired</th>
                <th className="px-3 py-2.5">Sold</th>
                <th className="px-3 py-2.5 text-right">Term</th>
                <th className="px-3 py-2.5 text-right">Qty</th>
                <th className="px-3 py-2.5 text-right">Proceeds</th>
                <th className="px-3 py-2.5 text-right">Cost Basis</th>
                <th className="px-3 py-2.5 text-right">Raw G/L</th>
                <th className="px-3 py-2.5 text-right">Wash Disallowed</th>
                <th className="px-3 py-2.5 text-right">Recognized G/L</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e2634]">
              {filteredEvents.length === 0 ? (
                <tr>
                  <td colSpan={12} className="px-4 py-8 text-center text-slate-400">
                    No realized disposals match the current filters.
                  </td>
                </tr>
              ) : (
                filteredEvents.map((ev) => (
                  <tr
                    key={ev.id}
                    className={`transition-colors hover:bg-[#171f2d] ${
                      ev.isWashSale ? 'bg-amber-500/[0.04]' : ''
                    }`}
                  >
                    <td className="font-mono-num px-3 py-2 text-slate-400">{ev.id}</td>
                    <td className="px-3 py-2 font-semibold text-slate-100">{ev.symbol}</td>
                    <td className="font-mono-num px-3 py-2 text-slate-300">{ev.lotId}</td>
                    <td className="font-mono-num px-3 py-2 text-slate-300">{ev.acquiredDate}</td>
                    <td className="font-mono-num px-3 py-2 text-slate-300">{ev.soldDate}</td>
                    <td className="px-3 py-2 text-right">
                      <span
                        className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-medium ${
                          ev.holdingPeriod === 'LONG_TERM'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-sky-500/15 text-sky-300'
                        }`}
                      >
                        {ev.holdingPeriod === 'LONG_TERM' ? 'LT' : 'ST'} · {ev.holdingDays}d
                      </span>
                    </td>
                    <td className="font-mono-num px-3 py-2 text-right text-slate-200">
                      {ev.quantity.toLocaleString('en-US', { maximumFractionDigits: 4 })}
                    </td>
                    <td className="font-mono-num px-3 py-2 text-right text-slate-200">
                      {fmtMoney(ev.proceeds)}
                    </td>
                    <td className="font-mono-num px-3 py-2 text-right text-slate-300">
                      {fmtMoney(ev.costBasis)}
                    </td>
                    <td
                      className={`font-mono-num px-3 py-2 text-right ${
                        ev.rawGainLoss >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {fmtMoney(ev.rawGainLoss, true)}
                    </td>
                    <td className="font-mono-num px-3 py-2 text-right">
                      {ev.washSaleDisallowed > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-300">
                          {fmtMoney(ev.washSaleDisallowed)}
                        </span>
                      ) : (
                        <span className="text-slate-600">—</span>
                      )}
                    </td>
                    <td
                      className={`font-mono-num px-3 py-2 text-right font-semibold ${
                        ev.recognizedGainLoss >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {fmtMoney(ev.recognizedGainLoss, true)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Wash-Sale §1091 Audit Log */}
      <div className="rounded-lg border border-[#222b3a] bg-[#11161f]">
        <div className="flex items-center justify-between border-b border-[#222b3a] px-4 py-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-400" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-100">
              30-Day Wash-Sale Rule Audit Log (IRS §1091)
            </h2>
          </div>
          <span className="font-mono-num text-xs text-slate-400">
            {washSaleAudits.length} adjustment{washSaleAudits.length === 1 ? '' : 's'}
          </span>
        </div>

        {washSaleAudits.length === 0 ? (
          <div className="px-4 py-6 text-center text-xs text-slate-400">
            No 30-day wash-sale violations detected under the selected accounting method.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#222b3a] bg-[#151c28] text-[11px] font-medium text-slate-400">
                  <th className="px-3 py-2">Audit ID</th>
                  <th className="px-3 py-2">Symbol</th>
                  <th className="px-3 py-2">Sold Lot</th>
                  <th className="px-3 py-2">Sold Date</th>
                  <th className="px-3 py-2">Replacement Lot</th>
                  <th className="px-3 py-2">Window</th>
                  <th className="px-3 py-2 text-right">Disallowed Loss</th>
                  <th className="px-3 py-2 text-right">Basis Added / Sh</th>
                  <th className="px-3 py-2">Audit Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e2634]">
                {washSaleAudits.map((ws) => (
                  <tr key={ws.id} className="hover:bg-[#171f2d]">
                    <td className="font-mono-num px-3 py-2 text-amber-300">{ws.id}</td>
                    <td className="px-3 py-2 font-semibold text-slate-100">{ws.symbol}</td>
                    <td className="font-mono-num px-3 py-2 text-slate-300">{ws.soldLotId}</td>
                    <td className="font-mono-num px-3 py-2 text-slate-300">{ws.soldDate}</td>
                    <td className="font-mono-num px-3 py-2 text-sky-300">{ws.replacementLotId}</td>
                    <td className="font-mono-num px-3 py-2 text-slate-300">
                      {ws.daysApart >= 0 ? `+${ws.daysApart}d` : `${ws.daysApart}d`}
                    </td>
                    <td className="font-mono-num px-3 py-2 text-right font-semibold text-amber-400">
                      {fmtMoney(ws.disallowedAmount)}
                    </td>
                    <td className="font-mono-num px-3 py-2 text-right text-slate-200">
                      +{fmtMoney(ws.basisAddedPerShare)}
                    </td>
                    <td className="max-w-md px-3 py-2 text-slate-400">{ws.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
