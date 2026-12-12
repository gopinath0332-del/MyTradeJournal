---
description: Run the project's definition-of-done checks (type-check, lint, optional build)
---

Run these checks from the repo root and report the results:

1. `npm run type-check`: must pass.
2. `npm run lint:check`: must report **0 errors**. If files you changed have warnings on lines you added, fix them.
3. If the change touched `vite.config.ts`, `src/router/`, `src/main.js`, `index.html` or dependencies, also run `npm run build`.
4. Scan the diff (`git diff`) for:
   - money formatted without `en-IN` / `formatCurrency()` (US grouping or `₹-` signs)
   - Firestore calls outside `src/firebase/`
   - queries missing `userId` / `profileId` filters
   - `console.*` in new code (use `logger`)

Summarise as a short checklist: pass/fail per item, with file:line for any problem. $ARGUMENTS
