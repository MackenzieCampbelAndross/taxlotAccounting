import type { TradeRecord } from '../engine/taxLotEngine';

export const SAMPLE_TRADES: TradeRecord[] = [
  // NVDA: Multi-tranche buys across 2024-2026 + wash sale scenario
  { id: 'TRD-001', date: '2024-02-14', symbol: 'NVDA', side: 'BUY', quantity: 120, price: 72.50, fee: 4.95, account: 'Prime-Margin' },
  { id: 'TRD-002', date: '2024-08-20', symbol: 'NVDA', side: 'BUY', quantity: 80, price: 126.40, fee: 4.95, account: 'Prime-Margin' },
  { id: 'TRD-003', date: '2025-03-10', symbol: 'NVDA', side: 'BUY', quantity: 60, price: 144.80, fee: 4.95, account: 'Prime-Margin' },
  { id: 'TRD-004', date: '2025-11-18', symbol: 'NVDA', side: 'SELL', quantity: 50, price: 131.20, fee: 4.95, account: 'Prime-Margin' },
  // Repurchase within 14 days triggers §1091 Wash Sale if high-basis lot was sold at a loss (LIFO/HIFO)
  { id: 'TRD-005', date: '2025-12-02', symbol: 'NVDA', side: 'BUY', quantity: 45, price: 128.90, fee: 4.95, account: 'Prime-Margin' },
  { id: 'TRD-006', date: '2026-04-15', symbol: 'NVDA', side: 'SELL', quantity: 90, price: 162.40, fee: 4.95, account: 'Prime-Margin' },

  // AAPL: Long-term vs short-term divergence
  { id: 'TRD-007', date: '2024-01-12', symbol: 'AAPL', side: 'BUY', quantity: 150, price: 185.20, fee: 2.50, account: 'Taxable-Core' },
  { id: 'TRD-008', date: '2025-06-05', symbol: 'AAPL', side: 'BUY', quantity: 100, price: 214.60, fee: 2.50, account: 'Taxable-Core' },
  { id: 'TRD-009', date: '2026-02-19', symbol: 'AAPL', side: 'SELL', quantity: 110, price: 238.90, fee: 2.50, account: 'Taxable-Core' },

  // BTC-USD: Volatile tranches with wash sale
  { id: 'TRD-010', date: '2024-05-03', symbol: 'BTC-USD', side: 'BUY', quantity: 0.75, price: 61200.00, fee: 35.00, account: 'Digital-Custody' },
  { id: 'TRD-011', date: '2025-01-22', symbol: 'BTC-USD', side: 'BUY', quantity: 0.50, price: 103400.00, fee: 42.00, account: 'Digital-Custody' },
  { id: 'TRD-012', date: '2025-04-08', symbol: 'BTC-USD', side: 'SELL', quantity: 0.40, price: 78500.00, fee: 28.00, account: 'Digital-Custody' },
  // 17 days later repurchase -> Wash Sale on 2025-04-08 loss under LIFO/HIFO
  { id: 'TRD-013', date: '2025-04-25', symbol: 'BTC-USD', side: 'BUY', quantity: 0.35, price: 84100.00, fee: 26.00, account: 'Digital-Custody' },
  { id: 'TRD-014', date: '2026-05-11', symbol: 'BTC-USD', side: 'SELL', quantity: 0.45, price: 112800.00, fee: 38.00, account: 'Digital-Custody' },

  // MSFT: Steady appreciation across 3 lots
  { id: 'TRD-015', date: '2024-03-22', symbol: 'MSFT', side: 'BUY', quantity: 70, price: 418.00, fee: 2.50, account: 'Taxable-Core' },
  { id: 'TRD-016', date: '2025-02-11', symbol: 'MSFT', side: 'BUY', quantity: 50, price: 412.50, fee: 2.50, account: 'Taxable-Core' },
  { id: 'TRD-017', date: '2026-01-28', symbol: 'MSFT', side: 'BUY', quantity: 40, price: 468.20, fee: 2.50, account: 'Taxable-Core' },
  { id: 'TRD-018', date: '2026-06-14', symbol: 'MSFT', side: 'SELL', quantity: 65, price: 492.00, fee: 2.50, account: 'Taxable-Core' },
];

export const SAMPLE_CSV_TEMPLATE = `date,symbol,side,quantity,price,fee,account
2025-01-15,SPY,BUY,100,590.25,2.50,Taxable-Core
2025-03-10,SPY,BUY,50,558.40,2.50,Taxable-Core
2025-04-02,SPY,SELL,40,542.10,2.50,Taxable-Core
2025-04-18,SPY,BUY,40,548.80,2.50,Taxable-Core`;
