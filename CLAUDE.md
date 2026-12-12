# MyTradeJournal: Claude Code Guide

All project instructions live in **AGENTS.md** (shared with other agents) and are imported here:

@AGENTS.md

## Claude Code specifics

- **Planning mode is ON by default.** Analyse the request, explore the relevant files and present a plan. Don't edit until the plan is approved.
- Run `/verify` (`.claude/commands/verify.md`) before you report a change as done.
- `.claude/settings.json` (committed) holds the shared permissions. Put personal overrides in `.claude/settings.local.json`, which is gitignored.
- To preview the app, use the `dev` configuration in `.claude/launch.json` (Vite on port 5173).
- When AGENTS.md drifts from the code (new store, route, folder or command), update AGENTS.md in the same change. Don't add the detail here.
