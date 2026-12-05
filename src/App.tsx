import {
  AlertCircle,
  Calculator,
  Download,
  FileSpreadsheet,
  Layers,
  RotateCcw,
  Scale,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { MethodComparisonCards } from './components/MethodComparisonCards';
import { OpenLotsPanel } from './components/OpenLotsPanel';
import { RealizedAuditPanel } from './components/RealizedAuditPanel';
import { TradeHistoryPanel } from './components/TradeHistoryPanel';
import { SAMPLE_TRADES } from './data/sampleTrades';
import {
  compareAllMethods,
  exportRealizedGainsCSV,
  type TaxMethod,
  type TaxRates,
  type TradeRecord,
} from './engine/taxLotEngine';

type WorkspaceTab = 'realized' | 'open_lots' | 'trades';

export function App() {
  const [trades, setTrades] = useState<TradeRecord[]>(SAMPLE_TRADES);
  const [activeMethod, setActiveMethod] = useState<TaxMethod>('HIFO');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('realized');
  const [shortTermPct, setShortTermPct] = useState<number>(37);
  const [longTermPct, setLongTermPct] = useState<number>(20);

  const rates: TaxRates = useMemo(
    () => ({
      shortTermRate: Math.max(0, Math.min(100, shortTermPct)) / 100,
      longTermRate: Math.max(0, Math.min(100, longTermPct)) / 100,
    }),
    [shortTermPct, longTermPct]
  );

  const comparison = useMemo(() => compareAllMethods(trades, rates), [trades, rates]);
  const activeResult = comparison.results[activeMethod];

  const handleExportCSV = () => {
    const csv = exportRealizedGainsCSV(activeResult.realizedEvents);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `realized-gains-${activeMethod.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddTrade = (newTrade: Omit<TradeRecord, 'id'>) => {
    const nextId = `TRD-${String(trades.length + 1).padStart(3, '0')}`;
    setTrades((prev) => [...prev, { ...newTrade, id: nextId }]);
  };

  const handleDeleteTrade = (id: string) => {
    setTrades((prev) => prev.filter((t) => t.id !== id));
  };

  const handleResetSample = () => {
    setTrades(SAMPLE_TRADES);
  };

  return (
    <div className="min-h-screen bg-[#0a0d12] text-[#e8edf5]">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-[#222b3a] bg-[#0d1118]/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-md border border-sky-500/30 bg-sky-500/10 text-sky-400">
              <Scale className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-sm font-semibold tracking-tight text-slate-100 sm:text-base">
                Tax-Lot Accounting &amp; Capital Gains Optimizer
              </h1>
              <p className="text-[11px] text-slate-400">
                FIFO / LIFO / HIFO Lot Matching · IRS §1091 30-Day Wash-Sale Engine
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Tax Rate Controls */}
            <div className="flex items-center gap-2 rounded-md border border-[#222b3a] bg-[#11161f] px-3 py-1.5 text-xs">
              <Calculator className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <label className="flex items-center gap-1.5 text-slate-300">
                <span>ST Rate</span>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={shortTermPct}
                  onChange={(e) => setShortTermPct(Number(e.target.value) || 0)}
                  className="font-mono-num w-12 rounded border border-[#2a3548] bg-[#0a0d12] px-1.5 py-0.5 text-right text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                />
                <span className="text-slate-500">%</span>
              </label>
              <span className="text-slate-600">|</span>
              <label className="flex items-center gap-1.5 text-slate-300">
                <span>LT Rate</span>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={longTermPct}
                  onChange={(e) => setLongTermPct(Number(e.target.value) || 0)}
                  className="font-mono-num w-12 rounded border border-[#2a3548] bg-[#0a0d12] px-1.5 py-0.5 text-right text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                />
                <span className="text-slate-500">%</span>
              </label>
            </div>

            <button
              type="button"
              onClick={handleResetSample}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#222b3a] bg-[#11161f] px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-[#324056] hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 active:scale-[0.97]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset Sample
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 rounded-md bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 active:scale-[0.97]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export {activeMethod} CSV
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6">
        {/* Method Comparison Cards */}
        <MethodComparisonCards
          results={comparison.results}
          activeMethod={activeMethod}
          optimalMethod={comparison.optimalMethod}
          maxTaxSavings={comparison.maxTaxSavings}
          onSelectMethod={setActiveMethod}
        />

        {/* Engine Warnings (e.g., oversold inventory) */}
        {activeResult.warnings.length > 0 && (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            <div>
              <div className="font-semibold">Inventory Warnings</div>
              <ul className="mt-0.5 list-disc pl-4">
                {activeResult.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Workspace Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#222b3a] pb-2">
          <nav aria-label="Workspace Views" className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('realized')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                activeTab === 'realized'
                  ? 'bg-[#1a2332] text-sky-300'
                  : 'text-slate-400 hover:bg-[#141a24] hover:text-slate-200'
              }`}
            >
              <Scale className="h-3.5 w-3.5" aria-hidden="true" />
              Realized Gains &amp; Wash-Sale Audit
              <span className="font-mono-num ml-1 rounded bg-[#0a0d12] px-1.5 py-0.5 text-[10px] text-slate-300">
                {activeResult.realizedEvents.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('open_lots')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                activeTab === 'open_lots'
                  ? 'bg-[#1a2332] text-sky-300'
                  : 'text-slate-400 hover:bg-[#141a24] hover:text-slate-200'
              }`}
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              Open Tax-Lots Inventory
              <span className="font-mono-num ml-1 rounded bg-[#0a0d12] px-1.5 py-0.5 text-[10px] text-slate-300">
                {activeResult.openLots.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('trades')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                activeTab === 'trades'
                  ? 'bg-[#1a2332] text-sky-300'
                  : 'text-slate-400 hover:bg-[#141a24] hover:text-slate-200'
              }`}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
              Trade History &amp; CSV Import
              <span className="font-mono-num ml-1 rounded bg-[#0a0d12] px-1.5 py-0.5 text-[10px] text-slate-300">
                {trades.length}
              </span>
            </button>
          </nav>

          <div className="font-mono-num text-xs text-slate-400">
            Active Method: <span className="font-semibold text-sky-300">{activeMethod}</span> ·{' '}
            Open Basis:{' '}
            <span className="font-semibold text-slate-200">
              $
              {activeResult.summary.openCostBasis.toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
          </div>
        </div>

        {/* Active Panel */}
        {activeTab === 'realized' && (
          <RealizedAuditPanel
            realizedEvents={activeResult.realizedEvents}
            washSaleAudits={activeResult.washSaleAudits}
          />
        )}
        {activeTab === 'open_lots' && <OpenLotsPanel openLots={activeResult.openLots} />}
        {activeTab === 'trades' && (
          <TradeHistoryPanel
            trades={trades}
            onAddTrade={handleAddTrade}
            onDeleteTrade={handleDeleteTrade}
            onReplaceTrades={setTrades}
          />
        )}
      </main>
    </div>
  );
}

export default App;
