import { CheckCircle2, ShieldAlert } from 'lucide-react';
import type { EngineResult, TaxMethod } from '../engine/taxLotEngine';

interface MethodComparisonCardsProps {
  results: Record<TaxMethod, EngineResult>;
  activeMethod: TaxMethod;
  optimalMethod: TaxMethod;
  maxTaxSavings: number;
  onSelectMethod: (method: TaxMethod) => void;
}

const METHOD_META: Record<TaxMethod, { title: string; subtitle: string }> = {
  FIFO: {
    title: 'FIFO',
    subtitle: 'First-In, First-Out — Oldest acquired lots sold first',
  },
  LIFO: {
    title: 'LIFO',
    subtitle: 'Last-In, First-Out — Most recently acquired lots sold first',
  },
  HIFO: {
    title: 'HIFO',
    subtitle: 'Highest-In, First-Out — Highest cost-basis lots sold first',
  },
};

function fmtCurrency(val: number, showSign = false): string {
  const abs = Math.abs(val);
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (val < 0) return `-$${formatted}`;
  if (showSign && val > 0) return `+$${formatted}`;
  return `$${formatted}`;
}

export function MethodComparisonCards({
  results,
  activeMethod,
  optimalMethod,
  maxTaxSavings,
  onSelectMethod,
}: MethodComparisonCardsProps) {
  const methods: TaxMethod[] = ['FIFO', 'LIFO', 'HIFO'];

  return (
    <section aria-label="Tax Accounting Method Comparison" className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {methods.map((method) => {
        const { summary } = results[method];
        const isActive = activeMethod === method;
        const isOptimal = optimalMethod === method;
        const meta = METHOD_META[method];

        return (
          <button
            key={method}
            type="button"
            onClick={() => onSelectMethod(method)}
            className={`group text-left rounded-lg border p-4 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 active:scale-[0.99] ${
              isActive
                ? 'border-sky-500/70 bg-[#151d2a]'
                : 'border-[#222b3a] bg-[#11161f] hover:border-[#324056] hover:bg-[#141a25]'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-base font-semibold tracking-tight text-slate-100">
                    {meta.title}
                  </span>
                  {isActive && (
                    <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[11px] font-medium text-sky-300">
                      Inspecting
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-400">{meta.subtitle}</p>
              </div>

              {isOptimal && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  Tax Optimal
                </span>
              )}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#222b3a] pt-3">
              <div>
                <div className="text-[11px] text-slate-400">Net Recognized Gain</div>
                <div
                  className={`font-mono-num mt-0.5 text-lg font-semibold ${
                    summary.netRecognizedGain >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {fmtCurrency(summary.netRecognizedGain, true)}
                </div>
              </div>

              <div className="text-right">
                <div className="text-[11px] text-slate-400">Est. Tax Liability</div>
                <div className="font-mono-num mt-0.5 text-lg font-semibold text-slate-100">
                  {fmtCurrency(summary.estimatedTax)}
                </div>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#222b3a]/70 pt-3 text-xs">
              <div>
                <div className="text-[11px] text-slate-400">Short-Term</div>
                <div
                  className={`font-mono-num font-medium ${
                    summary.shortTermGain >= 0 ? 'text-slate-200' : 'text-rose-400'
                  }`}
                >
                  {fmtCurrency(summary.shortTermGain, true)}
                </div>
              </div>

              <div>
                <div className="text-[11px] text-slate-400">Long-Term</div>
                <div
                  className={`font-mono-num font-medium ${
                    summary.longTermGain >= 0 ? 'text-emerald-300' : 'text-rose-400'
                  }`}
                >
                  {fmtCurrency(summary.longTermGain, true)}
                </div>
              </div>

              <div className="text-right">
                <div className="text-[11px] text-slate-400">Wash Disallowed</div>
                <div
                  className={`font-mono-num inline-flex items-center justify-end gap-1 font-medium ${
                    summary.washSaleDisallowed > 0 ? 'text-amber-400' : 'text-slate-400'
                  }`}
                >
                  {summary.washSaleDisallowed > 0 && (
                    <ShieldAlert className="h-3 w-3 shrink-0" aria-hidden="true" />
                  )}
                  {fmtCurrency(summary.washSaleDisallowed)}
                </div>
              </div>
            </div>

            {isOptimal && maxTaxSavings > 0 && (
              <div className="mt-2.5 rounded bg-emerald-500/10 px-2.5 py-1 text-[11px] text-emerald-300">
                Saves <span className="font-mono-num font-semibold">{fmtCurrency(maxTaxSavings)}</span> vs. highest-tax method
              </div>
            )}
          </button>
        );
      })}
    </section>
  );
}
