# OpenLearn frontend

Run npm ci and npm run dev -- --port 3100 with a supported Node LTS. Use npm run typecheck, npm run lint and npm run build before handoff. With Chrome installed and the server running, run npx playwright test --workers=1.

Keep routes in app, reusable elements in components, shadcn primitives in components/ui and typed mock records in lib. Keep private material and database access in lib/server. See SECURITY.md for the permission model. Validate all API actions on the server and keep credentials out of logs, client bundles and fixtures. Run npm run test:security after the production build. Use a disposable database for browser tests. Use semantic controls, Radix dialogs, local Next Image assets and DESIGN.md. Review all three test widths after visual changes.

Photos in public are from Pexels. Each numeric filename corresponds to https://www.pexels.com/photo/ID/ with ID replaced by the file stem. Preserve the React Bits license for the adapted BlurText component.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
