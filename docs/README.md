# Docs index

The docs at this level describe **how the app works today**. Agent and contributor instructions are in [`../AGENTS.md`](../AGENTS.md).

| Doc | Covers |
|---|---|
| [ENVIRONMENT.md](ENVIRONMENT.md) | `.env` variables and Firebase config validation |
| [FIRESTORE_SETUP.md](FIRESTORE_SETUP.md) | Firestore security rules (see also `/firestore.rules`) |
| [GOOGLE_AUTHENTICATION_SETUP.md](GOOGLE_AUTHENTICATION_SETUP.md) | Google sign-in setup |
| [MULTI_PROFILE_WORKSPACES.md](MULTI_PROFILE_WORKSPACES.md) | Profiles (live / paper / strategy / custom) and data isolation |
| [pinia-architecture.md](pinia-architecture.md), [pinia-stores.md](pinia-stores.md) | Pinia store design and API |
| [PERFORMANCE_OPTIMIZATIONS.md](PERFORMANCE_OPTIMIZATIONS.md) | Caching, lazy loading, virtual scroll |
| [ESLINT.md](ESLINT.md) | Lint setup and conventions |
| [STATISTICS_FEATURES.md](STATISTICS_FEATURES.md) | Statistics view |
| [STREAK_METRICS_FEATURE.md](STREAK_METRICS_FEATURE.md) | Win/loss streak metrics |
| [SYMBOL_DRAWDOWN_FEATURE.md](SYMBOL_DRAWDOWN_FEATURE.md) | Per-symbol drawdown deep dive |
| [LESSONS_LIBRARY.md](LESSONS_LIBRARY.md) | Lessons library view |
| [import-order-feature.md](import-order-feature.md) | Zerodha order CSV import |

## Subfolders

- **[`ideas/`](ideas/README.md)**: feature brainstorms and roadmaps. These are proposals, not implemented behaviour.
- **[`archive/`](archive/)**: historical fix logs, migration runbooks and phase reports. They may describe code that no longer exists, so check the source before relying on them.
