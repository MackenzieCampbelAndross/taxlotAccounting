export type TaxMethod = 'FIFO' | 'LIFO' | 'HIFO';
export type TradeSide = 'BUY' | 'SELL';
export type HoldingPeriod = 'SHORT_TERM' | 'LONG_TERM';

export interface TradeRecord {
  id: string;
  date: string; // YYYY-MM-DD
  symbol: string;
  side: TradeSide;
  quantity: number;
  price: number;
  fee: number;
  account?: string;
}

export interface TaxLot {
  lotId: string;
  tradeId: string;
  symbol: string;
  acquiredDate: string;
  originalQty: number;
  remainingQty: number;
  unitCost: number;
  feePerShare: number;
  originalCostBasisPerShare: number;
  adjustedCostBasisPerShare: number;
  washSaleBasisAdjustment: number;
  washSaleOriginIds: string[];
  washReplacementUsedQty: number;
  account?: string;
}

export interface RealizedEvent {
  id: string;
  sellTradeId: string;
  lotId: string;
  symbol: string;
  acquiredDate: string;
  soldDate: string;
  holdingDays: number;
  holdingPeriod: HoldingPeriod;
  quantity: number;
  sellPrice: number;
  costBasisPerShare: number;
  proceeds: number;
  costBasis: number;
  rawGainLoss: number;
  washSaleDisallowed: number;
  recognizedGainLoss: number;
  isWashSale: boolean;
  replacementLotId?: string;
  replacementDate?: string;
  method: TaxMethod;
}

export interface WashSaleAuditEntry {
  id: string;
  realizedEventId: string;
  symbol: string;
  soldDate: string;
  soldLotId: string;
  disallowedQty: number;
  rawLossAmount: number;
  disallowedAmount: number;
  replacementLotId: string;
  replacementDate: string;
  daysApart: number;
  basisAddedPerShare: number;
  notes: string;
}

export interface MethodSummary {
  method: TaxMethod;
  totalProceeds: number;
  totalCostBasis: number;
  shortTermGain: number;
  longTermGain: number;
  washSaleDisallowed: number;
  netRawGain: number;
  netRecognizedGain: number;
  estimatedTax: number;
  openLotsCount: number;
  openSharesTotal: number;
  openCostBasis: number;
  realizedEventsCount: number;
  washSaleCount: number;
}

export interface TaxRates {
  shortTermRate: number; // e.g. 0.37
  longTermRate: number;  // e.g. 0.20
}

export interface EngineResult {
  method: TaxMethod;
  realizedEvents: RealizedEvent[];
  openLots: TaxLot[];
  washSaleAudits: WashSaleAuditEntry[];
  summary: MethodSummary;
  warnings: string[];
}

const EPSILON = 1e-8;
const MS_PER_DAY = 86_400_000;

/**
 * Parse YYYY-MM-DD into UTC midnight timestamp for deterministic calendar-day math.
 */
export function parseDateUTC(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return NaN;
  return Date.UTC(y, m - 1, d);
}

/**
 * Signed calendar days from startDate to endDate (endDate - startDate).
 */
export function daysBetween(startDate: string, endDate: string): number {
  const start = parseDateUTC(startDate);
  const end = parseDateUTC(endDate);
  if (Number.isNaN(start) || Number.isNaN(end)) return 0;
  return Math.round((end - start) / MS_PER_DAY);
}

function roundQty(val: number): number {
  return Math.abs(val) < EPSILON ? 0 : Math.round(val * 1e6) / 1e6;
}

function sortLotsForMethod(lots: TaxLot[], method: TaxMethod): TaxLot[] {
  const available = lots.filter((l) => l.remainingQty > EPSILON);
  return available.sort((a, b) => {
    if (method === 'FIFO') {
      const dateDiff = parseDateUTC(a.acquiredDate) - parseDateUTC(b.acquiredDate);
      if (dateDiff !== 0) return dateDiff;
      return a.lotId.localeCompare(b.lotId);
    }
    if (method === 'LIFO') {
      const dateDiff = parseDateUTC(b.acquiredDate) - parseDateUTC(a.acquiredDate);
      if (dateDiff !== 0) return dateDiff;
      return b.lotId.localeCompare(a.lotId);
    }
    // HIFO: Highest adjusted cost basis per share first
    const basisDiff = b.adjustedCostBasisPerShare - a.adjustedCostBasisPerShare;
    if (Math.abs(basisDiff) > EPSILON) return basisDiff;
    // Tie-break: oldest lot first (prefer long-term if basis is identical)
    const dateDiff = parseDateUTC(a.acquiredDate) - parseDateUTC(b.acquiredDate);
    if (dateDiff !== 0) return dateDiff;
    return a.lotId.localeCompare(b.lotId);
  });
}

/**
 * Core Tax-Lot Matching & Wash-Sale Engine.
 * Supports FIFO, LIFO, and HIFO across multi-asset trade histories with
 * short-term / long-term classification (> 365 days) and 30-day IRS §1091 wash-sale adjustments.
 */
export function runTaxLotEngine(
  trades: TradeRecord[],
  method: TaxMethod,
  rates: TaxRates = { shortTermRate: 0.37, longTermRate: 0.20 }
): EngineResult {
  const warnings: string[] = [];

  // Sort chronologically; on same date, process BUY before SELL
  const sortedTrades = [...trades].sort((a, b) => {
    const dateDiff = parseDateUTC(a.date) - parseDateUTC(b.date);
    if (dateDiff !== 0) return dateDiff;
    if (a.side !== b.side) return a.side === 'BUY' ? -1 : 1;
    return a.id.localeCompare(b.id);
  });

  // Pre-build all BUY lots per symbol so +/- 30-day replacement lookahead works accurately
  const allLotsBySymbol = new Map<string, TaxLot[]>();
  const lotCounterBySymbol = new Map<string, number>();
  const buyLotByTradeId = new Map<string, TaxLot>();

  for (const trade of sortedTrades) {
    if (trade.side !== 'BUY') continue;
    const sym = trade.symbol.toUpperCase().trim();
    const nextIdx = (lotCounterBySymbol.get(sym) ?? 0) + 1;
    lotCounterBySymbol.set(sym, nextIdx);

    const feePerShare = trade.quantity > 0 ? (trade.fee || 0) / trade.quantity : 0;
    const basePerShare = trade.price + feePerShare;

    const lot: TaxLot = {
      lotId: `${sym}-LOT-${String(nextIdx).padStart(3, '0')}`,
      tradeId: trade.id,
      symbol: sym,
      acquiredDate: trade.date,
      originalQty: trade.quantity,
      remainingQty: trade.quantity,
      unitCost: trade.price,
      feePerShare,
      originalCostBasisPerShare: basePerShare,
      adjustedCostBasisPerShare: basePerShare,
      washSaleBasisAdjustment: 0,
      washSaleOriginIds: [],
      washReplacementUsedQty: 0,
      account: trade.account,
    };

    const list = allLotsBySymbol.get(sym) ?? [];
    list.push(lot);
    allLotsBySymbol.set(sym, list);
    buyLotByTradeId.set(trade.id, lot);
  }

  // Track active open lots (only lots acquired on or before current sell date)
  const activeLotsBySymbol = new Map<string, TaxLot[]>();
  const realizedEvents: RealizedEvent[] = [];
  const washSaleAudits: WashSaleAuditEntry[] = [];
  let eventCounter = 0;
  let washCounter = 0;

  for (const trade of sortedTrades) {
    const sym = trade.symbol.toUpperCase().trim();

    if (trade.side === 'BUY') {
      const lot = buyLotByTradeId.get(trade.id);
      if (lot) {
        const active = activeLotsBySymbol.get(sym) ?? [];
        active.push(lot);
        activeLotsBySymbol.set(sym, active);
      }
      continue;
    }

    // SELL trade
    let qtyToSell = trade.quantity;
    const sellFeePerShare = trade.quantity > 0 ? (trade.fee || 0) / trade.quantity : 0;
    const activeLots = activeLotsBySymbol.get(sym) ?? [];
    const orderedLots = sortLotsForMethod(activeLots, method);

    for (const lot of orderedLots) {
      if (qtyToSell <= EPSILON) break;
      if (lot.remainingQty <= EPSILON) continue;

      const matchedQty = roundQty(Math.min(qtyToSell, lot.remainingQty));
      if (matchedQty <= EPSILON) continue;

      lot.remainingQty = roundQty(lot.remainingQty - matchedQty);
      qtyToSell = roundQty(qtyToSell - matchedQty);

      const holdingDays = Math.max(0, daysBetween(lot.acquiredDate, trade.date));
      const holdingPeriod: HoldingPeriod = holdingDays > 365 ? 'LONG_TERM' : 'SHORT_TERM';

      const proceeds = matchedQty * trade.price - matchedQty * sellFeePerShare;
      const costBasisPerShare = lot.adjustedCostBasisPerShare;
      const costBasis = matchedQty * costBasisPerShare;
      const rawGainLoss = proceeds - costBasis;

      eventCounter += 1;
      const eventId = `REAL-${String(eventCounter).padStart(4, '0')}`;

      let washSaleDisallowed = 0;
      let isWashSale = false;
      let replacementLotId: string | undefined;
      let replacementDate: string | undefined;

      // IRS §1091 30-day Wash Sale check: only applies to losses
      if (rawGainLoss < -EPSILON) {
        const symbolLots = allLotsBySymbol.get(sym) ?? [];
        // Find candidate replacement BUY lots within ±30 calendar days, excluding the sold lot itself
        const candidates = symbolLots
          .filter((cand) => {
            if (cand.lotId === lot.lotId) return false;
            const availableReplacement = roundQty(cand.originalQty - cand.washReplacementUsedQty);
            if (availableReplacement <= EPSILON) return false;
            const diff = Math.abs(daysBetween(cand.acquiredDate, trade.date));
            return diff <= 30;
          })
          .sort((a, b) => {
            // Prefer closest replacement acquisition date
            const da = Math.abs(daysBetween(a.acquiredDate, trade.date));
            const db = Math.abs(daysBetween(b.acquiredDate, trade.date));
            if (da !== db) return da - db;
            return parseDateUTC(a.acquiredDate) - parseDateUTC(b.acquiredDate);
          });

        if (candidates.length > 0) {
          const repLot = candidates[0];
          const availableRepQty = roundQty(repLot.originalQty - repLot.washReplacementUsedQty);
          const disallowedQty = roundQty(Math.min(matchedQty, availableRepQty));

          if (disallowedQty > EPSILON) {
            const ratio = disallowedQty / matchedQty;
            washSaleDisallowed = Math.abs(rawGainLoss) * ratio;
            isWashSale = true;
            replacementLotId = repLot.lotId;
            replacementDate = repLot.acquiredDate;

            repLot.washReplacementUsedQty = roundQty(repLot.washReplacementUsedQty + disallowedQty);

            // Adjust replacement lot's cost basis per share across its original shares
            const basisAddPerShare = washSaleDisallowed / repLot.originalQty;
            repLot.washSaleBasisAdjustment += washSaleDisallowed;
            repLot.adjustedCostBasisPerShare += basisAddPerShare;
            repLot.washSaleOriginIds.push(eventId);

            washCounter += 1;
            const daysApart = daysBetween(trade.date, repLot.acquiredDate);
            washSaleAudits.push({
              id: `WS-${String(washCounter).padStart(3, '0')}`,
              realizedEventId: eventId,
              symbol: sym,
              soldDate: trade.date,
              soldLotId: lot.lotId,
              disallowedQty,
              rawLossAmount: rawGainLoss,
              disallowedAmount: washSaleDisallowed,
              replacementLotId: repLot.lotId,
              replacementDate: repLot.acquiredDate,
              daysApart,
              basisAddedPerShare: basisAddPerShare,
              notes: `Loss of $${Math.abs(rawGainLoss).toFixed(2)} triggered §1091 wash sale (${Math.abs(daysApart)}d ${daysApart >= 0 ? 'after' : 'before'} sale). $${washSaleDisallowed.toFixed(2)} added to ${repLot.lotId}.`,
            });
          }
        }
      }

      const recognizedGainLoss = rawGainLoss + washSaleDisallowed;

      realizedEvents.push({
        id: eventId,
        sellTradeId: trade.id,
        lotId: lot.lotId,
        symbol: sym,
        acquiredDate: lot.acquiredDate,
        soldDate: trade.date,
        holdingDays,
        holdingPeriod,
        quantity: matchedQty,
        sellPrice: trade.price,
        costBasisPerShare,
        proceeds,
        costBasis,
        rawGainLoss,
        washSaleDisallowed,
        recognizedGainLoss,
        isWashSale,
        replacementLotId,
        replacementDate,
        method,
      });
    }

    if (qtyToSell > EPSILON) {
      warnings.push(
        `Sell trade ${trade.id} (${sym} on ${trade.date}) exceeded available inventory by ${qtyToSell.toFixed(4)} shares.`
      );
    }
  }

  // Collect remaining open lots
  const openLots: TaxLot[] = [];
  for (const lots of allLotsBySymbol.values()) {
    for (const lot of lots) {
      if (lot.remainingQty > EPSILON) {
        openLots.push(lot);
      }
    }
  }
  openLots.sort((a, b) => parseDateUTC(a.acquiredDate) - parseDateUTC(b.acquiredDate));

  // Summarize
  let totalProceeds = 0;
  let totalCostBasis = 0;
  let shortTermGain = 0;
  let longTermGain = 0;
  let washSaleDisallowed = 0;
  let netRawGain = 0;
  let netRecognizedGain = 0;

  for (const ev of realizedEvents) {
    totalProceeds += ev.proceeds;
    totalCostBasis += ev.costBasis;
    washSaleDisallowed += ev.washSaleDisallowed;
    netRawGain += ev.rawGainLoss;
    netRecognizedGain += ev.recognizedGainLoss;
    if (ev.holdingPeriod === 'SHORT_TERM') {
      shortTermGain += ev.recognizedGainLoss;
    } else {
      longTermGain += ev.recognizedGainLoss;
    }
  }

  // Estimated tax: net ST & LT separately, flooring total tax at 0 if net capital loss
  const rawTax =
    Math.max(0, shortTermGain) * rates.shortTermRate +
    Math.max(0, longTermGain) * rates.longTermRate;
  // If one bucket is negative and offsets the other
  let estimatedTax = rawTax;
  if (shortTermGain < 0 && longTermGain > 0) {
    const netLT = Math.max(0, longTermGain + shortTermGain);
    estimatedTax = netLT * rates.longTermRate;
  } else if (longTermGain < 0 && shortTermGain > 0) {
    const netST = Math.max(0, shortTermGain + longTermGain);
    estimatedTax = netST * rates.shortTermRate;
  }

  const openSharesTotal = openLots.reduce((acc, l) => acc + l.remainingQty, 0);
  const openCostBasis = openLots.reduce(
    (acc, l) => acc + l.remainingQty * l.adjustedCostBasisPerShare,
    0
  );

  const summary: MethodSummary = {
    method,
    totalProceeds,
    totalCostBasis,
    shortTermGain,
    longTermGain,
    washSaleDisallowed,
    netRawGain,
    netRecognizedGain,
    estimatedTax,
    openLotsCount: openLots.length,
    openSharesTotal,
    openCostBasis,
    realizedEventsCount: realizedEvents.length,
    washSaleCount: washSaleAudits.length,
  };

  return {
    method,
    realizedEvents,
    openLots,
    washSaleAudits,
    summary,
    warnings,
  };
}

/**
 * Run FIFO, LIFO, and HIFO in parallel and compute optimal tax method.
 */
export function compareAllMethods(
  trades: TradeRecord[],
  rates: TaxRates
): {
  results: Record<TaxMethod, EngineResult>;
  optimalMethod: TaxMethod;
  maxTaxSavings: number;
} {
  const fifo = runTaxLotEngine(trades, 'FIFO', rates);
  const lifo = runTaxLotEngine(trades, 'LIFO', rates);
  const hifo = runTaxLotEngine(trades, 'HIFO', rates);

  const results: Record<TaxMethod, EngineResult> = {
    FIFO: fifo,
    LIFO: lifo,
    HIFO: hifo,
  };

  const methods: TaxMethod[] = ['FIFO', 'LIFO', 'HIFO'];
  let optimalMethod: TaxMethod = 'FIFO';
  let minTax = Infinity;
  let maxTax = -Infinity;

  for (const m of methods) {
    const t = results[m].summary.estimatedTax;
    if (t < minTax) {
      minTax = t;
      optimalMethod = m;
    }
    if (t > maxTax) {
      maxTax = t;
    }
  }

  return {
    results,
    optimalMethod,
    maxTaxSavings: Math.max(0, maxTax - minTax),
  };
}

/**
 * Parse CSV trade history.
 * Expected columns (case-insensitive): date, symbol, side, quantity, price, fee (optional), account (optional)
 */
export function parseTradesCSV(csvText: string): {
  trades: TradeRecord[];
  errors: string[];
} {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return { trades: [], errors: ['CSV must contain a header row and at least one trade row.'] };
  }

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase().replace(/['"]/g, ''));
  const idxDate = headers.findIndex((h) => h === 'date' || h === 'trade_date');
  const idxSymbol = headers.findIndex((h) => h === 'symbol' || h === 'ticker' || h === 'asset');
  const idxSide = headers.findIndex((h) => h === 'side' || h === 'type' || h === 'action');
  const idxQty = headers.findIndex((h) => h === 'quantity' || h === 'qty' || h === 'shares');
  const idxPrice = headers.findIndex((h) => h === 'price' || h === 'unit_price');
  const idxFee = headers.findIndex((h) => h === 'fee' || h === 'commission');
  const idxAccount = headers.findIndex((h) => h === 'account');

  if (idxDate === -1 || idxSymbol === -1 || idxSide === -1 || idxQty === -1 || idxPrice === -1) {
    return {
      trades: [],
      errors: [
        'Missing required CSV headers. Required: date, symbol, side, quantity, price (optional: fee, account).',
      ],
    };
  }

  const trades: TradeRecord[] = [];
  const errors: string[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim().replace(/['"]/g, ''));
    const date = cols[idxDate] ?? '';
    const symbol = (cols[idxSymbol] ?? '').toUpperCase();
    const rawSide = (cols[idxSide] ?? '').toUpperCase();
    const quantity = Number(cols[idxQty]);
    const price = Number(cols[idxPrice]);
    const fee = idxFee !== -1 && cols[idxFee] ? Number(cols[idxFee]) : 0;
    const account = idxAccount !== -1 ? cols[idxAccount] : undefined;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parseDateUTC(date))) {
      errors.push(`Row ${i + 1}: Invalid date "${date}" (expected YYYY-MM-DD).`);
      continue;
    }
    if (!symbol) {
      errors.push(`Row ${i + 1}: Missing symbol.`);
      continue;
    }
    if (rawSide !== 'BUY' && rawSide !== 'SELL') {
      errors.push(`Row ${i + 1}: Invalid side "${rawSide}" (expected BUY or SELL).`);
      continue;
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      errors.push(`Row ${i + 1}: Invalid quantity "${cols[idxQty]}".`);
      continue;
    }
    if (!Number.isFinite(price) || price < 0) {
      errors.push(`Row ${i + 1}: Invalid price "${cols[idxPrice]}".`);
      continue;
    }

    trades.push({
      id: `CSV-${String(i).padStart(4, '0')}`,
      date,
      symbol,
      side: rawSide,
      quantity,
      price,
      fee: Number.isFinite(fee) ? fee : 0,
      account: account || 'Taxable-Main',
    });
  }

  return { trades, errors };
}

/**
 * Export realized gains & wash-sale audit log to RFC-4180 CSV.
 */
export function exportRealizedGainsCSV(events: RealizedEvent[]): string {
  const header = [
    'Event ID',
    'Method',
    'Symbol',
    'Lot ID',
    'Acquired Date',
    'Sold Date',
    'Holding Days',
    'Holding Period',
    'Quantity',
    'Sell Price',
    'Cost Basis / Share',
    'Proceeds',
    'Cost Basis',
    'Raw Gain/Loss',
    'Wash Sale Disallowed',
    'Recognized Gain/Loss',
    'Wash Sale Flag',
    'Replacement Lot ID',
  ].join(',');

  const rows = events.map((ev) =>
    [
      ev.id,
      ev.method,
      ev.symbol,
      ev.lotId,
      ev.acquiredDate,
      ev.soldDate,
      ev.holdingDays,
      ev.holdingPeriod,
      ev.quantity,
      ev.sellPrice.toFixed(2),
      ev.costBasisPerShare.toFixed(4),
      ev.proceeds.toFixed(2),
      ev.costBasis.toFixed(2),
      ev.rawGainLoss.toFixed(2),
      ev.washSaleDisallowed.toFixed(2),
      ev.recognizedGainLoss.toFixed(2),
      ev.isWashSale ? 'YES' : 'NO',
      ev.replacementLotId ?? '',
    ].join(',')
  );

  return [header, ...rows].join('\n');
}
