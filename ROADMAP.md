# Project Roadmap - MyTradeJournal

This document tracks the planned enhancements and future features for the MyTradeJournal application.

## 🚀 Position Size Calculator Enhancements
*Goal: Transition the calculator from a standalone tool to an integrated workflow component.*
- [ ] **Live ATR Integration**: Fetch current ATR automatically for a given symbol using a market data API.
- [ ] **Risk-Reward Projection**: Add target RR input to visualize potential profit vs. risk.
- [ ] **Strategy Presets**: Create presets for different styles (e.g., Scalping 1.5x, Swing 3.0x).
- [ ] **Trade-to-Journal Shortcut**: Add a "Log this Trade" button to push calculated values directly into the Trade Form.

## 📊 Advanced Analytics
*Goal: Provide deeper psychological and mathematical insights into trading performance.*
- [ ] **Psychology Correlation**: Implement "Mindset" tags and analyze P&L correlation with emotional states.
- [ ] **Equity Curve Stress Testing**: Add Monte Carlo simulations to predict probability of drawdowns.
- [ ] **Trade Distribution Heatmap**: Build a time-of-day/day-of-week profitability heatmap.
- [ ] **Mistake Tracking**: Create a tag-based system for specific errors (e.g., #FOMO, #RevengeTrade) with a dedicated report.

## ✨ UX & Technical Polish
*Goal: Transform the application into a professional-grade trading terminal.*
- [ ] **PWA (Progressive Web App)**: Enable offline logging and mobile installation for instant trade entry.
- [ ] **Global Dark Mode**: Implement a high-contrast dark theme optimized for trading terminals.
- [ ] **Keyboard Shortcuts**: Add "Power User" hotkeys (e.g., `Ctrl+N` for new trade, `Ctrl+K` for calculator).
- [ ] **Customizable Dashboard**: Allow users to rearrange analysis cards via drag-and-drop.

## 📚 LuxAlgo-Inspired Feature Backlog
*Reference: [LuxAlgo/trade-journal](https://github.com/LuxAlgo/trade-journal), MIT-licensed. The ideas below should be adapted to MyTradeJournal's Vue, Firebase, Pinia, and profile architecture rather than copied across frameworks.*

### Phase 1 - Trading Process and Data Quality
- [ ] **Playbooks**: Create named setups with entry, exit, risk, and psychology rules.
- [ ] **Per-Trade Rule Checklist**: Assess each setup rule as followed, broken, or unreviewed.
- [ ] **Rule Adherence Reports**: Compare followed versus broken rules by P&L, win rate, and strategy.
- [ ] **Robust CSV Import**: Support format-specific previews, auto-detection, column mapping, timezone selection, duplicate detection, warnings, and skipped-row summaries.
- [ ] **Trade Import Reconciliation**: Preview detected trades and verify P&L before committing an import.
- [ ] **Calculator-to-Journal Prefill**: Send symbol, entry price, stop loss, quantity, and strategy into the trade form.

### Phase 2 - Execution and Trade Replay
- [ ] **Round-Trip Trade Reconstruction**: Build trades from individual executions using FIFO, LIFO, or weighted-average matching.
- [ ] **Partial Entry and Exit Support**: Preserve scale-ins, partial exits, position flips, and individual execution timestamps.
- [ ] **Trade Replay**: Chart recorded entry and exit executions, then optionally replay a trade over historical OHLC candles.
- [ ] **MAE/MFE Estimates**: Calculate Maximum Adverse Excursion and Maximum Favorable Excursion from matching historical candles.
- [ ] **Market Data Connections**: Allow optional provider connections or candle CSV uploads without making market requests by default.
- [ ] **Instrument and Contract Validation**: Confirm symbol, price basis, quote currency, and contract multiplier before replay calculations.

### Phase 3 - Reviews and Process Improvement
- [ ] **Daily Trading Journal**: Create one autosaving Markdown journal entry per trading day, with reusable templates.
- [ ] **Journal Attachments and Trade Links**: Attach images or PDFs and link exact trades to daily journal entries.
- [ ] **Voice Dictation**: Support browser-based speech-to-text for optional post-session reflection.
- [ ] **Trading Routines**: Schedule pre-, during-, and post-session checklists for selected weekdays.
- [ ] **Routine History**: Show completion history and readiness trends over 13 weeks.
- [ ] **Missed-Opportunity Log**: Record opportunities separately so they do not inflate or distort trading P&L.
- [ ] **Open Edge Score**: Add a documented, versioned 0–100 composite covering win rate, profit factor, R asymmetry, drawdown, recovery, and consistency.

### Phase 4 - Advanced Reports and Product Polish
- [ ] **Trade Explorer**: Display trades in an interactive scatter plot with P&L, R multiple, duration, entry time, size, and confidence dimensions.
- [ ] **Advanced Report Filters**: Support saved filters, comparison groups, and cross-analysis between two performance dimensions.
- [x] **Calendar Insights**: Surface recurring profitable weekdays, losing periods, weekly totals, and links to daily trade details.
- [ ] **Rolling Performance Trends**: Compare recent win rate, average P&L, profit factor, and expectancy against the full history.
- [ ] **Privacy Mode**: Mask monetary values, prices, balances, and P&L across the interface while preserving chart shapes.
- [ ] **Named Dashboard Layouts**: Let users hide cards, rearrange widgets, and save or restore named layouts.
- [ ] **Review Export**: Export reports and trade reviews as PDF or PNG.
- [ ] **Data Export and Backup**: Export trades and journal records as CSV/JSON while excluding credentials and private attachment binaries.
- [ ] **Prop-Firm Tracking**: Track evaluations, reset costs, payout requests, receipts, renewals, reversals, and cash ROI separately from trade P&L.

## Implementation Priority

1. Playbooks and per-trade rule checklists
2. Robust CSV import preview and reconciliation
3. Calculator-to-journal prefill
4. Round-trip execution reconstruction
5. Trade replay and MAE/MFE
6. Daily journal, routines, and missed-opportunity tracking
7. Edge Score and rolling performance reports
8. Trade Explorer and cross-analysis
9. Privacy mode and dashboard layouts
10. Prop-firm tracking

The first three priorities offer the strongest improvement with the least architectural disruption. The replay, execution reconstruction, and import features require more careful data-model changes because existing trades are currently stored as a single trade record rather than a collection of executions.
