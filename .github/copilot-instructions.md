# Copilot instructions

Project instructions for all AI agents live in [`AGENTS.md`](../AGENTS.md) at the repo root. Read and follow it.

The essentials:
- Vue 3 `<script setup lang="ts">`, Pinia setup stores, Firestore access only through `src/firebase/*Service.ts`, always filtered by `userId` and `profileId`.
- Show money in Indian number format (`₹1,23,456`): use `formatCurrency()` or `toLocaleString('en-IN')`.
- Done means `npm run type-check` passes and `npm run lint:check` reports 0 errors.
